// Calder's small shops re-planned one at a time inside their shells (roadmap CA-13;
// docs/features/maps/calder.md → Minor places): each shop's street floor as data in map
// meters (x east, z south, north up on the sheet), every piece by its prefab, middle and yaw,
// drawn as a sheet for the user's review before anything is rebuilt. A shop's floor that its
// job can't fill is closed off, not padded. Rooms are held to the room rule as Harbor's are
// (harbor-customs-plan.mjs), and each plan is judged by level-design/reviewing-a-poi.md →
// Judging the play before it is shown.
//
//   node scripts/calder-shop-plans.mjs <shop> [out.png]   (default node_modules/.cache/calder-<shop>-plan.png)
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { RULE, rooms } from './harbor-customs-plan.mjs';
import { pen, sight } from './harbor-depot-plan.mjs';
import { D, placer, row, space, W, walls } from './calder-office-plan.mjs';

const T = placer({
  'back-bar': [4.04, 0.47, true], 'bar-counter': [4.08, 1.44], 'liquor-shelf': [2.46, 0.66, true], 'wine-rack': [1.94, 0.45, true], 'wine-barrel': [0.8, 0.8], 'fridge-v2': [0.86, 0.83, true],
  'liquor-crate': [1.4, 0.45], 'keg-stack': [1.2, 1], 'stock-crate': [1.2, 1], 'crate-pallet': [1.2, 1, true], 'stock-cartons': [1.2, 1], 'metal-shelving': [1.2, 0.5, true],
  'metal-desk': [1.5, 0.76], 'office-chair': [0.62, 0.65],
});

export const SHOPS = {
  liquor: {
    name: 'Liquor store',
    foot: [206, 44, 228, 66],
    was: 484,
    doors: [
      D(206, 58, 2, 'z', 'outside'), // the front, on the avenue
      D(214, 66, 2, 'x', 'outside'), // the side door
      D(228, 55, 1.8, 'z', 'outside'), // the stockroom's back door
      D(220, 61, 1.4, 'z'), // sales floor to the stockroom
    ],
    // barred: you see and shoot through them, you don't climb through. None beside the counter:
    // the old one let someone on the sidewalk watch the top shelf from behind bars
    barred: true,
    windows: [W(206, 62.6, 2.6, 'z'), W(209.4, 66, 2.6, 'x'), W(218, 66, 2.2, 'x')],
    rooms: [
      space('Sales floor', 'room', [206, 52, 220, 66], {
        key: 'sales',
        why: 'the counter by the front door with the dear bottles on the wall behind it; two rows of shelves down the floor, the coolers and the wine along the walls',
        loot: 'the draw: the top shelf behind the counter; bottles on the shelves',
        hot: true,
        label: [210.4, 63.4],
        things: [
          T('back-bar', 211, 52.35, 0, 'top shelf'),
          T('bar-counter', 211, 54.3, 0, 'counter'),
          ...row(3, 0.9, (o) => T('fridge-v2', 215.2 + o, 52.8)),
          ...row(2, 2.46, (o) => T('liquor-shelf', 211.5, 58.63 + o, 90, 'shelf')),
          ...row(2, 2.46, (o) => T('liquor-shelf', 216.5, 58.63 + o, 90, 'shelf')),
          ...row(2, 2, (o) => T('wine-rack', 219.67, 54 + o, -90, 'wine')),
          T('wine-barrel', 207, 55.6),
          T('wine-barrel', 207, 60.6),
          T('liquor-crate', 214.2, 54.6, 90),
        ],
      }),
      space('Stockroom', 'room', [220, 52, 228, 66], {
        key: 'stock',
        why: 'kegs and crates off the truck by the back door, the manager\'s desk in the far corner',
        loot: 'crates of stock; the desk and its computer',
        label: [224, 62.4],
        things: [
          ...row(2, 1.4, (o) => T('keg-stack', 221 + o, 52.7, 0, 'kegs')),
          T('liquor-shelf', 225.6, 52.5, 0, 'shelf'),
          ...row(2, 1.4, (o) => T('stock-crate', 220.7, 56.2 + o, 90)),
          T('crate-pallet', 226.9, 58.5, 0, 'pallet'),
          ...row(2, 1.2, (o) => T('stock-cartons', 227.3, 60.4 + o)),
          T('metal-shelving', 221, 65.5, 180),
          T('metal-desk', 225.6, 64.6, 180, 'desk'),
          T('office-chair', 225.5, 63.7),
        ],
      }),
      space('Closed off', 'sealed', [206, 44, 228, 52], { label: [217, 48] }),
    ],
  },
};

