// Draws Calder's plan (scripts/calder-plan.mjs) as a top-down sheet for review: streets in
// a New York-inspired style (asphalt, concrete sidewalks, crosswalks, signals and stop signs),
// Corwin Way and the plaza, every place's footprint, height and ways in, the checkpoint,
// the subway below, gates, spawns, extracts and where long lines get broken.
//
//   node scripts/calder-plan-sheet.mjs [out.png]   (default node_modules/.cache/calder-plan.png)
//
// Writes the .svg beside the .png. Needs Playwright's Chromium (as map-shot.mjs); no dev
// server.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { chromium } from 'playwright';
import {
  BLOCKS,
  BREAKERS,
  DIAGONAL,
  diagonalClashes,
  diagonalZ,
  CHECKPOINT,
  D,
  EXTRACTS,
  GATES,
  intersections,
  PLACES,
  PLAZA,
  ROADS,
  SUBWAY,
  W,
  WALK,
} from './calder-plan.mjs';

const ROOT = resolve(import.meta.dirname, '..');
const out = resolve(process.argv[2] ?? resolve(ROOT, 'node_modules/.cache/calder-plan.png'));
const S = 3; // px per meter
const M = 40; // margin, px
const LEGEND = 400;

const C = {
  outside: '#2a2c30',
  asphalt: '#3d4044',
  alley: '#5a5d61',
  walk: '#c7c3ba',
  lot: '#9a968c',
  paving: '#ddd5c2',
  zebra: '#f2f2ee',
  major: '#c4573a',
  minor: '#d9a03c',
  filler: '#7f90a8',
  shut: '#6b625a',
  tower: '#7a2f1e',
  fence: '#b8bcc2',
  spawn: '#3c8fe0',
  extract: '#41c46b',
  breaker: '#ff8a1f',
  checkpoint: '#6d7a3a',
  subway: '#2aa7c9',
  dark: '#1b1c1f',
};

const px = (m) => M + m * S;
const rect = ([x0, z0, x1, z1], fill, extra = '') =>
  `<rect x="${px(x0)}" y="${px(z0)}" width="${(x1 - x0) * S}" height="${(z1 - z0) * S}" fill="${fill}" ${extra}/>`;
const poly = (pts, fill, extra = '') =>
  pts.length < 3
    ? ''
    : `<polygon points="${pts.map(([x, z]) => `${px(x).toFixed(1)},${px(z).toFixed(1)}`).join(' ')}" fill="${fill}" ${extra}/>`;
const text = (x, z, s, size = 11, extra = '') =>
  `<text x="${px(x)}" y="${px(z)}" font-size="${size}" ${extra}>${s}</text>`;

// Corwin Way's half roadway, along z
const HALF = (DIAGONAL.road / 2) * Math.hypot(1, DIAGONAL.slope);
/** The quad of Corwin Way's band (offset ±w along z) between x0 and x1. */
const band = (x0, x1, w) => [
  [x0, diagonalZ(x0) - w],
  [x1, diagonalZ(x1) - w],
  [x1, diagonalZ(x1) + w],
  [x0, diagonalZ(x0) + w],
];
const WALK_Z = WALK * Math.hypot(1, DIAGONAL.slope);

const parts = [];
parts.push(rect([-M / S, -M / S, W + M / S, D + M / S], C.outside));
parts.push(rect([0, 0, W, D], C.asphalt));
for (const r of [
  [0, 0, W, 3],
  [0, D - 3, W, D],
  [0, 0, 3, D],
  [W - 3, 0, W, D],
])
  parts.push(rect(r, C.lot));
for (const r of ROADS.filter((r) => r.kind === 'alley')) parts.push(rect(r.r, C.alley));

// blocks: sidewalk, lot inside
for (const b of BLOCKS) {
  parts.push(rect(b.r, C.walk, `stroke="${C.dark}" stroke-width="1"`));
  const [x0, z0, x1, z1] = b.r;
  parts.push(rect([x0 + WALK, z0 + WALK, x1 - WALK, z1 - WALK], C.lot));
}

// the plaza: Corwin Way's band paved over, and the open ground between the fronts
parts.push(rect(PLAZA.r, C.paving));
// Corwin Way: paving through the plaza only, from the checkpoint at its mouth
parts.push(poly(band(CHECKPOINT.band[0] - 2, PLAZA.band[1], HALF + WALK_Z), C.paving));

