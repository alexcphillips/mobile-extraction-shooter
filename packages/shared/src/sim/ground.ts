import { itemDef, type ItemDb, type ItemDef } from '../content/items';
import type { ModelShape } from '../content/compile';
import { modelShapes } from '../content/models';
import type { Item } from '../inventory/grid';
import { nextFloat } from '../rng';
import type { CollisionWorld } from '../world/collision-world';
import { MOVEMENT } from './movement';
import { lootInSight } from './looting';
import type { Character, SimState } from './state';
import { datan2, dcos, dsin } from '../math';

/*
 * Items on the ground (session 11b): rolled at lootSpawn markers when the raid starts,
 * dropped from the inventory, and whatever an action has no room for. They're picked up
 * through the inventory actions, with the ground as an owner, and a rig or backpack lying
 * here opens where it lies (looting.ts, the groundBag owner). They have no collision: bullets
 * and characters pass through them, so they can't be stacked to climb or used as cover.
 *
 * A drop scatters round the one dropping it (dropItem), each item where it fits whole: on
 * their floor, in their sight, clear of walls and props and of what's already lying there.
 * Only when nowhere round them is clear does it go on top of another item, and only when
 * nowhere is open at all does it land at their feet.
 */

export const GROUND = {
  /**
   * The rings a drop tries, nearest the one ahead first (meters from the feet): the first
   * is where you see it land, then wider, then a little closer in.
   */
  rings: [0.8, 1.1, 0.55, 1.4],
  /** Turns round each ring, from straight ahead to straight behind (degrees each way). */
  turnStep: 30,
  /** Random wobble on each spot tried, so a drop doesn't land in rows (meters, degrees). */
  jitter: 0.08,
  turnJitter: 10,
  /** How far the surface a drop lands on may be above or below the feet (a step, a slope). */
  rise: 0.4,
  /** How much more one part of an item's footprint may sit below the rest (over an edge). */
  sag: 0.15,
  /** Kept between an item and a wall, and between two items, in meters. */
  gap: 0.03,
  /** At the feet, how far from the middle it may land: inside the body, so never in a wall. */
  feetScatter: 0.2,
  /** Spots (and turns) tried at the feet before it lies just where they stand. */
  feetTries: 12,
  /** A footprint never thinner than this, in meters, so a flat item still keeps a gap. */
  minHalf: 0.04,
  /** What an item counts as with no item list to size it by. */
  defaultHalf: 0.1,
};

/** An item on the ground. y is the surface it lies on; yaw only turns how it's drawn. */
export interface GroundItem {
  /**
   * Its own number for the raid (state.nextGround), so a ref to it holds while others are
   * picked up and dropped round it, and a bag lying here can be opened by it.
   */
  id: number;
  item: Item;
  x: number;
  y: number;
  z: number;
  yaw: number;
  /**
   * Put there facing `yaw` by a loose spot that has one (2026-11-17), so an item that leans
   * (LootDef.lean, a painting) stands against what's behind the point instead of lying flat.
   */
  placed?: true;
  /** How the furniture it was put on holds it (a loot spawn's `hold`); none: it lies down. */
  hold?: GroundHold;
}

/** See a loot spawn's `hold` (schema.ts). */
export type GroundHold = 'wall' | 'rack' | 'worn';

/** How far a helmet's crown stands over the point of a stand that holds it, in meters. */
export const CROWN = 0.24;

/** Whether an item can be held that way; one that can't lies down as anywhere else. */
export function suitsHold(def: ItemDef, hold: GroundHold): boolean {
  return hold === 'worn' ? def.type === 'armor' : def.type === 'weapon';
}

/** Puts an item on the ground with the next id, and returns it. */
export function addGround(state: SimState, g: Omit<GroundItem, 'id'>): GroundItem {
  const out: GroundItem = { id: state.nextGround++, ...g };
  state.ground.push(out);
  return out;
}

