import { describe, expect, it } from 'vitest';
import { loadContent } from './content/format';
import { STARTING_KIT_FORMAT } from './content/starting-kits';
import {
  VENDOR_FORMAT,
  checkVendors,
  inPool,
  poolRarity,
  stockPools,
  type VendorDef,
} from './content/vendors';
import { stackSize, type ItemDb } from './content/items';
import { addItem, countOf, createGrid } from './inventory/grid';
import { PROFILE, PROFILE_FORMAT, newProfile, overRepaired, type Profile } from './profile';
import { completeQuest } from './quests';
import { QUEST_FORMAT } from './content/quests';
import { createItem } from './sim/create-item';
import { createWeapon } from './sim/weapons';
import { canTakeOff, canWear } from './sim/looting';
import { keptItems, markBrought, settleFound } from './sim/raid';
import type { Character } from './sim/state';
import { applyStash, openStash, stashOwner } from './stash';
import { TEST_ITEMS as items } from './sim/test-items';
import {
  MAX_BUY,
  VENDOR,
  condition,
  buyOffer,
  boughtNow,
  buyPrice,
  nextRestock,
  shopperSeed,
  standingOf,
  vendorKnown,
  vendorLevel,
  vendorStock,
  cantSell,
  depositInto,
  raidGains,
  sellItems,
  sellParts,
  sellPrice,
} from './vendors';

const kit = loadContent(
  STARTING_KIT_FORMAT,
  {
    formatVersion: 1,
    id: 'test',
    money: 10_000,
    gear: { primary1: 'rifle', bodyArmor: 'vest', backpack: 'backpack' },
    carried: [{ item: 'round', count: 30 }],
    stash: [{ item: 'watch' }, { item: 'repair-kit' }],
    loaded: { rifle: 'round', pistol: 'round' },
  },
  'test.json',
);

function profile(): Profile {
  return loadContent(PROFILE_FORMAT, JSON.parse(JSON.stringify(newProfile(items, kit))), 'p');
}

const shop = (sells: unknown[]): VendorDef =>
  loadContent(VENDOR_FORMAT, { formatVersion: 1, id: 'shop', name: 'Shop', sells }, 'shop.json');

const vendor = shop([{ item: 'bandage' }, { item: 'round', count: 30 }, { item: 'backpack' }]);

const self = { kind: 'self' } as const;
const page0 = { owner: stashOwner(0), grid: 'loot' } as const;
const clone = (p: Profile): Profile => JSON.parse(JSON.stringify(p)) as Profile;

describe('raidGains', () => {
  const stack = (id: string, count: number) => ({ ...createItem(items, id), count });

  it('prices what was found, not what you brought', () => {
    const kept = [stack('round', 15), { ...stack('round', 30), brought: true as const }];
    expect(raidGains(items, kept)).toEqual([
      { id: 'round', count: 15, price: sellPrice(items, stack('round', 15)) },
    ]);
  });

  it('is empty when nothing found was kept', () => {
    expect(raidGains(items, [])).toEqual([]);
    expect(raidGains(items, [{ ...createItem(items, 'watch'), brought: true }])).toEqual([]);
  });

  it('leaves out what was found in an earlier raid and taken back in (2026-11-11)', () => {
    const vault = createGrid(2, 2);
    addItem(items, vault, { ...createItem(items, 'watch'), found: true });
    const c = { gear: { vault } } as unknown as Character;
    markBrought(c);
    addItem(items, vault, stack('round', 15)); // looted in this raid
    const kept = keptItems(c.gear, false);
    expect(raidGains(items, kept).map((g) => g.id)).toEqual(['round']);
    settleFound(c.gear);
    // Both come out found, with no raid marks left for the stored profile.
    expect(vault.items.map((g) => g.item)).toEqual([
      { ...createItem(items, 'watch'), found: true },
      { ...stack('round', 15), found: true },
    ]);
  });
});

