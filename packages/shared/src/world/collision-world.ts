import { CellWalk, StaticGrid } from './grid';
import { HeightGrid, setHit, type HeightGridDef, type SurfaceHit } from './terrain';
import { dcos, dsin, hypot, hypot3 } from '../math';

/*
 * Rotation convention (matches three.js rotation.y): a local point (lx, lz) on something
 * with yaw θ is at world (x + lx cos θ + lz sin θ, z − lx sin θ + lz cos θ).
 * A solid's footprint only rotates about Y, so a standing capsule against a solid is a
 * circle against a rectangle in XZ plus a height overlap. Tilted things (2026-11-05) keep
 * that: their top and underside are sloped planes over the rectangle (see BoxSlope).
 */

/**
 * The sloped top and underside of a tilted box (2026-11-05): a slab, whose ends are upright.
 * Each plane is its height over the footprint's middle and its rise per meter along local
 * x and z.
 */
export interface BoxSlope {
  top: number;
  topX: number;
  topZ: number;
  under: number;
  underX: number;
  underZ: number;
}

/**
 * A solid box: center, half-extents and yaw. With a slope, those are its bounds, and the
 * planes cut the solid inside them.
 */
export interface BoxDef {
  x: number;
  y: number;
  z: number;
  hx: number;
  hy: number;
  hz: number;
  yaw: number;
  slope?: BoxSlope;
}

/**
 * A solid wedge, used for stairs: a rectangle footprint (center, half-extents, yaw), solid
 * from `bottom` up to a sloped top that rises from `low` at local −z to `high` at local +z.
 */
export interface RampDef {
  x: number;
  z: number;
  hx: number;
  hz: number;
  yaw: number;
  bottom: number;
  low: number;
  high: number;
}

/**
 * A ladder on a wall. (x, z) is the middle of its foot, on the face you climb; yaw turns
 * local +z to point out of the wall, towards the climber.
 */
export interface LadderDef {
  x: number;
  z: number;
  yaw: number;
  halfWidth: number;
  bottom: number;
  top: number;
  /** AI climbs it; left out, it's player-only (2026-12-08). */
  ai?: boolean;
}

/**
 * A door in a doorway. (x, y, z) is the bottom middle of the doorway, in the middle of the
 * wall; yaw turns local +z to the side it opens towards by default (a door starting open).
 * Seen from +z, a left hinge is at local −x. Closed, it fills the doorway; open, it stands
 * at 90° from its hinge, into +z or, flipped, into −z.
 */
export interface DoorDef {
  x: number;
  y: number;
  z: number;
  yaw: number;
  width: number;
  height: number;
  thickness: number;
  hinge: 'left' | 'right';
  /** The key item that unlocks it; none means it's never locked. */
  key: string | undefined;
  /** How it starts. A door with a key starts locked unless it starts open. */
  open: boolean;
  /** A switch opens it (2026-11-05): locked until then, whether or not it has a key. */
  switched?: boolean;
  /** Has a look: it can't swing, so opened by a switch it's gone from its doorway. */
  vanishes?: boolean;
  /** Seconds it stays open once its switch opens it, before it shuts and locks again. */
  openFor?: number;
  /** What plays at it as it shuts. */
  shutNoise?: string;
}

/** One row of a switch: a door by its index, and what plays. */
export interface SwitchRowDef {
  door: number;
  /** Seconds until it opens; 0 at once. */
  timer: number;
  noise: string | undefined;
  /** Seconds the noise repeats for. */
  lasts: number;
  openNoise: string | undefined;
}

/**
 * Something tagged as a switch: (x, y, z) is the middle of the base of its solids, `solids`
 * their indices (aiming at one is aiming at it), `reach` how near your feet must be.
 */
export interface SwitchDef {
  id: string;
  name: string;
  x: number;
  y: number;
  z: number;
  reach: number;
  /** Seconds the use button must be held; 0 for one press. */
  useTime: number;
  solids: readonly number[];
  rows: readonly SwitchRowDef[];
}

/**
 * A pane of glass filling a window: (x, y, z) is its bottom middle, yaw turns local +z out
 * of its face. Solid until it breaks, then gone for the rest of the raid. Seen through.
 */
export interface GlassDef {
  x: number;
  y: number;
  z: number;
  yaw: number;
  width: number;
  height: number;
  thickness: number;
  /** Never breaks: seen through like the rest, but it stops every shot, knife and blast. */
  bulletproof?: boolean;
}

/** Everything the simulation collides with, as plain data. The map loader produces it. */
export interface WorldDef {
  terrain: HeightGridDef;
  boxes: readonly BoxDef[];
  ramps: readonly RampDef[];
  ladders: readonly LadderDef[];
  doors?: readonly DoorDef[];
  switches?: readonly SwitchDef[];
  glass?: readonly GlassDef[];
  /**
   * Solid to move into but not to rays (2026-11-04): invisible boxes, which shots and
   * sight pass through. Last of the solids.
   */
  blockers?: readonly BoxDef[];
  /** Barbed wire (TU-2): not solid, only touched (see touchesWire). */
  wires?: readonly BoxDef[];
  /** Bodies of water (MT-1): flat rectangles, each with its own surface. */
  water?: readonly WaterDef[];
  /**
   * Foliage (MT-3, 2026-11-10): boxes that only the AI's sight checks see (clearLine in
   * ai.ts). Not solid to movement, shots, grenades or sound.
   */
  foliage?: readonly BoxDef[];
  /** The map's hand-marked AI spots (AI-32b): the nav grid marks its nodes from them. */
  spots?: readonly SpotDef[];
  /** Rooms left dark on purpose, as boxes: the AI sees less of who's in one. */
  dark?: readonly { min: readonly number[]; max: readonly number[] }[];
}

/** A spot a map marks by hand for its AI (the map's aiSpot markers, compiled). */
export interface SpotDef {
  x: number;
  y: number;
  z: number;
  kind: 'forbid' | 'cover' | 'hold' | 'overwatch';
  /** Meters round it that it covers; 0 for its own node alone. */
  radius: number;
}