/** The item on the ground with this id, or undefined. */
export function groundById(state: SimState, id: number): GroundItem | undefined {
  for (const g of state.ground) if (g.id === id) return g;
  return undefined;
}

/**
 * How an item lies on the ground: guns and magazines on their side (turned about
 * z), body armor, rigs and backpacks on their back (turned about x), the rest as modeled.
 * The renderer lays them down the same way.
 */
export function layDown(def: ItemDef): 'side' | 'back' | null {
  const long = def.type === 'attachment' && def.slot === 'magazine';
  if (def.type === 'weapon' || long) return 'side';
  if ((def.type === 'armor' && def.slot === 'body') || def.type === 'container') return 'back';
  return null;
}

/**
 * An item's footprint lying down, about its middle: half its length along its own x and z
 * (before the yaw it lies at) and its height. From its model's parts, each part's corners.
 */
export interface Footprint {
  hx: number;
  hz: number;
  height: number;
}

/** What an item is sized as with nothing to size it by. */
const SMALL: Footprint = { hx: GROUND.defaultHalf, hz: GROUND.defaultHalf, height: 0.1 };

const footprints = new WeakMap<ItemDb, Map<string, Footprint>>();

/** An item's footprint lying down (see Footprint), worked out once per item id. */
export function footprintOf(items: ItemDb, id: string): Footprint {
  let byId = footprints.get(items);
  if (!byId) footprints.set(items, (byId = new Map()));
  let f = byId.get(id);
  if (!f) byId.set(id, (f = measure(itemDef(items, id))));
  return f;
}

function measure(def: ItemDef): Footprint {
  const lay = layDown(def);
  const box = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  const add = (x: number, y: number, z: number): void => {
    // The renderer's laying down: rotateZ(90°) on the side, rotateX(90°) on the back.
    if (lay === 'side') [x, y] = [-y, x];
    else if (lay === 'back') [y, z] = [-z, y];
    box[0] = Math.min(box[0]!, x);
    box[1] = Math.min(box[1]!, y);
    box[2] = Math.min(box[2]!, z);
    box[3] = Math.max(box[3]!, x);
    box[4] = Math.max(box[4]!, y);
    box[5] = Math.max(box[5]!, z);
  };
  for (const s of modelShapes(def.model)) corners(s, add);
  if (box[0] === Infinity) return SMALL;
  return {
    hx: Math.max(GROUND.minHalf, (box[3]! - box[0]!) / 2),
    hz: Math.max(GROUND.minHalf, (box[5]! - box[2]!) / 2),
    height: box[4]! - box[1]!,
  };
}

/** Each corner of a part's bounds (or its points), turned and moved into the model's frame. */
function corners(s: ModelShape, out: (x: number, y: number, z: number) => void): void {
  // Turned in the part's order YXZ (models.ts): z first, then x, then y outermost.
  const cy = dcos(s.yaw);
  const sy = dsin(s.yaw);
  const cp = dcos(s.pitch);
  const sp = dsin(s.pitch);
  const cr = dcos(s.roll);
  const sr = dsin(s.roll);
  const put = (x: number, y: number, z: number): void => {
    const x1 = x * cr - y * sr;
    const y1 = x * sr + y * cr;
    const y2 = y1 * cp - z * sp;
    const z2 = y1 * sp + z * cp;
    out(s.x + x1 * cy + z2 * sy, s.y + y2, s.z - x1 * sy + z2 * cy);
  };
  const boxOf = (hx: number, hy: number, hz: number): void => {
    for (const a of [-1, 1])
      for (const b of [-1, 1]) for (const c of [-1, 1]) put(a * hx, b * hy, c * hz);
  };
  if (s.kind === 'cylinder') {
    const r = Math.max(s.radius, s.radiusTop);
    boxOf(r, s.hy, r);
  } else if (s.kind === 'loft') {
    for (const ring of s.rings) {
      const y = ring[0]!;
      const w = ring[1]!;
      const d = ring[2]!;
      const dx = ring[3] ?? 0;
      const dz = ring[4] ?? 0;
      for (const a of [-1, 1]) for (const c of [-1, 1]) put(dx + (a * w) / 2, y, dz + (c * d) / 2);
    }
  } else if (s.kind === 'hull') {
    for (const [x, y, z] of s.points) put(x, y, z);
  } else if (s.kind === 'panel') {
    for (const [x, z] of s.points) put(x, 0, z);
  } else {
    boxOf(s.hx, s.hy, s.hz);
  }
}

