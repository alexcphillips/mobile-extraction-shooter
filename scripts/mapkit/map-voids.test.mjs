import { describe, expect, it } from 'vitest';
import { findVoids } from '../map-voids.mjs';
import { box } from './nodes.mjs';
import { build, flatTerrain } from './sim.mjs';

/** Two floors over a hole in the ground, `gap` meters apart, with walls and a roof round them. */
function voids(gap) {
  const terrain = { ...flatTerrain(0, 10), holes: [] };
  for (let i = 1; i < 9; i++) for (let j = 3; j < 7; j++) terrain.holes.push([i, j]);
  const map = build(
    [
      box(-8, -4, -gap / 2, 4, -4.4, -4, '#888888'),
      box(gap / 2, -4, 8, 4, -4.4, -4, '#888888'),
      box(-8, -4, 8, -3.9, -4.4, 0, '#888888'),
      box(-8, 3.9, 8, 4, -4.4, 0, '#888888'),
      box(-8, -3.9, -7.9, 3.9, -4.4, 0, '#888888'),
      box(7.9, -3.9, 8, 3.9, -4.4, 0, '#888888'),
      box(-8.2, -4.2, 8.2, 4.2, 0, 0.3, '#888888'),
    ],
    terrain,
  ).map;
  return findVoids(map).map((r) => r.kind);
}

describe('map-voids', () => {
  it('passes floors that meet', () => expect(voids(0)).toEqual([]));
  it('finds a slit between two floors', () => expect(voids(0.2)).toContain('void'));
});
