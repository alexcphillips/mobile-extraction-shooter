import { describe, expect, it } from 'vitest';
import { CollisionWorld } from '../world/collision-world';
import { createItem } from './create-item';
import { CARRIER_BULKY, RIG_WORN, equip, gearConflict } from './gear';
import { CHEST, createArmor, woundZone } from './health';
import { createState, spawnCharacter } from './state';
import { TEST_ITEMS as items } from './test-items';

// ID-6: body armor is one piece: one level, one durability, the zones it covers.

const world = new CollisionWorld({
  terrain: { minX: -8, minZ: -8, cellSize: 4, cols: 4, rows: 4, heights: Array(25).fill(0) },
  boxes: [],
  ramps: [],
  ladders: [],
});
const round = { damage: 40, level: 3, armorDamage: 5, bleedChance: 0 };

function setup(armor: string) {
  const state = createState(1);
  const c = spawnCharacter(state, world, 0, 0);
  c.yaw = 0; // facing −z
  equip(c, items, 'bodyArmor', createArmor(items, armor));
  return { state, c };
}

describe('body armor', () => {
  it('meets a chest hit at its level, wherever it came from, wearing down', () => {
    const { state, c } = setup('full-vest');
    woundZone(state, items, c, CHEST, 40, round, 0, 'shot');
    expect(c.health.hp[CHEST]).toBe(85);
    expect(c.gear.bodyArmor!.durability).toBeLessThan(40);
  });

  it('a bulky piece and a chest rig never go together, either way round', () => {
    const { c } = setup('bulky-vest');
    expect(gearConflict(items, c.gear, 'rig', createItem(items, 'rig'))).toBe(CARRIER_BULKY);
    c.gear.bodyArmor = null;
    c.gear.rig = createItem(items, 'rig') as never;
    expect(gearConflict(items, c.gear, 'bodyArmor', createArmor(items, 'bulky-vest'))).toBe(
      RIG_WORN,
    );
  });
});
