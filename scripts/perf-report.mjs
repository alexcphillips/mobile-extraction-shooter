// What the game costs to draw, load and download (PF-1): each live map's raid opened in a
// headless browser on fixed spots, measured, and one short table per map. Needs `npm run dev`
// (Vite on 5180; the Worker on 8787 for the lobby time, skipped if it's down), or --build.
// --build  a perf build (vite build --mode perf: a production build that keeps the play-test
//          page; src/dev/perf-build.ts) served here instead of the dev server, so the raid
//          frees what a player's build frees and its memory is measured: what the page holds
//          (JS and its buffers, after a collection) and the GPU estimate. Exits 1 when any
//          budget is over. Run it by hand or before a deploy (PF-3); check.mjs runs the fast
//          budgets (draw-budget.mjs, download-budget.mjs).
// Every raid is seeded and stepped (?seed=1&stepped): the sim waits until the minute, then
// takes a tick every second frame (a phone at 60 fps), so the minute plays out the same each
// run.
//
//   node scripts/perf-report.mjs [--maps port,calder] [--quick] [--no-build] [--minute <s>]
//        [--alloc] [--json <file>] [--base <url>]
//
// Per map, through the play-test page (the map from disk, the new-player kit, ?peaceful so
// the scripted player lives):
//   spots   every player spawn, the busiest place (the POI with the most loot and enemy spawns
//           within 30 m) and, unless --quick, every other POI; at each, the view turned through
//           eight headings and the worst kept. "widest" is the worst spot of all.
//           Draw calls and triangles are one frame's, all passes.
//   scene   geometries and textures alive, a GPU memory estimate (every geometry's buffers and
//           every texture's pixels, as uploaded), the JS heap after load.
//   minute  at the widest spot, walking and turning for --minute seconds (60), the frame rate
//           unlocked (no vsync), so a frame's time is its own work: frame time (median, 95th
//           percentile, frames over 50 ms), garbage collections (drops in the heap of 0.5 MB or
//           more, sampled each frame) and allocation per frame (the heap's rises).
//   alloc   with --alloc, where the minute's allocation came from (a sampled heap profile),
//           by the game's own function and its callers: start there when a map's allocation
//           is over budget. With --build the build isn't minified then, so the names read;
//           its download sizes aren't a player's.
//   kit     the heaviest-drawn enemy in the raid: its triangles and meshes (draw calls).
//   load    page open to the raid's first frame (median of the loads), the map's nav bake.
// Then the client build's files (raw and gzipped; --no-build reuses packages/client/dist) and
// the time from page open to the lobby, signed in as look.mjs's local test account.
//
// Frame times come from the Mac's GPU (Metal through ANGLE), so read them against each other,
// not as the phone's. The AI count is the raid's start (scav waves fill the rest later), and
// the GPU number is an estimate: the driver adds its own.
/* global window, document, globalThis, performance, requestAnimationFrame -- page.evaluate */
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import { chromium } from 'playwright';
import { importTs, SHARED, readContent } from './mapkit/import-ts.mjs';

const ROOT = resolve(import.meta.dirname, '..');
const args = process.argv.slice(2);
const opt = (f) => (args.includes(f) ? args[args.indexOf(f) + 1] : undefined);
const BUILD = args.includes('--build');
let base = opt('--base') ?? 'http://localhost:5180';
const MAPS = (opt('--maps') ?? 'port,calder').split(',');
const QUICK = args.includes('--quick');
const ALLOC = args.includes('--alloc');

/**
 * A sampled heap profile's allocation, by the game's own function that made it and the two
 * that called it (a library's allocation is put on the game's code that called into it).
 */
function allocSites(profile) {
  const sites = new Map();
  const walk = (n, stack) => {
    const f = n.callFrame;
    const file = f.url.split('/').slice(-2).join('/').replace(/\?.*$/, '');
    const lib = !file || file.includes('deps/') || file.includes('node_modules');
    const here = `${file}:${f.functionName || '(anon)'}`;
    const own = lib ? stack : [here, ...stack].slice(0, 3);
    if (n.selfSize) {
      const key = (lib ? `${f.functionName || '(native)'} in ` : '') + own.join(' <- ');
      sites.set(key, (sites.get(key) ?? 0) + n.selfSize);
    }
    for (const c of n.children) walk(c, own);
  };
  walk(profile.head, []);
  const total = [...sites.values()].reduce((a, b) => a + b, 0);
  return {
    totalMB: total / 1048576,
    top: [...sites]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 30)
      .map(([site, b]) => ({ site, mb: b / 1048576 })),
  };
}
const MINUTE = Number(opt('--minute') ?? 60);
const HEADINGS = 8;

