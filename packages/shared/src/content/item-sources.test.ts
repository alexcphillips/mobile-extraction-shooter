import { describe, expect, it } from 'vitest';
import type { HangarModuleDef } from './hangar';
import { itemUsage } from './item-sources';
import type { QuestDef } from './quests';
import type { VendorDef } from './vendors';

const quest = {
  formatVersion: 1,
  id: 'q',
  name: 'Lost notes',
  vendor: 'v',
  description: 'x',
  requires: [],
  objectives: [
    { id: 'a', type: 'extract', item: 'notes', map: 'np', spots: ['p'] },
    { id: 'b', type: 'handOver', item: 'watch', count: 1 },
  ],
  rewards: { money: 0, items: [{ item: 'medkit' }], rep: 0 },
} as unknown as QuestDef;

describe('itemUsage', () => {
  it('usage: the quests that want it', () => {
    expect(itemUsage([quest], 'watch').quests.map((q) => q.objective.id)).toEqual(['b']);
    expect(itemUsage([quest], 'notes').quests.map((q) => q.objective.id)).toEqual(['a']);
    expect(itemUsage([quest], 'vest').quests).toEqual([]);
  });

  it('the Hangar: the upgrades that take it', () => {
    const level = (item: string, count = 1) => ({ cost: [{ item, count }], unlocks: 'x' });
    const grid = {
      id: 'grid',
      name: 'Power grid',
      levels: [level('bandage'), level('watch', 2), level('bandage', 3)],
    } as HangarModuleDef;
    const hangar = { modules: new Map([['grid', grid]]) };
    const uses = itemUsage([quest], 'bandage', hangar);
    expect(uses.upgrades).toEqual([
      {
        module: 'Power grid',
        id: 'grid',
        levels: [
          { level: 1, count: 1 },
          { level: 3, count: 3 },
        ],
      },
    ]);
    expect(itemUsage([quest], 'vest', hangar).upgrades).toEqual([]);
  });

  it('barters: the vendor, the offer and every input it takes', () => {
    const v = {
      id: 'v',
      name: 'Vic',
      sells: [
        { item: 'medkit' },
        {
          item: 'watch',
          level: 2,
          barter: [
            { item: 'bandage', count: 2 },
            { item: 'cash', count: 5 },
          ],
        },
      ],
    } as unknown as VendorDef;
    expect(itemUsage([], 'bandage', undefined, [v]).barters).toEqual([
      {
        vendor: 'Vic',
        vendorId: 'v',
        offer: 1,
        level: 2,
        item: 'watch',
        count: 2,
        inputs: [
          { item: 'bandage', count: 2 },
          { item: 'cash', count: 5 },
        ],
      },
    ]);
  });
});
