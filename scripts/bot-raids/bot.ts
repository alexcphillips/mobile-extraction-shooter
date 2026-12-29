// One bot raid, a whole PvP raid played by scripted players through the raid server's own
// loop (roadmap TL-3). RaidLoop spreads the spawns, rolls the loot, starts the AI and makes
// the results; every player is a scripted bot that plays it: loot toward a goal on the way
// to an extraction, fight what it sees, treat itself, then extract. What happened comes back
// as numbers for run.mjs.
//
// The bots read the sim's state, but act only on what a player could know: someone in
// their view cone (or very close) with a clear line, and the direction a hit came from.
// They aim like a decent player, not an aimbot: a reaction delay, then an error that
// shrinks while they track. Imports go through `@mes/shared` so run.mjs can bundle this
// with another git ref's sim (--compare).
import {
  DOOR,
  NavGrid,
  RaidLoop,
  TICK_RATE,
  carriedGrid,
  containerInReach,
  createState,
  equipLoadout,
  extractBlocked,
  extractionAt,
  extractionsOf,
  eyeHeight,
  findPath,
  foundValue,
  marked,
  newCount,
  gearItems,
  heldWeapon,
  itemHeight,
  itemWidth,
  isRevealed,
  spawnCharacter,
  totalHp,
  TOTAL_HP,
  CollisionWorld,
  type Character,
  type CompiledMap,
  type CompiledMarker,
  type EntityId,
  type Gear,
  type InventoryAction,
  type Item,
  type ItemDb,
  type LootContainer,
  type PlayerInput,
  type RaidContent,
  type Recorder,
  type SimState,
} from '@mes/shared';
import { playerKit } from './player-kit';

type Spawn = Extract<CompiledMarker, { type: 'playerSpawn' }>;

/** How the bots play; the defaults are a fair, decent player. */
export const BOT = {
  /** Seen in this cone (half-angle, radians) of where it faces, or this close all round (m). */
  viewHalf: (60 * Math.PI) / 180,
  closeSense: 6,
  /** Sight checks every this many ticks. */
  lookEvery: 3,
  /** First shot this long after first seeing someone (s), a range. */
  reaction: [0.25, 0.5] as const,
  /** Aim error (radians) on first sight, the floor it shrinks to, and how fast (per s). */
  aimStart: 0.06,
  aimFloor: 0.008,
  aimSettle: 2.5,
  /**
   * How much of its own recoil it pulls down and against, as a decent player does (the
   * sim's AI pulls all of it: AI.recoilControl). Without it every burst climbed off its
   * target, and bots hit 6% of their shots to scavs' 17%.
   */
  recoilControl: 0.8,
  /** Holds fire until its sights are this far up (Character.aim), not firing from the hip. */
  aimedFrom: 0.9,
  /** Fires in bursts: held this many ticks of every `burstOf`. */
  burstOn: 6,
  burstOf: 12,
  /** Fights out to this far (m); fog limits sight anyway. */
  fightRange: 120,
  /** Keeps after someone it lost this long (s), turned to where it last saw them. */
  memory: 6,
  /** Treats itself out of a fight below this share of HP, or bleeding. */
  healBelow: 0.7,
  /** Stops looting at a raid time in this range (s), or once it carries this value. */
  lootFor: [600, 1080] as const,
  lootValue: [100000, 300000] as const,
  /** Containers counted toward the goal: detour weight of the way on to the extraction. */
  onTheWay: 0.6,
  /**
   * Gives up on a container after this long at it (s), and on reaching one after this
   * long plus a second for every `reachPace` meters it was away.
   */
  searchFor: 25,
  reachFor: 12,
  reachPace: 2.5,
  /**
   * Its bag is full after this many moves refused in a row with its rig and backpack this
   * full: a move is refused for more than room (a long gun, a slot it can't use), so the
   * refusals alone left bots walking out with empty bags.
   */
  full: 6,
  fullShare: 0.8,
  /** Containers it tries to find a way to before it gives up looting for the raid. */
  lootTries: 24,
  /**
   * One inventory move every this many ticks: a player looks an item over and drags one at
   * a time, so a bag fills over minutes, not seconds.
   */
  moveEvery: 45,
  /** Seconds at a container before the first move: opening it and looking it over. */
  lookFor: 2,
  /**
   * With its bag full, drops what it carries that's worth least a cell for a find worth at
   * least this many times as much a cell, as a player makes room, rather than leaving.
   */
  swapFor: 1.3,
  /**
   * Doesn't head out before this raid time (s), whatever it carries: leaving sooner is a
   * run-through (XP.runThrough), which takes found-in-raid from what it brings out.
   */
  notBefore: 270,
  /** Sprints toward a goal more than this far (m), out of a fight. */
  sprintOver: 25,
} as const;

