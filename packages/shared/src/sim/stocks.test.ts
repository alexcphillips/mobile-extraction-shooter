import { describe, expect, it } from 'vitest';
import {
  clampPoints,
  FOLDED_STOCK,
  GUN_STATS,
  itemDef,
  itemSize,
  pointsOf,
  statAt,
  stockFolds,
  type AttachmentDef,
  type ItemDb,
} from '../content/items';
import { foldParts } from '../content/models';
import { isFree, itemHeight, itemWidth, placeAt, type Grid, type Item } from '../inventory/grid';
import { buyPrice } from '../vendors';
import { CollisionWorld } from '../world/collision-world';
import { createItem } from './create-item';
import { equip } from './gear';
import {
  applyInventory,
  FOLD_TIME,
  type InGrid,
  type InventoryAction,
  type Owner,
} from './looting';
import { createState, spawnCharacter } from './state';
import { TEST_ITEMS as items } from './test-items';
import {
  attach,
  createWeapon,
  createWeaponStats,
  detach,
  weaponStats,
  type WeaponState,
} from './weapons';

// WF-1: stocks as parts, folding, and a gun's size following its stock.

const world = new CollisionWorld({
  terrain: { minX: -8, minZ: -8, cellSize: 4, cols: 4, rows: 4, heights: Array(25).fill(0) },
  boxes: [],
  ramps: [],
  ladders: [],
});
const self: Owner = { kind: 'self' };

function setup() {
  const state = createState(1);
  const c = spawnCharacter(state, world, 0, 0);
  equip(c, items, 'backpack', createItem(items, 'backpack')); // a 4 × 4 grid
  const pack = c.gear.backpack!.grid;
  const act = (a: InventoryAction, stash = false): boolean =>
    applyInventory(state, c, items, a, world, stash);
  const inPack = (index: number, item: string) =>
    ({ owner: self, grid: 'backpack', index, item }) as const;
  return { state, c, pack, act, inPack };
}

describe('stocks', () => {
  it('a new gun comes bare: its factory stock is in its size, a fitted one takes its place', () => {
    const gun = createWeapon(items, 'carbine');
    expect(gun.attachments.stock).toBeNull();
    expect(itemSize(items, gun)).toEqual([3, 2]);
    expect(itemSize(items, createWeapon(items, 'carbine', ['stock']))).toEqual([4, 2]);
    // The folder's one-cell factory stock is in its size, and a one-cell stock takes its place.
    const folder = createWeapon(items, 'folder');
    expect(itemSize(items, folder)).toEqual([4, 2]);
    expect(itemSize(items, createWeapon(items, 'folder', ['stock']))).toEqual([4, 2]);
    folder.folded = true;
    expect(itemSize(items, folder)).toEqual([3, 2]);
    const other = createWeapon(items, 'carbine', ['folding-stock']);
    expect(itemSize(items, other)).toEqual([5, 2]);
    other.folded = true;
    expect(itemSize(items, other)).toEqual([4, 2]);
    // Taking it off puts the factory stock back.
    detach(other, items, 'stock');
    expect(itemSize(items, other)).toEqual([3, 2]);
  });

  it("a fitted stock adds its points to the gun's own; folded, the fold change applies", () => {
    const s = createWeaponStats();
    const gun = createWeapon(items, 'carbine');
    weaponStats(items, gun, s);
    expect(s.recoilUp).toBeCloseTo(1);
    expect(s.recoilSide).toBeCloseTo(0.5);
    expect(s.recoilRecovery).toBe(10);
    const folding = createWeapon(items, 'carbine', ['folding-stock']);
    expect(weaponStats(items, folding, s).recoilUp).toBeCloseTo(0.25);
    folding.folded = true;
    const folded = { ...gun, folded: true as const };
    expect(weaponStats(items, folding, s).recoilUp).toBeCloseTo(
      statAt('recoilUp', pointsOf(items, folded, 'recoilUp')),
    );
    for (const stat of GUN_STATS)
      expect(pointsOf(items, folded, stat)).toBe(
        clampPoints(pointsOf(items, gun, stat) + (FOLDED_STOCK[stat] ?? 0)),
      );
    expect(FOLDED_STOCK.handling).toBeGreaterThan(0);
    expect(FOLDED_STOCK.stability).toBeLessThan(0);
  });

  it('a vendor charges for the gun, and for any stock the offer fits', () => {
    expect(buyPrice(items, { item: 'carbine' } as never)).toBe(100);
    expect(buyPrice(items, { item: 'carbine', attachments: ['folding-stock'] } as never)).toBe(200);
  });

  it('going on a gun in a grid needs the cells it grows into', () => {
    const { pack, act, inPack } = setup();
    const gun = createWeapon(items, 'carbine');
    expect(placeAt(items, pack, gun, 0, 0, false)).toBe(true); // 3 × 2 at the top left
    const stock = createItem(items, 'stock');
    expect(placeAt(items, pack, stock, 2, 2, false)).toBe(true);
    const blocker: Item = createItem(items, 'bandage');
    expect(placeAt(items, pack, blocker, 3, 0, false)).toBe(true);
    const attach: InventoryAction = {
      type: 'attach',
      gun: inPack(0, 'carbine'),
      from: inPack(1, 'stock'),
    };
    expect(act(attach)).toBe(false);
    expect(gun.attachments.stock).toBeNull();
    pack.items.splice(2, 1); // the bandage goes
    expect(act(attach)).toBe(true);
    expect(gun.attachments.stock).toBe('stock');
    expect(pack.items).toHaveLength(1);
  });

  it('a stock lying where the gun grows can still go on it', () => {
    const { pack, act, inPack } = setup();
    const gun = createWeapon(items, 'carbine');
    placeAt(items, pack, gun, 0, 0, false);
    placeAt(items, pack, createItem(items, 'stock'), 3, 0, true);
    expect(act({ type: 'attach', gun: inPack(0, 'carbine'), from: inPack(1, 'stock') })).toBe(true);
  });
});

