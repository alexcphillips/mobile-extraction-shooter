import { beforeAll, describe, expect, it } from 'vitest';
import { ensureMaps, mapSources } from '../content';
import { DEFAULT_LIGHT, lightOf, shadeOf, type Light } from './shade';

// Maps are fetched when first needed (content.ts → ensureMap): all of them, for these.
beforeAll(() => ensureMaps());

/**
 * Two walls of a box seen together at a corner must differ this much in brightness, or the
 * box reads as one flat shape (the facet contrast props.md and the item style depend on).
 */
const MIN_CORNER_CONTRAST = 0.05;

/** The faces of a box, as unit normals. */
const FACES = {
  top: [0, 1, 0],
  bottom: [0, -1, 0],
  east: [1, 0, 0],
  west: [-1, 0, 0],
  south: [0, 0, 1],
  north: [0, 0, -1],
} as const;

const shades = (l: Light) =>
  Object.fromEntries(
    Object.entries(FACES).map(([k, [x, y, z]]) => [k, shadeOf(l, x, y, z)]),
  ) as Record<keyof typeof FACES, number>;

/** Every pair of walls that meet at a corner of an axis-aligned box. */
const CORNERS = [
  ['east', 'south'],
  ['east', 'north'],
  ['west', 'south'],
  ['west', 'north'],
] as const;

describe('sun and sky light (LT-1)', () => {
  it('lights a white top at exactly 1 under a white light, whatever the sun', () => {
    for (const elevation of [20, 50, 90])
      for (const strength of [0, 0.4, 0.8]) {
        const l = lightOf({ ...DEFAULT_LIGHT, elevation, strength });
        expect(shadeOf(l, 0, 1, 0)).toBeCloseTo(1, 6);
      }
  });

  const lights: [string, Light][] = [['the default', lightOf(DEFAULT_LIGHT)]];
  for (const [id, map] of mapSources().maps)
    if (map.environment.light) lights.push([id, lightOf(map.environment.light)]);

  it.each(lights)('%s light keeps every box corner readable', (_, l) => {
    const s = shades(l);
    for (const [a, b] of CORNERS)
      expect(Math.abs(s[a] - s[b]), `${a} against ${b}`).toBeGreaterThanOrEqual(
        MIN_CORNER_CONTRAST,
      );
    // tops brightest and bottoms darkest, as before: the world still reads as lit from above
    for (const side of ['east', 'west', 'south', 'north'] as const) {
      expect(s.top).toBeGreaterThan(s[side]);
      expect(s[side]).toBeGreaterThan(s.bottom);
    }
  });
});