/**
 * A footprint at (x, z) turned by yaw, as a row of circles along its long side, each as
 * wide as its short side: [x, z, r] each, written into out. Returns how many.
 */
function circles(f: Footprint, x: number, z: number, yaw: number, out: number[]): number {
  const long = f.hx >= f.hz;
  const half = long ? f.hx : f.hz;
  const r = long ? f.hz : f.hx;
  // Its long side in the world: local +x turns to (cos, −sin), local +z to (sin, cos).
  const ax = long ? dcos(yaw) : dsin(yaw);
  const az = long ? -dsin(yaw) : dcos(yaw);
  const n = Math.min(5, Math.max(1, Math.ceil(half / r)));
  out.length = 0;
  for (let i = 0; i < n; i++) {
    // From one end's circle to the other's, so the ends are covered.
    const t = n === 1 ? 0 : -(half - r) + ((2 * (half - r)) / (n - 1)) * i;
    out.push(x + ax * t, z + az * t, r);
  }
  return n;
}

const mine: number[] = [];
const theirs: number[] = [];

/** Whether a footprint at a spot touches another item already on the ground. */
function onAnother(state: SimState, items: ItemDb | undefined, y: number, count: number): boolean {
  for (const g of state.ground) {
    if (Math.abs(g.y - y) > GROUND.rise) continue;
    const m = circles(items ? footprintOf(items, g.item.item) : SMALL, g.x, g.z, g.yaw, theirs);
    for (let i = 0; i < count; i++) {
      for (let j = 0; j < m; j++) {
        const dx = mine[i * 3]! - theirs[j * 3]!;
        const dz = mine[i * 3 + 1]! - theirs[j * 3 + 1]!;
        const r = mine[i * 3 + 2]! + theirs[j * 3 + 2]! + GROUND.gap;
        if (dx * dx + dz * dz < r * r) return true;
      }
    }
  }
  return false;
}

/** The turns a drop tries round a ring, in GROUND.turnStep: 0, 1, −1, 2, −2, … to behind. */
const TURNS: readonly number[] = (() => {
  const n = Math.round(180 / GROUND.turnStep);
  const out = [0];
  for (let t = 1; t < n; t++) out.push(t, -t);
  out.push(n);
  return out;
})();

/**
 * Drops an item near c, scattered round them (see the top of this file): tried at spots on
 * rings round their feet, straight ahead first, then turning further each way (which way
 * first is random) and out. The first spot where it fits clear of everything is taken;
 * failing that, the first clear of the world but on another item; failing that, their feet.
 * With items, each item is sized by its model; without, as a small one. Without a world, it
 * lies at their feet, at their height.
 */
