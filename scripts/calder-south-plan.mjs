// Calder's two south places (CA-10): the hunting store in the sw block (sw-a) and the city
// museum one block in from the se corner (e-c), so the south spawns have a place of their own
// within reach.
// Rooms as data, in map meters (x east, z south, north up on the sheet), drawn as a sheet for
// review before anything is built.
//
//   node scripts/calder-south-plan.mjs [out.png]   (default node_modules/.cache/calder-south-plan.png)
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { chromium } from 'playwright';

// rooms: [name, reason, [x0, z0, x1, z1], kind]; doors: [x, z, width, axis it runs along];
// stairs: [x0, z0, x1, z1, label]; things: [label, rect, 'above' to label it above]
export const PANELS = [
  {
    title: 'Hunting store (sw-a), ground floor',
    foot: [23, 276, 48, 317],
    sides: { n: 'Delmar Street', w: 'West sidewalk, the band', e: 'gap to sw-b', s: 'south band (spawn to the SE)' },
    rooms: [
      ['1 Sales floor', 'double height, open to the roof', [23, 276, 48, 300], 'open'],
      ['2 Stockroom', 'boxed stock, delivery roller', [23, 304, 38, 317], 'store'],
      ['3 Restroom', 'one, all-gender', [38, 304, 43, 309], 'crew'],
      ['4 Returns and repairs', 'tagged scopes and bows', [38, 309, 48, 317], 'crew'],
      ['', 'staff hall', [23, 300, 48, 304], 'hall'],
      ['', 'hall', [43, 304, 48, 309], 'hall'],
    ],
    doors: [
      [33, 276, 3, 'x'],
      [27, 300, 2, 'x'],
      [42, 300, 1.4, 'x'],
      [48, 306.5, 1.2, 'z'],
      [31, 304, 2.4, 'x'],
      [23, 311, 3, 'z'],
      [40.5, 304, 0.9, 'x'],
      [45.5, 309, 1, 'x'],
    ],
    stairs: [
      [36, 296, 46, 298.2, 'feature stair up (open)'],
      [23.4, 306, 25.4, 315, 'back stair up'],
    ],
    things: [
      ['gun counter, racks emptied', [44.5, 281, 46, 295], 'above'],
      ['optics case', [37, 285, 41, 287]],
      ['tents set up', [30, 281, 35, 286]],
      ['shelving islands', [30, 289, 41, 293]],
      ['under the mezzanine (low)', [23.2, 276.2, 29.8, 295.8]],
    ],
  },
  {
    title: 'Hunting store, upstairs (+4.5 m)',
    foot: [23, 276, 48, 317],
    sides: { n: 'Delmar Street', w: '', e: '', s: '' },
    rooms: [
      ['5 Mezzanine', 'clothing, boots, rail over the floor', [23, 276, 30, 298], 'open'],
      ['', 'open to the sales floor', [30, 276, 48, 298], 'void'],
      ['', 'rail walk', [23, 298, 48, 300], 'open'],
      ['6 Gunsmith bench', 'vises, scopes being fitted', [23, 300, 36, 317], 'work'],
      ['7 Office', 'desk, the gun register', [36, 300, 48, 308], 'crew'],
      ['8 Staff room', 'table, kitchenette, bags', [36, 308, 48, 317], 'crew'],
    ],
    doors: [
      [31, 300, 1.2, 'x'],
      [42, 300, 1.2, 'x'],
      [42, 308, 1.2, 'x'],
      [36, 313, 1.2, 'z'],
    ],
    stairs: [
      [36, 296, 46, 298.2, 'feature stair'],
      [23.4, 306, 25.4, 315, 'back stair'],
    ],
    things: [['trophy mounts', [24, 277, 29, 279]]],
  },
  {
    title: 'City museum (e-c), ground floor',
    row: 1,
    foot: [282, 212, 312, 258],
    sides: { n: 'Haldane Street', w: 'East Avenue', e: 'gap to e-d, then the yard', s: 'Delmar Street (SE spawn beyond)' },
    rooms: [
      ['1 City history hall', 'old maps, the founding, a model of the city', [282, 212, 312, 224], 'open'],
      ['2 Entrance hall', 'ticket desk, coat check', [282, 224, 292, 246], 'open'],
      ['3 Atrium', 'the founders\' statue, skylight', [292, 224, 306, 246], 'open'],
      ['4 Security', 'monitors, key board', [306, 224, 312, 234], 'crew'],
      ['5 WC', 'all-gender', [306, 234, 312, 240], 'crew'],
      ['6 WC', 'all-gender', [306, 240, 312, 246], 'crew'],
      ['7 Museum shop', 'prints, replicas, the till', [282, 246, 296, 258], 'crew'],
      ['8 Loading dock', 'crated for the truck', [296, 246, 312, 258], 'store'],
    ],
    doors: [
      [282, 235, 3.5, 'z'],
      [289, 258, 2, 'x'],
      [312, 252, 3.5, 'z'],
      [300, 212, 1.4, 'x'],
      [287, 224, 2.4, 'x'],
      [299, 224, 3, 'x'],
      [292, 235, 4, 'z'],
      [287, 246, 1.6, 'x'],
      [303, 246, 1.4, 'x'],
      [296, 252, 1.2, 'z'],
      [306, 229, 1, 'z'],
      [306, 237, 0.9, 'z'],
      [306, 243, 0.9, 'z'],
    ],
    stairs: [
      [294.6, 226.2, 296.9, 240, 'feature stair, up to the north'],
      [297, 248.5, 299, 256.5, 'back stair up'],
    ],
    things: [
      ['statue', [300, 229, 302, 231]],
      ['fire escape (outside)', [312.2, 228, 313.6, 240], 'above'],
    ],
  },
  {
    title: 'City museum, floor 2 (+4.3 m)',
    row: 1,
    foot: [282, 212, 312, 258],
    sides: { n: 'Haldane Street', w: 'East Avenue', e: 'gap to e-d, then the yard', s: 'Delmar Street (SE spawn beyond)' },
    rooms: [
      ['9 Paintings gallery', 'the city\'s painters, the founders\' portraits', [282, 212, 312, 224], 'open'],
      ['10 Silver and coins', 'cases of silverware, coins, medals', [282, 224, 292, 236], 'open'],
      ['11 Charters and maps', 'deeds, charters, old maps', [282, 236, 292, 246], 'open'],
      ['', 'balcony', [292, 224, 306, 226], 'open'],
      ['', 'balcony', [292, 244, 306, 246], 'open'],
      ['', '', [292, 226, 294, 244], 'open'],
      ['', '', [304, 226, 306, 244], 'open'],
      ['', 'atrium, open to the roof', [294, 226, 304, 244], 'void'],
      ['', '', [301.2, 226, 303.5, 230], 'open'],
      ['12 Curator', 'desk, the loans file', [306, 224, 312, 235], 'crew'],
      ['13 Archive', 'catalog, records', [306, 235, 312, 246], 'store'],
      ['14 Conservation lab', 'a painting being restored', [282, 246, 296, 258], 'work'],
      ['15 Collection stores', 'racks, crated pieces', [296, 246, 312, 258], 'store'],
    ],
    doors: [
      [299, 224, 3, 'x'],
      [287, 224, 1.6, 'x'],
      [292, 230, 1.6, 'z'],
      [292, 241, 1.6, 'z'],
      [287, 236, 1.2, 'x'],
      [293.2, 246, 1.2, 'x'],
      [302, 246, 1.2, 'x'],
      [296, 252, 1.2, 'z'],
      [306, 230, 1, 'z'],
      [306, 240, 1, 'z'],
      [312, 238, 1, 'z'],
    ],
    stairs: [
      [294.6, 226.2, 296.9, 240, 'from below'],
      [301.2, 230, 303.5, 243.8, 'up to 3, to the south'],
      [297, 248.5, 299, 256.5, 'back stair'],
    ],
    things: [['fire escape landing', [312.2, 228, 313.6, 240], 'above']],
  },
  {
    title: 'City museum, floor 3 (+8.6 m)',
    row: 1,
    foot: [282, 212, 312, 258],
    sides: { n: 'Haldane Street', w: 'East Avenue', e: 'gap to e-d, then the yard', s: 'Delmar Street (SE spawn beyond)' },
    rooms: [
      ['16 Masters\' room', 'the collection\'s best paintings', [282, 212, 312, 224], 'key'],
      ['17 Boardroom', 'the trustees\' table, donors\' gifts', [282, 224, 292, 236], 'crew'],
      ['18 Director', 'desk, the acquisitions file', [282, 236, 292, 246], 'crew'],
      ['', 'balcony', [292, 224, 306, 226], 'open'],
      ['', 'balcony', [292, 244, 306, 246], 'open'],
      ['', '', [292, 226, 294, 244], 'open'],
      ['', '', [304, 226, 306, 244], 'open'],
      ['', 'atrium, open to the roof', [294, 226, 304, 244], 'void'],
      ['19 Library', 'rare books, the reading table', [306, 224, 312, 246], 'crew'],
      ['', 'floor 2\'s roof, not walkable', [282, 246, 312, 258], 'roof'],
    ],
    doors: [
      [299, 224, 3, 'x'],
      [287, 224, 1.2, 'x'],
      [292, 230, 1.4, 'z'],
      [292, 241, 1.4, 'z'],
      [287, 236, 1, 'x'],
      [306, 230, 1.2, 'z'],
      [306, 240, 1.2, 'z'],
      [312, 230, 1, 'z'],
    ],
    stairs: [[301.2, 230, 303.5, 243.8, 'from below']],
    things: [['fire escape top', [312.2, 228, 313.6, 240], 'above']],
  },
];

