import { MOVEMENT, wades } from '../sim/movement';
import {
  DEEP_WATER,
  type CollisionWorld,
  type Ladder,
  type SpotDef,
} from '../world/collision-world';
import { unpackHeights, type NavBake } from './bake';
import { NavRegions } from './regions';
import { dcos, dsin } from '../math';

/** Navigation tuning, in meters. */
export const NAV = {
  /** Columns are this far apart. */
  cellSize: 0.5,
  /**
   * Room kept from walls when deciding a spot is walkable. Less than the body's radius,
   * so 1 m doorways stay open whatever the grid's alignment; bodies slide along walls.
   */
  radius: 0.2,
  /**
   * ...but the whole body has to fit no more than this far from it, or a gap narrower than a
   * body passes for a way through. Enough for a 1 m doorway however the grid falls on it.
   */
  shift: 0.22,
  /** Neighbors this much higher or lower are linked: steps, stairs and slopes. */
  climb: MOVEMENT.stepUp,
  /** Headroom needed: AI doesn't crouch to get somewhere. */
  height: MOVEMENT.standHeight,
  /** Terrain steeper than this (rise over run) isn't walkable either way. */
  maxSlope: MOVEMENT.maxSlope,
  /**
   * A component of this many nodes or fewer (2 m²) is a pocket the grid left between
   * obstacles, not a place: nearest() looks past it to a real area alongside.
   */
  pocket: 8,
  /** A node's clearance is counted in cells up to this many (AI-23): further is as open. */
  clearCap: 40,
  /**
   * Cover (AI-32): something solid this close to a node, at a crouched body's eye, hides it
   * from that way. Looked for only from nodes within coverNear cells of something.
   */
  coverReach: 1.6,
  coverEye: MOVEMENT.crouchHeight - MOVEMENT.eyeBelowTop,
  /** The standing eye that cover is seen over from (NavGrid.over). */
  overEye: MOVEMENT.standHeight - MOVEMENT.eyeBelowTop,
  coverNear: 3,
} as const;

/** Neighbor directions: the four sides (+x, +z, −x, −z), then the four diagonals. */
export const DIR_Q = [1, 0, -1, 0, 1, -1, -1, 1] as const;
export const DIR_R = [0, 1, 0, -1, 1, 1, -1, -1] as const;
/** The two sides each diagonal passes between: a diagonal never cuts a corner. */
const DIAGONAL_SIDES = [
  [0, 1],
  [2, 1],
  [2, 3],
  [0, 3],
] as const;
/** The way back along each direction. */
const OPPOSITE = [2, 3, 0, 1, 6, 7, 4, 5] as const;

/** The ways round a spot a body is tried, a step of NAV.shift off it. */
const SHIFTS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [Math.SQRT1_2, Math.SQRT1_2],
  [-Math.SQRT1_2, Math.SQRT1_2],
  [Math.SQRT1_2, -Math.SQRT1_2],
  [-Math.SQRT1_2, -Math.SQRT1_2],
] as const;

/** Whether a floor at (x, y, z) has NAV.radius clear round it, and a body fits on it or close by. */
function fits(
  world: CollisionWorld,
  near: Uint32Array,
  nearCount: number,
  x: number,
  z: number,
  y: number,
): boolean {
  const low = y + NAV.climb;
  const high = y + NAV.height;
  if (!world.overlapsAmong(near, nearCount, x, z, MOVEMENT.radius, low, high)) return true;
  if (world.overlapsAmong(near, nearCount, x, z, NAV.radius, low, high)) return false;
  for (const [dx, dz] of SHIFTS)
    if (
      !world.overlapsAmong(
        near,
        nearCount,
        x + dx * NAV.shift,
        z + dz * NAV.shift,
        MOVEMENT.radius,
        low,
        high,
      )
    )
      return true;
  return false;
}

const EPS = 1e-3;
/** A ladder's foot node is looked for this far out from it (a climber stands 0.4 m out). */
const LADDER_FOOT = MOVEMENT.radius + 0.2;
/** Its top node this far behind it (movement.ts puts you 0.45 m behind as you get off). */
const LADDER_TOP = MOVEMENT.radius + 0.25;
/** An end's node is at most this far above or below the ladder's foot or top. */
const LADDER_RISE = 0.5;

/** A ladder as the nav grid knows it. */
export interface NavLadder {
  /** The node at its foot, in front of it, and the one over its top, behind it; −1 if none. */
  foot: number;
  top: number;
  /** Its outward normal, towards a climber. */
  nx: number;
  nz: number;
  bottom: number;
  topY: number;
}
/** Most surfaces stacked in one column, terrain included. */
const MAX_STACK = 32;
const NONE = 0xffffffff;

