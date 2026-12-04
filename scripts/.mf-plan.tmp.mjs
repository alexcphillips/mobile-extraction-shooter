import { readdirSync } from 'node:fs';
import { importTs, readContent, SHARED } from './mapkit/import-ts.mjs';
const lib = await importTs([SHARED]);
const files = {};
for (const f of readdirSync('content/prefabs')) if (f.endsWith('.json')) files[`content/prefabs/${f}`] = readContent(`prefabs/${f}`);
const prefabs = lib.loadById(lib.PREFAB_FORMAT, files);
const map = lib.loadById(lib.MAP_FORMAT, { 'content/maps/port.json': readContent('maps/port.json') }).get('port');
const world = new lib.CollisionWorld(lib.compileMap(map, prefabs).world);
const [X0, X1, Z0, Z1] = process.argv.slice(2).map(Number);
const solidAt = (x, y, z) => world.raycast(x - 0.5, y, z, 1, 0, 0, 1) !== Infinity || world.raycast(x, y, z - 0.5, 0, 0, 1, 1) !== Infinity;
const roofed = (x, z) => world.raycast(x, 2.2, z, 0, 1, 0, 12) !== Infinity;
let head = '      ';
for (let x = X0; x <= X1; x++) head += x % 10 === 0 ? '|' : ' ';
console.log(head);
for (let z = Z0; z <= Z1; z++) {
  let row = String(z).padStart(5) + ' ';
  for (let x = X0; x <= X1; x++) {
    const hi = solidAt(x + 0.5, 1.7, z + 0.5);
    const lo = solidAt(x + 0.5, 1.0, z + 0.5);
    row += hi ? '#' : lo ? 'o' : roofed(x + 0.5, z + 0.5) ? ',' : '.';
  }
  console.log(row);
}
