// Screenshots of a map from the dev editor, with its panels hidden, so Claude can see how a
// building or area reads (docs/exteriors.md → Process); with --before, each view paired with
// the same camera on the map as it was at a git ref. Needs `npm run dev` (Vite on 5180).
//
//   node scripts/map-shot.mjs <map> <out-dir> <name>=cx,cy,cz,tx,ty,tz ... [--before <ref>]
//        [--base <url>]
//
// Each view is a camera at (cx, cy, cz) looking at (tx, ty, tz), in map meters; it's saved
// as <out-dir>/<name>.png. Use several per look: each side, one at street level (cy about 2),
// one from above. The map is the file on disk (the editor loads it fresh).
// --before <ref>  each <name>.png is the ref's map (left) beside the one on disk (right), same
//                 camera. The ref's map and prefab files are served in place of the disk's,
//                 through the same dev server, so only content differs, not the renderer.
// --game          the map as the raid draws it (the dev page /map-view: buildMap and its baked
//                 shadows, docs/features/lighting.md) instead of the editor's view of it.
// --bake-pair     with --game implied: each view without the baked shadows (left) beside
//                 with them (right). Bake first: node scripts/light-bake.mjs <map>.
//                 --game draws far chunks without their small detail, as the raid does.
// --detail-pair   with --game implied: each view with every chunk's small detail (left)
//                 beside the raid's far chunks without it (right): what PF-6 leaves out.
// --light <file>  with --game implied: this bake file in place of the map's own, to try a
//                 change to the light before the whole map is baked again.
// --bodies x,y,z;x,y,z  with --game: the mannequin standing at each point (its feet), as dark
//                 as a raid draws a character there.
// --flashes x,y,z;boom:x,y,z  with --game: a shot's flash (or with boom:, an explosion's) at
//                 its brightest at each point; boom: draws its fireball and shockwave too.
// --lights x,y,z,tx,ty,tz;...  with --game: another player's flashlight at each point, shining
//                 toward the second, with its lens and its glare as the camera gets it.
// --torch         with --game: your own flashlight on, from the camera.
/* global window, document -- page.evaluate runs these in the browser */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync } from 'node:fs';
import { chromium } from 'playwright';

const args = process.argv.slice(2);
const flag = (k) => {
  const i = args.indexOf(k);
  return i >= 0 ? args.splice(i, 2)[1] : undefined;
};
const base = flag('--base') ?? 'http://localhost:5180';
const ref = flag('--before');
const bodies = flag('--bodies');
const flashes = flag('--flashes');
const light = flag('--light');
const lights = flag('--lights');
const torch = args.includes('--torch');
const bakePair = args.includes('--bake-pair');
const detailPair = args.includes('--detail-pair');
const game = bakePair || detailPair || !!light || !!lights || torch || args.includes('--game');
for (const f of ['--torch', '--bake-pair', '--detail-pair', '--game'])
  if (args.includes(f)) args.splice(args.indexOf(f), 1);
if ([bakePair, detailPair, !!ref].filter(Boolean).length > 1) {
  console.error('map-shot: --bake-pair, --detail-pair and --before each make the pair; use one');
  process.exit(2);
}
const [map, out, ...views] = args;
if (!map || !out || !views.length) {
  console.error(
    'usage: node scripts/map-shot.mjs <map> <out-dir> <name>=cx,cy,cz,tx,ty,tz ... [--before <ref>]',
  );
  process.exit(2);
}
const W = 1500;
const H = 950;

/** The ref's copy of a content file, or null when the ref doesn't have it. */
const atRef = (path) => {
  try {
    return execFileSync('git', ['show', `${ref}:${path}`], {
      encoding: 'utf8',
      maxBuffer: 1 << 28,
      stdio: ['ignore', 'pipe', 'ignore'],
    });
  } catch {
    return null;
  }
};
if (ref) {
  try {
    execFileSync('git', ['rev-parse', '--verify', '--quiet', `${ref}^{commit}`], {
      stdio: 'ignore',
    });
  } catch {
    console.error(`map-shot: no git ref "${ref}"`);
    process.exit(2);
  }
  if (atRef(`content/maps/${map}.json`) === null) {
    console.error(`map-shot: ${ref} has no content/maps/${map}.json`);
    process.exit(2);
  }
  // The editor bundles whichever prefab files are on disk now, so one the ref had and the
  // disk doesn't can't be served: the before side draws without it.
  const now = new Set(readdirSync('content/prefabs'));
  const gone = execFileSync('git', ['ls-tree', '--name-only', ref, 'content/prefabs/'], {
    encoding: 'utf8',
  })
    .split('\n')
    .map((p) => p.split('/').pop())
    .filter((f) => f?.endsWith('.json') && !now.has(f));
  if (gone.length)
    console.warn(
      `map-shot: deleted since ${ref}, missing from the before side: ${gone.join(', ')}`,
    );
  let same = true;
  try {
    execFileSync(
      'git',
      ['diff', '--quiet', ref, '--', `content/maps/${map}.json`, 'content/prefabs'],
      {
        stdio: 'ignore',
      },
    );
  } catch {
    same = false;
  }
  if (same) console.warn(`map-shot: ${map} and the prefabs are unchanged since ${ref}`);
}

