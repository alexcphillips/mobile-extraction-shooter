// The overlap check's placement rows (placement.mjs) on small made-up maps: each fault the
// user noted on Port (2026-12-10), and the same thing put right.
import { describe, expect, it } from 'vitest';
import { checkMap } from '../map-overlaps.mjs';
import { box, drawn, prefab } from './nodes.mjs';
import { closeSlits } from './placement.mjs';
import { flatTerrain, lib, loadPrefabs } from './sim.mjs';

const mapOf = (nodes) => ({
  formatVersion: lib.MAP_FORMAT_VERSION,
  id: 'test',
  name: 'test',
  environment: { sky: '#9fb3c8', fogNear: 48, fogFar: 120 },
  terrain: flatTerrain(0, 20),
  nodes,
  zones: [],
});
const kinds = (nodes) => checkMap(mapOf(nodes), 'test').rows.map((r) => r.kind);
const C = '#888888';
const wall = (z, openings = []) => ({
  type: 'wall',
  pos: [0, 0, z],
  size: [10, 3, 0.2],
  color: C,
  openings,
});
const stair = (x = 0) => ({
  type: 'stairs',
  pos: [x, 0, 0],
  size: [1.2, 3, 5],
  color: C,
});

describe('the placement check', () => {
  it('finds a stair whose foot is at a wall', () => {
    expect(kinds([stair(), wall(-2.7)])).toContain('stair');
    expect(kinds([stair(), wall(-3.8)])).not.toContain('stair');
  });

  it('finds a slit beside a stair, and closes it', () => {
    const nodes = [stair(), box(0.7, -2.5, 0.9, 2.5, 0, 4, C)];
    expect(kinds(nodes)).toContain('stair');
    const map = mapOf(nodes);
    expect(closeSlits(lib, map, loadPrefabs())).toBe(1);
    expect(kinds(map.nodes)).toEqual([]);
  });

  it('finds a board hung over a window', () => {
    const glazed = wall(0, [{ along: 1, width: 1.6, bottom: 0.9, top: 2.2, glass: '#3a5566' }]);
    expect(kinds([glazed, prefab('notice-board', 1, 0.13)])).toContain('window');
    expect(kinds([glazed, prefab('notice-board', -2, 0.13)])).toEqual([]);
  });

  it('finds a post beside the deck it should hold up', () => {
    const deck = box(-3, -3, 3, 3, 3, 3.2, C);
    const post = (z) => box(-0.1, z, 0.1, z + 0.2, 0, 3, C);
    expect(kinds([deck, post(3.1)])).toContain('column');
    expect(kinds([deck, post(2.7)])).toEqual([]);
  });

  it('finds a desk in a doorway', () => {
    const nodes = (z) => [
      wall(0, [{ along: 0, width: 1, bottom: 0, top: 2.1 }]),
      { type: 'door', pos: [0, 0, 0], size: [0.96, 2.08], name: 'Door', color: C },
      prefab('metal-desk', 0, z),
    ];
    expect(kinds(nodes(0.9))).toContain('doorway');
    expect(kinds(nodes(1.8))).toEqual([]);
  });

  it('finds a crack between two drawn floors', () => {
    const floors = (gap) => [drawn(-4, -2, 0, 2, 0, 0.03, C), drawn(gap, -2, 4, 2, 0, 0.03, C)];
    expect(kinds(floors(0.014))).toContain('crack');
    expect(kinds(floors(0))).toEqual([]);
  });
});