/**
 * Where AI can walk: a grid of columns over the map, each holding a node for every
 * surface in it where a standing body fits (the ground, floors, roofs, stairs), so it has
 * several layers where floors stack. Nodes link to neighbors within a step's height, so
 * stairs and slopes connect floors. A ladder marked for AI links the node at its foot to
 * the node over its top, both ways (2026-12-08, the substation's tunnel hatches); a path
 * across one keeps both ends as waypoints, and the AI climbs between them. Other ladders
 * are player-only, as lookouts are on purpose.
 *
 * Built once from the collision world, like it, and never part of the sim state. It's
 * built with every door open, both ways in turn: an open door's slab is kept clear of on
 * either side (doors swing away from whoever opens them), and a closed doorway is walked
 * through (enemies open the door on the way). A locked door cuts the links
 * through its doorway; setDoorLocked follows the sim's door state (see syncDoors).
 */
/** NavGrid.spots flags (AI-32b). */
export const SPOT_FORBID = 1;
export const SPOT_COVER = 2;
export const SPOT_HOLD = 4;

export class NavGrid {
  readonly minX: number;
  readonly minZ: number;
  readonly cellSize = NAV.cellSize;
  readonly cols: number;
  readonly rows: number;
  /** Nodes of column c are columnStart[c] .. columnStart[c + 1], lowest first. */
  readonly columnStart: Uint32Array;
  readonly nodeColumn: Uint32Array;
  /** Height of each node's surface. */
  readonly heights: Float32Array;
  /** Bit d set: linked to the neighbor in direction d. */
  readonly links: Uint8Array;
  /** 1 where a body standing on the node wades (2026-11-16): slower, so it costs more. */
  readonly wading: Uint8Array;
  /**
   * How clear the ground round each node is (AI-23): cells to the nearest node with a side
   * it can't be left by (a wall, an obstacle, a drop, the map's edge), from 1, at most
   * NAV.clearCap; 0 under a roof. Calm AI reads its pace from it: open ground is crossed
   * at a run, close to something solid is where it stops to look. Static, like the links:
   * from the bake, or built live without one. Doors count as open.
   */
  readonly clearance: Uint8Array;
  /**
   * The ways each node is hidden from (AI-32): bit d set when something solid stands within
   * NAV.coverReach of it in direction d (DIR_Q, DIR_R) at a crouched eye's height; glass
   * doesn't count. Where an enemy looks for cover, a flank or a place to fire from before
   * it tries spots at random; it still checks the spot against where its threat really is.
   * Static, from the bake or built live, like clearance.
   */
  readonly cover: Uint8Array;
  /**
   * The ways each node's cover is low enough to see over (AI-32b): bit d set when cover's
   * bit d is and nothing stands that way at a standing eye's height. Where an enemy looks
   * for a spot to hold and watch from, with the open edges of its cover (a wall's corner,
   * which the cover bits alone show: one way shut, the next way round open).
   */
  readonly over: Uint8Array;
  /**
   * What a map says by hand about each node (AI-32b, markSpots): SPOT_FORBID where no
   * enemy takes cover or holds, SPOT_COVER and SPOT_HOLD where one should look first. Not
   * baked: it comes from the map's aiSpot markers when the grid is made.
   */
  readonly spots: Uint8Array;
  /** Nodes that can reach each other share a component. Numbered from 0. */
  readonly component: Uint32Array;
  componentSizes: readonly number[];
  /** The links through each door's doorway, as node × 8 + direction. */
  private readonly doorLinks: Int32Array[];
  private readonly doorLocked: Uint8Array;
  private componentsStale = false;
  /** Each ladder's foot and top nodes (−1 where it has none), and the way it faces. */
  readonly ladders: readonly NavLadder[];
  /** The nodes a node reaches by a ladder: the other end of each ladder it's an end of. */
  private readonly ladderLinks = new Map<number, number[]>();
  /** findLinks' scratch: the linked node on each side. */
  private readonly side = new Int32Array(4);
  /** The coarse graph over the grid that long searches plan on first (DS-4). */
  readonly regions: NavRegions;
  /** The terrain it stands on: a bake packs its heights against it (nav/bake.ts). */
  readonly terrain: CollisionWorld['terrain'];

