import { describe, expect, it } from 'vitest';
import { addItem, createGrid, countOf } from '../inventory/grid';
import { CollisionWorld, type WorldDef } from '../world/collision-world';
import { createItem } from './create-item';
import { equip } from './gear';
import { addGround, dropItem, footprintOf, type GroundItem } from './ground';
import { applyInventory, type InventoryAction, type Owner } from './looting';
import { createState, spawnCharacter, type Character, type SimState } from './state';
import { TEST_ITEMS as items } from './test-items';

const self: Owner = { kind: 'self' };

type Box = WorldDef['boxes'][number];

/** Flat ground at 0 over 16 m, with these boxes. */
function worldOf(boxes: Box[] = []): CollisionWorld {
  return new CollisionWorld({
    terrain: { minX: -8, minZ: -8, cellSize: 4, cols: 4, rows: 4, heights: Array(25).fill(0) },
    boxes,
    ramps: [],
    ladders: [],
  });
}

/** A box from its min and max corners. */
const aabb = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): Box => ({
  x: (x0 + x1) / 2,
  y: (y0 + y1) / 2,
  z: (z0 + z1) / 2,
  hx: (x1 - x0) / 2,
  hy: (y1 - y0) / 2,
  hz: (z1 - z0) / 2,
  yaw: 0,
});

/** Each ground item's footprint as circles, as the drop tests them (see ground.ts). */
function circlesOf(g: GroundItem): [number, number, number][] {
  const f = footprintOf(items, g.item.item);
  const long = f.hx >= f.hz;
  const half = long ? f.hx : f.hz;
  const r = long ? f.hz : f.hx;
  const ax = long ? Math.cos(g.yaw) : Math.sin(g.yaw);
  const az = long ? -Math.sin(g.yaw) : Math.cos(g.yaw);
  const n = Math.min(5, Math.max(1, Math.ceil(half / r)));
  return Array.from({ length: n }, (_, i) => {
    const t = n === 1 ? 0 : -(half - r) + ((2 * (half - r)) / (n - 1)) * i;
    return [g.x + ax * t, g.z + az * t, r];
  });
}

function overlap(a: GroundItem, b: GroundItem): boolean {
  return circlesOf(a).some(([ax, az, ar]) =>
    circlesOf(b).some(([bx, bz, br]) => Math.hypot(ax - bx, az - bz) < ar + br),
  );
}

/** Drops each item from c, in turn, as the inventory's drop does. */
function dropAll(state: SimState, c: Character, world: CollisionWorld, ids: string[]): void {
  for (const id of ids) dropItem(state, c, createItem(items, id), world, items);
}

const MIX = ['rifle', 'backpack', 'helmet', 'bandage', 'rig', 'medkit', 'round', 'goggles'];

describe('dropping items on the ground', () => {
  it('scatters several drops round you, apart, on your floor, the first ahead', () => {
    const world = worldOf();
    const state = createState(3);
    const c = spawnCharacter(state, world, 0, 0);
    dropAll(state, c, world, MIX);
    expect(state.ground).toHaveLength(MIX.length);
    // Yaw 0 faces −z: the first lands ahead, where you see it.
    expect(state.ground[0]!.z).toBeLessThan(-0.5);
    for (const g of state.ground) {
      expect(g.y).toBe(0);
      expect(Math.hypot(g.x, g.z)).toBeLessThan(1.6);
    }
    for (let i = 0; i < state.ground.length; i++) {
      for (let j = i + 1; j < state.ground.length; j++) {
        expect(overlap(state.ground[i]!, state.ground[j]!), `${i} and ${j}`).toBe(false);
      }
    }
    // Every one has its own id.
    expect(new Set(state.ground.map((g) => g.id)).size).toBe(MIX.length);
  });

  it('keeps out of walls and low props, and never lands through a wall', () => {
    // A 1.6 m closet round you, a low crate in front of you inside it.
    const world = worldOf([
      aabb(-0.9, 0, -0.9, 0.9, 2.5, -0.8),
      aabb(-0.9, 0, 0.8, 0.9, 2.5, 0.9),
      aabb(-0.9, 0, -0.8, -0.8, 2.5, 0.8),
      aabb(0.8, 0, -0.8, 0.9, 2.5, 0.8),
      aabb(-0.3, 0, -0.8, 0.3, 0.4, -0.5),
    ]);
    const state = createState(5);
    const c = spawnCharacter(state, world, 0, 0);
    dropAll(state, c, world, [...MIX, ...MIX]);
    for (const g of state.ground) {
      expect(Math.abs(g.x)).toBeLessThan(0.8);
      expect(Math.abs(g.z)).toBeLessThan(0.8);
      // The floor, or on top of the low crate: never inside it.
      expect([0, 0.4]).toContain(g.y);
    }
    // The ones that found room stand clear of the walls and the crate (the rest are forced
    // onto each other or under you, inside the body).
    const clear = state.ground.filter(
      (g) => !circlesOf(g).some(([x, z, r]) => world.overlaps(x, z, r, g.y + 0.03, g.y + 0.25)),
    );
    expect(clear.length).toBeGreaterThan(2);
    const free = state.ground.filter((g) => Math.hypot(g.x, g.z) > 0.25);
    for (const g of free) {
      for (const [x, z, r] of circlesOf(g))
        expect(world.overlaps(x, z, r, g.y + 0.03, g.y + 0.25)).toBe(false);
    }
  });

  it('stacks only when there is no room, and stays on the floor it was dropped from', () => {
    // A 3 m deck at y 3 with nothing round it: off its edge is a 3 m fall.
    const world = worldOf([aabb(-1.5, 2.8, -1.5, 1.5, 3, 1.5)]);
    const state = createState(9);
    const c = spawnCharacter(state, world, 0.9, 0, 0, 3);
    const many = Array.from({ length: 30 }, (_, i) => MIX[i % MIX.length]!);
    dropAll(state, c, world, many);
    for (const g of state.ground) expect(g.y).toBe(3);
    // The first few found room apart before any went on another.
    const first = state.ground.slice(0, 4);
    for (let i = 0; i < first.length; i++) {
      for (let j = i + 1; j < first.length; j++) expect(overlap(first[i]!, first[j]!)).toBe(false);
    }
  });

  it('sizes an item by its model laid down: a rifle is long', () => {
    const f = footprintOf(items, 'rifle');
    expect(Math.max(f.hx, f.hz)).toBeGreaterThan(Math.min(f.hx, f.hz));
  });
});

