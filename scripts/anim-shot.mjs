// Screenshots a clip's filmstrip (CH-4a): frames across one cycle from the side and the
// front on a ground line, and the trails of the ankles, toes and wrists over the cycle
// (/bodies?body=film, bodies/film.ts). A legs clip shows with its <id>-upper clip, or the
// arms hanging. Its numbers are `node scripts/anim-check.mjs --clips <id>`. Needs
// `npm run dev` (Vite on 5180).
//
// A gun action (CH-6a, content/actions) by its id shows held, at a gun's reload time
// (--gun, default the akm or m9a3), its trails the wrists and the magazine. A med action
// (CH-6b, content/med-actions) likewise, with the gun carried and an item in the hand (--item).
// `hold` (CH-6c) shows a gun's hold across the look, from −1.4 rad down to 1.4 up (--aim 1 aimed).
//
//   node scripts/anim-shot.mjs <clip or action> [--frames 8] [--kit '{"armor":"plate-carrier"}']
//                              [--outfit scav-2] [--gun akm] [--item bandage] [--aim 1] [--upper] [--out <file>]
//                              [--base <url>]
// --upper  a closer view on the chest and arms
import { chromium } from 'playwright';
import { heavySlot } from './heavy-slot.mjs';

const args = process.argv.slice(2);
const id = args.shift();
if (!id || id.startsWith('--')) throw new Error('usage: anim-shot.mjs <clip> [options]');
const opt = {
  frames: 8,
  kit: null,
  outfit: null,
  gun: null,
  item: null,
  aim: null,
  view: null,
  out: `anim-${id}.png`,
  base: 'http://localhost:5180',
};
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a === '--frames') opt.frames = Number(args[++i]);
  else if (a === '--kit') opt.kit = args[++i];
  else if (a === '--outfit') opt.outfit = args[++i];
  else if (a === '--gun') opt.gun = args[++i];
  else if (a === '--item') opt.item = args[++i];
  else if (a === '--aim') opt.aim = args[++i];
  else if (a === '--upper') opt.view = 'upper';
  else if (a === '--out') opt.out = args[++i];
  else if (a === '--base') opt.base = args[++i];
  else throw new Error(`unknown option ${a}`);
}

const query = new URLSearchParams({ body: 'film', clip: id, frames: String(opt.frames) });
if (opt.kit) query.set('kit', opt.kit);
if (opt.outfit) query.set('outfit', opt.outfit);
if (opt.gun) query.set('gun', opt.gun);
if (opt.item) query.set('item', opt.item);
if (opt.aim) query.set('aim', opt.aim);
if (opt.view) query.set('view', opt.view);
await heavySlot('anim-shot');
const browser = await chromium.launch();
// The page's cells: 70 px of labels, then 150 px a frame and one for the trails; two rows.
const page = await browser.newPage({
  viewport: { width: 70 + (opt.frames + 1) * 150, height: 22 + 2 * 230 },
});
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.goto(`${opt.base}/bodies?${query}`).catch(async () => {
  await browser.close();
  console.error(`can't reach ${opt.base}: start the dev server (npm run dev) or pass --base`);
  process.exit(1);
});
await page.waitForSelector('body[data-film="ready"]', { timeout: 30000 }).catch(() => {});
await page.screenshot({ path: opt.out, fullPage: true });
await browser.close();
if (errors.length) console.log(`page errors:\n  ${errors.join('\n  ')}`);
console.log(`saved ${opt.out}`);
