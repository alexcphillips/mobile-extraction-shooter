import {
  createRayHit,
  type CollisionWorld,
  type CompiledLamp,
  type CompiledMap,
  type LightArea,
  type MapLight,
} from '@mes/shared';
import * as THREE from 'three';
import type { MapView } from './map';
import { DEFAULT_LIGHT, UP, WRAP, lightOf } from './shade';
import { hypot, hypot3 } from '@mes/shared';
import { propColors, propColorsChanged } from './prop-cull';

/*
 * Shadows and occlusion baked into the map (LT-2): where the sun is blocked (under roofs,
 * overhangs, indoors) and where the sky is hidden (corners, wall bases, rooms), worked out
 * offline by scripts/light-bake.mjs with rays against the map's own collision world: one
 * byte per vertex of the merged chunks, one per instanced prop, searched look, door and
 * mover. The raid loads the file into each mesh's `bake` attribute once, which the shader
 * multiplies in: kept apart from the colors so a flash can undo it (LT-4). Rays at load time
 * were measured far too slow for a phone, so it's a build step.
 *
 * What moves about (characters, the gun in hand, items on the ground) can't be baked: it
 * takes its darkness from where it stands as it goes (StandingLight, LT-2b), from the same
 * rays, a few at a time.
 *
 * Light is only known at vertices, and the merged chunks have big faces: a building's whole
 * floor can be one triangle across every room. A big face whose light is the same all over
 * takes one value; one whose light changes across it (a sunlit atrium beside dark rooms) is
 * split into a grid of small triangles (splitFaces), and the file lists those faces so the
 * game splits the same ones before it applies the colors.
 *
 * The file carries a key: a hash of the chunk geometry (before splitting), the solids and
 * the map's light. A file whose key doesn't match what the game built is stale and is
 * ignored: no shadows, never wrong ones.
 */

/** Bumped when the bake's rules change, so every old file reads as stale. */
export const BAKE_VERSION = 25;
const MAGIC = 0x3142544c; // 'LTB1'
const HEAD = 20;

/** How far a ray looks for what blocks the sun, and the sky, in meters. */
const SUN_REACH = 250;
const SKY_REACH = 40;
/**
 * The share of the sky's light a face keeps however enclosed it is: light bounced in. A
 * windowless room isn't black. Inside a light area the area's own `floor` counts instead.
 */
const SKY_FLOOR = 0.28;
/** A sample starts this far off its face. */
const LIFT = 0.03;
/** A door's samples start this much further off it, clear of its knobs and frame. */
const DOOR_OFF = 0.2;
/** Stepped out this far at a time, this many times at most, while inside a solid. */
const STEP_OUT = 0.1;
const STEP_OUT_TRIES = 5;
/**
 * A face's light is sampled over its inside, a point about every SAMPLE_STEP meters along its
 * longest edge, at most SAMPLE_ROWS rows; each corner takes the mean of the points round it.
 */
const SAMPLE_STEP = 1;
const SAMPLE_ROWS = 4;
/** A face with every point buried is tried again with this many rows. */
const SAMPLE_RETRY = 3;
/**
 * Windows as lights: a pane lights what's within WINDOW_REACH meters of it on one side by the
 * sky its other side sees, cut into cells about WINDOW_CELL meters across (at most
 * WINDOW_COLS by WINDOW_ROWS), each lighting by the angle it fills. WINDOW_GAIN stands for
 * the light a room's own walls bounce on; WINDOW_WRAP lets a pane light faces turned a
 * little away from it, as that bounce would. A sky ray stopped further than WINDOW_FACING
 * meters out met a front across the street, itself in daylight: it counts WINDOW_FACING_LIT.
 */
const WINDOW_REACH = 12;
const WINDOW_CELL = 1;
const WINDOW_COLS = 4;
const WINDOW_ROWS = 3;
const WINDOW_GAIN = 12;
const WINDOW_WRAP = 0.3;
const WINDOW_FACING = 10;
const WINDOW_FACING_LIT = 0.5;
/**
 * Ceiling lights, inside light areas: each lights what's within LAMP_REACH meters under and
 * round it, falling off with distance and gone by there. LAMP_GAIN is set so one of strength
 * 1 lights the floor 4 m under it about as a big window does. LAMP_SPREAD of its light goes
 * sideways, so the ceiling round it and the tops of walls aren't black.
 */
const LAMP_REACH = 10;
const LAMP_GAIN = 26;
const LAMP_SPREAD = 0.35;
const LAMP_WRAP = 0.3;
/** A lamp's numbers: its middle, how far across it is each way, its turn, and its light. */
const LAMP = 8;
/**
 * Light bounced on, inside light areas: a ray that meets a surface brings back this share of
 * the light there, so a lit room lights the hall outside its door. One bounce.
 */
const BOUNCE = 0.9;
/** The light surfaces give back is worked out once a cell, this many meters across. */
const BOUNCE_CELL = 1;
/** Where in a cell it's worked out: its middle, or the first of these that the ray's end sees. */
const BOUNCE_AT = [
  [0.5, 0.5, 0.5],
  [0.25, 0.5, 0.25],
  [0.75, 0.5, 0.25],
  [0.25, 0.5, 0.75],
  [0.75, 0.5, 0.75],
] as const;
/** A pane's numbers: its middle, its normal and width axis (flat), size, and light each way. */
const PANE = 11;
/**
 * A face with an edge longer than this (meters) is sampled over its inside: a grid of about
 * one every BIG_STEP meters along its longest edge, at most BIG_ROWS rows. Its corners are
 * no guide to it (a roof's triangle spans the whole roof, every corner in a parapet's
 * corner). When the samples agree within BIG_AGREE it takes their mean; when they don't,
 * it's split.
 */
const BIG_EDGE = 3;
const BIG_AGREE = 0.06;
const BIG_STEP = 2;
const BIG_ROWS = 12;
/**
 * A split face is cut on a grid fixed in the world (gridPieces), SPLIT_CELL meters across,
 * doubled while the face would take more than SPLIT_CELLS cells, up to SPLIT_CELL_MAX.
 */
const SPLIT_CELL = 2;
const SPLIT_CELLS = 64;
const SPLIT_CELL_MAX = 8;
/**
 * A split face's cells are joined back where one big piece draws the same: the grid is cut
 * from MERGE_LEVELS doublings up, and a cell at any level is left whole when its own corners
 * blended give the light at every corner under it within MERGE_SPAN (evenly lit, or an even
 * ramp). A face lit unevenly anywhere was cut finely everywhere, and most of its pieces
 * showed nothing a bigger one wouldn't.
 */
const MERGE_LEVELS = 2;
const MERGE_SPAN = 3 / 255;

/**
 * The most triangles a map's splits may add, all chunks together: a fixed count, not a share,
 * so a light map can spend it on its big streets and fronts. scripts/light-bake.mjs fails a
 * map over it. 700k (the user's call): Calder's shading, windows and all, takes about 600k.
 */
export const SPLIT_BUDGET = 700_000;

/**
 * Directions to the sky: a fixed spread over the upper half, even over it rather than dense
 * toward the top, so a window in a wall is seen from the floor of its room.
 */
const SKY: readonly [number, number, number][] = (() => {
  const out: [number, number, number][] = [];
  const n = 24;
  for (let i = 0; i < n; i++) {
    // even over the half sphere, golden-angle spiral
    const r = Math.sqrt(1 - (1 - (i + 0.5) / n) ** 2);
    const a = i * 2.399963;
    const y = Math.sqrt(1 - r * r);
    out.push([r * Math.cos(a), y, r * Math.sin(a)]);
  }
  return out;
})();

/** SKY and its mirror below: a ceiling's light comes from under it. */
const AROUND: readonly (readonly [number, number, number])[] = [
  ...SKY,
  ...SKY.map(([x, y, z]) => [x, -y, z] as const),
];

/** What a map has of the indoor rules: its ceiling lights and the boxes they hold in. */
export interface IndoorLight {
  lamps: readonly CompiledLamp[];
  areas: readonly LightArea[];
}

export const indoorLight = (map: CompiledMap): IndoorLight => ({
  lamps: map.lamps,
  areas: map.environment.lightAreas ?? [],
});

/**
 * A light, 0 to 1, as a chunk's byte, and back: its square root, so the steps are as fine in
 * a dark room as in a lit one. The shader squares it (material.ts, PACKED_BAKE).
 */
export const lightByte = (v: number): number => Math.round(Math.sqrt(Math.max(0, v)) * 255);
export const byteLight = (b: number): number => (b / 255) ** 2;

/**
 * What a bake is worked out from and applied to: the chunks, props, looks, doors and
 * movers, in order.
 */
export interface BakeParts {
  chunks: THREE.BufferGeometry[];
  instanced: { mesh: THREE.InstancedMesh; count: number }[];
  looks: { closed: THREE.BufferGeometry; searched: THREE.BufferGeometry }[];
  /** Each door's own mesh (a swinging panel, or a look that never swings) and its knobs. */
  doors: { mesh: THREE.Mesh; swings: boolean; firstKnob: number; knobs: number }[];
  knobs: THREE.InstancedMesh | null;
  movers: THREE.Mesh[];
}

export function bakeParts(view: MapView): BakeParts {
  return {
    chunks: view.chunks.children.map((c) => (c as THREE.Mesh).geometry),
    // Every copy, by its full colors: PropCuller sets count to the copies it draws.
    instanced: view.instanced.map((mesh) => ({ mesh, count: propColors(mesh).length / 3 })),
    looks: [...view.looks.values()].map((l) => ({ closed: l.closed, searched: l.searched })),
    doors: view.doors.map((d) => ({
      mesh: d.mesh,
      swings: d.turn !== 0,
      firstKnob: d.firstKnob,
      knobs: d.knobs.length,
    })),
    knobs: view.knobs,
    movers: view.movers.map((m) => m.mesh),
  };
}

/** How many props, looks, doors and movers a bake has a byte for. */
export function thingCount(parts: BakeParts): number {
  let n = parts.looks.length + parts.doors.length + parts.movers.length;
  for (const i of parts.instanced) n += i.count;
  return n;
}

/** One chunk's bake: the faces it splits (face index, pieces) and a byte per vertex after. */
export interface ChunkBake {
  splits: number[];
  values: Uint8Array;
  /** Its sealed faces (PF-6), by the space they're shut in: none without a seal world. */
  sealed: SealedGroup[];
  /**
   * Which of the split faces' cells are cut further, a bit a cell in the order gridPieces
   * meets them (low bit first); none: every cell, all the way down.
   */
  cuts?: Uint8Array;
}

// ---- sealed faces (PF-6) -------------------------------------------------------------

/**
 * Faces no one outdoors can ever see: rooms' walls, floors and furniture behind every wall,
 * with all doors open and through every pane of glass. Each is drawn only while the camera
 * is in the box its own rays reached (grown by SEAL_MARGIN), merged with the boxes it
 * overlaps into one group per enclosed space in a chunk: a street view leaves them all out.
 * A face that sees out from any point, or that the test can't start from (buried), is kept
 * in the chunk, so a mistake only ever draws too much.
 */
export interface SealedGroup {
  /** Where the camera has to be for these to be drawn: min x, y, z, max x, y, z. */
  box: number[];
  /** Runs of the chunk's faces before splitting: first face, count, ... */
  runs: number[];
}
/** A Fibonacci sphere, upward first: rays out of a face, its outward half. */
const SEAL_DIRS = (() => {
  const n = 256;
  const out: number[] = [];
  for (let i = 0; i < n; i++) {
    const y = 1 - (2 * (i + 0.5)) / n;
    const r = Math.sqrt(1 - y * y);
    const a = i * 2.399963229728653;
    out.push(r * Math.cos(a), y, r * Math.sin(a));
  }
  return out;
})();
/** Further than any room is deep: a ray that hits nothing by then has got out. */
const SEAL_REACH = 300;
/** How far the camera's box is grown past where a face's rays reached. */
export const SEAL_MARGIN = 1;
/** Points over a big face: about this far apart, at most SEAL_ROWS² of them. */
const SEAL_STEP = 2;
const SEAL_ROWS = 8;
/** Doorways and windows this near a point get rays of their own, aimed through them. */
const SEAL_AIM = 60;
const AIM_CELL = 16;
/**
 * Then lines to where an eye could be: on a grid this far apart, this far out, on the map,
 * over every surface with room for someone (the ground, a floor, a roof, a crate), crouched,
 * standing and at the top of a jump. What a ray sphere misses is a gap seen from a few
 * places; those places are tried directly. A coarser grid, or standing eyes alone, left
 * holes seen through windows from between its points (scripts/sealed-leaks.mjs).
 */
