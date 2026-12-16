import type { MapLight } from '@mes/shared';

/**
 * The light every face is shaded by: one sun and a sky, the same formula on the CPU (map
 * chunks, `shadeRgb`) and the GPU (`shadeGlsl` in material.ts). Nothing is lit for real:
 * a face's color is multiplied by
 *
 *   sky · (1 + UP · n.y) + sun · max(0, n·L + WRAP) / (1 + WRAP)
 *
 * where L points at the sun. The sky lights every face, tops a little more; the sun lights
 * the faces turned to it, and its light wraps a little past the side, so two walls turned
 * away from it still differ (the facet contrast the item and prop styles depend on).
 */
export interface Light {
  /** Unit vector pointing at the sun. */
  dir: [number, number, number];
  /** The sun's color times its strength. */
  sun: [number, number, number];
  /** The sky's color times its level. */
  sky: [number, number, number];
}

/** How much brighter the sky makes a top than a side (and a side than a bottom). */
export const UP = 0.08;
/** How far the sun's light wraps past the side, as a dot product. */
export const WRAP = 0.5;

/**
 * The light when a map doesn't set one, and always for item portraits and the item editor
 * (the studio light), so an item's picture doesn't change with the map it was first drawn
 * on. Sun high on the +x side, a little toward +z, white.
 */
export const DEFAULT_LIGHT: MapLight = {
  azimuth: 30,
  elevation: 50,
  strength: 0.5,
  sun: '#ffffff',
  sky: '#ffffff',
};

const wrap = (d: number) => Math.max(0, d + WRAP) / (1 + WRAP);

const rgb = (hex: string): [number, number, number] => {
  const n = parseInt(hex.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};

/**
 * A map's light from its content. The sky's level is set so a top face of a white sun and
 * sky comes out at exactly 1, whatever the sun's angle and strength: the strength trades
 * the sky for the sun (more contrast) without making the map brighter or darker overall.
 */
export function lightOf(l: MapLight = DEFAULT_LIGHT): Light {
  const az = (l.azimuth * Math.PI) / 180;
  const el = (l.elevation * Math.PI) / 180;
  const dir: [number, number, number] = [
    Math.cos(el) * Math.cos(az),
    Math.sin(el),
    Math.cos(el) * Math.sin(az),
  ];
  const level = (1 - l.strength * wrap(dir[1])) / (1 + UP);
  const sun = rgb(l.sun);
  const sky = rgb(l.sky);
  return {
    dir,
    sun: [sun[0] * l.strength, sun[1] * l.strength, sun[2] * l.strength],
    sky: [sky[0] * level, sky[1] * level, sky[2] * level],
  };
}

/** The studio light, shared: see DEFAULT_LIGHT. */
export const STUDIO_LIGHT = lightOf(DEFAULT_LIGHT);

/**
 * The shade of a face with unit normal n under light `l`, per channel, into `out` (no
 * allocation: it runs for every face of every chunk).
 */
export function shadeRgb(
  l: Light,
  nx: number,
  ny: number,
  nz: number,
  out: [number, number, number],
): [number, number, number] {
  const s = 1 + UP * ny;
  const w = wrap(nx * l.dir[0] + ny * l.dir[1] + nz * l.dir[2]);
  out[0] = l.sky[0] * s + l.sun[0] * w;
  out[1] = l.sky[1] * s + l.sun[1] * w;
  out[2] = l.sky[2] * s + l.sun[2] * w;
  return out;
}

/** The brightness of a face under `l` for white: shadeRgb's mean, for tests and checks. */
export function shadeOf(l: Light, nx: number, ny: number, nz: number): number {
  const o = shadeRgb(l, nx, ny, nz, [0, 0, 0]);
  return (o[0] + o[1] + o[2]) / 3;
}