const host = new URL(base).hostname;
if (!/^(localhost|127\.|192\.168\.|10\.)/.test(host))
  throw new Error(`refusing ${host}: local dev servers only`);

const lib = await importTs([SHARED]);
const prefabFiles = readdirSync(resolve(ROOT, 'content/prefabs'))
  .filter((f) => f.endsWith('.json'))
  .map((f) => JSON.parse(readFileSync(resolve(ROOT, 'content/prefabs', f), 'utf8')));
const prefabs = lib.loadById(
  lib.PREFAB_FORMAT,
  Object.fromEntries(prefabFiles.map((p) => [`content/prefabs/${p.id}.json`, p])),
);
const compile = (id) =>
  lib.compileMap(
    lib
      .loadById(lib.MAP_FORMAT, { [`content/maps/${id}.json`]: readContent(`maps/${id}.json`) })
      .get(id),
    prefabs,
  );

/** Spots to measure: [name, query] */
function spotsOf(map) {
  const out = [];
  const markers = map.markers;
  for (const m of markers.filter((m) => m.type === 'playerSpawn'))
    out.push({ name: `spawn ${m.id}`, q: `spawn=${encodeURIComponent(m.id)}`, kind: 'spawn' });
  const pois = markers.filter((m) => m.type === 'poi');
  const near = (p) =>
    markers.filter(
      (m) =>
        (m.type === 'lootContainer' || m.type === 'lootSpawn' || m.type === 'enemySpawn') &&
        Math.hypot(m.x - p.x, m.z - p.z) < 30,
    ).length;
  const ranked = pois.map((p) => [p, near(p)]).sort((a, b) => b[1] - a[1]);
  ranked.forEach(([p, n], k) => {
    if (QUICK && k > 0) return;
    out.push({
      name: `${k === 0 ? 'busiest' : 'poi'} ${p.id}`,
      q: `at=${p.x.toFixed(1)},${p.z.toFixed(1)}`,
      kind: k === 0 ? 'busiest' : 'poi',
      around: n,
    });
  });
  return out;
}

await (await import('./heavy-slot.mjs')).heavySlot('perf-report');
if (BUILD) base = await servePerfBuild();

/**
 * Builds the perf build and serves it on a free local port, cross-origin isolated (so the
 * page can measure its own memory), every unknown path answered with the app's page.
 */
async function servePerfBuild() {
  const { createServer } = await import('node:http');
  const { extname } = await import('node:path');
  const out = resolve(ROOT, 'node_modules/.cache/perf-build');
  process.stderr.write('building the perf build…\n');
  // With --alloc the names stay readable, so the profile names the game's own functions.
  const readable = ALLOC ? ['--minify', 'false'] : [];
  const build = ['vite', 'build', '--mode', 'perf', '--outDir', out, '--emptyOutDir'];
  execFileSync('npx', [...build, ...readable], {
    cwd: resolve(ROOT, 'packages/client'),
    stdio: 'ignore',
  });
  const TYPES = {
    '.html': 'text/html',
    '.js': 'text/javascript',
    '.css': 'text/css',
    '.json': 'application/json',
    '.webmanifest': 'application/manifest+json',
    '.png': 'image/png',
    '.glb': 'model/gltf-binary',
    '.bin': 'application/octet-stream',
    '.wasm': 'application/wasm',
  };
  const server = createServer((req, res) => {
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    let file = resolve(out, `.${path}`);
    if (!file.startsWith(out) || !existsSync(file) || statSync(file).isDirectory())
      file = resolve(out, 'index.html');
    res.writeHead(200, {
      'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream',
      'Cross-Origin-Opener-Policy': 'same-origin',
      'Cross-Origin-Embedder-Policy': 'require-corp',
    });
    res.end(readFileSync(file));
  });
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  server.unref();
  return `http://127.0.0.1:${server.address().port}`;
}
const browser = await chromium.launch({
  args: [
    '--enable-gpu',
    '--use-angle=metal',
    '--ignore-gpu-blocklist',
    '--enable-precise-memory-info',
    '--disable-gpu-vsync',
    '--disable-frame-rate-limit',
  ],
});
const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
// Vite's live reload, answered by a socket that never speaks or closes: other sessions save
// files all the time, and each save would reload the page in the middle of a measurement.
const devHost = new URL(base).host;
await context.routeWebSocket(
  (url) => url.host === devHost,
  () => {},
);
let page = await context.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));