/** A body of water: a rectangle centered on (x, z), half-extents hx, hz, turned by yaw. */
export interface WaterDef {
  x: number;
  z: number;
  hx: number;
  hz: number;
  yaw: number;
  /** Its surface's height. */
  level: number;
}

/** The highest water surface over (x, z), or -Infinity where there's none. */
export function waterLevelAt(water: readonly WaterDef[], x: number, z: number): number {
  let best = -Infinity;
  for (const w of water) {
    if (w.level <= best) continue;
    const dx = x - w.x;
    const dz = z - w.z;
    const c = dcos(w.yaw);
    const s = dsin(w.yaw);
    // Into its frame: yaw turns local +x to (cos, −sin) in world x, z.
    if (Math.abs(dx * c - dz * s) <= w.hx && Math.abs(dx * s + dz * c) <= w.hz) best = w.level;
  }
  return best;
}

export interface Ladder extends LadderDef {
  /** Outward normal, towards the climber. */
  nx: number;
  nz: number;
}

export type RayHitKind = 'none' | 'terrain' | 'solid';

export interface RayHit extends SurfaceHit {
  kind: RayHitKind;
  /** Solid index for solid hits (boxes, ramps, doors, then glass), otherwise -1. */
  index: number;
}

export function createRayHit(): RayHit {
  return { kind: 'none', index: -1, distance: Infinity, nx: 0, ny: 0, nz: 0 };
}

/** Which surface groundAt found: a solid index, or -1 for terrain. */
export interface GroundHit {
  solid: number;
}

// Solid layout: center x, z; half-extents x, z; cos and sin of yaw; lowest point; top at
// local −z and at +z (equal for boxes); the top's rise per meter along x; the underside at
// the middle and its rise per meter along x and z; highest point. All but tilted boxes have
// flat undersides, and their rises are 0.
const STRIDE = 14;
/** The door grid's square, in meters (doorsNear). */
const DOOR_CELL = 8;
const WIRE_STRIDE = 8;
const GRID_CELL = 4;
/**
 * How far under the lowest terrain falling through a hole lands: deep enough that the
 * fall kills (design.md → Fall damage), so a hole with nothing under it is a pit.
 */
export const PIT_DEPTH = 60;
/**
 * Water deeper than this over the terrain stops bodies like a wall (MT-1, the user's call):
 * players can't walk in and the nav grid has no ground there. Shots and sight still pass.
 */
export const DEEP_WATER = 1.2;
/** Where a broken pane's solid goes: far enough out that nothing reaches it. */
const GONE = 1e9;
/**
 * A floor or ceiling must reach this far over the circle, not just touch it: pushOut leaves
 * a circle against a wall at the radius, give or take rounding, and a roof or floor flush
 * with that wall would otherwise stop every jump there or lift you onto it (2026-11-03).
 */
const SOLID_CONTACT = 1e-3;
/**
 * solidsNear keeps solids this far outside its rectangle too, so rounding in a bounding
 * rectangle never drops one an exact test would meet.
 */
const BOUNDS_MARGIN = 1e-4;

/**
 * The collision world, built once from map data. All queries reuse internal scratch space
 * and allocate nothing. Only doors change: each is a solid with three poses (closed, open
 * into +z, open into −z), and setDoorOpen swaps between them (the sim's door state is the truth; syncDoors copies it
 * here), and glass, which setGlassBroken moves far out of the world once broken (syncGlass).
 */
export class CollisionWorld {
  readonly terrain: HeightGrid;
  /** Bodies of water; empty with none. */
  readonly water: readonly WaterDef[];
  readonly ladders: readonly Ladder[];
  /** The map's hand-marked AI spots (WorldDef.spots). */
  readonly spots: readonly SpotDef[];
  readonly doors: readonly DoorDef[];
  /**
   * The doors by DOOR_CELL square, each in the one its middle is in: doorCellStart[k] to
   * doorCellStart[k + 1] in doorCellList are cell k's, lowest index first.
   */
  private readonly doorCellStart: Int32Array;
  private readonly doorCellList: Int32Array;
  private readonly doorGridX: number;
  private readonly doorGridZ: number;
  private readonly doorCols: number;
  private readonly doorRows: number;
  /** The widest door's width, so a query reaches doors whose middle is just outside it. */
  private readonly doorReach: number;
  /** What doorsNear found, by door index, lowest first: read the count it returns. */
  readonly near: Int32Array;
  readonly switches: readonly SwitchDef[];
  /** Which switch each solid is part of, for those that are. */
  private readonly switchSolids = new Map<number, number>();
  readonly solidCount: number;
  /** Solid index of the first door: doors come after boxes and ramps. */
  readonly firstDoor: number;
  readonly glass: readonly GlassDef[];
  /** Barbed wire: center x, y, z, half-extents x, y, z, cos and sin of yaw, WIRE_STRIDE each. */
  private readonly wires: Float64Array;
  /** Solid index of the first pane of glass: glass comes after doors. */
  readonly firstGlass: number;
  /** Solid index of the first blocker, which rays pass through: blockers come last. */
  readonly firstBlocker: number;
  private readonly s: Float64Array;
  /** Each door's solid closed, open into +z, then open into −z, STRIDE values each. */
  private readonly doorPoses: Float64Array;
  private readonly doorOpen: Uint8Array;
  /** Opens (or last opened) into −z. */
  private readonly doorFlipped: Uint8Array;
  /** Taken out for good (a door that vanishes): its solid is moved far away. */
  private readonly doorGone: Uint8Array;
  private readonly glassBroken: Uint8Array;
  /** Solid indices of the bulletproof panes; empty on most maps. */
  private readonly bulletproof: readonly number[];
  private readonly grid: StaticGrid;
  /** Each solid's bounding rectangle (min x, min z, max x, max z), over all a door's poses. */
  private readonly bounds: Float64Array;
  private readonly found: Uint32Array;
  private readonly walk = new CellWalk();
  private readonly terrainHit: SurfaceHit = { distance: 0, nx: 0, ny: 0, nz: 0 };
  /** Foliage as a world of its own, so nothing else ever meets it; null with none. */
  private readonly leaves: CollisionWorld | null;
  /** The solid and face nearestSolid found, -1 for none. */
  private hitSolid = -1;
  private hitFace = -1;

