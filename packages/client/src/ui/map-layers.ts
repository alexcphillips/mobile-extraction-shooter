import {
  HeightGrid,
  boundsShape,
  scaledShape,
  waterLevelAt,
  type CompiledMap,
  type Shape,
} from '@mes/shared';
import { CUT_ABOVE } from '../editor/cut';

/*
 * A map's drawing from above as plain data: each floor's footprints, the water and the
 * roads, for the map tab and the admin pages to draw as SVG (map-tab.tsx → MapGround) and
 * for the build to draw as the deploy screen's picture (overview-picture.mjs). No React or
 * DOM here: the build runs it in Node.
 */

/** Footprints smaller than this (m²) are left out: cans, books, rungs. */
const MIN_AREA = 0.08;
/** Meters of ground shown round what's built. */
const FRAME_MARGIN = 8;
/** You (or a label) stand on a floor from this far under its height. */
const ON_FLOOR = 0.5;
/** What tops out this far under the floor shown is below it, so dimmed. */
const BELOW = 0.5;

export interface Footprint {
  /** SVG polygon points, or a circle. */
  points: string | null;
  cx: number;
  cz: number;
  r: number;
  bottom: number;
  top: number;
  fill: string;
  /** Its extent in x and z, for framing the view. */
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface Frame {
  x: number;
  z: number;
  w: number;
  h: number;
}

export interface MapBase {
  /** The terrain's extent. */
  ground: Frame;
  /** What's built and where the markers are, with a margin, inside the terrain. */
  frame: Frame;
  groundColor: string;
  /** Water as rects, x, z, w, h. */
  water: [number, number, number, number][];
  waterColor: string;
  /** Roads (RD-1) as outlines, x,z pairs for a polygon's points, and their colors. */
  roads: { points: string; fill: string }[];
  /** Every footprint, lowest top first. */
  footprints: Footprint[];
}

/** One floor's footprints: those below it (dimmed), then those on it. */
export interface FloorLayers {
  below: Footprint[];
  on: Footprint[];
}

interface Cached {
  base: MapBase;
  /** By floor index; -1 is the view from above (a map without floors). */
  floors: Map<number, FloorLayers>;
}

const cache = new WeakMap<CompiledMap, Cached>();

function css(color: number): string {
  return `#${color.toString(16).padStart(6, '0')}`;
}

/** A shape's footprint, placed at (px, pz) turned by pyaw (for instanced copies). */
function footprint(shape: Shape, px: number, py: number, pz: number, pyaw: number): Footprint | null {
  const s = boundsShape(shape);
  const c = Math.cos(pyaw);
  const sn = Math.sin(pyaw);
  const cx = px + s.x * c + s.z * sn;
  const cz = pz - s.x * sn + s.z * c;
  // A tilted shape reaches further up and down than its hy.
  const tilt = s.pitch || s.roll;
  const half =
    s.kind === 'cylinder' || !tilt
      ? s.hy
      : s.hy * Math.abs(Math.cos(s.pitch) * Math.cos(s.roll)) +
        s.hz * Math.abs(Math.sin(s.pitch)) +
        s.hx * Math.abs(Math.sin(s.roll));
  const bottom = py + s.y - half;
  const top = py + s.y + half;
  const fill = css(s.color);
  if (s.kind === 'cylinder') {
    const r = Math.max(s.radius, s.radiusTop);
    if (Math.PI * r * r < MIN_AREA) return null;
    return {
      points: null,
      cx,
      cz,
      r,
      bottom,
      top,
      fill,
      minX: cx - r,
      maxX: cx + r,
      minZ: cz - r,
      maxZ: cz + r,
    };
  }
  if (4 * s.hx * s.hz < MIN_AREA) return null;
  const yaw = s.yaw + pyaw;
  const yc = Math.cos(yaw);
  const ys = Math.sin(yaw);
  const pts: string[] = [];
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const [lx, lz] of [
    [-s.hx, -s.hz],
    [s.hx, -s.hz],
    [s.hx, s.hz],
    [-s.hx, s.hz],
  ] as const) {
    const x = cx + lx * yc + lz * ys;
    const z = cz - lx * ys + lz * yc;
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minZ = Math.min(minZ, z);
    maxZ = Math.max(maxZ, z);
    pts.push(`${x.toFixed(2)},${z.toFixed(2)}`);
  }
  return { points: pts.join(' '), cx, cz, r: 0, bottom, top, fill, minX, maxX, minZ, maxZ };
}

/** Whether two extents meet. */
const meets = (f: { minX: number; maxX: number; minZ: number; maxZ: number }, a: Frame): boolean =>
  f.maxX >= a.x && f.minX <= a.x + a.w && f.maxZ >= a.z && f.minZ <= a.z + a.h;