const FILL = {
  work: '#b9cbd6',
  crew: '#e3d6b4',
  store: '#c9d3b2',
  open: '#eceae2',
  key: '#d9b1a6',
  hall: '#f4f2ec',
  void: '#8d939a',
  roof: '#c4c6c9',
};
const S = 15;
const M = 70;

function panel(p, ox, oy) {
  const [fx0, fz0] = p.foot;
  const px = (x) => ox + (x - fx0) * S;
  const py = (z) => oy + (z - fz0) * S;
  const r = ([x0, z0, x1, z1], a) =>
    `<rect x="${px(x0)}" y="${py(z0)}" width="${(x1 - x0) * S}" height="${(z1 - z0) * S}" ${a}/>`;
  const t = (x, y, s, size, a = '') =>
    `<text x="${x}" y="${y}" font-size="${size}" text-anchor="middle" ${a}>${s}</text>`;
  const [x0, z0, x1, z1] = p.foot;
  let s = `<text x="${ox}" y="${oy - 42}" font-size="20" font-weight="700">${p.title}</text>`;
  const cx = (px(x0) + px(x1)) / 2;
  const cy = (py(z0) + py(z1)) / 2;
  s += t(cx, py(z0) - 10, p.sides.n, 13, 'fill="#777"');
  s += t(cx, py(z1) + 22, p.sides.s, 13, 'fill="#777"');
  if (p.sides.w)
    s += `<text x="${px(x0) - 12}" y="${cy}" font-size="13" fill="#777" text-anchor="middle" transform="rotate(-90 ${px(x0) - 12} ${cy})">${p.sides.w}</text>`;
  if (p.sides.e)
    s += `<text x="${px(x1) + 18}" y="${cy}" font-size="13" fill="#777" text-anchor="middle" transform="rotate(90 ${px(x1) + 18} ${cy})">${p.sides.e}</text>`;
  for (const [, , b, kind] of p.rooms)
    s += r(b, `fill="${FILL[kind]}" stroke="#2b2d31" stroke-width="3"`);
  for (const [x, z, w, ax] of p.doors)
    s += r(
      ax === 'x'
        ? [x - w / 2, z - 0.25, x + w / 2, z + 0.25]
        : [x - 0.25, z - w / 2, x + 0.25, z + w / 2],
      'fill="#e8842c"',
    );
  for (const [sx0, sz0, sx1, sz1, d] of p.stairs) {
    s += r([sx0, sz0, sx1, sz1], 'fill="#fff" stroke="#3572b0" stroke-width="2"');
    const along = sx1 - sx0 > sz1 - sz0;
    for (let q = 0.5; q < (along ? sx1 - sx0 : sz1 - sz0); q += 0.5)
      s += r(
        along ? [sx0 + q, sz0, sx0 + q + 0.05, sz1] : [sx0, sz0 + q, sx1, sz0 + q + 0.05],
        'fill="#3572b0"',
      );
    s += t(along ? px((sx0 + sx1) / 2) : px(sx0) + 30, along ? py(sz1) + 13 : py(sz0) - 5, d, 11, 'fill="#3572b0" font-weight="700"');
  }
  for (const [name, b, at] of p.things)
    s +=
      r(b, 'fill="none" stroke="#a03a2a" stroke-width="2" stroke-dasharray="5 3"') +
      t(px((b[0] + b[2]) / 2), at === 'above' ? py(b[1]) - 5 : py(b[3]) + 13, name, 11, 'fill="#a03a2a"');
  for (const [name, why, [rx0, rz0, rx1, rz1]] of p.rooms) {
    const x = px((rx0 + rx1) / 2);
    const y = py((rz0 + rz1) / 2);
    if (name) s += t(x, y - 4, name, 13, 'font-weight="700"');
    s += t(x, name ? y + 12 : y + 4, why, 10.5);
  }
  return s;
}

