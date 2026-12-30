/*
 * The visor items removed when a face shield or mask became part of some helmets' looks (the
 * user's call: features/item-details/armor.md → Decisions). Frozen here, as the helmets may
 * change later: the profile's migration 35 turns stored visors into money through one Mail
 * message (profile.ts → retireVisors), and the market does the same for listed ones.
 */

export interface RetiredVisor {
  name: string;
  value: number;
  durability: number;
}

export const RETIRED_VISORS: Readonly<Record<string, RetiredVisor>> = {
  'anvil-faceplate': { name: 'Anvil faceplate', value: 40000, durability: 45 },
  'clearguard-riot-visor': { name: 'Clearguard riot visor', value: 6000, durability: 18 },
  'face-shield': { name: 'Ballistic face shield', value: 15000, durability: 25 },
  'heavy-visor': { name: 'Heavy visor', value: 28000, durability: 35 },
};

/** The share of its value a vendor paid for a visor, by its condition. */
const RETIRED_VISOR_SELL_SHARE = 0.5;

/**
 * The helmets that took on a face shield or mask, and what their durability grew by then: a
 * stored one keeps its share of its max.
 */
export const HELMETS_GROWN: Readonly<Record<string, readonly [was: number, now: number]>> = {
  'basalt-mk2-helmet': [66, 72],
  'heavy-helmet': [60, 66],
  'riot-helmet': [30, 34],
  'sentry-sealed': [42, 47],
};

/** One visor gone, and what a vendor paid for it. */
export interface VisorRefund {
  name: string;
  price: number;
}

export const isRetiredVisor = (id: unknown): id is string =>
  typeof id === 'string' && Object.hasOwn(RETIRED_VISORS, id);

/** A visor's refund by the durability it has left (new if it isn't known). */
export function visorRefund(id: string, durability?: unknown): VisorRefund {
  const v = RETIRED_VISORS[id]!;
  const left = typeof durability === 'number' ? durability : v.durability;
  const condition = Math.max(0, Math.min(1, left / v.durability));
  return {
    name: v.name,
    price: Math.max(1, Math.floor(v.value * RETIRED_VISOR_SELL_SHARE * condition)),
  };
}

/** The Mail message for visors turned to money: "2 × Heavy visor ($14,000), …". */
export function visorMail(refunds: readonly VisorRefund[], at: number) {
  const lines = new Map<string, number>();
  for (const r of refunds) {
    const key = `${r.name} ($${r.price.toLocaleString('en-US')})`;
    lines.set(key, (lines.get(key) ?? 0) + 1);
  }
  const list = [...lines].map(([k, n]) => (n > 1 ? `${n} × ${k}` : k)).join(', ');
  return {
    at,
    title: 'Visors are part of the helmet',
    text: `Some helmets now come with a face shield or mask built in, and are a little tougher for it. Visors are no longer separate, so the vendors bought yours: ${list}.`,
    money: refunds.reduce((n, r) => n + r.price, 0),
  };
}
