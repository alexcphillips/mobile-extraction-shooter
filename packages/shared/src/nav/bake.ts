import type { WorldDef } from '../world/collision-world';
import type { NavGrid } from './nav-grid';
import type { RegionsBake } from './regions';

/**
 * A nav grid baked at build time (PT-17): the columns' surfaces, links and wading, and the
 * coarse graph over them, the parts that cost seconds to build, so a raid loads them
 * instead. Doors' and ladders' links and the components are still worked out at load, and
 * the nodes' heights are filled back in from the terrain (PackedHeights).
 *
 * A bake is for one collision world: it carries that world's fingerprint, and the loader
 * builds live when it doesn't match (an edited map, or no bake at all). The bake is made by
 * the build from the code it ships with, so the nav code can't be newer than a bake in a
 * build; in dev the server bakes afresh whenever the code changes.
 */
export interface NavBake {
  fingerprint: string;
  cols: number;
  rows: number;
  columnStart: Uint32Array;
  /** The nodes' heights, packed (packHeights); NavGrid unpacks them over its terrain. */
  heights: PackedHeights;
  links: Uint8Array;
  wading: Uint8Array;
  /** Each node's clearance (AI-23, NavGrid.clearance). */
  clearance: Uint8Array;
  /** The ways each node is hidden from (AI-32, NavGrid.cover). */
  cover: Uint8Array;
  /** The ways each node's cover is seen over (AI-32b, NavGrid.over). */
  over: Uint8Array;
  /** The coarse graph (DS-4) made from this grid. */
  regions: RegionsBake;
}

/** Bumped whenever the layout below changes. */
export const NAV_BAKE_VERSION = 7;
const MAGIC = 0x4e415642; // "NAVB"
/** Magic, version, cols, rows, the fingerprint (16 bytes). */
const HEADER = 4 * 4 + 16;

type Typed = Uint8Array | Uint16Array | Uint32Array | Int32Array | Float32Array | Int16Array;
/** Each section's array type, by its code. */
const KINDS = [Uint8Array, Uint16Array, Uint32Array, Int32Array, Float32Array, Int16Array] as const;

/**
 * The nodes' heights without what the world already says (most of a bake's size was these,
 * as floats): each node's `kind` is ON_TERRAIN (its height is the terrain's under it, left
 * out), IN_CM (a whole number of centimeters, the next of `cm`) or AS_IS (the next of `raw`).
 * Nothing is rounded: a kind is used only where it gives the very same float back.
 */
export interface PackedHeights {
  kind: Uint8Array;
  cm: Int16Array;
  raw: Float32Array;
}
const ON_TERRAIN = 0;
const IN_CM = 1;
const AS_IS = 2;

/** What packHeights and unpackHeights need of a grid: its columns and where each stands. */
interface Columns {
  cols: number;
  rows: number;
  columnStart: Uint32Array;
  x(q: number): number;
  z(r: number): number;
}

/** A grid's heights packed against its terrain. */
export function packHeights(
  grid: Columns,
  heights: Float32Array,
  terrain: { heightAt(x: number, z: number): number },
): PackedHeights {
  const kind = new Uint8Array(heights.length);
  const cm: number[] = [];
  const raw: number[] = [];
  for (let r = 0; r < grid.rows; r++) {
    const z = grid.z(r);
    for (let q = 0; q < grid.cols; q++) {
      const c = r * grid.cols + q;
      const end = grid.columnStart[c + 1]!;
      if (grid.columnStart[c] === end) continue;
      const ground = Math.fround(terrain.heightAt(grid.x(q), z));
      for (let k = grid.columnStart[c]!; k < end; k++) {
        const h = heights[k]!;
        const i = Math.round(h * 100);
        if (h === ground) kind[k] = ON_TERRAIN;
        else if (i >= -32768 && i <= 32767 && Math.fround(i / 100) === h) {
          kind[k] = IN_CM;
          cm.push(i);
        } else {
          kind[k] = AS_IS;
          raw.push(h);
        }
      }
    }
  }
  return { kind, cm: Int16Array.from(cm), raw: Float32Array.from(raw) };
}

