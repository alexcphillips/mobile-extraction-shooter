// The loot pass (mapkit/loot-pass.mjs): mixes onto containers, props made containers, and
// loose spots on the surface under their point.
import { describe, expect, it } from 'vitest';
import { lootPass, mix } from './loot-pass.mjs';
import { lib, loadPrefabs } from './sim.mjs';

const place = (id, name, extra = {}) => ({
  type: 'prefab',
  prefab: name,
  id,
  pos: [4, 1, 6],
  ...extra,
});
const pass = (nodes) => lootPass(nodes, lib, loadPrefabs());

describe('lootPass', () => {
  it("gives a container the place's mix, and makes a prop one", () => {
    const nodes = [place('bag', 'duffle-bag'), place('desk', 'metal-desk'), place('auto', 'car')];
    const L = pass(nodes);
    L.fill('bag', mix({ household: 1 }));
    L.fill('desk', mix({ electronics: 1 }), { kind: 'desk' });
    L.fill('auto', undefined, { kind: 'glove-box' });
    expect(nodes[0].loot).toEqual({ container: 'duffle-bag', mix: { tables: { household: 1 } } });
    expect(nodes[1].loot.container).toBe('desk');
    // no mix: it rolls its kind's own
    expect(nodes[2].loot).toEqual({ container: 'glove-box' });
  });

  it("lays a loose spot on the furniture's top, turned with it", () => {
    const nodes = [place('table', 'folding-table', { yaw: 90 })];
    pass(nodes).spot('table', 'table-loot', 'ammo', { at: [0.5, 0] });
    const s = nodes.find((n) => n.type === 'lootSpawn');
    expect(s.pos[0]).toBeCloseTo(4, 1);
    expect(s.pos[1]).toBeGreaterThan(1.6);
    expect(s.pos[1]).toBeLessThan(1.85);
    expect(s.pos[2]).toBeCloseTo(5.5, 1);
  });

  it('reports every miss at once', () => {
    const L = pass([place('bag', 'duffle-bag')]);
    L.fill('gone', mix({ household: 1 }));
    L.spot('also-gone', 'x', 'ammo');
    expect(() => L.done('test')).toThrow(/'gone'[\s\S]*'also-gone'/);
  });
});
