import type { ItemDb, VendorDef } from '@mes/shared';
import { describe, expect, it } from 'vitest';
import { goodsOf, mainOffer, sellsLine, shelve } from './shop-shelves';

const items = new Map(
  [
    { id: 'pistol', type: 'weapon', class: 'pistol' },
    { id: 'rifle', type: 'weapon', class: 'assault' },
    { id: 'round', type: 'ammo' },
  ].map((d) => [d.id, d]),
) as unknown as ItemDb;

const trade = [{ item: 'ram', count: 2 }];
const vendor = {
  sells: [
    { item: 'pistol' },
    { item: 'round', count: 30, level: 2 },
    { item: 'rifle', level: 2, barter: trade },
    { item: 'round', count: 60, level: 2, barter: trade },
    { item: 'pistol', level: 3, barter: trade },
  ],
} as unknown as VendorDef;
const all = vendor.sells.map((_, i) => i);

describe('shop shelves', () => {
  it('makes one good of an item sold for cash and by barter from the same level', () => {
    const goods = goodsOf(vendor, all);
    expect(goods).toHaveLength(4);
    expect(goods[1]).toEqual({ item: 'round', level: 2, cash: 1, barter: 3 });
    expect(goods.map(mainOffer)).toEqual([0, 1, 2, 4]);
  });

  it('never drops an offer, even two paid for the same way', () => {
    const twice = { sells: [{ item: 'round' }, { item: 'round', count: 60 }] };
    expect(goodsOf(twice as unknown as VendorDef, [0, 1]).map((g) => g.cash)).toEqual([0, 1]);
  });

  it('only counts the offers in stock', () => {
    expect(goodsOf(vendor, [3])).toEqual([{ item: 'round', level: 2, cash: null, barter: 3 }]);
  });

  it("shelves goods by kind, in the vendor's order", () => {
    const shelves = shelve(items, goodsOf(vendor, all));
    expect(shelves.map((s) => [s.shelf.label, s.goods.length])).toEqual([
      ['Guns', 3],
      ['Ammo', 1],
    ]);
  });

  it('says what a vendor sells, each kind once', () => {
    expect(sellsLine(items, vendor)).toBe('Guns, ammo');
  });
});