  private readonly dark: NonNullable<WorldDef['dark']>;

  constructor(def: WorldDef) {
    this.dark = def.dark ?? [];
    this.leaves = def.foliage?.length
      ? new CollisionWorld({ terrain: def.terrain, boxes: def.foliage, ramps: [], ladders: [] })
      : null;
    this.terrain = new HeightGrid(def.terrain);
    this.water = def.water ?? [];
    this.doors = def.doors ?? [];
    {
      const ds = this.doors;
      let x0 = Infinity;
      let z0 = Infinity;
      let x1 = -Infinity;
      let z1 = -Infinity;
      let widest = 0;
      for (const d of ds) {
        x0 = Math.min(x0, d.x);
        z0 = Math.min(z0, d.z);
        x1 = Math.max(x1, d.x);
        z1 = Math.max(z1, d.z);
        widest = Math.max(widest, d.width);
      }
      if (!ds.length) x0 = z0 = x1 = z1 = 0;
      this.doorGridX = x0;
      this.doorGridZ = z0;
      this.doorCols = Math.floor((x1 - x0) / DOOR_CELL) + 1;
      this.doorRows = Math.floor((z1 - z0) / DOOR_CELL) + 1;
      this.doorReach = widest;
      const cellOf = (d: DoorDef): number =>
        Math.floor((d.z - z0) / DOOR_CELL) * this.doorCols + Math.floor((d.x - x0) / DOOR_CELL);
      const start = new Int32Array(this.doorCols * this.doorRows + 1);
      for (const d of ds) start[cellOf(d) + 1]!++;
      for (let k = 0; k < this.doorCols * this.doorRows; k++) start[k + 1]! += start[k]!;
      const list = new Int32Array(ds.length);
      const fill = start.slice(0, -1);
      ds.forEach((d, i) => (list[fill[cellOf(d)]!++] = i));
      this.doorCellStart = start;
      this.doorCellList = list;
      this.near = new Int32Array(ds.length);
    }
    this.switches = def.switches ?? [];
    this.switches.forEach((s, k) => {
      for (const solid of s.solids) this.switchSolids.set(solid, k);
    });
    this.glass = def.glass ?? [];
    const wires = def.wires ?? [];
    this.wires = new Float64Array(wires.length * WIRE_STRIDE);
    wires.forEach((w, k) =>
      this.wires.set([w.x, w.y, w.z, w.hx, w.hy, w.hz, dcos(w.yaw), dsin(w.yaw)], k * WIRE_STRIDE),
    );
    this.firstDoor = def.boxes.length + def.ramps.length;
    this.firstGlass = this.firstDoor + this.doors.length;
    this.firstBlocker = this.firstGlass + this.glass.length;
    const blockers = def.blockers ?? [];
    this.solidCount = this.firstBlocker + blockers.length;
    this.s = new Float64Array(this.solidCount * STRIDE);
    let i = 0;
    for (const b of def.boxes) {
      this.setSolid(i, b.x, b.z, b.hx, b.hz, b.yaw, b.y - b.hy, b.y + b.hy, b.y + b.hy);
      if (b.slope) this.setSlope(i, b, b.slope);
      i++;
    }
    for (const r of def.ramps)
      this.setSolid(i++, r.x, r.z, r.hx, r.hz, r.yaw, r.bottom, r.low, r.high);
    this.doorPoses = new Float64Array(this.doors.length * 3 * STRIDE);
    this.doorOpen = new Uint8Array(this.doors.length);
    this.doorFlipped = new Uint8Array(this.doors.length);
    this.doorGone = new Uint8Array(this.doors.length);
    this.doors.forEach((d, k) => {
      for (let pose = 0; pose < 3; pose++) {
        this.setSolid(i, ...doorPose(d, pose));
        this.doorPoses.set(this.s.subarray(i * STRIDE, (i + 1) * STRIDE), (k * 3 + pose) * STRIDE);
      }
      this.setDoorOpen(k, d.open);
      i++;
    });
    for (const g of this.glass) {
      const top = g.y + g.height;
      this.setSolid(i++, g.x, g.z, g.width / 2, g.thickness / 2, g.yaw, g.y, top, top);
    }
    for (const b of blockers) {
      this.setSolid(i++, b.x, b.z, b.hx, b.hz, b.yaw, b.y - b.hy, b.y + b.hy, b.y + b.hy);
    }
    this.glassBroken = new Uint8Array(this.glass.length);
    this.bulletproof = this.glass.flatMap((g, k) => (g.bulletproof ? [this.firstGlass + k] : []));

    // A door's cell rectangle covers all its poses.
    const rects = new Float64Array(this.solidCount * 4);
    for (let k = 0; k < this.solidCount; k++) {
      const door = k - this.firstDoor;
      if (door < 0 || k >= this.firstGlass) rects.set(footprint(this.s, k * STRIDE), k * 4);
      else {
        const r = footprint(this.doorPoses, door * 3 * STRIDE);
        for (let pose = 1; pose < 3; pose++) {
          const b = footprint(this.doorPoses, (door * 3 + pose) * STRIDE);
          r[0] = Math.min(r[0], b[0]);
          r[1] = Math.min(r[1], b[1]);
          r[2] = Math.max(r[2], b[2]);
          r[3] = Math.max(r[3], b[3]);
        }
        rects.set(r, k * 4);
      }
    }
    const t = this.terrain;
    this.grid = new StaticGrid(t.minX, t.minZ, t.maxX - t.minX, t.maxZ - t.minZ, GRID_CELL, rects);
    this.bounds = rects;
    this.found = new Uint32Array(this.solidCount);
    this.ladders = def.ladders.map((l) => ({ ...l, nx: dsin(l.yaw), nz: dcos(l.yaw) }));
    this.spots = def.spots ?? [];
  }

  isDoorOpen(door: number): boolean {
    return this.doorOpen[door] === 1;
  }

