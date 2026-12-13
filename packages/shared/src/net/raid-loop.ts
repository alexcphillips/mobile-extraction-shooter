import type { CompiledMap, CompiledMarker } from '../content/compile';
import type { EnemyDef, LoadoutDef } from '../content/enemies';
import type { ItemDb } from '../content/items';
import { CollisionWorld } from '../world/collision-world';
import { NavGrid } from '../nav/nav-grid';
import { readNavBake } from '../nav/bake';
import { createRng, pick } from '../rng';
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
  markBrought,
  openExtractions,
  startQuests,
  startRaid,
  type RaidObjectives,
} from '../sim/raid';
import { Rewind } from '../sim/rewind';
import type { PatrolDef } from '../sim/ai';
import {
  createState,
  spawnCharacter,
  type Character,
  type EntityId,
  type PlayerInput,
  type SimEvent,
  type SimState,
} from '../sim/state';
import { step } from '../sim/step';
import { startEnemies } from '../sim/waves';
import { Cushion } from './cushion';
import { mergeInputs } from './inputs';
import { RaidSync } from './raid-sync';
import type { Patch } from './sync';

/*
 * One raid as the raid server runs it (docs/coop.md C14), with no Cloudflare in it: the
 * Durable Object (packages/raid) only feeds it sockets and a timer. Players join while it
 * waits, then it places them (a party together, beside one spawn), puts the AI in clear of
 * them, and sends each their own view (RaidSync). From then on: inputs in, a tick, each
 * player's tick out. Nothing a player sends is trusted beyond their own inputs: their gear
 * and quests come from the API, which read them from the database.
 */

/** The content a raid runs on, as the raid server loads it. */
export interface RaidContent {
  items: ItemDb;
  enemies: ReadonlyMap<string, EnemyDef>;
  loadouts: ReadonlyMap<string, LoadoutDef>;
  lootTables: LootTables;
  lootContainers: LootKinds;
}

/** A player let in by the API: who they are and what they bring, from the database. */
export interface RaidJoiner {
  account: string;
  name: string;
  gear: Gear;
  /** What their quests want on this map, and their balance for paid extractions. */
  objectives: RaidObjectives | null;
  /** Players of one group (a party) start together. */
  group: string;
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
  /** Every player's character and name. */
  players: Record<EntityId, string>;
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
export type ToRaid = { t: 'ready' } | { t: 'input'; i: PlayerInput[] } | { t: 'giveUp' };

/** The most inputs one message may carry, and the most a player may have waiting. */
export const INPUTS_PER_MESSAGE = 4;
const MOST_WAITING = 90;

/** With no input from a player for this many ticks, they stop rather than carry on as they were. */
const SILENT_TICKS = 15;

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
  cushion: Cushion;
}

type Spawn = Extract<CompiledMarker, { type: 'playerSpawn' }>;

export class RaidLoop {
  readonly sim: SimState;
  readonly world: CollisionWorld;
  readonly nav: NavGrid;
  private readonly rewind = new Rewind();
  private readonly seats = new Map<string, Seat>();
  private readonly byId = new Map<EntityId, Seat>();
  private sync: RaidSync | null = null;
  private readonly inputs: Record<EntityId, PlayerInput> = {};
  /** joining: players are let in; running: the raid has started (no one new comes in). */
  phase: 'joining' | 'running' = 'joining';

  constructor(
    private readonly content: RaidContent,
    private readonly map: CompiledMap,
    navBytes: Uint8Array,
    /** How long the raid lasts (s). */
    private readonly seconds: number,
    seed: number,
  ) {
    this.world = new CollisionWorld(map.world);
    const bake = readNavBake(navBytes);
    this.nav = bake ? new NavGrid(this.world, bake) : new NavGrid(this.world);
    this.sim = createState(seed);
  }

