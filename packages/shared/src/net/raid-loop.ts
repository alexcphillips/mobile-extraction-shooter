import type { CompiledMap, CompiledMarker } from '../content/compile';
import type { EnemyDef, LoadoutDef } from '../content/enemies';
import type { LootBlends } from '../content/loot-blends';
import type { ItemDb } from '../content/items';
import { CollisionWorld } from '../world/collision-world';
import { NavGrid } from '../nav/nav-grid';
import { readNavBake } from '../nav/bake';
import { createRng, nextInt, pick, type Rng } from '../rng';
import type { Gear } from '../sim/gear';
import { killCharacter } from '../sim/health';
import { placeLootContainers } from '../sim/looting';
import {
  fillLootContainers,
  rollLootSpawns,
  type LootKinds,
  type LootTables,
} from '../sim/loot-roll';
import {
  knownObjectives,
  leaveAsMissing,
  markBrought,
  openExtractions,
  startQuests,
  startRaid,
  type RaidObjectives,
} from '../sim/raid';
import { Rewind, REWIND_TICKS } from '../sim/rewind';
import type { PatrolDef } from '../sim/ai';
import {
  type AdminCheats,
  createState,
  spawnCharacter,
  type Character,
  type EntityId,
  type PlayerInput,
  type SimEvent,
  type SimState,
} from '../sim/state';
import { moveOnce, step } from '../sim/step';
import { spawnRequested, startEnemies } from '../sim/waves';
import { TICK_RATE } from '../tick';
import { Cushion } from './cushion';
import { NET_MARKS_KEPT, type EndRaidRequest, type NetMark, type RaidPerf } from '../protocol';
import { cleanInput, limitTurn } from './clean-input';
import { mergeInputs } from './inputs';
import { newTally, raidResult, type Tally } from './raid-result';
import { RaidSync } from './raid-sync';
import type { Patch } from './sync';
import { hypot } from '../math';

/*
 * One raid as the raid server runs it (docs/coop.md C14), with no Cloudflare in it: the
 * Durable Object (packages/raid) only feeds it sockets and a timer. Players join while it
 * waits, then it places them (a party together, beside one spawn), puts the AI in clear of
 * them, and sends each their own view (RaidSync). From then on: inputs in, a tick, each
 * player's tick out. Nothing a player sends is trusted beyond their own inputs: their gear
 * and quests come from the API, which read them from the database.
 */

/** A death's detail when no one did it: the profile's history shows it as it is. */
export const NO_KILLER = 'Bled out or fell';

/** The content a raid runs on, as the raid server loads it. */
export interface RaidContent {
  items: ItemDb;
  enemies: ReadonlyMap<string, EnemyDef>;
  loadouts: ReadonlyMap<string, LoadoutDef>;
  lootTables: LootTables;
  lootContainers: LootKinds;
  lootBlends: LootBlends;
}

/** A player let in by the API: who they are and what they bring, from the database. */
export interface RaidJoiner {
  account: string;
  /** Their raid (the API's raids row), which their result ends. */
  raid: string;
  name: string;
  gear: Gear;
  /** What their quests want on this map, and their balance for paid extractions. */
  objectives: RaidObjectives | null;
  /** Players of one group (a party) start together. */
  group: string;
  /**
   * Admin cheats for testing, set only by the API on the dev server (ADMIN): never from a
   * client, and missing everywhere else.
   */
  cheats?: RaidCheats;
}

/** The admin cheats a raid server applies (the client's admin page, on the dev server). */
export interface RaidCheats extends AdminCheats {
  /** Dying or going missing keeps everything (EndRaidRequest.keepGear). */
  keepGear: boolean;
  /** No enemies in the raid, if every player in it asked. */
  noEnemies: boolean;
}

/** What the raid server sends a player once, when the raid starts. */
export interface RaidWelcome {
  t: 'welcome';
  /** The player's own character. */
  you: EntityId;
  /** Their whole first view of the raid (RaidSync.join). */
  state: SimState;
  /** The player spawn they started at. */
  spawn: string;
  /**
   * The characters and names of the player and their party (C21): not strangers, so a
   * modified client can't list who in the raid is a player. A stranger's name comes on a
   * death the player is in (DeathEvent.name).
   */
  players: Record<EntityId, string>;
  /** The characters of the player's own party, themselves left out (aim assist skips them). */
  mates: EntityId[];
}