  /** Does the door open (or did it last open) into −z? */
  isDoorFlipped(door: number): boolean {
    return this.doorFlipped[door] === 1;
  }

  /** Moves a door's solid to its closed pose, or open into +z (or −z, flipped). */
  setDoorOpen(door: number, open: boolean, flipped = false): void {
    this.doorOpen[door] = open ? 1 : 0;
    this.doorFlipped[door] = flipped ? 1 : 0;
    const from = (door * 3 + (open ? (flipped ? 2 : 1) : 0)) * STRIDE;
    const o = (this.firstDoor + door) * STRIDE;
    this.s.set(this.doorPoses.subarray(from, from + STRIDE), o);
    if (this.doorGone[door]) this.s[o] = this.s[o + 1] = GONE;
  }

  isDoorGone(door: number): boolean {
    return this.doorGone[door] === 1;
  }

  /**
   * Takes a door out of its doorway (or puts it back: it has shut again, or a state was
   * loaded over this world), leaving the opening: its solid moves far away, like broken glass.
   */
  setDoorGone(door: number, gone: boolean): void {
    this.doorGone[door] = gone ? 1 : 0;
    this.setDoorOpen(door, this.isDoorOpen(door), this.isDoorFlipped(door));
  }

  /** The switch a solid is part of, or -1. */
  switchOf(solid: number): number {
    return this.switchSolids.get(solid) ?? -1;
  }

  /** The door a solid index is, or -1 for any other solid. */
  doorOf(solid: number): number {
    return solid >= this.firstDoor && solid < this.firstGlass ? solid - this.firstDoor : -1;
  }

  isGlassBroken(pane: number): boolean {
    return this.glassBroken[pane] === 1;
  }

  /**
   * Breaks a pane (or mends it, for a state loaded over this world): broken, its solid is
   * moved far away, so every query misses it with no check of its own. A bulletproof one
   * stays whole whatever the state says.
   */
  setGlassBroken(pane: number, broken: boolean): void {
    if (this.glass[pane]!.bulletproof || this.isGlassBroken(pane) === broken) return;
    this.glassBroken[pane] = broken ? 1 : 0;
    const g = this.glass[pane]!;
    const o = (this.firstGlass + pane) * STRIDE;
    this.s[o] = broken ? GONE : g.x;
    this.s[o + 1] = broken ? GONE : g.z;
  }

  /** The pane of glass a solid index is, or -1 for any other solid. */
  glassOf(solid: number): number {
    return solid >= this.firstGlass && solid < this.firstBlocker ? solid - this.firstGlass : -1;
  }

  /**
   * How far (x, z) is from a door's footprint closed, or open on the side it's open to
   * (or last was), across the ground: 0 inside it.
   */
  /**
   * The doors whose middle is within r of (x, z) across the ground, give or take a door's
   * width (a square, not a circle: callers check each door themselves), into `near`, lowest
   * index first. Returns how many. No allocation.
   */
  doorsNear(x: number, z: number, r: number): number {
    const reach = r + this.doorReach;
    const c0 = Math.max(0, Math.floor((x - reach - this.doorGridX) / DOOR_CELL));
    const c1 = Math.min(this.doorCols - 1, Math.floor((x + reach - this.doorGridX) / DOOR_CELL));
    const r0 = Math.max(0, Math.floor((z - reach - this.doorGridZ) / DOOR_CELL));
    const r1 = Math.min(this.doorRows - 1, Math.floor((z + reach - this.doorGridZ) / DOOR_CELL));
    let n = 0;
    for (let row = r0; row <= r1; row++)
      for (let col = c0; col <= c1; col++) {
        const k = row * this.doorCols + col;
        for (let j = this.doorCellStart[k]!; j < this.doorCellStart[k + 1]!; j++) {
          const i = this.doorCellList[j]!;
          const d = this.doors[i]!;
          if (Math.abs(d.x - x) <= reach && Math.abs(d.z - z) <= reach) this.near[n++] = i;
        }
      }
    // lowest index first, as a loop over every door would meet them
    for (let a = 1; a < n; a++) {
      const v = this.near[a]!;
      let b = a - 1;
      for (; b >= 0 && this.near[b]! > v; b--) this.near[b + 1] = this.near[b]!;
      this.near[b + 1] = v;
    }
    return n;
  }

  doorDistance(door: number, open: boolean, x: number, z: number): number {
    const pose = open ? 1 + this.doorFlipped[door]! : 0;
    distanceTo(this.doorPoses, (door * 3 + pose) * STRIDE, x, z);
    return SCRATCH[CLOSESTDIST]!;
  }

  private setSolid(
    i: number,
    x: number,
    z: number,
    hx: number,
    hz: number,
    yaw: number,
    bottom: number,
    top0: number,
    top1: number,
  ): void {
    const top = Math.max(top0, top1);
    const c = dcos(yaw);
    const sn = dsin(yaw);
    this.s.set([x, z, hx, hz, c, sn, bottom, top0, top1, 0, bottom, 0, 0, top], i * STRIDE);
  }

  /** Gives solid i, just set from box b, its sloped top and underside. */
  private setSlope(i: number, b: BoxDef, slope: BoxSlope): void {
    const o = i * STRIDE;
    this.s[o + 7] = slope.top - slope.topZ * b.hz;
    this.s[o + 8] = slope.top + slope.topZ * b.hz;
    this.s[o + 9] = slope.topX;
    this.s[o + 10] = slope.under;
    this.s[o + 11] = slope.underX;
    this.s[o + 12] = slope.underZ;
  }

