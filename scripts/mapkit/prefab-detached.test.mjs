// prefab-detached.mjs: a prefab's drawn parts must hold together (the box trailer's bumper
// bar and fender slabs hung in the air, joined to nothing).
import { describe, expect, it } from 'vitest';
import { detached } from '../prefab-detached.mjs';
import { loadPrefabs } from './sim.mjs';

const prefabs = loadPrefabs();
const prefab = (nodes) => ({
  formatVersion: 1,
  id: 'test',
  name: 'test',
  nodes: nodes.map((n) => ({ color: '#808080', ...n })),
});
const body = { type: 'box', pos: [0, 1.25, 0], size: [2.5, 2.75, 6] };
const wheel = { type: 'cylinder', pos: [0.9, 0.325, -2], radius: 0.5, height: 0.35, roll: 90 };

describe('prefab-detached', () => {
  it('passes parts that touch, and a wheel on the ground', () => {
    expect(
      detached(
        prefab([body, wheel, { type: 'box', pos: [0, 1.05, -3.05], size: [2.5, 0.2, 0.1] }]),
        prefabs,
      ),
    ).toEqual([]);
  });

  it('finds a bar hung under the body, joined to nothing', () => {
    const hits = detached(
      prefab([body, { type: 'box', pos: [0, 0.55, -2.9], size: [2.3, 0.12, 0.12] }]),
      prefabs,
    );
    expect(hits).toHaveLength(1);
    expect(hits[0].gap).toBeCloseTo(0.58, 2);
  });

  it('finds a fender slab outside a rolled wheel', () => {
    const fender = { type: 'box', pos: [1.6, 0.55, -2], size: [0.1, 0.4, 1.2] };
    expect(detached(prefab([body, wheel, fender]), prefabs)).toHaveLength(1);
  });

  it('passes a wall-mounted prefab off the ground in one piece', () => {
    const cabinet = { type: 'box', pos: [0, 1.2, 0.15], size: [0.6, 0.7, 0.3] };
    const handle = { type: 'box', pos: [0.2, 1.5, 0.32], size: [0.03, 0.12, 0.04] };
    expect(detached(prefab([cabinet, handle]), prefabs)).toEqual([]);
  });

  it('finds no part it cannot compile in the shipped prefabs', () => {
    for (const [id, p] of prefabs)
      expect(
        detached(p, prefabs).filter((h) => h.error),
        id,
      ).toEqual([]);
  });

  it('sees the trailers whole', () => {
    for (const id of ['box-trailer', 'reefer-trailer'])
      expect(detached(prefabs.get(id), prefabs)).toEqual([]);
  });
});
