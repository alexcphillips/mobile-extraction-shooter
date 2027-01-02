import {
  apply,
  CollisionWorld,
  compileMap,
  createItem,
  createState,
  diff,
  loadContent,
  MAP_FORMAT,
  spawnCharacter,
  type ItemRef,
  type MapFile,
} from '@mes/shared';
import { describe, expect, it, vi } from 'vitest';
import { loadItems } from '../content';
import { InventoryController } from './inventory-controller';

// These need a page, which there isn't here.
vi.mock('../input/mode', () => ({ inputMode: { gamepad: false, touch: true, desktop: false } }));
vi.mock('./drag', () => ({ DragController: class {} }));
vi.stubGlobal('window', { innerWidth: 844, innerHeight: 390, addEventListener: () => {} });
const probe = { style: {}, offsetWidth: 844, clientWidth: 844, remove: () => {} };
vi.stubGlobal('document', { createElement: () => probe, body: { append: () => {} } });
vi.stubGlobal('getComputedStyle', () => ({ paddingLeft: '0', paddingRight: '0' }));

const row = Array<number>(11).fill(0);
const map = compileMap(
  loadContent(
    MAP_FORMAT,
    {
      formatVersion: 4,
      id: 'test',
      name: 'Test',
      environment: { sky: '#9fb3c8', fogNear: 40, fogFar: 120 },
      terrain: {
        origin: [-20, -20],
        cellSize: 4,
        heights: Array.from({ length: 11 }, () => row),
        color: '#6b8f4e',
      },
      nodes: [],
      zones: [],
    } satisfies MapFile,
    'test.json',
  ),
  new Map(),
);
const world = new CollisionWorld(map.world);

/** Pockets holding these, the one at `pick` selected, in an online raid's copy of the state. */
function setup(kinds: string[], pick: number) {
  const items = loadItems();
  const sim = createState(1);
  const player = spawnCharacter(sim, world, 0, 0);
  player.gear.pockets.items = kinds.map((k, x) => ({
    item: createItem(items, k),
    x,
    y: 0,
    rotated: false,
  }));
  const ctx = { sim, player, items, world, nameOf: () => '', send: () => {} };
  const inv = new InventoryController(ctx as never, null, () => {});
  const ref: ItemRef = {
    owner: { kind: 'self' },
    grid: 'pockets',
    index: pick,
    item: kinds[pick]!,
  };
  inv.select(ref);
  /** The raid server takes one out, and its patch comes. */
  const take = (i: number): void => {
    const next = structuredClone(player.gear.pockets.items);
    next.splice(i, 1);
    apply(player.gear.pockets.items, diff(player.gear.pockets.items, next)!);
    inv.followSelection();
  };
  return { inv, take };
}

describe('the selection in an online raid', () => {
  const kinds = ['bandage', 'ammo-762x39', 'light-bulb', 'bandage'];

  it('stays on its item when one before it goes', () => {
    const { inv, take } = setup(kinds, 1);
    take(0);
    expect(inv.selected).toMatchObject({ index: 0, item: 'ammo-762x39' });
  });

  it('is dropped, not moved to the next item, when its own goes', () => {
    const { inv, take } = setup(kinds, 1);
    take(1);
    expect(inv.selected).toBeNull();
  });
});
