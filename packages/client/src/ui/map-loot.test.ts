import type { HangarModuleDef, ItemDb, Profile } from '@mes/shared';
import { describe, expect, it, vi } from 'vitest';
import { categoryShares, hangarNeeds, oddsOf } from './map-loot';

// The Hangar's costs come from upgradeCost; here each module's id says what it still needs.
vi.mock('@mes/shared', async (load) => ({
  ...(await load<object>()),
  upgradeCost: (_p: Profile, m: HangarModuleDef) =>
    m.id === 'grid'
      ? [
          { item: 'relay', have: 0, turned: 0, need: 3 },
          { item: 'tube', have: 1, turned: 0, need: 1 },
        ]
      : [
          { item: 'nails', have: 1, turned: 1, need: 4 },
          { item: 'relay', have: 0, turned: 0, need: 3 },
        ],
}));

const mod = (id: string, name: string) => ({ id, name }) as unknown as HangarModuleDef;
const profile = {} as Profile;

describe('map-loot', () => {
  it('reads per-raid rates as odds', () => {
    expect([1.2, 1, 0.3, 0.01, 0].map(oddsOf)).toEqual([
      'common',
      'common',
      'some',
      'rare',
      'none',
    ]);
  });

  it('shares loot by category, biggest first, leaving gear out', () => {
    const items = new Map([
      ['a', { type: 'loot', category: 'Household' }],
      ['b', { type: 'loot', category: 'Industrial' }],
      ['c', { type: 'loot', category: 'Industrial' }],
      ['gun', { type: 'weapon' }],
    ]) as unknown as ItemDb;
    const r = new Map([
      ['a', 1],
      ['b', 2],
      ['c', 1],
      ['gun', 9],
    ]);
    expect(categoryShares(r, items)).toEqual([
      { category: 'Industrial', share: 0.75 },
      { category: 'Household', share: 0.25 },
    ]);
  });

  it("lists what's still short, hardest here first, naming a map at least twice as good", () => {
    const maps = [
      {
        id: 'calder',
        name: 'Calder',
        rates: new Map([
          ['nails', 2],
          ['relay', 0.1],
        ]),
      },
      {
        id: 'port',
        name: 'Port Sterling',
        rates: new Map([
          ['nails', 3],
          ['relay', 0.5],
        ]),
      },
    ];
    const needs = hangarNeeds(
      profile,
      [mod('grid', 'Power grid'), mod('stash', 'Stash')],
      'calder',
      maps,
    );
    expect(needs).toEqual([
      { item: 'relay', module: 'Power grid', short: 3, odds: 'rare', better: 'Port Sterling' },
      { item: 'nails', module: 'Stash', short: 2, odds: 'common', better: null },
    ]);
  });
});