  /**
   * baked: the grid's columns, links and wading made at build time for this world (PT-17,
   * nav/bake.ts), used instead of building them when its size fits; the caller checks its
   * fingerprint.
   */
  constructor(world: CollisionWorld, baked?: NavBake | null) {
    const t = world.terrain;
    this.minX = t.minX;
    this.minZ = t.minZ;
    this.cols = Math.max(1, Math.floor((t.maxX - t.minX) / this.cellSize));
    this.rows = Math.max(1, Math.floor((t.maxZ - t.minZ) / this.cellSize));
    this.terrain = t;
    // a bake's heights are packed against the terrain: unpacked here, or it's not this world's
    const heights =
      baked && baked.cols === this.cols && baked.rows === this.rows
        ? unpackHeights(
            {
              cols: this.cols,
              rows: this.rows,
              columnStart: baked.columnStart,
              x: (q) => this.x(q),
              z: (r) => this.z(r),
            },
            baked.heights,
            t,
          )
        : null;
    const fromBake = !!heights;
    if (baked && heights) {
      this.columnStart = baked.columnStart;
      this.heights = heights;
      this.links = baked.links;
      this.wading = baked.wading;
      this.nodeColumn = new Uint32Array(this.heights.length);
      for (let c = 0; c < this.cols * this.rows; c++)
        this.nodeColumn.fill(c, this.columnStart[c]!, this.columnStart[c + 1]!);
    } else {
      const built = this.build(world);
      this.columnStart = built.columnStart;
      this.heights = built.heights;
      this.nodeColumn = built.nodeColumn;
      this.links = built.links;
      this.wading = built.wading;
    }
    if (
      baked &&
      fromBake &&
      baked.clearance?.length === this.heights.length &&
      baked.cover?.length === this.heights.length &&
      baked.over?.length === this.heights.length
    ) {
      this.clearance = baked.clearance;
      this.cover = baked.cover;
      this.over = baked.over;
    } else {
      const ground = this.buildGround(world);
      this.clearance = ground.clearance;
      this.cover = ground.cover;
      this.over = ground.over;
    }
    this.spots = new Uint8Array(this.heights.length);
    this.doorLinks = world.doors.map((_, i) => this.linksThrough(world, i));
    this.doorLocked = new Uint8Array(world.doors.length);
    this.ladders = world.ladders.map((l) => this.linkLadder(l));
    const ladderPairs: number[] = [];
    for (const [a, ends] of this.ladderLinks) for (const b of ends) ladderPairs.push(a, b);
    // The bake's coarse graph only with its grid (a ladder's links come from the world).
    const regions = fromBake && baked?.regions;
    const fits = !!regions && regions.doorEdges.length === world.doors.length;
    this.regions = new NavRegions(this, this.doorLinks, ladderPairs, fits ? regions : null);

    this.component = new Uint32Array(this.heights.length);
    this.componentSizes = this.labelComponents();
    this.markSpots(world.spots);
  }