const VIEW_GRID = 1.5;
/**
 * How far past a chunk its bake looks, the sun's line and its sealed groups' boxes aside: the
 * sky's rays, the eyes and the aimed rays. A chunk's own key (BakeKeys) covers this much
 * round it, so a map edit rebakes only the chunks near it.
 */
export const KEY_REACH = 60;
const VIEW_REACH = 40;
/** MOVEMENT's eye: crouched, standing, and standing at the top of a jump. */
const VIEW_EYES = [1, 1.6, 2.2];
/** No more surfaces than this are tried under one grid point. */
const VIEW_FLOORS = 16;
/** Where in a doorway or window rays are aimed: across, then up, as shares of its size. */
const AIM_AT = [0, 0.5, -0.3, 0.3, 0.3, 0.3, -0.3, 0.75, 0.3, 0.75];

const sealHit = createRayHit();

/**
 * Finds a chunk's sealed faces. Its world has every door gone, since any can be opened, and
 * rays pass through glass. Small openings are what a ray sphere misses (a doorway across a
 * room is a few degrees), so besides SEAL_DIRS, turned a different way at each point, every
 * doorway and window near enough gets rays aimed through it.
 */
export class Sealer {
  /** Aim points: x, y, z each, by grid cell. */
  private readonly cells = new Map<number, number[]>();

  constructor(private readonly world: CollisionWorld) {
    for (let d = 0; d < world.doors.length; d++) world.setDoorGone(d, true);
    const add = (x: number, y: number, z: number, yaw: number, w: number, h: number) => {
      const c = Math.cos(yaw);
      const sn = Math.sin(yaw);
      for (let k = 0; k < AIM_AT.length; k += 2) {
        const across = AIM_AT[k]! * w;
        // local +x is (cos yaw, 0, −sin yaw), as for every solid
        const px = x + across * c;
        const pz = z - across * sn;
        const key = this.key(px, pz);
        let list = this.cells.get(key);
        if (!list) this.cells.set(key, (list = []));
        list.push(px, y + AIM_AT[k + 1]! * h, pz);
      }
    };
    for (const d of world.doors) add(d.x, d.y, d.z, d.yaw, d.width, d.height);
    for (const g of world.glass) add(g.x, g.y, g.z, g.yaw, g.width, g.height);
  }

  private key(x: number, z: number): number {
    return Math.floor(x / AIM_CELL) * 65536 + Math.floor(z / AIM_CELL);
  }

  /** Eye heights over each grid point, made as asked for: by cell. */
  private readonly eyes = new Map<number, Float64Array>();

  /** A chunk's sealed faces (of its faces before splitting, p), by the space they're shut in. */
  groups(p: ArrayLike<number>): SealedGroup[] {
    return sealedGroups(
      p,
      (x, y, z, nx, ny, nz, box) => this.point(x, y, z, nx, ny, nz, box),
      (x, y, z, nx, ny, nz, box) => this.seenFrom(x, y, z, nx, ny, nz, box),
    );
  }

  private eyesAt(gx: number, gz: number): Float64Array {
    const key = gx * 65536 + gz;
    let e = this.eyes.get(key);
    if (e) return e;
    const x = gx * VIEW_GRID;
    const z = gz * VIEW_GRID;
    const t = this.world.terrain;
    const ys: number[] = [];
    if (x >= t.minX && x <= t.maxX && z >= t.minZ && z <= t.maxZ) {
      const ground = t.heightAt(x, z);
      const tallest = VIEW_EYES[VIEW_EYES.length - 1]!;
      // Each surface under the point, from the top down; an eye only where there's air for it.
      for (let max = Infinity, n = 0; n < VIEW_FLOORS; n++) {
        const s = this.world.groundAt(x, z, 0, max);
        const clear = this.world.raycast(x, s + 0.05, z, 0, 1, 0, tallest, sealHit, true);
        for (const h of VIEW_EYES) if (clear >= h) ys.push(s + h);
        if (s <= ground + 1e-6) break;
        max = s - 0.3;
      }
    }
    e = Float64Array.from(ys);
    this.eyes.set(key, e);
    return e;
  }

  /** Whether an eye on the grid outside box has a clear line to the point. */
  seenFrom(
    ox: number,
    oy: number,
    oz: number,
    nx: number,
    ny: number,
    nz: number,
    box: number[],
  ): boolean {
    const w = this.world;
    const g0x = Math.floor((ox - VIEW_REACH) / VIEW_GRID);
    const g1x = Math.ceil((ox + VIEW_REACH) / VIEW_GRID);
    const g0z = Math.floor((oz - VIEW_REACH) / VIEW_GRID);
    const g1z = Math.ceil((oz + VIEW_REACH) / VIEW_GRID);
    for (let gx = g0x; gx <= g1x; gx++)
      for (let gz = g0z; gz <= g1z; gz++) {
        const x = gx * VIEW_GRID;
        const z = gz * VIEW_GRID;
        const dx = x - ox;
        const dz = z - oz;
        if (dx * dx + dz * dz > VIEW_REACH * VIEW_REACH) continue;
        const ys = this.eyesAt(gx, gz);
        for (let k = 0; k < ys.length; k++) {
          const y = ys[k]!;
          if (
            x >= box[0]! &&
            x <= box[3]! &&
            y >= box[1]! &&
            y <= box[4]! &&
            z >= box[2]! &&
            z <= box[5]!
          )
            continue;
          const dy = y - oy;
          const len = hypot3(dx, dy, dz);
          if (len < 1e-3 || (dx * nx + dy * ny + dz * nz) / len <= 0.02) continue;
          const d = w.raycast(ox, oy, oz, dx / len, dy / len, dz / len, len, sealHit, true);
          if (d >= len - 0.05) return true;
        }
      }
    return false;
  }

  /**
   * Whether a point sees out (1), sees only inside (0, its rays' reach added to box) or is
   * inside something (-1).
   */
  point(
    ox: number,
    oy: number,
    oz: number,
    nx: number,
    ny: number,
    nz: number,
    box: number[],
  ): number {
    const w = this.world;
    let any = false;
    // Out through each doorway and window near enough, first: the likeliest way out.
    const cx = Math.floor(ox / AIM_CELL);
    const cz = Math.floor(oz / AIM_CELL);
    const r = Math.ceil(SEAL_AIM / AIM_CELL);
    for (let i = cx - r; i <= cx + r; i++)
      for (let j = cz - r; j <= cz + r; j++) {
        const list = this.cells.get(i * 65536 + j);
        if (!list) continue;
        for (let k = 0; k < list.length; k += 3) {
          let dx = list[k]! - ox;
          let dy = list[k + 1]! - oy;
          let dz = list[k + 2]! - oz;
          const len = hypot3(dx, dy, dz);
          if (len > SEAL_AIM || len < 1e-3) continue;
          dx /= len;
          dy /= len;
          dz /= len;
          if (dx * nx + dy * ny + dz * nz <= 0.02) continue;
          const d = w.raycast(ox, oy, oz, dx, dy, dz, SEAL_REACH, sealHit, true);
          if (d === 0) return -1;
          if (d === Infinity || sealHit.kind === 'terrain') return 1;
          any = true;
          grow(box, ox + dx * d, oy + dy * d, oz + dz * d);
        }
      }
    // Then all round, the sphere turned about y by an angle of the point's own.
    const turn = ((ox * 12.9898 + oz * 78.233 + oy * 37.719) % 1) * 2 * Math.PI;
    const c = Math.cos(turn);
    const sn = Math.sin(turn);
    for (let k = 0; k < SEAL_DIRS.length; k += 3) {
      const ax = SEAL_DIRS[k]!;
      const dy = SEAL_DIRS[k + 1]!;
      const az = SEAL_DIRS[k + 2]!;
      const dx = ax * c - az * sn;
      const dz = ax * sn + az * c;
      if (dx * nx + dy * ny + dz * nz <= 0.02) continue;
      const d = w.raycast(ox, oy, oz, dx, dy, dz, SEAL_REACH, sealHit, true);
      if (d === 0) return -1;
      if (d === Infinity || sealHit.kind === 'terrain') return 1;
      any = true;
      grow(box, ox + dx * d, oy + dy * d, oz + dz * d);
    }
    if (any) grow(box, ox, oy, oz);
    return any ? 0 : 1;
  }
}

function grow(box: number[], x: number, y: number, z: number): void {
  if (x < box[0]!) box[0] = x;
  if (y < box[1]!) box[1] = y;
  if (z < box[2]!) box[2] = z;
  if (x > box[3]!) box[3] = x;
  if (y > box[4]!) box[4] = y;
  if (z > box[5]!) box[5] = z;
}

const overlaps = (a: number[], b: number[]): boolean =>
  a[0]! <= b[3]! &&
  b[0]! <= a[3]! &&
  a[1]! <= b[4]! &&
  b[1]! <= a[4]! &&
  a[2]! <= b[5]! &&
  b[2]! <= a[5]!;

/** Whether a point sees out: Sealer.point's answer. */
type SeesOut = (
  x: number,
  y: number,
  z: number,
  nx: number,
  ny: number,
  nz: number,
  box: number[],
) => number;

/** Whether an eye outside box sees a point: Sealer.seenFrom's answer. */
type SeenFrom = (
  x: number,
  y: number,
  z: number,
  nx: number,
  ny: number,
  nz: number,
  box: number[],
) => boolean;

/**
 * A chunk's sealed faces (of its faces before splitting, p), grouped by the space they're
 * shut in: those where no point of `sees` gets out and no eye outside their box sees them.
 */
