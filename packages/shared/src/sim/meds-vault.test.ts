import { describe, expect, it } from 'vitest';
import { CollisionWorld } from '../world/collision-world';
import { addItem } from '../inventory/grid';
import { createItem } from './create-item';
import { CHEST, HEALTH } from './health';
import { MED_VAULT_GRID, treatments, treatmentsFor, updateMedUse } from './meds';
import { createState, spawnCharacter } from './state';
import { TEST_ITEMS as items } from './test-items';

const world = new CollisionWorld({
  terrain: { minX: -8, minZ: -8, cellSize: 4, cols: 4, rows: 4, heights: Array(25).fill(0) },
  boxes: [],
  ramps: [],
  ladders: [],
});

function hurtWithVaultMed() {
  const state = createState(1);
  const c = spawnCharacter(state, world, 0, 0);
  addItem(items, c.gear.vault!, createItem(items, 'bandage'));
  c.health.bleeding[CHEST] = true;
  c.health.hp[CHEST] = HEALTH.maxHp[CHEST]! - 10;
  return { state, c };
}

describe('meds in the vault (2026-12-04)', () => {
  it('the heal button and body picker do not reach the vault', () => {
    const { c } = hurtWithVaultMed();
    expect(treatments(c, items)).toEqual([]);
    expect(treatmentsFor(c, items, CHEST)).toEqual([]);
  });

  it('a med in the vault is used by hand, from the inventory', () => {
    const { state, c } = hurtWithVaultMed();
    const use = { grid: MED_VAULT_GRID, index: 0, item: 'bandage' };
    updateMedUse(state, c, items, { use } as never, null);
    expect(c.using).not.toBeNull();
    for (let i = 0; i < 1000 && c.using; i++) updateMedUse(state, c, items, undefined, null);
    expect(c.health.bleeding[CHEST]).toBe(false);
    expect(c.gear.vault!.items).toEqual([]);
  });
});
