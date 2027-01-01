// What an attachment is worth, from what it does (features/weapon-stats.md → A part's price
// follows its strength): its points weighed into one strength, and the strength into a price. Optics and
// magazines are priced by hand: their zoom and rounds aren't points.

/** What one point is worth, recoil on both axes as two. Suppression and a light are priced flat, below. */
const WEIGHT = {
  recoilUp: -1,
  recoilSide: -1,
  handling: 0.85,
  stability: 0.25,
  hipFire: 0.35,
  accuracy: 0.4,
  range: 0.4,
  loudness: -0.4,
};
/** On a shotgun accuracy tightens the pellets, which a player feels at any range. */
const SHOTGUN_ACCURACY = 0.8;
/** Guns a shotgun barrel can name one by one. */
const SHOTGUNS = ['mp-133', 'saiga-12', 'aa-12'];
/** Points on one stat count for more the more of them a part has: the best of a kind is dear. */
const PEAK = 1.25;
/** What a part takes away comes off at this share: a player picks a build that can spare it. */
const COST = 0.6;
/** Loudness cut by this much is a suppressor, worth this strength whatever the exact cut. */
const SUPPRESSED = -20;
const SUPPRESSION = 10.5;
/** A flashlight lights and dazzles, which are no points: worth this strength (flashlights.md). */
const LIGHT = 5.2;
/** Extra rounds a barrel brings, each. */
const ROUND = 1;
/** Price = BASE × strength ^ CURVE, no less than FLOOR. */
const BASE = 330;
const CURVE = 1.6;
const FLOOR = 1500;

/** The slots priced by strength. */
export const PRICED_SLOTS = ['muzzle', 'barrel', 'stock', 'foregrip', 'grip', 'rail'];

const forShotguns = (d) =>
  d.classes
    ? d.classes.every((c) => c === 'shotgun')
    : !!d.weapons?.every((w) => SHOTGUNS.includes(w));

/** A part's strength: what its points give, less a share of what they cost. */
export function partStrength(def) {
  let s = def.model?.light ? LIGHT : 0;
  for (const [stat, pts] of Object.entries(def.mods ?? {})) {
    if (stat === 'magazine') s += pts * ROUND;
    else if (stat === 'loudness' && pts <= SUPPRESSED) s += SUPPRESSION;
    else if (WEIGHT[stat] !== undefined) {
      const w = stat === 'accuracy' && forShotguns(def) ? SHOTGUN_ACCURACY : WEIGHT[stat];
      const good = w * pts;
      // A kit fills two slots, so it's weighed as two parts sharing its points.
      const n = def.model?.foregrip ? 2 : 1;
      s += good > 0 ? n * Math.abs(w) * Math.abs(pts / n) ** PEAK : COST * good;
    }
  }
  return Math.max(0, s);
}

/** What a part should cost, rounded as prices are: to 100 under 10,000, else to 500. */
export function partValue(def) {
  const v = Math.max(FLOOR, BASE * partStrength(def) ** CURVE);
  const step = v < 10_000 ? 100 : 500;
  return Math.round(v / step) * step;
}

/**
 * The vendor level a part is sold from, by its price. Level 1 is a chosen few, one basic part
 * a slot (features/vendors-and-quests.md), so this never answers 1.
 */
export const partLevel = (value) => (value < 8_000 ? 2 : value < 19_000 ? 3 : 4);
