import { describe, expect, it } from 'vitest';
import type { Item } from '../inventory/grid';
import { REPAIR, kitMends, maxDurability, repairArmor, repairPiece, repairable } from './repair';
import { TEST_ITEMS as items } from './test-items';

/** The plate (100 durability) worn down to this much. */
const plate = (durability: number): Item => ({ item: 'plate', count: 1, durability });
/** A kit at REPAIR.efficiency-like wear (0.9): a tenth of what it mends comes off the max. */
const kit = (left: number): Item => ({ item: 'worn-kit', count: 1, left });

describe('repairs wear down the max, by the kit (ID-13)', () => {
  it('mends to a new max: the missing durability times the loss comes off it', () => {
    const a = plate(30);
    const k = kit(200);
    // 70 missing: 7 comes off the max, 63 goes back on, and that's what the kit spends.
    expect(repairable(items, k, a)).toBeCloseTo(63);
    expect(repairArmor(items, k, a)).toBeCloseTo(63);
    expect(a.max).toBeCloseTo(93);
    expect(a.durability).toBeCloseTo(93);
    expect(k.left).toBeCloseTo(137);
    // Full for what it is now: nothing to mend.
    expect(repairable(items, k, a)).toBe(0);
    // Worn again, mended again: 50 missing, so 5 more off the max.
    a.durability = 43;
    expect(repairArmor(items, k, a)).toBeCloseTo(45);
    expect(a.max).toBeCloseTo(88);
    expect(a.durability).toBeCloseTo(88);
    expect(k.left).toBeCloseTo(92);
  });

  it('with too few points, mends what they cover, and wears the max by that share', () => {
    const a = plate(30);
    const k = kit(18);
    expect(repairArmor(items, k, a)).toBeCloseTo(18);
    // 18 added is 20 of the missing mended: 2 off the max.
    expect(a.durability).toBeCloseTo(48);
    expect(a.max).toBeCloseTo(98);
    expect(k.left).toBeCloseTo(0);
  });

  it('a new piece is at its full max, and a kit that keeps all it mends never wears it', () => {
    expect(maxDurability(items, plate(100))).toBe(100);
    const vest: Item = { item: 'vest', count: 1, durability: 10 };
    repairArmor(items, { item: 'repair-kit', count: 1, left: 50 }, vest);
    expect(vest.durability).toBe(50);
    expect(vest.max).toBe(50);
    expect(REPAIR.efficiency).toBeLessThan(1);
  });
});

describe('a kit mends one kind (ID-13)', () => {
  const vestKit = (): Item => ({ item: 'repair-kit', count: 1, left: 50 });
  const helmetKit = (): Item => ({ item: 'helmet-kit', count: 1, left: 50 });

  it('a vest kit mends body armor and armored rigs, never a helmet or visor', () => {
    expect(repairable(items, vestKit(), { item: 'vest', count: 1, durability: 10 })).toBe(40);
    expect(repairable(items, vestKit(), { item: 'plate-rig', count: 1, durability: 10 })).toBe(50);
    expect(repairable(items, vestKit(), { item: 'helmet', count: 1, durability: 10 })).toBe(0);
    expect(kitMends(items, vestKit(), { item: 'visor', count: 1 })).toBe(false);
  });

  it('a helmet kit mends a helmet and the visor fitted to it, never body armor', () => {
    const visor: Item = { item: 'visor', count: 1, durability: 5 };
    const helmet: Item = { item: 'helmet', count: 1, durability: 30, fitted: visor };
    expect(repairable(items, helmetKit(), { item: 'vest', count: 1, durability: 10 })).toBe(0);
    expect(repairPiece(helmet, true)).toBe(visor);
    expect(repairPiece(helmet)).toBe(helmet);
    expect(repairArmor(items, helmetKit(), repairPiece(helmet, true)!)).toBe(15);
    expect(visor.durability).toBe(20);
  });
});
