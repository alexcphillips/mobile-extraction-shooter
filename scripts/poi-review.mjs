// A point of interest under review, in one compile (level-design.md → Reviewing a POI):
// a top-down plan, whether the AI reaches named spots, and the sightlines inside an area.
// Replaces the throwaway scripts each review used to write.
//
//   node scripts/poi-review.mjs <map> --box x0,z0,x1,z1 [--plan] [--lines] [--eye 1.6]
//        [--reach name=x,y,z ...] [--from x,z] [--trace x,z,deg ...] [--frame ox,oz,yaw]
//        [--before <git ref>] [--shots <out-dir>]
//
// --plan    the box at 1 m: '#' solid at standing eye height, 'o' waist only, ',' open
//           floor under a roof, '.' open sky. Door nodes count as solid (doors are closed).
//           Keep the box under about 130 × 80 m: the plan is one character a meter.
// --reach   each spot (y is its floor) checked in the AI's nav grid against --from (default
//           the box's north-west corner, outside): 'reached', 'cut off' or 'no nav cell'
//           (standing in something).
// --lines   from open spots on a 1.5 m grid at --eye, the clear distance 8 ways: the median,
//           the share over 25 m, and the three longest lines that end inside the box (lines
//           out of the box are mostly out of doors), each with its exact start and end.
// --trace   one line from x,z at deg (0° +x, 90° +z): its length, end and points along it, also
//           in a building's own frame with --frame (its group's pos and yaw), to find the gap it
//           threads.
// --shots   five views of the box (one high over its south side, one from each corner) saved
//           in <out-dir> by map-shot.mjs; with --before <ref>, each the ref's map beside the
//           disk's, same camera. Use it whenever the POI has changed. Needs `npm run dev`.
// --before  also marks the --plan's cells that changed since the ref: '+' more solid (open to
//           roofed, waist or wall; waist to wall), '-' more open. Compile only, no dev server.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { importTs, readContent, SHARED } from './mapkit/import-ts.mjs';

const args = process.argv.slice(2);
const id = args[0];
const opt = (k) => {
  const i = args.indexOf(k);
  return i < 0 ? undefined : args[i + 1];
};
const nums = (s) => s.split(',').map(Number);
if (!id || !opt('--box')) {
  console.error(
    'usage: node scripts/poi-review.mjs <map> --box x0,z0,x1,z1 [--plan] [--lines] [--reach name=x,y,z ...]',
  );
  process.exit(2);
}
const [X0, Z0, X1, Z1] = nums(opt('--box'));
const eye = Number(opt('--eye') ?? 1.6);

const lib = await importTs([SHARED]);

/** The map's collision world, its files read by `read` (a path under content/). */
function worldFrom(read, prefabNames) {
  const files = {};
  for (const f of prefabNames)
    if (f.endsWith('.json')) files[`content/prefabs/${f}`] = read(`prefabs/${f}`);
  const prefabs = lib.loadById(lib.PREFAB_FORMAT, files);
  const map = lib
    .loadById(lib.MAP_FORMAT, { [`content/maps/${id}.json`]: read(`maps/${id}.json`) })
    .get(id);
  return new lib.CollisionWorld(lib.compileMap(map, prefabs).world);
}
const world = worldFrom(readContent, readdirSync('content/prefabs'));

/** The box's plan cells, row by row: '#' solid at eye, 'o' waist, ',' roofed, '.' sky. */
function planCells(w) {
  // rays across each cell, so 0.2 m walls between sample points still show
  const solid = (x, y, z) =>
    w.raycast(x - 0.5, y, z, 1, 0, 0, 1) !== Infinity ||
    w.raycast(x, y, z - 0.5, 0, 0, 1, 1) !== Infinity;
  const roofed = (x, z) => w.raycast(x, 2.2, z, 0, 1, 0, 12) !== Infinity;
  const rows = [];
  for (let z = Z0; z <= Z1; z++) {
    let row = '';
    for (let x = X0; x <= X1; x++) {
      const [cx, cz] = [x + 0.5, z + 0.5];
      row += solid(cx, 1.7, cz) ? '#' : solid(cx, 1.0, cz) ? 'o' : roofed(cx, cz) ? ',' : '.';
    }
    rows.push(row);
  }
  return rows;
}

if (args.includes('--plan')) {
  const now = planCells(world);
  // with --before, cells that changed since the ref: '+' more solid, '-' more open
  let was = null;
  if (opt('--before')) {
    const ref = opt('--before');
    const dir = mkdtempSync(join(tmpdir(), 'poi-before-'));
    const tar = execFileSync(
      'git',
      ['archive', ref, 'content/prefabs', `content/maps/${id}.json`],
      {
        maxBuffer: 1 << 30,
      },
    );
    execFileSync('tar', ['-x', '-C', dir], { input: tar });
    const read = (f) => JSON.parse(readFileSync(join(dir, 'content', f), 'utf8'));
    was = planCells(worldFrom(read, readdirSync(join(dir, 'content/prefabs'))));
    rmSync(dir, { recursive: true });
  }
  let head = '      ';
  for (let x = X0; x <= X1; x++) head += x % 10 === 0 ? '|' : ' ';
  const out = [head + `  (| every 10 m from x ${X0})`];
  const rank = { '#': 3, o: 2, ',': 1, '.': 0 };
  let [more, less] = [0, 0];
  now.forEach((row, i) => {
    let line = '';
    for (let j = 0; j < row.length; j++) {
      const [a, b] = [was?.[i][j] ?? row[j], row[j]];
      if (a === b) line += b;
      else if (rank[b] > rank[a]) ((line += '+'), more++);
      else ((line += '-'), less++);
    }
    out.push(String(Z0 + i).padStart(5) + ' ' + line);
  });
  console.log(out.join('\n'));
  if (was)
    console.log(
      `since ${opt('--before')}: ${more} cells more solid (+), ${less} more open (-)` +
        (more + less ? '' : ', no change in the box'),
    );
}