describe('a bag lying on the ground', () => {
  /** You, with a backpack holding a bandage and a helmet, and a friend beside you. */
  function setup() {
    const world = worldOf();
    const state = createState(1);
    const c = spawnCharacter(state, world, 0, 0);
    const friend = spawnCharacter(state, world, 0.5, 0);
    equip(c, items, 'backpack', createItem(items, 'backpack'));
    const bag = c.gear.backpack!;
    addItem(items, bag.grid, createItem(items, 'bandage'));
    const helmet = createItem(items, 'helmet');
    addItem(items, bag.grid, helmet);
    const act = (who: Character, a: InventoryAction): boolean =>
      applyInventory(state, who, items, a, world);
    return { state, c, friend, bag, helmet, act };
  }

  it('keeps what it holds, and opens where it lies for anyone in reach', () => {
    const { state, c, friend, bag, helmet, act } = setup();
    expect(
      act(c, {
        type: 'move',
        from: { owner: self, slot: 'backpack', item: 'backpack' },
        to: { owner: { kind: 'ground' } },
      }),
    ).toBe(true);
    const g = state.ground[0]!;
    // The same bag, with the same things in it: the helmet is the same object.
    expect(g.item).toBe(bag);
    expect(bag.grid.items.map((x) => x.item)).toContain(helmet);
    const owner: Owner = { kind: 'groundBag', id: g.id };
    // Your friend takes the bandage out without picking the bag up, and puts a round in.
    const at = bag.grid.items.findIndex((x) => x.item.item === 'bandage');
    expect(
      act(friend, {
        type: 'quick',
        from: { owner, grid: 'loot', index: at, item: 'bandage' },
        to: self,
      }),
    ).toBe(true);
    expect(countOf(bag.grid, 'bandage')).toBe(0);
    addItem(items, friend.gear.pockets, { item: 'round', count: 10 });
    expect(
      act(friend, {
        type: 'quick',
        from: {
          owner: self,
          grid: 'pockets',
          index: friend.gear.pockets.items.length - 1,
          item: 'round',
        },
        to: owner,
      }),
    ).toBe(true);
    expect(countOf(bag.grid, 'round')).toBe(10);
    expect(state.ground).toHaveLength(1);
    // Out of reach, it doesn't open.
    friend.x = 5;
    expect(
      act(friend, {
        type: 'quick',
        from: { owner, grid: 'loot', index: 0, item: bag.grid.items[0]!.item.item },
        to: self,
      }),
    ).toBe(false);
  });

  it('is found by its id while the ground list changes round it', () => {
    const { state, c, act } = setup();
    const first = addGround(state, {
      item: createItem(items, 'bandage'),
      x: 0.3,
      y: 0,
      z: 0,
      yaw: 0,
    });
    const pack = addGround(state, {
      item: { ...createItem(items, 'backpack'), grid: createGrid(4, 4, false) },
      x: -0.3,
      y: 0,
      z: 0,
      yaw: 0,
    });
    addItem(items, pack.item.grid!, createItem(items, 'medkit'));
    const ground = { kind: 'ground' } as const;
    expect(
      act(c, {
        type: 'quick',
        from: { owner: ground, ground: first.id, item: 'bandage' },
        to: self,
      }),
    ).toBe(true);
    // The pack moved down the list; its id still finds it, and its grid.
    expect(state.ground[0]).toBe(pack);
    const owner: Owner = { kind: 'groundBag', id: pack.id };
    expect(
      act(c, { type: 'quick', from: { owner, grid: 'loot', index: 0, item: 'medkit' }, to: self }),
    ).toBe(true);
    // A stale id finds nothing.
    expect(
      act(c, {
        type: 'quick',
        from: { owner: ground, ground: first.id, item: 'bandage' },
        to: self,
      }),
    ).toBe(false);
  });
});