/** The heights back from packHeights, over the same terrain; null if they don't fit the grid. */
export function unpackHeights(
  grid: Columns,
  packed: PackedHeights,
  terrain: { heightAt(x: number, z: number): number },
): Float32Array | null {
  const n = grid.columnStart[grid.cols * grid.rows]!;
  if (packed.kind.length !== n) return null;
  const heights = new Float32Array(n);
  let c = 0;
  let w = 0;
  for (let r = 0; r < grid.rows; r++) {
    const z = grid.z(r);
    for (let q = 0; q < grid.cols; q++) {
      const col = r * grid.cols + q;
      const end = grid.columnStart[col + 1]!;
      for (let k = grid.columnStart[col]!; k < end; k++) {
        const kind = packed.kind[k]!;
        if (kind === ON_TERRAIN) heights[k] = terrain.heightAt(grid.x(q), z);
        else if (kind === IN_CM) heights[k] = packed.cm[c++]! / 100;
        else heights[k] = packed.raw[w++]!;
      }
    }
  }
  return c === packed.cm.length && w === packed.raw.length ? heights : null;
}

/**
 * A fingerprint of everything in a world def, numbers by their bits, in key order: a world
 * compiled from the same content gives the same one. About 10 ms for Port on the Mac.
 */
export function worldFingerprint(def: WorldDef): string {
  // Two 32-bit FNV-1a lanes with different seeds: 64 bits, as hex.
  let a = 0x811c9dc5;
  let b = 0x01000193 ^ 0x5bd1e995;
  const f = new Float64Array(1);
  const u = new Uint32Array(f.buffer);
  const word = (w: number): void => {
    a = Math.imul(a ^ w, 0x01000193);
    b = Math.imul(b ^ w, 0x01000193) ^ (b >>> 15);
  };
  const walk = (v: unknown): void => {
    if (typeof v === 'number') {
      f[0] = v;
      word(u[0]!);
      word(u[1]!);
    } else if (typeof v === 'string') {
      word(0x73 ^ (v.length << 8));
      for (let i = 0; i < v.length; i++) word(v.charCodeAt(i));
    } else if (typeof v === 'boolean') word(v ? 0x74 : 0x66);
    else if (v === null || v === undefined) word(0x6e);
    else if (Array.isArray(v) || ArrayBuffer.isView(v)) {
      const list = v as ArrayLike<unknown>;
      word(0x5b ^ (list.length << 8));
      for (let i = 0; i < list.length; i++) walk(list[i]);
    } else if (typeof v === 'object') {
      for (const [k, x] of Object.entries(v as Record<string, unknown>)) {
        if (x === undefined) continue;
        walk(k);
        walk(x);
      }
      word(0x7d);
    }
  };
  // Not the hand-marked AI spots: the bake holds nothing of them (NavGrid.markSpots).
  walk({ ...def, spots: undefined });
  return (a >>> 0).toString(16).padStart(8, '0') + (b >>> 0).toString(16).padStart(8, '0');
}

/**
 * The grid's built part and its coarse graph as bytes (uncompressed; the build gzips it):
 * the header, then typed arrays in a fixed order, each as its kind, its length and its
 * values, 4-byte aligned. Made from a grid with no door locked.
 */
export function bakeNav(nav: NavGrid, fingerprint: string): Uint8Array {
  if (nav.anyDoorLocked) throw new Error('bakeNav: a door is locked');
  const columns = nav.cols * nav.rows;
  const counts = new Uint8Array(columns);
  for (let c = 0; c < columns; c++) counts[c] = nav.columnStart[c + 1]! - nav.columnStart[c]!;
  const r = nav.regions.parts();
  const doorLengths = Uint32Array.from(r.doorEdges, (l) => l.length);
  const doorFlat = new Uint32Array(doorLengths.reduce((a, b) => a + b, 0));
  let at = 0;
  for (const l of r.doorEdges) {
    doorFlat.set(l, at);
    at += l.length;
  }
  const h = packHeights(nav, nav.heights, nav.terrain);
  const sections: Typed[] = [
    counts,
    h.kind,
    h.cm,
    h.raw,
    nav.links,
    nav.wading,
    r.region,
    r.rep,
    r.edgeStart,
    r.edgeTo,
    r.edgeCost,
    r.edgeOpen,
    r.portalX,
    r.portalY,
    r.portalZ,
    doorLengths,
    doorFlat,
    nav.clearance,
    nav.cover,
    nav.over,
  ];
  let size = HEADER;
  for (const a of sections) size = align4(size + 8 + a.byteLength);
  const out = new Uint8Array(size);
  const view = new DataView(out.buffer);
  [MAGIC, NAV_BAKE_VERSION, nav.cols, nav.rows].forEach((v, i) => view.setUint32(i * 4, v, true));
  for (let i = 0; i < 16; i++) out[16 + i] = fingerprint.charCodeAt(i) || 0;
  let o = HEADER;
  for (const a of sections) {
    view.setUint32(
      o,
      KINDS.findIndex((K) => a instanceof K),
      true,
    );
    view.setUint32(o + 4, a.length, true);
    out.set(new Uint8Array(a.buffer, a.byteOffset, a.byteLength), o + 8);
    o = align4(o + 8 + a.byteLength);
  }
  return out;
}