/** One raid's numbers, for run.mjs to sum. */
export interface RaidReport {
  seed: number;
  ticks: number;
  players: PlayerRow[];
  /** Raid time (s) a bot first saw anyone (AI or player). */
  firstSight: number | null;
  /** Who that was: the seeing player's spawn, 'player' or the AI's type, how far, and where it stood. */
  firstSeen: { spawn: string; who: string; dist: number; x: number; z: number } | null;
  /** Raid time (s) of the first hit a bot gave or took: the first fight. */
  firstHit: number | null;
  /** Raid time (s) two players first saw each other, by spawn pair "a|b" (a < b). */
  pvpSight: Record<string, number>;
  /** Where players fought: [x, z] of each end of every hit a player gave or took. */
  fights: [number, number][];
  /**
   * Every death in the raid, AI against AI too: [raid time (s), x, z, killer, victim], each
   * 'player' or an AI type ('none' for no killer), for when and where fights happen.
   */
  deaths: [number, number, number, string, string][];
  /**
   * Every 10 s, each living AI PMC: [raid time (s), x, z, squad id, its squad's area, and the
   * stop it's heading for as "x,z"], for where squads go over a raid, why, and when they
   * come together.
   */
  pmcTrack: [number, number, number, number, string, string][];
  /** Every 5 s, each living AI: [raid time (s), type, id, x, y, z], for who is at which place (presence.mjs). */
  aiTrack: [number, string, number, number, number, number][];
  /** Each second with gunfire, by who fires: [raid time (s), x, z, 'player' or the AI's type]. */
  shotTrack: [number, number, number, string][];
  /** Shots fired and hits landed (damage events), by 'player' or AI type. */
  accuracy: Record<string, { shots: number; hits: number }>;
  /** Each player's death, in more detail, for how they die (killed by whom, from how far, seen or not). */
  playerDeaths: PlayerDeath[];
  /** By AI type: how many were in the raid, killed players, died (and to players). */
  ai: Record<string, { in: number; kills: number; deaths: number; byPlayers: number }>;
  /**
   * By AI type: how full its rig and backpack were (share of their cells, summed) when it
   * came in and when it died or the raid ended, how many ended over 90% full, and of how many.
   */
  bags: Record<string, { n: number; start: number; end: number; full: number }>;
}

export interface PlayerDeath {
  t: number;
  spawn: string;
  x: number;
  y: number;
  z: number;
  /** 'player', an AI type, or 'none'. */
  killer: string;
  /** Meters from its killer when it died; null if no killer. */
  dist: number | null;
  /** Where its killer stood; null if no killer. */
  from: [number, number] | null;
  /** Whether it had its killer in sight (as its target) at any time before dying. */
  saw: boolean;
  /** Seconds from the first hit it took in this fight to its death. */
  fightSecs: number;
  /** Hits taken in this fight, and hits it landed on its killer. */
  hitsTaken: number;
  /** How many shot it in this fight. */
  attackers: number;
  hitsGiven: number;
  /** What it was doing: 'loot' (at or going to a container), 'extract', 'fight', 'heal'. */
  doing: string;
}

export interface PlayerRow {
  spawn: string;
  how: string;
  /** Raid time (s) they left or died. */
  at: number;
  /** Found-in-raid value brought out (0 unless extracted). */
  value: number;
  /** What killed them: 'player', an AI type, 'bled', 'fall', 'explosion'; null if alive. */
  cause: string | null;
  kills: number;
  pvpKills: number;
  /** Why it stopped looting: its time or value was up, its bag full, or no container it could reach near enough. */
  why: 'time' | 'value' | 'full' | 'nothing' | null;
}

export interface RaidOptions {
  seed: number;
  seconds: number;
  /** Players, each alone; left out, one per player spawn (a full lobby). */
  players?: number;
  /** An extra player spawn, put in for this raid (a deliberately unfair one, to test). */
  addSpawn?: { x: number; z: number; y?: number; yaw?: number };
  /** Takes the raid down, to replay it (run.mjs --replay). */
  record?: Recorder;
}

