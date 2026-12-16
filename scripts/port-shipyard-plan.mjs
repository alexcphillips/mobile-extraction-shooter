// The Shipyard Workshop strip's floorplan (PN-27), in the workshop's own frame
// (port-shipyard.mjs: x along the hall, z across it), drawn as a sheet for review.
//
//   node scripts/port-shipyard-plan.mjs [out.png]
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { chromium } from 'playwright';

// rooms: [name, reason, [x0, z0, x1, z1], kind]; doors: [x, z, width, axis it runs along]
export const FLOORS = [
  {
    title: 'Ground floor',
    rooms: [
      ['1 Pipe shop', 'bender, pipe racks, spools', [-42.75, 17, -28, 28.1], 'work'],
      ['2 Changing room', 'locker rows, wash-up', [-28, 17, -14, 28.1], 'crew'],
      ['3 Tool store', 'counter and cage, shelves', [-14, 17, -2, 28.1], 'store'],
      ['4 Propeller bay', 'open to the hall and roof', [-2, 17, 10, 28.1], 'open'],
      ['5 Paint and gas store', 'tanks, drums, cylinders', [10, 17, 24, 28.1], 'store'],
      ['6 Weld test shop', 'curtained booths', [24, 17, 34, 28.1], 'work'],
      ['7 X-ray room', 'thick walls, baffles', [34, 17, 42.75, 28.1], 'key'],
    ],
    doors: [
      [-35, 17, 5, 'x'],
      [-35, 28.1, 5, 'x'],
      [-16, 17, 1.2, 'x'],
      [-26, 28.1, 1.2, 'x'],
      [-28, 20, 1.2, 'z'],
      [-14, 26, 1.2, 'z'],
      [-8, 17, 3, 'x'],
      [-2, 22, 1.2, 'z'],
      [0, 28.1, 1.4, 'x'],
      [14, 17, 1.2, 'x'],
      [10, 21.5, 1.2, 'z'],
      [24, 26.5, 1.2, 'z'],
      [28, 17, 1.2, 'x'],
      [34, 19, 1.2, 'z'],
      [42.75, 22, 1.2, 'z'],
    ],
    walls: [
      [-14, 20, -9.6, 20.2],
      [-6.4, 20, -2, 20.2], // the tool store's counter and cage, wall to wall
      [36.4, 17, 36.9, 24.5],
      [39.8, 20, 40.3, 28.1], // the X-ray room's baffles
    ],
    stairs: [
      [6.4, 17.5, 8.4, 24.2, 'up'],
      [-29.5, 13.1, -23, 14.9, 'up'],
    ],
    things: [
      ['propeller', [0.5, 19, 4.5, 22.5]],
      ['drop', [29, 20, 31.5, 22.5]],
      ['container', [19, 10, 25, 12.4]],
    ],
  },
  {
    title: 'Upstairs (4.4 m)',
    rooms: [
      ['8 Mould loft', 'hull lines on the floor, templates', [-42.75, 17, -22, 28.1], 'work'],
      ['9 Plan room', 'plan chests, plotter', [-22, 17, -14, 28.1], 'crew'],
      ['10 Pattern deck', 'open store over the tools', [-14, 17, -2, 28.1], 'open'],
      ['', 'open to below', [-2, 17, 10, 28.1], 'void'],
      ['11 Yard office', 'ship model, build board', [10, 17, 26, 28.1], 'crew'],
      ['12 Rigging loft', 'rope, chain, hoists', [26, 17, 42.75, 28.1], 'work'],
      ['', 'west balcony', [-42.75, 15, -2, 17], 'open'],
      ['', 'east balcony', [10, 15, 42.75, 17], 'open'],
      ['', 'bridge', [-2, 24.2, 10, 26.6], 'open'],
    ],
    doors: [
      [-30, 17, 1.2, 'x'],
      [-18, 17, 1.2, 'x'],
      [-22, 25, 1.2, 'z'],
      [-14, 20, 1.2, 'z'],
      [-8, 17, 10, 'x'],
      [-2, 25.4, 2, 'z'],
      [10, 25.4, 1.2, 'z'],
      [11.5, 17, 1.2, 'x'],
      [26, 21, 1.2, 'z'],
      [30.5, 17, 1.2, 'x'],
      [42.75, 24, 3, 'z'],
    ],
    walls: [],
    stairs: [
      [6.4, 17.5, 8.4, 24.2, 'down'],
      [-29.5, 13.1, -23, 14.9, 'down'],
    ],
    things: [
      ['hoist well', [29, 20, 31.5, 22.5]],
      ['rail gap', [20.6, 14.6, 23.4, 15.4]],
    ],
  },
];

