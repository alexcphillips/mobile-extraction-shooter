// The raid monitor: plays whole raids headless and flags enemies acting oddly, to find AI
// bugs that reading the code misses. A bot walks a looting round meanwhile. Each enemy is
// judged over windows of WINDOW seconds. Run it after any change to the AI. A flag is
// somewhere to look, not a failure: some are fair (an enemy turning between two it sees).
// Skipped unless asked for:
//   RAID_MONITOR=1 npx vitest run src/raid-monitor.measure.test.ts --silent=false
// MAPS=calder (default), SEEDS=1,2, MINUTES=6. FIGHT=1 has the enemies see the bot, which
// can't die; else it's peaceful and they only fight each other.
// TRACE=2:7 (seed:enemy id) with FROM=200 TO=220 (seconds) prints that enemy's every change
// of activity or target, and where it is every second. A raid plays the same each time, so a flag can be traced from the
// seed, id and time it prints.
// TUNE=holdTime=4,turnAfter=0 runs with those AI numbers changed, for a before and after.
// Prints a MONITOR line for each flag (the first SHOWN of each kind), then the counts,
// with how often anyone got stuck on its way and planned again, and who killed whom:
// - BROKEN: a position or an aim that isn't a number. FELL: far under the ground.
// - FLAP: changes activity over and over. RETARGET: changes target over and over.
// - SPIN: turns round and round.
// - STUCK: has somewhere to go, tries to and doesn't get there. PUSHING: walks on the spot.
// - NOSHOT: sees its target the whole window with a loaded gun and never fires.
// - WALLSHOTS: most of its rounds stop right in front of it.
// - IDLE: alert, and neither moves, sees anyone nor fires.
// - BUSY: reloading or using a med nearly the whole window.
// - LEFTBEHIND: calm, and far from its squad's leader.
import {
  AI,
  CollisionWorld,
  createState,
  fillLootContainers,
  findPath,
  heldWeapon,
  NavGrid,
  openExtractions,
  placeLootContainers,
  rollLootSpawns,
  spawnCharacter,
  startEnemies,
  startRaid,
  step,
  syncDoors,
  TICK_RATE,
  type Character,
} from '@mes/shared';
import { beforeAll, describe, it } from 'vitest';
import {
  ensureMaps,
  loadEnemies,
  loadItems,
  loadLootBlends,
  loadLootContainers,
  loadLootTables,
  loadMap,
  loadRaid,
} from './content';

const env = import.meta.env as Record<string, string | undefined>;
const MAPS = (env.MAPS ?? 'calder').split(',');
const SEEDS = (env.SEEDS ?? '1,2').split(',').map(Number);
const MINUTES = Number(env.MINUTES ?? 6);
const FIGHT = env.FIGHT === '1';
const TRACE = env.TRACE;
const FROM = Number(env.FROM ?? 0);
const TO = Number(env.TO ?? Infinity);

for (const t of (env.TUNE ?? '').split(',').filter(Boolean)) {
  const [name, value] = t.split('=') as [string, string];
  if (!(name in AI)) throw new Error(`TUNE: no number called ${name}`);
  (AI as unknown as Record<string, number>)[name] = Number(value);
}

/** Seconds each enemy is judged over, and how many flags of a kind are printed. */
const WINDOW = 10;
const SHOWN = 12;
/** The bot's pace (m/s) and its seconds at each loot point. */
const PACE = 4;
const LOOT_TIME = 10;

/** What an enemy did in its window so far. */
interface Watch {
  since: number;
  x: number;
  z: number;
  yaw: number;
  spin: number;
  activity: string;
  replans: number;
  activities: string[];
  target: number;
  targets: number[];
  shots: number;
  wallShots: number;
  sees: number;
  armed: number;
  goal: number;
  pushing: number;
  busy: number;
  calm: number;
}

const r1 = (n: number): number => Math.round(n * 10) / 10;
const log = (...a: unknown[]): void =>
  console.log(
    ['MONITOR', ...a.map((x) => (typeof x === 'string' ? x : JSON.stringify(x)))].join(' '),
  );

function watch(c: Character, tick: number): Watch {
  return {
    since: tick,
    x: c.x,
    z: c.z,
    yaw: c.yaw,
    spin: 0,
    activity: c.ai!.activity,
    replans: c.ai!.replans,
    activities: [],
    target: c.ai!.target,
    targets: [],
    shots: 0,
    wallShots: 0,
    sees: 0,
    armed: 0,
    goal: 0,
    pushing: 0,
    busy: 0,
    calm: 0,
  };
}