/** Puts a map and every prefab where the play-test page reads them (play-test-handoff.ts). */
async function handOff(mapId) {
  await page.goto(`${base}/perf?chars=0&boxes=0`);
  const map = JSON.parse(readFileSync(resolve(ROOT, `content/maps/${mapId}.json`), 'utf8'));
  await page.evaluate(
    (files) =>
      new Promise((res, rej) => {
        const r = indexedDB.open('mes-map-editor', 1);
        r.onupgradeneeded = () => r.result.createObjectStore('handoff');
        r.onsuccess = () => {
          const tx = r.result.transaction('handoff', 'readwrite');
          tx.objectStore('handoff').put(files, 'playTest');
          tx.oncomplete = res;
          tx.onerror = () => rej(tx.error);
        };
        r.onerror = () => rej(r.error);
      }),
    { map, prefabs: prefabFiles },
  );
}

/** Opens the raid at a spot; ms from page open to its first frames. */
async function open(q) {
  const t0 = Date.now();
  await page.goto(`${base}/play-test?peaceful&seed=1&stepped&${q}`, { timeout: 120_000 });
  await page.waitForFunction(() => globalThis.__raid?.renderer?.info.render.frame > 0, null, {
    timeout: 60_000,
  });
  const first = Date.now() - t0;
  // shaders and chunks settle
  await page.waitForFunction(() => globalThis.__raid.renderer.info.render.frame > 30, null, {
    timeout: 60_000,
  });
  return first;
}

/** The worst of eight headings: draws and triangles of one frame. */
const headings = () =>
  page.evaluate(async (n) => {
    const R = globalThis.__raid;
    const frames = (k) =>
      new Promise((res) => {
        const end = R.renderer.info.render.frame + k;
        const f = () => (R.renderer.info.render.frame >= end ? res() : requestAnimationFrame(f));
        requestAnimationFrame(f);
      });
    let worst = { calls: 0, triangles: 0, heading: 0 };
    const start = R.controls.yaw;
    for (let k = 0; k < n; k++) {
      R.controls.yaw = start + (k * 2 * Math.PI) / n;
      R.controls.pitch = 0;
      await frames(3);
      const { calls, triangles } = R.renderer.info.render;
      if (triangles > worst.triangles) worst = { calls, triangles, heading: k };
    }
    R.controls.yaw = start;
    return { ...worst, ai: R.enemies.length };
  }, HEADINGS);

/** What's alive in the scene and on the GPU, roughly, and the heap. */
const sceneCost = () =>
  page.evaluate(() => {
    const R = globalThis.__raid;
    const geoms = new Set();
    const texes = new Set();
    R.scene.traverse((o) => {
      if (o.geometry) geoms.add(o.geometry);
      const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
      for (const m of mats) for (const v of Object.values(m)) if (v && v.isTexture) texes.add(v);
      if (o.isInstancedMesh) geoms.add({ attributes: { i: o.instanceMatrix, c: o.instanceColor } });
    });
    let bytes = 0;
    for (const g of geoms) {
      // a build frees what's uploaded (PF-5): the size it had is kept as freedBytes
      const size = (a) => a?.array?.byteLength ?? a?.freedBytes ?? 0;
      for (const a of Object.values(g.attributes ?? {})) bytes += size(a);
      bytes += size(g.index);
    }
    for (const t of texes) {
      const img = t.image;
      if (img?.width && img?.height)
        bytes += img.width * img.height * 4 * (t.generateMipmaps ? 1.33 : 1);
    }
    return {
      geometries: R.renderer.info.memory.geometries,
      textures: R.renderer.info.memory.textures,
      gpuMB: bytes / 1048576,
      heapMB: (performance.memory?.usedJSHeapSize ?? 0) / 1048576,
    };
  });