const FILL = {
  work: '#b9cbd6',
  crew: '#e3d6b4',
  store: '#c9d3b2',
  open: '#eceae2',
  key: '#d9b1a6',
  void: '#8d939a',
};
const S = 17;
const M = 40;
const TOP = 9;
const H = (28.1 - TOP) * S + 110;
const px = (x) => M + (x + 42.75) * S;
const W = 2 * M + 85.5 * S;

function floor(f, k) {
  const oy = 90 + k * H;
  const py = (z) => oy + (z - TOP) * S;
  const r = ([x0, z0, x1, z1], a) =>
    `<rect x="${px(x0)}" y="${py(z0)}" width="${(x1 - x0) * S}" height="${(z1 - z0) * S}" ${a}/>`;
  const t = (x, y, s, size, a = '') =>
    `<text x="${x}" y="${y}" font-size="${size}" text-anchor="middle" ${a}>${s}</text>`;
  let s = `<text x="${M}" y="${oy - 14}" font-size="24" font-weight="700">${f.title}</text>`;
  s +=
    r([-42.75, TOP, 42.75, 17], 'fill="#f7f6f2"') +
    t(px(-12), py(12), 'the hall', 15, 'fill="#777"');
  for (const [, , b, kind] of f.rooms)
    s += r(b, `fill="${FILL[kind]}" stroke="#2b2d31" stroke-width="3"`);
  for (const b of f.walls) s += r(b, 'fill="#2b2d31"');
  for (const [x, z, w, ax] of f.doors)
    s += r(
      ax === 'x'
        ? [x - w / 2, z - 0.2, x + w / 2, z + 0.2]
        : [x - 0.2, z - w / 2, x + 0.2, z + w / 2],
      'fill="#e8842c"',
    );
  if (k === 0) s += r([-1.9, 16.8, 9.9, 17.2], 'fill="#e8842c"'); // the propeller bay's open front
  for (const [x0, z0, x1, z1, d] of f.stairs) {
    s += r([x0, z0, x1, z1], 'fill="#fff" stroke="#3572b0" stroke-width="2"');
    const along = x1 - x0 > z1 - z0;
    for (let q = 0.5; q < (along ? x1 - x0 : z1 - z0); q += 0.5)
      s += r(
        along ? [x0 + q, z0, x0 + q + 0.05, z1] : [x0, z0 + q, x1, z0 + q + 0.05],
        'fill="#3572b0"',
      );
    s += t(px((x0 + x1) / 2), py(z0) - 5, `stair ${d}`, 12, 'fill="#3572b0" font-weight="700"');
  }
  for (const [name, b] of f.things)
    s +=
      r(b, 'fill="none" stroke="#a03a2a" stroke-width="2" stroke-dasharray="5 3"') +
      t(px((b[0] + b[2]) / 2), py((b[1] + b[3]) / 2) + 4, name, 12, 'fill="#a03a2a"');
  for (const [name, why, [x0, z0, x1, z1]] of f.rooms) {
    const cx = px((x0 + x1) / 2);
    const cy = name ? py(z1) - 48 : py((z0 + z1) / 2) + 5;
    if (name) s += t(cx, cy, name, 14, 'font-weight="700"');
    s += t(cx, name ? cy + 17 : cy, why, 11.5);
  }
  return s;
}

if (import.meta.filename === process.argv[1]) {
  const out = resolve(process.argv[2] ?? 'node_modules/.cache/port-shipyard-plan.png');
  mkdirSync(dirname(out), { recursive: true });
  const height = 100 + 2 * H;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${height}" font-family="Helvetica" fill="#222"><rect width="100%" height="100%" fill="#fff"/>
<text x="${M}" y="36" font-size="18">Shipyard Workshop, the south strip. Orange: ways through. Blue: stairs. North (the hall) is up; the bay is off the right end.</text>
${FLOORS.map(floor).join('')}</svg>`;
  await (await import("./heavy-slot.mjs")).heavySlot("port-shipyard-plan");
  const browser = await chromium.launch();
  const page = await browser.newPage({
    viewport: { width: Math.ceil(W), height: Math.ceil(height) },
  });
  await page.setContent(`<body style="margin:0">${svg}</body>`);
  await page.screenshot({ path: out });
  await browser.close();
  console.log(out);
}