// crosswalks on every leg of every junction
for (const i of intersections()) {
  const [x0, z0, x1, z1] = i.r;
  const bars = (ax0, az0, ax1, az1, alongX) => {
    const len = alongX ? ax1 - ax0 : az1 - az0;
    for (let t = 0.5; t < len - 0.5; t += 1.2)
      parts.push(
        alongX
          ? rect([ax0 + t, az0, ax0 + t + 0.6, az1], C.zebra)
          : rect([ax0, az0 + t, ax1, az0 + t + 0.6], C.zebra),
      );
  };
  bars(x0, z0 - 3.5, x1, z0 - 0.5, true);
  bars(x0, z1 + 0.5, x1, z1 + 3.5, true);
  bars(x0 - 3.5, z0, x0 - 0.5, z1, false);
  bars(x1 + 0.5, z0, x1 + 3.5, z1, false);
}
// the fence and its gates
const gateGap = 10;
const fenceRuns = [];
for (const [a, b] of [
  [
    [0, 0],
    [W, 0],
  ],
  [
    [W, 0],
    [W, D],
  ],
  [
    [0, D],
    [W, D],
  ],
  [
    [0, 0],
    [0, D],
  ],
]) {
  const alongX = a[1] === b[1];
  const gates = GATES.filter((g) => (alongX ? g.at[1] === a[1] : g.at[0] === a[0]))
    .map((g) => (alongX ? g.at[0] : g.at[1]))
    .sort((p, q) => p - q);
  let from = 0;
  const end = alongX ? W : D;
  for (const g of [...gates, end + gateGap / 2]) {
    const to = Math.min(end, g - gateGap / 2);
    if (to > from)
      fenceRuns.push(
        alongX
          ? `<line x1="${px(from)}" y1="${px(a[1])}" x2="${px(to)}" y2="${px(a[1])}"/>`
          : `<line x1="${px(a[0])}" y1="${px(from)}" x2="${px(a[0])}" y2="${px(to)}"/>`,
      );
    from = g + gateGap / 2;
  }
}
parts.push(`<g stroke="${C.fence}" stroke-width="4">${fenceRuns.join('')}</g>`);

// places
for (const p of PLACES) {
  if (p.lot) {
    parts.push(rect(p.r, 'none', `stroke="${C.minor}" stroke-width="2" stroke-dasharray="6 4"`));
    for (let row = 0; row < 3; row++)
      for (let k = 0; k < 3; k++)
        parts.push(
          rect(
            [
              p.r[0] + 6 + k * 18 + (row % 2) * 4,
              p.r[1] + 5 + row * 10,
              p.r[0] + 18 + k * 18 + (row % 2) * 4,
              p.r[1] + 8 + row * 10,
            ],
            '#e8c547',
            'opacity="0.8"',
          ),
        );
  } else {
    parts.push(rect(p.r, C[p.kind], `stroke="${C.dark}" stroke-width="1.5"`));
    if (p.kind === 'shut') parts.push(rect(p.r, 'url(#hatch)'));
    if (p.tower)
      parts.push(rect(p.tower.r, C.tower, `stroke="${C.dark}" stroke-width="1" opacity="0.9"`));
    if (p.canopy)
      parts.push(
        rect(p.canopy, 'none', `stroke="${C.minor}" stroke-width="2" stroke-dasharray="4 3"`),
      );
  }
  for (const [side, at] of p.ways) {
    const [x0, z0, x1, z1] = p.r;
    const w = 2.4;
    const r =
      side === 'n'
        ? [x0 + at - w, z0 - 0.8, x0 + at + w, z0 + 1.6]
        : side === 's'
          ? [x0 + at - w, z1 - 1.6, x0 + at + w, z1 + 0.8]
          : side === 'w'
            ? [x0 - 0.8, z0 + at - w, x0 + 1.6, z0 + at + w]
            : [x1 - 1.6, z0 + at - w, x1 + 0.8, z0 + at + w];
    parts.push(rect(r, '#ffffff', `stroke="${C.dark}" stroke-width="1"`));
  }
  const [x0, z0, x1, z1] = p.r;
  const named = p.kind === 'major' || p.kind === 'minor';
  const hl = p.lot ? '' : p.tower ? `${p.h} / ${p.tower.h} m` : `${p.h} m`;
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  if (named)
    parts.push(text(cx, cz - 1, p.name, 12, `text-anchor="middle" font-weight="700" class="lbl"`));
  if (hl) parts.push(text(cx, cz + (named ? 5 : 1.5), hl, 10, `text-anchor="middle" class="lbl"`));
}
parts.push(text(176, 140, 'PLAZA', 14, `text-anchor="middle" fill="${C.dark}" font-weight="700"`));