function monitor(id: string): void {
  const raid = loadRaid(id);
  const map = loadMap(raid.map);
  const items = loadItems();
  const tables = loadLootTables();
  const { types, loadouts } = loadEnemies();
  const kinds = loadLootContainers();
  const world = new CollisionWorld(map.world);
  const nav = new NavGrid(world);
  const patrols = new Map(map.patrols.map((p) => [p.id, p]));
  const spawns = map.markers.filter((m) => m.type === 'playerSpawn');
  const loot = map.markers.filter((m) => m.type === 'poi' && m.kind === 'loot');
  const counts: Record<string, number> = {};
  const deaths: Record<string, number> = {};
  let stuck = 0;
  const flag = (kind: string, ...a: unknown[]): void => {
    counts[kind] = (counts[kind] ?? 0) + 1;
    if (counts[kind] <= SHOWN) log(kind, ...a);
  };

  for (const seed of SEEDS) {
    const sim = createState(seed);
    const spawn = spawns[(seed * 3) % spawns.length]!;
    const bot = spawnCharacter(sim, world, spawn.x, spawn.z, spawn.yaw, spawn.y + 0.5);
    bot.admin = {
      infiniteHealth: true,
      infiniteAmmo: false,
      peaceful: !FIGHT,
      infiniteConsumables: false,
    };
    placeLootContainers(sim, map, kinds);
    fillLootContainers(sim, map, items, tables, kinds, loadLootBlends());
    rollLootSpawns(sim, map, items, tables, loadLootBlends());
    // The raid's own length: cutting it short would change what squads do, and so the raid.
    startRaid(sim, map, raid.duration);
    openExtractions(sim, bot, spawn);
    syncDoors(sim, world, nav);
    startEnemies(sim, world, map, items, { types, loadouts, tables, patrols });

    // The bot's round: the nearest loot point not yet visited, again and again.
    const left: (readonly [number, number, number])[] = [];
    const path: number[] = [];
    let wp = 0;
    let wait = 0;
    const at = { x: bot.x, y: bot.y, z: bot.z };
    const nextLeg = (): void => {
      wp = 0;
      path.length = 0;
      if (!left.length) left.push(...loot.map((m) => [m.x, m.y, m.z] as const));
      const away = (p: readonly [number, number, number]): number =>
        Math.hypot(p[0] - at.x, p[2] - at.z);
      left.sort((a, b) => away(a) - away(b));
      const to = left.shift();
      if (!to) return;
      const from = nav.nearest(at.x, at.y + 0.2, at.z);
      findPath(nav, from, nav.nearest(to[0], to[1] + 0.2, to[2]), path, undefined, 2);
    };
    const walk = (): void => {
      if (wait > 0) wait--;
      else if (wp * 3 >= path.length) {
        wait = LOOT_TIME * TICK_RATE;
        nextLeg();
      } else {
        const [x, y, z] = [path[wp * 3]!, path[wp * 3 + 1]!, path[wp * 3 + 2]!];
        const d = Math.hypot(x - at.x, z - at.z);
        const k = Math.min(1, PACE / TICK_RATE / Math.max(d, 1e-6));
        at.x += (x - at.x) * k;
        at.y += (y - at.y) * k;
        at.z += (z - at.z) * k;
        if (k === 1) wp++;
      }
      Object.assign(bot, at, { vx: 0, vz: 0 });
    };

    const watches = new Map<number, Watch>();
    for (let tick = 0; tick < MINUTES * 60 * TICK_RATE; tick++) {
      walk();
      step(sim, world, items, {}, nav);
      const sec = tick / TICK_RATE;
      for (const e of sim.events) {
        if (e.type === 'death') {
          const side = (who: number): string =>
            sim.entities.find((c) => c.id === who)?.ai?.faction ?? 'scav';
          const key = `${side(e.target)}<-${side(e.by)}`;
          deaths[key] = (deaths[key] ?? 0) + 1;
        }
        const w = e.type === 'shot' && e.pellet === 0 ? watches.get(e.by) : undefined;
        if (!w || e.type !== 'shot') continue;
        w.shots++;
        const far = Math.hypot(e.toX - e.fromX, e.toY - e.fromY, e.toZ - e.fromZ);
        if (e.hit !== 'character' && far < 2) w.wallShots++;
      }
      for (const c of sim.entities) {
        const ai = c.ai;
        if (!ai || c.health.dead) continue;
        const who = [
          id,
          `${seed}:${c.id}`,
          `${Math.round(sec)}s`,
          c.look?.type ?? 'enemy',
          `${ai.awareness}/${ai.activity}`,
          [r1(c.x), r1(c.y), r1(c.z)],
        ];
        if (
          ![c.x, c.y, c.z, c.yaw, c.pitch, ai.aimError, ai.focusX, ai.focusZ].every(Number.isFinite)
        ) {
          flag('BROKEN', ...who);
          continue;
        }
        let w = watches.get(c.id);
        if (!w) watches.set(c.id, (w = watch(c, tick)));
        const gun = heldWeapon(c);
        if (TRACE === `${seed}:${c.id}` && sec >= FROM && sec < TO) {
          if (ai.activity !== w.activity || ai.target !== w.target || tick % TICK_RATE === 0) {
            const t = sim.entities.find((e) => e.id === ai.target);
            log('TRACE', sec.toFixed(2), `${ai.awareness}/${ai.activity}`, {
              at: [r1(c.x), r1(c.y), r1(c.z)],
              target: ai.target,
              far: t ? r1(Math.hypot(t.x - c.x, t.z - c.z)) : null,
              sees: ai.seesTarget,
              unseen: r1(ai.unseen),
              reaction: r1(ai.reaction),
              stick: [r1(ai.input.moveX), r1(ai.input.moveY)],
              stuck: r1(ai.stuck),
              next: ai.path.slice(ai.pathIndex * 3, ai.pathIndex * 3 + 3).map(r1),
              goal: ai.hasGoal ? [r1(ai.goalX), r1(ai.goalY), r1(ai.goalZ)] : null,
              cover: [r1(ai.coverX), r1(ai.coverZ)],
              reachable: ai.reachable,
              mag: gun?.mag ?? null,
            });
          }
        }
        if (ai.activity !== w.activity) w.activities.push((w.activity = ai.activity));
        if (ai.target !== w.target) w.targets.push((w.target = ai.target));
        const turned = c.yaw - w.yaw;
        w.spin += Math.abs(turned - Math.round(turned / (2 * Math.PI)) * 2 * Math.PI);
        w.yaw = c.yaw;
        if (ai.replans > w.replans) stuck++;
        w.replans = ai.replans;
        if (ai.seesTarget) w.sees++;
        if (gun && gun.mag > 0) w.armed++;
        if (ai.hasGoal) w.goal++;
        if (Math.hypot(ai.input.moveX, ai.input.moveY) > 0.3) w.pushing++;
        if (c.using || (gun?.reloading ?? 0) > 0) w.busy++;
        if (ai.awareness === 'unaware') w.calm++;
        if (tick - w.since < WINDOW * TICK_RATE) continue;

        const most = WINDOW * TICK_RATE * 0.95;
        const moved = Math.hypot(c.x - w.x, c.z - w.z);
        const goal = [r1(ai.goalX), r1(ai.goalY), r1(ai.goalZ)];
        // Standing watch over a spot keeps the goal it walked there by.
        const watching = ai.activity === 'wait';
        if (c.y < world.terrain.heightAt(c.x, c.z) - 15) flag('FELL', ...who);
        if (w.activities.length > 14)
          flag('FLAP', ...who, w.activities.length, w.activities.slice(0, 8).join('>'));
        if (w.targets.length > 5) flag('RETARGET', ...who, w.targets);
        if (w.spin > 30) flag('SPIN', ...who, r1(w.spin), w.activities.slice(0, 6).join('>'));
        if (moved < 0.6 && c.mode === 'ground') {
          if (w.pushing > most) flag('PUSHING', ...who, 'goal', goal);
          // Standing with somewhere to go is waiting (for its squad, or to plan), not stuck.
          else if (w.goal > most && w.pushing > most / 3 && !watching)
            flag('STUCK', ...who, 'goal', goal);
        }
        if (w.sees > most && w.armed > most && w.shots === 0 && w.busy === 0)
          flag('NOSHOT', ...who, 'reaction', r1(ai.reaction), 'target', ai.target);
        if (w.wallShots >= 8 && w.wallShots > w.shots / 2)
          flag('WALLSHOTS', ...who, `${w.wallShots} of ${w.shots}`);
        if (ai.awareness === 'alert' && moved < 0.6 && !w.shots && !w.sees && !w.busy)
          flag('IDLE', ...who, 'unseen', r1(ai.unseen), 'reachable', ai.reachable);
        if (w.busy > most) flag('BUSY', ...who, c.using ? 'med' : 'reload');
        if (w.calm > most && ai.activity === 'follow') {
          const leader = sim.entities.find((e) => e.ai?.squad === ai.squad && !e.ai?.squadSlot);
          const d = leader && !leader.health.dead ? Math.hypot(leader.x - c.x, leader.z - c.z) : 0;
          if (d > 40) flag('LEFTBEHIND', ...who, r1(d), 'm from', leader!.id);
        }
        watches.set(c.id, watch(c, tick));
      }
    }
  }
  log('COUNTS', id, counts, 'replanned', stuck, 'DEATHS', deaths);
}

describe.skipIf(!env.RAID_MONITOR)('raid monitor', () => {
  // Maps are fetched when first needed (content.ts → ensureMap): all of them, for these.
  beforeAll(() => ensureMaps(), 60_000);
  for (const id of MAPS) it(id, () => monitor(id), 600_000);
});