  /** The columns' surfaces, their links and wading, from the collision world: the slow part. */
  private build(world: CollisionWorld): {
    columnStart: Uint32Array;
    heights: Float32Array;
    nodeColumn: Uint32Array;
    links: Uint8Array;
    wading: Uint8Array;
  } {
    const doorWas = world.doors.map((_, i) => [world.isDoorOpen(i), world.isDoorFlipped(i)]);
    const goneWas = world.doors.map((_, i) => world.isDoorGone(i));
    for (let i = 0; i < world.doors.length; i++) world.setDoorOpen(i, true);
    // A door that vanishes never swings open: it goes, leaving its doorway (or the stairs
    // a couch blocked) clear, so it's built as gone.
    world.doors.forEach((d, i) => {
      if (d.vanishes) world.setDoorGone(i, true);
    });
    const t = world.terrain;
    const cs = this.cellSize;
    const columns = this.cols * this.rows;
    const columnStart = new Uint32Array(columns + 1);

    const heights: number[] = [];
    const bottoms = new Float64Array(MAX_STACK);
    const tops = new Float64Array(MAX_STACK);
    const found = new Float64Array(MAX_STACK + 1);
    const grad = { x: 0, z: 0 };
    // Bodies can't stand closer to the map's edge than their radius.
    const edge = MOVEMENT.radius;
    // The solids near a column, gathered once for its surfaces, and its nodes' crossings to
    // its neighbors (half a cell out): far fewer than a query per test finds (PT-17).
    const near = new Uint32Array(world.solidCount);
    const reach = cs / 2 + NAV.shift + MOVEMENT.radius;
    let nearCount = 0;
    for (let r = 0; r < this.rows; r++) {
      for (let q = 0; q < this.cols; q++) {
        columnStart[r * this.cols + q] = heights.length;
        const x = this.x(q);
        const z = this.z(r);
        if (x < t.minX + edge || x > t.maxX - edge || z < t.minZ + edge || z > t.maxZ - edge)
          continue;
        nearCount = world.solidsNear(x - reach, z - reach, x + reach, z + reach, near);
        const solids = world.solidsAtAmong(near, nearCount, x, z, bottoms, tops);
        let n = 0;
        // Over a hole there's no ground, and solids under it aren't underground.
        const hole = t.holeAt(x, z);
        const ground = hole ? -Infinity : t.heightAt(x, z);
        t.gradientAt(x, z, grad);
        const steep = grad.x * grad.x + grad.z * grad.z > NAV.maxSlope * NAV.maxSlope;
        // Deep water stops bodies (MT-1): no ground under it, but a bridge over it is fine.
        const deep = world.waterDepth(x, z) > DEEP_WATER;
        if (!hole && !steep && !deep && !inside(ground, solids, bottoms, tops)) found[n++] = ground;
        for (let k = 0; k < solids; k++) {
          const h = tops[k]!;
          if (h > ground - EPS && !inside(h, solids, bottoms, tops)) found[n++] = h;
        }
        sortAscending(found, n);
        for (let k = 0; k < n; k++) {
          const h = found[k]!;
          // A surface just under another one is stood on through it: keep the upper.
          if (k + 1 < n && found[k + 1]! - h <= NAV.climb) continue;
          if (fits(world, near, nearCount, x, z, h)) heights.push(h);
        }
      }
    }
    columnStart[columns] = heights.length;
    // Again with the doors open the other way: only spots clear of both are kept. Only the
    // columns a door's swing comes near can change.
    if (world.doors.length) {
      for (let i = 0; i < world.doors.length; i++) world.setDoorOpen(i, true, true);
      const nearDoor = this.columnsNearDoors(world, reach);
      let kept = 0;
      for (let c = 0; c < columns; c++) {
        const start = columnStart[c]!;
        const end = columnStart[c + 1]!;
        columnStart[c] = kept;
        if (!nearDoor[c]) {
          for (let k = start; k < end; k++) heights[kept++] = heights[k]!;
          continue;
        }
        const x = this.x(c % this.cols);
        const z = this.z(Math.floor(c / this.cols));
        nearCount = world.solidsNear(x - reach, z - reach, x + reach, z + reach, near);
        for (let k = start; k < end; k++) {
          const h = heights[k]!;
          if (fits(world, near, nearCount, x, z, h)) heights[kept++] = h;
        }
      }
      columnStart[columns] = kept;
      heights.length = kept;
    }
    const count = heights.length;
    const heightsOut = Float32Array.from(heights);
    const nodeColumn = new Uint32Array(count);
    for (let c = 0; c < columns; c++)
      for (let k = columnStart[c]!; k < columnStart[c + 1]!; k++) nodeColumn[k] = c;
    // findLinks reads the grid's own fields: in place while the links are found.
    const self = this as unknown as {
      columnStart: Uint32Array;
      heights: Float32Array;
      nodeColumn: Uint32Array;
    };
    self.columnStart = columnStart;
    self.heights = heightsOut;
    self.nodeColumn = nodeColumn;

    const links = new Uint8Array(count);
    const selfLinks = this as unknown as { links: Uint8Array };
    selfLinks.links = links;
    let nearColumn = -1;
    const crossed = new Int8Array(count * 8).fill(-1);
    for (let k = 0; k < count; k++) {
      const c = nodeColumn[k]!;
      if (c !== nearColumn) {
        nearColumn = c;
        const x = this.x(c % this.cols);
        const z = this.z(Math.floor(c / this.cols));
        nearCount = world.solidsNear(x - reach, z - reach, x + reach, z + reach, near);
      }
      links[k] = this.findLinks(k, world, near, nearCount, crossed);
    }
    const wading = new Uint8Array(count);
    for (let k = 0; k < count; k++)
      wading[k] = wades(world, this.nodeX(k), heightsOut[k]!, this.nodeZ(k)) ? 1 : 0;
    doorWas.forEach(([open, flipped], i) => world.setDoorOpen(i, open!, flipped));
    goneWas.forEach((gone, i) => world.setDoorGone(i, gone));
    return { columnStart, heights: heightsOut, nodeColumn, links, wading };
  }

  /**
   * Cuts or restores the links through a door's doorway. The components are out of date
   * until updateComponents.
   */
  setDoorLocked(door: number, locked: boolean): void {
    if ((this.doorLocked[door] === 1) === locked) return;
    this.doorLocked[door] = locked ? 1 : 0;
    for (const l of this.doorLinks[door]!) {
      const bit = 1 << (l & 7);
      if (locked) this.links[l >> 3]! &= ~bit;
      else this.links[l >> 3]! |= bit;
    }
    this.regions.setDoorLocked(door, locked);
    this.componentsStale = true;
  }