/**
 * What the raid holds once loaded, after a collection: the page's own memory (the JS heap,
 * the DOM's and the buffers' backing stores, from DevTools) and the GPU estimate.
 */
async function raidMemory() {
  const cdp = await context.newCDPSession(page);
  await cdp.send('HeapProfiler.collectGarbage');
  // the JS heap, the DOM's, and the buffers' backing stores (the map's arrays, until freed)
  const u = await cdp.send('Runtime.getHeapUsage');
  await cdp.detach();
  const parts = [u.usedSize, u.embedderHeapUsedSize, u.backingStorageSize];
  const how = parts.every((v) => typeof v === 'number') ? 'JS, DOM and buffers' : 'JS heap only';
  const { gpuMB } = await sceneCost();
  const pageMB = parts.reduce((n, v) => n + (v ?? 0), 0) / 1048576;
  return { pageMB, gpuMB, totalMB: pageMB + gpuMB, how };
}

/** The heaviest enemy as drawn: triangles and meshes. */
const heaviestKit = () =>
  page.evaluate(() => {
    let best = { triangles: 0, meshes: 0 };
    for (const e of globalThis.__raid.enemies) {
      let triangles = 0;
      let meshes = 0;
      e.body.root.traverse((o) => {
        if (!o.isMesh || !o.visible || !o.geometry) return;
        const g = o.geometry;
        const n = g.index ? g.index.count : (g.attributes.position?.count ?? 0);
        triangles += (n / 3) * (o.isInstancedMesh ? o.count : 1);
        meshes++;
      });
      if (triangles > best.triangles) best = { triangles: Math.round(triangles), meshes };
    }
    return best;
  });

/** Walks and turns for `secs`, sampling frame time and the heap every frame. */
async function minute(secs) {
  await page
    .locator('canvas#scene')
    .focus()
    .catch(() => {});
  await page.keyboard.down('KeyW');
  const r = await page.evaluate(
    (ms) =>
      new Promise((res) => {
        const R = globalThis.__raid;
        const times = [];
        /** Each frame over 50 ms: which frame of the minute, and how long. */
        const long = [];
        let gcs = 0;
        let alloc = 0;
        let lastHeap = performance.memory.usedJSHeapSize;
        let last = performance.now();
        const t0 = last;
        // a stepped raid (?stepped): a tick every second frame from here, as a phone at 60
        // frames a second, for a minute's worth of frames, so it plays out the same each run
        const ticks = Math.round((ms / 1000) * 60);
        R.step.go = true;
        const f = (now) => {
          times.push(now - last);
          if (now - last > 50) long.push({ frame: times.length, ms: Math.round(now - last) });
          last = now;
          R.controls.yaw += 0.012; // a slow look round while walking
          const heap = performance.memory.usedJSHeapSize;
          if (heap < lastHeap - 512 * 1024) gcs++;
          else if (heap > lastHeap) alloc += heap - lastHeap;
          lastHeap = heap;
          if (times.length < ticks) requestAnimationFrame(f);
          else {
            R.step.go = false;
            times.sort((a, b) => a - b);
            res({
              frames: times.length,
              median: times[Math.floor(times.length / 2)],
              p95: times[Math.floor(times.length * 0.95)],
              over50: times.filter((t) => t > 50).length,
              long,
              gcs,
              allocMBs: alloc / 1048576 / ((now - t0) / 1000),
              allocKB: alloc / 1024 / times.length,
            });
          }
        };
        requestAnimationFrame(f);
      }),
    secs * 1000,
  );
  await page.keyboard.up('KeyW');
  return r;
}

const gz = (buf) => gzipSync(buf).length;
const kb = (n) => `${Math.round(n / 1024)} KB`;
const mb = (n) => `${(n / 1048576).toFixed(1)} MB`;
const k = (n) => `${Math.round(n / 1000)}k`;
const pad = (s, n) => String(s).padEnd(n);
const median = (l) => [...l].sort((a, b) => a - b)[Math.floor(l.length / 2)];
const report = { maps: {}, build: null, lobbyMs: null, gpu: null };