/** How far a shape can reach from the origin it's placed by, in x and z. */
function reach(shape: Shape): number {
  const s = boundsShape(shape);
  return Math.hypot(s.x, s.z) + reachOf(s);
}

/** How far a shape can reach from its own middle, in x and z, however it's turned. */
const reachOf = (s: ReturnType<typeof boundsShape>): number =>
  s.kind === 'cylinder' ? Math.max(s.radius, s.radiusTop) : Math.hypot(s.hx, s.hz);

/** The map's drawing, or with an area only what's in it (a base for that area alone). */
function buildBase(map: CompiledMap, area?: Frame): MapBase {
  const t = map.world.terrain;
  const grid = new HeightGrid(t);
  const footprints: Footprint[] = [];
  // On ground raised above y 0 (a ridge, MT-2), heights count from the ground, so a cabin
  // up a hill shows on the ground floor rather than being cut off above it.
  const add = (f: Footprint | null): void => {
    if (!f || (area && !meets(f, area))) return;
    const lift = Math.max(0, grid.heightAt((f.minX + f.maxX) / 2, (f.minZ + f.maxZ) / 2));
    f.bottom -= lift;
    f.top -= lift;
    footprints.push(f);
  };
  // Ruled out by distance first: a footprint's corners are most of the work.
  const far = (x: number, z: number, r: number): boolean =>
    !!area && !meets({ minX: x - r, maxX: x + r, minZ: z - r, maxZ: z + r }, area);
  for (const s of map.shapes) {
    if (area) {
      const b = boundsShape(s);
      if (far(b.x, b.z, reachOf(b))) continue;
    }
    add(footprint(s, 0, 0, 0, 0));
  }
  for (const group of map.instanced) {
    const r = area ? Math.max(0, ...group.shapes.map(reach)) : 0;
    for (const p of group.placements) {
      if (far(p.x, p.z, r * (p.scale ?? 1))) continue;
      for (const s of group.shapes) add(footprint(scaledShape(s, p.scale ?? 1), p.x, p.y, p.z, p.yaw));
    }
  }
  footprints.sort((a, b) => a.top - b.top);
  // Cells whose middle is under water, merged along each row.
  const water: MapBase['water'] = [];
  if (map.water.length) {
    const corner = (i: number, j: number): number => t.heights[j * (t.cols + 1) + i]!;
    // the cells of the area, or all of them
    const cell = (v: number, most: number): number => Math.max(0, Math.min(most, v));
    const i0 = area ? cell(Math.floor((area.x - t.minX) / t.cellSize), t.cols) : 0;
    const i1 = area ? cell(Math.ceil((area.x + area.w - t.minX) / t.cellSize), t.cols) : t.cols;
    const j0 = area ? cell(Math.floor((area.z - t.minZ) / t.cellSize), t.rows) : 0;
    const j1 = area ? cell(Math.ceil((area.z + area.h - t.minZ) / t.cellSize), t.rows) : t.rows;
    for (let j = j0; j < j1; j++) {
      let start = -1;
      for (let i = i0; i <= i1; i++) {
        const wet =
          i < i1 &&
          (corner(i, j) + corner(i + 1, j) + corner(i, j + 1) + corner(i + 1, j + 1)) / 4 <
            waterLevelAt(
              map.water,
              t.minX + (i + 0.5) * t.cellSize,
              t.minZ + (j + 0.5) * t.cellSize,
            );
        if (wet && start < 0) start = i;
        if (!wet && start >= 0) {
          water.push([
            t.minX + start * t.cellSize,
            t.minZ + j * t.cellSize,
            (i - start) * t.cellSize,
            t.cellSize,
          ]);
          start = -1;
        }
      }
    }
  }
  const ground = { x: t.minX, z: t.minZ, w: t.cols * t.cellSize, h: t.rows * t.cellSize };
  return {
    ground,
    frame: area ?? frameOf(map, footprints, ground),
    groundColor: css(map.terrainColor),
    water,
    waterColor: css(map.water[0]?.color ?? 0x3a6ea5),
    roads: map.roads.map((r) => ({ points: roadOutline(r.strip), fill: css(r.color) })),
    footprints,
  };
}

/**
 * What's worth showing: everything built, every marker and zone, with a margin, kept inside
 * the terrain. All of the terrain if there's nothing.
 */