function sealedGroups(p: ArrayLike<number>, sees: SeesOut, seenFrom: SeenFrom): SealedGroup[] {
  const groups: { box: number[]; faces: number[] }[] = [];
  const box = [0, 0, 0, 0, 0, 0];
  for (let t = 0; t < p.length; t += 9) {
    const [nx, ny, nz] = normal(p, t);
    if (nx === 0 && ny === 0 && nz === 0) continue;
    box.fill(Infinity, 0, 3).fill(-Infinity, 3, 6);
    const rows = Math.min(SEAL_ROWS, Math.max(1, Math.ceil(longestEdge(p, t) / SEAL_STEP)));
    let sealed = false;
    let out = false;
    // The middle of each piece of a rows × rows grid over the face (one piece: its middle).
    for (let i = 0; i < rows && !out; i++)
      for (let j = 0; j < rows - i && !out; j++) {
        const u = (i + 1 / 3) / rows;
        const v = (j + 1 / 3) / rows;
        const w = 1 - u - v;
        const x = w * p[t]! + u * p[t + 3]! + v * p[t + 6]! + nx * LIFT;
        const y = w * p[t + 1]! + u * p[t + 4]! + v * p[t + 7]! + ny * LIFT;
        const z = w * p[t + 2]! + u * p[t + 5]! + v * p[t + 8]! + nz * LIFT;
        const seen = sees(x, y, z, nx, ny, nz, box);
        if (seen === 1) out = true;
        else if (seen === 0) sealed = true;
      }
    if (out || !sealed) continue;
    for (let k = 0; k < 3; k++) box[k]! -= SEAL_MARGIN;
    for (let k = 3; k < 6; k++) box[k]! += SEAL_MARGIN;
    // Seen from an eye outside its box: a gap the rays missed. From its middle: its corners
    // were tried too and caught next to nothing more, at four times the cost.
    if (
      seenFrom(
        (p[t]! + p[t + 3]! + p[t + 6]!) / 3 + nx * LIFT,
        (p[t + 1]! + p[t + 4]! + p[t + 7]!) / 3 + ny * LIFT,
        (p[t + 2]! + p[t + 5]! + p[t + 8]!) / 3 + nz * LIFT,
        nx,
        ny,
        nz,
        box,
      )
    )
      continue;
    // Into the group its box overlaps, merging any others it joins.
    let into: { box: number[]; faces: number[] } | null = null;
    for (let g = 0; g < groups.length; g++) {
      const o = groups[g]!;
      if (!overlaps(o.box, box)) continue;
      if (!into) {
        into = o;
        continue;
      }
      for (let k = 0; k < 3; k++) into.box[k] = Math.min(into.box[k]!, o.box[k]!);
      for (let k = 3; k < 6; k++) into.box[k] = Math.max(into.box[k]!, o.box[k]!);
      into.faces.push(...o.faces);
      groups.splice(g--, 1);
    }
    if (!into) groups.push((into = { box: box.slice(), faces: [] }));
    else {
      for (let k = 0; k < 3; k++) into.box[k] = Math.min(into.box[k]!, box[k]!);
      for (let k = 3; k < 6; k++) into.box[k] = Math.max(into.box[k]!, box[k]!);
    }
    into.faces.push(t / 9);
  }
  // A merge can have grown a box over another group's: merge again until none overlap.
  for (let again = true; again;) {
    again = false;
    for (let a = 0; a < groups.length; a++)
      for (let b = a + 1; b < groups.length; b++) {
        const A = groups[a]!;
        const B = groups[b]!;
        if (!overlaps(A.box, B.box)) continue;
        for (let k = 0; k < 3; k++) A.box[k] = Math.min(A.box[k]!, B.box[k]!);
        for (let k = 3; k < 6; k++) A.box[k] = Math.max(A.box[k]!, B.box[k]!);
        A.faces.push(...B.faces);
        groups.splice(b--, 1);
        again = true;
      }
  }
  return groups.map((g) => {
    const faces = g.faces.sort((a, b) => a - b);
    const runs: number[] = [];
    for (const f of faces) {
      const n = runs.length;
      if (n && runs[n - 2]! + runs[n - 1]! === f) runs[n - 1]!++;
      else runs.push(f, 1);
    }
    return { box: g.box.map((v) => Math.round(v * 100) / 100), runs };
  });
}

// ---- the key -------------------------------------------------------------------------

/**
 * Mixes a number into the key at 0.1 mm. Not its exact bits: the browser and Node (which
 * bakes) round a few trig results differently in the last bit, which made the keys differ.
 */
function mix(h: number, v: number): number {
  return Math.imul(h ^ Math.round(v * 1e4), 16777619) >>> 0;
}

function mixAll(h: number, o: unknown, depth = 0): number {
  if (typeof o === 'number') return mix(h, o);
  if (typeof o === 'boolean') return mix(h, o ? 1 : 0);
  if (depth > 4 || o === null || typeof o !== 'object') return h;
  if (Array.isArray(o)) {
    for (const v of o) h = mixAll(h, v, depth + 1);
    return mix(h, o.length);
  }
  for (const k in o) h = mixAll(h, (o as Record<string, unknown>)[k], depth + 1);
  return h;
}

/** The key of a bake: what it was worked out from (see the top of this file). */
export function bakeKey(map: CompiledMap, parts: BakeParts): number {
  const l = map.environment.light ?? DEFAULT_LIGHT;
  let h = 2166136261;
  h = mixAll(h, [BAKE_VERSION, l.azimuth, l.elevation, l.strength]);
  h = mix(h, parseInt(l.sun.slice(1), 16));
  h = mix(h, parseInt(l.sky.slice(1), 16));
  for (const g of parts.chunks) {
    const p = g.getAttribute('position').array as Float32Array;
    for (let i = 0; i < p.length; i++) h = mix(h, p[i]!);
  }
  const { boxes, ramps, doors, glass } = map.world;
  h = mixAll(h, [boxes, ramps, doors ?? [], glass ?? []]);
  h = mixAll(h, [map.lamps, map.environment.lightAreas ?? []]);
  for (const g of map.instanced) h = mixAll(h, g.placements);
  for (const m of map.movers) h = mixAll(h, [m.x, m.y, m.z, m.yaw]);
  return h;
}

/**
 * Each chunk's own key (PF-6): what its bake was worked out from, near enough to matter. The
 * light, every chunk's positions and the solids, doors and glass within KEY_REACH of it, and
 * out towards the sun as far as a sun ray could still meet the tallest solid. A chunk whose
 * key is unchanged can keep its last bake (scripts/light-bake.mjs caches them); the file's
 * own key (bakeKey) is over everything, as before.
 *
 * Its sealed groups' boxes can reach further (a room's rays land on the next building), so a
 * cached bake also keeps a key over what's in its boxes (`area`): a change there could open a
 * sealed face up. One outside them can't: every ray from a sealed face ended in its box.
 */
export class BakeKeys {
  private readonly base: number;
  private readonly sun: [number, number, number];
  private readonly top: number;
  private readonly bounds: number[][];
  private readonly hashes: number[];
  private readonly things: { o: object; x0: number; z0: number; x1: number; z1: number }[] = [];
  private readonly grid = new Map<number, number[]>();
  private readonly stamp: Int32Array;
  private pass = 0;

  constructor(map: CompiledMap, parts: BakeParts) {
    const l = map.environment.light ?? DEFAULT_LIGHT;
    let base = 2166136261;
    base = mixAll(base, [BAKE_VERSION, l.azimuth, l.elevation, l.strength]);
    base = mix(base, parseInt(l.sun.slice(1), 16));
    this.base = mix(base, parseInt(l.sky.slice(1), 16));
    this.sun = lightOf(l).dir;
    this.bounds = parts.chunks.map((g) => {
      const p = g.getAttribute('position').array as Float32Array;
      const b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
      for (let i = 0; i < p.length; i += 3) grow(b, p[i]!, p[i + 1]!, p[i + 2]!);
      return b;
    });
    this.hashes = parts.chunks.map((g) => {
      const p = g.getAttribute('position').array as Float32Array;
      let h = 2166136261;
      for (let i = 0; i < p.length; i++) h = mix(h, p[i]!);
      return h;
    });
    const { boxes, ramps, doors, glass } = map.world;
    let top = -Infinity;
    const add = (o: object, x: number, z: number, r: number) =>
      this.things.push({ o, x0: x - r, z0: z - r, x1: x + r, z1: z + r });
    for (const b of boxes) {
      add(b, b.x, b.z, hypot(b.hx, b.hz));
      top = Math.max(top, b.y + b.hy);
    }
    for (const r of ramps) {
      add(r, r.x, r.z, hypot(r.hx, r.hz));
      top = Math.max(top, r.high);
    }
    for (const d of doors ?? []) add(d, d.x, d.z, d.width);
    for (const g of glass ?? []) add(g, g.x, g.z, g.width);
    for (const l of map.lamps) add(l, l.x, l.z, hypot(l.hx, l.hz));
    for (const a of map.environment.lightAreas ?? [])
      this.things.push({ o: a, x0: a.min[0], z0: a.min[2], x1: a.max[0], z1: a.max[2] });
    this.top = top;
    this.things.forEach((t, i) => {
      for (let gx = Math.floor(t.x0 / KEY_CELL); gx <= Math.floor(t.x1 / KEY_CELL); gx++)
        for (let gz = Math.floor(t.z0 / KEY_CELL); gz <= Math.floor(t.z1 / KEY_CELL); gz++) {
          const k = gx * 65536 + gz;
          let list = this.grid.get(k);
          if (!list) this.grid.set(k, (list = []));
          list.push(i);
        }
    });
    this.stamp = new Int32Array(this.things.length).fill(-1);
  }

  /** Chunk k's own key. */
  chunk(k: number): number {
    const b = this.bounds[k]!;
    if (b[0] === Infinity) return mix(this.base, this.hashes[k]!);
    // Round it, and towards the sun until a ray from its lowest point clears every solid.
    let x0 = b[0]! - KEY_REACH,
      z0 = b[2]! - KEY_REACH,
      x1 = b[3]! + KEY_REACH,
      z1 = b[5]! + KEY_REACH;
    const [sx, sy, sz] = this.sun;
    if (sy > 0) {
      const along = Math.min(SUN_REACH, Math.max(0, this.top - b[1]!) / sy);
      const ex = sx * along;
      const ez = sz * along;
      if (ex > 0) x1 = Math.max(x1, b[3]! + ex);
      else x0 = Math.min(x0, b[0]! + ex);
      if (ez > 0) z1 = Math.max(z1, b[5]! + ez);
      else z0 = Math.min(z0, b[2]! + ez);
    }
    return this.over(mix(this.base, this.hashes[k]!), [[x0, z0, x1, z1]], k);
  }

  /** A key over what's in a chunk's sealed groups' boxes: see the class. */
  area(sealed: readonly SealedGroup[]): number {
    return this.over(
      this.base,
      sealed.map((g) => [g.box[0]!, g.box[2]!, g.box[3]!, g.box[5]!]),
      -1,
    );
  }

  /** h mixed with every chunk's positions and every solid that overlaps one of the areas. */
  private over(h: number, areas: readonly number[][], self: number): number {
    const pass = this.pass++;
    const hit = (x0: number, z0: number, x1: number, z1: number) =>
      areas.some((a) => x0 <= a[2]! && x1 >= a[0]! && z0 <= a[3]! && z1 >= a[1]!);
    this.bounds.forEach((o, j) => {
      if (j !== self && hit(o[0]!, o[2]!, o[3]!, o[5]!)) h = mix(h, this.hashes[j]!);
    });
    const found: number[] = [];
    for (const a of areas)
      for (let gx = Math.floor(a[0]! / KEY_CELL); gx <= Math.floor(a[2]! / KEY_CELL); gx++)
        for (let gz = Math.floor(a[1]! / KEY_CELL); gz <= Math.floor(a[3]! / KEY_CELL); gz++)
          for (const i of this.grid.get(gx * 65536 + gz) ?? []) {
            if (this.stamp[i] === pass) continue;
            this.stamp[i] = pass;
            const t = this.things[i]!;
            if (hit(t.x0, t.z0, t.x1, t.z1)) found.push(i);
          }
    // In the map's order, so where a solid sits in its list doesn't matter, only what's near.
    found.sort((a, c) => a - c);
    for (const i of found) h = mixAll(h, this.things[i]!.o);
    return h;
  }
}
const KEY_CELL = 32;

// ---- splitting -----------------------------------------------------------------------

function longestEdge(p: ArrayLike<number>, t: number): number {
  const bx = p[t + 3]! - p[t]!,
    by = p[t + 4]! - p[t + 1]!,
    bz = p[t + 5]! - p[t + 2]!;
  const cx = p[t + 6]! - p[t]!,
    cy = p[t + 7]! - p[t + 1]!,
    cz = p[t + 8]! - p[t + 2]!;
  return Math.max(hypot3(bx, by, bz), hypot3(cx, cy, cz), hypot3(cx - bx, cy - by, cz - bz));
}

/** A vertex mark (a face's first vertex) in a chunk, moved to where splitFaces puts it. */
export function splitMark(mark: number, splits: readonly number[]): number {
  const face = mark / 3;
  let out = face;
  for (let s = 0; s < splits.length && splits[s]! < face; s += 2) out += splits[s + 1]! - 1;
  return out * 3;
}

/**
 * The grid a split face is cut on, in meters: finer on a small face, coarser on a huge one,
 * each a double of the last so the lines of a coarse grid are lines of the fine ones too.
 */
function splitCell(areaM2: number): number {
  let cell = SPLIT_CELL;
  while (cell < SPLIT_CELL_MAX && areaM2 / (cell * cell) > SPLIT_CELLS) cell *= 2;
  return cell;
}

/** The two axes a face's grid runs across (x and z for a floor, a wall's own two) and its cell. */
function gridOf(pos: ArrayLike<number>, t: number): [number, number, number] {
  const [nx, ny, nz] = normal(pos, t);
  const ax = Math.abs(nx),
    ay = Math.abs(ny),
    az = Math.abs(nz);
  const u = ay >= ax && ay >= az ? 0 : ax >= az ? 2 : 0;
  const v = ay >= ax && ay >= az ? 2 : 1;
  return [u, v, splitCell(area(pos, t))];
}