  /**
   * Numbers the components again after doors were locked or unlocked: about 11 ms for the
   * test map on the Mac. Does nothing if nothing changed.
   */
  updateComponents(): void {
    if (!this.componentsStale) return;
    this.componentsStale = false;
    this.componentSizes = this.labelComponents();
  }

  /** Whether any door is locked (a bake is made from a grid with none). */
  get anyDoorLocked(): boolean {
    return this.doorLocked.includes(1);
  }

  get nodeCount(): number {
    return this.heights.length;
  }

  /** 1 for each column within reach of a door's bounds, any pose. */
  private columnsNearDoors(world: CollisionWorld, reach: number): Uint8Array {
    const mark = new Uint8Array(this.cols * this.rows);
    const b = new Float64Array(4);
    const cs = this.cellSize;
    for (let i = 0; i < world.doors.length; i++) {
      world.boundsOf(world.firstDoor + i, b);
      // A column's middle is within reach (and a margin) of the bounds.
      const q0 = Math.max(0, Math.floor((b[0]! - reach - this.minX) / cs) - 1);
      const q1 = Math.min(this.cols - 1, Math.ceil((b[2]! + reach - this.minX) / cs) + 1);
      const r0 = Math.max(0, Math.floor((b[1]! - reach - this.minZ) / cs) - 1);
      const r1 = Math.min(this.rows - 1, Math.ceil((b[3]! + reach - this.minZ) / cs) + 1);
      for (let r = r0; r <= r1; r++) mark.fill(1, r * this.cols + q0, r * this.cols + q1 + 1);
    }
    return mark;
  }

  /** Middle of column q in x, and of row r in z. */
  x(q: number): number {
    return this.minX + (q + 0.5) * this.cellSize;
  }

  z(r: number): number {
    return this.minZ + (r + 0.5) * this.cellSize;
  }

  nodeX(node: number): number {
    return this.x(this.nodeColumn[node]! % this.cols);
  }

  nodeZ(node: number): number {
    return this.z(Math.floor(this.nodeColumn[node]! / this.cols));
  }

  nodeY(node: number): number {
    return this.heights[node]!;
  }

  /** The node linked to in direction d, or -1. */
  neighbor(node: number, d: number): number {
    if (!(this.links[node]! & (1 << d))) return -1;
    const c = this.nodeColumn[node]!;
    return this.nodeNear(
      (c % this.cols) + DIR_Q[d]!,
      Math.floor(c / this.cols) + DIR_R[d]!,
      this.heights[node]!,
    );
  }

  /** The nodes reached from this one by a ladder (its other ends), if any. */
  ladderNeighbors(node: number): readonly number[] | undefined {
    return this.ladderLinks.get(node);
  }

  /**
   * Finds a ladder's ends: a node at its foot, in front of it, and one over its top,
   * behind it, where movement.ts puts a climber who gets off there. Links them both ways
   * when both are there.
   */
  private linkLadder(l: Ladder): NavLadder {
    const foot = this.closestTo(l.x + l.nx * LADDER_FOOT, l.bottom, l.z + l.nz * LADDER_FOOT);
    const top = this.closestTo(l.x - l.nx * LADDER_TOP, l.top, l.z - l.nz * LADDER_TOP);
    if (l.ai && foot >= 0 && top >= 0) {
      for (const [a, b] of [
        [foot, top],
        [top, foot],
      ] as const) {
        const list = this.ladderLinks.get(a);
        if (list) list.push(b);
        else this.ladderLinks.set(a, [b]);
      }
    }
    return { foot, top, nx: l.nx, nz: l.nz, bottom: l.bottom, topY: l.top };
  }

  /** The node within a column of (x, z), and LADDER_RISE of y, closest to it; or -1. */
  private closestTo(x: number, y: number, z: number): number {
    const q0 = Math.floor((x - this.minX) / this.cellSize);
    const r0 = Math.floor((z - this.minZ) / this.cellSize);
    let best = -1;
    let bestScore = Infinity;
    for (let r = r0 - 1; r <= r0 + 1; r++) {
      if (r < 0 || r >= this.rows) continue;
      for (let q = q0 - 1; q <= q0 + 1; q++) {
        if (q < 0 || q >= this.cols) continue;
        const c = r * this.cols + q;
        for (let k = this.columnStart[c]!; k < this.columnStart[c + 1]!; k++) {
          const dy = this.heights[k]! - y;
          if (Math.abs(dy) > LADDER_RISE) continue;
          const dx = this.x(q) - x;
          const dz = this.z(r) - z;
          const score = dx * dx + dz * dz + dy * dy;
          if (score < bestScore) {
            bestScore = score;
            best = k;
          }
        }
      }
    }
    return best;
  }

