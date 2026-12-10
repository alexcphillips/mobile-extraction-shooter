import {
  compileMap,
  CollisionWorld,
  createState,
  loadContent,
  MAP_FORMAT,
  placeLootContainers,
  PREFAB_FORMAT,
  spawnCharacter,
  type LootContainerDef,
  type MapFile,
} from '@mes/shared';
import { describe, expect, it } from 'vitest';
import bag from '../../../../content/prefabs/duffle-bag.json';
import bagOpen from '../../../../content/prefabs/duffle-bag-open.json';
import box from '../../../../content/prefabs/toolbox.json';
import boxOpen from '../../../../content/prefabs/toolbox-open.json';
import { lootableInReach } from '../play/loot';
import { buildMap, updateSearchedLooks } from './map';

const row = Array<number>(11).fill(0);
const file = loadContent(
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
    nodes: [
      {
        type: 'prefab',
        id: 'find',
        prefab: 'toolbox',
        pos: [0, 0, 0],
        oneOf: { prefabs: { toolbox: 1, 'duffle-bag': 1 }, empty: 2 },
      },
    ],
    zones: [],
  } satisfies MapFile,
  'test.json',
);
const prefabs = new Map(
  [bag, bagOpen, box, boxOpen].map((p) => {
    const prefab = loadContent(PREFAB_FORMAT, p, `prefabs/${p.id}.json`);
    return [prefab.id, prefab];
  }),
);
const map = compileMap(file, prefabs);
const kinds = new Map<string, LootContainerDef>(
  ['toolbox', 'duffle-bag'].map((id) => [id, { formatVersion: 1, id, name: id, grid: [3, 2] }]),
);
const raid = (seed: number) => {
  const sim = createState(seed);
  placeLootContainers(sim, map, kinds);
  return sim;
};

describe("a copy's oneOf", () => {
  it('puts one option or nothing in a raid, by weight', () => {
    const n: Record<string, number> = { toolbox: 0, 'duffle-bag': 0, none: 0 };
    for (let seed = 1; seed <= 400; seed++) {
      const { loot } = raid(seed);
      expect(loot.length).toBeLessThanOrEqual(1);
      n[loot[0]?.def ?? 'none']!++;
    }
    expect(n['none']).toBeGreaterThan(150);
    expect(n['none']).toBeLessThan(250);
    expect(n['toolbox']).toBeGreaterThan(60);
    expect(n['duffle-bag']).toBeGreaterThan(60);
  });

  it('adds nothing solid and nothing to the static map, whichever it is', () => {
    expect(map.world.boxes).toHaveLength(0);
    expect(map.shapes).toHaveLength(0);
  });

  it('draws only the one that is there, and it is aimed at to loot it', () => {
    const world = new CollisionWorld(map.world);
    for (let seed = 1; seed <= 30; seed++) {
      const sim = raid(seed);
      const view = buildMap(map);
      updateSearchedLooks(view, sim.loot);
      const here = [...view.looks].filter(([, l]) => l.here).map(([id]) => id);
      expect(here).toEqual(sim.loot.map((l) => l.id));
      const c = spawnCharacter(sim, world, 0, 1.2);
      c.yaw = 0;
      const pitch = -Math.atan2(1.6, 1.2);
      const got = lootableInReach(sim, world, map.searchedLooks, c, 0, pitch);
      expect(got?.kind === 'container' ? got.c.id : null).toBe(sim.loot[0]?.id ?? null);
    }
  });
});
