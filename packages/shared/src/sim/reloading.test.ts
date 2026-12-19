import { describe, expect, it } from 'vitest';
import { addItem, countOf } from '../inventory/grid';
import { sellPrice } from '../vendors';
import { CollisionWorld } from '../world/collision-world';
import { createItem } from './create-item';
import { equip } from './gear';
import { applyInventory, type InventoryAction, type Owner } from './looting';
import { createState, spawnCharacter, type PlayerInput } from './state';
import { step } from './step';
import { TEST_ITEMS as items } from './test-items';
import { TICK_RATE } from '../tick';
import { canReload, createWeapon, createWeaponStats, spareRounds, weaponStats } from './weapons';

// ID-10 (features/reloading.md): no magazine items; guns reload from loose rounds.

const world = new CollisionWorld({
  terrain: { minX: -8, minZ: -8, cellSize: 4, cols: 4, rows: 4, heights: Array(25).fill(0) },
  boxes: [],
  ramps: [],
  ladders: [],
});
const self: Owner = { kind: 'self' };
const hand = { owner: self, slot: 'primary1', item: 'smg' } as const;
const idle: PlayerInput = {
  moveX: 0,
  moveY: 0,
  yaw: 0,
  pitch: 0,
  sprint: false,
  crouch: false,
  jump: false,
  fire: false,
  aim: false,
  reload: false,
};

/** A player holding the SMG with `left` rounds in it, a rig and a backpack. */
function setup(left = 5) {
  const state = createState(1);
  const c = spawnCharacter(state, world, 0, 0);
  equip(c, items, 'rig', createItem(items, 'rig'));
  equip(c, items, 'backpack', createItem(items, 'backpack'));
  const gun = createWeapon(items, 'smg', [], 'round');
  gun.mag = left;
  equip(c, items, 'primary1', gun);
  c.gear.hand = 'primary1';
  c.draw = 0;
  const tick = (input: Partial<PlayerInput> = {}) =>
    step(state, world, items, { [c.id]: { ...idle, ...input } });
  const reload = () => {
    tick({ reload: true });
    for (let i = 0; i < 3 * TICK_RATE + 2; i++) tick();
  };
  const act = (a: InventoryAction, stash = false) =>
    applyInventory(state, c, items, a, world, stash);
  return { state, c, gun, tick, reload, act };
}

