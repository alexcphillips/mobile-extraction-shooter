// The raid runner: how busy a map feels to someone looting it. A bot player walks a looting
// route (nearest loot point of interest, ~40 s at each, on round) while the raid plays out
// headless. It's peaceful, so the AI ignore it and the raid runs as if it weren't there; it
// only watches. Skipped unless asked for:
//   RAID_RUN=1 npx vitest run packages/client/src/raid-runner.measure.test.ts --silent=false
// RAID_MAPS=port (default), RAID_SEEDS=3, RAID_MINUTES (default the raid's),
// VS_AI=<degrees> and SCAV_VS_AI override AI.vsAiError and AI.scavVsAiError (0 for the old
// aim between AI). TRAVEL=off turns off the squads' travel (AI-23: no runs across open
// ground, halts or looks off the path), for a before and after. COVER_TRY=0 has enemies
// find cover, flanks and firing spots at random alone (before AI-32). PLACE=off has squads
// walk straight into a stop and out again (before AI-25; the watch stays). CONTACT=off has
// PMCs fight as before AI-26 (no threat judged: cover on a timer, peeks from where they left).
// READ=off has them roll to hold or push as before AI-27 (no read, no giving up, never wary).
// AIM=off has every enemy aim as before AI-28 (a swing on a sine). NERVE=off has scavs
// never break contact nor hurry to cover under a gun (before AI-30).
// LEAN=off has no enemy lean out to peek or hold a corner, nor crouch holding a spot (before AI-31).
// TUNE=standRange=1e9,leadError=0 runs with those AI numbers changed.
// MARSHAL=on has the Marshal's men (HB-4) in every raid, off in none.
// SPOTS=off has holds search all cover and hand-marked spots ignored (before AI-32b).
// TEMPER=off has no squad lean its decisions by a temperament (before AI-33; the read's
// cover term stays).
// OTHER_GUN=off has no enemy draw its sidearm with its long gun empty (before AI-35).
// SCAVENGE=off has no scav go through a body (before AI-36).
// NOWHERE=off has an enemy shot at by someone unseen go straight at the shot (before AI-38).
// DOORS=off has PMCs open doors from the middle and leave them open (before AI-39).
// Prints one RAIDRUN JSON line per raid and one summary per map:
// - contact: an enemy within sight range with a clear line to the bot (one a real player
//   would have been seen by, or seen). First contact, how many episodes (after 20 s with
//   none), and the longest stretch with none.
// - gunfire: AI shots the bot would hear, with today's falloff (near) and with the distant
//   layer (audio/spatial.ts DISTANT_SHOT); seconds of each minute with any, and the longest
//   silence.
// - route: how squad leaders on their routes spend their time (running, standing, walking).
// - fights between AI: from the killer's first shot to the kill, and its shots in that time.
import {
  AI,
  AIM,
  CollisionWorld,
  createState,
  fillLootContainers,
  findPath,
  NavGrid,
  LEAN,
  NERVE,
  DOORS,
  NOWHERE,
  OTHER_GUN,
  SCAVENGE,
  SPOTS,
  TEMPER,
  openExtractions,
  placeLootContainers,
  CONTACT,
  rollLootSpawns,
  spawnCharacter,
  startEnemies,
  startRaid,
  step,
  syncDoors,
  PLACE,
  READ,
  TICK_RATE,
  TRAVEL,
} from '@mes/shared';
import { beforeAll, describe, it } from 'vitest';
import { DISTANT_SHOT } from './audio/spatial';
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

// Maps are fetched when first needed (content.ts → ensureMap): all of them, for these.
beforeAll(() => ensureMaps());

const RUN = !!import.meta.env.RAID_RUN;
const MAPS = ((import.meta.env.RAID_MAPS as string | undefined) ?? 'calder').split(',');
const SEEDS = +((import.meta.env.RAID_SEEDS as string | undefined) ?? 3);
const MINUTES = import.meta.env.RAID_MINUTES ? +import.meta.env.RAID_MINUTES : null;
if (import.meta.env.VS_AI !== undefined)
  (AI as { vsAiError: number }).vsAiError = +import.meta.env.VS_AI;
if (import.meta.env.TRAVEL === 'off')
  Object.assign(TRAVEL, {
    open: Infinity,
    doorAhead: -1,
    listenEvery: [1e9, 1e9],
    glanceEvery: [1e9, 1e9],
  });
