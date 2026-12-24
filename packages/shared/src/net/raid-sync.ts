/*
 * The raid server's sync with every player (docs/coop.md, C13): each player's copy of the
 * raid is their view of it (net/view.ts), kept in step by one patch a tick.
 *
 * The parts everyone sees alike (doors, glass, smokes, the clock) are found once a tick by
 * one StateSync. The parts each sees differently (characters, containers, ground items,
 * their own raid records) are diffed per player against a mirror of what that player was
 * sent, and only where something could have changed: the characters they perceive, the
 * containers and ground items the sim touched or whose reach or range changed for them,
 * and a recheck slice, as in StateSync.
 */
import type { GroundItem } from '../sim/ground';
import { containerInReach, groundInReach } from '../sim/looting';
import type { Character, EntityId, SimEvent, SimState } from '../sim/state';
import { trackTouched, type Touched } from '../sim/touched';
import type { ItemDb } from '../content/items';
import type { CollisionWorld } from '../world/collision-world';
import { NEVER_SENT, StateSync, clearTouched, keyedPatch, recheckSlice } from './state-sync';
import { apply, diff, strip, type Patch } from './sync';
import {
  Perception,
  characterView,
  containerView,
  eventsFor,
  groundSeen,
  groundView,
  personalView,
  raidView,
} from './view';

type Json = Record<string, unknown>;

/** What the shared StateSync leaves out: never sent, the server's own, and the personal parts. */
/**
 * The keys of the state everyone sees alike, found once a tick. Any other key is someone's
 * own (PERSONAL), the server's own, or new and so sent to nobody until it's listed.
 */
export const SHARED: ReadonlySet<string> = new Set([
  'tick',
  'nextId',
  'nextGround',
  'smokes',
  'doors',
  'switches',
  'glass',
  'hearingScale',
]);

/** One tick's message to a player: the patch to their copy, and the events they perceive. */
export interface PlayerTick {
  p: Patch | null;
  e: SimEvent[];
}

export class RaidSync {
  private readonly shared: StateSync;
  private readonly players = new Map<EntityId, PlayerSync>();
  private readonly touched: Touched;
  /** Changes a recheck found that nothing touched: a missing touch call. Should stay empty. */
  readonly missed: string[];

  constructor(
    state: SimState,
    private readonly world: CollisionWorld,
    /** How far anyone sees: the map's fog. */
    private readonly range: number,
    /** For stand-ins of what each player hasn't found yet (view.ts hideUnfound). */
    private readonly items: ItemDb,
  ) {
    this.touched = trackTouched(state);
    clearTouched(this.touched);
    this.shared = new StateSync(state, NEVER_SENT, true, SHARED);
    this.missed = this.shared.missed;
  }

  /** Starts sending to a player; returns their whole first copy. */
  join(state: SimState, id: EntityId): Json {
    const p = new PlayerSync(state, this.world, id, this.range, this.missed, this.items);
    this.players.set(id, p);
    return { ...(strip(this.shared.mirror) as Json), ...(strip(p.mirror) as Json) };
  }

  /**
   * A player's whole copy as it stands, what they hold once they've applied every patch
   * sent: a watcher starts from it (Phase 7). Null if they aren't being sent to. It leaves
   * their own sync as it is.
   */
  copy(id: EntityId): Json | null {
    const p = this.players.get(id);
    if (!p) return null;
    return { ...(strip(this.shared.mirror) as Json), ...(strip(p.mirror) as Json) };
  }

  /** What a player's copy should be now (after next()): for tests and checks. */
  expected(state: SimState, id: EntityId): Json {
    const p = this.players.get(id)!;
    return {
      ...this.sharedNow(state),
      ...(strip(personalView(state, p.perception, this.world, this.items), NEVER_SENT) as Json),
    };
  }

  /** The shared keys of the state now, as sent. */
  private sharedNow(state: SimState): Json {
    const whole = state as unknown as Json;
    const out: Json = {};
    for (const k of SHARED) if (whole[k] !== undefined) out[k] = strip(whole[k], NEVER_SENT);
    return out;
  }

  leave(id: EntityId): void {
    this.players.delete(id);
  }

  /** After a step: each player's message for the tick. */
  next(state: SimState): Map<EntityId, PlayerTick> {
    const shared = this.shared.next(state) as
      { o?: Record<string, Patch>; d?: string[] } | undefined;
    const out = new Map<EntityId, PlayerTick>();
    for (const [id, p] of this.players) {
      const own = p.next(state, this.touched);
      let patch: Patch | null = null;
      if (shared || own) {
        const o = { ...shared?.o, ...own };
        const d = shared?.d;
        patch = d ? { o, d } : { o };
      }
      out.set(id, { p: patch, e: eventsFor(state, this.world, p.perception) });
    }
    clearTouched(this.touched);
    return out;
  }
}

const lootIndexes = new WeakMap<SimState, { n: number; index: Map<string, number> }>();

/** Where each container is in state.loot (its order never changes in a raid; rebuilt if its length does). */
function lootIndex(state: SimState): Map<string, number> {
  let c = lootIndexes.get(state);
  if (!c || c.n !== state.loot.length) {
    c = { n: state.loot.length, index: new Map(state.loot.map((l, i) => [l.id, i])) };
    lootIndexes.set(state, c);
  }
  return c.index;
}