export function dropItem(
  state: SimState,
  c: Character,
  item: Item,
  world?: CollisionWorld | null,
  items?: ItemDb,
): GroundItem {
  const yaw = nextFloat(state.rng) * Math.PI * 2;
  if (!world) return addGround(state, { item, x: c.x, y: c.y, z: c.z, yaw });
  const f = items ? footprintOf(items, item.item) : SMALL;
  // The floor under them, not where they are (on a ladder, mid-jump).
  const floor = world.groundAt(c.x, c.z, MOVEMENT.radius, c.y + 0.1);
  // Ahead is (−sin yaw, −cos yaw); a spot at angle a is (cos a, sin a) from the feet.
  const facing = datan2(-dcos(c.yaw), -dsin(c.yaw));
  const flip = nextFloat(state.rng) < 0.5 ? 1 : -1;
  let stacked: { x: number; y: number; z: number } | null = null;
  for (const ring of GROUND.rings) {
    for (const turn of TURNS) {
      const jt = (nextFloat(state.rng) * 2 - 1) * GROUND.turnJitter;
      const a = facing + ((turn * flip * GROUND.turnStep + jt) * Math.PI) / 180;
      const r = ring + (nextFloat(state.rng) * 2 - 1) * GROUND.jitter;
      const x = c.x + dcos(a) * r;
      const z = c.z + dsin(a) * r;
      const y = fits(world, c, floor, f, x, z, yaw);
      if (y === null) continue;
      if (!onAnother(state, items, y, mine.length / 3)) {
        return addGround(state, { item, x, y, z, yaw });
      }
      stacked ??= { x, y, z };
    }
  }
  if (stacked) return addGround(state, { item, ...stacked, yaw });
  // Nowhere open round them: under them, inside the body, on their floor, turned to fit
  // whole where it can (a rifle along a narrow corridor), else at least not inside a prop
  // they stand against; failing those, just where they stand.
  let fallback: { x: number; y: number; z: number } | null = null;
  for (let k = 0; k < GROUND.feetTries; k++) {
    const a = nextFloat(state.rng) * Math.PI * 2;
    const r = Math.sqrt(nextFloat(state.rng)) * GROUND.feetScatter;
    const x = c.x + dcos(a) * r;
    const z = c.z + dsin(a) * r;
    const turn = nextFloat(state.rng) * Math.PI * 2;
    const y = world.groundAt(x, z, 0, floor + 0.05);
    if (Math.abs(y - floor) > GROUND.sag || world.overlaps(x, z, POINT, y + 0.03, y + 0.15)) {
      continue;
    }
    if (clearOf(world, f, x, y, z, turn)) return addGround(state, { item, x, y, z, yaw: turn });
    fallback ??= { x, y, z };
  }
  return addGround(state, { item, ...(fallback ?? { x: c.x, y: floor, z: c.z }), yaw });
}

/**
 * Whether a footprint lying at (x, y, z) turned by yaw is clear: each part on the same
 * surface (not off a ledge, a pier's edge or a table's) and out of walls and props. Leaves
 * its circles in `mine`.
 */
function clearOf(
  world: CollisionWorld,
  f: Footprint,
  x: number,
  y: number,
  z: number,
  yaw: number,
): boolean {
  const n = circles(f, x, z, yaw, mine);
  const top = y + Math.max(f.height, 0.25);
  for (let i = 0; i < n; i++) {
    const cx = mine[i * 3]!;
    const cz = mine[i * 3 + 1]!;
    const cr = mine[i * 3 + 2]!;
    if (Math.abs(world.groundAt(cx, cz, 0, y + 0.05) - y) > GROUND.sag) return false;
    if (world.overlaps(cx, cz, cr + GROUND.gap, y + 0.03, top)) return false;
  }
  return true;
}

/** A circle small enough to count as a point for world.overlaps. */
const POINT = 0.02;

/**
 * The surface a footprint would lie on at (x, z), or null if it can't: not on c's floor
 * (a step up or down at most), hanging over an edge, into a wall or prop, or out of c's
 * sight. Leaves its circles in `mine`.
 */
function fits(
  world: CollisionWorld,
  c: Character,
  floor: number,
  f: Footprint,
  x: number,
  z: number,
  yaw: number,
): number | null {
  const y = world.groundAt(x, z, 0, floor + GROUND.rise);
  if (Math.abs(y - floor) > GROUND.rise) return null;
  if (!clearOf(world, f, x, y, z, yaw)) return null;
  // In their sight, as picking it up checks (groundInReach): not through a wall, a window,
  // a closed door or over a counter, so it can be taken back from where they stand.
  return lootInSight(world, c, x, y + 0.1, z) ? y : null;
}
