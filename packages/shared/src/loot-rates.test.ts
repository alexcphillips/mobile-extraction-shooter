import { describe, expect, it } from 'vitest';
import type { CompiledMap } from './content/compile';
import { NO_BLENDS } from './content/loot-blends';
import { LOOT_TABLE_FORMAT_VERSION, type LootTableDef } from './content/loot-tables';
import type { LootMix } from './content/schema';
import { markerRolls } from './loot-rates';
import { createRng } from './rng';
import { rollMix, type LootKinds } from './sim/loot-roll';
import { TEST_ITEMS as items } from './sim/test-items';

function table(
  id: string,
  rolls: [number, number],
  entries: LootTableDef['items'],
  empty?: number,
): [string, LootTableDef] {
  return [
    id,
    { formatVersion: LOOT_TABLE_FORMAT_VERSION, id, name: id, rolls, items: entries, empty },
  ];
}

const tables = new Map([
  // a pick is empty 1 time in 4, two or three picks
  table('sparse', [2, 3], [{ item: 'watch', weight: 3 }], 1),
  table('meds', [1, 1], [{ item: 'bandage', weight: 1 }]),
]);
const kinds: LootKinds = new Map([
  ['bag', { formatVersion: 1, id: 'bag', name: 'Bag', grid: [4, 3] }],
]);

const one = (marker: object) =>
  markerRolls({ markers: [marker] } as unknown as CompiledMap, kinds, NO_BLENDS, tables)[0]!;
const bag = (mix: LootMix) => ({ type: 'lootContainer', id: 'a', container: 'bag', mix });

/** The share of rolls of a mix that come out empty, by rolling it. */
function rolledEmpty(mix: LootMix): number {
  const rng = createRng(7);
  let n = 0;
  for (let i = 0; i < 20000; i++) if (!rollMix(items, tables, mix, rng).length) n++;
  return n / 20000;
}

describe('markerRolls presence and empty odds', () => {
  it('counts a oneOf copy by its weight, and a lone container as there', () => {
    const map = {
      markers: [
        { ...bag({ tables: { meds: 1 } }), id: 'x', rolled: { of: 'car', weight: 1, empty: 2 } },
        { ...bag({ tables: { meds: 1 } }), id: 'y', rolled: { of: 'car', weight: 1, empty: 2 } },
        { ...bag({ tables: { meds: 1 } }), id: 'z' },
      ],
    } as unknown as CompiledMap;
    const present = markerRolls(map, kinds, NO_BLENDS, tables).map((r) => r.present);
    expect(present).toEqual([0.25, 0.25, 1]);
  });

  it('a container that opens empty: the mix’s empty pick or every roll of its table empty', () => {
    // 1/2 nothing, else sparse: all of 2 or 3 picks empty at 1/4 each
    const mix = { tables: { sparse: 1 }, empty: 1 };
    const want = 0.5 + 0.5 * ((0.25 ** 2 + 0.25 ** 3) / 2);
    expect(one(bag(mix)).empty).toBeCloseTo(want, 10);
    expect(Math.abs(rolledEmpty(mix) - want)).toBeLessThan(0.01);
    expect(one(bag({ tables: { meds: 1 } })).empty).toBe(0);
  });

  it('with each: every roll comes up nothing', () => {
    // a roll is nothing at 1/3, sparse's own empty at 1/3 × 1/4; rolls from sparse or meds
    const mix = { tables: { sparse: 1, meds: 1 }, empty: 1, each: true as const };
    const nothing = 1 / 3 + 1 / 12;
    const want = 0.5 * ((nothing ** 2 + nothing ** 3) / 2) + 0.5 * nothing;
    expect(one(bag(mix)).empty).toBeCloseTo(want, 10);
    expect(Math.abs(rolledEmpty(mix) - want)).toBeLessThan(0.01);
  });

  it('a loose spot is there by its chance and has no empty odds', () => {
    const spot = one({ type: 'lootSpawn', id: 's', chance: 0.4, lootTable: 'meds' });
    expect(spot.present).toBe(0.4);
    expect(spot.empty).toBeUndefined();
  });
});
