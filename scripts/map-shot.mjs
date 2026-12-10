// Screenshots of a map from the dev editor, with its panels hidden, so Claude can see how a
// building or area reads (docs/exteriors.md → Process). Needs `npm run dev` (Vite on 5180).
//
//   node scripts/map-shot.mjs <map> <out-dir> <name>=cx,cy,cz,tx,ty,tz ... [--base <url>]
//
// Each view is a camera at (cx, cy, cz) looking at (tx, ty, tz), in map meters; it's saved
// as <out-dir>/<name>.png. Use several per look: each side, one at street level (cy about 2),
// one from above. The map is the file on disk (the editor loads it fresh).
/* global window, document -- page.evaluate runs these in the browser */
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const args = process.argv.slice(2);
const bi = args.indexOf('--base');
const base = bi >= 0 ? args.splice(bi, 2)[1] : 'http://localhost:5180';
const [map, out, ...views] = args;
if (!map || !out || !views.length) {
  console.error('usage: node scripts/map-shot.mjs <map> <out-dir> <name>=cx,cy,cz,tx,ty,tz ...');
  process.exit(2);
}
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage({ viewport: { width: 1500, height: 950 } });
page.on('pageerror', (e) => console.error('pageerror', e.message));
await page.goto(`${base}/editor?map=${map}`);
await page.waitForFunction(() => window.editor?.view, null, { timeout: 120000 });
await page.waitForTimeout(4000);
// hide everything but the canvas
await page.evaluate(() => {
  const c = document.querySelector('canvas');
  for (const el of document.body.querySelectorAll('*'))
    if (el !== c && !el.contains(c)) el.style.visibility = 'hidden';
});
for (const v of views) {
  const [name, rest] = v.split('=');
  const p = rest.split(',').map(Number);
  await page.evaluate(([cx, cy, cz, tx, ty, tz]) => {
    const view = window.editor.view;
    view.setLabels(null); // the map's notes, drawn over everything
    view.orbit.target.set(tx, ty, tz);
    view.camera.position.set(cx, cy, cz);
    view.orbit.update();
  }, p);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${out}/${name}.png` });
  console.log(`${out}/${name}.png`);
}
await browser.close();