const rand = (s: { v: number }): number => {
  s.v = (s.v + 0x6d2b79f5) >>> 0;
  let t = s.v;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const between = (s: { v: number }, [a, b]: readonly [number, number]): number =>
  a + (b - a) * rand(s);

const yawTo = (c: { x: number; z: number }, x: number, z: number): number =>
  Math.atan2(-(x - c.x), -(z - c.z));
const angleDiff = (a: number, b: number): number => {
  let d = (a - b) % (2 * Math.PI);
  if (d > Math.PI) d -= 2 * Math.PI;
  if (d < -Math.PI) d += 2 * Math.PI;
  return d;
};

/** Whether nothing solid (glass and leaves aside: leaves hide) is between two points. */
function clear(
  world: CollisionWorld,
  ox: number,
  oy: number,
  oz: number,
  tx: number,
  ty: number,
  tz: number,
): boolean {
  const dx = tx - ox;
  const dy = ty - oy;
  const dz = tz - oz;
  const d = Math.hypot(dx, dy, dz);
  if (d < 1e-6) return true;
  if (world.raycast(ox, oy, oz, dx / d, dy / d, dz / d, d, undefined, true) !== Infinity)
    return false;
  const w = world as unknown as {
    foliageWithin?: (...a: number[]) => boolean;
  };
  return !w.foliageWithin?.(ox, oy, oz, dx / d, dy / d, dz / d, d);
}

interface Goal {
  kind: 'loot' | 'extract';
  x: number;
  y: number;
  z: number;
  /** The container's id, for loot. */
  id: string;
}

class Bot {
  readonly path: number[] = [];
  at = 0;
  goal: Goal | null = null;
  /** Why it stopped looting, once it has (PlayerRow.why). */
  why: PlayerRow['why'] = null;
  /** The tick it set its goal, and how many ticks it gives itself to reach a container. */
  since = 0;
  reachBy = 0;
  /** Containers given up or emptied. */
  readonly done = new Set<string>();
  /** Items it tried to take (taken or refused). */
  readonly tried = new WeakSet<object>();
  /** The last item it tried to take, and its worth a cell, for making room if refused. */
  lastTry: { item: object; perCell: number } | null = null;
  /** The container it's at, and the tick it got there. */
  lookingAt: string | null = null;
  lookFrom = 0;
  /** Everyone it has had as a target this raid, by id. */
  readonly seen = new Set<number>();
  /** The fight it's in: the tick of the first hit it took, hits taken, hits given by target id. */
  hitFirst = -1e9;
  hitLast = -1e9;
  hitsTaken = 0;
  readonly attackers = new Set<number>();
  readonly hitsGiven = new Map<number, number>();
  /** A refused find it would make room for. */
  wantRoom: { item: object; perCell: number } | null = null;
  /** Moves refused in a row: its bag is full. */
  refused = 0;
  lootUntil: number;
  lootValue: number;
  extract: string | null = null;
  // The fight.
  target: Character | null = null;
  seenAt = 0;
  lastSeen = -1e9;
  lx = 0;
  ly = 0;
  lz = 0;
  shotAt = 0;
  aimX = 0;
  aimY = 0;
  // Getting about.
  stuckX = 0;
  stuckZ = 0;
  stuckAt = 0;
  /** Seconds in a row it hasn't got anywhere, and which way it sidesteps meanwhile. */
  stuckSecs = 0;
  sidestep = 1;
  doorAt = -1e9;
  /** Hit by someone unseen: where from, until when to face it. */
  hitFrom: { x: number; z: number; until: number } | null = null;
  seed: number;

  constructor(
    readonly c: Character,
    readonly account: string,
    readonly spawn: string,
    readonly rng: { v: number },
  ) {
    this.lootUntil = between(rng, BOT.lootFor) * TICK_RATE;
    this.lootValue = between(rng, BOT.lootValue);
    this.seed = 1;
  }
}

/** Plays one raid of `map` with bots, and reports it. */
export function botRaid(
  content: RaidContent,
  map: CompiledMap,
  navBytes: Uint8Array,
  opts: RaidOptions,
): RaidReport {
  let m = map;
  if (opts.addSpawn) {
    const first = map.markers.find((x): x is Spawn => x.type === 'playerSpawn')!;
    const w = new CollisionWorld(map.world);
    const { x, z } = opts.addSpawn;
    const y = opts.addSpawn.y ?? w.groundAt(x, z, 0.3, 1e9);
    const extra: Spawn = { ...first, id: 'added-spawn', x, y, z, yaw: opts.addSpawn.yaw ?? 0 };
    m = { ...map, markers: [...map.markers, extra] };
  }
  const spawns = m.markers.filter((x): x is Spawn => x.type === 'playerSpawn');
  // --players 0: one idle observer, as the raid starts its AI only with someone in it; it
  // stands at its spawn and never shoots, and the raid runs its full time.
  const watch = opts.players === 0;
  const count = watch ? 1 : (opts.players ?? spawns.length);
  const loop = new RaidLoop(content, m, navBytes, opts.seconds, opts.seed);
  if (opts.record) loop.recordTo(opts.record);
  const { sim, world, nav } = loop;
  const items = content.items;
  const rng = { v: opts.seed * 2654435761 };
  // Each bot's kit: the fixed player kit, the same on both sides of a --compare.
  const kit = playerKit(items);
  const scratch = createState(opts.seed);
  const kitWorld = new CollisionWorld(m.world);
  for (let i = 0; i < count; i++) {
    const c = spawnCharacter(scratch, kitWorld, 0, 0, 0, 0);
    equipLoadout(c, items, kit, scratch.rng);
    loop.join({
      account: `bot${i}`,
      raid: `r${i}`,
      name: `Bot ${i}`,
      gear: JSON.parse(JSON.stringify(c.gear)) as Gear,
      objectives: null,
      group: `solo:${i}`,
    });
    loop.connection(`bot${i}`, true);
    loop.receive(`bot${i}`, { t: 'ready' });
  }
  // The spread's secret from the seed, so a raid runs the same twice.
  const welcomes = loop.begin([opts.seed >>> 0, (opts.seed ^ 0x9e3779b1) >>> 0]);
  // No one reads the players' views (the bots read the state), and finding each tick's
  // changes for each of them is a quarter of the tick: left out.
  const none = new Map();
  (loop as unknown as { sync: unknown }).sync = {
    next: () => none,
    leave: () => {},
    join: () => null,
    missed: [],
  };
  const bots: Bot[] = [];
  for (const [account, w] of welcomes) {
    const c = sim.entities.find((e) => e.id === w.you)!;
    bots.push(new Bot(c, account, w.spawn, { v: (rng.v ^ (c.id * 7919)) >>> 0 }));
    // the watcher can't be hurt or noticed: a dead one stopped the scavs' refills for the rest of the raid
    if (watch)
      c.admin = {
        infiniteHealth: true,
        infiniteAmmo: false,
        peaceful: true,
        infiniteConsumables: false,
        fast: false,
      } as NonNullable<Character['admin']>;
  }
  const botOf = new Map<EntityId, Bot>(bots.map((b) => [b.c.id, b]));

  const report: RaidReport = {
    seed: opts.seed,
    ticks: 0,
    players: [],
    firstSight: null,
    firstSeen: null,
    firstHit: null,
    pvpSight: {},
    fights: [],
    deaths: [],
    playerDeaths: [],
    accuracy: {},
    pmcTrack: [],
    aiTrack: [],
    shotTrack: [],
    ai: {},
    bags: {},
  };
  const aiSeen = new Set<EntityId>();
  const lastCause = new Map<EntityId, string>();
  const tallies = new Map<string, { kills: number; pvpKills: number; cause: string | null }>();
  for (const b of bots) tallies.set(b.account, { kills: 0, pvpKills: 0, cause: null });
  const aiRow = (type: string) =>
    (report.ai[type] ??= { in: 0, kills: 0, deaths: 0, byPlayers: 0 });

  const bagStart = new Map<EntityId, number>();
  const bagEnd = (c: Character) => {
    const start = bagStart.get(c.id);
    if (start === undefined) return;
    bagStart.delete(c.id);
    const f = bagFill(items, c.gear);
    const row = (report.bags[c.look?.type ?? 'ai'] ??= { n: 0, start: 0, end: 0, full: 0 });
    row.n++;
    row.start += start;
    row.end += f;
    if (f > 0.9) row.full++;
  };

  const shotAt = new Map<number, number>();
  const end = opts.seconds * TICK_RATE + 2 * TICK_RATE;
  while (sim.tick < end && (loop.anyoneIn || watch)) {
    if (sim.tick % (5 * TICK_RATE) === 0)
      for (const e of sim.entities)
        if (e.ai && !e.health.dead)
          report.aiTrack.push([
            sim.tick / TICK_RATE,
            e.look?.type ?? 'ai',
            e.id,
            ...([e.x, e.y, e.z].map((v) => Math.round(v * 10) / 10) as [number, number, number]),
          ]);
    if (sim.tick % (10 * TICK_RATE) === 0)
      for (const e of sim.entities)
        if (e.ai && !e.health.dead && e.look?.type === 'pmc' && e.ai.squad !== undefined) {
          const sq = sim.squads?.find((s) => s.id === e.ai?.squad);
          const to = sim.pois?.[sq?.stop ?? -1];
          report.pmcTrack.push([
            sim.tick / TICK_RATE,
            e.x,
            e.z,
            e.ai.squad,
            sq?.area ?? '',
            to ? `${Math.round(to.x)},${Math.round(to.z)}` : '',
          ]);
        }
    for (const e of sim.entities)
      if (e.ai && !aiSeen.has(e.id)) {
        aiSeen.add(e.id);
        aiRow(e.look?.type ?? 'ai').in++;
        bagStart.set(e.id, bagFill(items, e.gear));
      }
    for (const b of bots) {
      if (b.c.health.dead || !sim.entities.includes(b.c)) continue;
      const input = watch ? idle() : think(b, sim, world, nav, items, bots, report);
      input.seed = b.seed++;
      input.seen = sim.tick;
      loop.receive(b.account, { t: 'input', i: [input] });
    }
    loop.tick();
    const kindOf = (id: EntityId): string | null => {
      if (botOf.has(id)) return 'player';
      const ch = sim.entities.find((x) => x.id === id);
      return ch?.ai ? (ch.look?.type ?? 'ai') : null;
    };
    for (const e of sim.events) {
      if (e.type === 'shot') {
        const k = kindOf(e.by);
        if (k) (report.accuracy[k] ??= { shots: 0, hits: 0 }).shots++;
        const from = sim.entities.find((x) => x.id === e.by);
        const s = Math.floor(sim.tick / TICK_RATE);
        if (k && from && shotAt.get(e.by) !== s) {
          shotAt.set(e.by, s);
          report.shotTrack.push([s, Math.round(from.x), Math.round(from.z), k]);
        }
      }
      if (e.type === 'damage' && e.by && e.by !== e.target && e.cause === 'shot') {
        const k = kindOf(e.by);
        if (k) (report.accuracy[k] ??= { shots: 0, hits: 0 }).hits++;
      }
      if (e.type === 'damage') {
        lastCause.set(e.target, e.cause);
        const victim = botOf.get(e.target);
        const shooter = botOf.get(e.by);
        if (victim || shooter) {
          report.firstHit ??= sim.tick / TICK_RATE;
          const t = sim.entities.find((x) => x.id === e.target);
          const s = sim.entities.find((x) => x.id === e.by);
          if (t) report.fights.push([t.x, t.z]);
          if (s && s !== t) report.fights.push([s.x, s.z]);
        }
        if (victim) {
          // a new fight after 10 s without a hit
          if (sim.tick - victim.hitLast > 10 * TICK_RATE) {
            victim.hitFirst = sim.tick;
            victim.hitsTaken = 0;
            victim.attackers.clear();
          }
          if (e.by && e.by !== e.target) victim.attackers.add(e.by);
          victim.hitLast = sim.tick;
          victim.hitsTaken++;
        }
        if (shooter && e.target !== e.by)
          shooter.hitsGiven.set(e.target, (shooter.hitsGiven.get(e.target) ?? 0) + 1);
        if (victim && !shooter && e.by) {
          const s = sim.entities.find((x) => x.id === e.by);
          if (s) victim.hitFrom = { x: s.x, z: s.z, until: sim.tick + 2 * TICK_RATE };
        }
      } else if (e.type === 'inventory') {
        const b = botOf.get(e.by);
        if (b) {
          b.refused = e.ok ? 0 : b.refused + 1;
          if (!e.ok && b.lastTry) b.wantRoom = b.lastTry;
          b.lastTry = null;
        }
      } else if (e.type === 'death') {
        const victim = botOf.get(e.target);
        const killer = botOf.get(e.by);
        const killerChar = sim.entities.find((x) => x.id === e.by);
        const victimChar = sim.entities.find((x) => x.id === e.target);
        const killerType = killerChar?.ai ? (killerChar.look?.type ?? 'ai') : null;
        const who = (bot: unknown, ch: typeof killerChar) =>
          bot ? 'player' : ch?.ai ? (ch.look?.type ?? 'ai') : 'none';
        if (victim && victimChar) {
          const kc = e.by !== e.target ? killerChar : undefined;
          report.playerDeaths.push({
            t: sim.tick / TICK_RATE,
            spawn: victim.spawn,
            x: victimChar.x,
            y: victimChar.y,
            z: victimChar.z,
            killer: kc ? who(killer, kc) : 'none',
            dist: kc
              ? Math.hypot(kc.x - victimChar.x, kc.y - victimChar.y, kc.z - victimChar.z)
              : null,
            from: kc ? [kc.x, kc.z] : null,
            saw: kc ? victim.seen.has(kc.id) : false,
            fightSecs: (sim.tick - victim.hitFirst) / TICK_RATE,
            hitsTaken: victim.hitsTaken,
            attackers: victim.attackers.size,
            hitsGiven: kc ? (victim.hitsGiven.get(kc.id) ?? 0) : 0,
            doing: victimChar.using
              ? 'heal'
              : victim.target && sim.tick - victim.lastSeen < 3 * TICK_RATE
                ? 'fight'
                : (victim.goal?.kind ?? 'none'),
          });
        }
        if (victimChar)
          report.deaths.push([
            sim.tick / TICK_RATE,
            victimChar.x,
            victimChar.z,
            e.by !== e.target ? who(killer, killerChar) : 'none',
            who(victim, victimChar),
          ]);
        if (killer && e.by !== e.target) {
          const t = tallies.get(killer.account)!;
          t.kills++;
          if (victim) t.pvpKills++;
        }
        if (victim) {
          const why = lastCause.get(e.target);
          tallies.get(victim.account)!.cause = killer
            ? 'player'
            : killerType
              ? killerType
              : why === 'explosion'
                ? 'explosion'
                : why === 'fall'
                  ? 'fall'
                  : 'bled';
          if (killerType) aiRow(killerType).kills++;
        } else if (victimChar?.ai) {
          bagEnd(victimChar);
          const row = aiRow(victimChar.look?.type ?? 'ai');
          row.deaths++;
          if (killer) row.byPlayers++;
        }
      }
    }
  }
  report.ticks = sim.tick;
  for (const e of sim.entities) if (e.ai) bagEnd(e);
  // Anyone with no result when the clock stopped is missing in action, as the raid has it.
  const results = loop.takeResults();
  for (const b of bots) {
    const r = results.find((x) => x.account === b.account);
    const t = tallies.get(b.account)!;
    const extracted = r?.end.how === 'extracted';
    report.players.push({
      spawn: b.spawn,
      how: r?.end.how ?? 'mia',
      at: r ? r.end.seconds : sim.tick / TICK_RATE,
      value: extracted ? foundValue(items, r.end.gear) : 0,
      cause: r?.end.how === 'killed' ? t.cause : null,
      kills: t.kills,
      pvpKills: t.pvpKills,
      why: b.why,
    });
  }
  return report;
}

const idle = (): PlayerInput => ({
  moveX: 0,
  moveY: 0,
  yaw: 0,
  pitch: 0,
  sprint: false,
  crouch: false,
  jump: false,
  fire: false,
  aim: false,
  reload: false,
});

/** One bot's input for this tick. */
function think(
  b: Bot,
  sim: SimState,
  world: CollisionWorld,
  nav: NavGrid,
  items: ItemDb,
  bots: readonly Bot[],
  report: RaidReport,
): PlayerInput {
  const c = b.c;
  const inp = idle();
  inp.yaw = c.yaw;
  if ((sim.tick + c.id) % BOT.lookEvery === 0) look(b, sim, world, bots, report);
  const w = heldWeapon(c);
  const fighting = !!b.target && sim.tick - b.lastSeen < BOT.memory * TICK_RATE;
  if (!fighting) b.target = null;

  // Reload: dry, or out of a fight and low.
  if (w && w.reloading <= 0 && (w.mag === 0 || (!fighting && w.mag < 10))) inp.reload = true;

  if (fighting) {
    fight(b, sim, inp);
    return inp;
  }
  if (b.hitFrom && sim.tick < b.hitFrom.until) {
    // Shot from somewhere it can't see: turn to it and get low.
    inp.yaw = yawTo(c, b.hitFrom.x, b.hitFrom.z);
    inp.crouch = true;
    return inp;
  }
  b.hitFrom = null;

  // Treat itself out of a fight.
  if (c.using) {
    inp.crouch = true;
    return inp;
  }
  if (sim.tick - b.lastSeen > 3 * TICK_RATE) {
    const med = pickMed(c, items);
    if (med) {
      inp.use = med;
      inp.crouch = true;
      return inp;
    }
  }

  // Loot, or go.
  if (!b.goal || b.goal.kind === 'loot') {
    const value = carried(items, c.gear);
    const full = b.refused >= BOT.full && bagFill(items, c.gear) >= BOT.fullShare;
    const early = sim.tick < BOT.notBefore * TICK_RATE;
    const stop = sim.tick >= b.lootUntil || (!early && (value >= b.lootValue || full));
    if (stop) {
      b.why ??= full ? 'full' : value >= b.lootValue ? 'value' : 'time';
      setExtract(b, sim, nav);
    } else if (!b.goal) setLoot(b, sim, world, nav);
  }
  if (!b.goal) {
    // Nothing left to loot on the way: go.
    b.why ??= 'nothing';
    setExtract(b, sim, nav);
    if (!b.goal) return inp;
  }
  const g = b.goal;
  if (g.kind === 'loot') {
    const l = sim.loot.find((x) => x.id === g.id);
    if (!l) {
      b.done.add(g.id);
      b.goal = null;
      return inp;
    }
    if (containerInReach(c, l, world)) {
      loot(b, sim, items, l, inp);
      return inp;
    }
    if (sim.tick - b.since > b.reachBy) {
      b.done.add(g.id);
      b.goal = null;
      return inp;
    }
    // At the end of its path but not quite there: straight to the spot.
    if (b.at * 3 >= b.path.length && Math.hypot(g.x - c.x, g.z - c.z) < 2.5) {
      inp.yaw = yawTo(c, g.x, g.z);
      inp.moveY = 0.5;
      return inp;
    }
  } else {
    const p = extractionAt(sim, c);
    if (p && p.id === g.id) return inp; // Standing in it: the count runs.
  }
  walk(b, sim, world, nav, inp);
  return inp;
}

/** Looks round for anyone it can see; the nearest becomes its target. */
function look(
  b: Bot,
  sim: SimState,
  world: CollisionWorld,
  bots: readonly Bot[],
  report: RaidReport,
): void {
  const c = b.c;
  const ey = eyeHeight(c);
  let best: Character | null = null;
  let bd = Infinity;
  for (const e of sim.entities) {
    if (e === c || e.health.dead) continue;
    const dx = e.x - c.x;
    const dz = e.z - c.z;
    const d = Math.hypot(dx, dz);
    if (d > BOT.fightRange) continue;
    if (d > BOT.closeSense && Math.abs(angleDiff(yawTo(c, e.x, e.z), c.yaw)) > BOT.viewHalf)
      continue;
    if (!clear(world, c.x, ey, c.z, e.x, e.y + e.height * 0.7, e.z)) continue;
    if (!e.ai) {
      const other = bots.find((x) => x.c === e);
      if (other) {
        const [a, z] = [b.spawn, other.spawn].sort();
        const key = `${a}|${z}`;
        report.pvpSight[key] ??= sim.tick / TICK_RATE;
      }
    }
    if (d < bd) {
      bd = d;
      best = e;
    }
  }
  if (!best) return;
  report.firstSight ??= sim.tick / TICK_RATE;
  report.firstSeen ??= {
    spawn: b.spawn,
    who: best.ai ? (best.look?.type ?? 'ai') : 'player',
    dist: bd,
    x: best.x,
    z: best.z,
  };
  if (best !== b.target) {
    b.target = best;
    b.seen.add(best.id);
    b.seenAt = sim.tick;
    b.shotAt = sim.tick + between(b.rng, BOT.reaction) * TICK_RATE;
    b.aimX = (rand(b.rng) * 2 - 1) * BOT.aimStart;
    b.aimY = (rand(b.rng) * 2 - 1) * BOT.aimStart * 0.5;
  }
  b.lastSeen = sim.tick;
  b.lx = best.x;
  b.ly = best.y;
  b.lz = best.z;
}

/** Aims at its target's chest with an error that settles while it tracks, and fires bursts. */
function fight(b: Bot, sim: SimState, inp: PlayerInput): void {
  const c = b.c;
  const t = b.target!;
  const visible = b.lastSeen === sim.tick || sim.tick - b.lastSeen < BOT.lookEvery;
  const tx = visible ? t.x : b.lx;
  const ty = visible ? t.y + t.height * 0.7 : b.ly + 1.2;
  const tz = visible ? t.z : b.lz;
  const d = Math.hypot(tx - c.x, tz - c.z);
  const tracked = (sim.tick - b.seenAt) / TICK_RATE;
  const err = Math.max(BOT.aimFloor / BOT.aimStart, Math.exp(-BOT.aimSettle * tracked));
  inp.yaw = yawTo(c, tx, tz) + b.aimX * err - c.recoilYaw * BOT.recoilControl;
  inp.pitch =
    Math.atan2(ty - eyeHeight(c), Math.max(d, 0.5)) +
    b.aimY * err -
    c.recoilPitch * BOT.recoilControl;
  inp.aim = true;
  // A little side to side, as a player strafes while shooting.
  inp.moveX = Math.sin((sim.tick + c.id * 31) / 18) * 0.6;
  if (visible && !t.health.dead && sim.tick >= b.shotAt && c.aim >= BOT.aimedFrom)
    inp.fire = (sim.tick + c.id) % BOT.burstOf < BOT.burstOn;
  if (t.health.dead) b.target = null;
}

/**
 * Picks the next container: near it, and not far off the way to its extraction. It walks
 * to a spot beside it that the sim would let it loot from (containerInReach), so a nav
 * node on the far side of a wall, or on the floor below a shelf, isn't taken for it.
 */
function setLoot(b: Bot, sim: SimState, world: CollisionWorld, nav: NavGrid): void {
  const c = b.c;
  const ex = pickExtract(b, sim);
  const ranked: [number, LootContainer][] = [];
  for (const l of sim.loot) {
    if (b.done.has(l.id) || !l.grid.items.length) continue;
    const near = Math.hypot(l.x - c.x, l.z - c.z) + Math.abs(l.y - c.y) * 3;
    const on = ex ? Math.hypot(l.x - ex.x, l.z - ex.z) - Math.hypot(c.x - ex.x, c.z - ex.z) : 0;
    ranked.push([near + BOT.onTheWay * on, l]);
  }
  ranked.sort((a, z) => a[0] - z[0]);
  for (const [, l] of ranked.slice(0, BOT.lootTries)) {
    const spot = lootSpot(c, l, world, nav);
    if (!spot) {
      b.done.add(l.id);
      continue;
    }
    b.goal = { kind: 'loot', x: spot.x, y: spot.y, z: spot.z, id: l.id };
    b.since = sim.tick;
    const away = Math.hypot(spot.x - c.x, spot.z - c.z);
    b.reachBy = (BOT.reachFor + away / BOT.reachPace) * TICK_RATE;
    b.stuckSecs = 0;
    plan(b, nav);
    if (b.path.length) return;
    b.done.add(l.id);
  }
  b.goal = null;
}

/** A walkable spot beside a container, in reach of it as the sim judges; the nearest to c. */
function lootSpot(
  c: Character,
  l: LootContainer,
  world: CollisionWorld,
  nav: NavGrid,
): { x: number; y: number; z: number } | null {
  const hx = l.shape?.hx ?? 0;
  const hz = l.shape?.hz ?? 0;
  const yaw = l.shape?.yaw ?? 0;
  const cs = Math.cos(yaw);
  const sn = Math.sin(yaw);
  const from = nav.nearest(c.x, c.y, c.z);
  const probe = { ...c, yaw: 0, lean: 0 } as Character;
  let best: { x: number; y: number; z: number } | null = null;
  let bd = Infinity;
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * 2 * Math.PI;
    const ax = Math.sin(a) * (hx + 0.7);
    const az = Math.cos(a) * (hz + 0.7);
    const x = l.x + ax * cs + az * sn;
    const z = l.z - ax * sn + az * cs;
    const n = nav.nearest(x, l.y, z, 1);
    if (n < 0 || (from >= 0 && nav.component[n] !== nav.component[from])) continue;
    probe.x = nav.nodeX(n);
    probe.y = nav.nodeY(n);
    probe.z = nav.nodeZ(n);
    if (!containerInReach(probe, l, world)) continue;
    const d = Math.hypot(probe.x - c.x, probe.z - c.z);
    if (d < bd) {
      bd = d;
      best = { x: probe.x, y: probe.y, z: probe.z };
    }
  }
  return best;
}

