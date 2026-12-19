// The glass display case (pawn-case): what the loot pass lays on its felt shows through the
// front glass and is taken only once a pane is broken (ground loot is taken only in sight).
// Its spots once lay inside a solid block standing in for the glass, seen but never takeable.
import { describe, expect, it } from 'vitest';
import { build, lib } from './sim.mjs';

describe('the glass display case', () => {
  // where calder-loot's IN_CASE puts a spot: on the felt, 0.15 m toward the front
  const { world } = build([
    { type: 'prefab', prefab: 'pawn-case', pos: [0, 0, 0] },
    { type: 'lootSpawn', id: 'in-case', pos: [0, 0.57, 0.15], lootTable: 'craftwork' },
  ]);
  const item = { x: 0, y: 0.57, z: 0.15, item: { item: 'gold-bar', count: 1 } };
  /** You, standing `back` m in front of the case's front (z 0.3), facing it. */
  const at = (back) => {
    const you = lib.spawnCharacter(lib.createState(1), world, 0, 0.3 + 0.35 + back, 0, 0.1);
    you.yaw = 0;
    return you;
  };

  it('is solid to walk into, and its loot is out of reach while the glass is whole', () => {
    expect(world.glass.length).toBe(3);
    for (const back of [0, 0.3]) expect(lib.groundInReach(at(back), item, world)).toBe(false);
  });

  it('gives its loot up once the pane in front of it is broken, standing at the case', () => {
    const pane = world.glass.findIndex((g) => Math.abs(g.x) < 0.1);
    expect(pane).toBeGreaterThanOrEqual(0);
    world.setGlassBroken(pane, true);
    for (const back of [0, 0.3, 0.8]) expect(lib.groundInReach(at(back), item, world)).toBe(true);
    world.setGlassBroken(pane, false);
  });
});