describe('vendors', () => {
  it("sell for an item's value and buy for a share of it, less when worn, more with parts", () => {
    const share = VENDOR.sellShare;
    expect(buyPrice(items, { item: 'round', count: 30 })).toBe(3000);
    expect(sellPrice(items, createItem(items, 'watch'))).toBe(100 * share);
    const vest = createItem(items, 'vest');
    vest.durability = 25;
    expect(sellPrice(items, vest)).toBe(100 * share * 0.5);
    // The rifle with its 30 rounds loaded and a scope on it.
    const rifle = createWeapon(items, 'rifle', [], 'round');
    rifle.attachments!.optic = 'scope';
    expect(sellPrice(items, rifle)).toBe((100 + 100 + 30 * 100) * share);
    // Part by part, for the item details: the gun, the scope, then the rounds.
    expect(sellParts(items, rifle)).toEqual([
      { id: 'rifle', count: 1, price: 100 * share },
      { id: 'scope', count: 1, price: 100 * share },
      { id: rifle.loaded ?? 'round', count: 30, price: 30 * 100 * share },
    ]);
    // Worn armor sells by its wear; a helmet's visor sells with it, by its own.
    const full = createItem(items, 'full-vest');
    full.durability = 20;
    expect(sellPrice(items, full)).toBe(
      Math.floor(sellPrice(items, createItem(items, 'full-vest')) / 2),
    );
    const helmet = createItem(items, 'full-helmet');
    const visor = createItem(items, 'visor');
    const bareHelmet = sellPrice(items, helmet);
    helmet.fitted = visor;
    expect(sellPrice(items, helmet)).toBe(bareHelmet + sellPrice(items, visor));
    // Worn to nothing, armor and visors still sell, for next to nothing.
    for (const id of ['vest', 'full-helmet', 'visor']) {
      const spent = createItem(items, id);
      spent.durability = 0;
      expect(sellPrice(items, spent)).toBe(VENDOR.wornOutPrice);
      expect(cantSell(items, spent)).toBeNull();
    }
    // Money is worth its full value.
    expect(sellPrice(items, createItem(items, 'cash', 250))).toBe(250);
    // A backpack with something in it isn't bought.
    const pack = createItem(items, 'backpack');
    expect(cantSell(items, pack)).toBeNull();
    addItem(items, pack.grid!, createItem(items, 'watch'));
    expect(cantSell(items, pack)).toMatch(/empty/i);
  });

  it('checks offers: items that exist, have a value, fit a stack and are not money', () => {
    const ok = new Map([['shop', vendor]]);
    expect(() => checkVendors(ok, items)).not.toThrow();
    for (const [sells, why] of [
      [[{ item: 'nothing' }], /no item/],
      [[{ item: 'cash' }], /money/],
      [[{ item: 'round', count: 500 }], /stack/],
    ] as const) {
      expect(() => checkVendors(new Map([['shop', shop([...sells])]]), items)).toThrow(why);
    }
  });

  it('buys into the stash page asked for, and refuses without the money or the room', () => {
    const p = profile();
    p.stash.push(createGrid(PROFILE.stash[0], PROFILE.stash[1], true));
    expect(buyOffer(p, items, vendor, 1, 1)).toBeNull();
    expect(p.money).toBe(7000);
    expect(countOf(p.stash[1]!, 'round')).toBe(30);
    expect(buyOffer(p, items, vendor, 0)).toBeNull();
    expect(countOf(p.stash[0]!, 'bandage')).toBe(1);
    expect(p.money).toBe(6900);
    expect(buyOffer(p, items, vendor, 7)).toMatch(/no offer/);

    p.money = 99;
    expect(buyOffer(p, items, vendor, 0)).toMatch(/costs 100/);
    // Every page full of watches: no room, and nothing changes.
    p.money = 10_000;
    for (const page of p.stash) while (addItem(items, page, createItem(items, 'watch')) === 0);
    const before = clone(p);
    expect(buyOffer(p, items, vendor, 2)).toMatch(/no room/);
    expect(p).toEqual(before);
  });

  it('trades a barter for its items in place of money, all or nothing (2026-11-17)', () => {
    const v = shop([{ item: 'backpack', barter: [{ item: 'watch', count: 2 }] }]);
    const p = profile();
    const watches = (q: Profile) => q.stash.reduce((n, g) => n + countOf(g, 'watch'), 0);
    // The kit's stash has one watch: one short.
    expect(watches(p)).toBe(1);
    expect(buyOffer(p, items, v, 0)).toMatch(/not enough watch in your stash/);
    addItem(items, p.stash[0]!, createItem(items, 'watch'));
    expect(buyOffer(p, items, v, 0, 0, 2)).toMatch(/not enough watch in your stash/);
    expect(buyOffer(p, items, v, 0)).toBeNull();
    expect(watches(p)).toBe(0);
    expect(countOf(p.stash[0]!, 'backpack')).toBe(1);
    // No money changes hands, but the trade counts toward the vendor's level at its price.
    expect(p.money).toBe(10_000);
    expect(standingOf(p, 'shop').spent).toBe(buyPrice(items, v.sells[0]!, v));

    // A page full of watches: the two taken don't make room for a backpack, so they stay.
    for (const page of p.stash) while (addItem(items, page, createItem(items, 'watch')) === 0);
    const before = clone(p);
    expect(buyOffer(p, items, v, 0)).toMatch(/no room/);
    expect(p).toEqual(before);
  });

  it('checks barters: real items, each once, not money, a quest item or what it gives', () => {
    const ok = shop([{ item: 'backpack', barter: [{ item: 'watch', count: 2 }] }]);
    expect(() => checkVendors(new Map([['shop', ok]]), items)).not.toThrow();
    for (const [barter, why] of [
      [[{ item: 'nothing', count: 1 }], /no item "nothing"/],
      [[{ item: 'cash', count: 100 }], /takes "cash"/],
      [[{ item: 'backpack', count: 1 }], /twice/],
      [
        [
          { item: 'watch', count: 1 },
          { item: 'watch', count: 1 },
        ],
        /twice/,
      ],
    ] as const) {
      const v = shop([{ item: 'backpack', barter: [...barter] }]);
      expect(() => checkVendors(new Map([['shop', v]]), items)).toThrow(why);
    }
  });

  it('sells a gun empty, with no rounds or attachments, so it sells back for the gun alone', () => {
    const p = profile();
    expect(buyOffer(p, items, shop([{ item: 'rifle' }]), 0)).toBeNull();
    const rifle = p.stash[0]!.items.find((g) => g.item.item === 'rifle')!.item;
    expect(rifle.mag).toBe(0);
    expect(Object.values(rifle.attachments!).every((a) => a === null)).toBe(true);
    expect(sellPrice(items, rifle)).toBe(
      Math.floor(buyPrice(items, { item: 'rifle' }) * VENDOR.sellShare),
    );
  });

  it('sells a gun with the attachments its offer fits, priced in', () => {
    const p = profile();
    const offer = { item: 'rifle', attachments: ['scope'] };
    expect(buyPrice(items, offer)).toBe(100 + 100);
    expect(buyOffer(p, items, shop([offer]), 0)).toBeNull();
    const rifle = p.stash[0]!.items.find((g) => g.item.item === 'rifle')!.item;
    expect(rifle.attachments!.optic).toBe('scope');
    expect(rifle.mag).toBe(0);
    // An attachment that isn't for the gun, or a second one for a slot, is a content error.
    for (const attachments of [['scope', 'scope'], ['round']])
      expect(() =>
        checkVendors(new Map([['shop', shop([{ item: 'rifle', attachments }])]]), items),
      ).toThrow(/doesn't fit/);
  });

  it('sells from a gear slot, a carried grid or the stash; not a full backpack', () => {
    const p = profile();
    const watch = p.stash[0]!.items.findIndex((g) => g.item.item === 'watch');
    expect(sellItems(p, items, [{ ...page0, index: watch, item: 'watch' }])).toBeNull();
    expect(p.money).toBe(10_050);
    expect(countOf(p.stash[0]!, 'watch')).toBe(0);
    // A stale ref sells nothing.
    expect(sellItems(p, items, [{ ...page0, index: 0, item: 'watch' }])).toMatch(/moved/);

    // The rifle in hand: sold with its rounds, and the knife comes out.
    expect(p.gear.hand).toBe('primary1');
    expect(sellItems(p, items, [{ owner: self, slot: 'primary1', item: 'rifle' }])).toBeNull();
    expect(p.money).toBe(10_050 + 50 + 30 * 50);
    expect(p.gear.primary1).toBeNull();
    expect(p.gear.hand).toBe('knife');

    addItem(items, p.gear.backpack!.grid!, createItem(items, 'watch'));
    expect(sellItems(p, items, [{ owner: self, slot: 'backpack', item: 'backpack' }])).toMatch(
      /empty/,
    );
    const inPack = { owner: self, grid: 'backpack', index: 0, item: 'watch' } as const;
    expect(sellItems(p, items, [inPack])).toBeNull();
    expect(sellItems(p, items, [{ owner: self, slot: 'backpack', item: 'backpack' }])).toBeNull();
    expect(p.gear.backpack).toBeNull();
  });

  it('sells several at once, all or none: a backpack with its contents, items from one grid', () => {
    const p = profile();
    const pack = p.gear.backpack!.grid!;
    addItem(items, pack, createItem(items, 'watch'));
    addItem(items, pack, createItem(items, 'watch'));
    const watch = (index: number) =>
      ({ owner: self, grid: 'backpack', index, item: 'watch' }) as const;
    const backpack = { owner: self, slot: 'backpack', item: 'backpack' } as const;
    // The backpack with only one of its watches: refused, nothing sold.
    const before = clone(p);
    expect(sellItems(p, items, [backpack, watch(0)])).toMatch(/empty the backpack/);
    expect(p).toEqual(before);
    expect(sellItems(p, items, [watch(0), watch(0)])).toMatch(/twice/);
    // Both watches and the backpack, the first watch's index going stale as it's removed.
    expect(sellItems(p, items, [watch(0), watch(1), backpack])).toBeNull();
    expect(p.gear.backpack).toBeNull();
    expect(p.money).toBe(10_000 + 2 * 50 + 50);
    expect(sellItems(p, items, [])).toMatch(/nothing/);
  });

  it('deposits the money a raid brings out, from every grid, and leaves the rest', () => {
    const p = profile();
    addItem(items, p.gear.pockets, createItem(items, 'cash', 300));
    addItem(items, p.gear.vault!, createItem(items, 'cash', 1000));
    addItem(items, p.gear.vault!, createItem(items, 'cash', 200));
    addItem(items, p.gear.backpack!.grid!, createItem(items, 'cash', 5));
    expect(depositInto(p, items)).toBe(1505);
    expect(p.money).toBe(11_505);
    expect(countOf(p.gear.vault!, 'cash') + countOf(p.gear.pockets, 'cash')).toBe(0);
    expect(countOf(p.gear.pockets, 'round')).toBe(30);
    p.money = PROFILE.maxMoney - 10;
    addItem(items, p.gear.pockets, createItem(items, 'cash', 300));
    depositInto(p, items);
    expect(p.money).toBe(PROFILE.maxMoney);
  });
});

describe('armored rig wear', () => {
  it("takes only the armor's share off an armored rig's condition", () => {
    const rig = { ...createItem(items, 'plate-rig'), durability: 0 };
    expect(condition(items, rig)).toBeCloseTo(1 - VENDOR.rigArmorShare);
    expect(condition(items, { ...rig, durability: 30 })).toBeCloseTo(1 - VENDOR.rigArmorShare / 2);
    expect(condition(items, { ...rig, durability: 60 })).toBe(1);
  });
});

describe('repairs in the stash', () => {
  it('mend at once with a kit from anywhere, and the server can tell honest ones', () => {
    const p = profile();
    p.gear.bodyArmor!.durability = 5;
    const before = clone(p);
    const s = openStash(p);
    const kitAt = p.stash[0]!.items.findIndex((g) => g.item.item === 'repair-kit');
    const repair = {
      type: 'repair',
      kit: { ...page0, index: kitAt, item: 'repair-kit' },
      armor: { owner: self, slot: 'bodyArmor', item: 'vest' },
    } as const;
    expect(applyStash(s, items, repair)).toBe(true);
    // The vest takes 45 of the kit's 50 points.
    expect(p.gear.bodyArmor!.durability).toBe(50);
    expect(p.stash[0]!.items[kitAt]!.item.left).toBe(5);
    expect(overRepaired(items, before, p)).toBe(false);
    // Full now: nothing to do.
    expect(applyStash(s, items, repair)).toBe(false);
    // Spent: the last 5 points, and the kit is gone.
    p.gear.bodyArmor!.durability = 40;
    expect(applyStash(s, items, repair)).toBe(true);
    expect(p.gear.bodyArmor!.durability).toBe(45);
    expect(countOf(p.stash[0]!, 'repair-kit')).toBe(0);

    // A client that mends armor for free is caught.
    const forged = clone(before);
    forged.gear.bodyArmor!.durability = 50;
    expect(overRepaired(items, before, forged)).toBe(true);
    // And so is one that gives worn armor its max back.
    const worn = clone(before);
    worn.gear.bodyArmor!.max = 40;
    const unworn = clone(worn);
    delete unworn.gear.bodyArmor!.max;
    expect(overRepaired(items, worn, unworn)).toBe(true);
  });
  it("mends armor that isn't worn: on a stash page", () => {
    const p = profile();
    const vest = createItem(items, 'vest');
    vest.durability = 20;
    addItem(items, p.stash[0]!, vest);
    const helmet = createItem(items, 'helmet');
    helmet.durability = 10;
    addItem(items, p.stash[0]!, helmet);
    const plate = createItem(items, 'plate');
    plate.durability = 80;
    addItem(items, p.stash[0]!, plate);
    const before = clone(p);
    const s = openStash(p);
    const at = (item: string) => p.stash[0]!.items.findIndex((g) => g.item.item === item);
    const kit = { ...page0, index: at('repair-kit'), item: 'repair-kit' } as const;
    // The vest on the page takes 30 of the kit's 50 points, at once.
    expect(
      applyStash(s, items, {
        type: 'repair',
        kit,
        armor: { ...page0, index: at('vest'), item: 'vest' },
      }),
    ).toBe(true);
    expect(vest.durability).toBe(50);
    // A vest kit never mends a helmet (ID-13).
    expect(
      applyStash(s, items, {
        type: 'repair',
        kit,
        armor: { ...page0, index: at('helmet'), item: 'helmet' },
      }),
    ).toBe(false);
    expect(helmet.durability).toBe(10);
    // The plate takes the other 20.
    expect(
      applyStash(s, items, {
        type: 'repair',
        kit,
        armor: { ...page0, index: at('plate'), item: 'plate' },
      }),
    ).toBe(true);
    expect(plate.durability).toBe(100);
    expect(countOf(p.stash[0]!, 'repair-kit')).toBe(0);
    expect(overRepaired(items, before, p)).toBe(false);
  });
  it("durability can't be poured from one piece of armor into another (T1)", () => {
    const p = profile();
    const worn = createItem(items, 'vest');
    worn.durability = 10;
    const spare = createItem(items, 'vest');
    spare.durability = 40;
    p.gear.bodyArmor = worn as typeof p.gear.bodyArmor & object;
    addItem(items, p.stash[0]!, spare);
    const before = clone(p);
    const at = p.stash[0]!.items.findIndex((g) => g.item.item === 'vest');
    expect(at).toBeGreaterThanOrEqual(0);
    // Two of the same: the totals are as they were, but one piece was mended for free.
    const poured = clone(before);
    poured.gear.bodyArmor!.durability = 30;
    poured.stash[0]!.items[at]!.item.durability = 20;
    expect(overRepaired(items, before, poured)).toBe(true);
    // Swapping which is worn changes nothing, and neither does wear.
    const swapped = clone(before);
    swapped.gear.bodyArmor!.durability = 40;
    swapped.stash[0]!.items[at]!.item.durability = 10;
    expect(overRepaired(items, before, swapped)).toBe(false);
    const wore = clone(before);
    wore.gear.bodyArmor!.durability = 5;
    expect(overRepaired(items, before, wore)).toBe(false);
    // Nor from a piece that's gone into the one that's left.
    const one = clone(before);
    one.stash[0]!.items.splice(at, 1);
    one.gear.bodyArmor!.durability = 45;
    expect(overRepaired(items, before, one)).toBe(true);
    // Max durability can't be poured either.
    const low = clone(before);
    low.gear.bodyArmor!.max = 30;
    const back = clone(low);
    // The same in all, but the worn piece has more than either had it to give.
    back.gear.bodyArmor!.max = 40;
    back.stash[0]!.items[at]!.item.max = 40;
    expect(overRepaired(items, low, back)).toBe(true);
  });

  it('taking a visor off, or putting it on, mends nothing', () => {
    const p = profile();
    const heavy = createItem(items, 'full-helmet');
    heavy.fitted = createItem(items, 'visor');
    heavy.fitted.durability = 8;
    p.gear.helmet = heavy as typeof p.gear.helmet & object;
    const before = clone(p);
    const s = openStash(p);
    const helmet = { owner: self, slot: 'helmet', item: 'full-helmet' } as const;
    expect(applyStash(s, items, { type: 'unmount', helmet, part: 'visor', to: null })).toBe(true);
    expect(p.gear.helmet!.fitted).toBeUndefined();
    expect(overRepaired(items, before, p)).toBe(false);
    expect(overRepaired(items, p, before)).toBe(false);
    // Mending the visor for free is still caught, on the helmet or off it.
    const forged = clone(before);
    forged.gear.helmet!.fitted!.durability = 20;
    expect(overRepaired(items, before, forged)).toBe(true);
    expect(overRepaired(items, p, forged)).toBe(true);
  });
});

/** A vendor with levels: level 2 needs 0.2 rep and 1,000 spent, 3 more, 4 more still. */
const leveled = (extra: Record<string, unknown> = {}): VendorDef =>
  loadContent(
    VENDOR_FORMAT,
    {
      formatVersion: 2,
      id: 'smith',
      name: 'Smith',
      levels: [
        { rep: 0.2, spent: 1000 },
        { rep: 0.4, spent: 5000 },
        { rep: 0.6, spent: 20_000 },
      ],
      sells: [{ item: 'bandage' }, { item: 'watch', level: 2 }, { item: 'scope', level: 4 }],
      ...extra,
    },
    'smith.json',
  );

describe('vendor levels', () => {
  it('go up with rep and money spent, each needing both and the levels before', () => {
    const v = leveled();
    expect(vendorLevel(v, { rep: 0, spent: 0 })).toBe(1);
    // Money alone, or rep alone, isn't enough.
    expect(vendorLevel(v, { rep: 0, spent: 1_000_000 })).toBe(1);
    expect(vendorLevel(v, { rep: 1, spent: 999 })).toBe(1);
    expect(vendorLevel(v, { rep: 0.2, spent: 1000 })).toBe(2);
    expect(vendorLevel(v, { rep: 0.45, spent: 6000 })).toBe(3);
    expect(vendorLevel(v, { rep: 5, spent: 1e9 })).toBe(4);
  });

  it("won't sell from a vendor the player doesn't know yet", () => {
    const v = { ...vendor, requires: ['intro'] };
    const p = profile();
    expect(vendorKnown(p, v)).toBe(false);
    expect(buyOffer(p, items, v, 0)).toMatch(/don't know/);
    p.quests.intro = { status: 'done' };
    expect(vendorKnown(p, v)).toBe(true);
    expect(buyOffer(p, items, v, 0)).toBeNull();
  });

  it('gate offers, and buying counts toward the next level', () => {
    const v = leveled();
    const p = profile();
    expect(buyOffer(p, items, v, 1)).toMatch(/from level 2/);
    expect(p.money).toBe(10_000);
    // A bandage at 100 a time, ten of them in one go.
    expect(buyOffer(p, items, v, 0, 0, 10)).toBeNull();
    expect(p.money).toBe(9000);
    expect(standingOf(p, 'smith')).toEqual({ rep: 0, spent: 1000 });
    expect(countOf(p.stash[0]!, 'bandage')).toBe(10);
    expect(buyOffer(p, items, v, 0, 0, MAX_BUY + 1)).toMatch(/at a time/);
    // Spent enough, but no rep yet: still level 1. A quest's rep takes it to 2.
    expect(buyOffer(p, items, v, 1)).toMatch(/from level 2/);
    const quest = loadContent(
      QUEST_FORMAT,
      {
        formatVersion: 1,
        id: 'q',
        name: 'Q',
        vendor: 'smith',
        description: 'A job.',
        objectives: [{ id: 'w', type: 'handOver', item: 'watch', count: 1 }],
        rewards: { rep: 0.2 },
      },
      'q.json',
    );
    p.quests.q = { status: 'active', progress: { w: 1 } };
    expect(completeQuest(p, items, quest)).toBeNull();
    expect(standingOf(p, 'smith')).toEqual({ rep: 0.2, spent: 1000 });
    expect(buyOffer(p, items, v, 1)).toBeNull();
  });

  it('mark prices up', () => {
    const v = leveled({ markup: 1.5, sells: [{ item: 'bandage' }] });
    expect(buyPrice(items, v.sells[0]!, v)).toBe(150);
    // A vendor without a pool has all it sells, for anyone, and never restocks.
    expect(vendorStock(v, items, 0, 7, 1)).toEqual([0]);
    expect(nextRestock(v, 0)).toBeNull();
  });

  describe('with a pool', () => {
    const weights = { common: 1, uncommon: 1, rare: 1, epic: 1, legendary: 1 };
    const pooled = (
      levels = [2, 3, 4, 5].map((slots) => ({ slots, weights })),
      db: ItemDb = items,
    ): VendorDef => {
      const v = leveled({ markup: 1.5, pool: { hours: 2, levels }, sells: [] });
      stockPools(new Map([[v.id, v]]), db);
      checkVendors(new Map([[v.id, v]]), db);
      return v;
    };
    const t = Date.UTC(2026, 10, 6, 12, 30);

    it('offers every item a shop may sell, a round as a full stack', () => {
      const v = pooled();
      const sold = new Set(v.sells.map((o) => o.item));
      for (const def of items.values()) expect(sold.has(def.id)).toBe(inPool(def));
      for (const o of v.sells) {
        const def = items.get(o.item)!;
        expect(def.type).not.toBe('key');
        expect(def.type).not.toBe('quest');
        expect(poolRarity(def)).not.toBe('mythic');
        expect(o.count ?? 1).toBe(def.type === 'ammo' ? stackSize(def) : 1);
      }
      // Filled again, it's the same; offers of its own and a pool don't mix.
      const before = v.sells.length;
      stockPools(new Map([[v.id, v]]), items);
      expect(v.sells).toHaveLength(before);
      const own = leveled({ pool: v.pool, sells: [{ item: 'bandage' }] });
      expect(() => stockPools(new Map([[own.id, own]]), items)).toThrow(/offers of its own/);
    });

    it('draws a few for each player, new each time, more of them at a higher level', () => {
      const v = pooled();
      const mine = vendorStock(v, items, t, 1, 1);
      expect(mine).toHaveLength(2);
      expect(new Set(mine).size).toBe(2);
      expect(vendorStock(v, items, t + 60 * 60_000, 1, 1)).toEqual(mine);
      expect(nextRestock(v, t)).toBe(Date.UTC(2026, 10, 6, 14));
      expect(vendorStock(v, items, t, 1, 4)).toHaveLength(5);
      // Over a day the draws change, and other players get other ones.
      const seen = new Set<string>();
      for (let h = 0; h < 24; h += 2)
        seen.add(vendorStock(v, items, t + h * 3_600_000, 1, 1).join());
      expect(seen.size).toBeGreaterThan(3);
      const others = new Set<string>();
      for (let who = 0; who < 12; who++) others.add(vendorStock(v, items, t, who, 1).join());
      expect(others.size).toBeGreaterThan(3);
    });

    it("draws by the level's weights", () => {
      const none = { common: 0, uncommon: 0, rare: 0, epic: 0, legendary: 0 };
      const low = { slots: 1, weights: { ...none, common: 1 } };
      // The test items are all common: a rarer watch, and a mythic one no pool offers.
      const watch = items.get('watch')!;
      const db: ItemDb = new Map([
        ...items,
        ['gem', { ...watch, id: 'gem', rarity: 'uncommon' }],
        ['relic', { ...watch, id: 'relic', rarity: 'mythic' }],
      ]);
      const high = { slots: 1, weights: { ...none, common: 1, uncommon: 99 } };
      const v = pooled([low, low, low, high], db);
      expect(v.sells.some((o) => o.item === 'relic')).toBe(false);
      const rarity = (level: number, who: number): string =>
        poolRarity(db.get(v.sells[vendorStock(v, db, t, who, level)[0]!]!.item)!);
      let uncommon = 0;
      for (let who = 0; who < 200; who++) {
        expect(rarity(1, who)).toBe('common');
        if (rarity(4, who) === 'uncommon') uncommon++;
      }
      expect(uncommon).toBeGreaterThan(180);
      // A level can't draw more than there is of the rarities it draws.
      expect(() => pooled([low, low, low, { slots: 9999, weights }])).toThrow(/level 4 draws/);
    });

    it('sells each of a draw once, to the player it was drawn for', () => {
      const v = pooled();
      const p = profile();
      p.money = 10_000_000;
      const [a, b] = vendorStock(v, items, t, 1, 1) as [number, number];
      const gone = v.sells.findIndex((_, i) => i !== a && i !== b);
      expect(buyOffer(p, items, v, gone, 0, 1, t, 1)).toMatch(/stock has changed/);
      expect(buyOffer(p, items, v, a, 0, 2, t, 1)).toMatch(/one of each/);
      expect(buyOffer(p, items, v, a, 0, 1, t, 1)).toBeNull();
      expect(boughtNow(v, standingOf(p, v.id), t)).toEqual([v.sells[a]!.item]);
      expect(buyOffer(p, items, v, a, 0, 1, t, 1)).toMatch(/only one/);
      expect(buyOffer(p, items, v, b, 0, 1, t, 1)).toBeNull();
      expect(standingOf(p, v.id).bought?.items).toHaveLength(2);
      // The next draw starts clean, and the profile with its record is still a valid one.
      expect(boughtNow(v, standingOf(p, v.id), t + 2 * 3_600_000)).toEqual([]);
      expect(() => loadContent(PROFILE_FORMAT, JSON.parse(JSON.stringify(p)), 'p')).not.toThrow();
    });

    it('gives each account a number of its own', () => {
      expect(shopperSeed('a1')).toBe(shopperSeed('a1'));
      expect(shopperSeed('a1')).not.toBe(shopperSeed('a2'));
    });
  });

  it('refuses levels that need less than the one before', () => {
    const bad = leveled({
      levels: [
        { rep: 0.2, spent: 1000 },
        { rep: 0.1, spent: 5000 },
        { rep: 0.6, spent: 20_000 },
      ],
    });
    expect(() => checkVendors(new Map([['smith', bad]]), items)).toThrow(/needs less/);
  });
});

describe('wear (ID-7: Equip and Swap)', () => {
  const put = (p: Profile, id: string): void => {
    expect(addItem(items, p.stash[0]!, createItem(items, id))).toBe(0);
  };
  const ref = (p: Profile, id: string) => ({
    ...page0,
    index: p.stash[0]!.items.findIndex((g) => g.item.item === id),
    item: id,
  });

  it('swaps the worn piece into the stash, and takes off a rig bulky armor shuts out', () => {
    const p = profile();
    p.gear.rig = createItem(items, 'rig') as typeof p.gear.rig;
    // The rig goes in rolled up and empty, what was in it beside it (ID-8).
    addItem(items, p.gear.rig!.grid, createItem(items, 'bandage'));
    const bandages = countOf(p.stash[0]!, 'bandage');
    put(p, 'bulky-vest');
    const s = openStash(p);
    expect(canWear(s.sim, s.player, items, ref(p, 'bulky-vest'), 'bodyArmor')).toBe(true);
    expect(
      applyStash(s, items, { type: 'wear', from: ref(p, 'bulky-vest'), slot: 'bodyArmor' }),
    ).toBe(true);
    expect(p.gear.bodyArmor!.item).toBe('bulky-vest');
    expect(p.gear.rig).toBeNull();
    expect(countOf(p.stash[0]!, 'vest')).toBe(1);
    expect(countOf(p.stash[0]!, 'rig')).toBe(1);
    expect(countOf(p.stash[0]!, 'bandage')).toBe(bandages + 1);
    expect(p.stash[0]!.items.find((g) => g.item.item === 'rig')!.item.grid!.items).toEqual([]);
  });

  it('is all or nothing: refused with no room in the stash for what comes off', () => {
    // The worn vest and the rig both come off, into only the cells the new one leaves.
    const p = profile();
    p.gear.rig = createItem(items, 'rig') as typeof p.gear.rig;
    p.stash[0]!.items = [];
    put(p, 'bulky-vest');
    // Fill every other cell of the page.
    while (addItem(items, p.stash[0]!, createItem(items, 'watch')) === 0);
    p.stash = [p.stash[0]!];
    const before = clone(p);
    const s = openStash(p);
    expect(canWear(s.sim, s.player, items, ref(p, 'bulky-vest'), 'bodyArmor')).toBe(false);
    expect(
      applyStash(s, items, { type: 'wear', from: ref(p, 'bulky-vest'), slot: 'bodyArmor' }),
    ).toBe(false);
    expect(p).toEqual(before);
  });

  it('swaps a backpack: what was in the old one goes into the new one first (ID-9)', () => {
    const p = profile();
    p.gear.backpack = createItem(items, 'day-pack') as typeof p.gear.backpack;
    addItem(items, p.gear.backpack!.grid, createItem(items, 'watch'));
    put(p, 'backpack');
    const watches = countOf(p.stash[0]!, 'watch');
    const s = openStash(p);
    expect(canWear(s.sim, s.player, items, ref(p, 'backpack'), 'backpack')).toBe(true);
    expect(applyStash(s, items, { type: 'wear', from: ref(p, 'backpack'), slot: 'backpack' })).toBe(
      true,
    );
    expect(p.gear.backpack!.item).toBe('backpack');
    expect(countOf(p.gear.backpack!.grid, 'watch')).toBe(1);
    expect(countOf(p.stash[0]!, 'watch')).toBe(watches);
    expect(p.stash[0]!.items.find((g) => g.item.item === 'day-pack')!.item.grid!.items).toEqual([]);
  });

  it('can take a worn bag off only with room in the stash for it and what it holds', () => {
    const p = profile();
    p.gear.backpack = createItem(items, 'backpack') as typeof p.gear.backpack;
    p.stash = [p.stash[0]!];
    const page = p.stash[0]!;
    page.items = [];
    while (addItem(items, page, createItem(items, 'watch')) === 0);
    const can = (): boolean => {
      const s = openStash(p);
      return canTakeOff(s.sim, s.player, items, 'backpack');
    };
    expect(can()).toBe(false);
    // Free cells from the top until the empty pack, rolled, just fits.
    while (!can()) page.items.shift();
    // Something inside it then needs a cell more.
    addItem(items, p.gear.backpack!.grid, createItem(items, 'watch'));
    expect(can()).toBe(false);
  });
});