  /**
   * Height of the highest surface under a standing circle whose top is at most maxTop:
   * the terrain under its center, or any solid it overlaps. Writes what was found to out.
   * Over a hole with nothing in it, that's a floor PIT_DEPTH under the lowest terrain.
   * A radius of 0 (or under SOLID_CONTACT) is a point: the solids it's over, edges included.
   */
  groundAt(x: number, z: number, radius: number, maxTop: number, out?: GroundHit): number {
    // Touching isn't standing on: a floor flush with the wall you're against isn't underfoot.
    radius = Math.max(radius - SOLID_CONTACT, 0);
    const point = radius === 0;
    const t = this.terrain;
    let best = t.holeAt(x, z) ? t.minHeight - PIT_DEPTH : t.heightAt(x, z);
    let solid = -1;
    const n = this.grid.query(x - radius, z - radius, x + radius, z + radius, this.found);
    for (let k = 0; k < n; k++) {
      const i = this.found[k]!;
      // A point: over it when it's inside (distance 0), which a strict circle test never is.
      if (point) {
        distanceTo(this.s, i * STRIDE, x, z);
        if (SCRATCH[CLOSESTDIST]! > 0) continue;
      } else if (!this.circleOverlaps(i, x, z, radius)) continue;
      const top = this.topAtClosest(i);
      if (top <= maxTop && top > best) {
        best = top;
        solid = i;
      }
    }
    if (out) out.solid = solid;
    return best;
  }

  /**
   * How deep the water is over the terrain at (x, z): 0 where it's dry, over a hole, or
   * with no water. Solids over it (a bridge) don't count; see groundAt for what's underfoot.
   */
  waterDepth(x: number, z: number): number {
    if (this.water.length === 0 || this.terrain.holeAt(x, z)) return 0;
    return Math.max(0, waterLevelAt(this.water, x, z) - this.terrain.heightAt(x, z));
  }

  /**
   * The lowest solid underside above minBottom over a circle, or Infinity. Solids only
   * touching its edge (see SOLID_CONTACT) don't count.
   */
  ceilingAt(x: number, z: number, radius: number, minBottom: number): number {
    radius -= SOLID_CONTACT;
    let best = Infinity;
    const n = this.grid.query(x - radius, z - radius, x + radius, z + radius, this.found);
    for (let k = 0; k < n; k++) {
      const i = this.found[k]!;
      if (this.s[i * STRIDE + 6]! >= best || !this.circleOverlaps(i, x, z, radius)) continue;
      const bottom = this.underAtClosest(i);
      if (bottom >= minBottom && bottom < best) best = bottom;
    }
    return best;
  }

  /**
   * The solids whose footprint contains the point (x, z): each one's bottom and its top
   * there, written to bottoms and tops. Returns how many, at most bottoms.length.
   */
  solidsAt(x: number, z: number, bottoms: Float64Array, tops: Float64Array): number {
    const n = this.grid.query(x, z, x, z, this.found);
    let count = 0;
    for (let k = 0; k < n && count < bottoms.length; k++) {
      const i = this.found[k]!;
      if (!this.circleOverlaps(i, x, z, 1e-6)) continue;
      bottoms[count] = this.underAtClosest(i);
      tops[count] = this.topAtClosest(i);
      count++;
    }
    return count;
  }

  /**
   * Would pushOut move a standing circle with this height range? The same rules: solids
   * with their top at or below low, or their bottom at or above high, don't count.
   */
  /**
   * Whether an upright capsule's circle at (x, z), from low to high, touches any barbed wire
   * (TU-2). Few maps have any, so they're looped over rather than gridded.
   */
  touchesWire(x: number, z: number, radius: number, low: number, high: number): boolean {
    const w = this.wires;
    for (let i = 0; i < w.length; i += WIRE_STRIDE) {
      if (low >= w[i + 1]! + w[i + 4]! || high <= w[i + 1]! - w[i + 4]!) continue;
      const dx = x - w[i]!;
      const dz = z - w[i + 2]!;
      const c = w[i + 6]!;
      const s = w[i + 7]!;
      // Into its frame (yaw turns local x towards −z, as for every solid).
      const lx = dx * c - dz * s;
      const lz = dx * s + dz * c;
      const ex = Math.max(0, Math.abs(lx) - w[i + 3]!);
      const ez = Math.max(0, Math.abs(lz) - w[i + 5]!);
      if (ex * ex + ez * ez < radius * radius) return true;
    }
    return false;
  }

  overlaps(x: number, z: number, radius: number, low: number, high: number): boolean {
    const n = this.grid.query(x - radius, z - radius, x + radius, z + radius, this.found);
    return this.overlapsAmong(this.found, n, x, z, radius, low, high);
  }

  /**
   * The solids whose bounding rectangle (every pose of a door, glass broken or not) comes
   * within BOUNDS_MARGIN of the rectangle, in index order: a superset of those overlaps
   * and solidsAt can meet in it. One
   * call then many overlapsAmong is the nav grid's build (PT-17): its overlaps for a column
   * and the crossings to its neighbors all fall in one small rectangle.
   */
  solidsNear(minX: number, minZ: number, maxX: number, maxZ: number, out: Uint32Array): number {
    const n = this.grid.query(minX, minZ, maxX, maxZ, out);
    const b = this.bounds;
    let kept = 0;
    for (let k = 0; k < n; k++) {
      const i = out[k]!;
      const o = i * 4;
      if (
        b[o]! - BOUNDS_MARGIN > maxX ||
        b[o + 2]! + BOUNDS_MARGIN < minX ||
        b[o + 1]! - BOUNDS_MARGIN > maxZ ||
        b[o + 3]! + BOUNDS_MARGIN < minZ
      )
        continue;
      // In index order, as solidsAt finds them in one cell.
      let j = kept++;
      while (j > 0 && out[j - 1]! > i) {
        out[j] = out[j - 1]!;
        j--;
      }
      out[j] = i;
    }
    return kept;
  }

  /** solidsAt over a list of solids from solidsNear, for a point inside its rectangle. */
  solidsAtAmong(
    solids: Uint32Array,
    n: number,
    x: number,
    z: number,
    bottoms: Float64Array,
    tops: Float64Array,
  ): number {
    let count = 0;
    for (let k = 0; k < n && count < bottoms.length; k++) {
      const i = solids[k]!;
      if (!this.circleOverlaps(i, x, z, 1e-6)) continue;
      bottoms[count] = this.underAtClosest(i);
      tops[count] = this.topAtClosest(i);
      count++;
    }
    return count;
  }