function frameOf(map: CompiledMap, footprints: readonly Footprint[], ground: Frame): Frame {
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  const take = (x0: number, x1: number, z0: number, z1: number): void => {
    minX = Math.min(minX, x0);
    maxX = Math.max(maxX, x1);
    minZ = Math.min(minZ, z0);
    maxZ = Math.max(maxZ, z1);
  };
  for (const f of footprints) take(f.minX, f.maxX, f.minZ, f.maxZ);
  for (const m of map.markers) take(m.x, m.x, m.z, m.z);
  for (const zone of map.zones) for (const [x, z] of zone.points) take(x, x, z, z);
  if (minX > maxX) return ground;
  const x0 = Math.max(ground.x, minX - FRAME_MARGIN);
  const z0 = Math.max(ground.z, minZ - FRAME_MARGIN);
  const x1 = Math.min(ground.x + ground.w, maxX + FRAME_MARGIN);
  const z1 = Math.min(ground.z + ground.h, maxZ + FRAME_MARGIN);
  return x1 > x0 && z1 > z0 ? { x: x0, z: z0, w: x1 - x0, h: z1 - z0 } : ground;
}

/**
 * A floor's footprints: whatever starts under its cut, each drawn up to the cut at most
 * (so a wall rising through it shows, and the slab of the floor above doesn't). Those
 * topping out well under the floor are apart, to be dimmed. -1 is everything, from above.
 */
function floorLayers(base: MapBase, floors: CompiledMap['floors'], index: number): FloorLayers {
  const floor = index >= 0 ? floors?.[index] : undefined;
  if (!floor) return { below: [], on: base.footprints };
  const cut = floor.y + CUT_ABOVE;
  const shown = base.footprints
    .filter((f) => f.bottom < cut)
    .sort((a, b) => Math.min(a.top, cut) - Math.min(b.top, cut));
  // The lowest floor has nothing under it to dim.
  const low = index > 0 ? floor.y - BELOW : -Infinity;
  return {
    below: shown.filter((f) => f.top <= low),
    on: shown.filter((f) => f.top > low),
  };
}

function layersOf(map: CompiledMap, index: number): { base: MapBase; layers: FloorLayers } {
  let c = cache.get(map);
  if (!c) {
    c = { base: buildBase(map), floors: new Map() };
    cache.set(map, c);
  }
  let layers = c.floors.get(index);
  if (!layers) {
    layers = floorLayers(c.base, map.floors, index);
    c.floors.set(index, layers);
  }
  return { base: c.base, layers };
}

/**
 * A map's drawing for one floor, framed on what's built (shared with the menu's overview,
 * 2026-11-09). minX, minZ, w and h are the frame.
 */
export interface MapLayers {
  minX: number;
  minZ: number;
  w: number;
  h: number;
  base: MapBase;
  layers: FloorLayers;
}

/**
 * A floor's drawing: by default the ground floor (the one at height 0, so not a tunnel under
 * it; 2026-11-11), or from above for a map without floors.
 */
export function mapLayers(map: CompiledMap, floor = groundFloor(map)): MapLayers {
  const { base, layers } = layersOf(map, floor);
  const f = base.frame;
  return { minX: f.x, minZ: f.z, w: f.w, h: f.h, base, layers };
}

/**
 * A floor's drawing of one area only, which takes a small part of the time a whole map's
 * does (the raid's map tab, near you). Not kept: the caller holds on to it.
 */
export function mapLayersIn(map: CompiledMap, floor: number, area: Frame): MapLayers {
  const base = buildBase(map, area);
  return {
    minX: area.x,
    minZ: area.z,
    w: area.w,
    h: area.h,
    base,
    layers: floorLayers(base, map.floors, floor),
  };
}

/** A road's strip as a polygon: along its left edge, back along its right. */
export function roadOutline(strip: readonly number[]): string {
  const left: string[] = [];
  const right: string[] = [];
  for (let k = 0; k < strip.length; k += 6) {
    left.push(`${round1(strip[k]!)},${round1(strip[k + 2]!)}`);
    right.push(`${round1(strip[k + 3]!)},${round1(strip[k + 5]!)}`);
  }
  return [...left, ...right.reverse()].join(' ');
}

const round1 = (v: number): number => Math.round(v * 10) / 10;

/**
 * The floor a height is on: the highest whose floor is at most ON_FLOOR over it; the lowest
 * if it's under them all. -1 for a map without floors.
 */
export function floorAt(floors: CompiledMap['floors'], y: number): number {
  if (!floors?.length) return -1;
  let at = 0;
  floors.forEach((f, i) => {
    if (f.y <= y + ON_FLOOR) at = i;
  });
  return at;
}

/** The floor at ground height (0), shown first on the deploy screen; -1 without floors. */
export function groundFloor(map: Pick<CompiledMap, 'floors'>): number {
  return floorAt(map.floors, 0);
}
