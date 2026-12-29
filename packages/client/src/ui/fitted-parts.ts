import { itemDef, type Item, type ItemDb } from '@mes/shared';

/**
 * What's fitted to an item, by name: a gun's attachments, a helmet's visor or goggles. For
 * telling apart two copies that share a name wherever one is picked to sell or buy
 * (features/market.md → Browsing by item). Empty when nothing is.
 */
export function fittedParts(items: ItemDb, item: Item): string[] {
  return [...Object.values(item.attachments ?? {}), item.fitted?.item]
    .filter((id): id is string => !!id)
    .map((id) => itemDef(items, id).name);
}