const FILL = { room: '#e3d6b4', hall: '#f4f2ec', sealed: '#8d939a', hot: '#eec9a0' };
const DOOR = { door: '#e8842c', outside: '#c0392b', locked: '#8e44ad' };

if (import.meta.filename === process.argv[1]) {
  const shop = SHOPS[process.argv[2]];
  if (!shop) throw new Error(`calder-shop-plans: which shop? ${Object.keys(SHOPS).join(', ')}`);
  const out = resolve(process.argv[3] ?? `node_modules/.cache/calder-${process.argv[2]}-plan.png`);
  mkdirSync(dirname(out), { recursive: true });
  const { foot } = shop;
  const list = rooms(shop);
  const blocks = [...walls(shop, foot), ...shop.rooms.filter((r) => r.kind === 'sealed').map((r) => r.rect), ...shop.rooms.flatMap((r) => r.things.filter((t) => t.tall).map((t) => t.rect))];
  const lines = sight(foot, blocks);
  const area = Math.round(shop.rooms.filter((r) => r.kind !== 'sealed').reduce((n, { rect: [a, c, d, e] }) => n + (d - a) * (e - c), 0));
  const M = 50, K = 30, head = 100, V = [foot[0] - 2, foot[1] - 2, foot[2] + 2, foot[3] + 2];
  const { px, py, R, Tx } = pen(V, K, M, head);
  let s = '';
  for (const r of list) s += R(r.rect, `fill="${r.hot ? FILL.hot : FILL[r.kind]}"`);
  for (const r of list) for (const t of r.things) s += R(t.rect, `fill="${t.tall ? '#7f858c' : '#c3c8cd'}" stroke="#555" stroke-width="1"`);
  for (const r of walls(shop, foot)) s += R(r, 'fill="#2b2d31"');
  const bar = (d, t) => (d.axis === 'x' ? [d.x - d.w / 2, d.z - t, d.x + d.w / 2, d.z + t] : [d.x - t, d.z - d.w / 2, d.x + t, d.z + d.w / 2]);
  for (const w of shop.windows) s += R(bar(w, 0.12), 'fill="#3d8fd1"');
  for (const d of shop.doors) if (d.style !== 'open') s += R(bar(d, 0.2), `fill="${DOOR[d.style]}"`);
  for (const r of list)
    for (const t of r.things) {
      const [a, c, d, e] = t.rect;
      const turned = e - c > d - a;
      if (!t.name || Math.max(d - a, e - c) < 1.15) continue;
      s += Tx((a + d) / 2 - (turned ? 0.1 : 0), (c + e) / 2 + (turned ? 0 : 0.12), t.name, 9, `fill="${t.tall ? '#fff' : '#222'}"`, turned);
    }
  for (const r of list) {
    if (!r.name) continue;
    const [x, z] = r.label ?? [(r.rect[0] + r.rect[2]) / 2, (r.rect[1] + r.rect[3]) / 2];
    s += Tx(x, z, r.name, 14, `font-weight="700" ${r.kind === 'sealed' ? 'fill="#fff"' : ''}`);
    if (r.m) s += `<text x="${px(x)}" y="${py(z) + 14}" font-size="10.5" text-anchor="middle" ${r.breaks.length ? 'fill="#c0392b" font-weight="700"' : 'fill="#555"'}>${Math.round(r.m.area)} m², walk ${r.m.walkable}%, ${r.things.length} pieces</text>`;
    if (r.loot) s += `<text x="${px(x)}" y="${py(z) + 27}" font-size="10" text-anchor="middle" fill="#8a5a2b">${r.loot}</text>`;
  }
  const [w, h] = [(V[2] - V[0]) * K, (V[3] - V[1]) * K];
  const width = Math.max(2 * M + w, 1300), height = head + h + 30;
  const inside = shop.doors.filter((d) => d.style === 'door' || d.style === 'locked').length;
  const legend = `<text x="${M}" y="34" font-size="20" font-weight="700">Calder ${shop.name.toLowerCase()}, re-planned inside its shell: ${area} m² to walk, from ${shop.was} today. For review: nothing is rebuilt yet.</text>
<text x="${M}" y="56" font-size="13" fill="#444">North up, true to scale. Dark gray blocks a standing eye, light gray is waist high or lower. Red way in from outside, orange inside door (${inside}), blue window. Gray floor is closed off.</text>
<text x="${M}" y="74" font-size="13" fill="#444">Red numbers break the room rule (${RULE.narrowest} m, ${RULE.area} m², ${RULE.walkable}% walkable). Sightlines on the plan: median ${lines.median.toFixed(0)} m, ${lines.over}% over 25 m, longest ${lines.long[0].toFixed(0)} m.</text>`;
  const doc = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" font-family="Helvetica" fill="#222"><rect width="100%" height="100%" fill="#fff"/>${legend}${s}</svg>`;
  const { chromium } = await import('playwright');
  await (await import('./heavy-slot.mjs')).heavySlot('calder-shop-plans');
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: Math.ceil(width), height: Math.ceil(height) } });
  await page.setContent(`<body style="margin:0">${doc}</body>`);
  await page.screenshot({ path: out });
  await browser.close();
  console.log(out);
  console.log(`${area} m² to walk; lines median ${lines.median.toFixed(0)} m, ${lines.over}% over 25 m, longest ${lines.long[0].toFixed(0)} m`, lines.long.slice(1));
  const hit = (p, q) => p[0] < q[2] - 0.01 && q[0] < p[2] - 0.01 && p[1] < q[3] - 0.01 && q[1] < p[3] - 0.01;
  for (const r of shop.rooms) {
    r.things.forEach((p, i) => r.things.slice(i + 1).forEach((q) => hit(p.rect, q.rect) && console.log(`overlap (${r.name}): ${p.prefab} ${p.rect} / ${q.prefab} ${q.rect}`)));
    for (const t of r.things) {
      if (t.rect[0] < r.rect[0] + 0.1 || t.rect[1] < r.rect[1] + 0.1 || t.rect[2] > r.rect[2] - 0.1 || t.rect[3] > r.rect[3] - 0.1) console.log(`in a wall (${r.name}): ${t.prefab} ${t.rect}`);
      for (const d of shop.doors) {
        const gap = d.axis === 'x' ? [d.x - d.w / 2, d.z - 1, d.x + d.w / 2, d.z + 1] : [d.x - 1, d.z - d.w / 2, d.x + 1, d.z + d.w / 2];
        if (hit(t.rect, gap)) console.log(`in a doorway (${r.name}): ${t.prefab} ${t.rect}`);
      }
    }
  }
  for (const r of list) if (r.m) console.log(`${r.name}: ${Math.round(r.m.area)} m², narrowest ${r.m.narrowest}, walk ${r.m.walkable}%, ${r.doors.length} ways in, ${r.things.length} pieces`);
  const breaks = list.filter((r) => r.breaks.length).map((r) => `${r.name}: ${r.breaks.join(', ')}`);
  console.log(breaks.length ? `rule breaks:\n  ${breaks.join('\n  ')}` : 'no rule breaks');
}
