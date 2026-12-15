/*
 * The raid server's side of keeping players' copies of the state in step (docs/coop.md,
 * C11). Each tick's changes are found once, against one mirror of what was last sent, and
 * every player's message is built from that one patch (C13 will filter it per player).
 *
 * Most of the state is diffed whole every tick: the entities move all the time, and the
 * rest is small. The big lists that rarely change (loot containers, ground items, doors)
 * are diffed only where the sim touched them (sim/touched.ts), plus a slice of each per
 * tick, so every one is rechecked within a second: a missed touch is late, not lost, and
 * is counted in `missed`, which tests and the raid benchmark expect to stay empty.
 */
import type { SimState } from '../sim/state';
import { trackTouched, type Touched } from '../sim/touched';
import { apply, diff, strip, type Patch } from './sync';

/** State keys never sent to players: the server's own (random numbers, AI minds, queues). */
export const NEVER_SENT: ReadonlySet<string> = new Set([
  'rng',
  'events',
  'ai',
  'waves',
  'pmcLate',
  'shotSalt',
]);

/** Ticks over which every element of a tracked list is rechecked once. */
export const RECHECK_TICKS = 30;

type Json = Record<string, unknown>;
type Id = string | number;

/** The big, rarely changing lists, and how each is matched: by id, or by place. */
const TRACKED: Record<string, { set: keyof Touched; byId: boolean }> = {
  loot: { set: 'loot', byId: true },
  ground: { set: 'ground', byId: true },
  doors: { set: 'doors', byId: false },
};

export class StateSync {
  /** What players were last sent: the state without NEVER_SENT, numbers rounded. */
  readonly mirror: Json;
  /** Changes the recheck found that nothing touched, as `list:id`: a missing touch call. */
  readonly missed: string[] = [];
  private readonly touched: Touched;
  private readonly cursor: Record<string, number> = {};

  constructor(
    state: SimState,
    private readonly omit: ReadonlySet<string> = NEVER_SENT,
    /** Leave the touches for others to read after next() (net/raid-sync.ts clears them). */
    private readonly keepTouched = false,
    /** Only these keys of the state at all (net/raid-sync.ts: what everyone sees alike). */
    private readonly only?: ReadonlySet<string>,
  ) {
    this.touched = trackTouched(state);
    if (!keepTouched) clearTouched(this.touched);
    const whole = state as unknown as Json;
    const top = only
      ? Object.fromEntries([...only].filter((k) => k in whole).map((k) => [k, whole[k]]))
      : whole;
    this.mirror = strip(top, omit);
  }

  /** The tick's patch, for every player, or undefined if nothing they're sent changed. */
  next(state: SimState): Patch | undefined {
    const next = state as unknown as Json;
    const mirror = this.mirror;
    let o: Record<string, Patch> | undefined;
    let d: string[] | undefined;
    for (const key in next) {
      const value = next[key];
      if (this.omit.has(key) || value === undefined || (this.only && !this.only.has(key))) continue;
      let p: Patch | undefined;
      if (!(key in mirror) || mirror[key] === undefined) p = { $: strip(value, this.omit) };
      else if (key in TRACKED && Array.isArray(value) && Array.isArray(mirror[key]))
        p = this.tracked(key, mirror[key] as Json[], value as Json[]);
      else p = diff(mirror[key], value, this.omit);
      if (!p) continue;
      (o ??= {})[key] = p;
      mirror[key] = apply(mirror[key], p);
    }
    for (const key in mirror) {
      if (this.omit.has(key) || mirror[key] === undefined) continue;
      if (next[key] === undefined) {
        (d ??= []).push(key);
        delete mirror[key];
      }
    }
    if (!this.keepTouched) clearTouched(this.touched);
    if (!o && !d) return undefined;
    return d ? (o ? { o, d } : { d }) : { o: o! };
  }