  /** A solid's bounding rectangle, as solidsNear tests it, into out (min x, min z, max x, max z). */
  boundsOf(solid: number, out: Float64Array): void {
    for (let k = 0; k < 4; k++) out[k] = this.bounds[solid * 4 + k]!;
  }

  /**
   * overlaps over a list of solids from solidsNear: the same answer as overlaps wherever
   * the circle is inside the rectangle that list was gathered for.
   */
  overlapsAmong(
    solids: Uint32Array,
    n: number,
    x: number,
    z: number,
    radius: number,
    low: number,
    high: number,
  ): boolean {
    for (let k = 0; k < n; k++) {
      const i = solids[k]!;
      if (this.s[i * STRIDE + 6]! >= high) continue;
      if (!this.circleOverlaps(i, x, z, radius)) continue;
      if (this.underAtClosest(i) < high && this.topAtClosest(i) > low) return true;
    }
    return false;
  }

  /**
   * Pushes a standing circle out of every solid that overlaps the height range (low, high),
   * moving pos. A solid whose top is at or below low (something to step onto) doesn't
   * block. Returns true if anything pushed.
   */
  pushOut(pos: { x: number; z: number }, radius: number, low: number, high: number): boolean {
    let moved = false;
    for (let pass = 0; pass < 4; pass++) {
      let pushed = false;
      const n = this.grid.query(
        pos.x - radius,
        pos.z - radius,
        pos.x + radius,
        pos.z + radius,
        this.found,
      );
      for (let k = 0; k < n; k++) {
        const i = this.found[k]!;
        const o = i * STRIDE;
        if (this.s[o + 6]! >= high) continue;
        if (!this.circleOverlaps(i, pos.x, pos.z, radius)) continue;
        const under = this.underAtClosest(i);
        if (under >= high || this.topAtClosest(i) <= low) continue;
        // Push direction in the solid's local frame, then rotated back to world.
        let px: number;
        let pz: number;
        if (SCRATCH[CLOSESTDIST]! > 1e-9) {
          const f = (radius - SCRATCH[CLOSESTDIST]!) / SCRATCH[CLOSESTDIST]!;
          px = (SCRATCH[LOCALX]! - SCRATCH[CLOSESTX]!) * f;
          pz = (SCRATCH[LOCALZ]! - SCRATCH[CLOSESTZ]!) * f;
        } else if (under >= low && (this.s[o + 11] !== 0 || this.s[o + 12] !== 0)) {
          // Walked in under a sloped underside: back the way it rises until the head fits,
          // not out through a side meters away.
          const ux = this.s[o + 11]!;
          const uz = this.s[o + 12]!;
          const f = (high - under) / (ux * ux + uz * uz);
          px = ux * f;
          pz = uz * f;
        } else {
          // Center inside the rectangle: out through the nearest side, if that's close.
          // Deeper than the radius, it's something big you were put inside (a ceiling at
          // head height): pushing out through a side meters away threw you through walls,
          // so it doesn't block until you've walked out to its edge.
          const penX = this.s[o + 2]! - Math.abs(SCRATCH[LOCALX]!);
          const penZ = this.s[o + 3]! - Math.abs(SCRATCH[LOCALZ]!);
          if (Math.min(penX, penZ) > radius) continue;
          px = penX < penZ ? (SCRATCH[LOCALX]! < 0 ? -1 : 1) * (penX + radius) : 0;
          pz = penX < penZ ? 0 : (SCRATCH[LOCALZ]! < 0 ? -1 : 1) * (penZ + radius);
        }
        const c = this.s[o + 4]!;
        const sn = this.s[o + 5]!;
        pos.x += px * c + pz * sn;
        pos.z += -px * sn + pz * c;
        pushed = true;
      }
      if (!pushed) break;
      moved = true;
    }
    return moved;
  }

  /**
   * Distance to the first solid or terrain along a unit direction, or Infinity within
   * maxDist. 0 if the origin is inside something. Writes details to hit if given.
   * seeThrough passes through glass: for lines of sight, not for what's solid. Blockers
   * are always passed through.
   * `hands` (2026-12-09): stopped by blockers too, for what a hand can reach. A barred fence
   * stops a hand but not a shot between its bars.
   */
  raycast(
    ox: number,
    oy: number,
    oz: number,
    dx: number,
    dy: number,
    dz: number,
    maxDist: number,
    hit?: RayHit,
    seeThrough = false,
    hands = false,
  ): number {
    const solids = hands ? this.solidCount : seeThrough ? this.firstGlass : this.firstBlocker;
    const best = this.nearestSolid(ox, oy, oz, dx, dy, dz, maxDist, solids);
    const bestSolid = this.hitSolid;
    const bestFace = this.hitFace;
    const t = this.terrain;

    const td = t.raycast(ox, oy, oz, dx, dy, dz, best, this.terrainHit);
    if (td <= best && td !== Infinity) {
      if (hit) {
        const h = this.terrainHit;
        hit.kind = 'terrain';
        hit.index = -1;
        setHit(hit, td, h.nx, h.ny, h.nz);
      }
      return td;
    }
    if (bestSolid < 0) {
      if (hit) {
        hit.kind = 'none';
        hit.index = -1;
        setHit(hit, Infinity, 0, 0, 0);
      }
      return Infinity;
    }
    if (hit) {
      hit.kind = 'solid';
      hit.index = bestSolid;
      this.faceNormal(bestSolid, bestFace, dx, dy, dz, best, hit);
    }
    return best;
  }

  /**
   * Whether bulletproof glass is within maxDist along a unit direction: what a line of sight
   * passes and a shot doesn't.
   */
  bulletproofWithin(
    ox: number,
    oy: number,
    oz: number,
    dx: number,
    dy: number,
    dz: number,
    maxDist: number,
  ): boolean {
    for (let k = 0; k < this.bulletproof.length; k++)
      if (this.raySolid(this.bulletproof[k]!, ox, oy, oz, dx, dy, dz, maxDist) < maxDist)
        return true;
    return false;
  }

