/*
 * What the sim changed in the parts of the state that rarely change and are big (loot
 * containers, ground items, doors), so the raid server's sync (net/state-sync.ts) diffs
 * only those instead of all of them every tick (docs/coop.md, C11). Kept beside the state,
 * never in it, so it's never sent or saved; and off, costing nothing, unless something is
 * tracking that state.
 *
 * The rule: whatever changes a container, a ground item or a door in place calls the
 * touch here. Adding or removing one needs none: the sync sees the list change. A missed
 * touch isn't lost, only late (the sync rechecks every one within a second) and counted,
 * so the sync tests and the raid benchmark catch it.
 */
import type { SimState } from './state';

export interface Touched {
  /** Loot containers by id. */
  loot: Set<string>;
  /** Ground items by id. */
  ground: Set<number>;
  /** Doors by index. */
  doors: Set<number>;
}

const tracked = new WeakMap<SimState, Touched>();

/** Starts tracking what the sim touches in this state, and returns the sets it fills. */
export function trackTouched(state: SimState): Touched {
  let t = tracked.get(state);
  if (!t) {
    t = { loot: new Set(), ground: new Set(), doors: new Set() };
    tracked.set(state, t);
  }
  return t;
}

export function touchLoot(state: SimState, id: string): void {
  tracked.get(state)?.loot.add(id);
}

export function touchGround(state: SimState, id: number): void {
  tracked.get(state)?.ground.add(id);
}

export function touchDoor(state: SimState, index: number): void {
  tracked.get(state)?.doors.add(index);
}
