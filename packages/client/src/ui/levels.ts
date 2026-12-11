import type { ItemDef, Rarity } from '@mes/shared';

/** Ammo and armor levels 1–6 (design.md → Damage): gray, green, blue, purple, gold, red. */
export const LEVEL_COLORS = ['#8d8f91', '#5c9a4a', '#4677b3', '#8a56b3', '#c99a2e', '#b8423a'];

/** An item's ammo or armor level (an armored rig's too), or null for items without one. */
export function levelOf(def: ItemDef): number | null {
  if (def.type === 'ammo' || def.type === 'armor') return def.level;
  return def.type === 'container' ? (def.armor?.level ?? null) : null;
}

export function levelColor(level: number): string {
  return LEVEL_COLORS[level - 1] ?? LEVEL_COLORS[0]!;
}

/** Gray, green, blue, purple, gold and red (design.md → Item tiles). */
export const RARITY_COLORS: Record<Rarity, string> = {
  common: '#6f767d',
  uncommon: '#5c9a4a',
  rare: '#3d6fb0',
  epic: '#7d4fb3',
  legendary: '#c0962e',
  mythic: '#b8423a',
};

/** An item's color, by its rarity. */
export function colorOf(def: ItemDef): string {
  return RARITY_COLORS[def.rarity];
}

/** What an item's tile says: its short name, or its name (2026-11-06). */
export function tileName(def: ItemDef): string {
  return def.shortName ?? def.name;
}