/**
 * A tick: `n` the sim's tick (taken once, from whichever socket brings it first), `a` the
 * last of the player's inputs it had used (PlayerInput.seed), `p` what changed in their
 * view, `e` the events they saw or heard.
 */
export interface RaidTick {
  t: 'tick';
  n: number;
  a: number;
  p: Patch | null;
  e: SimEvent[];
}

/** Why the raid server closed a player's sockets. */
export interface RaidOver {
  t: 'over';
  why: string;
}

export type ToPlayer = RaidWelcome | RaidTick | RaidOver;

/**
 * What a player sends: ready once its map is loaded; its latest inputs, each message carrying
 * the last few (on two sockets in turn, so a stall on one costs nothing); giving up.
 */
export type ToRaid =
  | { t: 'ready' }
  | { t: 'input'; i: PlayerInput[] }
  | { t: 'giveUp' }
  | { t: 'perf'; perf: RaidPerf };

/** A player's result, for the API (RaidLoop.takeResults). */
export interface RaidResultOut {
  account: string;
  raid: string;
  end: EndRaidRequest;
}

/** The most inputs one message may carry, and the most a player may have waiting. */
export const INPUTS_PER_MESSAGE = 4;
const MOST_WAITING = 90;

/**
 * With no input from a player, they're held where they are (step's held) for this many
 * ticks, to move on their inputs once they come; longer, they stand as anyone without input
 * would (falling, if in the air), and their phone is put right when it's back.
 */
const SILENT_TICKS = 15;

/** A gap in a player's inputs this many ticks or longer is marked (NetMark stall): 100 ms. */
const STALL_MARKED = 3;

/** Adds a NetMark, keeping the latest NET_MARKS_KEPT. */
function mark(marks: NetMark[], m: NetMark): void {
  marks.push(m);
  if (marks.length > NET_MARKS_KEPT) marks.shift();
}

/**
 * The most movement steps a player takes in one tick: one per input taken, so bunched
 * inputs move them as far as their phone showed (step's moveOnce). The cushion takes two
 * at a time to catch up; more is a hidden page come back, whose oldest inputs are merged.
 */
const STEPS_PER_TICK = 3;

/**
 * A player's inputs are each a step their phone already showed, so after a stall they're
 * taken STEPS_PER_TICK at a time, never jumped over (MOST_WAITING bounds the line).
 */
const INPUT_CUSHION = { most: Infinity, burst: STEPS_PER_TICK };

/**
 * Inputs a player may send ahead of the raid's ticks (C16): one a tick, with this many
 * saved up for a burst after a stall. More than that is dropped.
 */
const INPUT_BURST = TICK_RATE;
/**
 * How far behind the last seed taken a reconnecting player's first may be and still be a
 * resend from the same page (a few messages of INPUTS_PER_MESSAGE): further, the page was
 * reloaded and counts from 1 again. A second of ticks.
 */
const RESTARTED = TICK_RATE;
/** How many of a player's recent delays (ticks from what they saw to using the input) are kept. */
const LAG_WINDOW = 2 * TICK_RATE;
/** A shot is judged no further back than the player's usual delay and this. */
const LAG_SLACK = 4;

/**
 * How long a player who lost their connection stands in the raid for it to come back
 * (ticks): a phone switching networks, or the raid server resetting. Then they're missing
 * in action. Standing there they can be shot, as anyone away from the keys could.
 */
export const GRACE_TICKS = 60 * TICK_RATE;

/** What a raid saves to come back from a reset (the raid server's checkpoints, C15). */
export interface RaidCheckpoint {
  v: 1;
  seconds: number;
  sim: SimState;
  seats: {
    joiner: RaidJoiner;
    /** Their character (it may have left the raid). */
    id: EntityId | null;
    spawn: string;
    newest: number;
    used: number;
    tally: Tally;
    /** Their result was made. */
    done: boolean;
  }[];
}

