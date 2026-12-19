// Writes content/loot-tables/keys.json, the table that can roll any key in the game, from the
// key items themselves: every key but the tutorial's, weighted by its rarity and, inside a
// rarity, less often the pricier it is (docs/features/looting.md → keys). Re-run it after
// adding a key or changing a key's rarity or value; loot-rules.test.mjs fails while the
// table is stale.
//
//   node scripts/keys-table.mjs [--dry]
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { writeJson } from './mapkit/generated.mjs';

const CONTENT = resolve(import.meta.dirname, '../content');

/** Keys that open nothing in a raid: the tutorial's front door. */
export const NOT_IN_KEYS = new Set(['front-door-key']);

/** A key's weight before value: each rarity up turns up half as often. */
export const RARITY_WEIGHT = {
  common: 8,
  uncommon: 4,
  rare: 2,
  epic: 1,
  legendary: 0.5,
  mythic: 0.25,
};

/** The keys table for these items: { id, name, rolls, items } as content/loot-tables has it. */
export function keysTable(items) {
  const keys = items
    .filter((i) => i.type === 'key' && !NOT_IN_KEYS.has(i.id))
    .sort((a, b) => a.value - b.value || a.id.localeCompare(b.id));
  const cheapest = {};
  for (const k of keys) cheapest[k.rarity] ??= k.value;
  const weight = (k) => {
    const base = RARITY_WEIGHT[k.rarity];
    if (base === undefined) throw new Error(`keys: ${k.id} has no rarity weight (${k.rarity})`);
    // inside a rarity, the cheapest key is the likeliest and a pricier one falls with its price
    return Math.round(((base * cheapest[k.rarity]) / k.value) * 100) / 100;
  };
  return {
    formatVersion: 1,
    id: 'keys',
    name: 'Keys (any map)',
    rolls: [1, 1],
    items: keys
      .map((k) => ({ item: k.id, weight: weight(k) }))
      .sort((a, b) => b.weight - a.weight || a.item.localeCompare(b.item)),
  };
}

/** Every item in content/items. */
export const contentItems = () =>
  readdirSync(resolve(CONTENT, 'items'))
    .filter((f) => f.endsWith('.json'))
    .map((f) => JSON.parse(readFileSync(resolve(CONTENT, 'items', f), 'utf8')));

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const table = keysTable(contentItems());
  for (const { item, weight } of table.items) console.log(`${item.padEnd(28)} ${weight}`);
  if (!process.argv.includes('--dry'))
    await writeJson(resolve(CONTENT, 'loot-tables/keys.json'), table);
}
