// What a few weeks with nobody about leaves of a city's street pieces, written into content/prefabs:
// cafe umbrellas closed or blown down, a picnic bench on its side, a hedge nobody clipped, leaves along
// a curb, a fountain run dry and an awning with a broken arm. Each stands where its tended twin would,
// so a map swaps one for the other. Flowers are never dead (the user's call). None holds loot.
//
//   node scripts/evacuation-props.mjs [--dry-run]
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { along, box, drawn, r3 } from './mapkit/nodes.mjs';
import { writePrefabs } from './mapkit/prefab-writer.mjs';

const prefabs = [];
const add = (id, name, tags, colors, nodes, extra = {}) => prefabs.push({ formatVersion: 3, id, name, tags, ...extra, colors, nodes });
const cyl = (x, y, z, radius, height, color, extra = {}) => ({ type: 'cylinder', pos: [r3(x), r3(y), r3(z)], radius, height, sides: 8, color, collide: false, ...extra });
/** The tended twin, read from content so the two stay one piece. */
const twin = (id) => JSON.parse(readFileSync(resolve(import.meta.dirname, `../content/prefabs/${id}.json`), 'utf8'));

// ---- cafe tables: the umbrella folded on its pole, or out of its foot and on the ground
{
  const t = twin('umbrella-table');
  // [from, to] along the pole, the radius at each end and the color
  const FOLDED = [[0, 0.95, 0.17, 0.07, 'canopy'], [-0.12, 0.01, 0.21, 0.17, 'canopy-edge'], [0.34, 0.41, 0.148, 0.14, 'canopy-edge']];
  const table = t.nodes.filter((n) => !/canopy/.test(n.color) && n.pos[1] < 2);
  add('umbrella-table-closed', 'Umbrella table, umbrella folded', t.tags, t.colors, [...table, ...FOLDED.map(([a, b, r0, r1, c]) => cyl(0, 1.38 + a, 0, r0, r3(b - a), c, { radiusTop: r1 })), cyl(0, 2.43, 0, 0.08, 0.14, 'metal', { sides: 6 })]);
  // the pole ends in its foot; the umbrella lies along x beside the table, one stool over by it
  const stool = (n) => n.pos[0] < 0 && n.pos[2] > 0;
  // a lying cylinder turns about its middle: along x from a to b, or along z
  const alongX = (a, b, r0, r1, c) => ({ ...cyl((a + b) / 2, 0.22 - (b - a) / 2, 1.5, r0, r3(b - a), c, { radiusTop: r1 }), roll: -90 });
  const alongZ = (a, b, radius, c) => ({ ...cyl(-1.2, 0.22 - (b - a) / 2, (a + b) / 2, radius, r3(b - a), c), pitch: 90 });
  add('umbrella-table-blown', 'Umbrella table, umbrella blown down', t.tags, t.colors, [
    ...table.filter((n) => !stool(n)).map((n) => (n.height === 2.35 ? { ...n, height: 0.64 } : n)),
    alongX(-1.3, 1.05, 0.05, 0.05, 'metal'), ...FOLDED.map(([a, b, r0, r1, c]) => alongX(-0.05 + a, -0.05 + b, r0, r1, c)),
    alongZ(0.35, 0.77, 0.06, 'metal'), alongZ(0.77, 0.83, 0.22, 'seat'),
  ]);
}
// ---- a picnic bench tipped onto its side, its top standing as a board
{
  const t = twin('picnic-bench');
  const tipped = t.nodes.map((n) => ({ ...n, pos: [n.pos[0], r3(n.pos[2] - n.size[2] / 2 + 0.76), r3(0.4 - n.pos[1] - n.size[1] / 2)], size: [n.size[0], n.size[2], n.size[1]] }));
  add('picnic-bench-tipped', 'Picnic bench, tipped over', t.tags, t.colors, tipped);
}
// ---- the clipped hedge, weeks past its clipping: long shoots off the top and sides
{
  const t = twin('hedge-run');
  const shoot = (x, z, y, w, h, lean, side, color) => ({
    type: 'hull', pos: [x, y, z], color, foliage: true,
    points: [[-w / 2, 0, -0.1], [w / 2, 0, -0.1], [-w / 2, 0, 0.1], [w / 2, 0, 0.1], [lean - w * 0.28, h * 0.62, side - 0.07], [lean + w * 0.3, h * 0.55, side + 0.08], [lean - w * 0.16, h * 0.72, side * 1.2 - 0.05], [lean + w * 0.18, h * 0.66, side * 1.2 + 0.05]].map((p) => p.map(r3)),
  });
  add('hedge-run-overgrown', 'Hedge, overgrown', t.tags, t.colors, [...t.nodes,
    shoot(-0.98, 0.1, 1.7, 0.34, 0.46, -0.07, 0.05, 'leaves'), shoot(-0.52, -0.12, 1.7, 0.3, 0.62, 0.06, -0.06, 'leaves-dark'), shoot(-0.12, 0.12, 1.66, 0.36, 0.4, -0.05, 0.1, 'leaves'),
    shoot(0.3, -0.06, 1.74, 0.3, 0.7, 0.08, 0.03, 'leaves-dark'), shoot(0.68, 0.14, 1.7, 0.34, 0.5, -0.08, 0.08, 'leaves'), shoot(1.02, -0.1, 1.68, 0.28, 0.58, 0.05, -0.08, 'leaves-dark'),
    shoot(-0.7, 0.4, 0.9, 0.5, 0.5, 0.05, 0.2, 'leaves-dark'), shoot(0.2, 0.4, 1.1, 0.46, 0.46, -0.06, 0.22, 'leaves'), shoot(0.85, -0.4, 0.95, 0.5, 0.5, 0.04, -0.2, 'leaves-dark'), shoot(-0.3, -0.4, 1.15, 0.44, 0.44, 0.06, -0.2, 'leaves'),
  ], { front: 0 });
}
// ---- leaves blown against a curb: 3.6 m along x, the curb at their back (−z), thinning toward the road
{
  const COLORS = { dry: '#86683c', gold: '#a08545', olive: '#6f7040' };
  const leaf = (x, z, y, turn, s, color) => {
    const [c, q] = [Math.cos(turn) * s, Math.sin(turn) * s];
    const at = (u, v, h) => [r3(u * c - v * q), h, r3(u * q + v * c)];
    return { type: 'hull', pos: [x, y, z], color, points: [[-1, 0], [-0.1, 0.55], [1, 0], [0.1, -0.55]].flatMap(([u, v]) => [at(u, v, 0), at(u, v, 0.014)]) };
  };
  const KEYS = Object.keys(COLORS);
  for (const [id, seed] of [['leaf-drift', 3], ['leaf-drift-thin', 11]]) {
    const thin = id.endsWith('thin');
    const n = thin ? [] : [[-1.1, 1.2, 0.2, 'dry'], [0.55, 1.7, 0.26, 'olive']].map(([x, w, d, color], i) => ({
      type: 'hull', pos: [x, 0, 0.02], color, points: [[-w / 2, 0, 0], [w / 2, 0, 0], [-w * 0.34, 0, d], [w * 0.3, 0, d * 0.85], [0, 0, d * 1.2], [-w * 0.3, 0.05, 0], [w * 0.28, 0.06 + i * 0.01, 0]].map((p) => p.map(r3)),
    }));
    const count = thin ? 13 : 24;
    for (let i = 0; i < count; i++) {
      const [u, v] = [(i * 0.618 + seed * 0.13) % 1, ((i * i * 0.29 + seed * 0.37) % 1) ** 1.7];
      n.push(leaf(r3(-1.75 + u * 3.5), r3((thin ? 0.08 : 0.26) + v * 0.75), r3(0.006 + (i % 6) * 0.005), i * 2.1, 0.075 + (i % 3) * 0.018, KEYS[i % 3]));
    }
    add(id, thin ? 'Leaves, a few' : 'Leaves along a curb', ['nature', 'street'], COLORS, n);
  }
}
// ---- the plaza's fountain with its water off: a dull floor, the last of it round the drain
{
  const t = twin('plaza-fountain');
  const nodes = t.nodes.map((n) => (n.color === 'water' ? { ...n, color: 'bed' } : n));
  const patch = (x, z, y, r, color, k) => ({ type: 'hull', pos: [x, y, z], color, points: Array.from({ length: 9 }, (_, i) => [i * 40, r * (0.78 + ((i * k) % 4) * 0.09)]).flatMap(([a, q]) => [0, 0.012].map((h) => [r3(q * Math.cos((a * Math.PI) / 180)), h, r3(q * Math.sin((a * Math.PI) / 180) * 0.72)])) });
  nodes.push(patch(3.15, 1.1, 0.53, 1.05, 'damp', 3), patch(3.2, 1.05, 0.545, 0.66, 'water', 5), cyl(3.35, 0.557, 1, 0.16, 0.02, 'iron'));
  for (let i = 0; i < 22; i++) {
    const a = i * 2.4, q = 2.75 + ((i * 0.37) % 1) * 1.6;
    nodes.push({ ...drawn(-0.09, -0.05, 0.09, 0.05, 0.53 + 0.012 + (i % 5) * 0.006, 0.556 + (i % 5) * 0.006, ['dry', 'gold', 'olive'][i % 3]), pos: [r3(q * Math.cos(a)), 0.575 + (i % 5) * 0.006, r3(q * Math.sin(a))], yaw: (i * 53) % 180 });
  }
  add('plaza-fountain-dry', 'Plaza fountain, run dry', t.tags, { ...t.colors, bed: '#918a7b', damp: '#6f6a5c', water: '#4d5748', iron: '#3a3d40', dry: '#86683c', gold: '#a08545', olive: '#6f7040' }, nodes);
}
// ---- the striped awning with one arm gone: that end hangs, still over head height
{
  const t = twin('shop-awning');
  const n = [];
  const edge = (x) => { const k = Math.max(0, (x + 0.5) / 2); return [0.22 - 0.5 * k, 1.25 - 0.3 * k]; };
  for (let i = 0; i < 6; i++) {
    const [a, b] = [-1.5 + i * 0.5, -1 + i * 0.5];
    const c = i % 2 ? 'stripe' : 'canvas';
    const [[ya, za], [yb, zb]] = [edge(a), edge(b)];
    n.push({ type: 'hull', pos: [0, 0, 0], color: c, points: [[a, 0.75, 0.02], [b, 0.75, 0.02], [a, 0.68, 0.02], [b, 0.68, 0.02], [a, ya, za], [b, yb, zb], [a, ya - 0.07, za], [b, yb - 0.07, zb]].map((p) => p.map(r3)) });
    n.push({ type: 'hull', pos: [0, 0, 0], color: c, points: [[a, ya - 0.05, za - 0.03], [b, yb - 0.05, zb - 0.03], [a, ya - 0.05, za + 0.005], [b, yb - 0.05, zb + 0.005], [a, ya - 0.22, za - 0.03], [b, yb - 0.22, zb - 0.03], [a, ya - 0.22, za + 0.005], [b, yb - 0.22, zb + 0.005]].map((p) => p.map(r3)) });
  }
  n.push(along([-1.45, 0.1, 0.02], [-1.45, 0.2, 1.2], 0.03, 0.03, 'arm'), along([1.45, 0.1, 0.04], [1.38, -0.42, 0.1], 0.03, 0.03, 'arm'));
  add('shop-awning-broken', 'Striped awning, an arm gone', t.tags, t.colors, n);
}
const files = await writePrefabs(prefabs, { by: import.meta.url, dryRun: process.argv.includes('--dry-run') });
console.log(`evacuation-props: ${files.length} prefabs`);