interface Seat {
  joiner: RaidJoiner;
  character: Character | null;
  spawn: string;
  /** Inputs not used yet, merged into one when a tick runs. */
  queue: PlayerInput[];
  last: PlayerInput | null;
  /** The newest input seed taken: older ones (the other socket's copy) are dropped. */
  newest: number;
  /** The last input used (PlayerInput.seed). */
  used: number;
  silent: number;
  givingUp: boolean;
  ready: boolean;
  connected: boolean;
  /** The tick they lost their connection, for the grace; null while connected. */
  goneAt: number | null;
  cushion: Cushion;
  tally: Tally;
  /** Their result was made (it's in RaidLoop's results until taken). */
  done: boolean;
  perf: RaidPerf | null;
  /** Inputs they may still send (INPUT_BURST). */
  tokens: number;
  /** The next input is the first since a welcome: its seed is taken as it comes. */
  fresh: boolean;
  /** Rubber-banding: the raid server's half of RaidNet (inputs dropped, ticks held, merged). */
  net: { dropped: number; held: number; merged: number };
  /** When the connection faltered (NetMark), the latest NET_MARKS_KEPT; not checkpointed. */
  marks: NetMark[];
  /** The tick their inputs stopped coming on, and how many had been dropped by then. */
  stallFrom: number | null;
  stallDropped: number;
  /** Their recent delays, round and round, and how many of each (for the median). */
  lags: Uint8Array;
  lagAt: number;
  lagCount: Uint16Array;
}

type Spawn = Extract<CompiledMarker, { type: 'playerSpawn' }>;

/**
 * The next group's spawn (C19, spawns fair in PvP): the first at random, then one at random
 * from the half of `from` farthest from the spawns already taken (by the nearest of them), so
 * parties start apart while where one starts still says little about where the others are.
 */
export function spreadSpawn<S extends { x: number; z: number }>(
  rng: Rng,
  from: readonly S[],
  taken: readonly S[],
): S {
  if (!taken.length) return pick(rng, from);
  const near = (s: S): number =>
    taken.reduce((d, t) => Math.min(d, hypot(t.x - s.x, t.z - s.z)), Infinity);
  const ranked = [...from].sort((a, b) => near(b) - near(a));
  return pick(rng, ranked.slice(0, Math.ceil(ranked.length / 2)));
}

/**
 * A player's events with the other one's name on a death they're in (DeathEvent.name): the
 * welcome names only their party, so this is how a stranger's name reaches the one who
 * killed them or was killed by them, and nobody else. `nameOf` names players only.
 */
export function nameDeaths(
  events: SimEvent[],
  me: EntityId,
  nameOf: (id: EntityId) => string | undefined,
): SimEvent[] {
  if (!events.some((e) => e.type === 'death')) return events;
  return events.map((e) => {
    if (e.type !== 'death' || (e.by !== me && e.target !== me)) return e;
    const other = e.by === me ? e.target : e.by;
    const name = other !== me ? nameOf(other) : undefined;
    return name ? { ...e, name } : e;
  });
}

export class RaidLoop {
  readonly sim: SimState;
  readonly world: CollisionWorld;
  readonly nav: NavGrid;
  private readonly rewind = new Rewind();
  private readonly seats = new Map<string, Seat>();
  private readonly byId = new Map<EntityId, Seat>();
  private sync: RaidSync | null = null;
  private readonly inputs: Record<EntityId, PlayerInput> = {};
  /** Players whose next input hasn't come this tick (step's held). */
  private readonly held = new Set<EntityId>();
  /** joining: players are let in; running: the raid has started (no one new comes in). */
  phase: 'joining' | 'running' = 'joining';

  constructor(
    private readonly content: RaidContent,
    private readonly map: CompiledMap,
    navBytes: Uint8Array,
    /** How long the raid lasts (s). */
    private readonly seconds: number,
    seed: number,
    /** A saved raid's state, to carry on from (restore). */
    sim?: SimState,
  ) {
    this.world = new CollisionWorld(map.world);
    const bake = readNavBake(navBytes);
    this.nav = bake ? new NavGrid(this.world, bake) : new NavGrid(this.world);
    this.sim = sim ?? createState(seed);
  }