// the checkpoint: across Corwin Way at the plaza's mouth, sandbag rows
const [c0, c1] = CHECKPOINT.band;
parts.push(poly(band(c0, c1, HALF + WALK_Z), C.checkpoint, 'opacity="0.6"'));
for (const t of [0.2, 0.55, 0.9]) {
  const x = c0 + (c1 - c0) * t;
  parts.push(
    `<line x1="${px(x)}" y1="${px(diagonalZ(x) - HALF + (t === 0.55 ? 0 : 4))}" x2="${px(x)}" y2="${px(diagonalZ(x) + HALF - (t === 0.55 ? 4 : 0))}" stroke="#c9b27a" stroke-width="4"/>`,
  );
}
parts.push(text(118, 116, 'Checkpoint', 11, `text-anchor="middle" font-weight="700" class="lbl"`));

// traffic control
function octagon(cx, cy, r) {
  return Array.from({ length: 8 }, (_, k) => {
    const a = Math.PI / 8 + (k * Math.PI) / 4;
    return `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`;
  }).join(' ');
}
const signal = (x, y) =>
  `<g><rect x="${x - 4}" y="${y - 7}" width="8" height="14" rx="2" fill="#111"/><circle cx="${x}" cy="${y - 3.5}" r="2.4" fill="#e23b2e"/><circle cx="${x}" cy="${y + 3.5}" r="2.4" fill="#36c25a"/></g>`;
for (const i of intersections()) {
  const [x0, z0, x1, z1] = i.r;
  for (const [x, z] of [
    [x0 - 1.5, z0 - 1.5],
    [x1 + 1.5, z1 + 1.5],
  ])
    parts.push(
      i.control === 'signals'
        ? signal(px(x), px(z))
        : `<polygon points="${octagon(px(x), px(z), 6)}" fill="#d0262a" stroke="#fff" stroke-width="1"/>`,
    );
}

// breakers on long lines
const perp = Math.atan2(-1, DIAGONAL.slope); // across Corwin Way
for (const [x, z, along] of BREAKERS) {
  if (along === 'd') {
    const dx = Math.cos(perp) * 7;
    const dz = Math.sin(perp) * 7;
    parts.push(
      `<line x1="${px(x - dx)}" y1="${px(z - dz)}" x2="${px(x + dx)}" y2="${px(z + dz)}" stroke="${C.breaker}" stroke-width="7"/>`,
    );
    continue;
  }
  const r = along === 'x' ? [x - 6, z - 1.2, x + 6, z + 1.2] : [x - 1.2, z - 6, x + 1.2, z + 6];
  parts.push(rect(r, C.breaker, `stroke="${C.dark}" stroke-width="1"`));
}

// the subway below: platforms and tracks, the stalled train, the mezzanine over them,
// stairs between, entrances and the tunnels past each end
{
  const dark = `fill="#0d5f75" font-weight="700"`;
  const ink = (r, extra) => rect(r, 'none', `stroke="${C.subway}" ${extra}`);
  parts.push(
    ink(SUBWAY.platforms.r, 'stroke-width="2.5" stroke-dasharray="6 4"'),
    ...SUBWAY.sides.map((r) => rect(r, C.subway, 'opacity="0.3"')),
    ...SUBWAY.tracks.map((r) => ink(r, 'stroke-width="0.8" opacity="0.7"')),
    ink(SUBWAY.train, 'stroke-width="2"'),
    ...Array.from({ length: 4 }, (_, k) => {
      const [x0, z0, x1, z1] = SUBWAY.train;
      const x = x0 + ((x1 - x0) / 5) * (k + 1);
      return `<line x1="${px(x)}" y1="${px(z0)}" x2="${px(x)}" y2="${px(z1)}" stroke="${C.subway}" stroke-width="1.5"/>`;
    }),
    ink(SUBWAY.mezzanine.r, 'stroke-width="2" stroke-dasharray="2 3"'),
    ...SUBWAY.tunnels.map((t) => ink(t.r, 'stroke-width="2" stroke-dasharray="3 3"')),
    ...SUBWAY.stairs.map(
      ([x, z]) =>
        `<rect x="${px(x) - 6}" y="${px(z) - 4}" width="12" height="8" fill="${C.subway}" stroke="#fff"/>`,
    ),
    text(176, 151, 'mezzanine (−5 m): fare control', 9, `text-anchor="middle" ${dark}`),
    text(210, 179.5, 'platforms (−10 m), 3 tracks', 9, `text-anchor="middle" ${dark}`),
    text(200, 166.2, 'stalled train', 9, `text-anchor="middle" ${dark}`),
    ...SUBWAY.entrances.map(
      (e) =>
        `<line x1="${px(e.at[0])}" y1="${px(e.at[1])}" x2="${px(e.to[0])}" y2="${px(e.to[1])}" stroke="${C.subway}" stroke-width="3"/><g><circle cx="${px(e.at[0])}" cy="${px(e.at[1])}" r="8" fill="${C.subway}" stroke="#fff" stroke-width="1.5"/><text x="${px(e.at[0])}" y="${px(e.at[1]) + 4}" font-size="11" text-anchor="middle" font-weight="700" fill="#fff">M</text></g>`,
    ),
  );
}