// A short stock makes a gun shorter than its factory stock does (the m416's buffer tube), so
// the gun grows where it lies when that stock comes off or a longer one takes its place.
describe('a gun in a grid that grows as its short stock goes', () => {
  const stock = itemDef(items, 'stock') as AttachmentDef;
  const db: ItemDb = new Map([
    ...items,
    [
      'stub',
      { ...stock, id: 'stub', size: [1, 1] as const, stock: { length: 0 } } as AttachmentDef,
    ],
  ]);
  /** A folder with the stub on, 3 × 2 at the top left of a 4 × 4 pack; 4 × 2 without it. */
  const withStub = () => {
    const { state, c, pack, inPack } = setup();
    const gun = createWeapon(db, 'folder', ['stub']);
    expect(placeAt(db, pack, gun, 0, 0, false)).toBe(true);
    const act = (a: InventoryAction): boolean => applyInventory(state, c, db, a, world, true);
    return { c, pack, gun, act, at: inPack(0, 'folder'), inPack };
  };
  /** Whether every cell holds one item at most. */
  const apart = (pack: Grid): boolean =>
    pack.items.every((g, i) =>
      isFree(
        db,
        pack,
        g.x,
        g.y,
        itemWidth(db, g.item, g.rotated),
        itemHeight(db, g.item, g.rotated),
        i,
      ),
    );
  const off = (gun: InGrid): InventoryAction => ({
    type: 'detach',
    gun,
    slot: 'stock',
    part: 'stub',
    to: null,
  });

  it("won't take it off with something in the way, and does once that's gone", () => {
    const { pack, gun, act, at } = withStub();
    placeAt(db, pack, createItem(db, 'bandage'), 3, 0, false);
    expect(act(off(at))).toBe(false);
    expect(gun.attachments.stock).toBe('stub');
    pack.items.pop();
    expect(act(off(at))).toBe(true);
    expect(gun.attachments.stock).toBeNull();
    expect(apart(pack)).toBe(true);
  });

  it('puts the stock swapped off clear of the longer gun', () => {
    const { c, pack, gun, act, at, inPack } = withStub();
    c.gear.pockets.items = [];
    placeAt(db, pack, createItem(db, 'stock'), 3, 0, true); // where the gun grows
    expect(act({ type: 'attach', gun: at, from: inPack(1, 'stock') })).toBe(true);
    expect(gun.attachments.stock).toBe('stock');
    expect(pack.items.map((g) => g.item.item)).toEqual(['folder', 'stub']);
    expect(apart(pack)).toBe(true);
  });

  it("won't move it to another gun with something in the way", () => {
    const { c, pack, gun, act, at } = withStub();
    placeAt(db, pack, createItem(db, 'bandage'), 3, 0, false);
    equip(c, db, 'primary1', createWeapon(db, 'folder'));
    const move: InventoryAction = {
      type: 'attach',
      gun: { owner: self, slot: 'primary1', item: 'folder' },
      from: { gun: at, slot: 'stock', part: 'stub' },
    };
    expect(act(move)).toBe(false);
    expect(gun.attachments.stock).toBe('stub');
    pack.items.pop();
    expect(act(move)).toBe(true);
    expect(apart(pack)).toBe(true);
  });

  it('strips a loaded one with its rounds and stub clear of the longer gun', () => {
    for (const stash of [false, true]) {
      const { state, c, pack, inPack } = setup();
      c.gear.pockets.items = [];
      const gun = createWeapon(db, 'folder', ['stub']);
      gun.mag = 20;
      gun.loaded = 'round';
      placeAt(db, pack, gun, 0, 0, false);
      const strip: InventoryAction = { type: 'strip', gun: inPack(0, 'folder') };
      expect(applyInventory(state, c, db, strip, world, stash)).toBe(true);
      expect(gun.mag).toBe(0);
      expect(gun.attachments.stock).toBeNull();
      expect(pack.items.find((g) => g.item.item === 'round')?.item.count).toBe(20);
      expect(pack.items.some((g) => g.item.item === 'stub')).toBe(true);
      expect(apart(pack)).toBe(true);
    }
  });

  it('strips everything but the stub with something in the way', () => {
    const { pack, gun, act, at } = withStub();
    attach(gun, db, 'scope');
    placeAt(db, pack, createItem(db, 'bandage'), 3, 0, false);
    expect(act({ type: 'strip', gun: at })).toBe(true);
    expect(gun.attachments).toMatchObject({ stock: 'stub', optic: null });
    expect(act({ type: 'strip', gun: at })).toBe(false);
    expect(apart(pack)).toBe(true);
  });

  it('leaves a folded gun folded when its stock is dropped where it has no room', () => {
    const { pack, act, inPack } = setup();
    const gun = createWeapon(items, 'carbine', ['folding-stock']);
    gun.folded = true;
    placeAt(items, pack, gun, 0, 0, false);
    const to = { owner: self, grid: 'backpack', x: 0, y: 0, rotated: false } as const;
    const gunAt = inPack(0, 'carbine');
    expect(act({ type: 'detach', gun: gunAt, slot: 'stock', part: 'folding-stock', to })).toBe(
      false,
    );
    expect(gun.attachments.stock).toBe('folding-stock');
    expect(gun.folded).toBe(true);
  });
});