  /** What to save to come back from a reset: the state and who's who. */
  checkpoint(): RaidCheckpoint {
    return {
      v: 1,
      seconds: this.seconds,
      sim: this.sim,
      seats: [...this.seats.values()].map((s) => ({
        joiner: s.joiner,
        id: s.character?.id ?? null,
        spawn: s.spawn,
        newest: s.newest,
        used: s.used,
        tally: s.tally,
        done: s.done,
      })),
    };
  }

  /**
   * A raid carried on from its checkpoint (`saved`, parsed back from JSON), running, with
   * no one connected: each player's grace starts again now, and each gets a whole new view
   * when they reconnect. What happened since the checkpoint is lost.
   */
  static restore(
    content: RaidContent,
    map: CompiledMap,
    navBytes: Uint8Array,
    saved: RaidCheckpoint,
  ): RaidLoop {
    const loop = new RaidLoop(content, map, navBytes, saved.seconds, 0, saved.sim);
    const { sim } = loop;
    sim.events = [];
    for (const s of saved.seats) {
      const character = sim.entities.find((e) => e.id === s.id) ?? null;
      const seat = loop.seat(s.joiner);
      Object.assign(seat, {
        character,
        spawn: s.spawn,
        newest: s.newest,
        used: s.used,
        // A tally saved before a field was added gets that field's start.
        tally: { ...newTally(), ...s.tally },
        done: s.done ?? false,
      });
      seat.goneAt = sim.tick;
      // What was lost: from the checkpoint to now isn't known here, so 0 (raid-lag.mjs).
      seat.marks.push({ at: sim.tick, kind: 'reset', ticks: 0, amount: 0 });
      loop.seats.set(s.joiner.account, seat);
      if (character) loop.byId.set(character.id, seat);
    }
    loop.sync = new RaidSync(sim, loop.world, map.environment?.fogFar ?? 150, content.items);
    loop.phase = 'running';
    return loop;
  }

  private seat(joiner: RaidJoiner): Seat {
    return {
      joiner,
      character: null,
      spawn: '',
      queue: [],
      last: null,
      newest: 0,
      used: 0,
      silent: 0,
      givingUp: false,
      ready: false,
      connected: false,
      goneAt: null,
      cushion: new Cushion(INPUT_CUSHION),
      tally: newTally(),
      done: false,
      perf: null,
      tokens: INPUT_BURST,
      fresh: true,
      net: { dropped: 0, held: 0, merged: 0 },
      marks: [],
      stallFrom: null,
      stallDropped: 0,
      lags: new Uint8Array(LAG_WINDOW),
      lagAt: 0,
      lagCount: new Uint16Array(REWIND_TICKS + 1),
    };
  }

  /**
   * Lets a player in, while the raid is still waiting; false once it has started. They
   * count as connected once their first socket is (connection).
   */
  join(joiner: RaidJoiner): boolean {
    if (this.phase !== 'joining') return this.seats.has(joiner.account);
    if (this.seats.has(joiner.account)) return true;
    this.seats.set(joiner.account, this.seat(joiner));
    return true;
  }

  /** How many players have joined, and how many of them are connected. */
  get joined(): number {
    return this.seats.size;
  }

  get connected(): number {
    let n = 0;
    for (const s of this.seats.values()) if (s.connected) n++;
    return n;
  }