if (import.meta.env.PLACE === 'off')
  Object.assign(PLACE, {
    viewRange: 0,
    between: [0, 0],
    holdChance: 0,
    holdMajor: 0,
    holdSigns: 0,
    leaveFor: 0,
  });
for (const t of ((import.meta.env.TUNE as string | undefined) ?? '').split(',').filter(Boolean)) {
  const [name, value] = t.split('=') as [string, string];
  if (!(name in AI)) throw new Error(`TUNE: no number called ${name}`);
  (AI as unknown as Record<string, number>)[name] = Number(value);
}
if (import.meta.env.CONTACT === 'off') CONTACT.on = false;
if (import.meta.env.READ === 'off') READ.on = false;
if (import.meta.env.AIM === 'off') AIM.on = false;
if (import.meta.env.NERVE === 'off') NERVE.on = false;
if (import.meta.env.LEAN === 'off') LEAN.on = false;
if (import.meta.env.SPOTS === 'off') SPOTS.on = false;
if (import.meta.env.OTHER_GUN === 'off') OTHER_GUN.on = false;
if (import.meta.env.SCAVENGE === 'off') SCAVENGE.on = false;
if (import.meta.env.NOWHERE === 'off') NOWHERE.on = false;
if (import.meta.env.DOORS === 'off') DOORS.on = false;
if (import.meta.env.TEMPER === 'off') TEMPER.on = false;
if (import.meta.env.COVER_TRY !== undefined)
  (AI as { coverTry: number }).coverTry = +import.meta.env.COVER_TRY;
if (import.meta.env.SCAV_VS_AI !== undefined)
  (AI as { scavVsAiError: number }).scavVsAiError = +import.meta.env.SCAV_VS_AI;

/** The bot's pace (m/s): walking, with some sprinting. */
const PACE = 4;
/** Seconds it spends at each loot point. */
const LOOT_TIME = 40;
/** Eye height standing. */
const EYE = 1.6;
/** Today's shot falloff is about inaudible past this share of a shot's loudness. */
const NEAR_SHARE = 0.6;
/** A new contact episode after this many seconds with none. */
const EPISODE_GAP = 20;

const log = (o: object) => console.log('RAIDRUN ' + JSON.stringify(o));
const median = (a: number[]) => {
  if (!a.length) return null;
  const s = [...a].sort((x, y) => x - y);
  return s[Math.floor(s.length / 2)]!;
};
/** The longest run of falses in a per-second record, in seconds. */
const longestGap = (secs: boolean[]) => {
  let best = 0;
  let run = 0;
  for (const s of secs) {
    run = s ? 0 : run + 1;
    if (run > best) best = run;
  }
  return best;
};

/** How far (x, z) is outside a polygon of [x, z] points: 0 inside. */
function outside(points: readonly (readonly number[])[], x: number, z: number): number {
  let inside = false;
  let best = Infinity;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [ax, az] = points[i] as [number, number];
    const [bx, bz] = points[j] as [number, number];
    if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) inside = !inside;
    const dx = bx - ax;
    const dz = bz - az;
    const u = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    best = Math.min(best, Math.hypot(ax + u * dx - x, az + u * dz - z));
  }
  return inside ? 0 : best;
}

