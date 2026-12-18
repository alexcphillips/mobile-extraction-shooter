// One picture of our body in every fit pose and several kits, close up and at 15 m as a
// phone shows it (the body sheet, CH-3e): kits down the side, poses across.
// The fit numbers pick the kits: bare and the test kit first, then the test kit with one
// item swapped in: the worst of each slot, then the next worst of any slot, up to --top
// (items that share a model are checked once). Needs
// `npm run dev` (Vite on 5180).
//
//   node scripts/body-sheet.mjs [--top 8] [--poses T,down,rAim,walk@0.25] [--kits "armor=police-vest;rig="]
//                               [--outfit scav-2] [--light lobby] [--detail] [--turn 90] [--out body-sheet.png] [--base <url>] [--scale 3]
// --poses takes a clip at a part of its length too (walk@0.25, CH-4a): shown, not scored.
// --kits replaces the picked kits: each is test-kit slots changed, `;` between kits (an
// empty id takes the slot off). --top 0 shows only bare and the test kit. --scale draws the
// same sheet at that many pixels per CSS pixel, to judge small detail (faces, seams).
// --light lobby draws it in the lobby's light instead of the studio's; --detail adds the
// body's lobby-only surface detail (CS-7); --turn <degrees> turns the figures in place, the
// light and cameras fixed, as dragging the lobby's figure does.
import { spawn } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { chromium } from 'playwright';
import { importTs, readContent, SHARED } from './mapkit/import-ts.mjs';

const args = process.argv.slice(2);
const opt = { top: 8, poses: null, kits: null, outfit: null, out: 'body-sheet.png', worker: null };
let base = 'http://localhost:5180';
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a === '--top') opt.top = Number(args[++i]);
  else if (a === '--poses') opt.poses = args[++i].split(',');
  else if (a === '--kits') opt.kits = args[++i].split(';');
  else if (a === '--outfit') opt.outfit = args[++i];
  else if (a === '--light') opt.light = args[++i];
  else if (a === '--detail') opt.detail = true;
  else if (a === '--turn') opt.turn = args[++i];
  else if (a === '--out') opt.out = args[++i];
  else if (a === '--base') base = args[++i];
  else if (a === '--scale') opt.scale = Number(args[++i]);
  // Internal: score these kits (JSON) and print the results as JSON.
  else if (a === '--worker') opt.worker = JSON.parse(args[++i]);
  else throw new Error(`unknown option ${a}`);
}

const ts = await importTs([
  SHARED,
  'packages/client/src/render/fit-check.ts',
  'packages/client/src/render/skeleton-pose.ts',
]);
const byId = (dir) =>
  Object.fromEntries(
    readdirSync(`content/${dir}`).map((f) => [`${dir}/${f}`, readContent(`${dir}/${f}`)]),
  );
const items = ts.loadById(ts.ITEM_FORMAT, byId('items'));
const skeleton = ts.compileSkeleton(
  ts.loadContent(ts.SKELETON_FORMAT, readContent('characters/skeleton.json'), 'skeleton'),
);
const body = ts.loadContent(ts.BODY_FORMAT, readContent('characters/body.json'), 'body');
let outfit;
if (opt.outfit) {
  const [enemy, n] = opt.outfit.split(/-(?=\d+$)/);
  const def = ts.loadContent(ts.ENEMY_FORMAT, readContent(`enemies/${enemy}.json`), enemy);
  outfit = def.outfits?.[Number(n ?? 1) - 1];
  if (!outfit) throw new Error(`${opt.outfit}: no such outfit`);
}
// A clip at a part of its length (walk@0.25) is shown but not scored: the fit poses pick
// the kits (all of them when only clips are asked for).
const clipPoses = (opt.poses ?? []).filter((p) => p.includes('@'));
const fitPoses = opt.poses ? ts.FIT_POSES.filter((p) => opt.poses.includes(p.name)) : ts.FIT_POSES;
if (opt.poses && fitPoses.length + clipPoses.length < opt.poses.length)
  throw new Error(`no such poses: ${opt.poses}`);
const poses = fitPoses.length ? fitPoses : ts.FIT_POSES;
const shownPoses = opt.poses ? opt.poses.length : ts.FIT_POSES.length;

/**
 * The worst fit of a kit's gear (not the bare chest's), as cm and words. With `focus` (an
 * item id), only fits that item is part of: its own row, or it sinking into or showing
 * through another's.
 */
function worst({ kit, focus }) {
  let w = { cm: 0, text: 'fits' };
  for (const row of ts.fitCheck(body, skeleton, kit, items, poses, outfit)) {
    if (row.slot === 'body') continue;
    row.cells.forEach((c, i) => {
      for (const how of ['through', 'into'])
        if (c[how] * 100 > w.cm && (!focus || row.item === focus || c[`${how}By`] === focus))
          w = {
            cm: c[how] * 100,
            text: `${(c[how] * 100).toFixed(1)} ${how}\n${c[`${how}By`]} → ${row.item} in ${poses[i].name}`,
          };
    });
  }
  return w;
}

const slotOf = (def) =>
  def.type === 'armor'
    ? def.slot === 'helmet'
      ? 'helmet'
      : 'armor'
    : def.type === 'visor' || def.type === 'headset'
      ? def.type
      : def.type === 'container' && ['rig', 'backpack'].includes(def.slot)
        ? def.slot
        : null;

