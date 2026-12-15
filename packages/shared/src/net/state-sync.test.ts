import { describe, expect, it } from 'vitest';
import { addItem, createGrid } from '../inventory/grid';
import { CollisionWorld } from '../world/collision-world';
import { createItem } from '../sim/create-item';
import { syncDoors, useDoor } from '../sim/doors';
import { equip } from '../sim/gear';
import { addGround } from '../sim/ground';
import {
  applyInventory,
  searchContainer,
  type InventoryAction,
  type LootContainer,
} from '../sim/looting';
import { createState, spawnCharacter } from '../sim/state';
import { TEST_ITEMS as items } from '../sim/test-items';
import { NEVER_SENT, RECHECK_TICKS, StateSync } from './state-sync';
import { apply, strip } from './sync';

const world = new CollisionWorld({
  terrain: { minX: -8, minZ: -8, cellSize: 4, cols: 4, rows: 4, heights: Array(25).fill(0) },
  boxes: [],
  ramps: [],
  ladders: [],
  doors: [
    {
      x: 0,
      y: 0,
      z: 1.5,
      yaw: 0,
      width: 1.2,
      height: 2.1,
      thickness: 0.05,
      hinge: 'left',
      key: undefined,
      open: false,
    },
  ],
});

/** A player with a backpack beside a door and a crate, among many other crates. */
function setup(crates = 100) {
  const state = createState(1);
  syncDoors(state, world);
  const c = spawnCharacter(state, world, 0, 0);
  equip(c, items, 'backpack', createItem(items, 'backpack'));
  for (let i = 0; i < crates; i++) {
    const crate: LootContainer = {
      id: `crate-${i}`,
      def: 'crate',
      x: i ? 50 : 0,
      y: 0,
      z: i ? 50 : 1,
      grid: createGrid(4, 3, true),
    };
    addItem(items, crate.grid, createItem(items, 'watch'));
    state.loot.push(crate);
  }
  const sync = new StateSync(state);
  /** A player's copy, kept by the patches as they'd arrive (through JSON). */
  let copy: unknown = JSON.parse(JSON.stringify(sync.mirror));
  const tick = () => {
    state.tick++;
    const p = sync.next(state);
    if (p) copy = apply(copy, JSON.parse(JSON.stringify(p)));
    return p;
  };
  const inSync = () => expect(copy).toEqual(strip(state, NEVER_SENT));
  const act = (a: InventoryAction) => applyInventory(state, c, items, a);
  return { state, c, sync, tick, inSync, act };
}

const fromCrate = {
  owner: { kind: 'container', id: 'crate-0' },
  grid: 'loot',
  index: 0,
  item: 'watch',
} as const;

describe('the raid server sync', () => {
  it("keeps a player's copy exact through looting, the ground and doors, with no missed touch", () => {
    const { state, c, sync, tick, inSync, act } = setup();
    searchContainer(state, c, 'crate-0', null);
    tick();
    inSync();
    expect(act({ type: 'quick', from: fromCrate, to: { kind: 'self' } })).toBe(true);
    tick();
    inSync();
    const g = addGround(state, { item: createItem(items, 'watch'), x: 0.5, y: 0, z: 0, yaw: 0 });
    tick();
    inSync();
    expect(
      act({
        type: 'quick',
        from: { owner: { kind: 'ground' }, ground: g.id, item: 'watch' },
        to: { kind: 'self' },
      }),
    ).toBe(true);
    tick();
    inSync();
    useDoor(state, world, items, c, 0);
    expect(state.doors[0]!.open).toBe(true);
    tick();
    inSync();
    for (let i = 0; i < RECHECK_TICKS; i++) tick();
    inSync();
    expect(sync.missed).toEqual([]);
  });

  it('diffs only what was touched, and finds an untouched change within a second, as missed', () => {
    const { state, tick, inSync, sync } = setup();
    tick();
    // Changed behind the sync's back: a missing touch call.
    const far = state.loot[60]!;
    far.searched = true;
    const first = tick();
    expect(JSON.stringify(first ?? {})).not.toContain('crate-60');
    for (let i = 0; i < RECHECK_TICKS; i++) tick();
    inSync();
    expect(sync.missed).toEqual(['loot:crate-60']);
  });

  it('sends a crate that changed without every crate id', () => {
    const { state, c, tick } = setup();
    searchContainer(state, c, 'crate-0', null);
    const p = tick() as { o: Record<string, unknown> };
    expect(p.o.loot).toEqual({ k: [['crate-0', { o: { searched: { $: true } } }]] });
  });

  it('never sends what only the server needs', () => {
    const { state, tick } = setup(1);
    (state as unknown as { pmcLate: unknown }).pmcLate = { due: 5 };
    const p = tick();
    expect(JSON.stringify(p ?? {})).not.toContain('pmcLate');
  });
});
