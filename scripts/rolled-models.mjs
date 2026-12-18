// Writes every rig's and backpack's rolledModel (ID-8; features/item-details/bags-and-rigs.md
// → Storage): what it looks like rolled up, drawn wherever it lies in a grid. One recipe for
// all of them, from each item's own colors, so none is made by hand (docs/props.md → Item
// models): a backpack rolled into a bedroll with two straps, buckles and a carry handle,
// longer and fatter the more it holds; a rig folded flat with its pouches on top and a
// strap round it, thicker when it's armored. Re-run after adding a bag or changing one's
// colors or size; it only ever writes rolledModel.
//
//   node scripts/rolled-models.mjs [--check]
// --check writes nothing and exits non-zero if any file would change.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import * as prettier from 'prettier';

const DIR = 'content/items';
const check = process.argv.includes('--check');

/** A hex color made darker (f < 1) or lighter (f > 1). */
function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) =>
    Math.max(0, Math.min(255, Math.round(f < 1 ? v * f : v + (255 - v) * (f - 1)))),
  );
  return `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

const lum = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return 0.3 * (n >> 16) + 0.59 * ((n >> 8) & 255) + 0.11 * (n & 255);
};

/** Its colors by how much of the model each covers: the main, a strap's and a dark one. */
function colorsOf(def) {
  const by = new Map();
  for (const p of def.model.parts) {
    const v = p.size
      ? p.size[0] * p.size[1] * p.size[2]
      : Math.PI * (p.radius ?? 0.02) ** 2 * (p.height ?? 0.05);
    by.set(p.color, (by.get(p.color) ?? 0) + v);
  }
  const ranked = [...by.entries()].sort((a, b) => b[1] - a[1]).map(([c]) => c);
  const main = ranked[0];
  const strap = ranked.find((c) => c !== main && Math.abs(lum(c) - lum(main)) > 12) ?? shade(main, 0.72);
  const dark = [...ranked].sort((a, b) => lum(a) - lum(b))[0];
  return { main, strap, dark: lum(dark) < lum(main) - 25 ? dark : shade(main, 0.45) };
}

/** How many cells it holds: its sections', or its whole grid. */
const cellsOf = (def) =>
  def.sections ? def.sections.reduce((n, s) => n + s.size[0] * s.size[1], 0) : def.grid[0] * def.grid[1];

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const r3 = (v) => Math.round(v * 1000) / 1000;
const box = (pos, size, color, name) => ({ type: 'box', pos: pos.map(r3), size: size.map(r3), color, name });
/** A cylinder lying along x (roll 90), as a bedroll lies. */
const along = (x, y, radius, height, color, name) => ({
  type: 'cylinder',
  pos: [r3(x), r3(y), 0],
  roll: 90,
  radius: r3(radius),
  height: r3(height),
  sides: 12,
  color,
  name,
});

function backpack(def) {
  const { main, strap, dark } = colorsOf(def);
  const cells = cellsOf(def);
  const L = clamp(0.26 + cells * 0.006, 0.3, 0.5);
  const r = clamp(0.055 + cells * 0.0018, 0.065, 0.12);
  const parts = [
    along(0, r, r, L, main, 'roll'),
    // The roll's layered ends.
    along(-(L / 2 + 0.002), r, r * 0.66, 0.004, shade(main, 0.78), 'end'),
    along(L / 2 + 0.002, r, r * 0.66, 0.004, shade(main, 0.78), 'end'),
  ];
  for (const s of [-1, 1]) {
    const x = s * L * 0.28;
    parts.push(along(x, r, r + 0.006, 0.03, strap, 'strap'));
    parts.push(box([x, r, -(r + 0.008)], [0.038, 0.03, 0.01], dark, 'buckle'));
  }
  parts.push(box([0, 2 * r + 0.012, 0], [0.09, 0.014, 0.024], strap, 'handle'));
  return { parts };
}

function rig(def) {
  const { main, strap, dark } = colorsOf(def);
  const cells = cellsOf(def);
  const armored = !!def.armor;
  const W = 0.3;
  const D = clamp(0.17 + cells * 0.003, 0.18, 0.26);
  const T = armored ? 0.06 : 0.032;
  const parts = [
    box([0, T / 2, 0], [W, T, D], main, 'panel'),
    // The back folded over onto the front.
    box([0, T + 0.006, D * 0.22], [W * 0.96, 0.012, D * 0.52], shade(main, 0.85), 'fold'),
  ];
  const n = clamp(def.sections?.length ?? 3, 2, 4);
  const pw = (W / n) * 0.78;
  for (let i = 0; i < n; i++) {
    const x = -W / 2 + (W / n) * (i + 0.5);
    parts.push(box([x, T + 0.016, -D * 0.24], [pw, 0.032, D * 0.36], shade(main, 1.08), 'pouch'));
  }
  parts.push(box([W * 0.36, T / 2, 0], [0.026, T + 0.02, D + 0.008], strap, 'strap'));
  parts.push(box([W * 0.36, T / 2, -(D / 2 + 0.008)], [0.034, 0.026, 0.01], dark, 'buckle'));
  return { parts };
}

let changed = 0;
for (const f of readdirSync(DIR).sort()) {
  const path = join(DIR, f);
  const text = readFileSync(path, 'utf8');
  const def = JSON.parse(text);
  if (def.type !== 'container' || def.slot === 'vault') continue;
  def.rolledModel = def.slot === 'rig' ? rig(def) : backpack(def);
  const config = (await prettier.resolveConfig(path)) ?? {};
  const out = await prettier.format(JSON.stringify(def), { ...config, filepath: path });
  if (out === text) continue;
  changed++;
  if (check) console.log(`would change ${f}`);
  else writeFileSync(path, out);
}
console.log(`${changed} ${check ? 'to change' : 'written'}`);
if (check && changed) process.exit(1);
