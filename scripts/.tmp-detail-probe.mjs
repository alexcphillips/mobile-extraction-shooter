import { readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import * as THREE from 'three';
import { importTs, readContent, SHARED } from './mapkit/import-ts.mjs';
const ROOT = resolve(import.meta.dirname, '..');
const lib = await importTs([SHARED, 'packages/client/src/render/map.ts', 'packages/client/src/render/geometry.ts', 'packages/client/src/render/face-cull.ts']);
const files = {};
for (const f of readdirSync(resolve(ROOT, 'content/prefabs'))) if (f.endsWith('.json')) files[`content/prefabs/${f}`] = readContent(`prefabs/${f}`);
const prefabs = lib.loadById(lib.PREFAB_FORMAT, files);
for (const id of ['port', 'calder']) {
  const map = lib.compileMap(lib.loadById(lib.MAP_FORMAT, { [`content/maps/${id}.json`]: readContent(`maps/${id}.json`) }).get(id), prefabs);
  const apartIds = new Set(); // merged shapes approx = all map.shapes
  const T = map.terrain ?? map.world?.terrain;
  const cull = new lib.FaceCull(map.shapes, T);
  const rows = map.shapes.map((s) => {
    const b = new lib.TriangleBuilder(true, cull);
    b.shape(s);
    const g = b.build();
    const n = g.attributes.position.count / 3;
    const e = lib.shapeExtent(s);
    return { s, n, size: 2 * Math.max(...e) };
  });
  const all = rows.reduce((a, r) => a + r.n, 0);
  const at = id === 'port' ? [181.8, 1.6, 261.8] : null;
  console.log(`${id}: ${map.shapes.length} shapes, ${Math.round(all / 1000)}k shape triangles`);
  for (const D of [0.3, 0.5, 0.8, 1.2]) {
    const small = rows.filter((r) => r.size < D);
    const st = small.reduce((a, r) => a + r.n, 0);
    let line = `  under ${D} m: ${small.length} shapes, ${Math.round(st / 1000)}k tris (${((100 * st) / all).toFixed(0)}%)`;
    if (at) for (const R of [50, 70, 90]) {
      // triangles past R and within fog 160 of the worst spot, any heading
      const far = small.filter((r) => { const d = Math.hypot(r.s.x - at[0], r.s.z - at[2]); return d > R && d < 160; }).reduce((a, r) => a + r.n, 0);
      line += ` | past ${R} m ${Math.round(far / 1000)}k`;
    }
    console.log(line);
  }
}
