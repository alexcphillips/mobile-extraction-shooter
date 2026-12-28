import {
  itemDef,
  offerLevel,
  type AttachmentKind,
  type ItemDb,
  type ItemDef,
  type VendorDef,
  type WeaponClass,
} from '@mes/shared';

/*
 * How a vendor's shop is laid out (vendors-page.tsx): its offers as goods, one per item
 * however many ways there are to pay, and the goods on shelves by kind, so a vendor with
 * hundreds of offers reads as a few short lists.
 */

/** One card in the shop: an item, and the offers (by index) that sell it, cash and barter. */
export interface Good {
  item: string;
  /** The vendor level it's sold from. */
  level: number;
  cash: number | null;
  barter: number | null;
}

/** A kind of goods: a heading in the shop and a chip in its filter. */
export interface Shelf {
  id: string;
  label: string;
  /** What the hub's card calls it, where several shelves share one name ("armor"). */
  short: string;
}

const PART_NAMES: Record<AttachmentKind, string> = {
  optic: 'Optics',
  offsetOptic: 'Offset optics',
  muzzle: 'Muzzles',
  barrel: 'Barrels',
  foregrip: 'Foregrips',
  rail: 'Rail devices',
  grip: 'Grips',
  magazine: 'Magazines',
  stock: 'Stocks',
};

const shelf = (id: string, label: string, short = label.toLowerCase()): Shelf => ({
  id,
  label,
  short,
});

const partShelf = (k: AttachmentKind): Shelf => shelf(`part-${k}`, PART_NAMES[k], 'attachments');

/** Which shelf an item goes on. */
export function shelfOf(def: ItemDef): Shelf {
  switch (def.type) {
    case 'weapon':
      return shelf('gun', 'Guns');
    case 'attachment':
      return partShelf(def.slot);
    case 'ammo':
      return shelf('ammo', 'Ammo');
    case 'grenade':
      return shelf('grenade', 'Grenades');
    case 'armor':
      return def.slot === 'helmet'
        ? shelf('helmet', 'Helmets', 'armor')
        : shelf('body', 'Body armor', 'armor');
    case 'container':
      return def.slot === 'backpack' ? shelf('backpack', 'Backpacks') : shelf('rig', 'Rigs');
    case 'headset':
      return shelf('headset', 'Headsets', 'headgear');
    case 'visor':
      return shelf('visor', 'Visors', 'headgear');
    case 'nightVision':
      return shelf('nightVision', 'Night vision', 'headgear');
    case 'repair':
      return shelf('repair', 'Repair kits');
    case 'med':
      return shelf('med', 'Meds');
    case 'key':
      return shelf('key', 'Keys');
    case 'loot':
    case 'quest':
      return shelf('loot', 'Loot');
  }
}

/** Guns on their shelf, small to big. */
const CLASS_ORDER: readonly WeaponClass[] = [
  'pistol',
  'smg',
  'shotgun',
  'assault',
  'dmr',
  'sniper',
  'lmg',
  'special',
];

/** What stays together on a shelf: guns of a class, a caliber's rounds. Sorts as text. */
export function clusterOf(def: ItemDef): string {
  if (def.type === 'weapon') return String(CLASS_ORDER.indexOf(def.class ?? 'special'));
  return def.type === 'ammo' ? def.caliber : '';
}

/**
 * A vendor's offers as goods, in the vendor's order. An item sold for cash and by barter
 * from the same level, fitted the same, is one good; anything else keeps a card of its own.
 */
export function goodsOf(vendor: VendorDef, offers: readonly number[]): Good[] {
  const goods: Good[] = [];
  const byKey = new Map<string, Good>();
  for (const i of offers) {
    const o = vendor.sells[i]!;
    const way = o.barter ? 'barter' : 'cash';
    const key = JSON.stringify([o.item, offerLevel(o), o.attachments ?? []]);
    const same = byKey.get(key);
    if (same && same[way] === null) {
      same[way] = i;
      continue;
    }
    const good: Good = { item: o.item, level: offerLevel(o), cash: null, barter: null };
    good[way] = i;
    goods.push(good);
    if (!same) byKey.set(key, good);
  }
  return goods;
}

/** The offer a good's card draws: the cash one where there is one. */
export const mainOffer = (good: Good): number => (good.cash ?? good.barter)!;

/** Goods on their shelves, the shelves in the order the vendor first sells from them. */
export function shelve(items: ItemDb, goods: readonly Good[]): { shelf: Shelf; goods: Good[] }[] {
  const out = new Map<string, { shelf: Shelf; goods: Good[] }>();
  for (const g of goods) {
    const s = shelfOf(itemDef(items, g.item));
    const on = out.get(s.id);
    if (on) on.goods.push(g);
    else out.set(s.id, { shelf: s, goods: [g] });
  }
  return [...out.values()];
}

/** What a vendor sells in a few words, for its card on the hub: "Guns, ammo, grenades". */
export function sellsLine(items: ItemDb, vendor: VendorDef): string {
  // A pool vendor could have anything.
  if (vendor.pool) return 'A bit of everything';
  const names = new Set(vendor.sells.map((o) => shelfOf(itemDef(items, o.item)).short));
  const line = [...names].join(', ');
  return line.charAt(0).toUpperCase() + line.slice(1);
}