  /**
   * Starts the raid with those who joined: each group at its own spawn (spreadSpawn), its
   * players side by side; the loot rolled; the AI put in clear of them. Returns each
   * player's welcome.
   */
  begin(): Map<string, RaidWelcome> {
    const { sim, world, map, content } = this;
    const rng = createRng(sim.rng.s ^ 0x5bd1e995);
    const spawns = map.markers.filter((m): m is Spawn => m.type === 'playerSpawn');
    if (!spawns.length) throw new Error(`${map.id} has no player spawns`);
    const free = [...spawns];
    const taken: Spawn[] = [];
    const groups = new Map<string, Seat[]>();
    for (const s of this.seats.values()) {
      const g = groups.get(s.joiner.group);
      if (g) g.push(s);
      else groups.set(s.joiner.group, [s]);
    }
    for (const members of groups.values()) {
      const spawn = spreadSpawn(rng, free.length ? free : spawns, taken);
      if (free.includes(spawn)) free.splice(free.indexOf(spawn), 1);
      taken.push(spawn);
      // Side by side across the spawn's facing, either side of it in turn.
      const rx = Math.cos(spawn.yaw);
      const rz = -Math.sin(spawn.yaw);
      members.forEach((s, i) => {
        const side = i ? (i % 2 ? -1 : 1) * Math.ceil(i / 2) * 0.9 : 0;
        const c = spawnCharacter(
          sim,
          world,
          spawn.x + rx * side,
          spawn.z + rz * side,
          spawn.yaw,
          spawn.y + 0.5,
        );
        c.gear = JSON.parse(JSON.stringify(s.joiner.gear)) as Gear;
        markBrought(c);
        const cheats = s.joiner.cheats;
        if (cheats) {
          const { keepGear: _k, noEnemies: _n, ...sim } = cheats;
          if (Object.values(sim).some(Boolean)) c.admin = sim;
        }
        s.character = c;
        s.spawn = spawn.id;
        this.byId.set(c.id, s);
      });
    }
    // Players' spread mixes this in, which no phone knows (weapons.ts shotRng).
    sim.shotSalt = nextInt(sim.rng, 0x7fffffff);
    placeLootContainers(sim, map, content.lootContainers);
    fillLootContainers(
      sim,
      map,
      content.items,
      content.lootTables,
      content.lootContainers,
      content.lootBlends,
    );
    rollLootSpawns(sim, map, content.items, content.lootTables, content.lootBlends);
    startRaid(sim, map, this.seconds);
    for (const s of this.seats.values()) {
      const c = s.character!;
      openExtractions(
        sim,
        c,
        spawns.find((m) => m.id === s.spawn)!,
      );
      if (s.joiner.objectives)
        startQuests(sim, map, content.items, c.id, {
          ...knownObjectives(map, content.items, s.joiner.objectives),
          ...(s.joiner.objectives.balance !== undefined
            ? { balance: s.joiner.objectives.balance }
            : {}),
        });
    }
    const patrols = new Map<string, PatrolDef>((map.patrols ?? []).map((p) => [p.id, p]));
    // The no enemies cheat (dev server only) holds only if everyone in the raid asked.
    const noEnemies = [...this.seats.values()].every((s) => s.joiner.cheats?.noEnemies);
    if (!noEnemies)
      startEnemies(sim, world, map, content.items, {
        types: content.enemies,
        loadouts: content.loadouts,
        tables: content.lootTables,
        patrols,
      });
    this.sync = new RaidSync(sim, world, map.environment?.fogFar ?? 150, content.items);
    const out = new Map<string, RaidWelcome>();
    // Those not connected now get theirs when they are (connection); their grace runs.
    for (const [account, s] of this.seats)
      if (s.connected) out.set(account, this.welcome(s));
      else s.goneAt = sim.tick;
    this.phase = 'running';
    return out;
  }

  /** Whether everyone still connected has loaded the map. */
  get allReady(): boolean {
    for (const s of this.seats.values()) if (s.connected && !s.ready) return false;
    return true;
  }