for (const mapId of MAPS) {
  const map = compile(mapId);
  await handOff(mapId);
  const rows = [];
  const loads = [];
  let cost = null;
  const failed = [];
  for (const s of spotsOf(map)) {
    try {
      loads.push(await open(s.q));
    } catch (e) {
      // A spot the raid won't start at (no floor there, a page error): listed, not fatal.
      failed.push(`${s.name} (${errors.at(-1) ?? e.message.split('\n')[0]})`);
      process.stderr.write(`${mapId} ${s.name}: failed\n`);
      // a stuck page takes every later load with it: start a fresh one
      await page.close().catch(() => {});
      page = await context.newPage();
      page.on('pageerror', (err) => errors.push(err.message));
      continue;
    }
    report.gpu ??= await page.evaluate(() => {
      const gl = globalThis.__raid.renderer.getContext();
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'unknown';
    });
    const h = await headings();
    rows.push({ ...s, ...h });
    if (s.kind === 'busiest') cost = await sceneCost();
    process.stderr.write(`${mapId} ${s.name}: ${h.calls} draws ${k(h.triangles)} tris\n`);
  }
  if (!rows.length) {
    report.maps[mapId] = { rows, failed };
    continue;
  }
  const widest = rows.reduce((a, r) => (r.triangles > a.triangles ? r : a));
  // a failed spot can leave the page stuck: one more try on a fresh page
  await open(widest.q).catch(async () => {
    await page.close().catch(() => {});
    page = await context.newPage();
    page.on('pageerror', (err) => errors.push(err.message));
    await handOff(mapId);
    return open(widest.q);
  });
  await page.evaluate(
    (k8) => (globalThis.__raid.controls.yaw += (k8 * 2 * Math.PI) / 8),
    widest.heading,
  );
  const kit = await heaviestKit();
  const memory = await raidMemory();
  const cdp = ALLOC ? await context.newCDPSession(page) : null;
  if (cdp) {
    await cdp.send('HeapProfiler.enable');
    await cdp.send('HeapProfiler.startSampling', {
      samplingInterval: 4096,
      includeObjectsCollectedByMinorGC: true,
      includeObjectsCollectedByMajorGC: true,
    });
  }
  const walk = await minute(MINUTE);
  const alloc = cdp ? allocSites((await cdp.send('HeapProfiler.stopSampling')).profile) : null;
  const mapJson = readFileSync(resolve(ROOT, `content/maps/${mapId}.json`));
  report.maps[mapId] = {
    rows,
    failed,
    widest: widest.name,
    cost,
    kit,
    memory,
    walk,
    alloc,
    loads,
    mapJson: mapJson.length,
    mapJsonGz: gz(mapJson),
    nav: null,
  };
}

// The client build's files.
if (!args.includes('--no-build')) {
  process.stderr.write('building the client…\n');
  // A build broken by other work in the tree mustn't throw away the minutes measured above.
  try {
    execFileSync('npm', ['run', 'build', '-w', '@mes/client'], { cwd: ROOT, stdio: 'ignore' });
  } catch {
    process.stderr.write('the build failed (npm run build -w @mes/client): using the last one\n');
  }
}
const dist = resolve(ROOT, 'packages/client/dist');
const files = [];
const walkDir = (d) => {
  for (const f of readdirSync(d, { withFileTypes: true })) {
    const p = join(d, f.name);
    if (f.isDirectory()) walkDir(p);
    else {
      const buf = readFileSync(p);
      files.push({ file: p.slice(dist.length + 1), raw: buf.length, gz: gz(buf) });
    }
  }
};
try {
  walkDir(dist);
  report.build = files.sort((a, b) => b.gz - a.gz);
  for (const [id, m] of Object.entries(report.maps))
    m.nav = files.find((f) => f.file === `nav/${id}.bin`)?.raw ?? null;
} catch {
  report.build = null;
}

// Page open to the lobby, signed in.
try {
  const login = { username: 'claude-test', password: 'claude-test-local' };
  let res = await page.request.post(`${base}/api/login`, { data: login });
  if (!res.ok() && (await res.json().catch(() => null))?.error === 'wrong-login')
    res = await page.request.post(`${base}/api/register`, { data: login });
  if (res.ok()) {
    const times = [];
    for (let i = 0; i < 3; i++) {
      const t0 = Date.now();
      await page.goto(`${base}/`);
      await page.locator('.menu.lobby').first().waitFor({ timeout: 60_000 });
      times.push(Date.now() - t0);
    }
    report.lobbyMs = median(times);
  }
} catch (e) {
  report.lobbyMs = `skipped: ${e.message.split('\n')[0]}`;
}
await browser.close();