/** The extraction it means to leave by: chosen once, the nearest of those it can use. */
function pickExtract(b: Bot, sim: SimState): { id: string; x: number; z: number } | null {
  const c = b.c;
  const open = extractionsOf(sim, c).filter((p) => extractBlocked(sim, c, p) === null);
  if (!open.length) return null;
  let p = open.find((x) => x.id === b.extract);
  if (!p) {
    // A player picks theirs knowing the map: the nearest, or now and then the next.
    const sorted = [...open].sort(
      (a, z) => Math.hypot(a.x - c.x, a.z - c.z) - Math.hypot(z.x - c.x, z.z - c.z),
    );
    p = sorted[sorted.length > 1 && rand(b.rng) < 0.3 ? 1 : 0]!;
    b.extract = p.id;
  }
  return p;
}

function setExtract(b: Bot, sim: SimState, nav: NavGrid): void {
  if (b.goal?.kind === 'extract') return;
  const p = pickExtract(b, sim);
  if (!p) {
    b.goal = null;
    return;
  }
  const full = sim.raid!.extractions.find((x) => x.id === p.id)!;
  b.goal = { kind: 'extract', x: full.x, y: full.y, z: full.z, id: p.id };
  b.stuckSecs = 0;
  b.since = sim.tick;
  plan(b, nav);
}