  /** Whether a point is in a room left dark on purpose. */
  isDark(x: number, y: number, z: number): boolean {
    for (let i = 0; i < this.dark.length; i++) {
      const { min, max } = this.dark[i]!;
      if (
        x >= min[0]! &&
        x <= max[0]! &&
        y >= min[1]! &&
        y <= max[1]! &&
        z >= min[2]! &&
        z <= max[2]!
      )
        return true;
    }
    return false;
  }

  /**
   * Whether foliage is within maxDist along a unit direction (MT-3): for the AI's sight
   * only. Terrain and solids are raycast's business.
   */
  foliageWithin(
    ox: number,
    oy: number,
    oz: number,
    dx: number,
    dy: number,
    dz: number,
    maxDist: number,
  ): boolean {
    const l = this.leaves;
    return l !== null && l.nearestSolid(ox, oy, oz, dx, dy, dz, maxDist, l.solidCount) < maxDist;
  }

  /**
   * The nearest of solids 0..solids-1 along a unit direction, or maxDist; leaves which one
   * and its entering face in hitSolid and hitFace (-1 for none).
   */
  private nearestSolid(
    ox: number,
    oy: number,
    oz: number,
    dx: number,
    dy: number,
    dz: number,
    maxDist: number,
    solids: number,
  ): number {
    let best = maxDist;
    let bestSolid = -1;
    let bestFace = -1;
    const t = this.terrain;
    const walk = this.walk;
    if (
      walk.begin(t.minX, t.minZ, GRID_CELL, this.grid.cols, this.grid.rows, ox, oz, dx, dz, maxDist)
    ) {
      this.grid.newPass();
      do {
        const cell = walk.r * this.grid.cols + walk.q;
        const start = this.grid.cellStart[cell]!;
        const end = this.grid.cellStart[cell + 1]!;
        for (let k = start; k < end; k++) {
          const i = this.grid.cellItems[k]!;
          if (i >= solids || !this.grid.firstVisit(i)) continue;
          const d = this.raySolid(i, ox, oy, oz, dx, dy, dz, best);
          if (d < best) {
            best = d;
            bestSolid = i;
            bestFace = rayFace;
          }
        }
        // Any solid hit before this cell's exit is the nearest: later cells are further on.
        if (bestSolid >= 0 && best <= walk.tExit) break;
      } while (walk.next());
    }
    this.hitSolid = bestSolid;
    this.hitFace = bestFace;
    return best;
  }

  /** Is a circle overlapping solid i's footprint? Leaves the closest point in the scratch. */
  private circleOverlaps(i: number, x: number, z: number, radius: number): boolean {
    distanceTo(this.s, i * STRIDE, x, z);
    return SCRATCH[CLOSESTDIST]! < radius;
  }

  /** Top height of solid i at the closest point; call right after circleOverlaps(i). */
  private topAtClosest(i: number): number {
    const o = i * STRIDE;
    const top0 = this.s[o + 7]!;
    const top1 = this.s[o + 8]!;
    const topX = this.s[o + 9]!;
    if (top0 === top1 && topX === 0) return top0;
    const hz = this.s[o + 3]!;
    const top =
      top0 + ((top1 - top0) * (SCRATCH[CLOSESTZ]! + hz)) / (2 * hz) + topX * SCRATCH[CLOSESTX]!;
    return Math.min(top, this.s[o + 13]!);
  }

  /** Underside of solid i at the closest point; call right after circleOverlaps(i). */
  private underAtClosest(i: number): number {
    const o = i * STRIDE;
    const ux = this.s[o + 11]!;
    const uz = this.s[o + 12]!;
    if (ux === 0 && uz === 0) return this.s[o + 6]!;
    return Math.max(
      this.s[o + 10]! + ux * SCRATCH[CLOSESTX]! + uz * SCRATCH[CLOSESTZ]!,
      this.s[o + 6]!,
    );
  }

  /**
   * Ray against solid i: the intersection of the x and z slabs (local frame), y ≥ bottom,
   * y below the (maybe sloped) top, and for a tilted box y above its underside and below
   * its highest point. Leaves the entering face in rayFace.
   */
  private raySolid(
    i: number,
    ox: number,
    oy: number,
    oz: number,
    dx: number,
    dy: number,
    dz: number,
    maxT: number,
  ): number {
    const o = i * STRIDE;
    const c = this.s[o + 4]!;
    const sn = this.s[o + 5]!;
    const px = ox - this.s[o]!;
    const pz = oz - this.s[o + 1]!;
    const lox = c * px - sn * pz;
    const loz = sn * px + c * pz;
    const ldx = c * dx - sn * dz;
    const ldz = sn * dx + c * dz;
    const hx = this.s[o + 2]!;
    const hz = this.s[o + 3]!;
    const bottom = this.s[o + 6]!;
    const top0 = this.s[o + 7]!;
    const k = (this.s[o + 8]! - top0) / (2 * hz);
    SCRATCH[RAYT0] = 0;
    SCRATCH[RAYT1] = maxT;
    rayFace = -1;
    if (!slab(lox, ldx, hx, FACE_X)) return Infinity;
    if (!slab(loz, ldz, hz, FACE_Z)) return Infinity;
    // y ≥ bottom, as bottom − y ≤ 0.
    if (!halfSpace(bottom - oy, -dy, FACE_BOTTOM)) return Infinity;
    // y ≤ top0 + k (lz + hz) + topX lx, as y − topX lx − k lz − (top0 + k hz) ≤ 0.
    const topX = this.s[o + 9]!;
    const a0 = oy - topX * lox - k * loz - (top0 + k * hz);
    if (!halfSpace(a0, dy - topX * ldx - k * ldz, FACE_TOP)) return Infinity;
    const ux = this.s[o + 11]!;
    const uz = this.s[o + 12]!;
    if (ux !== 0 || uz !== 0) {
      // y ≥ under + ux lx + uz lz, then y ≤ the highest point.
      const under = this.s[o + 10]! + ux * lox + uz * loz - oy;
      if (!halfSpace(under, ux * ldx + uz * ldz - dy, FACE_UNDER)) return Infinity;
    }
    if (!halfSpace(oy - this.s[o + 13]!, dy, FACE_CAP)) return Infinity;
    return SCRATCH[RAYT0]!;
  }

