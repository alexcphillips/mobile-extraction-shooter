import { describe, expect, it } from 'vitest';
import { TEST_ITEMS as items } from '../sim/test-items';
import type { CompiledMarker } from './compile';
import { hotspotIndex, hotspotRarity, HOTSPOT_LABEL_REACH, type HotspotMap } from './item-hotspots';
import type { LootContainerDef } from './loot-containers';
import type { LootTableDef } from './loot-tables';

const table = (id: string, rolls: [number, number], ...ids: string[]): LootTableDef => ({
  formatVersion: 1,
  id,
  name: id,
  rolls,
  items: ids.map((item) => ({ item, weight: 1 })),
});
const desk = { formatVersion: 1, id: 'desk', name: 'Desk', grid: [2, 2] } as LootContainerDef;
const box = (id: string, x: number, lootTable: string): CompiledMarker =>
  ({
    type: 'lootContainer',
    id,
    x,
    y: 0,
    z: 0,
    yaw: 0,
    container: 'desk',
    lootTable,
  }) as CompiledMarker;
const spot = (id: string, x: number, lootTable: string, chance?: number): CompiledMarker =>
  ({
    type: 'lootSpawn',
    id,
    x,
    y: 0,
    z: 0,
    yaw: 0,
    lootTable,
    ...(chance !== undefined && { chance }),
  }) as CompiledMarker;
const label = (text: string, x: number): CompiledMarker =>
  ({ type: 'mapLabel', id: text, x, y: 0, z: 0, yaw: 0, text, size: 'area' }) as CompiledMarker;

const content = (maps: HotspotMap[]) => ({
  items,
  lootTables: new Map([
    ['two', table('two', [2, 2], 'bandage')],
    ['mixed', table('mixed', [1, 1], 'bandage', 'watch')],
  ]),
  lootContainers: new Map([['desk', desk]]),
  lootBlends: new Map(),
  maps,
});

describe('hotspotIndex', () => {
  it('counts finds per raid from rolls, picks and chances, most finds first', () => {
    const idx = hotspotIndex(
      content([
        { id: 'a', name: 'Alpha', markers: [spot('s', 0, 'mixed', 0.5)] },
        { id: 'b', name: 'Bravo', markers: [box('c', 0, 'two'), spot('s', 0, 'mixed')] },
      ]),
    );
    // Bravo: a container rolling bandages twice, and a spot that's half bandage.
    expect(idx.get('bandage')!.map((h) => [h.map, h.name, h.finds])).toEqual([
      ['b', 'Bravo', 2.5],
      ['a', 'Alpha', 0.25],
    ]);
    expect(idx.get('watch')!.map((h) => h.map)).toEqual(['b', 'a']);
    expect(idx.has('cash')).toBe(false);
  });

  it('names the labeled area holding the most, and no area for loot far from every label', () => {
    const far = HOTSPOT_LABEL_REACH + 5;
    const idx = hotspotIndex(
      content([
        {
          id: 'a',
          name: 'Alpha',
          markers: [
            label('Shed', 0),
            label('Depot', 100),
            spot('s1', 2, 'mixed'),
            box('c1', 98, 'two'),
            box('c2', 100 + far, 'two'),
            box('c3', 100 + far, 'two'),
          ],
        },
        { id: 'b', name: 'Bravo', markers: [label('Hut', 0), box('c', far, 'two')] },
      ]),
    );
    const [a, b] = idx.get('bandage')!;
    expect(a).toMatchObject({ map: 'a', place: 'Depot' });
    expect(b).toMatchObject({ map: 'b' });
    expect(b).not.toHaveProperty('place');
    expect(idx.get('watch')![0]).toMatchObject({ place: 'Shed' });
  });

  it('labels finds per raid as common, uncommon or rare', () => {
    expect(hotspotRarity(3)).toBe('common');
    expect(hotspotRarity(0.5)).toBe('uncommon');
    expect(hotspotRarity(0.05)).toBe('rare');
  });
});