  /**
   * Lets a player in, while the raid is still waiting; false once it has started. They
   * count as connected once their first socket is (connection).
   */
  join(joiner: RaidJoiner): boolean {
    if (this.phase !== 'joining') return this.seats.has(joiner.account);
    if (this.seats.has(joiner.account)) return true;
    this.seats.set(joiner.account, {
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
      cushion: new Cushion(),
    });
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
   * Starts the raid with those who joined: each group at its own spawn, picked at random,
   * its players side by side; the loot rolled; the AI put in clear of them. Returns each
   * player's welcome.
   */
  begin(): Map<string, RaidWelcome> {
    const { sim, world, map, content } = this;
    const rng = createRng(sim.rng.s ^ 0x5bd1e995);
    const spawns = map.markers.filter((m): m is Spawn => m.type === 'playerSpawn');
    if (!spawns.length) throw new Error(`${map.id} has no player spawns`);
    const free = [...spawns];
    const groups = new Map<string, Seat[]>();
    for (const s of this.seats.values()) {
      const g = groups.get(s.joiner.group);
      if (g) g.push(s);
      else groups.set(s.joiner.group, [s]);
    }
    for (const members of groups.values()) {
      const spawn = pick(rng, free.length ? free : spawns);
      free.splice(free.indexOf(spawn), 1);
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
        s.character = c;
        s.spawn = spawn.id;
        this.byId.set(c.id, s);
      });
    }
    placeLootContainers(sim, map, content.lootContainers);
    fillLootContainers(sim, map, content.items, content.lootTables, content.lootContainers);
    rollLootSpawns(sim, map, content.items, content.lootTables);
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
    startEnemies(sim, world, map, content.items, {
      types: content.enemies,
      loadouts: content.loadouts,
      tables: content.lootTables,
      patrols,
    });
    this.sync = new RaidSync(sim, world, map.environment?.fogFar ?? 150);
    const out = new Map<string, RaidWelcome>();
    // Those not connected now get theirs when they are (connection).
    for (const [account, s] of this.seats) if (s.connected) out.set(account, this.welcome(s));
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
    else if (m.t === 'input' && Array.isArray(m.i))
      for (const i of m.i.slice(-INPUTS_PER_MESSAGE)) {
        // Each input comes on both sockets, and in the next few messages too: take it once.
        if (typeof i?.seed !== 'number' || i.seed <= s.newest) continue;
        s.newest = i.seed;
        s.queue.push(i);
        if (s.queue.length > MOST_WAITING) s.queue.shift();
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
    const c = s.character;
    if (!c || !this.sync) return null;
    if (!connected) {
      this.sync.leave(c.id);
      return null;
    }
    // Inputs from before they went are stale.
    s.queue.length = 0;
    s.cushion = new Cushion();
    return this.welcome(s);
  }

  private welcome(s: Seat): RaidWelcome {
    const c = s.character!;
    const players: Record<EntityId, string> = {};
    for (const o of this.seats.values()) if (o.character) players[o.character.id] = o.joiner.name;
    const state = this.sync!.join(this.sim, c.id) as unknown as SimState;
    return { t: 'welcome', you: c.id, state, spawn: s.spawn, players };
  }

  /**
   * Whether anyone is still in the raid: connected, with a character in it (alive, or dead
   * and spectating). Once no one is, the raid stops: it never runs on for the AI alone.
   */
  get anyoneIn(): boolean {
    if (this.phase === 'joining') return [...this.seats.values()].some((s) => s.connected);
    for (const s of this.seats.values())
      if (s.connected && s.character && this.sim.entities.includes(s.character)) return true;
    return false;
  }

  /** Whether a player has left the raid (extracted, or out of time), or never got in. */
  out(account: string): boolean {
    const c = this.seats.get(account)?.character;
    return !c || !this.sim.entities.includes(c);
  }

  /** One tick of the raid; returns each connected player's message for it. */
  tick(): Map<string, RaidTick> {
    const { sim, inputs } = this;
    for (const k in inputs) delete inputs[k];
    for (const s of this.seats.values()) {
      const c = s.character;
      if (!c) continue;
      const now = s.queue.splice(0, s.cushion.take(s.queue.length));
      let merged = mergeInputs(now, s.last);
      if (now.length) {
        s.silent = 0;
        s.used = now[now.length - 1]!.seed ?? s.used;
      } else if (merged && ++s.silent > SILENT_TICKS) {
        merged = { ...merged, moveX: 0, moveY: 0, sprint: false, fire: false, aim: false };
        merged.investigate = false;
        merged.looting = null;
        merged.switch = null;
      }
      if (merged) {
        s.last = merged;
        inputs[c.id] = merged;
      }
      if (s.givingUp) {
        s.givingUp = false;
        killCharacter(sim, c, 0);
      }
    }
    step(sim, this.world, this.content.items, inputs, this.nav, this.rewind);
    this.rewind.record(sim);
    const out = new Map<string, RaidTick>();
    for (const [id, t] of this.sync!.next(sim)) {
      const s = this.byId.get(id)!;
      if (s.connected)
        out.set(s.joiner.account, { t: 'tick', n: sim.tick, a: s.used, p: t.p, e: t.e });
    }
    return out;
  }

  /** Changes RaidSync found that nothing marked (a missing touch): should stay empty. */
  get missed(): readonly string[] {
    return this.sync?.missed ?? [];
  }
}
