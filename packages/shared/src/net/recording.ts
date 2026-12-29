import type { CompiledMap } from '../content/compile';
import type { PlayerInput, SimState } from '../sim/state';
import { TICK_RATE } from '../tick';
import type { RaidUi } from './raid-ui';
import {
  RaidLoop,
  loadCheckpoint,
  type RaidContent,
  type RaidJoiner,
  type RaidSnapshot,
  type RaidTick,
  type RaidWelcome,
} from './raid-loop';

/*
 * A raid's recording (docs/features/replays.md): how it started and everything that reached
 * the loop from outside, in order, so the same code and content run it again exactly: every
 * character, the AI's included, and each player's view as they were sent it. For admins.
 *
 * A recording is one stretch of a raid from a known start: the raid's beginning, or the
 * checkpoint it was carried on from after a reset (what ran between that checkpoint and the
 * reset never happened, so it's no part of any recording). A state hash each second says
 * where a replay stops matching what ran.
 */

/** The recording's format. Raised when an op or the start changes shape. */
export const RECORDING_VERSION = 1;
/** A state hash is kept every this many ticks. */
export const HASH_TICKS = TICK_RATE;

export type RecordingStart =
  | { how: 'begin'; seed: number; seconds: number }
  /** The checkpoint as stored (parsed JSON, before loadCheckpoint's steps). */
  | { how: 'restore'; checkpoint: unknown };

/** What changed in an input since that player's last; `_` names the fields that went. */
export type InputDelta = Partial<PlayerInput> & { _?: string[] };

/**
 * One thing that reached the loop. Players are named by their seat: the order they joined
 * in, or the checkpoint's.
 */
export type RecOp =
  /** A tick ran. */
  | 0
  /** The state's hash after the tick before it. */
  | ['h', number]
  | ['j', RaidJoiner]
  /** A seat's sockets came (1) or went (0). */
  | ['c', number, 0 | 1]
  /** The raid began, with this secret for players' spread. */
  | ['b', number, number]
  /** An input the loop took from a seat. */
  | ['i', number, InputDelta]
  /** A seat gave up. */
  | ['g', number]
  /** A seat's result was already made (RaidLoop.settled). */
  | ['s', number]
  /** The raid was ended as our fault. */
  | ['f', string]
  /** The screens a seat has open changed: for the viewer, the raid runs the same without. */
  | ['u', number, RaidUi];

export interface Recording {
  v: typeof RECORDING_VERSION;
  /** The build of the shared code that ran it: only that build replays it exactly. */
  build: string;
  map: string;
  start: RecordingStart;
  ops: RecOp[];
}

/** A stored recording put back together: its head (part 0), then its parts of ops in order. */
export function joinRecording(head: Omit<Recording, 'ops'>, parts: readonly RecOp[][]): Recording {
  return { ...head, ops: parts.flat() };
}

/** How many ticks a recording runs. */
export function recordingTicks(rec: Recording): number {
  let n = 0;
  for (const op of rec.ops) if (op === 0) n++;
  return n;
}

/** The tick a recording starts at: 0 from the raid's beginning, else its checkpoint's. */
export function recordingFrom(rec: Recording): number {
  if (rec.start.how === 'begin') return 0;
  return (rec.start.checkpoint as { sim?: { tick?: number } } | null)?.sim?.tick ?? 0;
}

const f64 = new Float64Array(1);
const u32 = new Uint32Array(f64.buffer);

function mix(h: number, n: number): number {
  f64[0] = n;
  h = Math.imul(h ^ u32[0]!, 0x01000193);
  return Math.imul(h ^ u32[1]!, 0x01000193);
}

/**
 * A hash of what a drifted replay gets wrong first: the RNG, who is where and how hurt, and
 * what lies about. Not the whole state (that costs a serialization a second on the raid
 * server); it allocates nothing.
 */
export function stateHash(sim: SimState): number {
  let h = 0x811c9dc5;
  h = mix(h, sim.tick);
  h = mix(h, sim.rng.s);
  h = mix(h, sim.nextId);
  h = mix(h, sim.entities.length);
  for (const e of sim.entities) {
    h = mix(h, e.id);
    h = mix(h, e.x);
    h = mix(h, e.y);
    h = mix(h, e.z);
    h = mix(h, e.yaw);
    h = mix(h, e.pitch);
    for (const hp of e.health.hp) h = mix(h, hp);
    h = mix(h, e.health.dead ? 1 : 0);
  }
  h = mix(h, sim.ground.length);
  h = mix(h, sim.nextGround);
  for (const g of sim.grenades) {
    h = mix(h, g.x);
    h = mix(h, g.y);
    h = mix(h, g.z);
  }
  h = mix(h, sim.left.length);
  return h >>> 0;
}