mkdirSync(out, { recursive: true });
await (await import('./heavy-slot.mjs')).heavySlot('map-shot');
const browser = await chromium.launch({
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});

/** The editor on the map, panels hidden; with `fromRef`, its content from the ref. */
async function openEditor(fromRef) {
  const page = await browser.newPage({ viewport: { width: W, height: H } });
  if (light) await page.route(/\/light\/[^/]+\.bin$/, (route) => route.fulfill({ path: light }));
  page.on('pageerror', (e) =>
    console.error(fromRef ? 'pageerror (before)' : 'pageerror', e.message),
  );
  if (fromRef && ref) {
    const cache = new Map();
    // After Vite hot-reloads a file, its URL reads `?t=<stamp>&import`, not `?import`.
    await page.route(/\/content\/(maps|prefabs)\/[^/?]+\.json\?(?:[^#]*&)?import\b/, (route) => {
      const path = 'content/' + new URL(route.request().url()).pathname.split('/content/')[1];
      if (!cache.has(path)) cache.set(path, atRef(path));
      const text = cache.get(path);
      // new since the ref: the ref's map can't use it, so the disk's copy is as good
      if (text === null) return route.continue();
      return route.fulfill({
        contentType: 'text/javascript',
        body: `export default ${text.trim()};\n`,
      });
    });
  }
  if (game) {
    const bake =
      (bakePair && fromRef ? '&bake=0' : '') + (detailPair && fromRef ? '&detail=all' : '');
    const at =
      (bodies ? `&bodies=${encodeURIComponent(bodies)}` : '') +
      (flashes ? `&flashes=${encodeURIComponent(flashes)}` : '') +
      (lights ? `&lights=${encodeURIComponent(lights)}` : '') +
      (torch ? '&torch=1' : '');
    await page.goto(`${base}/map-view?map=${map}${bake}${at}`, {
      waitUntil: 'domcontentloaded',
      timeout: 120000,
    });
    await page.waitForFunction(() => window.mapView, null, { timeout: 180000 });
    const baked = await page.evaluate(() => window.mapView.baked);
    if (!baked && !(bakePair && fromRef))
      console.warn(`map-shot: no current bake for ${map}: node scripts/light-bake.mjs ${map}`);
  } else {
    await page.goto(`${base}/editor?map=${map}`, {
      waitUntil: 'domcontentloaded',
      timeout: 120000,
    });
    await page.waitForFunction(() => window.editor?.view, null, { timeout: 120000 });
  }
  await page.waitForTimeout(4000);
  // hide everything but the canvas
  await page.evaluate(() => {
    const c = document.querySelector('canvas');
    for (const el of document.body.querySelectorAll('*'))
      if (el !== c && !el.contains(c)) el.style.visibility = 'hidden';
  });
  return page;
}

async function shoot(page, p, path) {
  if (game) {
    await page.evaluate((p) => window.mapView.look(...p), p);
    return page.screenshot({ ...(path && { path }), timeout: 180000 });
  }
  await page.evaluate(([cx, cy, cz, tx, ty, tz]) => {
    const view = window.editor.view;
    view.setLabels(null); // the map's notes, drawn over everything
    view.orbit.target.set(tx, ty, tz);
    view.camera.position.set(cx, cy, cz);
    view.orbit.update();
  }, p);
  await page.waitForTimeout(1500);
  // A big map under SwiftShader on a busy machine can take longer than the 30 s default.
  return page.screenshot({ ...(path && { path }), timeout: 180000 });
}

/** Every view on one editor, then the editor closed: two at once stall under SwiftShader. */
async function shootAll(fromRef) {
  const page = await openEditor(fromRef);
  const shots = [];
  for (const v of views) {
    const [name, cam] = v.split('=');
    // alone, a view is saved as it is; paired, it waits for the sheet
    const path = ref || bakePair || detailPair ? null : `${out}/${name}.png`;
    shots.push(await shoot(page, cam.split(',').map(Number), path));
  }
  await page.close();
  return shots;
}

const before = ref || bakePair || detailPair ? await shootAll(true) : null;
const now = await shootAll(false);
const sheet = before
  ? await browser.newPage({ viewport: { width: W * 2 + 12, height: H + 40 } })
  : null;
const img = (buf) => `data:image/png;base64,${buf.toString('base64')}`;
const label = (t) => `<div style="font:600 22px system-ui;padding:6px 10px;color:#fff">${t}</div>`;
for (const [i, v] of views.entries()) {
  const file = `${out}/${v.split('=')[0]}.png`;
  if (sheet) {
    await sheet.setContent(
      `<body style="margin:0;background:#222;display:flex;gap:12px">
        <div>${label(ref ? `before: ${ref}` : detailPair ? 'all detail' : 'no baked light')}<img src="${img(before[i])}" width="${W}" height="${H}"></div>
        <div>${label(ref ? 'now: on disk' : detailPair ? 'as the raid draws it' : 'baked light')}<img src="${img(now[i])}" width="${W}" height="${H}"></div>
      </body>`,
    );
    await sheet.screenshot({ path: file });
  }
  console.log(file);
}
await browser.close();