if (opt.worker) {
  console.log(JSON.stringify(opt.worker.map(worst)));
  process.exit(0);
}

/**
 * Scores kits on two workers: one full-kit check is seconds, and there are dozens. Each
 * worker is this script with --worker and a share of the kits. Two, not every core: several
 * sessions run scripts at once on an 8 GB Mac, and a worker per core filled memory and swapped.
 */
async function scoreAll(kits) {
  const n = Math.max(1, Math.min(2, availableParallelism() - 1, Math.ceil(kits.length / 3)));
  const shares = Array.from({ length: n }, (_, i) => kits.filter((_, k) => k % n === i));
  const pass = [];
  for (const [flag, value] of [
    ['--poses', opt.poses?.join(',')],
    ['--outfit', opt.outfit],
  ])
    if (value) pass.push(flag, value);
  const results = await Promise.all(
    shares.map(
      (share) =>
        new Promise((resolve, reject) => {
          const child = spawn(process.execPath, [
            process.argv[1],
            ...pass,
            '--worker',
            JSON.stringify(share),
          ]);
          let out = '';
          let err = '';
          child.stdout.on('data', (d) => (out += d));
          child.stderr.on('data', (d) => (err += d));
          child.on('close', (code) =>
            code ? reject(new Error(err)) : resolve(JSON.parse(out.trim().split('\n').pop())),
          );
        }),
    ),
  );
  return kits.map((_, k) => results[k % n][Math.floor(k / n)]);
}

const shown = [];
let rows = [
  { label: 'bare', kit: {} },
  { label: 'test kit', kit: ts.FIT_KIT },
];
let candidates = [];
if (opt.kits) {
  rows = opt.kits.map((spec) => {
    const kit = { ...ts.FIT_KIT };
    for (const pair of spec.split(',').filter(Boolean)) {
      const [slot, id] = pair.split('=');
      if (id) kit[slot] = id;
      else delete kit[slot];
    }
    return { label: spec || 'test kit', kit };
  });
} else if (opt.top > 0) {
  // One candidate per slot and model: the test kit with that item in its slot.
  const seen = new Map();
  for (const [id, def] of items) {
    const slot = slotOf(def);
    if (!slot || ts.FIT_KIT[slot] === id) continue;
    const key = `${slot} ${JSON.stringify(def.model)}`;
    if (seen.has(key)) seen.get(key).same.push(id);
    else seen.set(key, { slot, id, same: [] });
  }
  candidates = [...seen.values()].map((c) => ({ ...c, kit: { ...ts.FIT_KIT, [c.slot]: c.id } }));
}
const scores = await scoreAll([
  ...rows.map((r) => ({ kit: r.kit })),
  ...candidates.map((c) => ({ kit: c.kit, focus: c.id })),
]);
rows.forEach((r, i) => {
  const w = scores[i];
  shown.push({ label: `${r.label}\nworst ${w.text}`, kit: r.kit, cm: w.cm });
});
if (candidates.length) {
  const scored = candidates.map((c, i) => ({ ...c, w: scores[rows.length + i] }));
  scored.sort((a, b) => b.w.cm - a.w.cm);
  // The worst of each slot first, so one slot's old items don't fill the sheet.
  const firsts = scored.filter((c, i) => scored.findIndex((d) => d.slot === c.slot) === i);
  const picked = [...firsts, ...scored.filter((c) => !firsts.includes(c))]
    .slice(0, opt.top)
    .sort((a, b) => b.w.cm - a.w.cm);
  for (const c of picked) {
    const same = c.same.length ? ` (+${c.same.length} same model)` : '';
    shown.push({
      label: `test kit, ${c.slot}:\n${c.id}${same}\nworst ${c.w.text}`,
      kit: c.kit,
      cm: c.w.cm,
    });
  }
  console.log(`${scored.length} kits checked; worst ${opt.top} shown`);
}
for (const s of shown)
  console.log(
    `${s.cm.toFixed(1).padStart(5)} cm  ${s.label.split('\nworst')[0].replace(/\n/g, ' ')}`,
  );

const query = new URLSearchParams({
  body: 'sheet',
  kits: JSON.stringify(shown.map(({ label, kit }) => ({ label, kit }))),
});
if (opt.poses) query.set('poses', opt.poses.join(','));
if (opt.outfit) query.set('outfit', opt.outfit);
if (opt.light) query.set('light', opt.light);
if (opt.detail) query.set('detail', '1');
if (opt.turn) query.set('turn', opt.turn);
await (await import('./heavy-slot.mjs')).heavySlot('body-sheet');
const browser = await chromium.launch();
const page = await browser.newPage({
  viewport: { width: 200 + shownPoses * 210, height: 24 + shown.length * 200 },
  deviceScaleFactor: opt.scale ?? 1,
});
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.goto(`${base}/bodies?${query}`).catch(async () => {
  await browser.close();
  console.error(`can't reach ${base}: start the dev server (npm run dev) or pass --base`);
  process.exit(1);
});
await page.waitForSelector('body[data-sheet="ready"]', { timeout: 30000 }).catch(() => {});
await page.screenshot({ path: opt.out, fullPage: true });
await browser.close();
if (errors.length) console.log(`page errors:\n  ${errors.join('\n  ')}`);
console.log(`saved ${opt.out}`);
