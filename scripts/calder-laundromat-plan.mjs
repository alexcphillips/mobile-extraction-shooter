// Calder's laundromat rework (CA-9): the coin laundry turned the army's decontamination point,
// drawn as a sheet for review before anything is built. Its loot comes first: why a player
// goes there, room by room, against the map's other minor places.
// Rooms as data, in map meters (x east, z south, north up on the sheet), on the footprint
// scripts/calder-plan.mjs gives it.
//
//   node scripts/calder-laundromat-plan.mjs [out.png]   (default node_modules/.cache/calder-laundromat-plan.png)
// rooms: [name, reason, [x0, z0, x1, z1], kind]; doors: [x, z, width, axis it runs along, 'key'
// if locked]; things: [label, rect, 'above' to label it above]; quest: [label, x, z]
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { chromium } from 'playwright';

export const PLAN = {
  title: 'Laundromat, the decon point (n1), street floor',
  foot: [130, 34, 148, 66],
  sides: {
    n: 'back yard (open to the block)',
    w: 'n1-a roller doors (4 m lane)',
    e: 'side passage to the grocery (4 m)',
    s: 'street front',
  },
  rooms: [
    ['1 Intake hall', 'the self-service floor', [130, 52, 141, 66], 'open'],
    ['2 Crew post', 'the decon crew, in the old drop-off', [141, 52, 148, 66], 'crew'],
    ['3 Strip room', 'evacuees undress', [130, 44, 137, 52], 'work'],
    ['4 Shower line', 'staggered decon stalls', [130, 34, 137, 44], 'work'],
    ['', 'clean side: towels, back door', [137, 34, 148, 38], 'hall'],
    ['', '5 Belongings hall', [137, 38, 148, 46], 'store'],
    ['6 Sampling', 'swabs and vials', [137, 46, 143, 52], 'work'],
    ['7 Utility', 'heater and pump', [143, 46, 148, 52], 'store'],
  ],
  doors: [
    [136, 66, 2.4, 'x'], // front
    [144, 34, 1.6, 'x'], // back
    [148, 60, 1.4, 'z'], // side, into the passage
    [141, 58, 1.6, 'z'], // hall to crew post
    [133.5, 52, 1.6, 'x'], // hall to strip
    [133.5, 44, 1.4, 'x'], // strip to showers
    [137, 35.5, 1.4, 'z'], // showers out to the clean side
    [140, 38, 1.6, 'x'], // clean side to belongings hall
    [146, 38, 1.4, 'x'],
    [138.4, 46, 1.2, 'x'], // belongings hall to sampling, off the hall door's line
    [140, 52, 1.2, 'x'], // sampling to the hall
    [145.5, 46, 1.2, 'x'], // belongings hall to utility
    [145.5, 52, 1.2, 'x'], // utility to crew post
  ],
  things: [
    ['dryer island', [134, 56.5, 137.5, 61.5]],
    ['washers', [130.2, 53, 131.2, 64]],
    ['intake desk', [135, 53, 138, 54.2]],
    ['radio table', [143.6, 62.5, 147.6, 63.8]],
    ['cots', [146.6, 53.5, 147.8, 57.5]],
    ['racks', [141.6, 53, 142.6, 56.5]],
    ['coat racks', [130.4, 46, 131.4, 51.6]],
    ['bins', [135.4, 45, 136.8, 50]],
    ['stall', [130.4, 40.5, 133.4, 43.4]],
    ['stall', [133.8, 37.6, 136.8, 40.6]],
    ['stall', [130.4, 34.4, 133.4, 37.4]],
    ['bay A', [137.4, 38.4, 140.2, 41.2], 'in'],
    ['bay B', [141, 38.4, 143.8, 41.2], 'in'],
    ['booth C', [141, 43, 143.8, 45.8], 'in'],
    ['quarantine D', [144.6, 42.6, 147.6, 45.8], 'in'],
    ['bench', [137.4, 50.6, 142.6, 51.6]],
  ],
  // locked doors on the booths (drawn red)
  locks: [
    [142.4, 43, 1, 'x'],
    [144.6, 44.2, 1, 'z'],
  ],
  quest: [
    ['Q1 cold box', 142, 47],
    ['Q2 radio log', 145.6, 61.6],
  ],
};

