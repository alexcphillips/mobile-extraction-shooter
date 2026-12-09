import { readdirSync } from 'node:fs';
import { importTs, readContent, SHARED } from './mapkit/import-ts.mjs';
const lib = await importTs([SHARED]);
const files = {};
for (const f of readdirSync('content/prefabs'))
  if (f.endsWith('.json')) files[`content/prefabs/${f}`] = readContent(`prefabs/${f}`);
const prefabs = lib.loadById(lib.PREFAB_FORMAT, files);
const map = lib
  .loadById(lib.MAP_FORMAT, { 'content/maps/port.json': readContent('maps/port.json') })
  .get('port');
const world = new lib.CollisionWorld(lib.compileMap(map, prefabs).world);
const [ox, oz] = process.env.O ? process.env.O.split(',').map(Number) : [460.95, 280.7];
const fr = (x, z) => {
  const dx = x - ox,
    dz = z - oz,
    c = Math.cos((-8 * Math.PI) / 180),
    s = Math.sin((-8 * Math.PI) / 180);
  return [(dx * c - dz * s).toFixed(1), (dx * s + dz * c).toFixed(1)];
};
for (const arg of process.argv.slice(2)) {
  const [x, z, deg] = arg.split(',').map(Number);
  const a = (deg * Math.PI) / 180,
    dx = Math.cos(a),
    dz = Math.sin(a);
  const d = world.raycast(x, 1.6, z, dx, 0, dz, 200);
  const pts = [];
  for (let t = 0; t <= d; t += 5) pts.push(fr(x + dx * t, z + dz * t).join(','));
  console.log(arg, 'dist', d.toFixed(1), 'path (shed frame):', pts.join(' | '));
}
