// Calder's city museum cut down inside its shell (docs/features/maps/calder.md → Minor places;
// roadmap CA-15). The user's report: hardly visited, far too much floor, the upper floors one
// plan stacked twice with too many doors and rooms without a job; both art rooms go. As data
// in map meters (x east, z south, north up on the sheet), every piece at its prefab's size,
// drawn as a sheet for the user's review before anything is rebuilt. The outline, the atrium
// and its void, the open stairs, the dock's back stair, the fire escape and all six ways in
// stay where scripts/calder-museum.mjs built them.
// - Ground: the city history hall (the one gallery, and the cut-through to the north fire
//   exit), the entrance hall, the atrium, the shop and the dock. The east wing is closed off.
// - Floor 2: one gallery down the west walk (silver, coins and the city's papers), open to the
//   walk by two wide openings, and the collection store behind one staff door at the back
//   stair's head. The north range, the east wing and the lab are closed off.
// - Floor 3: the director's office with the city's archive in it, behind one door. The rest
//   is closed off down to the bay at the fire escape.
// Rooms are held to the room rule as Blackwater's are (blackwater-customs-plan.mjs).
//
//   node scripts/calder-museum-plan.mjs [out.png]   (default node_modules/.cache/calder-museum-plan.png)
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { RULE, rooms } from './blackwater-customs-plan.mjs';
import { pen, sight } from './blackwater-depot-plan.mjs';
import { chair, D, P, row, space, W, walls } from './calder-office-plan.mjs';

export const FOOT = [282, 212, 312, 258];
/** Floor 3 stops at the atrium's south wall: south of it is floor 2's roof. */
export const FOOT3 = [282, 212, 312, 246];
export const ATRIUM = [292, 224, 306, 246];
export const VOID = [294, 226, 304, 244];
export const LANDING = [301.2, 226, 303.5, 230];
export const UP1 = [294.6, 226.2, 296.9, 240]; // ground to 2, climbing north
export const UP2 = [301.2, 230, 303.5, 243.8]; // 2 to 3, climbing south
export const BACK = [297.5, 248.5, 299.5, 256.5]; // the dock's back stair, its head in the store
export const ESCAPE = [312.1, 226.6, 314.6, 243.4];

/** Each prefab's footprint at yaw 0 (x by z) and whether it blocks a standing eye. */
const SIZE = {
  'display-partition': [3.04, 0.3, true], 'museum-vitrine': [1.04, 0.74, true], 'mall-bench': [2.3, 0.57], 'museum-bust': [0.52, 0.52], 'city-model-table': [3.04, 2.04],
  'printing-press': [1.4, 0.9], 'info-panel': [1.28, 0.5, true], 'antique-cannon': [1, 2.06], 'founders-statue': [2, 2, true], 'sculpture-abstract': [0.68, 0.68],
  'reception-desk': [4.1, 1.1], 'velvet-rope': [2.36, 0.36], 'armor-stand': [0.78, 0.6], 'grandfather-clock': [0.54, 0.38], 'donation-box': [0.44, 0.44], 'coat-rack': [1.46, 0.53],
  'till-counter': [3.09, 0.85], 'gift-shop-shelf': [3, 0.91], 'carton-display': [1.2, 1.04], 'postcard-spinner': [0.5, 0.48, true], 'painting-crate': [1.64, 0.35], 'freight-crate': [1.72, 1.13],
  'pallet-jack': [0.56, 1.63], 'plan-rack': [2.41, 0.6, true], 'plan-chest': [1.3, 1.34], 'painting-rack': [2.46, 0.6, true], 'metal-shelving': [1.2, 0.5, true], 'executive-desk': [3.2, 1.31],
  'office-chair': [0.62, 0.65], 'bookcase-tall': [3.08, 0.46, true], 'compact-shelving': [2.8, 2.04, true], 'archive-reading-table': [1.8, 0.9], 'wooden-chair': [0.42, 0.42], 'globe-stand': [0.56, 0.66],
};
/**
 * A piece by its prefab, its middle and its yaw (its front faces south at 0, east at 90):
 * scripts/calder-museum.mjs places exactly these.
 */
