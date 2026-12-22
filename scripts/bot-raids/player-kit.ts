// The scripted players' kit for bot raids, raid-bench and raid-spike: one fixed loadout,
// kept here and not in content/, so changing the AI's kits never changes what the bots
// carry and a --compare run measures only the change. A mid kit a player would bring:
// rifle with a red dot, level 3 helmet and vest, a mid rig and a medium pack, meds and a
// grenade. playerKit() fails loudly if content has renamed an item it names.
import type { ItemDb, LoadoutDef } from '@mes/shared';

export const PLAYER_KIT: LoadoutDef = {
  formatVersion: 2,
  id: 'bot-player-kit',
  weapons: [
    {
      weight: 1,
      item: 'm416',
      attachments: [{ item: 'red-dot', chance: 1 }],
      ammo: [{ weight: 1, item: 'ammo-556x45' }],
    },
  ],
  spares: {
    auto: [60, 60],
    sniper: [60, 60],
    semi: [60, 60],
    autoPistol: [60, 60],
    byLevel: [1, 1, 1, 1, 1, 1],
  },
  helmets: [{ weight: 1, item: 'steel-helmet' }],
  bodyArmor: [{ weight: 1, item: 'tactical-vest' }],
  rigs: [{ weight: 1, item: 'mako-12-tactical-rig' }],
  backpacks: [{ weight: 1, item: 'medium-backpack' }],
  grenades: [{ weight: 1, item: 'frag-grenade', count: [1, 1] }],
  meds: [
    [{ weight: 1, item: 'field-first-aid-kit', count: [1, 1] }],
    [{ weight: 1, item: 'bandage', count: [2, 2] }],
  ],
};

/** The kit, once every item it names is checked to be in `items`. */
export function playerKit(items: ItemDb): LoadoutDef {
  const k = PLAYER_KIT;
  const ids = [
    ...k.weapons.flatMap((w) => [
      w.item,
      ...(w.attachments ?? []).map((a) => a.item),
      ...w.ammo.map((a) => a.item),
    ]),
    ...[k.helmets, k.bodyArmor, k.rigs, k.backpacks, k.grenades]
      .flatMap((o) => o ?? [])
      .map((o) => o.item),
    ...(k.meds ?? []).flat().map((m) => m.item),
  ].filter((id): id is string => !!id);
  const missing = ids.filter((id) => !items.has(id));
  if (missing.length)
    throw new Error(
      `scripts/bot-raids/player-kit.ts names items content no longer has: ${missing.join(', ')}`,
    );
  return k;
}
