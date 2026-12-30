import { describe, expect, it } from 'vitest';
import { addItem, createGrid, createItem, sellPrice, type Item, type Profile } from '@mes/shared';
import { loadItems } from './content';
import { gainedWorth, profileWorth } from './worth';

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

  it('counts goggles fitted to a stored helmet', () => {
    const p = empty();
    const helmet = createItem(items, 'combat-helmet');
    const bare = price(helmet);
    const goggles = createItem(items, 'nvg-monocular');
    helmet.fitted = goggles;
    addItem(items, p.stash[0]!, helmet);
    expect(profileWorth(items, p)).toBe(bare + price(goggles));
    expect(price(goggles)).toBeGreaterThan(0);
  });
});

describe('gainedWorth (what one raid brought out new)', () => {
  const gearOf = (...list: Item[]): Profile['gear'] => {
    const g = empty().gear;
    g.pockets = createGrid(10, 10);
    g.vault = createGrid(2, 2);
    for (const item of list) expect(addItem(items, g.pockets, item)).toBe(0);
    return g;
  };
  const found = (item: Item): Item => ({ ...item, found: true });

  it('counts found items that came out, inside bags too', () => {
    const watch = found(createItem(items, 'a-world-beyond'));
    const rig = createItem(items, 'armored-chest-rig');
    const med = found(createItem(items, 'bandage'));
    addItem(items, rig.grid!, med);
    const out = gearOf(watch);
    out.rig = rig as Profile['gear']['rig'];
    expect(gainedWorth(items, out, gearOf())).toBe(price(watch) + price(med));
  });

  it('leaves out what went in found and came back out, and what was never found', () => {
    const watch = found(createItem(items, 'a-world-beyond'));
    const bought = createItem(items, 'bandage');
    expect(gainedWorth(items, gearOf(watch, bought), gearOf({ ...watch }))).toBe(0);
  });

  it('counts only the part of a stack beyond what went in found', () => {
    const before = found(createItem(items, 'cash', 200));
    const after = found(createItem(items, 'cash', 500));
    expect(gainedWorth(items, gearOf(after), gearOf(before))).toBe(
      Math.round((price(after) * 300) / 500),
    );
  });
});
