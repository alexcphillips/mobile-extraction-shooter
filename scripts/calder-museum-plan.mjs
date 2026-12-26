// Calder's city museum, floors 2 and 3 re-planned inside the shell (docs/features/maps/calder.md
// → Minor places; the user's report: the two upper floors were one plan stacked twice, with too
// many doors and rooms without a job). As data in map meters (x east, z south, north up on the
// sheet), every piece at its prefab's size, drawn as a sheet for the user's review before
// anything is rebuilt. The outline, the atrium and its void, the open stairs, the dock's back
// stair and the fire escape stay where scripts/calder-museum.mjs built them; the ground floor
// is not touched.
// - Floor 2 is the exhibition: three galleries north and west of the atrium, each open to its walk by a
//   wide opening and to its neighbor, with no door between them. Behind one staff door each
//   on the south walk are the conservation lab and the collection store (the back stair's
//   head). The east wing is closed off down to a bay at the fire escape (the user's call).
// - Floor 3 is the staff floor, and smaller: the library open to the walk, the archive and
//   the director behind a door each, a short bay to the fire escape. The rest is closed off
//   (the user's call: all three floors enterable, floor 3 partly sealed).
// Rooms are held to the room rule as Harbor's are (harbor-customs-plan.mjs).
//
//   node scripts/calder-museum-plan.mjs [out.png]   (default node_modules/.cache/calder-museum-plan.png)
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { RULE, rooms } from './harbor-customs-plan.mjs';
import { pen, sight } from './harbor-depot-plan.mjs';
import { chair, D, P, row, space, W, walls } from './calder-office-plan.mjs';

export const FOOT = [282, 212, 312, 258];
/** Floor 3 stops at the atrium's south wall: south of it is floor 2's roof. */
export const FOOT3 = [282, 212, 312, 246];
export const ATRIUM = [292, 224, 306, 246];
export const VOID = [294, 226, 304, 244];
const LANDING = [301.2, 226, 303.5, 230];
const UP1 = [294.6, 226.2, 296.9, 240]; // ground to 2, climbing north
const UP2 = [301.2, 230, 303.5, 243.8]; // 2 to 3, climbing south
const BACK = [297.5, 248.5, 299.5, 256.5]; // the dock's back stair, its head in the store
const ESCAPE = [312.1, 226.6, 314.6, 243.4];

// a hanging screen across the gallery: two panels end to end from a wall, tall
const screen = (x, fromNorth) => (fromNorth ? [212.3, 215.4] : [217.6, 220.7]).map((z) => P('screen', x - 0.15, z, 0.3, 3.04, true));
const vitrine = (x, z, turned = false) => (turned ? P('case', x, z, 0.74, 1.04, true) : P('case', x, z, 1.04, 0.74, true));
const bench = (x, z, turned = false) => (turned ? P('bench', x, z, 0.57, 2.3) : P('bench', x, z, 2.3, 0.57));