  /** A player's message. Anything malformed is dropped. */
  receive(account: string, m: ToRaid): void {
    const s = this.seats.get(account);
    if (!s) return;
    if (m.t === 'ready') s.ready = true;
    else if (m.t === 'giveUp') s.givingUp = true;
    else if (m.t === 'perf' && typeof m.perf === 'object' && m.perf !== null)
      s.perf = m.perf; // Checked by the API with the result; for the admin board only.
    else if (m.t === 'input' && Array.isArray(m.i))
      for (const raw of m.i.slice(-INPUTS_PER_MESSAGE)) {
        // Each input comes on both sockets, and in the next few messages too: take it once.
        const seed = (raw as { seed?: unknown } | null)?.seed;
        if (typeof seed !== 'number') continue;
        // Back on a new socket from a reloaded page, which counts its seeds from 1 again:
        // further behind than any resend of recent inputs, so it starts their count over.
        // Without this every input is dropped until the new count passes the old one.
        if (s.fresh && seed < s.newest - RESTARTED) {
          s.newest = seed - 1;
          s.used = s.newest;
        }
        if (seed <= s.newest) continue;
        if (s.fresh) {
          s.fresh = false;
          s.newest = seed - 1;
        }
        // No faster than the ticks (INPUT_BURST): refused, it's offered again in the next
        // few messages, or skipped over.
        if (s.tokens < 1) continue;
        const i = cleanInput(raw);
        if (!i) continue;
        // Inputs before it that never came (a stall longer than the few each message
        // carries) are gone: skipped over, or the player would be refused from here on.
        // Skipping picks no roll: the spread mixes in the raid's secret (C21).
        s.net.dropped += seed - s.newest - 1;
        s.tokens--;
        s.newest = seed;
        s.queue.push(i);
        if (s.queue.length > MOST_WAITING) {
          s.queue.shift();
          s.net.dropped++;
        }
      }
  }

  /**
   * A player's sockets are all gone, or one is back. Gone, their view stops being kept;
   * back once the raid is running, they get a whole new one: the welcome returned.
   */
  connection(account: string, connected: boolean): RaidWelcome | null {
    const s = this.seats.get(account);
    if (!s || s.connected === connected) return null;
    s.connected = connected;
    s.goneAt = connected ? null : this.sim.tick;
    const c = s.character;
    if (!c || !this.sync) return null;
    if (!connected) {
      this.sync.leave(c.id);
      return null;
    }
    // Out of the raid while they were away (missing in action, or it ended): nothing to see.
    if (this.out(account)) return null;
    // Inputs from before they went are stale.
    s.queue.length = 0;
    s.cushion = new Cushion(INPUT_CUSHION);
    s.fresh = true;
    return this.welcome(s);
  }

  private welcome(s: Seat): RaidWelcome {
    const c = s.character!;
    const players: Record<EntityId, string> = {};
    const mates: EntityId[] = [];
    for (const o of this.seats.values()) {
      if (!o.character || o.joiner.group !== s.joiner.group) continue;
      players[o.character.id] = o.joiner.name;
      if (o !== s) mates.push(o.character.id);
    }
    const state = this.sync!.join(this.sim, c.id) as unknown as SimState;
    return { t: 'welcome', you: c.id, state, spawn: s.spawn, players, mates };
  }

  /**
   * Whether anyone is still in the raid: alive in it, connected or in their grace to come
   * back. Once no one is, the raid stops: it never runs on for the AI alone.
   */
  get anyoneIn(): boolean {
    if (this.phase === 'joining') return [...this.seats.values()].some((s) => s.connected);
    for (const s of this.seats.values()) {
      const c = s.character;
      if (c && this.sim.entities.includes(c) && !c.health.dead) return true;
    }
    return false;
  }

  /**
   * Whether a player is out of the raid: dead (you're out the moment you die, with nothing
   * more to watch), left it (extracted, or out of time), or never got in.
   */
  out(account: string): boolean {
    const c = this.seats.get(account)?.character;
    return !c || c.health.dead || !this.sim.entities.includes(c);
  }