/** One player's personal parts: their mirror, perception, and what was in reach last tick. */
class PlayerSync {
  readonly perception: Perception;
  readonly mirror: Json;
  private reach = new Set<string>();
  private bagReach = new Set<number>();
  private readonly lootCursor = { at: 0 };
  private readonly groundCursor = { at: 0 };

  constructor(
    state: SimState,
    private readonly world: CollisionWorld,
    readonly viewer: EntityId,
    range: number,
    private readonly missed: string[],
    private readonly items: ItemDb,
  ) {
    this.perception = new Perception(viewer, range);
    this.perception.update(state, world);
    const me = this.me(state);
    if (me) this.reach = this.inReach(state, me);
    if (me) this.bagReach = this.bagsInReach(state, me);
    this.mirror = strip(personalView(state, this.perception, world, items), NEVER_SENT) as Json;
  }

  private me(state: SimState): Character | undefined {
    return state.entities.find((e) => e.id === this.viewer);
  }

  private inReach(state: SimState, me: Character): Set<string> {
    const out = new Set<string>();
    for (const l of state.loot)
      if (
        Math.abs(l.x - me.x) < 8 &&
        Math.abs(l.z - me.z) < 8 &&
        containerInReach(me, l, this.world)
      )
        out.add(l.id);
    return out;
  }

  private bagsInReach(state: SimState, me: Character): Set<number> {
    const out = new Set<number>();
    for (const g of state.ground)
      if (g.item.grid && groundInReach(me, g, this.world)) out.add(g.id);
    return out;
  }

  /** The tick's patches to this player's personal parts, by key, or undefined. */
  next(state: SimState, touched: Touched): Record<string, Patch> | undefined {
    this.perception.update(state, this.world);
    const me = this.me(state);
    const m = this.mirror;
    let o: Record<string, Patch> | undefined;
    const put = (key: string, p: Patch | undefined) => {
      if (!p) return;
      (o ??= {})[key] = p;
      m[key] = apply(m[key], p);
    };

    const views: Character[] = [];
    for (const e of state.entities) {
      const v = characterView(state, e, this.perception.level(e.id), me, this.world, this.items);
      if (v) views.push(v);
    }
    put('entities', diff(m.entities, views, NEVER_SENT));

    const reach = me ? this.inReach(state, me) : new Set<string>();
    const was = this.reach;
    this.reach = reach;
    const lootSlice = recheckSlice(this.lootCursor, state.loot.length);
    // Only what was touched, came into or went out of reach, and the slice can have changed.
    const visit = [...lootSlice.places];
    const index = lootIndex(state);
    for (const id of touched.loot) visit.push(index.get(id) ?? -1);
    for (const id of reach) if (!was.has(id)) visit.push(index.get(id) ?? -1);
    for (const id of was) if (!reach.has(id)) visit.push(index.get(id) ?? -1);
    put(
      'loot',
      keyedPatch(
        m.loot as Json[],
        state.loot as unknown as Json[],
        (x) => {
          const id = x.id as string;
          return touched.loot.has(id) || reach.has(id) !== was.has(id);
        },
        lootSlice,
        (x) => containerView(x as never, me, this.world, { state, items: this.items }),
        NEVER_SENT,
        (id) => this.miss('loot', id),
        visit,
      ),
    );

    const bags = me ? this.bagsInReach(state, me) : new Set<number>();
    const hadBags = this.bagReach;
    this.bagReach = bags;
    const seen: GroundItem[] = [];
    const at = new Map<number, number>();
    for (const g of state.ground)
      if (groundSeen(g, me, this.perception.range)) {
        at.set(g.id, seen.length);
        seen.push(g);
      }
    const groundSlice = recheckSlice(this.groundCursor, seen.length);
    const look = [...groundSlice.places];
    for (const id of touched.ground) look.push(at.get(id) ?? -1);
    for (const id of bags) if (!hadBags.has(id)) look.push(at.get(id) ?? -1);
    for (const id of hadBags) if (!bags.has(id)) look.push(at.get(id) ?? -1);
    put(
      'ground',
      keyedPatch(
        m.ground as Json[],
        seen as unknown as Json[],
        (x) => {
          const id = x.id as number;
          return touched.ground.has(id) || bags.has(id) !== hadBags.has(id);
        },
        groundSlice,
        (x) => groundView(x as never, me, this.world),
        NEVER_SENT,
        (id) => this.miss('ground', id),
        look,
      ),
    );

    put(
      'left',
      diff(
        m.left,
        state.left.filter((l) => l.character.id === this.viewer),
        NEVER_SENT,
      ),
    );
    put('raid', diff(m.raid, raidView(state.raid, this.viewer), NEVER_SENT));
    const sees = this.perception.grenades;
    put(
      'grenades',
      diff(
        m.grenades,
        state.grenades.filter((g) => sees.has(g.id)),
        NEVER_SENT,
      ),
    );
    return o;
  }

  private miss(key: string, id: string | number): void {
    if (this.missed.length < 100) this.missed.push(`${this.viewer}:${key}:${id}`);
  }
}