const corners = (pos: ArrayLike<number>, t: number): number[][] => [
  [pos[t]!, pos[t + 1]!, pos[t + 2]!],
  [pos[t + 3]!, pos[t + 4]!, pos[t + 5]!],
  [pos[t + 6]!, pos[t + 7]!, pos[t + 8]!],
];

/** A cell's size at a level: the grid's own at 0, doubled each level up. */
const levelCell = (cell: number, level: number): number => cell * 2 ** level;

/** Reads a chunk's cuts a bit at a time; past their end, or with none, every cell is cut. */
export class Cuts {
  private at = 0;
  constructor(private readonly bits: Uint8Array | undefined) {}
  next = (): boolean => {
    const b = this.bits;
    if (!b) return true;
    const i = this.at++;
    return i >> 3 >= b.length || ((b[i >> 3]! >> (i & 7)) & 1) === 1;
  };
}

/**
 * The face at t cut along a grid fixed in the world (its lines at whole multiples of a cell,
 * across the two axes the face lies most along), each piece wound as the face was. Fixed in
 * the world, not in the face, so faces that meet share the grid's points and their values:
 * a face cut into smaller copies of itself kept a sliver's fan of rays (the street fans).
 * Cut from the coarsest level down: `cut` says, for each cell above the finest as it's met,
 * whether it's cut further or left whole (none: all cut).
 * Only + - * / and floor, so the bake and every browser cut alike. Calls put per corner;
 * returns the triangles.
 */
export function gridPieces(
  pos: ArrayLike<number>,
  t: number,
  put: ((x: number, y: number, z: number) => void) | null,
  cut?: () => boolean,
): number {
  const [u, v, cell] = gridOf(pos, t);
  let n = 0;
  const whole = (c: number[][]) => {
    // fan from the first corner; drop pieces with no area across the grid's axes
    for (let k = 1; k + 1 < c.length; k++) {
      const a = c[0]!,
        b = c[k]!,
        d = c[k + 1]!;
      const cross = (b[u]! - a[u]!) * (d[v]! - a[v]!) - (b[v]! - a[v]!) * (d[u]! - a[u]!);
      if (Math.abs(cross) < 1e-6) continue;
      n++;
      if (put) {
        put(a[0]!, a[1]!, a[2]!);
        put(b[0]!, b[1]!, b[2]!);
        put(d[0]!, d[1]!, d[2]!);
      }
    }
  };
  const node = (c: number[][], level: number) => {
    if (level === 0 || (cut && !cut())) return whole(c);
    const size = levelCell(cell, level - 1);
    forStrips(c, u, size, (s) => forStrips(s, v, size, (k) => node(k, level - 1)));
  };
  const top = levelCell(cell, MERGE_LEVELS);
  forStrips(corners(pos, t), u, top, (s) => forStrips(s, v, top, (k) => node(k, MERGE_LEVELS)));
  return n;
}

/**
 * Which cells of the face at t to cut further, added to bits as gridPieces will ask for them.
 * A cell is left whole when its own corners, blended across it as it would be drawn whole,
 * give the light at every corner under it (valueOf; NaN where unknown) within MERGE_SPAN:
 * evenly lit, or an even ramp, so joining it changes nothing that shows.
 */
function planCuts(
  pos: ArrayLike<number>,
  t: number,
  valueOf: (q: number[]) => number,
  bits: number[],
): void {
  const [u, v, cell] = gridOf(pos, t);
  /** A cell's cut bits, and the corners under it: u, v and light, three numbers each. */
  const node = (c: number[][], level: number): { bits: number[]; under: number[] } => {
    const under: number[] = [];
    if (level === 0) {
      for (const q of c) {
        const x = valueOf(q);
        if (x === x) under.push(q[u]!, q[v]!, x);
      }
      return { bits: [], under };
    }
    const cut: number[] = [1];
    const size = levelCell(cell, level - 1);
    forStrips(c, u, size, (s) =>
      forStrips(s, v, size, (k) => {
        const r = node(k, level - 1);
        for (const b of r.bits) cut.push(b);
        for (const x of r.under) under.push(x);
      }),
    );
    return { bits: under.length && drawsAs(c, u, v, valueOf, under) ? [0] : cut, under };
  };
  const top = levelCell(cell, MERGE_LEVELS);
  forStrips(corners(pos, t), u, top, (s) =>
    forStrips(s, v, top, (k) => {
      for (const b of node(k, MERGE_LEVELS).bits) bits.push(b);
    }),
  );
}

/**
 * Whether the cell c, drawn whole (a fan from its first corner, as gridPieces makes it),
 * shows the light at each of the points under it within MERGE_SPAN.
 */
function drawsAs(
  c: number[][],
  u: number,
  v: number,
  valueOf: (q: number[]) => number,
  under: number[],
): boolean {
  const light = c.map(valueOf);
  if (light.some((x) => x !== x)) {
    // a corner under a wall has no light of its own and takes the others': evenly lit only
    let lo = Infinity;
    let hi = -Infinity;
    for (let i = 2; i < under.length; i += 3) {
      lo = Math.min(lo, under[i]!);
      hi = Math.max(hi, under[i]!);
    }
    return hi - lo <= MERGE_SPAN;
  }
  const a = c[0]!;
  for (let i = 0; i < under.length; i += 3) {
    const pu = under[i]! - a[u]!;
    const pv = under[i + 1]! - a[v]!;
    let found = false;
    for (let k = 1; k + 1 < c.length && !found; k++) {
      const bu = c[k]![u]! - a[u]!,
        bv = c[k]![v]! - a[v]!;
      const du = c[k + 1]![u]! - a[u]!,
        dv = c[k + 1]![v]! - a[v]!;
      const det = bu * dv - bv * du;
      if (Math.abs(det) < 1e-6) continue;
      const wb = (pu * dv - pv * du) / det;
      const wd = (bu * pv - bv * pu) / det;
      if (wb < -1e-4 || wd < -1e-4 || wb + wd > 1 + 1e-4) continue;
      found = true;
      const drawn = light[0]! * (1 - wb - wd) + light[k]! * wb + light[k + 1]! * wd;
      if (Math.abs(drawn - under[i + 2]!) > MERGE_SPAN) return false;
    }
  }
  return true;
}

/** The polygon cut into strips between whole multiples of cell along axis, low to high. */
function forStrips(p: number[][], axis: number, cell: number, each: (piece: number[][]) => void) {
  let lo = Infinity,
    hi = -Infinity;
  for (const q of p) {
    lo = Math.min(lo, q[axis]!);
    hi = Math.max(hi, q[axis]!);
  }
  let rest = p;
  for (let k = Math.floor(lo / cell) + 1; k * cell < hi && rest.length >= 3; k++) {
    const line = k * cell;
    const below: number[][] = [];
    const above: number[][] = [];
    for (let i = 0; i < rest.length; i++) {
      const a = rest[i]!,
        b = rest[(i + 1) % rest.length]!;
      const da = a[axis]! - line,
        db = b[axis]! - line;
      if (da <= 0) below.push(a);
      if (da >= 0) above.push(a);
      if ((da < 0 && db > 0) || (da > 0 && db < 0)) {
        const f = da / (da - db);
        const x = [
          a[0]! + (b[0]! - a[0]!) * f,
          a[1]! + (b[1]! - a[1]!) * f,
          a[2]! + (b[2]! - a[2]!) * f,
        ];
        x[axis] = line;
        below.push(x);
        above.push(x);
      }
    }
    if (below.length >= 3) each(below);
    rest = above;
  }
  if (rest.length >= 3) each(rest);
}

/**
 * The chunk's positions and colors with each listed face (splits: face index, piece count
 * pairs, in face order) replaced, where it stood, by its gridPieces, in its color. The bake
 * and the game both split through this, so they agree; null if a face's pieces don't come
 * to the count listed (a file from other geometry).
 */
export function splitFaces(
  pos: ArrayLike<number>,
  col: ArrayLike<number> | null,
  splits: readonly number[],
  /** Color values a vertex: 3 floats, or a chunk's 4 bytes (map.ts → packColors). */
  colSize = 3,
  /** The chunk's cuts (ChunkBake.cuts). */
  cuts?: Uint8Array,
): { pos: Float32Array; col: Float32Array | Uint8Array | null } | null {
  let extra = 0;
  for (let s = 1; s < splits.length; s += 2) extra += splits[s]! - 1;
  const n = pos.length + extra * 9;
  const outP = new Float32Array(n);
  // a color array of the same kind: a chunk's bytes stay bytes
  const outC = !col
    ? null
    : col instanceof Uint8Array
      ? new Uint8Array((n / 3) * colSize)
      : new Float32Array((n / 3) * colSize);
  let o = 0;
  let next = 0;
  const faces = pos.length / 9;
  let tc = 0;
  const cut = cuts ? new Cuts(cuts).next : undefined;
  const put = (x: number, y: number, z: number) => {
    if (o + 3 > n) {
      o += 3; // over: counted, not written, and caught below
      return;
    }
    outP[o] = x;
    outP[o + 1] = y;
    outP[o + 2] = z;
    if (outC && col) {
      const oc = (o / 3) * colSize;
      for (let k = 0; k < colSize; k++) outC[oc + k] = col[tc + k]!;
    }
    o += 3;
  };
  for (let f = 0; f < faces; f++) {
    const t = f * 9;
    tc = f * 3 * colSize;
    if (next < splits.length && splits[next] === f) {
      const want = splits[next + 1]!;
      next += 2;
      const before = o;
      if (gridPieces(pos, t, put, cut) !== want || o - before !== want * 9) return null;
    } else {
      for (let k = 0; k < 9; k++) outP[o + k] = pos[t + k]!;
      if (outC && col) {
        const oc = (o / 3) * colSize;
        for (let k = 0; k < 3 * colSize; k++) outC[oc + k] = col[tc + k]!;
      }
      o += 9;
    }
  }
  return o === n ? { pos: outP, col: outC } : null;
}

// ---- working it out ------------------------------------------------------------------

/** Multiplies a face's shade by how much of the sun and sky reach it, 0 to 1. */
export class Baker {
  private readonly sunDir: [number, number, number];
  private readonly sky: number;
  private readonly sun: number;
  /** Every pane of glass, PANE numbers each. */
  private readonly panes: Float64Array;
  /** Every ceiling light, LAMP numbers each. */
  private readonly lamps: Float64Array;
  private readonly areas: readonly LightArea[];
  /** The light surfaces give back, by cell and which of BOUNCE_AT: see `given`. */
  private readonly bounced = new Map<number, number>();

  constructor(
    private readonly world: CollisionWorld,
    light: MapLight = DEFAULT_LIGHT,
    indoor: IndoorLight = { lamps: [], areas: [] },
    /** Bounced light from every nth ray only: in game, where each new cell costs a frame. */
    private readonly bounceEvery = 1,
  ) {
    this.areas = indoor.areas;
    this.lamps = new Float64Array(indoor.lamps.length * LAMP);
    indoor.lamps.forEach((l, i) =>
      this.lamps.set(
        [l.x, l.y, l.z, l.hx, l.hz, Math.cos(l.yaw), Math.sin(l.yaw), l.strength],
        i * LAMP,
      ),
    );
    const l = lightOf(light);
    this.sunDir = l.dir;
    this.sky = (l.sky[0] + l.sky[1] + l.sky[2]) / 3;
    this.sun = (l.sun[0] + l.sun[1] + l.sun[2]) / 3;
    const glass = world.glass;
    this.panes = new Float64Array(glass.length * PANE);
    for (let i = 0; i < glass.length; i++) {
      const g = glass[i]!;
      const nx = Math.sin(g.yaw);
      const nz = Math.cos(g.yaw);
      const cy = g.y + g.height / 2;
      // Light goes from the side that sees more sky to the one that sees less, by the
      // difference: a pane in an outside wall lights its room and not the street, and one
      // between two rooms next to nothing.
      const front = this.paneSky(g.x, cy, g.z, nx, nz);
      const back = this.paneSky(g.x, cy, g.z, -nx, -nz);
      this.panes.set(
        [
          g.x,
          cy,
          g.z,
          nx,
          nz,
          nz,
          -nx,
          g.width,
          g.height,
          Math.max(0, back - front),
          Math.max(0, front - back),
        ],
        i * PANE,
      );
    }
  }