  /**
   * The node a body with its feet at (x, y, z) stands on: in its column or a nearby one,
   * at most maxRise above its feet and not far below. -1 if there's none. A looser
   * maxRise finds a hand-placed spot whose height is only roughly right. A node in a pocket
   * (a component of NAV.pocket nodes or fewer) is passed over for one in a real area nearby
   * if there is one (2026-11-08: a PMC stood on a 3-node pocket by a spawn on Northpoint,
   * so every path from it failed and it never moved again). pockets true finds the node
   * as it is, pocket or not.
   */
  nearest(x: number, y: number, z: number, maxRise: number = NAV.climb, pockets = false): number {
    const q0 = Math.floor((x - this.minX) / this.cellSize);
    const r0 = Math.floor((z - this.minZ) / this.cellSize);
    let best = -1;
    let bestScore = Infinity;
    let real = -1;
    let realScore = Infinity;
    const sizes = this.componentSizes;
    for (let r = r0 - 2; r <= r0 + 2; r++) {
      if (r < 0 || r >= this.rows) continue;
      for (let q = q0 - 2; q <= q0 + 2; q++) {
        if (q < 0 || q >= this.cols) continue;
        const c = r * this.cols + q;
        const dx = this.x(q) - x;
        const dz = this.z(r) - z;
        for (let k = this.columnStart[c]!; k < this.columnStart[c + 1]!; k++) {
          const dy = this.heights[k]! - y;
          if (dy > maxRise || dy < -2) continue;
          const score = dx * dx + dz * dz + dy * dy;
          if (score < bestScore) {
            bestScore = score;
            best = k;
          }
          if (score < realScore && (sizes[this.component[k]!] ?? Infinity) > NAV.pocket) {
            realScore = score;
            real = k;
          }
        }
      }
    }
    return real >= 0 && !pockets ? real : best;
  }

  /** The node in column (q, r) within a step of height h, or -1. */
  private nodeNear(q: number, r: number, h: number): number {
    if (q < 0 || r < 0 || q >= this.cols || r >= this.rows) return -1;
    const c = r * this.cols + q;
    let best = -1;
    let bestDy: number = NAV.climb;
    for (let k = this.columnStart[c]!; k < this.columnStart[c + 1]!; k++) {
      const dy = Math.abs(this.heights[k]! - h);
      if (dy <= bestDy) {
        bestDy = dy;
        best = k;
      }
    }
    return best;
  }

  /**
   * Is the halfway point between two neighbors as clear as a node has to be? Two nodes can
   * sit either side of something thinner than a cell's spare room, such as a fence: 0.5 m
   * apart, with a 4 cm bar blocking only 0.44 m of that (2026-11-05).
   */
  private canCross(
    world: CollisionWorld,
    a: number,
    b: number,
    near: Uint32Array,
    nearCount: number,
  ): boolean {
    const low = Math.min(this.heights[a]!, this.heights[b]!);
    const x = (this.nodeX(a) + this.nodeX(b)) / 2;
    const z = (this.nodeZ(a) + this.nodeZ(b)) / 2;
    return fits(world, near, nearCount, x, z, low);
  }

  /** canCross from node to n in direction d, or its answer the other way if known. */
  private cross(
    world: CollisionWorld,
    node: number,
    d: number,
    n: number,
    near: Uint32Array,
    nearCount: number,
    crossed: Int8Array,
  ): boolean {
    if (n < node) {
      const was = crossed[n * 8 + OPPOSITE[d]!]!;
      if (was >= 0 && was >> 1 === node - this.columnStart[this.nodeColumn[node]!]!)
        return (was & 1) === 1;
    }
    const clear = this.canCross(world, node, n, near, nearCount);
    crossed[node * 8 + d] = ((n - this.columnStart[this.nodeColumn[n]!]!) << 1) | (clear ? 1 : 0);
    return clear;
  }

