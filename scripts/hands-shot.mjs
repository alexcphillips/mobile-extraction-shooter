// Screenshots the first-person hands sheet (/bodies?body=hands, bodies/hands.ts): the knife
// held, through a swing, a magazine check, and each sprint carry over two steps, as the raid's gun camera draws
// them on a phone. Needs the client's dev server (Vite on 5180).
//
//   node scripts/hands-shot.mjs [--rows knife,rifle,pistol,knife-swing,rifle-check,knife-run,rifle-run,pistol-run]
//                               [--frames 4] [--cols 4] [--rifle akm,m416] [--fit <part>,<part>] [--pistol m9a3] [--scale 2]
//                               [--out <file>] [--base <url>]
import { chromium } from 'playwright';
import { heavySlot } from './heavy-slot.mjs';

const args = process.argv.slice(2);
const opt = { cols: 4, scale: 2, out: 'hands.png', base: 'http://localhost:5180' };
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (
    [
      '--rows',
      '--frames',
      '--cols',
      '--rifle',
      '--fit',
      '--pistol',
      '--scale',
      '--out',
      '--base',
    ].includes(a)
  )
    opt[a.slice(2)] = args[++i];
  else throw new Error(`unknown option ${a}`);
}
const query = new URLSearchParams({ body: 'hands', cols: String(opt.cols) });
for (const k of ['rows', 'frames', 'rifle', 'fit', 'pistol']) if (opt[k]) query.set(k, opt[k]);
await heavySlot('hands-shot');
const browser = await chromium.launch();
const page = await browser.newPage({
  viewport: { width: Number(opt.cols) * 390, height: 600 },
  deviceScaleFactor: Number(opt.scale),
});
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.goto(`${opt.base}/bodies?${query}`).catch(async () => {
  await browser.close();
  console.error(`can't reach ${opt.base}: start the dev server (npm run dev) or pass --base`);
  process.exit(1);
});
await page.waitForSelector('body[data-hands="ready"]', { timeout: 30000 }).catch(() => {});
await page.screenshot({ path: opt.out, fullPage: true });
await browser.close();
if (errors.length) console.log(`page errors:\n  ${errors.join('\n  ')}`);
console.log(`saved ${opt.out}`);
