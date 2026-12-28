import { itemDef, type ItemDb } from '../content/items';
import { removeAt, type Grid } from '../inventory/grid';
import type { NavGrid } from '../nav/nav-grid';
import type { CollisionWorld, DoorDef } from '../world/collision-world';
import { CARRIED_GRIDS, carriedGrid, type Gear } from './gear';
import { MOVEMENT } from './movement';
import type { Character, EntityId, SimState } from './state';
import { touchDoor } from './touched';
import { dcos, dsin } from '../math';

/*
 * Doors (design.md → AI → Doors). A door is open or closed with nothing in between, and
 * solid either way: closed it fills the doorway, open it stands at 90° from its hinge.
 * It swings away from whoever opens it: inwards from outside, outwards from inside.
 * Its collision snaps at once; the renderer animates the swing. A door with a key starts
 * locked, and unlocking it (which uses up one of the key's uses) is for the rest of the
 * raid. Enemies open closed, unlocked doors in their way and never unlock one; a PMC shuts
 * the door of a place it works (closeDoor, AI-39).
 */

/** Door tuning, in meters. */
export const DOOR = {
  /** How far your feet can be from a door to use it: across, and up or down. */
  reach: 2,
  /** An enemy opens a door in its way once it's this close to it. */
  aiReach: 1.2,
} as const;

/** One door's state. world.doors[i] is its static data. */
export interface DoorState {
  open: boolean;
  /**
   * Opens (or last opened) into the door's −z, away from someone who opened it from +z.
   * Missing in states saved before doors swung both ways.
   */
  flipped?: boolean;
  /** Has a key and hasn't been unlocked yet. Never true while open. */
  locked: boolean;
  /** Seconds until a switch opens it, while its timer runs (2026-11-05). */
  opening?: number;
  /** The whole of that timer, so what's drawn can show how far along it is. */
  openingFor?: number;
  /** The sound file to play as that timer ends. */
  openSound?: string | undefined;
  /**
   * Taken out of its doorway (a door that vanishes, opened by its switch), leaving the
   * opening. It's then open too. Missing (older saves) is false.
   */
  gone?: boolean;
  /**
   * The tick it shuts and locks again at, once its switch has opened it for a while (HB-6).
   * A tick rather than a countdown, so it's sent once. Missing: it doesn't.
   */
  shutsAt?: number;
}

/**
 * What using a door did. locked: it's locked and you have no key (or you're an enemy).
 * blocked: someone stands in the doorway, so it can't close. kicked: opened by Jug kicking
 * it in (AI-8), loud.
 */
export type DoorResult = 'opened' | 'closed' | 'unlocked' | 'locked' | 'blocked' | 'kicked';

export interface DoorEvent {
  type: 'door';
  by: EntityId;
  door: number;
  result: DoorResult;
}

/** The doors as a map starts: a door with a key is locked unless it starts open. */
export function createDoors(world: CollisionWorld): DoorState[] {
  return world.doors.map((d) => ({
    open: d.open,
    flipped: false,
    locked: (d.key !== undefined || !!d.switched) && !d.open,
  }));
}

/**
 * Brings the collision world and nav grid in line with the state's doors, filling in the
 * doors of a state that has none yet. Cheap when nothing changed; an unlock renumbers the
 * nav grid's components (about 11 ms on the Mac). Called at the start of every step, and
 * once after loading so that first unlock-free renumbering isn't in a frame.
 */
export function syncDoors(state: SimState, world: CollisionWorld, nav?: NavGrid): void {
  if (state.doors.length !== world.doors.length) state.doors = createDoors(world);
  for (let i = 0; i < state.doors.length; i++) {
    const d = state.doors[i]!;
    const flipped = !!d.flipped;
    if (world.isDoorOpen(i) !== d.open || world.isDoorFlipped(i) !== flipped)
      world.setDoorOpen(i, d.open, flipped);
    if (world.isDoorGone(i) !== !!d.gone) world.setDoorGone(i, !!d.gone);
    nav?.setDoorLocked(i, d.locked);
  }
  nav?.updateComponents();
}

/** Can c reach door i to use it? Measured to its doorway or its open slab, whichever's nearer. */
export function doorInReach(world: CollisionWorld, c: Character, i: number): boolean {
  const d = world.doors[i];
  if (!d || Math.abs(c.y - d.y) > DOOR.reach) return false;
  const closed = world.doorDistance(i, false, c.x, c.z);
  return Math.min(closed, world.doorDistance(i, true, c.x, c.z)) <= DOOR.reach;
}

/**
 * Where a carried key for a door is (pockets, rig, backpack, then the vault), as the grid
 * and index; the one with the fewest uses left, so worn keys get used up first. Null if
 * none.
 */
export function findKey(gear: Gear, key: string): { grid: Grid; index: number } | null {
  let best: { grid: Grid; index: number } | null = null;
  let bestLeft = Infinity;
  for (let g = 0; g <= CARRIED_GRIDS; g++) {
    const grid = g < CARRIED_GRIDS ? carriedGrid(gear, g) : gear.vault;
    if (!grid) continue;
    for (let i = 0; i < grid.items.length; i++) {
      const it = grid.items[i]!.item;
      if (it.item !== key) continue;
      const left = it.left ?? Infinity;
      if (!best || left < bestLeft) {
        best = { grid, index: i };
        bestLeft = left;
      }
    }
  }
  return best;
}

/**
 * Opens, closes or unlocks door i for c, if it's in reach, and says what happened in an
 * event. A locked door with its key carried unlocks and opens in one go, using one of the
 * key's uses (gone at 0). A door won't close on anyone standing in the doorway;
 * opening one into someone just pushes them aside as they next move. Enemies only ever open
 * here; a PMC shuts one with closeDoor.
 */
