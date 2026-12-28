// Blackwater's fallen slab (scripts/blackwater-collapse-kit.mjs) is a real way between floors: a character
// walks up it from the lower floor onto the upper floor and back down, and the AI's nav joins them.
import { describe, expect, it } from 'vitest';
import { box, prefab } from './nodes.mjs';
import { build, joined, walk } from './sim.mjs';

const STOREY = 4.2;
// the upper floor beyond the slab's top (z +3.7), its top level with the slab's
const upper = box(-3, 3.7, 3, 12, STOREY - 0.25, STOREY, '#888888');

describe('fallen-slab', () => {
  const { world, nav } = build([prefab('fallen-slab', 0, 0), upper]);

  it('walks up onto the upper floor', () => {
    const run = walk(world, [0, 0, -6], [[0, 0, -4.5], [0, STOREY, 6]]);
    expect(run.reached).toBe(true);
    expect(run.y).toBeGreaterThan(STOREY - 0.1);
  });

  it('walks back down to the lower floor', () => {
    const run = walk(world, [0, STOREY, 6], [[0, STOREY, 3], [0, 0, -6]]);
    expect(run.reached).toBe(true);
    expect(run.y).toBeLessThan(0.3);
  });

  it('joins the floors for the AI', () => {
    expect(joined(nav, [0, 0, -6], [0, STOREY, 7])).toBe(true);
  });
});