export const FLOORS = [
  {
    name: 'Floor 2: the exhibition',
    foot: FOOT,
    doors: [
      D(298.5, 224, 5, 'x', 'open'), // paintings, open to the north walk at the stair's head
      D(287, 224, 3, 'x', 'open'), // paintings on into silver
      D(292, 229.5, 4, 'z', 'open'), // silver, open to the west walk
      D(287, 235, 3, 'x', 'open'), // silver on into charters
      D(292, 240.5, 4, 'z', 'open'), // charters, open to the west walk
      D(306, 242.5, 3, 'z', 'open'), // the bay to the fire escape
      D(312, 242.2, 1, 'z', 'outside'), // the fire escape
      D(293.2, 246, 1.4, 'x'), // conservation, staff only
      D(301.5, 246, 1.4, 'x'), // the collection store, staff only
      D(296, 252.4, 2.4, 'z', 'open'), // lab to store: paintings go through on trolleys
    ],
    windows: [...[213.5, 218, 222.5, 231.5, 239, 247, 257].map((z) => W(282, z, 1.2, 'z')), ...[289.5, 309.5].map((x) => W(x, 212, 1.2, 'x')), W(287, 258, 1.2, 'x'), W(309, 258, 1.2, 'x')],
    rooms: [
      space('', 'hall', ATRIUM),
      space('Paintings', 'room', [282, 212, 312, 224], {
        why: 'the main gallery: a title wall faces the way in, and screens hung with paintings make bays either side',
        loot: 'paintings leaning on the free walls',
        label: [297, 221.4],
        things: [...screen(289.5, true), ...screen(293, false), ...screen(304, false), ...screen(307.5, true), P('title wall', 295.4, 219.3, 3.04, 0.3, true), P('title wall', 298.5, 219.3, 3.04, 0.3, true), bench(284.6, 217.7), bench(297.3, 215), bench(309, 220.6, true), P('', 291.8, 213, 0.52, 0.52), P('', 309.6, 213, 0.52, 0.52)],
      }),
      space('Silver and coins', 'room', [282, 224, 292, 235], {
        why: 'the city\'s silver and coins, in cases in two rows',
        loot: 'the cases',
        label: [287, 232.4],
        things: [...row(3, 2.4, (o) => vitrine(283.6 + o, 226.4)), ...row(3, 2.4, (o) => vitrine(283.6 + o, 230)), bench(282.3, 227.4, true)],
      }),
      space('Charters and maps', 'room', [282, 235, 292, 246], {
        why: 'the city\'s papers: plan racks down the wall, the model of the city in the middle',
        loot: 'documents on the racks',
        label: [287, 243.2],
        things: [P('city model', 285.4, 238.6, 3.04, 2.04), ...row(3, 2.6, (o) => P('plan rack', 283.2 + o, 245.2, 2.41, 0.6, true)), vitrine(282.3, 236.4, true), vitrine(282.3, 240.4, true)],
      }),
      space('', 'hall', [306, 239, 312, 246]),
      space('Closed off', 'sealed', [306, 224, 312, 239], { label: [309, 231.8] }),
      space('Conservation', 'room', [282, 246, 296, 258], {
        why: 'the lab: two rows of work tables, easels under the south windows, the light table',
        loot: 'the tables; a painting on an easel',
        label: [289, 251],
        things: [...row(2, 4.2, (o) => P('table', 284 + o, 248, 2.4, 1.2)), ...row(2, 4.2, (o) => P('table', 284 + o, 253.6, 2.4, 1.2)), ...row(3, 2.2, (o) => P('easel', 288.6 + o, 257.2, 1.18, 0.5, true)), P('light table', 282.3, 250.6, 0.8, 2), P('cabinet', 282.3, 255.6, 0.65, 1.33), P('shelving', 294.5, 246.3, 1.2, 0.5, true)],
      }),
      space('Collection store', 'room', [296, 246, 312, 258], {
        why: 'what is not on show: painting racks in three rows, crates by the back stair',
        loot: 'the hook: the racks and the crates',
        hot: true,
        label: [306, 248.2],
        stair: BACK,
        things: [...row(3, 2.6, (o) => P('painting rack', 302.6, 250.4 + o, 2.46, 0.6, true)), ...row(3, 2.6, (o) => P('painting rack', 306.4, 250.4 + o, 2.46, 0.6, true)), ...row(3, 1.9, (o) => P('crate', 310, 250 + o, 0.35, 1.64)), P('shelf', 296.3, 246.3, 0.9, 1.9, true)],
      }),
    ],
  },
  {
    name: 'Floor 3: the staff floor',
    foot: FOOT3,
    doors: [
      D(296, 224, 3, 'x', 'open'), // the library, open to the north walk, off the west walk's line
      D(302.5, 224, 1.4, 'x'), // the archive
      D(292, 230, 1.4, 'z'), // the director
      D(306, 227.6, 3, 'z', 'open'), // the bay to the fire escape
      D(312, 227.8, 1, 'z', 'outside'), // the fire escape
    ],
    windows: [W(282, 225.5, 1.2, 'z'), ...[283.5, 296.5, 302.8].map((x) => W(x, 212, 1.2, 'x'))],
    rooms: [
      space('', 'hall', ATRIUM),
      space('', 'hall', [306, 224, 312, 231]),
      space('Closed off', 'sealed', [282, 236, 292, 246], { label: [287, 241.3] }),
      space('Closed off', 'sealed', [306, 231, 312, 246], { label: [309, 238.8] }),
      space('Library', 'room', [282, 212, 298, 224], {
        why: 'the museum\'s library: bookcases in rows, the reading tables under the north windows',
        loot: 'documents; a reader\'s bag',
        label: [294.6, 215.6],
        things: [...row(4, 2.6, (o) => P('bookcase', 283 + o, 217.2, 0.46, 3.08, true)), ...row(4, 2.6, (o) => P('bookcase', 283 + o, 220.5, 0.46, 3.08, true)), ...row(3, 3.4, (o) => P('table', 284 + o, 213.4, 1.8, 0.9)), ...row(3, 3.4, (o) => chair(284.6 + o, 214.5)), P('lectern', 296.6, 213, 0.74, 0.54), P('', 294.4, 218.4, 0.94, 0.84)],
      }),
      space('Archive', 'room', [298, 212, 312, 224], {
        why: 'the city\'s records: compact shelving in a row, plan chests, the reading table',
        loot: 'the hook up here: documents',
        hot: true,
        label: [305, 222],
        things: [...row(3, 3.4, (o) => P('shelving', 299.4 + o, 212.4, 2.8, 2.04, true)), ...row(2, 1.8, (o) => P('plan chest', 310.4, 215.4 + o, 1.34, 1.3)), P('reading table', 303.6, 217.6, 1.8, 0.9), chair(304.2, 218.7), P('', 298.3, 219, 0.84, 0.94)],
      }),
      space('Director', 'room', [282, 224, 292, 236], {
        why: 'the director\'s office and the board\'s table: the boardroom folded into it',
        loot: 'the desk; a painting on the wall',
        label: [287, 228.3],
        things: [P('desk', 283.4, 225.6, 3.2, 1.31), chair(284.7, 224.6), P('bookcase', 287.6, 224.3, 3.08, 0.46, true), P('board table', 284.2, 231.6, 5.6, 1.2), ...row(4, 1.3, (o) => chair(284.6 + o, 230.8)), ...row(4, 1.3, (o) => chair(284.6 + o, 232.95)), P('drinks', 283, 235.2, 1.88, 0.55), P('', 282.3, 229, 0.56, 0.66)],
      }),
    ],
  },
];