const T = (prefab, x, z, yaw = 0, name = '') => {
  const [w, d, tall = false] = SIZE[prefab];
  const [sx, sz] = Math.abs(yaw) === 90 ? [d, w] : [w, d];
  return { ...P(name, x - sx / 2, z - sz / 2, sx, sz, tall), prefab, at: [x, z], yaw };
};
// a hanging screen across the hall: two panels end to end from the north wall
const screen = (x) => [213.82, 216.92].map((z) => T('display-partition', x, z, 90, 'screen'));
const vitrine = (x, z, yaw = 0) => T('museum-vitrine', x, z, yaw, 'case');
const bench = (x, z, yaw = 0) => T('mall-bench', x, z, yaw, 'bench');
const bust = (x, z) => T('museum-bust', x, z);
const NORTH = [282, 212, 312, 224];

export const FLOORS = [
  {
    name: 'Ground: the public floor',
    level: 1,
    foot: FOOT,
    doors: [
      D(282, 235, 3.5, 'z', 'outside'), // the front, on East Avenue
      D(289, 258, 1.8, 'x', 'outside'), // the shop's street door
      { ...D(312, 252, 3.5, 'z', 'outside'), h: 3.2 }, // the dock's roller
      D(300, 212, 1.4, 'x', 'outside'), // the fire exit onto Haldane Street
      D(292, 235, 4, 'z', 'open'), // entrance hall to the atrium
      D(289.6, 224, 2.4, 'x', 'open'), // entrance hall to city history, off the shop opening's line
      D(299, 224, 5, 'x', 'open'), // the atrium to city history
      D(287, 246, 1.6, 'x', 'open'), // entrance hall to the shop
      D(303, 246, 1.4, 'x'), // the atrium to the dock, staff only
      D(296, 252, 1.2, 'z'), // the shop's stock door to the dock
    ],
    windows: [...[216, 220, 228, 242, 250, 254.5].map((z) => W(282, z, 1.6, 'z')), ...[286, 293, 306].map((x) => W(x, 212, 1.6, 'x')), W(284, 258, 2, 'x'), W(293, 258, 1.6, 'x'), { ...W(306, 258, 1.6, 'x'), high: true }],
    rooms: [
      space('Atrium', 'hall', ATRIUM, {
        key: 'atrium',
        label: [300.4, 239.6],
        things: [T('founders-statue', 299.6, 236, 0, 'statue'), bench(299.6, 241.8), bench(299.6, 229.6, 180), bust(305.2, 227.4), bust(305.2, 244.6), T('sculpture-abstract', 304.7, 234.6)],
      }),
      space('City history', 'room', NORTH, {
        key: 'history',
        why: 'the one gallery: a title wall faces the atrium with the model of the city before it; the press and the founding to the west, the harbor gun to the east',
        loot: 'the cases; a painting behind the title wall',
        label: [298.6, 213.4],
        things: [
          T('display-partition', 297.48, 216.75, 0, 'title wall'), T('display-partition', 300.52, 216.75, 0, 'title wall'), T('city-model-table', 299, 219.6, 0, 'city model'),
          ...screen(291), ...screen(306.5),
          T('printing-press', 284.9, 214.65, 0, 'press'), ...row(3, 2, (o) => vitrine(283.92 + o, 218.77)), bench(284.35, 221.9, 180),
          bust(294.6, 212.66), T('info-panel', 294.04, 222.85, 180), bench(292.5, 217.55, 90),
          T('antique-cannon', 309.3, 216.63, 0, 'gun'), vitrine(310.97, 220.12, 90), vitrine(310.97, 222.32, 90), bust(307.66, 212.66), bench(303.95, 221.7, 180), bust(301.6, 212.66),
        ],
      }),
      space('Entrance hall', 'room', [282, 224, 292, 246], {
        key: 'entrance',
        why: 'tickets and coats: the desk faces the front door, the queue runs to it',
        loot: 'the desk',
        label: [286, 241.6],
        things: [T('reception-desk', 288.5, 229, -90, 'ticket desk'), T('velvet-rope', 284.6, 228.6, 90), T('velvet-rope', 286.2, 228.6, 90), T('armor-stand', 283, 225.3, 90), T('grandfather-clock', 291.75, 226.2, -90), T('donation-box', 283.4, 232.2, 90), bench(282.6, 239.75, 90), bench(284.2, 245.5, 180), T('coat-rack', 291.6, 244, -90, 'coats'), T('info-panel', 291.55, 238.64, -90)],
      }),
      space('Shop', 'room', [282, 246, 296, 258], {
        key: 'shop',
        why: 'the gift shop: the till by the way in from the hall, shelves in two rows either side of the street door',
        loot: 'the till; the shelves',
        label: [289, 249.9],
        things: [T('till-counter', 290.5, 248.4, 180, 'till'), ...row(2, 2.6, (o) => T('gift-shop-shelf', 284.7, 251.86 + o, 0, 'shelf')), ...row(2, 2.6, (o) => T('gift-shop-shelf', 292.5, 251.86 + o, 0, 'shelf')), T('carton-display', 284, 256.92, 0, 'display'), T('postcard-spinner', 295.05, 248.84)],
      }),
      space('Dock', 'room', [296, 246, 312, 258], {
        key: 'dock',
        why: 'the loading dock: pieces crated for the truck, the back stair up to the store',
        loot: 'the crates',
        label: [305.6, 250.4],
        stair: [BACK[0], BACK[1], BACK[2], 257.9],
        things: [...row(3, 2.2, (o) => T('painting-crate', 302.42 + o, 257.48, 180, 'crate')), ...row(2, 2.1, (o) => T('freight-crate', 306.86 + o, 246.97, 0, 'crate')), T('pallet-jack', 304.88, 253.82)],
      }),
      space('Closed off', 'sealed', [306, 224, 312, 246], { label: [309, 235.4] }),
    ],
  },
  {
    name: 'Floor 2: one gallery and the store',
    level: 2,
    foot: FOOT,
    doors: [
      D(292, 229.5, 4, 'z', 'open'), // the gallery, open to the west walk twice
      D(292, 240.5, 4, 'z', 'open'),
      D(306, 242.5, 3, 'z', 'open'), // the bay to the fire escape
      D(312, 242.2, 1, 'z', 'outside'), // the fire escape
      D(301, 246, 1.4, 'x'), // the collection store, staff only
    ],
    windows: [...[231.5, 239].map((z) => W(282, z, 1.2, 'z')), W(309, 258, 1.2, 'x')],
    rooms: [
      space('', 'hall', ATRIUM),
      space('Silver, coins and charters', 'room', [282, 224, 292, 246], {
        key: 'gallery',
        why: 'the treasury: the city\'s silver and coins in cases to the north, its charters and maps on racks to the south',
        loot: 'the cases; documents on the racks',
        label: [287, 233],
        things: [...row(3, 2.4, (o) => vitrine(284.12 + o, 226.77)), ...row(3, 2.4, (o) => vitrine(284.12 + o, 229.97)), bench(286.75, 235.9), vitrine(282.67, 237.92, 90), vitrine(282.67, 241.72, 90), ...row(2, 1.5, (o) => T('plan-chest', 286.25 + o, 240.27)), ...row(3, 2.6, (o) => T('plan-rack', 284.4 + o, 245.5, 180, 'plan rack'))],
      }),
      space('', 'hall', [306, 239, 312, 246]),
      space('Collection store', 'room', [296, 246, 312, 258], {
        key: 'store',
        why: 'what is not on show: painting racks in rows, crates by the back stair',
        loot: 'the racks and the crates',
        hot: true,
        label: [306, 248.2],
        stair: BACK,
        things: [...row(3, 2.6, (o) => T('painting-rack', 303.83, 250.7 + o, 0, 'painting rack')), ...row(3, 2.6, (o) => T('painting-rack', 307.63, 250.7 + o, 0, 'painting rack')), ...row(3, 1.9, (o) => T('painting-crate', 310.18, 250.82 + o, 90, 'crate')), ...row(2, 1.3, (o) => T('metal-shelving', 296.55, 246.9 + o, 90))],
      }),
      space('Closed off', 'sealed', NORTH, { label: [297, 218] }),
      space('Closed off', 'sealed', [306, 224, 312, 239], { label: [309, 231.8] }),
      space('Closed off', 'sealed', [282, 246, 296, 258], { label: [289, 252] }),
    ],
  },
  {
    name: 'Floor 3: the director and the archive',
    level: 3,
    foot: FOOT3,
    doors: [
      D(292, 226.4, 1.4, 'z'), // the director, clear of the openings under it on this wall line
      D(306, 227.6, 3, 'z', 'open'), // the bay to the fire escape
      D(312, 227.8, 1, 'z', 'outside'), // the fire escape
    ],
    windows: [W(282, 225.5, 1.2, 'z')],
    rooms: [
      space('', 'hall', ATRIUM),
      space('', 'hall', [306, 224, 312, 231]),
      space('Director, archive', 'room', [282, 224, 292, 236], {
        key: 'director',
        why: 'the top of the house: the director\'s desk, and the city\'s records in compact shelving and plan chests',
        loot: 'the desk and the records',
        hot: true,
        label: [287, 231.6],
        things: [T('executive-desk', 285, 226.56, 0, 'desk'), T('office-chair', 285, 225.13), T('bookcase-tall', 289.14, 224.53, 0, 'bookcase'), ...row(2, 3.2, (o) => T('compact-shelving', 283.8 + o, 234.82, 180, 'shelving')), ...row(2, 1.4, (o) => T('plan-chest', 289.75 + o, 235.07, 180)), T('archive-reading-table', 286.3, 229.45, 0, 'table'), T('wooden-chair', 286.3, 228.6), T('wooden-chair', 286.3, 230.3, 180), T('globe-stand', 282.6, 228.73)],
      }),
      space('Closed off', 'sealed', NORTH, { label: [297, 218] }),
      space('Closed off', 'sealed', [282, 236, 292, 246], { label: [287, 241.3] }),
      space('Closed off', 'sealed', [306, 231, 312, 246], { label: [309, 238.8] }),
    ],
  },
];