  /** One tick of the raid; returns each connected player's message for it. */
  tick(): Map<string, RaidTick> {
    const { sim, inputs, held } = this;
    for (const k in inputs) delete inputs[k];
    held.clear();
    for (const s of this.seats.values()) {
      s.tokens = Math.min(INPUT_BURST, s.tokens + 1);
      const c = s.character;
      if (!c) continue;
      // Gone longer than the grace: missing in action.
      if (s.goneAt !== null && sim.tick - s.goneAt >= GRACE_TICKS && sim.entities.includes(c)) {
        // Before the step, which clears the tick's events: finished here, not counted.
        const dead = c.health.dead;
        leaveAsMissing(sim, c);
        if (!dead) this.finish(s, 'mia', 'Lost connection');
      }
      if (!sim.entities.includes(c)) continue;
      const now = s.queue.splice(0, s.cushion.take(s.queue.length));
      let merged = mergeInputs(now, s.last);
      if (now.length) {
        if (s.stallFrom !== null) this.endStall(s);
        s.silent = 0;
        s.used = now[now.length - 1]!.seed ?? s.used;
        s.net.merged += Math.max(0, now.length - STEPS_PER_TICK);
        // Each input moves them once, as on their phone: all but the last here, turned no
        // faster than a flick, and the last with the tick. Shots and presses go merged.
        for (let k = Math.max(0, now.length - STEPS_PER_TICK); k < now.length - 1; k++) {
          const i = now[k]!;
          moveOnce(sim, c, { ...i, yaw: limitTurn(c.yaw, i.yaw) }, this.world);
        }
      } else if (merged) {
        if (s.stallFrom === null) {
          s.stallFrom = sim.tick;
          s.stallDropped = s.net.dropped;
        }
        if (++s.silent > SILENT_TICKS) {
          merged = { ...merged, moveX: 0, moveY: 0, sprint: false, fire: false, aim: false };
          merged.investigate = false;
          merged.looting = null;
          merged.switch = null;
        } else {
          held.add(c.id);
          s.net.held++;
        }
      }
      if (merged) {
        // Turned no faster than a flick allows, from where they face now.
        merged.yaw = limitTurn(c.yaw, merged.yaw);
        if (merged.seen !== undefined) merged.seen = this.judgedAt(s, merged.seen, now.length > 0);
        s.last = merged;
        inputs[c.id] = merged;
      }
    }
    step(sim, this.world, this.content.items, inputs, this.nav, this.rewind, held);
    // Admin spawner guns, for a player the API gave cheats (the dev server only).
    for (const e of sim.events) {
      if (e.type !== 'spawnRequest' || !this.byId.get(e.by)?.joiner.cheats) continue;
      const { items, enemies, loadouts, lootTables } = this.content;
      spawnRequested(sim, this.world, items, { types: enemies, loadouts, tables: lootTables }, e);
    }
    // After the step, so their death is among its events (counted, and seen by others).
    for (const s of this.seats.values()) {
      if (!s.givingUp) continue;
      s.givingUp = false;
      const c = s.character;
      if (c && sim.entities.includes(c) && !c.health.dead) {
        killCharacter(sim, c, 0);
        this.finish(s, 'killed', 'Gave up');
      }
    }
    this.rewind.record(sim);
    this.count();
    const out = new Map<string, RaidTick>();
    for (const [id, t] of this.sync!.next(sim)) {
      const s = this.byId.get(id)!;
      if (s.connected)
        out.set(s.joiner.account, {
          t: 'tick',
          n: sim.tick,
          a: s.used,
          p: t.p,
          e: nameDeaths(t.e, id, (c) => this.byId.get(c)?.joiner.name),
        });
    }
    return out;
  }

  /**
   * The tick a player's shots are judged by (Rewind): what they say they saw, but no
   * further back than the raid server's own measure of their delay (the median of their
   * recent ones) and LAG_SLACK, nor than REWIND_TICKS, nor ahead of now. A cheat claiming
   * to have seen an older tick, to hit someone already behind cover, gets the limit.
   */
  private judgedAt(s: Seat, seen: number, fresh: boolean): number {
    const now = this.sim.tick;
    const lag = Math.max(0, Math.min(REWIND_TICKS, now - seen));
    if (fresh) {
      if (s.lagAt >= LAG_WINDOW) s.lagCount[s.lags[s.lagAt % LAG_WINDOW]!]!--;
      s.lags[s.lagAt % LAG_WINDOW] = lag;
      s.lagCount[lag]!++;
      s.lagAt++;
    }
    const n = Math.min(s.lagAt, LAG_WINDOW);
    let median = 0;
    for (let seen = 0, k = 0; k <= REWIND_TICKS; k++) {
      seen += s.lagCount[k]!;
      if (seen * 2 >= n) {
        median = k;
        break;
      }
    }
    return now - Math.min(lag, median + LAG_SLACK, REWIND_TICKS);
  }

  private readonly results: RaidResultOut[] = [];