// ---- the sheet ----
const FILL = { room: '#e3d6b4', hall: '#f4f2ec', sealed: '#8d939a', hot: '#eec9a0' };
const DOOR = { door: '#e8842c', outside: '#c0392b' };

function panel(floor, ox, oy, V, k) {
  const { px, py, R, Tx, L } = pen(V, k, ox, oy);
  const list = rooms(floor);
  const top = floor === FLOORS[1];
  let s = `<text x="${ox}" y="${oy - 14}" font-size="19" font-weight="700">${floor.name}</text>`;
  if (top) s += R([282, 246, 312, 258], 'fill="#d6d3cb" stroke="#999"') + Tx(297, 252.4, 'floor 2\'s roof, out of reach', 11, 'fill="#777"');
  for (const r of list) s += R(r.rect, `fill="${r.hot ? FILL.hot : FILL[r.kind]}"`);
  s += R(VOID, 'fill="#cfd8de" stroke="#3572b0" stroke-dasharray="6 4"') + Tx(299, 236.8, 'open to the atrium', 10, 'fill="#3572b0"', true);
  // the open stairs in the void, and floor 2's landing
  const flight = ([x0, z0, x1, z1], word) => {
    let t = R([x0, z0, x1, z1], 'fill="#fff" stroke="#3572b0" stroke-width="2"');
    for (let q = z0 + 0.3; q < z1; q += 0.3) t += L(x0, q, x1, q, 'stroke="#9db9d6" stroke-width="1"');
    return t + Tx((x0 + x1) / 2 + 0.15, (z0 + z1) / 2, word, 9, 'fill="#1f6fb2" font-weight="700"', true);
  };
  if (!top) s += flight(UP1, 'down to ground') + R(LANDING, 'fill="#f4f2ec" stroke="#3572b0"') + flight(UP2, 'up to 3') + flight(BACK, 'down to the dock');
  else s += flight(UP2, 'down to 2');
  s += R(ESCAPE, 'fill="#e9edf0" stroke="#3572b0"') + Tx(313.4, 235, 'fire escape', 9, 'fill="#1f6fb2"', true);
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
  const M = 50, K = 20, V = [280, 210, 316, 260], head = 118;
  const [w, h] = [(V[2] - V[0]) * K, (V[3] - V[1]) * K];
  const [a, b] = [panel(FLOORS[0], M, head, V, K), panel(FLOORS[1], M + w + 40, head, V, K)];
  const width = 2 * M + 2 * w + 40, height = head + h + 30;
  const doors = FLOORS.map((f) => f.doors.filter((d) => d.style === 'door').length);
  const legend = `<text x="${M}" y="34" font-size="20" font-weight="700">Calder city museum, floors 2 and 3 re-planned inside the shell. For review: nothing is rebuilt yet. North up, true to scale.</text>
<text x="${M}" y="56" font-size="13" fill="#444">Dark gray blocks a standing eye, light gray is waist high or lower. Red way in from outside, orange inside door (${doors[0]} on floor 2, ${doors[1]} on floor 3), blue window (sills over head height). Gray floor is closed off. Brown text is the loot's intent.</text>
<text x="${M}" y="74" font-size="13" fill="#444">Red numbers break the room rule (${RULE.narrowest} m, ${RULE.area} m², ${RULE.walkable}% walkable). Sightlines on the plan, the void counted as open. ${say('Floor 2', lines[0])}. ${say('Floor 3', lines[1])}.</text>`;
  const doc = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" font-family="Helvetica" fill="#222"><rect width="100%" height="100%" fill="#fff"/>${legend}${a.svg}${b.svg}</svg>`;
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
  for (const p of [a, b]) for (const r of p.list) if (r.m) console.log(`${r.name}: ${Math.round(r.m.area)} m², narrowest ${r.m.narrowest}, walk ${r.m.walkable}%, ${r.doors.length} ways in, ${r.things.length} pieces`);
  const breaks = [a, b].flatMap((p) => p.breaks);
  console.log(breaks.length ? `rule breaks:\n  ${breaks.join('\n  ')}` : 'no rule breaks');
}