function plan(b: Bot, nav: NavGrid): void {
  const c = b.c;
  const g = b.goal!;
  const from = nav.nearest(c.x, c.y, c.z);
  const to = nav.nearest(g.x, g.y, g.z, 3);
  b.path.length = 0;
  b.at = 0;
  if (from >= 0 && to >= 0) findPath(nav, from, to, b.path, undefined, 1.5);
  b.stuckX = c.x;
  b.stuckZ = c.z;
}

/** Along its path: opens doors in the way, jumps when stuck, gives up on a goal it can't reach. */
function walk(b: Bot, sim: SimState, world: CollisionWorld, nav: NavGrid, inp: PlayerInput): void {
  const c = b.c;
  const p = b.path;
  while (b.at * 3 < p.length) {
    const i = b.at * 3;
    if (Math.hypot(p[i]! - c.x, p[i + 2]! - c.z) > 0.7 || Math.abs(p[i + 1]! - c.y) > 1.5) break;
    b.at++;
  }
  let x = b.goal!.x;
  let z = b.goal!.z;
  if (b.at * 3 < p.length) {
    x = p[b.at * 3]!;
    z = p[b.at * 3 + 2]!;
  }
  inp.yaw = yawTo(c, x, z);
  inp.moveY = 1;
  const left = Math.hypot(b.goal!.x - c.x, b.goal!.z - c.z);
  inp.sprint = left > BOT.sprintOver;
  // A closed door on the way: open it.
  if (sim.tick - b.doorAt > TICK_RATE) {
    const door = doorAhead(sim, world, c, x, z);
    if (door >= 0) {
      inp.door = door;
      b.doorAt = sim.tick;
    }
  }
  // Stuck: jump (vaults too); then plan again; then give the goal up.
  if (++b.stuckAt % TICK_RATE === 0) {
    const moved = Math.hypot(c.x - b.stuckX, c.z - b.stuckZ);
    b.stuckX = c.x;
    b.stuckZ = c.z;
    if (moved >= 0.8) {
      b.stuckSecs = 0;
      return;
    }
    b.stuckSecs++;
    if (b.stuckSecs >= 8) {
      if (b.goal!.kind === 'loot') b.done.add(b.goal!.id);
      else b.extract = null;
      b.goal = null;
      b.stuckSecs = 0;
      return;
    }
    if (b.stuckSecs % 3 === 0) plan(b, nav);
    inp.jump = true;
    b.sidestep = rand(b.rng) < 0.5 ? -1 : 1;
  }
  if (b.stuckSecs > 0) inp.moveX = b.sidestep;
}

