import { itemDef, sectionsOf, type ItemDb } from '../content/items';
import { createGrid, type Item } from '../inventory/grid';
import { looksSeed } from '../looks-seed';
import { nextInt, type Rng } from '../rng';
import { createArmor } from './health';
import { createWeapon } from './weapons';

/**
 * A new item with the fields its type needs: a gun with a full magazine and no
 * attachments, armor at full durability, an empty rig or backpack, a med, repair kit
 * or key unused. count is for items that stack (it isn't checked against the stack size).
 *
 * Inside a raid, pass the raid's rng: what the item needs at random (a visor's cracks) is
 * then taken from it, so the same seed and inputs make the same raid. Outside one (a vendor,
 * the stash, the board) leave it out.
 */
export function createItem(items: ItemDb, id: string, count = 1, rng?: Rng): Item {
  const def = itemDef(items, id);
  switch (def.type) {
    case 'weapon':
      return createWeapon(items, id);
    case 'armor':
      return createArmor(items, id);
    case 'visor':
      // A seed for where its cracks run (GZ-5, the client's).
      return { ...createArmor(items, id), seed: rng ? nextInt(rng, 1e9) : looksSeed() };
    case 'container': {
      const grid = createGrid(def.grid[0], def.grid[1], false, sectionsOf(def));
      // A backpack takes empty rigs and backpacks (see Grid.bags).
      if (def.slot === 'backpack') grid.bags = true;
      // An armored rig at full durability, as armor (2026-11-11).
      if (def.armor) return { item: id, count: 1, grid, durability: def.armor.durability };
      return { item: id, count: 1, grid };
    }
    case 'med':
      return { item: id, count: 1, left: def.hp ?? def.uses ?? 1 };
    case 'repair':
      return { item: id, count: 1, left: def.points };
    case 'key':
      return def.uses === undefined ? { item: id, count } : { item: id, count, left: def.uses };
    default:
      return { item: id, count };
  }
}