  /** A tracked list's patch: what was touched, what's new, and this tick's recheck slice. */
  private tracked(key: string, prev: Json[], next: Json[]): Patch | undefined {
    const { set, byId } = TRACKED[key]!;
    const touched = this.touched[set] as Set<Id>;
    const step = Math.ceil(next.length / RECHECK_TICKS);
    const from = (this.cursor[key] ?? 0) % Math.max(1, next.length);
    this.cursor[key] = from + step;
    const inSlice = (i: number) => (i - from + next.length) % next.length < step;
    if (!byId) {
      const a: Record<number, Patch> = {};
      let any = prev.length !== next.length;
      for (let i = 0; i < next.length; i++) {
        const mark = touched.has(i);
        if (i >= prev.length) a[i] = { $: strip(next[i], this.omit) };
        else if (mark || inSlice(i)) {
          const p = diff(prev[i], next[i], this.omit);
          if (!p) continue;
          a[i] = p;
          if (!mark) this.miss(key, i);
        } else continue;
        any = true;
      }
      return any ? { a, n: next.length } : undefined;
    }
    return keyedPatch(
      prev,
      next,
      (x) => touched.has(x.id as Id),
      inSlice,
      (x) => x,
      this.omit,
      (id) => this.miss(key, id),
    );
  }

  private miss(key: string, id: Id): void {
    if (this.missed.length < 100) this.missed.push(`${key}:${id}`);
  }
}

export function clearTouched(t: Touched): void {
  for (const s of Object.values(t) as Set<Id>[]) s.clear();
}

/**
 * A patch for a list of things with ids, diffing only some: those `marked` (touched, or
 * whose view changed) and those `inSlice` (the recheck), each as `view` makes it. One
 * changed though only in the slice is reported to `miss`. New ones are sent whole.
 */
export function keyedPatch(
  prev: readonly Json[],
  next: readonly Json[],
  marked: (x: Json, i: number) => boolean,
  inSlice: (i: number) => boolean,
  view: (x: Json) => unknown,
  omit: ReadonlySet<string>,
  miss?: (id: Id) => void,
  /**
   * The only places that can need a look while the list keeps its order: those marked and
   * those in the slice. Given, nothing else is visited (a long list's loop is skipped).
   */
  visit?: Iterable<number>,
): Patch | undefined {
  let moved = prev.length !== next.length;
  for (let i = 0; !moved && i < next.length; i++) if (prev[i]!.id !== next[i]!.id) moved = true;
  if (!moved && visit) {
    const k: [Id, Patch][] = [];
    for (const i of new Set(visit)) {
      const x = next[i];
      if (!x) continue;
      const mark = marked(x, i);
      if (!mark && !inSlice(i)) continue;
      const p = diff(prev[i], view(x), omit);
      if (!p) continue;
      k.push([x.id as Id, p]);
      if (!mark) miss?.(x.id as Id);
    }
    return k.length ? { k } : undefined;
  }
  let before: Map<unknown, Json> | undefined;
  const old = (id: unknown) => {
    if (!before) {
      before = new Map();
      for (const x of prev) before.set(x.id, x);
    }
    return before.get(id);
  };
  const k: [Id, Patch][] = [];
  for (let i = 0; i < next.length; i++) {
    const x = next[i]!;
    const id = x.id as Id;
    // Unless the list changed, a place holds the same id in both: no lookup needed.
    const was = moved ? old(id) : prev[i];
    if (!was) {
      k.push([id, { $: strip(view(x), omit) }]);
      continue;
    }
    const mark = marked(x, i);
    if (!mark && !inSlice(i)) continue;
    const p = diff(was, view(x), omit);
    if (!p) continue;
    k.push([id, p]);
    if (!mark) miss?.(id);
  }
  if (!k.length && !moved) return undefined;
  return moved ? { k, ids: next.map((x) => x.id as Id) } : { k };
}

/**
 * Which places of a list of n this tick's recheck covers, every place once in
 * RECHECK_TICKS: a test, and the places themselves.
 */
export function recheckSlice(
  cursor: { at: number },
  n: number,
): ((i: number) => boolean) & { places: number[] } {
  const step = Math.ceil(n / RECHECK_TICKS);
  const from = cursor.at % Math.max(1, n);
  cursor.at = from + step;
  const places: number[] = [];
  for (let k = 0; k < step && k < n; k++) places.push((from + k) % n);
  return Object.assign((i: number) => (i - from + n) % n < step, { places });
}