function runMap(id: string): void {
  const raid = loadRaid(id);
  const map = loadMap(raid.map);
  const items = loadItems();
  const tables = loadLootTables();
  const { types, loadouts } = loadEnemies();
  const kinds = loadLootContainers();
  // MARSHAL=on puts the Marshal's men (HB-4) in every raid, MARSHAL=off in none, for a
  // before and after; left out, the map's own chance.
  const marshal = import.meta.env.MARSHAL as string | undefined;
  if (marshal !== undefined)
    for (const m of map.markers)
      if (m.type === 'enemySpawn' && m.enemy === 'marshal')
        (m as { chance?: number }).chance = marshal === 'off' ? 0 : 1;
  const world = new CollisionWorld(map.world);
  const nav = new NavGrid(world);
  const patrols = new Map(map.patrols.map((p) => [p.id, p]));
  const spawns = map.markers.filter((m) => m.type === 'playerSpawn');
  const loot = map.markers.filter((m) => m.type === 'poi' && m.kind === 'loot');
  const minutes = MINUTES ?? raid.duration / 60;
  const ticks = minutes * 60 * TICK_RATE;
  const rows: Record<string, number | null>[] = [];

  // Patrol stops the AI can't stand on, or can't reach from the player spawns' ground.
  const s0 = spawns[0]!;
  const main = nav.component[nav.nearest(s0.x, s0.y + 0.2, s0.z)];
  const off: string[] = [];
  for (const p of map.patrols)
    p.points.forEach((pt, i) => {
      const n = nav.nearest(pt.x, pt.y + 0.2, pt.z);
      const far = n < 0 ? Infinity : Math.hypot(nav.nodeX(n) - pt.x, nav.nodeZ(n) - pt.z);
      if (n < 0 || far > 3 || nav.component[n] !== main) off.push(`${p.id}#${i}`);
    });
  log({ map: id, patrolStopsOff: off });
  const stepMs: number[] = [];

  for (let seed = 1; seed <= SEEDS; seed++) {
    const sim = createState(seed);
    const spawn = spawns[(seed * 3) % spawns.length]!;
    const bot = spawnCharacter(sim, world, spawn.x, spawn.z, spawn.yaw, spawn.y + 0.5);
    bot.admin = {
      infiniteHealth: true,
      infiniteAmmo: false,
      peaceful: true,
      infiniteConsumables: false,
    };
    placeLootContainers(sim, map, kinds);
    fillLootContainers(sim, map, items, tables, kinds, loadLootBlends());
    rollLootSpawns(sim, map, items, tables, loadLootBlends());
    startRaid(sim, map, minutes * 60 + 10);
    openExtractions(sim, bot, spawn);
    syncDoors(sim, world, nav);
    startEnemies(sim, world, map, items, { types, loadouts, tables, patrols });

    // The route: nearest unvisited loot point, again and again.
    const left = loot.map((m) => [m.x, m.y, m.z] as const);
    const path: number[] = [];
    let legs = 0;
    let badLegs = 0;
    let walked = 0;
    let wp = 0;
    let wait = 0;
    const nextLeg = () => {
      if (!left.length) left.push(...loot.map((m) => [m.x, m.y, m.z] as const));
      left.sort(
        (a, b) => Math.hypot(a[0] - bot.x, a[2] - bot.z) - Math.hypot(b[0] - bot.x, b[2] - bot.z),
      );
      const [x, y, z] = left.shift()!;
      const from = nav.nearest(bot.x, bot.y + 0.2, bot.z);
      const to = nav.nearest(x, y + 0.2, z);
      const r = findPath(nav, from, to, path, undefined, 2);
      legs++;
      if (r !== 'found') badLegs++;
      wp = 0;
    };
    nextLeg();

    const seenSecs: boolean[] = [];
    const nearSecs: boolean[] = [];
    const farSecs: boolean[] = [];
    let firstContact: number | null = null;
    let episodes = 0;
    let lastSeen = -Infinity;
    const seenBy = new Set<number>();
    /** Each AI's first shot at each target in its current fight: by → target → [tick, shots]. */
    const fights = new Map<number, Map<number, [number, number]>>();
    const fightSecs: number[] = [];
    const fightShots: number[] = [];
    const deaths: Record<string, number> = {};
    const kills: Record<string, number> = {};
    /** Minutes into the raid PMCs killed each other. */
    const pmcPmcMin: number[] = [];
    // A boss's ground (its spawn's zone): seconds any of them spent off it, and how far.
    const grounds = map.markers.flatMap((m) =>
      m.type === 'enemySpawn' && m.ground !== undefined
        ? [map.zones.find((z) => z.id === m.ground)!]
        : [],
    );
    let bossOffS = 0;
    let routeTicks = 0;
    let routeRun = 0;
    let routeStand = 0;
    let bossOffM = 0;
    const alive: Record<string, number>[] = [];
    let near = false;
    let lastHeard = -Infinity;
    const arrivals: { scav: boolean; pmc: boolean; heard: boolean }[] = [];
    let far = false;

    // The bot's own place along its path, put back each tick: physics doesn't steer it.
    let bx = bot.x;
    let by = bot.y;
    let bz = bot.z;
    for (let t = 0; t < ticks; t++) {
      // Walk the bot along its route.
      if (wait > 0) wait--;
      else if (wp * 3 >= path.length) {
        wait = LOOT_TIME * TICK_RATE;
        // Arrived at a loot point: who's about, and has anything been heard lately?
        let scav = false;
        let pmc = false;
        for (const c of sim.entities) {
          if (!c.ai || c.health.dead) continue;
          const d = Math.hypot(c.x - bot.x, c.z - bot.z);
          const f = c.ai.faction ?? 'scav';
          if (f === 'scav' && d < 40) scav = true;
          if (f === 'pmc' && d < 100) pmc = true;
        }
        const heard = t - lastHeard < 60 * TICK_RATE;
        arrivals.push({ scav, pmc, heard });
        nextLeg();
      } else {
        const tx = path[wp * 3]!;
        const ty = path[wp * 3 + 1]!;
        const tz = path[wp * 3 + 2]!;
        const d = Math.hypot(tx - bx, tz - bz);
        const s = PACE / TICK_RATE;
        walked += Math.min(d, s);
        if (d <= s) {
          bx = tx;
          bz = tz;
          by = ty;
          wp++;
        } else {
          bx += ((tx - bx) / d) * s;
          bz += ((tz - bz) / d) * s;
          by += (ty - by) * (s / d);
        }
      }
      bot.x = bx;
      bot.y = by;
      bot.z = bz;
      bot.vx = bot.vz = 0;
      const t0 = performance.now();
      step(sim, world, items, {}, nav);
      stepMs.push(performance.now() - t0);
      for (const c of sim.entities) {
        if (c.health.dead || c.ai?.activity !== 'route') continue;
        routeTicks++;
        if (c.sprinting) routeRun++;
        else if (Math.hypot(c.vx, c.vz) < 0.3) routeStand++;
      }

      for (const e of sim.events) {
        if (e.type === 'shot' && e.pellet === 0) {
          const by = sim.entities.find((c) => c.id === e.by);
          if (!by?.ai) continue;
          const d = Math.hypot(e.fromX - bot.x, e.fromY - bot.y, e.fromZ - bot.z);
          if (d < e.loudness * NEAR_SHARE) near = true;
          if (d < e.loudness * DISTANT_SHOT.reach) lastHeard = t;
          if (d < e.loudness * DISTANT_SHOT.reach) far = true;
          const target = by.ai.target;
          if (target) {
            let m = fights.get(by.id);
            if (!m) fights.set(by.id, (m = new Map()));
            const f = m.get(target);
            if (f && t - f[0] < 60 * TICK_RATE) f[1]++;
            else m.set(target, [t, 1]);
          }
        } else if (e.type === 'death') {
          const dead = sim.entities.find((c) => c.id === e.target);
          const f = dead?.ai?.faction ?? 'player';
          deaths[f] = (deaths[f] ?? 0) + 1;
          const killer = sim.entities.find((c) => c.id === e.by);
          const kf = killer?.ai ? (killer.ai.faction ?? 'scav') : killer ? 'player' : 'other';
          kills[`${f}<-${kf}`] = (kills[`${f}<-${kf}`] ?? 0) + 1;
          // the Marshal's men, apart from the other bosses: who killed them, who they killed
          const men = (c: typeof dead): boolean =>
            ['marshal', 'anvil', 'wren'].includes(c?.look?.type ?? '');
          if (men(dead)) kills[`marshal-men<-${kf}`] = (kills[`marshal-men<-${kf}`] ?? 0) + 1;
          if (men(killer)) kills[`${f}<-marshal-men`] = (kills[`${f}<-marshal-men`] ?? 0) + 1;
          if (f === 'pmc' && kf === 'pmc') pmcPmcMin.push(+(t / TICK_RATE / 60).toFixed(1));
          const fight = fights.get(e.by)?.get(e.target);
          if (dead?.ai && fight) {
            fightSecs.push((t - fight[0]) / TICK_RATE);
            fightShots.push(fight[1]);
          }
        }
      }

      if (t % TICK_RATE === 0) {
        // Who has a clear line to the bot within sight range.
        let seen = false;
        for (const c of sim.entities) {
          if (!c.ai || c.health.dead) continue;
          const dx = bot.x - c.x;
          // eye to eye
          const dy = bot.y - c.y;
          const dz = bot.z - c.z;
          const d = Math.hypot(dx, dy, dz);
          if (d > AI.sightRange || d < 0.5) continue;
          if (world.raycast(c.x, c.y + EYE, c.z, dx / d, dy / d, dz / d, d) < d) continue;
          seen = true;
          seenBy.add(c.id);
        }
        const sec = t / TICK_RATE;
        if (grounds.length) {
          let off = false;
          for (const c of sim.entities) {
            // only bosses held to a ground: the Marshal's men have none
            if (!c.ai || c.health.dead || (c.ai.faction ?? 'scav') !== 'boss' || !c.ai.ground)
              continue;
            let best = Infinity;
            for (const z of grounds) best = Math.min(best, outside(z.points, c.x, c.z));
            if (best > 0) off = true;
            bossOffM = Math.max(bossOffM, best);
          }
          if (off) bossOffS++;
        }
        if (import.meta.env.RAID_TRACE && sec % 60 === 0) {
          let nd = Infinity;
          for (const c of sim.entities)
            if (c.ai && !c.health.dead) nd = Math.min(nd, Math.hypot(c.x - bot.x, c.z - bot.z));
          log({
            trace: sec,
            bot: [bot.x, bot.y, bot.z].map(Math.round),
            ground: +world.terrain.heightAt(bot.x, bot.z).toFixed(1),
            nearestEnemyM: Math.round(nd),
          });
        }
        if (seen) {
          if (firstContact === null) firstContact = sec;
          if (sec - lastSeen > EPISODE_GAP) episodes++;
          lastSeen = sec;
        }
        seenSecs.push(seen);
        nearSecs.push(near);
        farSecs.push(far);
        near = far = false;
        if (t > 0 && t % (5 * 60 * TICK_RATE) === 0) {
          const a: Record<string, number> = {};
          for (const c of sim.entities)
            if (c.ai && !c.health.dead)
              a[c.ai.faction ?? 'scav'] = (a[c.ai.faction ?? 'scav'] ?? 0) + 1;
          alive.push(a);
        }
      }
    }

    const perMin = (secs: boolean[]) =>
      +((secs.filter(Boolean).length / secs.length) * 60).toFixed(1);
    const share = (f: (a: (typeof arrivals)[number]) => boolean) =>
      arrivals.length ? Math.round((arrivals.filter(f).length / arrivals.length) * 100) : null;
    const row = {
      arrivals: arrivals.length,
      // at each loot point reached: a scav within 40 m, a PMC within 100 m, gunfire heard in
      // the last minute, and none of those (%)
      arriveScavPct: share((a) => a.scav),
      arrivePmcPct: share((a) => a.pmc),
      arriveHeardPct: share((a) => a.heard),
      arriveNothingPct: share((a) => !a.scav && !a.pmc && !a.heard),
      firstContactS: firstContact,
      contactEpisodes: episodes,
      enemiesSeen: seenBy.size,
      longestNoContactS: longestGap(seenSecs),
      gunfireNearSecPerMin: perMin(nearSecs),
      gunfireFarSecPerMin: perMin(farSecs),
      longestSilenceNearS: longestGap(nearSecs),
      longestSilenceFarS: longestGap(farSecs),
      aiFights: fightSecs.length,
      aiFightMedianS: median(fightSecs),
      aiFightMedianShots: median(fightShots),
      // squad leaders on their routes: % of that time running and standing (the rest walking)
      routeRunPct: routeTicks ? Math.round((routeRun / routeTicks) * 100) : null,
      routeStandPct: routeTicks ? Math.round((routeStand / routeTicks) * 100) : null,
    };
    rows.push(row);
    log({
      map: id,
      seed,
      minutes,
      botWalkedM: Math.round(walked),
      legs,
      badLegs,
      vsAiError: AI.vsAiError,
      ...row,
      deaths,
      kills,
      pmcPmcMin,
      bossOffGroundS: bossOffS,
      bossOffGroundMaxM: +bossOffM.toFixed(1),
      aliveEvery5min: alive,
    });
  }
  const summary: Record<string, number | null> = {};
  for (const k of Object.keys(rows[0]!))
    summary[k] = median(rows.map((r) => r[k]!).filter((v) => v !== null));
  stepMs.sort((a, b) => a - b);
  summary.stepMeanMs = +(stepMs.reduce((a, b) => a + b, 0) / stepMs.length).toFixed(3);
  summary.stepP99Ms = +stepMs[Math.floor(stepMs.length * 0.99)]!.toFixed(2);
  log({ map: id, summary: 'median of seeds', seeds: SEEDS, vsAiError: AI.vsAiError, ...summary });
}

describe.skipIf(!RUN)('raid runner', () => {
  for (const id of MAPS) it(id, () => runMap(id), 60 * 60 * 1000);
});