export function useDoor(
  state: SimState,
  world: CollisionWorld,
  items: ItemDb,
  c: Character,
  i: number,
  kick = false,
): void {
  const d = state.doors[i];
  if (!d || d.gone || c.health.dead || !doorInReach(world, c, i)) return;
  let result: DoorResult;
  if (d.locked && world.doors[i]!.key === undefined) {
    // Only its switch opens it.
    result = 'locked';
  } else if (d.locked) {
    const key = c.ai ? null : findKey(c.gear, world.doors[i]!.key!);
    if (!key) result = 'locked';
    else {
      const it = key.grid.items[key.index]!.item;
      if (it.left !== undefined && --it.left <= 0) removeAt(key.grid, key.index);
      d.locked = false;
      result = 'unlocked';
    }
  } else if (d.open) {
    if (c.ai) return;
    result = inDoorway(state, world, i) ? 'blocked' : 'closed';
  } else result = kick ? 'kicked' : 'opened';
  if (result === 'opened' || result === 'kicked' || result === 'unlocked') {
    d.open = true;
    d.flipped = onPlusSide(world.doors[i]!, c);
  } else if (result === 'closed') d.open = false;
  touchDoor(state, i);
  world.setDoorOpen(i, d.open, !!d.flipped);
  if (d.gone) world.setDoorGone(i, true);
  state.events.push({ type: 'door', by: c.id, door: i, result });
}

/** Is c on the door's +z side? It then opens into −z, away from them. */
function onPlusSide(d: DoorDef, c: Character): boolean {
  return doorSide(d, c.x, c.z);
}

/** Is (x, z) on the door's +z side? */
export function doorSide(d: DoorDef, x: number, z: number): boolean {
  return dsin(d.yaw) * (x - d.x) + dcos(d.yaw) * (z - d.z) > 0;
}

/** Whether an enemy may shut door i: open, in its doorway still, and no switch's door. */
export function shuts(state: SimState, world: CollisionWorld, i: number): boolean {
  const s = state.doors[i];
  const d = world.doors[i];
  return !!s && !!d && s.open && !s.gone && !d.switched && !d.vanishes && d.openFor === undefined;
}

/**
 * An enemy shuts door i behind it (AI-39), if it's in reach and nobody stands in the
 * doorway. True once it's shut.
 */
export function closeDoor(
  state: SimState,
  world: CollisionWorld,
  c: Character,
  i: number,
): boolean {
  if (c.health.dead || !shuts(state, world, i) || !doorInReach(world, c, i)) return false;
  if (inDoorway(state, world, i)) return false;
  const d = state.doors[i]!;
  d.open = false;
  touchDoor(state, i);
  world.setDoorOpen(i, false, !!d.flipped);
  state.events.push({ type: 'door', by: c.id, door: i, result: 'closed' });
  return true;
}

/** Is anyone (alive) standing where door i would be closed? */
function inDoorway(state: SimState, world: CollisionWorld, i: number): boolean {
  const d = world.doors[i]!;
  for (const e of state.entities) {
    if (e.health.dead || e.y >= d.y + d.height || e.y + e.height <= d.y) continue;
    if (world.doorDistance(i, false, e.x, e.z) < MOVEMENT.radius) return true;
  }
  return false;
}

/**
 * An enemy walking from where it is towards (x, z) opens the first closed, unlocked door
 * whose doorway that line crosses, once it's close (DOOR.aiReach). Given a kick reach
 * (Jug, AI-8), it kicks it open from that far instead. The door it used, or −1.
 */
export function openDoorAhead(
  state: SimState,
  world: CollisionWorld,
  items: ItemDb,
  c: Character,
  x: number,
  z: number,
  kick?: number,
): number {
  const i = doorAhead(state, world, c, x, z, kick ?? DOOR.aiReach);
  if (i >= 0) useDoor(state, world, items, c, i, kick !== undefined);
  return i;
}

/**
 * The first closed, unlocked door within reach of c whose doorway the line from c towards
 * (x, z) crosses, or −1.
 */
export function doorAhead(
  state: SimState,
  world: CollisionWorld,
  c: Character,
  x: number,
  z: number,
  reach: number,
): number {
  // Only the doors close by (lowest index first, as before): every door on a big map, per
  // character per tick, was most of the AI's time and garbage.
  const near = world.doorsNear(c.x, c.z, reach);
  for (let k = 0; k < near; k++) {
    const i = world.near[k]!;
    const s = state.doors[i]!;
    if (s.open || s.locked) continue;
    const d = world.doors[i]!;
    if (Math.abs(c.y - d.y) > MOVEMENT.stepUp) continue;
    if (world.doorDistance(i, false, c.x, c.z) > reach) continue;
    // Both ends in the door's frame: does the line cross its plane within its width?
    const cs = dcos(d.yaw);
    const sn = dsin(d.yaw);
    const ax = cs * (c.x - d.x) - sn * (c.z - d.z);
    const az = sn * (c.x - d.x) + cs * (c.z - d.z);
    const bx = cs * (x - d.x) - sn * (z - d.z);
    const bz = sn * (x - d.x) + cs * (z - d.z);
    if (az > 0 === bz > 0) continue;
    const t = az / (az - bz);
    if (Math.abs(ax + (bx - ax) * t) > d.width / 2 + MOVEMENT.radius) continue;
    return i;
  }
  return -1;
}

/** The name of the key a door needs, or null if it has none. */
export function keyName(items: ItemDb, world: CollisionWorld, i: number): string | null {
  const key = world.doors[i]?.key;
  return key === undefined ? null : itemDef(items, key).name;
}