describe('folding', () => {
  it('only a stock that folds; unfolding needs room; folding never does', () => {
    const { pack, act, inPack } = setup();
    const fixed = createWeapon(items, 'carbine');
    placeAt(items, pack, fixed, 0, 2, false);
    expect(act({ type: 'fold', gun: inPack(0, 'carbine'), folded: true })).toBe(false);

    const gun = createWeapon(items, 'carbine', ['folding-stock']) as WeaponState;
    gun.folded = true;
    placeAt(items, pack, gun, 0, 0, false); // 4 × 2 folded, the whole width
    // Unfolded it's 5 long: off the edge of the 4-wide grid.
    expect(act({ type: 'fold', gun: inPack(1, 'carbine'), folded: false })).toBe(false);
    expect(gun.folded).toBe(true);
    // Already folded: nothing to do.
    expect(act({ type: 'fold', gun: inPack(1, 'carbine'), folded: true })).toBe(false);
  });

  it('the gun in hand takes a moment to be ready again, not one in the stash', () => {
    const { c, act } = setup();
    const gun = createWeapon(items, 'carbine', ['folding-stock']);
    equip(c, items, 'primary1', gun);
    c.gear.hand = 'primary1';
    c.draw = 0;
    const hand = { owner: self, slot: 'primary1', item: 'carbine' } as const;
    expect(act({ type: 'fold', gun: hand, folded: true })).toBe(true);
    expect(gun.folded).toBe(true);
    expect(c.draw).toBe(FOLD_TIME);
    c.draw = 0;
    expect(act({ type: 'fold', gun: hand, folded: false }, true)).toBe(true);
    expect(gun.folded).toBeUndefined();
    expect(c.draw).toBe(0);
  });

  it('a factory stock folds by itself, and with a fixed stock fitted the gun no longer folds', () => {
    const gun = createWeapon(items, 'folder');
    expect(stockFolds(items, gun)).toBe(true);
    expect(stockFolds(items, createWeapon(items, 'carbine'))).toBe(false);
    expect(stockFolds(items, createWeapon(items, 'folder', ['stock']))).toBe(false);
    expect(stockFolds(items, createWeapon(items, 'folder', ['folding-stock']))).toBe(true);
  });

  it('anything but a gun has no stock to fold, and a fold action on it does nothing', () => {
    // The details panel asks this of every selected item.
    expect(stockFolds(items, createItem(items, 'surgery'))).toBe(false);
    const { act, pack, inPack } = setup();
    placeAt(items, pack, createItem(items, 'surgery'), 0, 0, false);
    expect(act({ type: 'fold', gun: inPack(0, 'surgery'), folded: true })).toBe(false);
  });

  it('a stock going on a gun with its factory stock folded leaves it unfolded', () => {
    const gun = createWeapon(items, 'folder');
    gun.folded = true;
    attach(gun, items, 'stock');
    expect(gun.folded).toBeUndefined();
    expect(stockFolds(items, gun)).toBe(false);
  });

  it('taking a folded stock off leaves the gun unfolded', () => {
    const gun = createWeapon(items, 'carbine', ['folding-stock']);
    gun.folded = true;
    detach(gun, items, 'stock');
    expect(gun.folded).toBeUndefined();
  });

  it('turns parts about the hinge, their own yaw included', () => {
    const [p] = foldParts(
      [{ type: 'box', pos: [0, 0.01, 0.2], size: [0.04, 0.07, 0.2], color: '#000000' }],
      { pivot: [-0.03, 0, 0], yaw: 180 },
    );
    expect(p!.pos[0]).toBeCloseTo(-0.06);
    expect(p!.pos[1]).toBe(0.01);
    expect(p!.pos[2]).toBeCloseTo(-0.2);
    expect(p!.yaw).toBe(180);
    const [slid] = foldParts(
      [{ type: 'box', pos: [0, 0, 0.2], size: [0.04, 0.07, 0.2], color: '#000000' }],
      { pivot: [0, 0, 0], shift: [0, 0, -0.15] },
    );
    expect(slid!.pos[2]).toBeCloseTo(0.05);
    expect(slid!.yaw).toBeUndefined();
  });
});