// The tables.
console.log(`GPU: ${report.gpu}`);
for (const [id, m] of Object.entries(report.maps)) {
  console.log(`\n${id}: worst heading of ${HEADINGS} per spot, one frame, all passes`);
  console.log(`  ${pad('spot', 34)}${pad('draws', 7)}${pad('tris', 7)}AI drawn`);
  const spawns = m.rows.filter((r) => r.kind === 'spawn');
  const show = [
    ...spawns.sort((a, b) => b.triangles - a.triangles).slice(0, 2),
    ...m.rows.filter((r) => r.kind === 'busiest'),
    ...(m.rows.find((r) => r.name === m.widest && r.kind === 'poi')
      ? [m.rows.find((r) => r.name === m.widest)]
      : []),
  ];
  for (const r of show)
    console.log(
      `  ${pad(r.name.slice(0, 33), 34)}${pad(r.calls, 7)}${pad(k(r.triangles), 7)}${r.ai}`,
    );
  const all = m.rows;
  console.log(
    `  ${pad(`all ${all.length} spots: median / worst`, 34)}${pad(`${median(all.map((r) => r.calls))}/${Math.max(...all.map((r) => r.calls))} `, 8)}${k(median(all.map((r) => r.triangles)))}/${k(Math.max(...all.map((r) => r.triangles)))}`,
  );
  console.log(`  widest: ${m.widest}`);
  if (m.failed.length) console.log(`  spots that wouldn't load: ${m.failed.join(', ')}`);
  if (m.cost)
    console.log(
      `  scene: ${m.cost.geometries} geometries, ${m.cost.textures} textures, ~${m.cost.gpuMB.toFixed(0)} MB GPU buffers, JS heap ${m.cost.heapMB.toFixed(0)} MB`,
    );
  const w = m.walk;
  console.log(
    `  ${MINUTE} s walking at the widest: frame ${w.median.toFixed(1)} median / ${w.p95.toFixed(1)} p95 ms, ${w.over50} over 50 ms; ${w.frames} frames, ${w.gcs} GCs, ${w.allocKB.toFixed(0)} KB allocated a frame`,
  );
  if (w.long.length)
    console.log(`  long frames: ${w.long.map((l) => `frame ${l.frame} ${l.ms} ms`).join(', ')}`);
  console.log(`  heaviest enemy drawn: ${k(m.kit.triangles)} tris, ${m.kit.meshes} meshes`);
  if (m.memory)
    console.log(
      `  memory at the widest spot: ${m.memory.totalMB.toFixed(0)} MB ` +
        `(page ${m.memory.pageMB.toFixed(0)} MB, ${m.memory.how}; GPU estimate ${m.memory.gpuMB.toFixed(0)} MB)`,
    );
  if (m.alloc) {
    console.log(`  where the minute's ${m.alloc.totalMB.toFixed(0)} MB was allocated (sampled):`);
    for (const a of m.alloc.top) console.log(`    ${a.mb.toFixed(1).padStart(6)} MB  ${a.site}`);
  }
  console.log(
    `  load: ${(median(m.loads) / 1000).toFixed(1)} s to first frame (median of ${m.loads.length}); map JSON ${kb(m.mapJson)} (${kb(m.mapJsonGz)} gz)${m.nav !== null ? `, nav ${kb(m.nav)}` : ', no nav bake in the build'}`,
  );
}
if (report.build) {
  const raw = report.build.reduce((s, f) => s + f.raw, 0);
  const gzAll = report.build.reduce((s, f) => s + f.gz, 0);
  console.log(
    `\nbuild: ${report.build.length} files, ${mb(raw)} raw, ${mb(gzAll)} gzipped; largest:`,
  );
  for (const f of report.build.slice(0, 6))
    console.log(`  ${pad(f.file.slice(0, 44), 46)}${pad(kb(f.raw), 10)}${kb(f.gz)} gz`);
}
console.log(
  `lobby: ${typeof report.lobbyMs === 'number' ? `${(report.lobbyMs / 1000).toFixed(1)} s from page open, signed in` : (report.lobbyMs ?? 'skipped: no sign-in')}`,
);
if (errors.length) console.log(`page errors: ${[...new Set(errors)].slice(0, 5).join(' | ')}`);
const json = opt('--json');
if (json) writeFileSync(json, JSON.stringify(report, null, 1));