/** Floor a player can stand on, m²: the open rooms and halls, less the void upstairs. */
export const toWalk = (f) => Math.round(f.rooms.filter((r) => r.kind !== 'sealed').reduce((n, { rect: [a, c, d, e] }) => n + (d - a) * (e - c), 0) - (f.level > 1 ? (VOID[2] - VOID[0]) * (VOID[3] - VOID[1]) : 0));

// ---- the sheet ----
const FILL = { room: '#e3d6b4', hall: '#f4f2ec', sealed: '#8d939a', hot: '#eec9a0' };
const DOOR = { door: '#e8842c', outside: '#c0392b' };

function panel(floor, ox, oy, V, k) {
  const { px, py, R, Tx, L } = pen(V, k, ox, oy);
  const list = rooms(floor);
  const top = floor.level === 3, ground = floor.level === 1;
  let s = `<text x="${ox}" y="${oy - 14}" font-size="19" font-weight="700">${floor.name}</text>`;
  if (top) s += R([282, 246, 312, 258], 'fill="#d6d3cb" stroke="#999"') + Tx(297, 252.4, 'floor 2\'s roof, out of reach', 11, 'fill="#777"');
  for (const r of list) s += R(r.rect, `fill="${r.hot ? FILL.hot : FILL[r.kind]}"`);
  if (!ground) s += R(VOID, 'fill="#cfd8de" stroke="#3572b0" stroke-dasharray="6 4"') + Tx(299, 236.8, 'open to the atrium', 10, 'fill="#3572b0"', true);
  // the open stairs in the void, and floor 2's landing
  const flight = ([x0, z0, x1, z1], word) => {
    let t = R([x0, z0, x1, z1], 'fill="#fff" stroke="#3572b0" stroke-width="2"');
    for (let q = z0 + 0.3; q < z1; q += 0.3) t += L(x0, q, x1, q, 'stroke="#9db9d6" stroke-width="1"');
    return t + Tx((x0 + x1) / 2 + 0.15, (z0 + z1) / 2, word, 9, 'fill="#1f6fb2" font-weight="700"', true);
  };
  if (ground) s += flight(UP1, 'up to 2') + flight(BACK, 'up to the store');
  else if (!top) s += flight(UP1, 'down to ground') + R(LANDING, 'fill="#f4f2ec" stroke="#3572b0"') + flight(UP2, 'up to 3') + flight(BACK, 'down to the dock');
  else s += flight(UP2, 'down to 2');
  if (!ground) s += R(ESCAPE, 'fill="#e9edf0" stroke="#3572b0"') + Tx(313.4, 235, 'fire escape', 9, 'fill="#1f6fb2"', true);
  for (const r of list) for (const t of r.things) s += R(t.rect, `fill="${t.tall ? '#7f858c' : '#c3c8cd'}" stroke="#555" stroke-width="1"`);
  for (const r of walls(floor, floor.foot)) s += R(r, 'fill="#2b2d31"');
  const bar = (d, t) => (d.axis === 'x' ? [d.x - d.w / 2, d.z - t, d.x + d.w / 2, d.z + t] : [d.x - t, d.z - d.w / 2, d.x + t, d.z + d.w / 2]);
  for (const w of floor.windows) s += R(bar(w, 0.12), 'fill="#3d8fd1"');
  for (const d of floor.doors) if (d.style !== 'open') s += R(bar(d, 0.2), `fill="${DOOR[d.style]}"`);
  for (const r of list)
    for (const t of r.things) {
      const [a, c, d, e] = t.rect;
      const turned = e - c > d - a;
      if (!t.name || Math.max(d - a, e - c) < 1.15) continue;
      s += Tx((a + d) / 2 - (turned ? 0.14 : 0), (c + e) / 2 + (turned ? 0 : 0.16), t.name, 7.5, `fill="${t.tall ? '#fff' : '#222'}"`, turned);
    }
  for (const r of list) {
    if (!r.name) continue;
    const [x, z] = r.label ?? [(r.rect[0] + r.rect[2]) / 2, (r.rect[1] + r.rect[3]) / 2];
    s += Tx(x, z, r.name, 13, `font-weight="700" ${r.kind === 'sealed' ? 'fill="#fff"' : ''}`);
    if (r.m) s += `<text x="${px(x)}" y="${py(z) + 13}" font-size="9.5" text-anchor="middle" ${r.breaks.length ? 'fill="#c0392b" font-weight="700"' : 'fill="#555"'}>${Math.round(r.m.area)} m², walk ${r.m.walkable}%, ${r.things.length} pieces</text>`;
    if (r.loot) s += `<text x="${px(x)}" y="${py(z) + 25}" font-size="9" text-anchor="middle" fill="#8a5a2b">${r.loot}</text>`;
  }
  return { svg: s, breaks: list.filter((r) => r.breaks.length).map((r) => `${r.name}: ${r.breaks.join(', ')}`), list };
}

