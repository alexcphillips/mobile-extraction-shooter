// Each live map's worst view against the phone budgets, worked out in Node without a
// browser (PF-3): the map as the raid draws it (its bake applied, sealed rooms, far chunks
// without their detail, the prop culler) from perf-report.mjs's spots (every player spawn and
// every POI) through eight headings, the camera as the report's. check.mjs runs it when a map,
// a prefab or the renderer changes; exits 1 when a map is over.
//
//   node scripts/draw-budget.mjs [map ...] [--json <file>] [--no-bake]
//
// Triangles and draw calls are the map's own (everything buildMap makes) plus the allowance in
// scripts/perf-budgets.json for what the raid adds over it (characters, the gun, effects),
// against the same budgets perf-report.mjs checks in the browser. A map with no current bake
// is measured as built (no splits, no sealed rooms) and says so: bake it first
// (scripts/light-bake.mjs). The worst spot is listed, so an over-budget map says where.
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { gunzipSync } from 'node:zlib';
import * as THREE from 'three';
import { importTs, readContent, SHARED } from './mapkit/import-ts.mjs';

const ROOT = resolve(import.meta.dirname, '..');
const args = process.argv.slice(2);
const jsonAt = args.includes('--json') ? args[args.indexOf('--json') + 1] : null;
const LIVE = ['calder', 'tutorial'];
const maps = args.filter((a, i) => !a.startsWith('--') && args[i - 1] !== '--json');
const budgets = JSON.parse(readFileSync(resolve(ROOT, 'scripts/perf-budgets.json'), 'utf8'));
/** The report's camera: perf-report.mjs opens a 1280×720 page, a desktop's field of view. */
const FOV = 60;
const ASPECT = 1280 / 720;
const HEADINGS = 8;

const lib = await importTs([
  SHARED,
  'packages/client/src/render/map.ts',
  'packages/client/src/render/light-bake.ts',
  'packages/client/src/render/prop-cull.ts',
]);
const prefabFiles = {};
for (const f of readdirSync(resolve(ROOT, 'content/prefabs')))
  if (f.endsWith('.json')) prefabFiles[`content/prefabs/${f}`] = readContent(`prefabs/${f}`);
const prefabs = lib.loadById(lib.PREFAB_FORMAT, prefabFiles);
const EYE = lib.MOVEMENT.standHeight - lib.MOVEMENT.eyeBelowTop;

/** perf-report.mjs's spots: every player spawn and every POI (the raid's ?at: on the terrain). */
function spotsOf(map) {
  const out = [];
  const ground = new lib.CollisionWorld(map.world).terrain;
  for (const m of map.markers) {
    if (m.type === 'playerSpawn')
      out.push({
        name: `spawn ${m.id}`,
        x: m.x,
        y: m.y ?? ground.heightAt(m.x, m.z),
        z: m.z,
        yaw: m.yaw ?? 0,
      });
    else if (m.type === 'poi')
      out.push({ name: `poi ${m.id}`, x: m.x, y: ground.heightAt(m.x, m.z), z: m.z, yaw: 0 });
  }
  return out;
}

const sphere = new THREE.Sphere();
const frustum = new THREE.Frustum();
const projView = new THREE.Matrix4();

/** One frame's draw calls and triangles of the map, as three would count them. */
function frame(root, camera, heavy = null) {
  camera.updateMatrixWorld(true);
  projView.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  frustum.setFromProjectionMatrix(projView);
  let calls = 0;
  let triangles = 0;
  const walk = (o) => {
    if (!o.visible) return;
    if (o.isMesh) {
      const g = o.geometry;
      let shown = true;
      if (o.frustumCulled) {
        if (o.isInstancedMesh) {
          if (!o.boundingSphere) o.computeBoundingSphere();
          sphere.copy(o.boundingSphere).applyMatrix4(o.matrixWorld);
        } else {
          if (!g.boundingSphere) g.computeBoundingSphere();
          sphere.copy(g.boundingSphere).applyMatrix4(o.matrixWorld);
        }
        shown = frustum.intersectsSphere(sphere);
      }
      const n = g.index ? g.index.count : (g.getAttribute('position')?.count ?? 0);
      const drawn = Math.min(n, g.drawRange.count);
      if (shown && drawn > 0) {
        const groups = Array.isArray(o.material) ? Math.max(1, g.groups.length) : 1;
        calls += groups;
        const t = (drawn / 3) * (o.isInstancedMesh ? o.count : 1);
        triangles += t;
        heavy?.push([o, t]);
      }
    }
    for (const c of o.children) walk(c);
  };
  walk(root);
  return { calls, triangles: Math.round(triangles) };
}