// Against the budgets (perf-budgets.json): the worst of every map measured.
const budgets = JSON.parse(readFileSync(resolve(ROOT, 'scripts/perf-budgets.json'), 'utf8'));
const maps = Object.values(report.maps).filter((m) => m.rows.length);
const worst = (f) => Math.max(...maps.map(f));
const checks = [
  [
    'triangles, worst spot',
    worst((m) => Math.max(...m.rows.map((r) => r.triangles))),
    budgets.trianglesWorstSpot,
    k,
  ],
  [
    'draw calls, worst spot',
    worst((m) => Math.max(...m.rows.map((r) => r.calls))),
    budgets.drawCallsWorstSpot,
    String,
  ],
  [
    'KB allocated a frame',
    worst((m) => m.walk?.allocKB ?? 0),
    budgets.allocatedKBPerFrame,
    (v) => v.toFixed(0),
  ],
  [
    'frames over 50 ms a minute',
    worst((m) => ((m.walk?.over50 ?? 0) * 60) / MINUTE),
    budgets.framesOver50msPerMinute,
    (v) => v.toFixed(0),
  ],
  [
    'heaviest enemy, triangles',
    worst((m) => m.kit?.triangles ?? 0),
    budgets.heaviestEnemyTriangles,
    k,
  ],
  ['heaviest enemy, draws', worst((m) => m.kit?.meshes ?? 0), budgets.heaviestEnemyDraws, String],
  ['map JSON, KB gz', worst((m) => m.mapJsonGz / 1024), budgets.mapJsonGzKB, (v) => v.toFixed(0)],
];
if (report.build) {
  // as download-budget.mjs: the app and the heaviest map's bakes, which its raid fetches
  // as download-budget.mjs has it: the bakes, the map's JSON and its deploy screen pictures
  const mapOf = (f) =>
    f.file.match(/^(?:light|nav)\/([^/]+)\.bin$/)?.[1] ??
    f.file.match(/^assets\/map-(.+)-[\w-]{8}\.js$/)?.[1] ??
    f.file.match(/^assets\/overview-(.+?)(?:-\d+)?-[0-9a-f]{8}\.png$/)?.[1] ??
    null;
  const byMap = new Map();
  for (const f of report.build)
    if (mapOf(f)) byMap.set(mapOf(f), (byMap.get(mapOf(f)) ?? 0) + f.gz);
  const total =
    (report.build.filter((f) => !mapOf(f)).reduce((n, f) => n + f.gz, 0) +
      Math.max(0, ...byMap.values())) /
    1048576;
  const script =
    Math.max(...report.build.filter((f) => f.file.endsWith('.js')).map((f) => f.gz)) / 1048576;
  checks.push(['download, MB gz', total, budgets.downloadGzMB, (v) => v.toFixed(1)]);
  checks.push(['largest script, MB gz', script, budgets.largestScriptGzMB, (v) => v.toFixed(2)]);
}
console.log('\nbudgets (perf-budgets.json): worst of the maps measured');
for (const [name, v, max, f] of checks)
  console.log(
    `  ${pad(name, 30)}${pad(f(v), 9)}${pad(`/ ${f(max)}`, 11)}${v > max ? 'OVER' : 'ok'}`,
  );
if (BUILD) {
  const mem = worst((m) => m.memory?.totalMB ?? 0);
  const row = ['raid memory, MB', mem, budgets.raidMemoryMB, (v) => v.toFixed(0)];
  checks.push(row);
  console.log(
    `  ${pad(row[0], 30)}${pad(row[3](mem), 9)}${pad(`/ ${budgets.raidMemoryMB}`, 11)}${mem > budgets.raidMemoryMB ? 'OVER' : 'ok'}`,
  );
} else
  console.log(
    `  ${pad('raid memory, MB', 30)}not measured: the dev server keeps what a build frees (--build)`,
  );
if (BUILD && checks.some(([, v, max]) => v > max)) process.exitCode = 1;