/** Each room's loot, for the legend: what's there, and why a player goes. */
const LOOT = [
  ['1 Intake hall', 'clothes and pockets in the drums and on the folding tables (personal-kit, household); low'],
  ['2 Crew post', 'guard-jacket on chairs, a footlocker (military), an ammo can, radios (military-tech, rare)'],
  ['3 Strip room', 'evacuees\' jackets on the coat racks (jacket: household and pockets), bins of their clothes'],
  ['5 Bays A, B', 'open canvas bays: tagged bags (personal-kit + craftwork), each bag a fair chance'],
  ['5 Booth C', 'locked plywood booth: the bags worth keeping (craftwork, safekeeping, a fine piece now and then)'],
  ['5 Quarantine D', 'locked, hazard-taped: a long-shot roll (high-value-goods, a mythic) and the sample cold store'],
  ['6 Sampling', 'a new table, no medical: sample vials, petri dishes, the lab notebook, a flash drive'],
  ['7 Utility', 'a toolbox (hand-tools); the heater and pump feed the showers'],
];

const NOTES = [
  'Loot: was 2k a raid, last of 26 places; built, about 86k, just under the hunting store (91k).',
  'Booth C and quarantine D share one key, decon-booth-key: like every key it turns up only from keys (reception desks), no spots of its own.',
  'Ways in: the street front, the back yard, and a new side door to the passage, so no room is a dead end.',
  'Loops for the resident scav: hall, strip, showers, clean side, belongings, sampling, hall; and hall, crew post, utility, belongings.',
  'The front door looks at the dryer island, not down the hall. The shower stalls stagger so the line never runs straight.',
  'Quest points Q1 and Q2 are reserved spots for future quests, not markers yet (markers go in only with a quest).',
];

const FILL = {
  work: '#b9cbd6',
  crew: '#e3d6b4',
  store: '#c9d3b2',
  open: '#eceae2',
  hall: '#f4f2ec',
};
const S = 24;
const M = 90;