const same = (a: unknown, b: unknown): boolean =>
  a === b ||
  (typeof a === 'object' &&
    typeof b === 'object' &&
    a !== null &&
    b !== null &&
    JSON.stringify(a) === JSON.stringify(b));

/**
 * `next` as its changes from `prev`: a seed one on is left out. It shares nothing with
 * `next`, which the loop goes on to change (the turn limit, the tick a shot is judged by).
 */
export function inputDelta(prev: PlayerInput | null, next: PlayerInput): InputDelta {
  const d: InputDelta = {};
  const before = (prev ?? {}) as unknown as Record<string, unknown>;
  const after = next as unknown as Record<string, unknown>;
  const out = d as Record<string, unknown>;
  for (const k in after) {
    const v = after[k];
    if (v === undefined) continue;
    if (
      prev &&
      (k === 'seed' ? prev.seed !== undefined && v === prev.seed + 1 : same(before[k], v))
    )
      continue;
    out[k] = typeof v === 'object' && v !== null ? JSON.parse(JSON.stringify(v)) : v;
  }
  for (const k in before)
    if (before[k] !== undefined && after[k] === undefined) (d._ ??= []).push(k);
  return d;
}

/** The input a delta was made from. */
export function applyDelta(prev: PlayerInput | null, d: InputDelta): PlayerInput {
  if (!prev) return { ...d } as PlayerInput;
  const { _: gone, ...changed } = d;
  const next = { ...prev, ...changed } as PlayerInput;
  if (changed.seed === undefined && prev.seed !== undefined) next.seed = prev.seed + 1;
  if (gone) for (const k of gone) delete (next as unknown as Record<string, unknown>)[k];
  return next;
}

/**
 * Takes down what reaches a raid's loop (RaidLoop.recordTo). The raid server stores what
 * `take` gives with each checkpoint, so a recording never runs past what a reset keeps.
 */
export class Recorder {
  private ops: RecOp[] = [];
  private readonly seats = new Map<string, number>();
  private readonly last: (PlayerInput | null)[] = [];

  constructor(readonly start: RecordingStart) {}

  /** The loop's seats as recording starts: none before a raid begins, a checkpoint's after. */
  attach(accounts: Iterable<string>): void {
    for (const a of accounts) this.seat(a);
  }

  private seat(account: string): number {
    let n = this.seats.get(account);
    if (n === undefined) {
      n = this.seats.size;
      this.seats.set(account, n);
      this.last.push(null);
    }
    return n;
  }

  join(joiner: RaidJoiner): void {
    this.seat(joiner.account);
    this.ops.push(['j', joiner]);
  }

  connection(account: string, connected: boolean): void {
    this.ops.push(['c', this.seat(account), connected ? 1 : 0]);
  }

  begin(shotKey: [number, number]): void {
    this.ops.push(['b', shotKey[0], shotKey[1]]);
  }

  input(account: string, i: PlayerInput): void {
    const n = this.seat(account);
    const d = inputDelta(this.last[n]!, i);
    this.ops.push(['i', n, d]);
    // As a replay rebuilds it, never the loop's own object.
    this.last[n] = applyDelta(this.last[n]!, d);
  }

  giveUp(account: string): void {
    this.ops.push(['g', this.seat(account)]);
  }

  settled(account: string): void {
    this.ops.push(['s', this.seat(account)]);
  }

  fail(detail: string): void {
    this.ops.push(['f', detail]);
  }

  /** A player's screens as they last said (raid-ui.ts), checked. It never reaches the loop. */
  ui(account: string, ui: RaidUi): void {
    const n = this.seats.get(account);
    // Seats are numbered as players join: a word before that must not take one.
    if (n !== undefined) this.ops.push(['u', n, ui]);
  }

  tick(sim: SimState): void {
    this.ops.push(0);
    if (sim.tick % HASH_TICKS === 0) this.ops.push(['h', stateHash(sim)]);
  }

  /** The ops since last taken. */
  take(): RecOp[] {
    const ops = this.ops;
    this.ops = [];
    return ops;
  }
}

/**
 * A recording run again, a tick at a time: the loop as it was (every character, for any
 * view of the raid), and what each connected player was sent.
 */