/** A closed door the line from c to (x, z) crosses, within a player's reach; −1 if none. */
function doorAhead(
  sim: SimState,
  world: CollisionWorld,
  c: Character,
  x: number,
  z: number,
): number {
  for (let i = 0; i < sim.doors.length; i++) {
    const s = sim.doors[i]!;
    if (s.open || s.locked) continue;
    const d = world.doors[i]!;
    if (Math.abs(d.x - c.x) > 4 || Math.abs(d.z - c.z) > 4 || Math.abs(c.y - d.y) > 1) continue;
    if (world.doorDistance(i, false, c.x, c.z) > DOOR.reach - 0.4) continue;
    const cs = Math.cos(d.yaw);
    const sn = Math.sin(d.yaw);
    const az = sn * (c.x - d.x) + cs * (c.z - d.z);
    const ax = cs * (c.x - d.x) - sn * (c.z - d.z);
    // Far enough along the line to be sure which side the way goes.
    const L = Math.hypot(x - c.x, z - c.z) || 1;
    const fx = c.x + ((x - c.x) / L) * 3;
    const fz = c.z + ((z - c.z) / L) * 3;
    const bz = sn * (fx - d.x) + cs * (fz - d.z);
    const bx = cs * (fx - d.x) - sn * (fz - d.z);
    if (az > 0 === bz > 0) continue;
    const t = az / (az - bz);
    if (Math.abs(ax + (bx - ax) * t) > d.width / 2 + 0.5) continue;
    return i;
  }
  return -1;
}