describe('reloading from loose rounds', () => {
  it('a new gun holds its own magazine, with nothing in the slot; a drum part sets what it holds', () => {
    // Empty with no round named: a gun has none of its own.
    const empty = createWeapon(items, 'smg');
    expect(empty.mag).toBe(0);
    expect(empty.loaded).toBeUndefined();
    const gun = createWeapon(items, 'smg', [], 'round');
    // Its own magazine is part of it (ID-10), never in the slot.
    expect(gun.attachments.magazine).toBeNull();
    expect(gun.mag).toBe(20);
    expect(gun.loaded).toBe('round');
    gun.attachments.magazine = 'smg-drum';
    expect(weaponStats(items, gun, createWeaponStats()).magazine).toBe(50);
  });

  it('tops up from the round loaded, pockets and rig only, stack after stack', () => {
    const { c, gun, state, reload } = setup(5);
    addItem(items, c.gear.pockets, createItem(items, 'round', 6));
    addItem(items, c.gear.rig!.grid, createItem(items, 'round', 6));
    addItem(items, c.gear.backpack!.grid, createItem(items, 'round', 30)); // out of reach
    expect(spareRounds(state, c, items, gun)).toBe(12);
    reload();
    expect(gun.mag).toBe(17);
    expect(countOf(c.gear.backpack!.grid, 'round')).toBe(30);
  });

  it('does nothing when full, or with none of a round it fires in reach', () => {
    const { c, gun, state, tick } = setup(20);
    addItem(items, c.gear.pockets, createItem(items, 'round', 10));
    expect(canReload(state, c, items, gun)).toBe(false);
    gun.mag = 5;
    c.gear.pockets.items = [];
    addItem(items, c.gear.pockets, createItem(items, 'shell', 10));
    expect(canReload(state, c, items, gun)).toBe(false);
    tick({ reload: true });
    expect(gun.reloading).toBe(0);
  });

  it('switches kind only with none of the loaded one left, the old rounds back in', () => {
    const { c, gun, reload } = setup(5);
    addItem(items, c.gear.pockets, createItem(items, 'ap-round', 30));
    reload();
    expect(gun.loaded).toBe('ap-round');
    expect(gun.mag).toBe(20);
    const carried = [...c.gear.pockets.items, ...c.gear.rig!.grid.items];
    expect(carried.some((g) => g.item.item === 'round' && g.item.count === 5)).toBe(true);
  });

  it('an empty gun takes the first round it fires found, pockets first', () => {
    const { c, gun, reload } = setup(0);
    addItem(items, c.gear.rig!.grid, createItem(items, 'ap-round', 30));
    addItem(items, c.gear.pockets, createItem(items, 'bleeder', 30));
    reload();
    expect(gun.loaded).toBe('bleeder');
  });

  it("doesn't switch kind when the old rounds wouldn't fit back", () => {
    const { c, gun, reload } = setup(5);
    c.gear.rig = null;
    c.gear.backpack = null;
    // Pockets full: the new stack in one, junk in the rest.
    addItem(items, c.gear.pockets, createItem(items, 'ap-round', 30));
    while (addItem(items, c.gear.pockets, createItem(items, 'watch')) === 0);
    reload();
    expect(gun.loaded).toBe('round');
    expect(gun.mag).toBe(5);
  });

  it("an enemy's reloads never run out, and take nothing it carries", () => {
    const { c, gun, reload } = setup(3);
    c.ai = c.ai ?? ({} as never);
    addItem(items, c.gear.pockets, createItem(items, 'round', 4));
    reload();
    expect(gun.mag).toBe(20);
    expect(countOf(c.gear.pockets, 'round')).toBe(4);
  });
});

describe('magazine parts', () => {
  it("a drum's rounds over the own magazine's come out when it does; the own one is back", () => {
    const { c, gun, act } = setup(0);
    addItem(items, c.gear.rig!.grid, createItem(items, 'smg-drum'));
    const drum = { owner: self, grid: 'rig', index: 0, item: 'smg-drum' } as const;
    expect(act({ type: 'attach', gun: hand, from: drum }, true)).toBe(true);
    expect(gun.attachments.magazine).toBe('smg-drum');
    // The own magazine is part of the gun: nothing came off as an item.
    expect(countOf(c.gear.pockets, 'smg-mag') + countOf(c.gear.rig!.grid, 'smg-mag')).toBe(0);
    gun.mag = 45;
    expect(
      act({ type: 'detach', gun: hand, slot: 'magazine', part: 'smg-drum', to: null }, true),
    ).toBe(true);
    // Its own is part of it again: the slot is empty, holding what its own holds.
    expect(gun.attachments.magazine).toBeNull();
    expect(gun.mag).toBe(20);
    const carried = [
      ...c.gear.pockets.items,
      ...c.gear.rig!.grid.items,
      ...c.gear.backpack!.grid.items,
    ];
    expect(carried.reduce((n, g) => n + (g.item.item === 'round' ? g.item.count : 0), 0)).toBe(25);
  });

  it("the gun's own magazine never comes off, and doesn't sell apart", () => {
    const { gun, act } = setup(10);
    // Nothing is in the slot to take off: its own is part of it (ID-10).
    expect(
      act({ type: 'detach', gun: hand, slot: 'magazine', part: 'smg-drum', to: null }, true),
    ).toBe(false);
    expect(act({ type: 'strip', gun: hand }, true)).toBe(true);
    expect(gun.attachments.magazine).toBeNull();
    const bare = createWeapon(items, 'smg');
    expect(sellPrice(items, bare)).toBe(Math.floor(items.get('smg')!.value * 0.5));
  });
});
