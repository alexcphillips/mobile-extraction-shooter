import type { Gear } from './gear';

/**
 * The knife every player has in a raid. It isn't an item (the user's call, 2026-12-24):
 * nothing holds one, so no list of items (the market, the stash, the admin board, a raid's
 * results) can show it, and it can't be dropped, sold, looted or lost. It's only a hand:
 * Gear.hand is 'knife' while it's out. Enemies never take it out. Its model is the client's
 * (render/player-models.ts).
 */
export const KNIFE = {
  /** Damage to the chest; other zones multiply it, as for ammo. */
  damage: 40,
  /** Its penetration level, as for ammo. */
  level: 1,
  /** Armor durability lost per hit, as for ammo. */
  armorDamage: 5,
  /** Chance that a hit which gets through starts bleeding. */
  bleedChance: 0.3,
  /** Seconds from one swing to the next. */
  swingTime: 0.5,
  /** How far it reaches from the eye (m). */
  reach: 1.5,
  /** Taking it out: from switching to it until it can swing (s). */
  drawTime: 0.3,
} as const;

/** What a kill or a hit with the knife names as its weapon, where a gun's names its item. */
export const KNIFE_ID = 'knife';

/** With the slot in hand emptied (sold, stored, listed), the knife is in hand instead. */
export function settleHand(gear: Gear): void {
  if (gear.hand !== 'knife' && !gear[gear.hand]) gear.hand = 'knife';
}