/** A replay as it stood after a tick (Replay.snapshot). */
export interface ReplaySnapshot {
  loop: RaidSnapshot<(PlayerInput | null)[]>;
  at: number;
  drift: number | null;
  accounts: string[];
  players: { account: string; name: string }[];
}

export class Replay {
  readonly loop: RaidLoop;
  /** The tick whose hash first differed from the recording's, or null while it matches. */
  drift: number | null = null;
  /** What the last tick sent each connected player, by account. */
  sent = new Map<string, RaidTick>();
  /** Welcomes since the last tick, by account: a view starts over from each. */
  readonly welcomes = new Map<string, RaidWelcome>();
  /** The raid's players so far, in seat order. */
  readonly players: { account: string; name: string }[] = [];
  private at = 0;
  private readonly accounts: string[] = [];
  private readonly last: (PlayerInput | null)[] = [];

  constructor(
    content: RaidContent,
    map: CompiledMap,
    nav: Uint8Array,
    private readonly rec: Recording,
    /** A snapshot of this recording's replay, to carry on from in place of its start. */
    from?: ReplaySnapshot,
  ) {
    if (rec.v !== RECORDING_VERSION) throw new Error(`recording version ${String(rec.v)}`);
    if (rec.map !== map.id) throw new Error(`recorded on ${rec.map}, not ${map.id}`);
    const { start } = rec;
    if (from) {
      const { loop, extra } = RaidLoop.resume(from.loop);
      this.loop = loop;
      this.at = from.at;
      this.drift = from.drift;
      this.accounts.push(...from.accounts);
      this.players.push(...from.players);
      this.last.push(...extra);
    } else if (start.how === 'begin') {
      this.loop = new RaidLoop(content, map, nav, start.seconds, start.seed);
    } else {
      // A copy: the loop plays on in the checkpoint's own state.
      const saved = loadCheckpoint(JSON.parse(JSON.stringify(start.checkpoint)));
      for (const s of saved.seats) this.seat(s.joiner);
      this.loop = RaidLoop.restore(content, map, nav, saved);
    }
  }

  /**
   * The replay as it stands after its last tick, to carry on from later (the constructor's
   * `from`) as often as wanted: how a viewer jumps without running the raid from its start.
   * In memory only.
   */
  snapshot(): ReplaySnapshot {
    return {
      // The last inputs go with the loop: it holds some of the same objects.
      loop: this.loop.snapshot(this.last),
      at: this.at,
      drift: this.drift,
      accounts: [...this.accounts],
      players: this.players.map((p) => ({ ...p })),
    };
  }

  private seat(joiner: RaidJoiner): void {
    this.accounts.push(joiner.account);
    this.players.push({ account: joiner.account, name: joiner.name });
    this.last.push(null);
  }

  get done(): boolean {
    return this.at >= this.rec.ops.length;
  }

  /** Runs the recording on through its next tick; false when there was none left. */
  next(): boolean {
    const { loop, rec, accounts } = this;
    this.welcomes.clear();
    while (this.at < rec.ops.length) {
      const op = rec.ops[this.at++]!;
      if (op === 0) {
        this.sent = loop.tick();
        const after = rec.ops[this.at];
        if (Array.isArray(after) && after[0] === 'h') {
          this.at++;
          if (this.drift === null && after[1] !== stateHash(loop.sim)) this.drift = loop.sim.tick;
        }
        return true;
      }
      switch (op[0]) {
        case 'j':
          this.seat(op[1]);
          loop.join(op[1]);
          break;
        case 'c': {
          const w = loop.connection(accounts[op[1]]!, op[2] === 1);
          if (w) this.welcomes.set(accounts[op[1]]!, w);
          break;
        }
        case 'b':
          for (const [a, w] of loop.begin([op[1], op[2]])) this.welcomes.set(a, w);
          break;
        case 'i': {
          const i = applyDelta(this.last[op[1]]!, op[2]);
          this.last[op[1]] = i;
          loop.accept(accounts[op[1]]!, i);
          break;
        }
        case 'g':
          loop.receive(accounts[op[1]]!, { t: 'giveUp' });
          break;
        case 's':
          loop.settled(accounts[op[1]]!);
          break;
        case 'f':
          loop.fail(op[1]);
          break;
        case 'h':
        case 'u':
          break;
      }
    }
    return false;
  }
}

/** A recording run to its end. */
export function replay(
  content: RaidContent,
  map: CompiledMap,
  nav: Uint8Array,
  rec: Recording,
): Replay {
  const r = new Replay(content, map, nav, rec);
  while (r.next());
  return r;
}