  /**
   * near holds the solids within build()'s reach of the node's column. crossed
   * keeps each crossing's answer for its way back (canCross is the same both ways), as
   * node × 8 + direction: the far node's place in its column × 2, plus 1 if clear; −1 untested.
   */
  private findLinks(
    node: number,
    world: CollisionWorld,
    near: Uint32Array,
    nearCount: number,
    crossed: Int8Array,
  ): number {
    const c = this.nodeColumn[node]!;
    const q = c % this.cols;
    const r = Math.floor(c / this.cols);
    const h = this.heights[node]!;
    let bits = 0;
    const side = this.side;
    for (let d = 0; d < 4; d++) {
      const n = this.nodeNear(q + DIR_Q[d]!, r + DIR_R[d]!, h);
      side[d] = n >= 0 && this.cross(world, node, d, n, near, nearCount, crossed) ? n : -1;
      if (side[d]! >= 0) bits |= 1 << d;
    }
    for (let d = 4; d < 8; d++) {
      const sa = side[DIAGONAL_SIDES[d - 4]![0]]!;
      const sb = side[DIAGONAL_SIDES[d - 4]![1]]!;
      if (sa < 0 || sb < 0) continue;
      const m = this.nodeNear(q + DIR_Q[d]!, r + DIR_R[d]!, h);
      // The corner between them too (MK-6, 2026-11-12): two walls meeting there can leave
      // both sides open from outside, and the diagonal would cut through the corner one way.
      if (m < 0 || !this.cross(world, node, d, m, near, nearCount, crossed)) continue;
      const hm = this.heights[m]!;
      if (
        Math.abs(this.heights[sa]! - hm) <= NAV.climb &&
        Math.abs(this.heights[sb]! - hm) <= NAV.climb
      )
        bits |= 1 << d;
    }
    return bits;
  }

  /** The links that cross a door's closed footprint, from nodes near its sill. */
  private linksThrough(world: CollisionWorld, door: number): Int32Array {
    const d = world.doors[door]!;
    const found: number[] = [];
    const reach = d.width / 2 + this.cellSize * 2;
    const q0 = Math.max(0, Math.floor((d.x - reach - this.minX) / this.cellSize));
    const q1 = Math.min(this.cols - 1, Math.floor((d.x + reach - this.minX) / this.cellSize));
    const r0 = Math.max(0, Math.floor((d.z - reach - this.minZ) / this.cellSize));
    const r1 = Math.min(this.rows - 1, Math.floor((d.z + reach - this.minZ) / this.cellSize));
    const c = dcos(d.yaw);
    const s = dsin(d.yaw);
    // Into the door's frame (the inverse of the rotation in collision-world.ts).
    const localX = (x: number, z: number): number => c * (x - d.x) - s * (z - d.z);
    const localZ = (x: number, z: number): number => s * (x - d.x) + c * (z - d.z);
    for (let r = r0; r <= r1; r++) {
      for (let q = q0; q <= q1; q++) {
        const col = r * this.cols + q;
        for (let n = this.columnStart[col]!; n < this.columnStart[col + 1]!; n++) {
          if (Math.abs(this.heights[n]! - d.y) > NAV.climb) continue;
          const ax = localX(this.x(q), this.z(r));
          const az = localZ(this.x(q), this.z(r));
          for (let dir = 0; dir < 8; dir++) {
            if (!(this.links[n]! & (1 << dir))) continue;
            const bx = this.x(q + DIR_Q[dir]!);
            const bz = this.z(r + DIR_R[dir]!);
            const lbx = localX(bx, bz);
            const lbz = localZ(bx, bz);
            // Crosses the door's plane within its width.
            if (az > 0 === lbz > 0) continue;
            const t = az / (az - lbz);
            if (Math.abs(ax + (lbx - ax) * t) <= d.width / 2) found.push(n * 8 + dir);
          }
        }
      }
    }
    return Int32Array.from(found);
  }

  /**
   * Marks the nodes within each spot's radius, on its level, with its flag (see `spots`).
   * A spot's own node is always marked, so a radius of 0 is one node.
   */
  markSpots(list: readonly SpotDef[]): void {
    this.spots.fill(0);
    const cs = this.cellSize;
    for (const s of list) {
      // A lookout's perch is read from the list itself (AI-34), not from the nodes.
      if (s.kind === 'overwatch') continue;
      const flag = s.kind === 'forbid' ? SPOT_FORBID : s.kind === 'cover' ? SPOT_COVER : SPOT_HOLD;
      const own = this.nearest(s.x, s.y, s.z);
      if (own >= 0) this.spots[own]! |= flag;
      if (s.radius <= 0) continue;
      const q0 = Math.floor((s.x - s.radius - this.minX) / cs);
      const q1 = Math.floor((s.x + s.radius - this.minX) / cs);
      const r0 = Math.floor((s.z - s.radius - this.minZ) / cs);
      const r1 = Math.floor((s.z + s.radius - this.minZ) / cs);
      for (let r = r0; r <= r1; r++)
        for (let q = q0; q <= q1; q++) {
          const n = this.nodeIn(q, r, s.y);
          if (n < 0) continue;
          const dx = this.nodeX(n) - s.x;
          const dz = this.nodeZ(n) - s.z;
          if (dx * dx + dz * dz <= s.radius * s.radius) this.spots[n]! |= flag;
        }
    }
  }