  private faceNormal(
    i: number,
    face: number,
    dx: number,
    dy: number,
    dz: number,
    distance: number,
    hit: SurfaceHit,
  ): void {
    const o = i * STRIDE;
    const c = this.s[o + 4]!;
    const sn = this.s[o + 5]!;
    const ldx = c * dx - sn * dz;
    const ldz = sn * dx + c * dz;
    let nx = 0;
    let ny = 0;
    let nz = 0;
    if (face === FACE_X) nx = ldx > 0 ? -1 : 1;
    else if (face === FACE_Z) nz = ldz > 0 ? -1 : 1;
    else if (face === FACE_BOTTOM) ny = -1;
    else if (face === FACE_CAP) ny = 1;
    else if (face === FACE_TOP) {
      const k = (this.s[o + 8]! - this.s[o + 7]!) / (2 * this.s[o + 3]!);
      const topX = this.s[o + 9]!;
      const len = hypot3(1, topX, k);
      nx = -topX / len;
      ny = 1 / len;
      nz = -k / len;
    } else if (face === FACE_UNDER) {
      const ux = this.s[o + 11]!;
      const uz = this.s[o + 12]!;
      const len = hypot3(1, ux, uz);
      nx = ux / len;
      ny = -1 / len;
      nz = uz / len;
    } else {
      // The ray started inside.
      setHit(hit, distance, -dx, -dy, -dz);
      return;
    }
    setHit(hit, distance, nx * c + nz * sn, ny, -nx * sn + nz * c);
  }
}

/**
 * A door's solid in one pose (0 closed, 1 open into +z, 2 open into −z), as setSolid's
 * arguments after the index.
 */
function doorPose(
  d: DoorDef,
  pose: number,
): [number, number, number, number, number, number, number, number] {
  const side = d.hinge === 'left' ? -1 : 1;
  const hw = d.width / 2;
  const top = d.y + d.height;
  if (pose === 0) return [d.x, d.z, hw, d.thickness / 2, d.yaw, d.y, top, top];
  // Turned 90° about the hinge, so the free edge swings towards +z (pose 1) or −z (pose 2).
  const c = dcos(d.yaw);
  const s = dsin(d.yaw);
  const hx = d.x + side * hw * c;
  const hz = d.z - side * hw * s;
  const yaw = d.yaw + ((pose === 1 ? side : -side) * Math.PI) / 2;
  const lx = -side * hw;
  return [hx + lx * dcos(yaw), hz - lx * dsin(yaw), hw, d.thickness / 2, yaw, d.y, top, top];
}

/** A solid's bounding rectangle in x, z: min x, min z, max x, max z. */
function footprint(s: Float64Array, o: number): [number, number, number, number] {
  const c = Math.abs(s[o + 4]!);
  const sn = Math.abs(s[o + 5]!);
  const hx = s[o + 2]!;
  const hz = s[o + 3]!;
  const ex = c * hx + sn * hz;
  const ez = sn * hx + c * hz;
  return [s[o]! - ex, s[o + 1]! - ez, s[o]! + ex, s[o + 1]! + ez];
}

/** The closest point of the solid at s[o] to (x, z), into the scratch below. */
function distanceTo(s: Float64Array, o: number, x: number, z: number): void {
  const px = x - s[o]!;
  const pz = z - s[o + 1]!;
  const c = s[o + 4]!;
  const sn = s[o + 5]!;
  const hx = s[o + 2]!;
  const hz = s[o + 3]!;
  const lx = c * px - sn * pz;
  const lz = sn * px + c * pz;
  const cx = lx < -hx ? -hx : lx > hx ? hx : lx;
  const cz = lz < -hz ? -hz : lz > hz ? hz : lz;
  SCRATCH[LOCALX] = lx;
  SCRATCH[LOCALZ] = lz;
  SCRATCH[CLOSESTX] = cx;
  SCRATCH[CLOSESTZ] = cz;
  SCRATCH[CLOSESTDIST] = hypot(lx - cx, lz - cz);
}

// Scratch outputs, kept outside the class so the hot paths allocate nothing.
// In a typed array, not module `let`s: V8 boxes a fresh heap number for every fractional
// value written to a module variable, and these are written on every query.
const SCRATCH = new Float64Array(7);
const LOCALX = 0;
const LOCALZ = 1;
const CLOSESTX = 2;
const CLOSESTZ = 3;
const CLOSESTDIST = 4;
const RAYT0 = 5;
const RAYT1 = 6;
let rayFace = -1;

const FACE_X = 0;
const FACE_Z = 1;
const FACE_BOTTOM = 2;
const FACE_TOP = 3;
const FACE_UNDER = 4;
const FACE_CAP = 5;

function slab(lo: number, ld: number, h: number, face: number): boolean {
  if (Math.abs(ld) < 1e-12) return lo >= -h && lo <= h;
  const ta = (-h - lo) / ld;
  const tb = (h - lo) / ld;
  const near = Math.min(ta, tb);
  if (near > SCRATCH[RAYT0]!) {
    SCRATCH[RAYT0] = near;
    rayFace = face;
  }
  SCRATCH[RAYT1] = Math.min(SCRATCH[RAYT1]!, Math.max(ta, tb));
  return SCRATCH[RAYT0]! <= SCRATCH[RAYT1]!;
}

/** Clips the ray to a0 + a1 t ≤ 0. */
function halfSpace(a0: number, a1: number, face: number): boolean {
  if (Math.abs(a1) < 1e-12) return a0 <= 0;
  const t = -a0 / a1;
  if (a1 > 0) SCRATCH[RAYT1] = Math.min(SCRATCH[RAYT1]!, t);
  else if (t > SCRATCH[RAYT0]!) {
    SCRATCH[RAYT0] = t;
    rayFace = face;
  }
  return SCRATCH[RAYT0]! <= SCRATCH[RAYT1]!;
}