  /** The share of the sky a pane sees on the side its (flat) normal n points to. */
  private paneSky(x: number, y: number, z: number, nx: number, nz: number): number {
    let all = 0;
    let open = 0;
    for (let i = 0; i < SKY.length; i++) {
      const sx = SKY[i]![0],
        sy = SKY[i]![1],
        sz = SKY[i]![2];
      const c = sx * nx + sz * nz;
      if (c <= 0) continue;
      all += c;
      const d = this.world.raycast(x + nx * 0.3, y, z + nz * 0.3, sx, sy, sz, SKY_REACH, undefined, true);
      if (d === Infinity) open += c;
      else if (d > WINDOW_FACING) open += c * WINDOW_FACING_LIT;
    }
    return all > 0 ? open / all : 0;
  }

  /**
   * The light the panes near a point send it, as a share of the open sky's: each pane's
   * cells by the angle they fill, where nothing stands between. No allocation.
   */
  private windows(ox: number, oy: number, oz: number, nx: number, ny: number, nz: number): number {
    const P = this.panes;
    let lit = 0;
    for (let o = 0; o < P.length; o += PANE) {
      const dx = P[o]! - ox;
      const dz = P[o + 2]! - oz;
      if (dx * dx + dz * dz > WINDOW_REACH * WINDOW_REACH) continue;
      const pnx = P[o + 3]!;
      const pnz = P[o + 4]!;
      // which side of the pane the point is on: that side's light
      const side = -(dx * pnx + dz * pnz);
      const emit = side > 0 ? P[o + 9]! : P[o + 10]!;
      if (emit < 0.02) continue;
      const w = P[o + 7]!;
      const h = P[o + 8]!;
      const cols = Math.min(WINDOW_COLS, Math.max(1, Math.ceil(w / WINDOW_CELL)));
      const rows = Math.min(WINDOW_ROWS, Math.max(1, Math.ceil(h / WINDOW_CELL)));
      const cell = (w / cols) * (h / rows);
      for (let i = 0; i < cols; i++)
        for (let j = 0; j < rows; j++) {
          const a = ((i + 0.5) / cols - 0.5) * w;
          const vx = dx + P[o + 5]! * a;
          const vy = P[o + 1]! + ((j + 0.5) / rows - 0.5) * h - oy;
          const vz = dz + P[o + 6]! * a;
          const d2 = vx * vx + vy * vy + vz * vz;
          if (d2 > WINDOW_REACH * WINDOW_REACH) continue;
          const d = Math.sqrt(d2);
          if (d < 0.05) continue;
          const facing = ((vx * nx + vy * ny + vz * nz) / d + WINDOW_WRAP) / (1 + WINDOW_WRAP);
          if (facing <= 0) continue;
          const through = Math.abs(vx * pnx + vz * pnz) / d;
          const f = (facing * through * cell) / (Math.PI * Math.max(d2, 0.25));
          if (f < 1e-4) continue;
          if (
            this.world.raycast(ox, oy, oz, vx / d, vy / d, vz / d, d - 0.05, undefined, true) !==
            Infinity
          )
            continue;
          lit += emit * f;
        }
    }
    return lit * WINDOW_GAIN;
  }

  /** The light area a point is in, or null out in the rest of the map. */
  private areaAt(x: number, y: number, z: number): LightArea | null {
    for (let i = 0; i < this.areas.length; i++) {
      const { min, max } = this.areas[i]!;
      if (x < min[0] || x > max[0] || y < min[1] || y > max[1] || z < min[2] || z > max[2])
        continue;
      return this.areas[i]!;
    }
    return null;
  }

  /** The light the ceiling lights near a point send it, as `windows`. No allocation. */
  private lampLight(ox: number, oy: number, oz: number, nx: number, ny: number, nz: number): number {
    const L = this.lamps;
    let lit = 0;
    for (let o = 0; o < L.length; o += LAMP) {
      const vx = L[o]! - ox;
      // from a little under it, so the ceiling it's on sees it too
      const vy = L[o + 1]! - 0.1 - oy;
      const vz = L[o + 2]! - oz;
      const d2 = vx * vx + vy * vy + vz * vz;
      if (d2 > LAMP_REACH * LAMP_REACH) continue;
      const d = Math.sqrt(d2);
      if (d < 0.05) continue;
      const facing = ((vx * nx + vy * ny + vz * nz) / d + LAMP_WRAP) / (1 + LAMP_WRAP);
      if (facing <= 0) continue;
      const down = LAMP_SPREAD + (1 - LAMP_SPREAD) * Math.max(0, vy / d);
      const fall = 1 - d2 / (LAMP_REACH * LAMP_REACH);
      // near one it's a panel, not a point: never brighter than a meter off
      const f = (L[o + 7]! * LAMP_GAIN * facing * down * fall * fall) / Math.max(d2, 1);
      if (f < 1e-3) continue;
      if (blocks(this.world.raycast(ox, oy, oz, vx / d, vy / d, vz / d, d - 0.05, undefined, true)))
        continue;
      lit += f;
    }
    return lit;
  }

  /** Whether a point just off a downward face is on a lamp's own glowing one. */
  private onLamp(x: number, y: number, z: number): boolean {
    const L = this.lamps;
    for (let o = 0; o < L.length; o += LAMP) {
      const dx = x - L[o]!;
      const dz = z - L[o + 2]!;
      if (Math.abs(L[o + 1]! - y) > 0.05) continue;
      const c = L[o + 5]!;
      const s = L[o + 6]!;
      if (Math.abs(dx * c - dz * s) <= L[o + 3]! && Math.abs(dx * s + dz * c) <= L[o + 4]!)
        return true;
    }
    return false;
  }

  /**
   * The light surfaces round a point give back, as a share of the open sky's: the light on
   * something facing up there, from the sky, the panes and the lamps. Worked out once a cell,
   * always at the same point of it, so it comes out the same whichever ray asks first.
   */
  private given(x: number, y: number, z: number): number {
    const gx = Math.floor(x / BOUNCE_CELL);
    const gy = Math.floor(y / BOUNCE_CELL);
    const gz = Math.floor(z / BOUNCE_CELL);
    for (let k = 0; k < BOUNCE_AT.length; k++) {
      const at = BOUNCE_AT[k]!;
      const cx = (gx + at[0]) * BOUNCE_CELL;
      const cy = (gy + at[1]) * BOUNCE_CELL;
      const cz = (gz + at[2]) * BOUNCE_CELL;
      const dx = cx - x;
      const dy = cy - y;
      const dz = cz - z;
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      // a point of the cell in the next room, or in a solid, isn't this surface's light
      if (
        d > 0.01 &&
        this.world.raycast(x, y, z, dx / d, dy / d, dz / d, d, undefined, true) !== Infinity
      )
        continue;
      const key = (((gx & 4095) * 4096 + (gz & 4095)) * 256 + (gy & 255)) * 8 + k;
      const known = this.bounced.get(key);
      if (known !== undefined) return known;
      const v = this.fromSky(cx, cy, cz);
      this.bounced.set(key, v);
      return v;
    }
    return 0;
  }

  /** The light at a point on something facing up, unbounced, as a share of the open sky's. */
  private fromSky(x: number, y: number, z: number): number {
    let all = 0;
    let open = 0;
    for (let i = 0; i < SKY.length; i++) {
      const s = SKY[i]!;
      const w = Math.sqrt(s[1]);
      all += w;
      if (!blocks(this.world.raycast(x, y, z, s[0], s[1], s[2], SKY_REACH, undefined, true)))
        open += w;
    }
    const near = this.windows(x, y, z, 0, 1, 0) + this.lampLight(x, y, z, 0, 1, 0);
    return 1 - (1 - open / all) * Math.exp(-near);
  }

  /**
   * How much of the open sky's light a face inside a light area gets: from the sky itself,
   * the panes, the lamps, and what the surfaces round it give back. Eased toward the open
   * sky's, as outdoors. A ceiling sees no sky, so all of its light is bounced or a lamp's.
   */
  private indoors(ox: number, oy: number, oz: number, nx: number, ny: number, nz: number): number {
    if (ny < -0.9 && this.onLamp(ox, oy, oz)) return 1;
    let all = 0;
    let open = 0;
    let back = 0;
    let asked = 0;
    for (let i = 0; i < AROUND.length; i++) {
      const s = AROUND[i]!;
      const c = s[0] * nx + s[1] * ny + s[2] * nz;
      if (c <= 0) continue;
      const w = Math.sqrt(c);
      all += w;
      const d = this.world.raycast(ox, oy, oz, s[0], s[1], s[2], SKY_REACH, undefined, true);
      const ask = i % this.bounceEvery === 0;
      if (ask) asked += w;
      if (!blocks(d)) {
        open += s[1] > 0 ? w : 0;
        continue;
      }
      if (!ask) continue;
      const e = Math.max(0, d - 0.2);
      back += w * this.given(ox + s[0] * e, oy + s[1] * e, oz + s[2] * e);
    }
    if (all <= 0) return 0;
    const near =
      this.windows(ox, oy, oz, nx, ny, nz) +
      this.lampLight(ox, oy, oz, nx, ny, nz) +
      (asked > 0 ? (BOUNCE * back) / asked : 0);
    return 1 - (1 - open / all) * Math.exp(-near);
  }

  /**
   * From (ox, oy, oz), already off the face, with the face's unit normal n. A point still
   * inside a solid after stepping out counts as open (1): what moves, doors and props have
   * nothing better to go on. In a light area it counts as its darkest corner. A chunk's faces use `sample` and look elsewhere instead.
   */
  at(ox: number, oy: number, oz: number, nx: number, ny: number, nz: number): number {
    const v = this.sample(ox, oy, oz, nx, ny, nz);
    if (v === v) return v;
    // in a dark room, lit would be a bright speck
    const area = this.areaAt(ox, oy, oz);
    return area ? area.floor : 1;
  }

  /** As `at`, but NaN for a point that's still inside a solid after stepping out. */
  private sample(ox: number, oy: number, oz: number, nx: number, ny: number, nz: number): number {
    // A drawn face a little inside its collision box (a floor whose box stands proud of it)
    // starts every ray inside: step out along the normal until clear.
    for (let k = 0; k < STEP_OUT_TRIES && this.inside(ox, oy, oz, nx, ny, nz); k++) {
      ox += nx * STEP_OUT;
      oy += ny * STEP_OUT;
      oz += nz * STEP_OUT;
    }
    if (this.inside(ox, oy, oz, nx, ny, nz)) return NaN;
    const lx = this.sunDir[0],
      ly = this.sunDir[1],
      lz = this.sunDir[2];
    const d = nx * lx + ny * ly + nz * lz;
    // Faces turned away get only the wrap, which isn't a real sun: left as it is.
    let sunSeen = 1;
    if (d > 0.02 && blocks(this.world.raycast(ox, oy, oz, lx, ly, lz, SUN_REACH, undefined, true)))
      sunSeen = 0;
    const skyTerm = this.sky * (1 + UP * ny);
    const sunTerm = (this.sun * Math.max(0, d + WRAP)) / (1 + WRAP);
    const lit = skyTerm + sunTerm;
    if (lit <= 0) return 1;
    const area = this.areaAt(ox, oy, oz);
    if (area) {
      const seen = this.indoors(ox, oy, oz, nx, ny, nz);
      if (seen >= 1) return 1; // a lamp's own face
      // A face turned from the sun still has its wrapped light outdoors: indoors that goes
      // with the sky's, or walls and ceilings facing away would keep it in a sealed room.
      const sun = d > 0.02 ? sunSeen : seen;
      return (skyTerm * (area.floor + (1 - area.floor) * seen) + sunTerm * sun) / lit;
    }
    let all = 0;
    let open = 0;
    // indexed, not destructured: it runs in game too (StandingLight), and mustn't allocate
    for (let i = 0; i < SKY.length; i++) {
      const sx = SKY[i]![0],
        sy = SKY[i]![1],
        sz = SKY[i]![2];
      // Weighted by the square root of its angle to the face, not the angle itself: a window
      // low in a room's wall lights its floor somewhat, as light bounced in would, while a
      // roof still shades more than a wall beside.
      const c = sx * nx + sy * ny + sz * nz;
      if (c <= 0) continue;
      const w = Math.sqrt(c);
      all += w;
      if (!blocks(this.world.raycast(ox, oy, oz, sx, sy, sz, SKY_REACH, undefined, true)))
        open += w;
    }
    let skySeen = all > 0 ? open / all : 1;
    // eased toward the open sky's light, never past it: no flat patch where panes add up
    if (skySeen < 1) skySeen = 1 - (1 - skySeen) * Math.exp(-this.windows(ox, oy, oz, nx, ny, nz));
    return (skyTerm * (SKY_FLOOR + (1 - SKY_FLOOR) * skySeen) + sunTerm * sunSeen) / lit;
  }