function sheet(p) {
  const [fx0, fz0, fx1, fz1] = p.foot;
  const ox = M;
  const oy = 130;
  const px = (x) => ox + (x - fx0) * S;
  const py = (z) => oy + (z - fz0) * S;
  const r = ([x0, z0, x1, z1], a) =>
    `<rect x="${px(x0)}" y="${py(z0)}" width="${(x1 - x0) * S}" height="${(z1 - z0) * S}" ${a}/>`;
  const t = (x, y, s, size, a = '') =>
    `<text x="${x}" y="${y}" font-size="${size}" text-anchor="middle" ${a}>${s}</text>`;
  const bar = (x, z, w, ax) =>
    ax === 'x' ? [x - w / 2, z - 0.25, x + w / 2, z + 0.25] : [x - 0.25, z - w / 2, x + 0.25, z + w / 2];
  let s = `<text x="${ox}" y="${oy - 50}" font-size="22" font-weight="700">${p.title}</text>`;
  const cx = (px(fx0) + px(fx1)) / 2;
  const cy = (py(fz0) + py(fz1)) / 2;
  s += t(cx, py(fz0) - 12, p.sides.n, 14, 'fill="#777"');
  s += t(cx, py(fz1) + 26, p.sides.s, 14, 'fill="#777"');
  s += `<text x="${px(fx0) - 16}" y="${cy}" font-size="14" fill="#777" text-anchor="middle" transform="rotate(-90 ${px(fx0) - 16} ${cy})">${p.sides.w}</text>`;
  s += `<text x="${px(fx1) + 22}" y="${cy}" font-size="14" fill="#777" text-anchor="middle" transform="rotate(90 ${px(fx1) + 22} ${cy})">${p.sides.e}</text>`;
  for (const [, , b, kind] of p.rooms) s += r(b, `fill="${FILL[kind]}" stroke="#2b2d31" stroke-width="3"`);
  for (const [name, b, at] of p.things) {
    const booth = /booth|quarantine|bay/.test(name);
    s +=
      r(b, booth ? 'fill="#d9b1a6" stroke="#7a3b2e" stroke-width="2"' : 'fill="none" stroke="#a03a2a" stroke-width="2" stroke-dasharray="5 3"') +
      t(px((b[0] + b[2]) / 2), at === 'in' ? py((b[1] + b[3]) / 2) + 4 : at === 'above' ? py(b[1]) - 5 : py(b[3]) + 14, name, 12, 'fill="#7a2a1a"');
  }
  for (const [x, z, w, ax] of p.doors) s += r(bar(x, z, w, ax), 'fill="#e8842c"');
  for (const [x, z, w, ax] of p.locks) s += r(bar(x, z, w, ax), 'fill="#c0182a"');
  for (const [name, x, z] of p.quest)
    s +=
      `<circle cx="${px(x)}" cy="${py(z)}" r="8" fill="#6a3fb0"/>` +
      t(px(x), py(z) + 24, name, 12, 'fill="#6a3fb0" font-weight="700"');
  for (const [name, why, [rx0, rz0, rx1, rz1]] of p.rooms) {
    const x = px((rx0 + rx1) / 2);
    const y = py((rz0 + rz1) / 2);
    if (name) s += t(x, y - 4, name, 14, 'font-weight="700"');
    // a room full of booths labels its aisle
    const aisle = !name && /Belongings/.test(why);
    s += t(x, aisle ? py(42.1) : name ? y + 13 : y + 4, why, aisle ? 13 : 11, aisle ? 'font-weight="700"' : '');
  }
  // the legend: loot by room, then the notes
  const lx = px(fx1) + 90;
  let ly = oy;
  s += `<text x="${lx}" y="${ly}" font-size="18" font-weight="700">Loot, room by room</text>`;
  ly += 28;
  for (const [room, what] of LOOT) {
    s += `<text x="${lx}" y="${ly}" font-size="14" font-weight="700">${room}</text>`;
    s += `<text x="${lx + 130}" y="${ly}" font-size="13">${what}</text>`;
    ly += 24;
  }
  ly += 20;
  s += `<text x="${lx}" y="${ly}" font-size="18" font-weight="700">Notes</text>`;
  ly += 26;
  for (const n of NOTES) {
    s += `<text x="${lx}" y="${ly}" font-size="13">• ${n}</text>`;
    ly += 22;
  }
  return { s, width: lx + 900, height: Math.max(py(fz1) + 70, ly + 30) };
}

if (import.meta.filename === process.argv[1]) {
  const out = resolve(process.argv[2] ?? 'node_modules/.cache/calder-laundromat-plan.png');
  mkdirSync(dirname(out), { recursive: true });
  const { s, width, height } = sheet(PLAN);
  const doc = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" font-family="Helvetica" fill="#222"><rect width="100%" height="100%" fill="#fff"/>
<text x="${M}" y="34" font-size="18">Calder's laundromat as the decon point, plan for review. North up, 1 m = ${S} px. Orange: ways through. Red: locked. Pink: temporary bays and booths. Purple: quest points.</text>${s}</svg>`;
  await (await import('./heavy-slot.mjs')).heavySlot('calder-laundromat-plan');
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: Math.ceil(width), height: Math.ceil(height) } });
  await page.setContent(`<body style="margin:0">${doc}</body>`);
  await page.screenshot({ path: out });
  await browser.close();
  console.log(out);
}
