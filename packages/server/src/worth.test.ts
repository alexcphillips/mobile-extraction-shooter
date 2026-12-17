import { describe, expect, it } from 'vitest';
import { addItem, createGrid, createItem, sellPrice, type Item, type Profile } from '@mes/shared';
import { loadItems } from './content';
import { profileWorth } from './worth';

const items = loadItems();
const price = (item: Item): number => sellPrice(items, item);

/** A profile holding nothing and no money, to put one thing at a time in. */
function empty(): Profile {
  return {
    money: 0,
    stash: [createGrid(10, 10)],
    gear: { hand: 'knife' },
  } as unknown as Profile;
}

describe('profileWorth (the money board)', () => {
  it('counts cash, the stash, what is worn and carried, the vault and the quest pouch', () => {
    const p = empty();
    p.money = 1234;
    const watch = createItem(items, 'a-world-beyond');
    addItem(items, p.stash[0]!, watch);
    const cash = createItem(items, 'cash', 500);
    addItem(items, p.stash[0]!, cash);
    const gun = createItem(items, 'adar');
    p.gear.primary1 = gun as Profile['gear']['primary1'];
    const rig = createItem(items, 'armored-chest-rig');
    const med = createItem(items, 'bandage');
    addItem(items, rig.grid!, med);
    p.gear.rig = rig as Profile['gear']['rig'];
    p.gear.pockets = createGrid(4, 1);
    const key = createItem(items, 'bank-deposit-key');
    addItem(items, p.gear.pockets, key);
    p.gear.vault = createGrid(2, 2);
    const kit = createItem(items, 'basic-surgery-kit');
    addItem(items, p.gear.vault, kit);
    const want =
      1234 + price(watch) + 500 + price(gun) + price(rig) + price(med) + price(key) + price(kit);
    expect(profileWorth(items, p)).toBe(want);
  });

  it("counts the plates in a stored carrier", () => {
    const p = empty();
    const carrier = createItem(items, 'assault-armor');
    delete carrier.plates;
    const bare = price(carrier);
    const plate = createItem(items, 'ceramic-plate-5');
    carrier.plates = { front: plate };
    addItem(items, p.stash[0]!, carrier);
    expect(profileWorth(items, p)).toBe(bare + price(plate));
    expect(price(plate)).toBeGreaterThan(0);
  });
});