  private inside(x: number, y: number, z: number, nx: number, ny: number, nz: number): boolean {
    return this.world.raycast(x, y, z, nx, ny, nz, 0.001, undefined, true) === 0;
  }

  /**
   * A chunk's bake. Every face is sampled over its inside, and each corner takes the mean of
   * the samples round it, from every face of its plane that shares it: what the corners
   * blend to across a face is then the light there, softened, and not one point's. A big
   * face whose samples disagree is split first. It depends on the chunk and the world alone,
   * so a chunk baked again alone comes out as it did with the rest.
   */
  /** seal: finds the sealed faces, on a world of its own (its doors are taken out). */
  chunk(g: THREE.BufferGeometry, seal?: Sealer): ChunkBake {
    const p0 = g.getAttribute('position').array as ArrayLike<number>;
    const splits: number[] = [];
    // Faces whose inside agrees: their corners, held to what the inside found.
    const flat = new Map<number, [number, number]>();
    for (let t = 0; t < p0.length; t += 9) {
      const edge = longestEdge(p0, t);
      if (edge <= BIG_EDGE) continue;
      const s = this.spread(p0, t, edge);
      if (s.mean !== s.mean) continue; // every sample inside something: as a small face
      if (s.hi - s.lo <= BIG_AGREE) {
        flat.set(t / 9, [s.lo, s.hi]);
        continue;
      }
      const pieces = gridPieces(p0, t, null);
      if (pieces >= 2 && pieces <= 0xffff) splits.push(t / 9, pieces);
    }
    // Every listed face cut all the way down first: the light is sampled on those pieces.
    const fine = splits.length ? splitFaces(p0, null, splits)!.pos : p0;
    // Each corner's samples so far (their weighted sum and weight), by its place and plane.
    const slots = new Map<number, number>();
    const sums: number[] = [];
    const slotOf = new Int32Array(fine.length / 3);
    const faceMean = new Float32Array(fine.length / 9);
    for (let t = 0; t < fine.length; t += 9)
      faceMean[t / 9] = this.gather(fine, t, slots, sums, slotOf);
    const known = (slot: number | undefined): number =>
      slot !== undefined && sums[slot * 2 + 1]! > 0 ? sums[slot * 2]! / sums[slot * 2 + 1]! : NaN;
    // Then the evenly lit cells joined back: which cells stay cut, and the pieces that leaves.
    const fineCount: number[] = [];
    const bits: number[] = [];
    for (let s = 0; s < splits.length; s += 2) {
      const t = splits[s]! * 9;
      const [nx, ny, nz] = normal(p0, t);
      planCuts(p0, t, (q) => known(slots.get(cornerKey(q[0]!, q[1]!, q[2]!, nx, ny, nz))), bits);
    }
    const cuts = new Uint8Array(Math.ceil(bits.length / 8));
    for (let i = 0; i < bits.length; i++) if (bits[i]) cuts[i >> 3]! |= 1 << (i & 7);
    const cut = new Cuts(cuts).next;
    for (let s = 0; s < splits.length; s += 2) {
      fineCount.push(splits[s + 1]!);
      splits[s + 1] = gridPieces(p0, splits[s]! * 9, null, cut);
    }
    // The faces as the game will have them: each unsplit face in turn, a split one's pieces
    // where it stood.
    const p = splits.length ? splitFaces(p0, null, splits, 3, cuts)!.pos : p0;
    const values = new Uint8Array(p.length / 3);
    const middle = (t: number, nx: number, ny: number, nz: number): number =>
      // nothing clear of a solid on the face or round its corners: its middle, lit if buried
      this.at(
        (p[t]! + p[t + 3]! + p[t + 6]!) / 3 + nx * LIFT,
        (p[t + 1]! + p[t + 4]! + p[t + 7]!) / 3 + ny * LIFT,
        (p[t + 2]! + p[t + 5]! + p[t + 8]!) / 3 + nz * LIFT,
        nx,
        ny,
        nz,
      );
    /** An unsplit face: its corners' means, or where one has none, its own samples' mean. */
    const put = (t: number, fineFace: number): void => {
      let fill = faceMean[fineFace]!;
      for (let k = 0; k < 3; k++) {
        let v = known(slotOf[fineFace * 3 + k]);
        if (v !== v) {
          if (fill !== fill) {
            const [nx, ny, nz] = normal(p, t);
            fill = middle(t, nx, ny, nz);
          }
          v = fill;
        }
        values[t / 3 + k] = lightByte(v);
      }
    };
    /** A split face's piece: its corners' means, found by where they are. */
    const putPiece = (t: number, nx: number, ny: number, nz: number): void => {
      let sum = 0;
      let n = 0;
      for (let k = 0; k < 3; k++) {
        const o = t + k * 3;
        const v = known(slots.get(cornerKey(p[o]!, p[o + 1]!, p[o + 2]!, nx, ny, nz)));
        piece[k] = v;
        if (v === v) {
          sum += v;
          n++;
        }
      }
      const fill = n ? sum / n : middle(t, nx, ny, nz);
      for (let k = 0; k < 3; k++)
        values[t / 3 + k] = lightByte(piece[k] === piece[k] ? piece[k]! : fill);
    };
    const piece = [0, 0, 0];
    let o = 0; // the next face of p, in floats
    let fineFace = 0; // and of the faces cut all the way down
    let next = 0;
    for (let f = 0; f < p0.length / 9; f++) {
      if (next < splits.length && splits[next] === f) {
        const r = splits[next + 1]!;
        const [nx, ny, nz] = normal(p0, f * 9);
        for (let s = 0; s < r; s++, o += 9) putPiece(o, nx, ny, nz);
        fineFace += fineCount[next / 2]!;
        next += 2;
        continue;
      }
      put(o, fineFace++);
      const range = flat.get(f);
      if (range)
        for (let k = o / 3; k < o / 3 + 3; k++)
          values[k] = Math.min(
            lightByte(range[1]),
            Math.max(lightByte(range[0]), values[k]!),
          );
      o += 9;
    }
    return { splits, values, sealed: seal ? seal.groups(p0) : [], cuts };
  }

  /**
   * Samples the face at t over its inside and adds each to its three corners' sums, weighted
   * by how near the corner it is and by the area it stands for. Samples buried in a solid (a
   * floor under the wall it meets) are left out: never lit for want of knowing, which drew
   * bright strips along wall bases. Returns the samples' mean, NaN if all were buried.
   */
  private gather(
    p: ArrayLike<number>,
    t: number,
    slots: Map<number, number>,
    sums: number[],
    slotOf: Int32Array,
  ): number {
    const [nx, ny, nz] = normal(p, t);
    for (let k = 0; k < 3; k++) {
      const key = cornerKey(p[t + k * 3]!, p[t + k * 3 + 1]!, p[t + k * 3 + 2]!, nx, ny, nz);
      let slot = slots.get(key);
      if (slot === undefined) {
        slot = sums.length / 2;
        slots.set(key, slot);
        sums.push(0, 0);
      }
      slotOf[t / 3 + k] = slot;
    }
    const ax = p[t]!,
      ay = p[t + 1]!,
      az = p[t + 2]!;
    const bx = p[t + 3]! - ax,
      by = p[t + 4]! - ay,
      bz = p[t + 5]! - az;
    const cx = p[t + 6]! - ax,
      cy = p[t + 7]! - ay,
      cz = p[t + 8]! - az;
    const sa = slotOf[t / 3]! * 2;
    const sb = slotOf[t / 3 + 1]! * 2;
    const sc = slotOf[t / 3 + 2]! * 2;
    const first = Math.min(SAMPLE_ROWS, Math.max(1, Math.ceil(longestEdge(p, t) / SAMPLE_STEP)));
    let sum = 0;
    let n = 0;
    for (let rows = first; n === 0; rows = SAMPLE_RETRY) {
      // points (i + 1/3, j + 1/3) / rows of a triangular grid: all strictly inside
      const share = area(p, t) / ((rows * (rows + 1)) / 2) + 1e-9;
      for (let i = 0; i < rows; i++)
        for (let j = 0; i + j < rows; j++) {
          const wb = (i + 1 / 3) / rows;
          const wc = (j + 1 / 3) / rows;
          const v = this.sample(
            ax + bx * wb + cx * wc + nx * LIFT,
            ay + by * wb + cy * wc + ny * LIFT,
            az + bz * wb + cz * wc + nz * LIFT,
            nx,
            ny,
            nz,
          );
          if (v !== v) continue;
          sum += v;
          n++;
          const wa = 1 - wb - wc;
          sums[sa] = sums[sa]! + v * wa * share;
          sums[sa + 1] = sums[sa + 1]! + wa * share;
          sums[sb] = sums[sb]! + v * wb * share;
          sums[sb + 1] = sums[sb + 1]! + wb * share;
          sums[sc] = sums[sc]! + v * wc * share;
          sums[sc + 1] = sums[sc + 1]! + wc * share;
        }
      if (rows >= SAMPLE_RETRY) break;
    }
    return n ? sum / n : NaN;
  }

  /** Samples over a face's inside: their mean, least and most. */
  private spread(p: ArrayLike<number>, t: number, edge: number) {
    const [nx, ny, nz] = normal(p, t);
    const ax = p[t]!,
      ay = p[t + 1]!,
      az = p[t + 2]!;
    const bx = p[t + 3]! - ax,
      by = p[t + 4]! - ay,
      bz = p[t + 5]! - az;
    const cx = p[t + 6]! - ax,
      cy = p[t + 7]! - ay,
      cz = p[t + 8]! - az;
    let sum = 0;
    let n = 0;
    let lo = 1;
    let hi = 0;
    // points (i + 1/3, j + 1/3) / rows of a triangular grid: all strictly inside
    const rows = Math.min(BIG_ROWS, Math.max(2, Math.ceil(edge / BIG_STEP)));
    for (let i = 0; i < rows; i++)
      for (let j = 0; i + j < rows; j++) {
        const wb = (i + 1 / 3) / rows;
        const wc = (j + 1 / 3) / rows;
        const v = this.sample(
          ax + bx * wb + cx * wc + nx * LIFT,
          ay + by * wb + cy * wc + ny * LIFT,
          az + bz * wb + cz * wc + nz * LIFT,
          nx,
          ny,
          nz,
        );
        if (v !== v) continue; // inside something: no guide to the face
        sum += v;
        n++;
        lo = Math.min(lo, v);
        hi = Math.max(hi, v);
      }
    return { mean: n ? sum / n : NaN, lo, hi };
  }

  /**
   * One byte for a door panel as a whole: the mean of its two faces, sampled a little off
   * each at its middle. A door between a dark room and the street is half and half.
   */
  door(mesh: THREE.Mesh): number {
    mesh.updateWorldMatrix(true, false);
    mesh.geometry.computeBoundingBox();
    box.copy(mesh.geometry.boundingBox!).applyMatrix4(mesh.matrixWorld);
    const x = (box.min.x + box.max.x) / 2;
    const y = (box.min.y + box.max.y) / 2;
    const z = (box.min.z + box.max.z) / 2;
    // the panel's thin side is its local z
    const e = mesh.matrixWorld.elements;
    const len = hypot(e[8]!, e[10]!) || 1;
    const nx = e[8]! / len,
      nz = e[10]! / len;
    const off = LIFT + DOOR_OFF;
    const a = this.at(x + nx * off, y, z + nz * off, nx, 0, nz);
    const b = this.at(x - nx * off, y, z - nz * off, -nx, 0, -nz);
    return Math.round(((a + b) / 2) * 255);
  }