if (import.meta.filename === process.argv[1]) {
  const out = resolve(process.argv[2] ?? 'node_modules/.cache/calder-museum-plan.png');
  mkdirSync(dirname(out), { recursive: true });
  const blocks = (f) => [...walls(f, f.foot), ...f.rooms.filter((r) => r.kind === 'sealed').map((r) => r.rect), ...f.rooms.flatMap((r) => r.things.filter((t) => t.tall).map((t) => t.rect))];
  const lines = FLOORS.map((f) => sight(f.foot, blocks(f)));
  const say = (n, { median, over, long }) => `${n}: median ${median.toFixed(0)} m, ${over}% over 25 m, longest ${long[0].toFixed(0)} m`;
  const M = 50, K = 18, V = [280, 210, 316, 260], head = 118;
  const [w, h] = [(V[2] - V[0]) * K, (V[3] - V[1]) * K];
  const panels = FLOORS.map((f, i) => panel(f, M + i * (w + 40), head, V, K));
  const width = 2 * M + 3 * w + 80, height = head + h + 30;
  const walk = FLOORS.map(toWalk);
  const doors = FLOORS.map((f) => f.doors.filter((d) => d.style === 'door').length);
  const legend = `<text x="${M}" y="34" font-size="20" font-weight="700">Calder city museum cut down inside its shell: ${walk.join(' + ')} = ${walk.reduce((n, v) => n + v)} m² to walk, from about 3,400 today. For review: nothing is rebuilt yet. North up, true to scale.</text>
<text x="${M}" y="56" font-size="13" fill="#444">Dark gray blocks a standing eye, light gray is waist high or lower. Red way in from outside, orange inside door (${doors.join(', ')} by floor), blue window (upstairs, sills over head height). Gray floor is closed off. Brown text is the loot's intent.</text>
<text x="${M}" y="74" font-size="13" fill="#444">Red numbers break the room rule (${RULE.narrowest} m, ${RULE.area} m², ${RULE.walkable}% walkable). Sightlines on the plan, the void counted as open. ${lines.map((l, i) => say(['Ground', 'Floor 2', 'Floor 3'][i], l)).join('. ')}.</text>`;
  const doc = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" font-family="Helvetica" fill="#222"><rect width="100%" height="100%" fill="#fff"/>${legend}${panels.map((p) => p.svg).join('')}</svg>`;
  const { chromium } = await import('playwright');
  await (await import('./heavy-slot.mjs')).heavySlot('calder-museum-plan');
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: Math.ceil(width), height: Math.ceil(height) } });
  await page.setContent(`<body style="margin:0">${doc}</body>`);
  await page.screenshot({ path: out });
  await browser.close();
  console.log(out);
  FLOORS.forEach((f, i) => console.log(say(f.name, lines[i]), lines[i].long.slice(1)));
  const hit = (p, q) => p[0] < q[2] - 0.01 && q[0] < p[2] - 0.01 && p[1] < q[3] - 0.01 && q[1] < p[3] - 0.01;
  for (const f of FLOORS)
    for (const r of f.rooms) {
      r.things.forEach((p, i) => r.things.slice(i + 1).forEach((q) => hit(p.rect, q.rect) && console.log(`overlap (${r.name}): ${p.name} ${p.rect} / ${q.name} ${q.rect}`)));
      for (const t of r.things) {
        if (t.rect[0] < r.rect[0] + 0.1 || t.rect[1] < r.rect[1] + 0.1 || t.rect[2] > r.rect[2] - 0.1 || t.rect[3] > r.rect[3] - 0.1) console.log(`in a wall (${r.name}): ${t.name} ${t.rect}`);
        if (r.stair && hit(t.rect, r.stair)) console.log(`in the stair (${r.name}): ${t.name} ${t.rect}`);
        for (const d of f.doors) {
          const gap = d.axis === 'x' ? [d.x - d.w / 2, d.z - 1, d.x + d.w / 2, d.z + 1] : [d.x - 1, d.z - d.w / 2, d.x + 1, d.z + d.w / 2];
          if (hit(t.rect, gap)) console.log(`in a doorway (${r.name}): ${t.name} ${t.rect}`);
        }
      }
    }
  for (const p of panels) for (const r of p.list) if (r.m) console.log(`${r.name}: ${Math.round(r.m.area)} m², narrowest ${r.m.narrowest}, walk ${r.m.walkable}%, ${r.doors.length} ways in, ${r.things.length} pieces`);
  const breaks = panels.flatMap((p) => p.breaks);
  console.log(breaks.length ? `rule breaks:\n  ${breaks.join('\n  ')}` : 'no rule breaks');
}