/** At a container: searches it, and takes the best thing found that it hasn't tried yet. */
function loot(b: Bot, sim: SimState, items: ItemDb, l: LootContainer, inp: PlayerInput): void {
  const c = b.c;
  inp.yaw = yawTo(c, l.x, l.z);
  inp.looting = `c:${l.id}`;
  const owner = { kind: 'container' as const, id: l.id };
  if (b.lookingAt !== l.id) {
    b.lookingAt = l.id;
    b.lookFrom = sim.tick;
  }
  if (sim.tick - b.lookFrom < BOT.lookFor * TICK_RATE) return;
  // Refused for room: make some if what it carries is worth enough less, else let it lie.
  if (b.wantRoom && (sim.tick + c.id) % BOT.moveEvery === 0) {
    const want = b.wantRoom;
    b.wantRoom = null;
    const worst = cheapestCarried(c, items);
    if (worst && want.perCell >= worst.perCell * BOT.swapFor) {
      inp.inventory = [
        {
          type: 'move',
          from: { owner: { kind: 'self' }, grid: worst.grid, index: worst.index, item: worst.id },
          to: { owner: { kind: 'ground' } },
        },
      ];
      b.tried.delete(want.item);
      b.refused = 0;
      return;
    }
  }
  let pick = -1;
  let pv = -1;
  let hidden = 0;
  l.grid.items.forEach((g, i) => {
    if (b.tried.has(g.item)) return;
    if (!isRevealed(sim, c, owner, g.item)) {
      hidden++;
      return;
    }
    const v = itemValue(items, g.item);
    if (v > pv) {
      pv = v;
      pick = i;
    }
  });
  if (pick >= 0 && (sim.tick + c.id) % BOT.moveEvery === 0) {
    const g = l.grid.items[pick]!;
    b.tried.add(g.item);
    b.lastTry = { item: g.item, perCell: pv / cells(items, g.item) };
    const action: InventoryAction = {
      type: 'quick',
      from: { owner, grid: 'loot', index: pick, item: g.item.item },
      to: { kind: 'self' },
    };
    inp.inventory = [action];
  }
  if ((pick < 0 && hidden === 0) || sim.tick - b.lookFrom > BOT.searchFor * TICK_RATE) {
    b.done.add(l.id);
    b.goal = null;
  }
}