const report = {};
let over = false;
for (const id of maps.length ? maps : LIVE) {
  const raw = readContent(`maps/${id}.json`);
  if (!raw) throw new Error(`no map content/maps/${id}.json`);
  const map = lib.compileMap(
    lib.loadById(lib.MAP_FORMAT, { [`content/maps/${id}.json`]: raw }).get(id),
    prefabs,
  );
  const view = lib.buildMap(map);
  const bakeFile = resolve(ROOT, `packages/client/public/light/${id}.bin`);
  let baked = false;
  if (existsSync(bakeFile) && !args.includes('--no-bake')) {
    const buf = readFileSync(bakeFile);
    const bytes = buf[0] === 0x1f && buf[1] === 0x8b ? gunzipSync(buf) : buf;
    baked = lib.applyBake(map, view, new Uint8Array(bytes));
  }
  const { fogFar } = map.environment;
  const props = new lib.PropCuller(view.instanced, fogFar);
  view.root.updateMatrixWorld(true);
  const camera = new THREE.PerspectiveCamera(FOV, ASPECT, 0.1, fogFar);
  camera.rotation.order = 'YXZ';
  let worst = null;
  const spots = [];
  for (const s of spotsOf(map)) {
    let own = { triangles: 0, calls: 0 };
    for (let k = 0; k < HEADINGS; k++) {
      camera.position.set(s.x, s.y + EYE, s.z);
      camera.rotation.set(0, s.yaw + (k * 2 * Math.PI) / HEADINGS, 0);
      camera.updateMatrixWorld(true);
      props.update(camera);
      lib.showSealed(view, camera.position);
      lib.showDetail(view, camera.position);
      lib.cullChunks(view, camera);
      const f = frame(view.root, camera);
      if (f.triangles > own.triangles) own = { ...f, calls: Math.max(f.calls, own.calls) };
      else own.calls = Math.max(own.calls, f.calls);
      const t = f.triangles + (budgets.raidExtraTriangles ?? 0);
      const c = f.calls + (budgets.raidExtraDraws ?? 0);
      if (!worst || t > worst.triangles)
        worst = {
          spot: s.name,
          at: s,
          heading: k,
          triangles: t,
          calls: Math.max(c, worst?.calls ?? 0),
        };
      else worst.calls = Math.max(worst.calls, c);
    }
    spots.push({ spot: s.name, ...own });
  }
  // The worst view again, its heaviest meshes named: a map over budget says where.
  const heavy = [];
  camera.position.set(worst.at.x, worst.at.y + EYE, worst.at.z);
  camera.rotation.set(0, worst.at.yaw + (worst.heading * 2 * Math.PI) / HEADINGS, 0);
  camera.updateMatrixWorld(true);
  props.update(camera);
  lib.showSealed(view, camera.position);
  lib.showDetail(view, camera.position);
  lib.cullChunks(view, camera);
  frame(view.root, camera, heavy);
  const chunks = new Set(view.chunks.children);
  const box = new THREE.Box3();
  worst.heaviest = heavy
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([o, t]) => {
      const c = box.setFromObject(o).getCenter(new THREE.Vector3());
      const kind = chunks.has(o)
        ? 'chunk'
        : o.isInstancedMesh
          ? `props ${o.name}`
          : o.parent === view.sealed
            ? 'sealed room'
            : 'mesh';
      return `${kind} at ${c.x.toFixed(0)},${c.z.toFixed(0)} ${Math.round(t / 1000)}k`;
    });
  delete worst.at;
  const triOver = worst.triangles > budgets.trianglesWorstSpot;
  const callOver = worst.calls > budgets.drawCallsWorstSpot;
  over ||= triOver || callOver;
  report[id] = { baked, ...worst, spots };
  console.log(
    `${id.padEnd(9)} ${baked ? '' : '(no current bake: as built) '}worst ${worst.spot}: ` +
      `${Math.round(worst.triangles / 1000)}k / ${budgets.trianglesWorstSpot / 1000}k triangles ${triOver ? 'OVER' : 'ok'}, ` +
      `${worst.calls} / ${budgets.drawCallsWorstSpot} draws ${callOver ? 'OVER' : 'ok'}`,
  );
  if (triOver || callOver) console.log(`          heaviest there: ${worst.heaviest.join('; ')}`);
}
if (jsonAt) writeFileSync(jsonAt, JSON.stringify(report, null, 2));
process.exit(over ? 1 : 0);