const reach = [];
for (let i = 0; i < args.length; i++) if (args[i] === '--reach') reach.push(args[i + 1]);
if (reach.length) {
  const nav = new lib.NavGrid(world);
  const [fx, fz] = opt('--from') ? nums(opt('--from')) : [X0 - 3, Z0 - 3];
  const ref = nav.component[nav.nearest(fx, 0, fz)];
  for (const r of reach) {
    const [name, at] = r.split('=');
    const i = nav.nearest(...nums(at));
    const v = i < 0 ? 'no nav cell' : nav.component[i] === ref ? 'reached' : 'cut off';
    console.log(`${name.padEnd(28)} ${v}`);
  }
}

if (args.includes('--lines')) {
  const lens = [];
  const inside = [];
  for (let x = X0 + 0.75; x < X1; x += 1.5)
    for (let z = Z0 + 0.75; z < Z1; z += 1.5) {
      if (world.raycast(x, eye, z, 1, 0, 0, 0.01) === 0) continue;
      for (let k = 0; k < 8; k++) {
        const a = (k * Math.PI) / 4;
        const d = Math.min(world.raycast(x, eye, z, Math.cos(a), 0, Math.sin(a), 80), 80);
        lens.push(d);
        const [ex, ez] = [x + Math.cos(a) * d, z + Math.sin(a) * d];
        if (d < 80 && ex > X0 && ex < X1 && ez > Z0 && ez < Z1) inside.push([d, x, z, k * 45]);
      }
    }
  lens.sort((a, b) => a - b);
  const over = lens.filter((d) => d > 25).length / Math.max(1, lens.length);
  const top = inside
    .sort((a, b) => b[0] - a[0])
    .slice(0, 3)
    .map(([d, x, z, deg]) => {
      const a = (deg * Math.PI) / 180;
      const [ex, ez] = [x + Math.cos(a) * d, z + Math.sin(a) * d];
      return `${Math.round(d)} m from (${x}, ${z}) at ${deg}° to (${ex.toFixed(1)}, ${ez.toFixed(1)})`;
    })
    .join('; ');
  console.log(
    `lines at ${eye} m: median ${lens[lens.length >> 1]?.toFixed(1)} m, ${Math.round(over * 100)}% over 25 m`,
  );
  console.log(`longest inside: ${top || 'none'}  (0° is +x, 90° is +z)`);
  console.log('  (trace one with --trace x,z,deg to see which gaps it threads)');
}

// --trace x,z,deg: one line at eye height, a point every few meters, in the box's frame too
// when --frame ox,oz,yaw is given (a building turned to its own grid), so the gap it threads
// can be named from its builder's coordinates.
for (let i = 0; i < args.length; i++) {
  if (args[i] !== '--trace') continue;
  const [x, z, deg] = nums(args[i + 1]);
  const a = (deg * Math.PI) / 180;
  const [dx, dz] = [Math.cos(a), Math.sin(a)];
  const d = world.raycast(x, eye, z, dx, 0, dz, 200);
  const fr = opt('--frame') ? nums(opt('--frame')) : null;
  const local = (px, pz) => {
    if (!fr) return '';
    const t = (fr[2] * Math.PI) / 180;
    const [qx, qz] = [px - fr[0], pz - fr[1]];
    return ` [${(qx * Math.cos(t) - qz * Math.sin(t)).toFixed(1)}, ${(qx * Math.sin(t) + qz * Math.cos(t)).toFixed(1)}]`;
  };
  const pts = [];
  for (let t = 0; t <= Math.min(d, 200); t += 4)
    pts.push(
      `(${(x + dx * t).toFixed(1)}, ${(z + dz * t).toFixed(1)})${local(x + dx * t, z + dz * t)}`,
    );
  console.log(
    `trace ${x},${z} at ${deg}°: ${d === Infinity ? 'clear' : d.toFixed(1) + ' m'}, ends at (${(x + dx * d).toFixed(1)}, ${(z + dz * d).toFixed(1)})${local(x + dx * d, z + dz * d)}`,
  );
  console.log('  ' + pts.join(' '));
}

if (opt('--shots')) {
  const r = (n) => Math.round(n * 10) / 10;
  const [cx, cz] = [(X0 + X1) / 2, (Z0 + Z1) / 2];
  const R = Math.max(X1 - X0, Z1 - Z0) / 2;
  const views = [`top=${r(cx)},${r(1.6 * R + 20)},${r(cz + R + 10)},${r(cx)},0,${r(cz)}`];
  for (const [name, x, z] of [
    ['nw', X0, Z0],
    ['ne', X1, Z0],
    ['se', X1, Z1],
    ['sw', X0, Z1],
  ]) {
    const [dx, dz] = [Math.sign(x - cx), Math.sign(z - cz)];
    const out = 0.4 * R + 8;
    views.push(
      `${name}=${r(x + dx * out)},${r(0.6 * R + 6)},${r(z + dz * out)},${r(cx)},2,${r(cz)}`,
    );
  }
  const before = opt('--before') ? ['--before', opt('--before')] : [];
  execFileSync('node', ['scripts/map-shot.mjs', id, opt('--shots'), ...views, ...before], {
    stdio: 'inherit',
  });
}