// extracts
for (const e of EXTRACTS) {
  parts.push(
    rect(
      e.r,
      C.extract,
      `opacity="0.35" stroke="${C.extract}" stroke-width="2" ${e.under ? 'stroke-dasharray="4 3"' : ''}`,
    ),
  );
  const label = e.under ? `⇱ ${e.name} (below)` : `⇱ ${e.name}`;
  parts.push(
    text(
      (e.r[0] + e.r[2]) / 2,
      e.under ? e.r[3] + 4 : e.r[1] - 1.5,
      label,
      11,
      `text-anchor="middle" fill="${C.extract}" font-weight="700" class="halo"`,
    ),
  );
}

// spawns
GATES.forEach((g, k) => {
  const [x, z] = g.spawn;
  parts.push(
    `<circle cx="${px(x)}" cy="${px(z)}" r="9" fill="${C.spawn}" stroke="#fff" stroke-width="2"/>`,
    text(x, z + 1.3, `S${k + 1}`, 11, `text-anchor="middle" fill="#fff" font-weight="700"`),
  );
});

// street names
const streetName = (x, z, t, rot = 0) =>
  `<text x="${px(x)}" y="${px(z)}" font-size="11" fill="#cfd3d8" letter-spacing="2" text-anchor="middle"${rot ? ` transform="rotate(${rot} ${px(x)} ${px(z)})"` : ''}>${t}</text>`;
parts.push(
  streetName(90, 200, 'WEST AVENUE', -90),
  streetName(270, 160, 'EAST AVENUE', -90),
  streetName(50, 76.3, 'NORTH STREET'),
  streetName(320, 76.3, 'NORTH STREET'),
  streetName(50, 268.3, 'DELMAR STREET'),
  streetName(320, 268.3, 'DELMAR STREET'),
  streetName(197, 44, 'MILL ST', -90),
  streetName(50, 168.3, 'ASHBY STREET'),
  streetName(318, 204.3, 'HALDANE STREET'),
  streetName(220, 140, 'SERVICE ALLEY', -90),
  streetName(196, diagonalZ(196) + 1.3, 'CORWIN WAY', (Math.atan(DIAGONAL.slope) * 180) / Math.PI),
);

// scale bar and north
parts.push(
  `<g><rect x="${px(10)}" y="${px(D) + 14}" width="${50 * S}" height="6" fill="#fff"/><text x="${px(10)}" y="${px(D) + 34}" font-size="11" fill="#fff">50 m</text></g>`,
  `<g><polygon points="${px(W) + 18},${px(0) + 22} ${px(W) + 26},${px(0) + 2} ${px(W) + 34},${px(0) + 22}" fill="#fff"/><text x="${px(W) + 26}" y="${px(0) + 36}" font-size="12" fill="#fff" text-anchor="middle">N</text></g>`,
);