if (import.meta.filename === process.argv[1]) {
  const out = resolve(process.argv[2] ?? 'node_modules/.cache/calder-south-plan.png');
  mkdirSync(dirname(out), { recursive: true });
  let svg = '';
  let width = 0;
  let oy = 120;
  for (const row of [0, 1]) {
    const panels = PANELS.filter((p) => (p.row ?? 0) === row);
    let x = M;
    let tall = 0;
    for (const p of panels) {
      svg += panel(p, x, oy);
      tall = Math.max(tall, (p.foot[3] - p.foot[1]) * S);
      x += (p.foot[2] - p.foot[0]) * S + 2 * M + 60;
    }
    width = Math.max(width, x);
    oy += tall + 150;
  }
  const height = oy - 60;
  const doc = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" font-family="Helvetica" fill="#222"><rect width="100%" height="100%" fill="#fff"/>
<text x="${M}" y="32" font-size="18">Calder's south places, plan for review. North up, 1 m = ${S} px. Orange: ways through. Blue: stairs. Red dashed: what stands there.</text>${svg}</svg>`;
  await (await import('./heavy-slot.mjs')).heavySlot('calder-south-plan');
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: Math.ceil(width), height: Math.ceil(height) } });
  await page.setContent(`<body style="margin:0">${doc}</body>`);
  await page.screenshot({ path: out });
  await browser.close();
  console.log(out);
}
