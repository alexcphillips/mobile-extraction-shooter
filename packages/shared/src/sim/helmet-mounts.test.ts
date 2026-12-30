import { describe, expect, it } from 'vitest';
import { addItem } from '../inventory/grid';
import { CollisionWorld } from '../world/collision-world';
import { createItem } from './create-item';
import { equip } from './gear';
import { HEAD, createArmor, woundZone } from './health';
import { applyInventory, type Owner } from './looting';
import { createState, spawnCharacter } from './state';
import { TEST_ITEMS as items } from './test-items';

// A helmet covers the face; night vision goggles (GZ-5) go on its mount and come off.

const world = new CollisionWorld({
  terrain: { minX: -8, minZ: -8, cellSize: 4, cols: 4, rows: 4, heights: Array(25).fill(0) },
  boxes: [],
  ramps: [],
  ladders: [],
});
const self: Owner = { kind: 'self' };
const round = { damage: 30, level: 3, armorDamage: 5, bleedChance: 0 };

function setup() {
  const state = createState(1);
  const c = spawnCharacter(state, world, 0, 0);
  c.yaw = 0; // facing −z
  equip(c, items, 'helmet', createArmor(items, 'full-helmet'));
  equip(c, items, 'rig', createItem(items, 'rig'));
  return { state, c };
}

describe('helmets', () => {
  it('a face with a broken helmet, or none, is bare', () => {
    for (const worn of [true, false]) {
      const { state, c } = setup();
      if (worn) c.gear.helmet!.durability = 0;
      else c.gear.helmet = null;
      woundZone(state, items, c, HEAD, 30, round, 0, 'shot', true);
      expect(c.health.hp[HEAD]).toBe(5);
    }
  });

  it('a helmet takes a face hit', () => {
    const { state, c } = setup();
    equip(c, items, 'helmet', createArmor(items, 'mask-helmet'));
    woundZone(state, items, c, HEAD, 30, round, 0, 'shot', true);
    expect(c.gear.helmet!.durability).toBeLessThan(50);
    expect(c.health.hp[HEAD]).toBe(35);
    expect(state.events).toContainEqual(
      expect.objectContaining({ type: 'damage', zone: HEAD, face: true, amount: 0, absorbed: 30 }),
    );
  });

  it('take goggles on a mount for them, and give them back', () => {
    const { state, c } = setup();
    addItem(items, c.gear.rig!.grid, createItem(items, 'goggles'));
    const helmet = { owner: self, slot: 'helmet', item: 'full-helmet' } as const;
    const from = { owner: self, grid: 'rig', index: 0, item: 'goggles' } as const;
    expect(applyInventory(state, c, items, { type: 'mount', helmet, from })).toBe(true);
    expect(c.gear.helmet!.fitted).toMatchObject({ item: 'goggles' });
    expect(c.gear.rig!.grid.items).toHaveLength(0);
    expect(
      applyInventory(state, c, items, { type: 'unmount', helmet, part: 'goggles', to: null }),
    ).toBe(true);
    expect(c.gear.helmet!.fitted).toBeUndefined();
    // A helmet without the mount takes none.
    c.gear.helmet = createArmor(items, 'helmet');
    const plain = { owner: self, slot: 'helmet', item: 'helmet' } as const;
    const loose = c.gear.pockets.items.length
      ? ({ owner: self, grid: 'pockets', index: 0, item: 'goggles' } as const)
      : ({ owner: self, grid: 'rig', index: 0, item: 'goggles' } as const);
    expect(applyInventory(state, c, items, { type: 'mount', helmet: plain, from: loose })).toBe(
      false,
    );
  });
});