  /**
   * One byte for a thing as a whole: the light on its top and its four sides, each sampled
   * at its middle, a little off it, and weighed by its size. A fence panel is mostly its two
   * faces and a table mostly its top; from over the top alone, a tall thing under a ceiling
   * was darker than the room round it and blind to its windows. A side buried in a wall or
   * the next panel is left out; with every one buried, it's lit.
   */
  top(box: THREE.Box3): number {
    const x = (box.min.x + box.max.x) / 2;
    const y = (box.min.y + box.max.y) / 2;
    const z = (box.min.z + box.max.z) / 2;
    const w = box.max.x - box.min.x;
    const h = box.max.y - box.min.y;
    const d = box.max.z - box.min.z;
    let sum = 0;
    let all = 0;
    const add = (v: number, size: number): void => {
      if (v !== v) return;
      sum += v * size;
      all += size;
    };
    add(this.sample(x, box.max.y + LIFT, z, 0, 1, 0), w * d);
    add(this.sample(box.max.x + LIFT, y, z, 1, 0, 0), h * d);
    add(this.sample(box.min.x - LIFT, y, z, -1, 0, 0), h * d);
    add(this.sample(x, y, box.max.z + LIFT, 0, 0, 1), h * w);
    add(this.sample(x, y, box.min.z - LIFT, 0, 0, -1), h * w);
    return Math.round((all > 0 ? sum / all : 1) * 255);
  }
}

function area(p: ArrayLike<number>, t: number): number {
  const bx = p[t + 3]! - p[t]!,
    by = p[t + 4]! - p[t + 1]!,
    bz = p[t + 5]! - p[t + 2]!;
  const cx = p[t + 6]! - p[t]!,
    cy = p[t + 7]! - p[t + 1]!,
    cz = p[t + 8]! - p[t + 2]!;
  return hypot3(by * cz - bz * cy, bz * cx - bx * cz, bx * cy - by * cx) / 2;
}

function normal(p: ArrayLike<number>, t: number): [number, number, number] {
  const bx = p[t + 3]! - p[t]!,
    by = p[t + 4]! - p[t + 1]!,
    bz = p[t + 5]! - p[t + 2]!;
  const cx = p[t + 6]! - p[t]!,
    cy = p[t + 7]! - p[t + 1]!,
    cz = p[t + 8]! - p[t + 2]!;
  const nx = by * cz - bz * cy;
  const ny = bz * cx - bx * cz;
  const nz = bx * cy - by * cx;
  const len = hypot3(nx, ny, nz) || 1;
  return [nx / len, ny / len, nz / len];
}

/**
 * Whether a ray's distance means something is in the way. 0 is a ray that starts inside a
 * solid even after stepping out (Baker.at): it can't tell, so it counts as open, never as
 * covered.
 */
const blocks = (d: number) => d > 0 && d !== Infinity;

function cornerKey(x: number, y: number, z: number, nx: number, ny: number, nz: number): number {
  let h = 2166136261;
  for (const v of [Math.round(x * 100), Math.round(y * 100), Math.round(z * 100)])
    h = Math.imul(h ^ v, 16777619) >>> 0;
  let g = 2166136261;
  for (const v of [Math.round(nx * 50), Math.round(ny * 50), Math.round(nz * 50)])
    g = Math.imul(g ^ v, 16777619) >>> 0;
  return h * 2097152 + (g & 0x1fffff);
}

const box = new THREE.Box3();
const m = new THREE.Matrix4();

function worldBox(mesh: THREE.Mesh): THREE.Box3 {
  mesh.updateWorldMatrix(true, false);
  mesh.geometry.computeBoundingBox();
  return box.copy(mesh.geometry.boundingBox!).applyMatrix4(mesh.matrixWorld);
}

/** The bytes for the props, looks, doors and movers, in parts' order. */
export function bakeThings(b: Baker, parts: BakeParts): Uint8Array {
  const out = new Uint8Array(thingCount(parts));
  let at = 0;
  for (const { mesh, count } of parts.instanced) {
    mesh.geometry.computeBoundingBox();
    for (let i = 0; i < count; i++) {
      mesh.getMatrixAt(i, m);
      out[at++] = b.top(box.copy(mesh.geometry.boundingBox!).applyMatrix4(m));
    }
  }
  for (const l of parts.looks) {
    l.closed.computeBoundingBox();
    out[at++] = b.top(box.copy(l.closed.boundingBox!));
  }
  for (const d of parts.doors) {
    if (d.swings) out[at++] = b.door(d.mesh);
    else out[at++] = b.top(worldBox(d.mesh));
  }
  for (const mesh of parts.movers) out[at++] = b.top(worldBox(mesh));
  return out;
}

// ---- the file ------------------------------------------------------------------------

/**
 * The file's bytes, before it's gzipped: the head (magic, version, key, chunk count, thing
 * count; u32 little-endian), then per chunk, in varints (7 bits a byte, low first): its split
 * count and splits (face as the step from the last split's, pieces), its cuts (a byte count
 * and the bytes), its vertex count and a
 * byte per vertex, its sealed group count and each group's box (6 f32), run count and runs
 * (first face as the step from the last run's end, count); then a byte per thing.
 *
 * A vertex's byte is its light's square root (lightByte) in 128 steps (too fine to see, dark
 * or light), less a guess, mod 256: a face's first corner is guessed as the face before's first,
 * its others as its first. Corners of one face mostly match, so the bytes are mostly 0 and
 * gzip far better than the light itself (PF-3's download budget). Things keep 256 steps.
 */
export function encodeBake(key: number, chunks: readonly ChunkBake[], things: Uint8Array) {
  const w = new Writer();
  for (const x of [MAGIC, BAKE_VERSION, key, chunks.length, things.length]) w.u32(x);
  for (const c of chunks) {
    w.uint(c.splits.length / 2);
    let last = 0;
    for (let s = 0; s < c.splits.length; s += 2) {
      w.uint(c.splits[s]! - last);
      w.uint(c.splits[s + 1]!);
      last = c.splits[s]!;
    }
    const cuts = c.cuts ?? new Uint8Array(0);
    w.uint(cuts.length);
    w.take(cuts.length).set(cuts);
    const n = c.values.length;
    w.uint(n);
    const q = Uint8Array.from(c.values, toStep);
    const out = w.take(n);
    for (let i = 0; i < n; i++) out[i] = (q[i]! - (i ? q[guessFrom(i)]! : 0)) & 0xff;
    w.uint(c.sealed.length);
    for (const g of c.sealed) {
      for (const b of g.box) w.f32(b);
      w.uint(g.runs.length / 2);
      let end = 0;
      for (let r = 0; r < g.runs.length; r += 2) {
        w.uint(g.runs[r]! - end);
        w.uint(g.runs[r + 1]!);
        end = g.runs[r]! + g.runs[r + 1]!;
      }
    }
  }
  w.take(things.length).set(things);
  return w.bytes();
}

/** A light (0-255) in the file's 128 steps, and back. */
const toStep = (v: number) => Math.round((v * 127) / 255);
const fromStep = (q: number) => Math.round((q * 255) / 127);

/**
 * The vertex whose step a vertex's is coded against: its face's first corner, or for a
 * first corner, the face before's. The first vertex of all is sent whole.
 */
function guessFrom(i: number): number {
  const corner = i % 3;
  return corner ? i - corner : i - 3;
}

/** The file's bytes as they're written: grows as it goes. */
class Writer {
  private buf = new Uint8Array(1 << 16);
  private at = 0;
  private room(n: number) {
    if (this.at + n <= this.buf.length) return;
    let size = this.buf.length * 2;
    while (size < this.at + n) size *= 2;
    const next = new Uint8Array(size);
    next.set(this.buf.subarray(0, this.at));
    this.buf = next;
  }
  /** n bytes to fill in, in place. */
  take(n: number): Uint8Array {
    this.room(n);
    const out = this.buf.subarray(this.at, this.at + n);
    this.at += n;
    return out;
  }
  u32(x: number) {
    new DataView(this.take(4).buffer, this.at - 4, 4).setUint32(0, x, true);
  }
  f32(x: number) {
    new DataView(this.take(4).buffer, this.at - 4, 4).setFloat32(0, x, true);
  }
  uint(x: number) {
    if (!(x >= 0 && Number.isInteger(x))) throw new Error(`encodeBake: ${x} isn't a count`);
    while (x > 0x7f) {
      this.take(1)[0] = (x & 0x7f) | 0x80;
      x = Math.floor(x / 128);
    }
    this.take(1)[0] = x;
  }
  bytes(): Uint8Array {
    return this.buf.slice(0, this.at);
  }
}

/** The file read in order; `ok` turns false, and reads give 0, once it runs past the end. */
class Reader {
  at = 0;
  ok = true;
  private readonly view: DataView;
  constructor(readonly file: Uint8Array) {
    this.view = new DataView(file.buffer, file.byteOffset, file.byteLength);
  }
  private has(n: number): boolean {
    if (this.at + n > this.file.length) this.ok = false;
    return this.ok;
  }
  u32(): number {
    if (!this.has(4)) return 0;
    this.at += 4;
    return this.view.getUint32(this.at - 4, true);
  }
  f32(): number {
    if (!this.has(4)) return 0;
    this.at += 4;
    return this.view.getFloat32(this.at - 4, true);
  }
  uint(): number {
    let x = 0;
    for (let scale = 1; this.has(1); scale *= 128) {
      const b = this.file[this.at++]!;
      x += (b & 0x7f) * scale;
      if (b < 0x80) return x;
      if (scale > 2 ** 35) break;
    }
    this.ok = false;
    return 0;
  }
  bytes(n: number): Uint8Array {
    if (!this.has(n)) return new Uint8Array(0);
    this.at += n;
    return this.file.subarray(this.at - n, this.at);
  }
}

/** The key a file was baked with, or null if it isn't a bake of this version. */
export function bakeFileKey(file: Uint8Array): number | null {
  if (file.length < HEAD) return null;
  const v = new DataView(file.buffer, file.byteOffset, file.byteLength);
  if (v.getUint32(0, true) !== MAGIC || v.getUint32(4, true) !== BAKE_VERSION) return null;
  return v.getUint32(8, true);
}

/** The file's chunks and things, or null if it doesn't fit `parts`. */
export function decodeBake(
  file: Uint8Array,
  parts: BakeParts,
): { chunks: ChunkBake[]; things: Uint8Array } | null {
  const r = new Reader(file);
  r.at = 12;
  if (r.u32() !== parts.chunks.length) return null;
  const thingTotal = r.u32();
  if (thingTotal !== thingCount(parts)) return null;
  const chunks: ChunkBake[] = [];
  for (let k = 0; k < parts.chunks.length; k++) {
    const splits: number[] = [];
    let last = 0;
    for (let s = r.uint(); s > 0 && r.ok; s--) {
      last += r.uint();
      splits.push(last, r.uint());
    }
    // copied: the file isn't kept
    const cuts = r.bytes(r.uint()).slice();
    const n = r.uint();
    const coded = r.bytes(n);
    if (!r.ok) return null;
    const q = new Uint8Array(n);
    for (let i = 0; i < n; i++) q[i] = (coded[i]! + (i ? q[guessFrom(i)]! : 0)) & 0xff;
    const values = Uint8Array.from(q, fromStep);
    const sealed: SealedGroup[] = [];
    for (let g = r.uint(); g > 0 && r.ok; g--) {
      const box: number[] = [];
      for (let b = 0; b < 6; b++) box.push(r.f32());
      const runs: number[] = [];
      let end = 0;
      for (let c = r.uint(); c > 0 && r.ok; c--) {
        const first = end + r.uint();
        const count = r.uint();
        runs.push(first, count);
        end = first + count;
      }
      sealed.push({ box, runs });
    }
    if (!r.ok) return null;
    chunks.push({ splits, values, sealed, cuts });
  }
  const things = r.bytes(thingTotal);
  return r.ok && r.at === file.length ? { chunks, things } : null;
}

