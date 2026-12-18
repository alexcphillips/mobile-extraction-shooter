/*
 * The armor plates removed with plate slots (roadmap ID-6, the user's call: armor is one
 * piece). Frozen here, as their content files are gone: the item format's migration 13
 * folds a carrier's plates into it, and the profile's migration 24 turns loose plates into
 * money and a carrier's fitted plates into its durability.
 */

export interface RetiredPlate {
  name: string;
  level: number;
  durability: number;
  weight: number;
  value: number;
}

export const RETIRED_PLATES: Readonly<Record<string, RetiredPlate>> = {
  'ceramic-plate-4': {
    name: 'Ceramic plate IV',
    level: 4,
    durability: 40,
    weight: 2.5,
    value: 16000,
  },
  'ceramic-plate-5': { name: 'Ceramic plate V', level: 5, durability: 45, weight: 3, value: 24000 },
  'ceramic-plate-6': {
    name: 'Ceramic plate VI',
    level: 6,
    durability: 55,
    weight: 3.5,
    value: 34000,
  },
  'pe-plate-3': {
    name: 'Polyethylene plate III',
    level: 3,
    durability: 55,
    weight: 1.5,
    value: 12000,
  },
  'steel-plate-3': { name: 'Steel plate III', level: 3, durability: 80, weight: 3.5, value: 9000 },
  'steel-plate-4': { name: 'Steel plate IV', level: 4, durability: 80, weight: 4.5, value: 17000 },
};

/** The share of a plate's value a vendor paid for it new (VENDOR.sellShare when plates went). */
export const RETIRED_PLATE_SELL_SHARE = 0.5;

/** What a vendor paid for a plate at `durability` left, as vendors priced it then. */
export function retiredPlatePrice(id: string, durability: number | undefined): number {
  const p = RETIRED_PLATES[id]!;
  const condition = Math.min(1, (durability ?? p.durability) / p.durability);
  return Math.floor(p.value * RETIRED_PLATE_SELL_SHARE * condition);
}

/** Each carrier's durability when plates went, for its fitted plates' share (frozen). */
const CARRIERS: Readonly<Record<string, number>> = {
  'armored-chest-rig': 55,
  'assault-armor': 130,
  'heavy-plate-carrier': 110,
  'kite-lv-carrier': 65,
  'plate-carrier': 80,
  'reaper-assault-rig': 60,
  'tactical-vest': 65,
  'talon-plate-rig': 45,
  'vanguard-carrier': 120,
  'warlord-heavy-rig': 70,
};

/** A stored item as plates left it: its id, count, durability and maybe its plates. */
export interface PlatedItem {
  item: string;
  count: number;
  durability?: number;
  max?: number;
  plates?: Record<string, PlatedItem | undefined>;
}

/** One plate gone, and what a vendor paid for it. */
export interface PlateRefund {
  name: string;
  price: number;
}

export const isRetiredPlate = (id: unknown): boolean =>
  typeof id === 'string' && Object.hasOwn(RETIRED_PLATES, id);

/**
 * Folds a carrier's plates into it, in place: it keeps the average share of durability left
 * in the plates fitted (none fitted: zero, to repair) of its own max. Anything else passes.
 */
export function foldPlates(item: PlatedItem): void {
  const own = CARRIERS[item.item];
  if (own === undefined) return;
  const fitted = Object.values(item.plates ?? {}).filter((p): p is PlatedItem => !!p);
  const share = fitted.length
    ? fitted.reduce((n, p) => {
        const full = RETIRED_PLATES[p.item]?.durability ?? 1;
        return n + Math.min(1, (p.durability ?? full) / full);
      }, 0) / fitted.length
    : 0;
  item.durability = Math.round(share * (item.max ?? own) * 100) / 100;
  Reflect.deleteProperty(item, 'plates');
}

/** A loose plate stack's refunds, one per plate, by its durability. */
export function plateRefunds(item: PlatedItem): PlateRefund[] {
  const name = RETIRED_PLATES[item.item]!.name;
  const price = retiredPlatePrice(item.item, item.durability);
  return Array.from({ length: item.count }, () => ({ name, price }));
}

/** The Mail message for plates turned to money: "2 × Ceramic plate IV ($8,000), …". */
export function plateMail(refunds: readonly PlateRefund[], at: number) {
  const lines = new Map<string, number>();
  for (const r of refunds) {
    const key = `${r.name} ($${r.price.toLocaleString('en-US')})`;
    lines.set(key, (lines.get(key) ?? 0) + 1);
  }
  const list = [...lines].map(([k, n]) => (n > 1 ? `${n} × ${k}` : k)).join(', ');
  return {
    at,
    title: 'Armor plates are gone',
    text: `Armor no longer takes plates, so the vendors bought yours: ${list}.`,
    money: refunds.reduce((n, r) => n + r.price, 0),
  };
}