// legend and tables
const dist = (a, b) => Math.round(Math.hypot(a[0] - b[0], a[1] - b[1]));
const mid = (r) => [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2];
const lx = M * 2 + W * S + 20;
const legend = [
  ['Major place', C.major],
  ['Minor place / low-tier stop', C.minor],
  ['Shops, flats above (open)', C.filler],
  ['Shut: boarded, chained, barred', C.shut, true],
  ['Tower over podium', C.tower],
  ['Sidewalk (4 m, concrete, curbed)', C.walk],
  ['Plaza / pedestrian paving', C.paving],
  ['Roadway (asphalt)', C.asphalt],
  ['Line breaker (wreck, bus, barricade, shed)', C.breaker],
  ['Extract (dashed: below ground)', C.extract],
  ['Spawn (behind barriers at a gate)', C.spawn],
  ['Subway below (dashed)', C.subway],
];
const lg = [
  `<text x="${lx}" y="${M + 4}" font-size="20" font-weight="700" fill="#fff">Calder: plan for review (v2.1)</text>`,
  `<text x="${lx}" y="${M + 24}" font-size="12" fill="#bbb">${W} × ${D} m (Port's play area is about 614 × 398)</text>`,
  ...legend.map(
    ([t, c, hatch], k) =>
      `<rect x="${lx}" y="${M + 44 + k * 22}" width="16" height="14" fill="${c}" stroke="#000"/>${hatch ? `<rect x="${lx}" y="${M + 44 + k * 22}" width="16" height="14" fill="url(#hatch)"/>` : ''}<text x="${lx + 24}" y="${M + 56 + k * 22}" font-size="12" fill="#eee">${t}</text>`,
  ),
];
let ly = M + 44 + legend.length * 22;
lg.push(
  `<g transform="translate(${lx + 8},${ly + 8})">${signal(0, 0)}</g><text x="${lx + 24}" y="${ly + 12}" font-size="12" fill="#eee">Traffic signals, crosswalks every leg</text>`,
  `<polygon points="${octagon(lx + 8, ly + 30, 6)}" fill="#d0262a" stroke="#fff"/><text x="${lx + 24}" y="${ly + 34}" font-size="12" fill="#eee">Stop sign</text>`,
  `<rect x="${lx}" y="${ly + 46}" width="16" height="14" fill="#fff" stroke="#000"/><text x="${lx + 24}" y="${ly + 58}" font-size="12" fill="#eee">Way in</text>`,
);
ly += 90;
lg.push(
  `<text x="${lx}" y="${ly}" font-size="14" font-weight="700" fill="#fff">Spawn → extract (straight line, m)</text>`,
);
lg.push(
  `<text x="${lx}" y="${ly + 20}" font-size="11" fill="#bbb" font-family="monospace" xml:space="preserve">    ${EXTRACTS.map((e) => e.id.slice(0, 7).padStart(8)).join('')}</text>`,
);
GATES.forEach((g, k) => {
  lg.push(
    `<text x="${lx}" y="${ly + 38 + k * 16}" font-size="11" fill="#eee" font-family="monospace" xml:space="preserve">S${k + 1}  ${EXTRACTS.map((e) => String(dist(g.spawn, mid(e.r))).padStart(8)).join('')}</text>`,
  );
});
ly += 38 + GATES.length * 16 + 14;
lg.push(
  `<text x="${lx}" y="${ly}" font-size="14" font-weight="700" fill="#fff">Spawn → nearest spawn (m)</text>`,
);
GATES.forEach((g, k) => {
  const near = Math.min(...GATES.filter((o) => o !== g).map((o) => dist(g.spawn, o.spawn)));
  lg.push(
    `<text x="${lx}" y="${ly + 18 + k * 16}" font-size="11" fill="#eee" font-family="monospace" xml:space="preserve">S${k + 1} ${g.id.padEnd(16)} ${near}</text>`,
  );
});
const clashes = diagonalClashes();
if (clashes.length) console.warn(`on Corwin Way: ${clashes.join(', ')}`);

const width = M * 2 + W * S + LEGEND;
const height = M * 2 + D * S + 20;
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" font-family="Helvetica, Arial, sans-serif">
<defs><pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="6" stroke="#2b2622" stroke-width="2"/></pattern></defs>
<style>.lbl{fill:#fff;paint-order:stroke;stroke:#1b1c1f;stroke-width:3px}.halo{paint-order:stroke;stroke:#111;stroke-width:3px}</style>
<rect width="${width}" height="${height}" fill="${C.outside}"/>${parts.join('\n')}${lg.join('\n')}</svg>`;

mkdirSync(dirname(out), { recursive: true });
writeFileSync(out.replace(/\.png$/, '.svg'), svg);
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width, height } });
await page.setContent(`<html><body style="margin:0">${svg}</body></html>`);
await page.screenshot({ path: out });
await browser.close();
console.log(`plan sheet: ${out}`);