/** A bake read back, or null if it's not one this code reads. */
export function readNavBake(bytes: Uint8Array): NavBake | null {
  if (bytes.byteLength < HEADER) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (view.getUint32(0, true) !== MAGIC || view.getUint32(4, true) !== NAV_BAKE_VERSION)
    return null;
  const cols = view.getUint32(8, true);
  const rows = view.getUint32(12, true);
  let fingerprint = '';
  for (let i = 0; i < 16; i++) fingerprint += String.fromCharCode(bytes[16 + i]!);
  const sections: Typed[] = [];
  let o = HEADER;
  while (o < bytes.byteLength) {
    if (o + 8 > bytes.byteLength) return null;
    const K = KINDS[view.getUint32(o, true)];
    const length = view.getUint32(o + 4, true);
    if (!K) return null;
    const byteLength = length * K.BYTES_PER_ELEMENT;
    if (o + 8 + byteLength > bytes.byteLength) return null;
    // Copied out, so each array is aligned and owns its memory.
    const a = new K(length);
    new Uint8Array(a.buffer).set(bytes.subarray(o + 8, o + 8 + byteLength));
    sections.push(a);
    o = align4(o + 8 + byteLength);
  }
  if (sections.length !== 20) return null;
  const [counts, kind, cm, raw, links, wading, region, rep, edgeStart, edgeTo] = sections;
  const [edgeCost, edgeOpen, portalX, portalY, portalZ, doorLengths, doorFlat] = sections.slice(10);
  const clearance = sections[17];
  const cover = sections[18];
  const over = sections[19];
  if (
    !(kind instanceof Uint8Array) ||
    !(cm instanceof Int16Array) ||
    !(raw instanceof Float32Array)
  )
    return null;
  const columns = cols * rows;
  if (!(counts instanceof Uint8Array) || counts.length !== columns) return null;
  const n = kind.length;
  const columnStart = new Uint32Array(columns + 1);
  let total = 0;
  for (let c = 0; c < columns; c++) {
    columnStart[c] = total;
    total += counts[c]!;
  }
  columnStart[columns] = total;
  if (total !== n || links!.length !== n || wading!.length !== n || region!.length !== n)
    return null;
  if (!(clearance instanceof Uint8Array) || clearance.length !== n) return null;
  if (!(cover instanceof Uint8Array) || cover.length !== n) return null;
  if (!(over instanceof Uint8Array) || over.length !== n) return null;
  const doorEdges: Uint32Array[] = [];
  let at = 0;
  for (const len of doorLengths as Uint32Array) {
    doorEdges.push((doorFlat as Uint32Array).slice(at, at + len));
    at += len;
  }
  return {
    fingerprint,
    cols,
    rows,
    columnStart,
    heights: { kind, cm, raw },
    links: links as Uint8Array,
    wading: wading as Uint8Array,
    clearance,
    cover,
    over,
    regions: {
      region: region as Uint16Array | Uint32Array,
      rep: rep as Int32Array,
      edgeStart: edgeStart as Uint32Array,
      edgeTo: edgeTo as Uint32Array,
      edgeCost: edgeCost as Float32Array,
      edgeOpen: edgeOpen as Uint16Array,
      portalX: portalX as Float32Array,
      portalY: portalY as Float32Array,
      portalZ: portalZ as Float32Array,
      doorEdges,
    },
  };
}

function align4(n: number): number {
  return (n + 3) & ~3;
}
