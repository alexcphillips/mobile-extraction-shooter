import type { AttachmentKind, ItemDef } from '@mes/shared';

/** What each kind of attachment is called in its details. */
const KIND_NAMES: Record<AttachmentKind, string> = {
  optic: 'Optic',
  offsetOptic: 'Offset optic',
  muzzle: 'Muzzle device',
  barrel: 'Barrel',
  foregrip: 'Foregrip',
  rail: 'Rail device',
  grip: 'Grip',
  magazine: 'Magazine',
  stock: 'Stock',
};

/** What an item is, for the top block: a loot item's category, else its kind. */
export function kindOf(def: ItemDef): string {
  switch (def.type) {
    case 'weapon':
      return 'Gun';
    case 'ammo':
      return 'Ammo';
    case 'armor':
      return def.slot === 'helmet' ? 'Helmet' : 'Body armor';
    case 'attachment':
      return KIND_NAMES[def.slot];
    case 'med':
      return 'Medical';
    case 'container':
      return def.slot === 'rig' ? (def.armor ? 'Armored rig' : 'Rig') : 'Backpack';
    case 'melee':
      return 'Melee';
    case 'grenade':
      return 'Grenade';
    case 'key':
      return 'Key';
    case 'quest':
      return 'Quest item';
    case 'loot':
      // Only loot has a category (2026-11-09), shown as written ("Industrial"); keys,
      // guns, armor and the rest show their kind.
      if (def.money) return 'Money';
      return def.category ?? 'Loot';
    case 'repair':
      return 'Repair kit';
    case 'headset':
      return 'Headset';
    case 'visor':
      return 'Visor';
    case 'nightVision':
      return 'Night vision';
  }
}