  /**
   * Each node's clearance and cover (see `clearance`, `cover`): a flood out from the blocked
   * nodes, rays from the nodes near them for what hides them, then the roofs.
   */
  private buildGround(world: CollisionWorld): {
    clearance: Uint8Array;
    cover: Uint8Array;
    over: Uint8Array;
  } {
    const n = this.heights.length;
    const out = new Uint8Array(n);
    const queue = new Uint32Array(n);
    let head = 0;
    let tail = 0;
    for (let node = 0; node < n; node++) {
      if (this.links[node] === 0xff) continue;
      out[node] = 1;
      queue[tail++] = node;
    }
    while (head < tail) {
      const a = queue[head++]!;
      const d = out[a]!;
      if (d >= NAV.clearCap) continue;
      for (let k = 0; k < 8; k++) {
        const b = this.neighbor(a, k);
        if (b < 0 || out[b] !== 0) continue;
        out[b] = d + 1;
        queue[tail++] = b;
      }
    }
    const cover = new Uint8Array(n);
    const over = new Uint8Array(n);
    for (let node = 0; node < n; node++) {
      // Never reached: further than the cap from anything.
      if (out[node] === 0) out[node] = NAV.clearCap;
      const y = this.heights[node]!;
      if (out[node]! <= NAV.coverNear) {
        const x = this.nodeX(node);
        const z = this.nodeZ(node);
        let mask = 0;
        let low = 0;
        for (let k = 0; k < 8; k++) {
          // Only where the way is shut within reach: what hides a body also stops it.
          let at = node;
          for (let i = 0; i < NAV.coverNear && at >= 0; i++) at = this.neighbor(at, k);
          if (at >= 0) continue;
          const diagonal = k >= 4 ? Math.SQRT1_2 : 1;
          const dx = DIR_Q[k]! * diagonal;
          const dz = DIR_R[k]! * diagonal;
          const d = world.raycast(
            x,
            y + NAV.coverEye,
            z,
            dx,
            0,
            dz,
            NAV.coverReach,
            undefined,
            true,
          );
          if (d === Infinity) continue;
          mask |= 1 << k;
          // Low enough to see over: nothing that way at a standing eye.
          if (
            world.raycast(x, y + NAV.overEye, z, dx, 0, dz, NAV.coverReach, undefined, true) ===
            Infinity
          )
            low |= 1 << k;
        }
        cover[node] = mask;
        over[node] = low;
      }
      if (
        world.ceilingAt(this.nodeX(node), this.nodeZ(node), NAV.radius, y + NAV.height / 2) !==
        Infinity
      )
        out[node] = 0;
    }
    return { clearance: out, cover, over };
  }

  /** The node of column (q, r) nearest height h within a step up or down, or −1. */
  nodeIn(q: number, r: number, h: number): number {
    return this.nodeNear(q, r, h);
  }

  /** Flood-fills the links, so reachability is a lookup. */
  private labelComponents(): number[] {
    this.component.fill(NONE);
    const sizes: number[] = [];
    const queue = new Uint32Array(this.nodeCount);
    for (let start = 0; start < this.nodeCount; start++) {
      if (this.component[start] !== NONE) continue;
      const id = sizes.length;
      let head = 0;
      let tail = 0;
      queue[tail++] = start;
      this.component[start] = id;
      while (head < tail) {
        const n = queue[head++]!;
        for (let d = 0; d < 8; d++) {
          const m = this.neighbor(n, d);
          if (m >= 0 && this.component[m] === NONE) {
            this.component[m] = id;
            queue[tail++] = m;
          }
        }
        const up = this.ladderLinks.get(n);
        if (up)
          for (const m of up)
            if (this.component[m] === NONE) {
              this.component[m] = id;
              queue[tail++] = m;
            }
      }
      sizes.push(tail);
    }
    return sizes;
  }
}

/** Something's top is a surface unless it's inside another solid (or underground). */
function inside(h: number, solids: number, bottoms: Float64Array, tops: Float64Array): boolean {
  for (let k = 0; k < solids; k++) if (bottoms[k]! < h - EPS && tops[k]! > h + EPS) return true;
  return false;
}

function sortAscending(a: Float64Array, n: number): void {
  for (let i = 1; i < n; i++) {
    const v = a[i]!;
    let j = i - 1;
    while (j >= 0 && a[j]! > v) {
      a[j + 1] = a[j]!;
      j--;
    }
    a[j + 1] = v;
  }
}
