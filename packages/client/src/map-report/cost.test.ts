import { compileMap, loadById, PREFAB_FORMAT, type MapFile, type MapNode } from '@mes/shared';
import { describe, expect, it } from 'vitest';
import { measureCost } from './cost';

// The report's cost counts what the raid draws: a prop's copies near the camera and in view, not
// every copy on the map (its whole-map count once made a wood look three times its real cost).
const row = Array<number>(101).fill(0);
const field = (nodes: MapNode[]): MapFile => ({
  formatVersion: 4,
  id: 'test',
  name: 'Test',
  environment: { sky: '#9fb3c8', fogNear: 40, fogFar: 100 },
  terrain: {
    origin: [-200, -200],
    cellSize: 4,
    heights: Array.from({ length: 101 }, () => row),
    color: '#6b8f4e',
  },
  nodes,
  zones: [],
});
const prefabs = loadById(PREFAB_FORMAT, {
  'content/prefabs/post.json': {
    formatVersion: 3,
    id: 'post',
    colors: {},
    instanced: true,
    nodes: [{ type: 'box', pos: [0, 0, 0], size: [1, 2, 1], color: '#808080' }],
  },
});
const post = (x: number, z: number): MapNode => ({
  type: 'prefab',
  prefab: 'post',
  pos: [x, 0, z],
});
const cost = (nodes: MapNode[]) =>
  measureCost(compileMap(field(nodes), prefabs), [{ x: 0, y: 0, z: 0 }]);

describe('measureCost', () => {
  it('counts only the copies of a prop in reach, out of all of them', () => {
    const near = cost([post(0, -20)]);
    const withFar = cost([
      post(0, -20),
      ...Array.from({ length: 50 }, (_, i) => post(-180 + i * 7, 190)),
    ]);
    expect(withFar.triangles).toBeGreaterThan(near.triangles);
    expect(withFar.trisInView).toEqual(near.trisInView);
    expect(withFar.draws).toEqual(near.draws);
    expect(near.trisInView.p95).toBeGreaterThan(cost([]).trisInView.p95);
  });
});