const itemValue = (items: ItemDb, item: { item: string; count: number }): number =>
  (items.get(item.item)?.value ?? 0) * item.count;

const cells = (items: ItemDb, item: Item): number =>
  Math.max(1, itemWidth(items, item, false) * itemHeight(items, item, false));

/** What it found in this raid and carries in its rig or backpack that's worth least a cell. */
function cheapestCarried(
  c: Character,
  items: ItemDb,
): { grid: 'rig' | 'backpack'; index: number; id: string; perCell: number } | null {
  let best: { grid: 'rig' | 'backpack'; index: number; id: string; perCell: number } | null = null;
  for (const grid of ['rig', 'backpack'] as const) {
    c.gear[grid]?.grid?.items.forEach((g, index) => {
      if (!marked(g.item, 'plain') && !marked(g.item, 'refound')) return;
      const perCell = itemValue(items, g.item) / cells(items, g.item);
      if (!best || perCell < best.perCell) best = { grid, index, id: g.item.item, perCell };
    });
  }
  return best;
}

/** What it picked up in this raid is worth: everything on it it didn't bring in. */
/** The share of a character's rig and backpack cells that items take up. */
function bagFill(items: ItemDb, gear: Gear): number {
  let used = 0;
  let cells = 0;
  for (const g of [gear.rig?.grid, gear.backpack?.grid]) {
    if (!g) continue;
    cells += g.w * g.h;
    for (const i of g.items)
      used += itemWidth(items, i.item, false) * itemHeight(items, i.item, false);
  }
  return cells ? used / cells : 0;
}

function carried(items: ItemDb, gear: Gear): number {
  let n = 0;
  // Worn items and what lies in the pockets, rig and backpack (gearItems lists both).
  for (const i of gearItems(gear)) n += (items.get(i.item)?.value ?? 0) * newCount(i);
  return n;
}

/** A bandage while bleeding, a medkit below BOT.healBelow, from pockets then rig. */
function pickMed(
  c: Character,
  items: ItemDb,
): { grid: number; index: number; item: string } | null {
  const h = c.health;
  const bleeding = h.bleeding.some(Boolean);
  const low = totalHp(h) < TOTAL_HP * BOT.healBelow;
  if (!bleeding && !low) return null;
  for (const effect of ['bandage', 'heal'] as const) {
    if (effect === 'bandage' ? !bleeding : !low) continue;
    for (let g = 0; g < 2; g++) {
      const list = carriedGrid(c.gear, g)?.items;
      if (!list) continue;
      for (let i = 0; i < list.length; i++) {
        const def = items.get(list[i]!.item.item) as { type?: string; effect?: string } | undefined;
        if (def?.type === 'med' && def.effect === effect)
          return { grid: g, index: i, item: list[i]!.item.item };
      }
    }
  }
  return null;
}
