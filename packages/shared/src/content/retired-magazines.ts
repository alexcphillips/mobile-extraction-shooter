/*
 * The magazine items removed when guns started feeding from loose rounds (roadmap ID-10,
 * the user's call: features/reloading.md). Each is a gun's own magazine now, part of the
 * gun and never an item. Frozen here, as their prices and the guns may change later: the
 * profile's migration 26 turns stored ones into money and the rounds in them back into
 * loose rounds, all through one Mail message.
 */

export interface RetiredMagazine {
  name: string;
  /** What a vendor paid for one, new. */
  price: number;
}

export const RETIRED_MAGAZINES: Readonly<Record<string, RetiredMagazine>> = {
  'aa-12-mag': { name: 'AA-12 8-round magazine', price: 1250 },
  'ak-74m-mag': { name: 'AK-74M 30-round magazine', price: 1250 },
  'akm-mag': { name: 'AKM 30-round magazine', price: 1250 },
  'aks-74u-mag': { name: 'AKS-74U 30-round magazine', price: 1250 },
  'as-val-mag': { name: 'AS VAL 20-round magazine', price: 1250 },
  'aug-a3-mag': { name: 'AUG A3 30-round magazine', price: 1250 },
  'awm-mag': { name: 'AWM 5-round magazine', price: 1250 },
  'desert-eagle-mag': { name: 'Desert Eagle 9-round magazine', price: 1300 },
  'five-seven-mag': { name: 'Five-seveN 20-round magazine', price: 1000 },
  'g18c-mag': { name: 'Glock 17-round magazine', price: 750 },
  'g3-mag': { name: 'G3 20-round magazine', price: 1250 },
  'k10-mag': { name: 'K10 25-round magazine', price: 1250 },
  'm1911-mag': { name: 'M1911A1 7-round magazine', price: 750 },
  'm250-mag': { name: 'M250 125-round box', price: 3000 },
  'm416-mag': { name: 'M416 30-round magazine', price: 1250 },
  'm9a3-mag': { name: 'M9A3 17-round magazine', price: 750 },
  'mag-stanag-20': { name: 'STANAG 20-round magazine', price: 750 },
  'mcx-spear-mag': { name: 'MCX-SPEAR 20-round magazine', price: 1250 },
  'mp5-mag': { name: 'MP5-N 30-round magazine', price: 1250 },
  'mp7-mag': { name: 'MP7 30-round magazine', price: 1250 },
  'mpx-mag': { name: 'MPX 30-round magazine', price: 1250 },
  'p226-mag': { name: 'P226 15-round magazine', price: 750 },
  'p90-mag': { name: 'P90 50-round magazine', price: 1600 },
  'pkm-mag': { name: 'PKM 100-round box', price: 3000 },
  'r93-mag': { name: 'R93 10-round magazine', price: 1250 },
  'rpk-16-mag': { name: 'RPK-16 45-round magazine', price: 1250 },
  'saiga-12-mag': { name: 'Saiga-12 5-round magazine', price: 1250 },
  'scar-h-mag': { name: 'SCAR-H 20-round magazine', price: 1250 },
  'sv-98-mag': { name: 'SV-98 10-round magazine', price: 1250 },
  'svt-mag': { name: 'SVT-40 10-round magazine', price: 800 },
  'ump45-mag': { name: 'UMP 45 25-round magazine', price: 1250 },
  'uzi-mag': { name: 'Uzi 32-round magazine', price: 900 },
  'uzi-pro-mag': { name: 'Uzi Pro 20-round magazine', price: 1100 },
  'vss-mag': { name: 'VSS 10-round magazine', price: 900 },
};

/** Each magazine-fed gun's own magazine at format 27: one with none fitted gets it back. */
export const OWN_MAGAZINES_27: Readonly<Record<string, string>> = {
  'aa-12': 'aa-12-mag',
  adar: 'mag-stanag-20',
  'ak-74m': 'ak-74m-mag',
  akm: 'akm-mag',
  'aks-74u': 'aks-74u-mag',
  'as-val': 'as-val-mag',
  'aug-a3': 'aug-a3-mag',
  awm: 'awm-mag',
  'desert-eagle': 'desert-eagle-mag',
  'five-seven': 'five-seven-mag',
  g18c: 'g18c-mag',
  g3: 'g3-mag',
  'glock-17': 'g18c-mag',
  k10: 'k10-mag',
  m1911a1: 'm1911-mag',
  m250: 'm250-mag',
  m416: 'm416-mag',
  m9a3: 'm9a3-mag',
  'mcx-spear': 'mcx-spear-mag',
  mp5: 'mp5-mag',
  mp7: 'mp7-mag',
  mpx: 'mpx-mag',
  p226: 'p226-mag',
  p90: 'p90-mag',
  pkm: 'pkm-mag',
  r93: 'r93-mag',
  'rpk-16': 'rpk-16-mag',
  'saiga-12': 'saiga-12-mag',
  'scar-h': 'scar-h-mag',
  'sv-98': 'sv-98-mag',
  'svt-40': 'svt-mag',
  ump45: 'ump45-mag',
  'uzi-pro': 'uzi-pro-mag',
  uzi: 'uzi-mag',
  vss: 'vss-mag',
};

export const isRetiredMagazine = (id: unknown): boolean =>
  typeof id === 'string' && Object.hasOwn(RETIRED_MAGAZINES, id);

/** What migration 26 gives back: rounds by their item id, and magazines sold by id. */
export interface MagazineRefund {
  rounds: Map<string, number>;
  sold: Map<string, number>;
}

/**
 * The Mail message for magazines gone: what they sold for, with their rounds attached.
 * `partOfGun`: why, as of format 29 (a gun's own magazine is part of it), not format 27.
 */
export function magazineMail(r: MagazineRefund, at: number, partOfGun = false) {
  const parts: string[] = [];
  let money = 0;
  const list = [...r.sold]
    .map(([id, n]) => {
      const m = RETIRED_MAGAZINES[id]!;
      money += m.price * n;
      const price = '$' + m.price.toLocaleString('en-US');
      return `${n > 1 ? `${n} × ` : ''}${m.name} (${price})`;
    })
    .join(', ');
  if (list)
    parts.push(
      partOfGun
        ? `the vendors bought the loose ones you had: ${list}`
        : `the vendors bought your magazines: ${list}`,
    );
  const n = [...r.rounds.values()].reduce((a, b) => a + b, 0);
  if (n) parts.push(`the ${n} rounds that were in them are attached`);
  return {
    at,
    title: partOfGun ? 'Magazines are part of the gun' : 'Magazines are gone',
    text: partOfGun
      ? `A gun's standard magazine is part of the gun now, not an item, so ${parts.join(', and ')}.`
      : `Guns now load straight from the rounds you carry, so ${parts.join(', and ')}.`,
    items: [...r.rounds].map(([item, count]) => ({ item, count })),
    money,
  };
}