  /** The tick's kills, searches, deaths and leavings, for each player's tally and result. */
  private count(): void {
    const { sim } = this;
    for (const e of sim.events) {
      if (e.type === 'death') {
        const killer = this.byId.get(e.by);
        const victim = this.byId.get(e.target);
        if (killer && e.target !== e.by) {
          killer.tally.kills++;
          const enemy = sim.entities.find((x) => x.id === e.target)?.look?.type;
          if (enemy) killer.tally.killed.push(e.head ? { enemy, head: true } : { enemy });
          // A player killed, not one of the killer's own party: the rankings' player kills.
          if (victim && victim.joiner.group !== killer.joiner.group) {
            killer.tally.players++;
            if (e.head) killer.tally.playerHeads++;
          }
        }
        if (victim) this.finish(victim, 'killed', this.nameOf(e.by));
      } else if (e.type === 'search') {
        const s = this.byId.get(e.by);
        if (s) s.tally.searched++;
      } else if (e.type === 'leave') {
        const s = this.byId.get(e.by);
        if (!s) continue;
        const at = sim.raid?.extractions.find((x) => x.id === e.at);
        const why = at ? `at ${at.name}` : s.goneAt !== null ? 'Lost connection' : 'Time ran out';
        this.finish(s, e.how, why);
      }
    }
  }

  private nameOf(id: EntityId): string {
    if (id === 0) return NO_KILLER;
    const s = this.byId.get(id);
    if (s) return s.joiner.name;
    const type = this.sim.entities.find((x) => x.id === id)?.look?.type;
    return (type && this.content.enemies.get(type)?.name) || 'Unknown';
  }

  private finish(s: Seat, how: EndRaidRequest['how'], detail: string): void {
    if (s.done || !s.character) return;
    s.done = true;
    const end = raidResult(
      this.sim,
      s.character,
      how,
      detail,
      s.tally,
      this.content.enemies,
      s.spawn,
    );
    // The phone's half of the rubber-banding comes with its perf; the rest is counted here.
    const { net: device, ...perf } = s.perf ?? {};
    if (s.perf) end.perf = perf as RaidPerf;
    // The API honors it only on the dev server (raids.ts).
    if (s.joiner.cheats?.keepGear) end.keepGear = true;
    // Dying mid-stall is the case the marks are for: kept as far as it got.
    if (s.stallFrom !== null) this.endStall(s);
    const { marks: phone, ...counts } = device ?? {};
    const marks = [...s.marks, ...(Array.isArray(phone) ? phone : [])].sort((a, b) => a.at - b.at);
    end.net = { ...s.net, ...counts, ...(marks.length ? { marks } : {}) };
    this.results.push({ account: s.joiner.account, raid: s.joiner.raid, end });
  }

  /** Their inputs are back (or their raid is over): the stall is marked if it was long enough. */
  private endStall(s: Seat): void {
    const ticks = this.sim.tick - s.stallFrom!;
    if (ticks >= STALL_MARKED)
      mark(s.marks, { at: s.stallFrom!, kind: 'stall', ticks, amount: s.net.dropped - s.stallDropped });
    s.stallFrom = null;
  }

  /**
   * The raid server's own ticks ran `behind` real time, and `skipped` of them were never run:
   * marked for everyone in it, as everyone felt it.
   */
  late(behind: number, skipped: number): void {
    for (const s of this.seats.values())
      if (!s.done) mark(s.marks, { at: this.sim.tick, kind: 'late', ticks: behind, amount: skipped });
  }

  /**
   * A player whose result was already made (the raid server kept it, then carried on from
   * an older checkpoint): out of the raid as they were, with no second result. A body stays.
   */
  settled(account: string): void {
    const s = this.seats.get(account);
    if (!s) return;
    s.done = true;
    const c = s.character;
    if (c && !c.health.dead && this.sim.entities.includes(c))
      this.sim.entities.splice(this.sim.entities.indexOf(c), 1);
  }

  /** Results made since last asked, for the API: each player's once, as they leave or die. */
  takeResults(): RaidResultOut[] {
    return this.results.splice(0);
  }

  /** Changes RaidSync found that nothing marked (a missing touch): should stay empty. */
  get missed(): readonly string[] {
    return this.sync?.missed ?? [];
  }
}
