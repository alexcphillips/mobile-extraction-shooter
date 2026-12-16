import { describe, expect, it } from 'vitest';
import { resolveMix, type LootBlendDef } from './loot-blends';

const blends = new Map<string, LootBlendDef>([
  [
    'bag',
    {
      formatVersion: 1,
      id: 'bag',
      name: 'Bag',
      about: 'test',
      mix: { tables: { kit: 3, docs: 1 }, empty: 2, each: true },
    },
  ],
]);

describe('loot blends', () => {
  it("resolves a ref to its blend's mix", () => {
    expect(resolveMix({ blend: 'bag' }, blends)).toBe(blends.get('bag')!.mix);
  });

  it("puts the place's empty share in place of the blend's own", () => {
    const mix = resolveMix({ blend: 'bag', empty: 0.2 }, blends);
    expect(mix.tables).toEqual({ kit: 3, docs: 1 });
    expect(mix.each).toBe(true);
    // a fifth of the picks: 1 of 5 against the tables' 4
    expect(mix.empty! / (mix.empty! + 4)).toBeCloseTo(0.2);
    expect(resolveMix({ blend: 'bag', empty: 0 }, blends).empty).toBeUndefined();
  });

  it("stops on a blend that isn't there", () => {
    expect(() => resolveMix({ blend: 'nope' }, blends)).toThrow('no loot blend "nope"');
  });
});