// ---- in game -------------------------------------------------------------------------

/**
 * Splits the faces the bake lists and multiplies the bake into the map's colors, if it's
 * this map's as built: false (and nothing changed) when it's stale or broken.
 */
export function applyBake(map: CompiledMap, view: MapView, file: Uint8Array): boolean {
  const parts = bakeParts(view);
  if (bakeFileKey(file) !== bakeKey(map, parts)) return false;
  const bake = decodeBake(file, parts);
  if (!bake) return false;
  // Check every chunk fits before changing any.
  const split = parts.chunks.map((g, k) => {
    const c = bake.chunks[k]!;
    const pos = g.getAttribute('position').array;
    if (!c.splits.length) return null;
    const col = g.getAttribute('color') as THREE.BufferAttribute;
    return splitFaces(pos, col.array, c.splits, col.itemSize, c.cuts) ?? false;
  });
  if (split.includes(false)) return false;
  for (const [k, g] of parts.chunks.entries()) {
    const sk = split[k];
    const n = sk ? sk.pos.length / 3 : g.getAttribute('position').count;
    if (n !== bake.chunks[k]!.values.length) return false;
  }
  for (const [k, g] of parts.chunks.entries()) {
    const s = split[k] || null;
    if (s) {
      g.dispose();
      g.setAttribute('position', new THREE.Float32BufferAttribute(s.pos, 3));
      const col = g.getAttribute('color') as THREE.BufferAttribute;
      g.setAttribute('color', new THREE.BufferAttribute(s.col!, col.itemSize, col.normalized));
      g.computeBoundingSphere();
      const detail = g.userData.detail as number | undefined;
      if (detail !== undefined) g.userData.detail = splitMark(detail, bake.chunks[k]!.splits);
    }
    // Kept apart from the colors, not multiplied in, so a flash can undo it (LT-4): in a
    // chunk's packed colors, their fourth byte (PF-7, map.ts → packColors). Copied out of the
    // file, which isn't kept.
    const values = bake.chunks[k]!.values;
    const color = g.getAttribute('color') as THREE.BufferAttribute;
    if (color.itemSize === 4 && color.array instanceof Uint8Array) {
      const c = color.array;
      for (let i = 0; i < values.length; i++) c[i * 4 + 3] = values[i]!;
      color.needsUpdate = true;
      continue;
    }
    // Otherwise its own `bake`: into the unbaked one when it fits (a new attribute would leave
    // the old one's GPU buffer behind), a new one for a split chunk.
    // `bake` is the light itself, not its square root: only packed colors hold that.
    const light = Uint8Array.from(values, (v) => Math.round(byteLight(v) * 255));
    const own = g.getAttribute('bake') as THREE.BufferAttribute | undefined;
    if (own && !s && own.array instanceof Uint8Array && own.count === values.length) {
      own.array.set(light);
      own.needsUpdate = true;
    } else g.setAttribute('bake', new THREE.BufferAttribute(light, 1, true));
  }
  // The sealed faces out of each chunk into their groups' meshes (PF-6), once its faces are
  // as the game draws them. Those of an earlier bake (a restored context) go first.
  for (const m of view.sealed.children) (m as THREE.Mesh).geometry.dispose();
  view.sealed.clear();
  for (const [k, g] of parts.chunks.entries()) {
    const c = bake.chunks[k]!;
    if (!c.sealed.length) continue;
    const material = (view.chunks.children[k] as THREE.Mesh).material;
    for (const { geometry, box } of takeSealed(g, c.splits, c.sealed)) {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.matrixAutoUpdate = false;
      mesh.userData.box = box;
      view.sealed.add(mesh);
    }
  }
  let at = 0;
  for (const { mesh, count } of parts.instanced) {
    // By the map's order, wherever PropCuller has packed the drawn copies to.
    const c = propColors(mesh);
    for (let i = 0; i < count; i++) {
      const f = bake.things[at++]! / 255;
      c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = f;
    }
    propColorsChanged(mesh);
  }
  for (const l of parts.looks) {
    const f = bake.things[at++]! / 255;
    setBake(l.closed, f);
    setBake(l.searched, f);
  }
  // The doors' own meshes: the caller rebuilds the batch of doors at rest from them.
  for (const d of parts.doors) {
    const f = bake.things[at++]! / 255;
    setBake(d.mesh.geometry, f);
    const c = parts.knobs?.instanceColor;
    if (c) for (let k = 0; k < d.knobs; k++) c.setXYZ(d.firstKnob + k, f, f, f);
  }
  if (parts.knobs?.instanceColor) parts.knobs.instanceColor.needsUpdate = true;
  for (const mesh of parts.movers) setBake(mesh.geometry, bake.things[at++]! / 255);
  return true;
}

/**
 * Moves a chunk's sealed faces (by its faces before splitting) out of its geometry, as it is
 * after splitting, into a geometry per group: the chunk keeps the rest, in order.
 */
export function takeSealed(
  g: THREE.BufferGeometry,
  splits: readonly number[],
  groups: readonly SealedGroup[],
): { geometry: THREE.BufferGeometry; box: number[] }[] {
  const outFaces = g.getAttribute('position').count / 3;
  let faces = outFaces;
  for (let s = 1; s < splits.length; s += 2) faces -= splits[s]! - 1;
  // Where each face before splitting starts among the faces now, and how many it became.
  const start = new Uint32Array(faces + 1);
  let next = 0;
  for (let f = 0, o = 0; f < faces; f++) {
    start[f] = o;
    if (next < splits.length && splits[next] === f) {
      o += splits[next + 1]!;
      next += 2;
    } else o++;
  }
  start[faces] = outFaces;
  const owner = new Uint16Array(outFaces);
  const counts = new Array<number>(groups.length + 1).fill(0);
  groups.forEach((grp, k) => {
    for (let r = 0; r < grp.runs.length; r += 2) {
      const from = start[grp.runs[r]!]!;
      const to = start[grp.runs[r]! + grp.runs[r + 1]!]!;
      owner.fill(k + 1, from, to);
      counts[k + 1]! += to - from;
    }
  });
  counts[0] = outFaces - counts.slice(1).reduce((a, b) => a + b, 0);
  // Where the chunk's detail starts (map.ts → showDetail), among the faces it keeps.
  const detail = g.userData.detail as number | undefined;
  if (detail !== undefined) {
    let kept = 0;
    for (let f = 0; f < detail / 3; f++) if (owner[f] === 0) kept++;
    g.userData.detail = kept * 3;
  }
  const geoms = counts.map(() => new THREE.BufferGeometry());
  for (const [name, a] of Object.entries(g.attributes)) {
    const attr = a as THREE.BufferAttribute;
    const src = attr.array as Float32Array | Uint8Array;
    const per = 3 * attr.itemSize; // a face's values
    const Kind = src.constructor as new (n: number) => Float32Array | Uint8Array;
    const outs = counts.map((n) => new Kind(n * per));
    const at = new Array<number>(counts.length).fill(0);
    for (let f = 0; f < outFaces; f++) {
      const k = owner[f]!;
      outs[k]!.set(src.subarray(f * per, f * per + per), at[k]!);
      at[k]! += per;
    }
    outs.forEach((o, k) =>
      geoms[k]!.setAttribute(name, new THREE.BufferAttribute(o, attr.itemSize, attr.normalized)),
    );
  }
  g.dispose();
  for (const name of Object.keys(g.attributes)) g.setAttribute(name, geoms[0]!.getAttribute(name));
  g.computeBoundingSphere();
  return groups.map((grp, k) => {
    const geometry = geoms[k + 1]!;
    geometry.computeBoundingSphere();
    return { geometry, box: grp.box };
  });
}

/** A thing's whole bake, in its `bake` attribute (buildMap gives it one). */
function setBake(g: THREE.BufferGeometry, f: number): void {
  const b = g.getAttribute('bake') as THREE.BufferAttribute | undefined;
  if (!b) return;
  (b.array as Float32Array).fill(f);
  b.needsUpdate = true;
}

// ---- what moves ----------------------------------------------------------------------

/** How often a thing's darkness is sampled again, in seconds, and how fast it eases to it. */
const RESAMPLE = 0.25;
const EASE = 6;
/** What moves asks for bounced light along every nth ray: a new spot must fit in a frame. */
const STANDING_BOUNCE = 6;

/**
 * The bake's darkness for what moves (LT-2b): characters, the gun in hand, items on the
 * ground. The same rays as the bake, from a point facing up, so a character under a roof is
 * as dark as the floor there. Off (1, no darkening) until the map's bake is applied, so
 * nothing goes dark in a world drawn without shadows.
 */
export class StandingLight {
  /** Set once the map's bake is applied. */
  on = false;
  private readonly baker: Baker;
  /**
   * Each cell's darkness once sampled: 1 m across and half a meter tall, so every floor of a
   * building has its own. Taken from the first point sampled in it, not its middle, which
   * could be inside a wall. Characters keep to the same places, so after a while nearly
   * every sample is a lookup. Doors swinging don't change it.
   */
  private readonly cells = new Map<number, number>();
  /** Samples that cast rays, not looked up: for tests and the perf page. */
  casts = 0;

  constructor(world: CollisionWorld, light: MapLight | undefined, indoor?: IndoorLight) {
    this.baker = new Baker(world, light, indoor, STANDING_BOUNCE);
  }

  /** The darkness at (x, y, z), 0–1: 1 while off. No allocation. */
  at(x: number, y: number, z: number): number {
    if (!this.on) return 1;
    // a small integer, so the map doesn't box it: 11 bits each way, 8 up
    const ix = Math.min(2047, Math.max(0, Math.floor(x) + 1024));
    const iz = Math.min(2047, Math.max(0, Math.floor(z) + 1024));
    const iy = Math.min(255, Math.max(0, Math.floor(y * 2) + 32));
    const key = (ix * 2048 + iz) * 256 + iy;
    const known = this.cells.get(key);
    if (known !== undefined) return known;
    this.casts++;
    const v = this.baker.at(x, y + LIFT, z, 0, 1, 0);
    this.cells.set(key, v);
    return v;
  }
}

/**
 * One moving thing's darkness, sampled every RESAMPLE seconds (each thing on its own
 * phase, so they don't all cast rays in one frame) and eased to, so a doorway fades.
 */
export class Shading {
  value = 1;
  private target = 1;
  private wait = Math.random() * RESAMPLE;
  private fresh = true;

  /**
   * Its darkness this frame, standing at (x, y, z) after dt seconds. The first time it goes
   * straight there: a character that spawns indoors doesn't fade in from bright.
   */
  update(light: StandingLight, x: number, y: number, z: number, dt: number): number {
    if (this.fresh) {
      this.fresh = false;
      return this.snap(light, x, y, z);
    }
    this.wait -= dt;
    if (this.wait <= 0) {
      this.wait += RESAMPLE;
      if (this.wait <= 0) this.wait = RESAMPLE;
      this.target = light.at(x, y, z);
    }
    this.value += (this.target - this.value) * (1 - Math.exp(-dt * EASE));
    return this.value;
  }

  /** Straight to where it stands, no easing. */
  snap(light: StandingLight, x: number, y: number, z: number): number {
    this.wait = RESAMPLE;
    this.value = this.target = light.at(x, y, z);
    return this.value;
  }
}

/** Fetches the map's bake and applies it (applyBake); false if there's none to use. */
export async function loadBake(map: CompiledMap, view: MapView): Promise<boolean> {
  const res = await fetch(`/light/${map.id}.bin`);
  if (!res.ok) return false;
  let bytes = new Uint8Array(await res.arrayBuffer());
  // gzipped as written; a server may have unzipped it on the way already
  if (bytes[0] === 0x1f && bytes[1] === 0x8b) {
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
    bytes = new Uint8Array(await new Response(stream).arrayBuffer());
  }
  return applyBake(map, view, bytes);
}
