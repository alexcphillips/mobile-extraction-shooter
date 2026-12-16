import { z } from 'zod';
import { ContentError, type ContentFormat } from './format';
import type { LootTableDef } from './loot-tables';
import { idSchema, lootMixSchema, type LootMix, type LootRef } from './schema';

/*
 * Loot blends (content/loot-blends/<id>.json, LB-4): named mixes of loot tables, by who left
 * the loot (`office-desk`, `personal-bag`, `machine-shop`). A container or loose spot that
 * rolls more than one table names a blend (`{ "blend": "office-desk" }`) instead of writing
 * its own weights, so places of one kind roll alike on every map and can't drift apart. A
 * place that wants a twist gets its own named blend.
 */

export const LOOT_BLEND_FORMAT_VERSION = 1;

export const lootBlendSchema = z.strictObject({
  formatVersion: z.literal(LOOT_BLEND_FORMAT_VERSION),
  id: idSchema,
  name: z.string().min(1),
  /** Who left this loot, and where it fits: for whoever picks a blend for a place. */
  about: z.string().min(1),
  mix: lootMixSchema,
});

export type LootBlendDef = z.infer<typeof lootBlendSchema>;
export type LootBlends = ReadonlyMap<string, LootBlendDef>;

export const LOOT_BLEND_FORMAT: ContentFormat<LootBlendDef> = {
  kind: 'loot blend',
  version: LOOT_BLEND_FORMAT_VERSION,
  schema: lootBlendSchema,
  migrations: {},
};

/** No blends: for callers whose maps name none (tests, made-up maps). */
export const NO_BLENDS: LootBlends = new Map();

/**
 * A loot ref as the mix it stands for: its blend's, with the place's empty share (if it
 * gives one) in place of the blend's own empty weight; or itself.
 */
export function resolveMix(ref: LootRef, blends: LootBlends): LootMix {
  if (!('blend' in ref)) return ref;
  const b = blends.get(ref.blend);
  if (!b) throw new Error(`no loot blend "${ref.blend}"`);
  if (ref.empty === undefined) return b.mix;
  const { empty: _, ...mix } = b.mix;
  if (ref.empty === 0) return mix;
  let sum = 0;
  for (const w of Object.values(mix.tables)) sum += w;
  return { ...mix, empty: (sum * ref.empty) / (1 - ref.empty) };
}

/** Checks that every blend's tables exist. */
export function checkLootBlends(
  blends: LootBlends,
  tables: ReadonlyMap<string, LootTableDef>,
): void {
  for (const b of blends.values())
    for (const t of Object.keys(b.mix.tables))
      if (!tables.has(t))
        throw new ContentError(`content/loot-blends/${b.id}.json`, `no table "${t}"`);
}
