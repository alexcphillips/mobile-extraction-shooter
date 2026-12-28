// The next port map's Dorms grounds (HB-2, M6): what stands round the two blocks, as data in map
// meters (x east, z south, north up on the sheet), drawn as a sheet for the user's review before
// anything is built. Sightlines are measured on the plan. The blocks themselves are
// blackwater-dorms-plan.mjs, and this work never changes them (the user's call).
// - Every piece earns its place (the user's rule): something to search, a way through, or cover the
//   ground needs. Nothing stands only because a real hostel would have it.
// - Only the drive, the parking and the paths are paved; the rest is grass and woods.
// - Eye-height pieces close the yard's long lines from alternate sides, never standing loose in it.
//
//   node scripts/blackwater-dorms-grounds-plan.mjs [out.png]   (default node_modules/.cache/blackwater-dorms-grounds-plan.png)
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { pen, sight } from './blackwater-depot-plan.mjs';

const T = (name, x0, z0, x1, z1, tall = false, kind = '') => ({ name, rect: [x0, z0, x1, z1], tall, kind });
/** Where each block stands: its plan's corner (0, 0), turned half round (blackwater-plans/c.mjs). */
export const AT = { 1: [100.5, 391], 2: [97.5, 428.5] };
export const ONE = [71.5, 379, 100.5, 391];
export const TWO = [[71.9, 416.1, 97.5, 428.5], [71.9, 407.3, 84.3, 416.1]];
export const STAIRS = [[100.6, 385.8, 103.1, 388.8], [68.9, 381.2, 71.4, 384.2], [97.6, 423.1, 100.1, 426.1], [69.4, 423.1, 71.8, 426.1]];
/** Ways into the blocks from the grounds: [x, z, width, axis of its wall, what]. */
export const DOORS = [[83.1, 391, 1.4, 'x', 'front'], [100.5, 385, 1.2, 'z'], [71.5, 385, 1.2, 'z'], [89.9, 416.1, 1.4, 'x', 'front'], [97.5, 422.3, 1.2, 'z'], [71.9, 422.3, 1.2, 'z'], [78.1, 407.3, 1.2, 'x']];

export const GROUNDS = [60, 366, 148, 440];
export const DRIVE = [[106, 394, 164, 400], [106, 389, 128, 394], [106, 400, 128, 405]];
export const PATHS = [[81.8, 394, 106, 397.2], [82, 391.1, 84.2, 394], [88.6, 397.2, 91.2, 416], [91.2, 406.9, 98, 408.7], [83, 397.2, 85.9, 405.8], [77, 397.2, 79.2, 407.2], [79.2, 397.2, 81.8, 399.2], [100.6, 384, 105.1, 386], [103.2, 386, 105.1, 394], [97.6, 420.9, 101, 422.9], [99.2, 415, 101, 420.9], [91.2, 413.4, 101, 415], [68, 384.2, 71.4, 386], [68, 386, 70, 409.6]];
/** The walled power compound between the lot and the blocks: brick, over head height, a gate on each side. */
export const POWER = [98, 399, 105.4, 411.4];
/** Its roofed switch room, in the corner by the path, and the two gates and the room's door: [x, z, width, axis of its wall]. */
export const SWITCH = [98, 399, 102.4, 405];
export const GATES = [[105.25, 402.2, 1.6, 'z'], [98.15, 407.8, 1.6, 'z'], [100.9, 404.85, 1.1, 'x']];
/** The woods let in from the east, up to the lot: laid by the forest's own rule inside this outline when built. */
export const WOODS = [[107, 406.2], [129.2, 406.2], [129.2, 401.6], [155, 401.6], [152.5, 413], [148.5, 424], [145, 437], [107, 437]];
/** The same woods carried down past the water tower to the lot, so the north-east way in has cover. */
export const NORTH_WOODS = [[104.5, 368], [127, 366.5], [127, 384], [121, 387.5], [106, 387.5], [104.5, 383]];
export const PIECES = [
  // the yard: the moving van backed up toward block 1's front door, one tree in a raised bed each side of the compound's path
  T('moving van', 83.4, 398.8, 85.5, 405.4, true), T('ramp', 83.7, 396.6, 85.2, 398.8), T('raised bed, oak', 92.8, 400.6, 96, 403.8, true, 'tree'), T('raised bed, birch', 93, 410, 95.8, 412.8, true, 'tree'),
  // the power compound: its walls, the switch room, the transformer and the generator in a row across its south end
  ...[[98, 399, 105.4, 399.3], [105.1, 399.3, 105.4, 401.4], [105.1, 403, 105.4, 411.1], [98, 411.1, 105.4, 411.4], [98, 399.3, 98.3, 407], [98, 408.6, 98.3, 411.1], [102.1, 399.3, 102.4, 405], [98.3, 404.7, 100.35, 405], [101.45, 404.7, 102.1, 405]].map((r) => T('wall', ...r, true)),
  ...[399.5, 402.1].map((z) => T('switchgear', 98.3, z, 99.1, z + 2.4, true)), T('transformer', 102.1, 408.1, 105.1, 411.1, true), T('generator', 98.3, 409.4, 102, 411.1, true),
  // parking: nose in to the walls, one trunk left open; the shuttle where it stopped, across the look down the drive
  ...[107.4, 110.2, 115.8, 121.4, 124.2].map((x) => T('car', x, 389.3, x + 1.8, 393.5, true)), ...[110.2, 113, 118.6, 124.2].map((x) => T('car', x, 400.5, x + 1.8, 404.7, true)),
  // four oaks between block 1's outside stair and the lot: their crowns stand at the height of its top landing, which
  // else watches the whole lot, the drive and the tower
  ...[[106, 384.6], [107, 387.7], [106.8, 381.4], [102, 392.4]].map(([x, z]) => T('screen tree', x - 0.6, z - 0.6, x + 0.6, z + 0.6, true, 'tree')),
  T('shuttle bus, open', 131, 394.3, 143, 396.9, true), T('low wall', 105.2, 386.6, 105.6, 393.6),
  // the west side: the shed at the head of the residents' plots, and a fishing boat pulled up on the bank over the cove
  T('garden shed', 64.4, 393.4, 67.4, 397, true), ...[399, 402, 405, 408].map((z) => T('plot', 62.8, z, 67.6, z + 1.5)), T('fishing boat', 60.3, 387.4, 62.6, 393.8),
  // the sea side: hedges either side of the way up from the beach
  T('hedge', 74, 437, 85.5, 438, true, 'soft'), T('hedge', 89.5, 437, 101, 438, true, 'soft'),
  // the north side: one planted row
  ...[74.5, 82, 89.5, 97].map((x) => T('tree', x - 0.6, 371.4, x + 0.6, 372.6, true, 'tree')), ...[76.2, 83.7, 91.2].map((x) => T('hedge', x, 371.4, x + 4.6, 372.4, true, 'soft')),
  // eye-height undergrowth through the north woods, and one tree east of the tower
  ...[[108.6, 369.4], [121.6, 369], [112.6, 373.6], [119.6, 378.4], [109.4, 378.6], [116, 383.6]].map(([x, z]) => T('undergrowth', x, z, x + 4.4, z + 1.2, true, 'soft')),
  T('tree', 141.4, 373.4, 142.6, 374.6, true, 'tree'),
  // the east woods, up to the lot
  ...[[109.5, 410], [116, 411.5], [122.5, 408.6], [129.5, 405.6], [136, 408], [142.5, 404.6], [149, 408], [111.5, 417], [118.5, 418.5], [125.5, 415], [132, 414], [139, 415], [145.5, 416], [109, 424.5], [115.5, 426], [122, 423.5], [129, 422], [135.5, 422.5], [142.5, 424], [112.5, 433], [119.5, 433.5], [126.5, 430.5], [133.5, 431], [140, 432]].map(([x, z]) => T('tree', x - 0.6, z - 0.6, x + 0.6, z + 0.6, true, 'tree')),
  ...[[111, 413, 115, 414.2], [125.6, 410.6, 129.6, 411.8], [119.6, 421, 124, 422.2], [134, 417.6, 138.4, 418.8], [111.4, 428.4, 115.8, 429.6], [128.4, 426, 132.8, 427.2]].map((r) => T('undergrowth', ...r, true, 'soft')),
];
/** Where there is something to search: [x, z, what]. Containers go in with the map's loot pass. */
export const SEARCH = [[132.2, 395.6, 'Shuttle bus: 2 or 3 bags and suitcases on the seats'], [84.45, 404.9, 'Moving van: 2 suitcases and a crate of household goods'], [101.3, 400.4, 'Switch room: a toolbox and a few electrical parts'], [64.4, 393.4, 'Garden shed: one modest search'], [62.6, 387.4, 'Fishing boat: a tackle box and a bag'], [119.5, 403.9, 'Open trunk: one good search, the only one']];
/** The water tower, the Dorms' landmark: legs and riser stand in a railed plot; no way up. */
export const TOWER = [128, 372, 137, 381];
const LEGS = [[129, 373], [135, 373], [129, 379], [135, 379]].map(([x, z]) => [x, z, x + 1, z + 1]).concat([[131.6, 375.6, 133.4, 377.4]]);
const FILL = { soft: '#7d9a5b', tree: '#5d7a3f' };
function site(ox, oy, V, k) {
  const P = pen(V, k, ox, oy), { px, py, R, Tx, L } = P;
  const line = (pts, w, color) => `<polyline points="${pts.map(([x, z]) => `${px(x)},${py(z)}`).join(' ')}" stroke="${color}" stroke-width="${w}" fill="none" stroke-linejoin="round"/>`;
  let s = R(V, 'fill="#cdd6b4"') + `<path d="M${px(44)} ${py(360)}L${px(47)} ${py(376)}L${px(57)} ${py(392)}L${px(57)} ${py(400)}L${px(50)} ${py(412)}L${px(48)} ${py(424)}L${px(56)} ${py(438)}L${px(72)} ${py(445)}L${px(100)} ${py(446)}L${px(100)} ${py(460)}L${px(44)} ${py(460)}Z" fill="#dccfa6"/>`;
  s += line([[186, 356], [172, 374], [154, 424], [148, 446]], 8 * k, '#9a9a96') + DRIVE.map((r) => R(r, 'fill="#a9a8a3"')).join('') + PATHS.map((r) => R(r, 'fill="#dedacd"')).join('');
  s += [WOODS, NORTH_WOODS].map((q) => `<path d="M${q.map(([x, z]) => `${px(x)} ${py(z)}`).join('L')}Z" fill="#a9bb86"/>`).join('') + R(POWER, 'fill="#c9c7c0"') + R(SWITCH, 'fill="#e9dcb8"');
  for (let x = 107; x <= 128; x += 2.8) s += L(x, 389, x, 393.8, 'stroke="#fff" stroke-width="1.3"') + L(x, 400.2, x, 405, 'stroke="#fff" stroke-width="1.3"');
  s += R(TOWER, 'fill="#c9c7c0" stroke="#55524c" stroke-width="2" stroke-dasharray="7 4"') + `<circle cx="${px(132.5)}" cy="${py(376.5)}" r="${4 * k}" fill="#a8483d" fill-opacity="0.3" stroke="#a8483d" stroke-width="2"/>` + LEGS.map((r) => R(r, 'fill="#7f858c" stroke="#2b2d31"')).join('') + Tx(132.5, 370.8, 'water tower, the landmark', 11, 'fill="#8a342b" font-weight="700"');
  for (const [i, r] of [ONE, ...TWO].entries()) s += R(r, `fill="#e3d6b4" stroke="#2b2d31" stroke-width="${i ? 0 : 3}"`);
  s += `<path d="M${[[71.9, 407.3], [84.3, 407.3], [84.3, 416.1], [97.5, 416.1], [97.5, 428.5], [71.9, 428.5]].map(([x, z]) => `${px(x)} ${py(z)}`).join('L')}Z" fill="none" stroke="#2b2d31" stroke-width="3"/>` + STAIRS.map((r) => R(r, 'fill="#fff" stroke="#3572b0" stroke-width="2"')).join('');
  s += Tx(86, 384.4, 'Block 1', 16, 'font-weight="700"') + Tx(86, 386, 'two floors', 10) + Tx(84.6, 422.4, 'Block 2', 16, 'font-weight="700"') + Tx(84.6, 424, 'three floors', 10) + Tx(75.4, 389.6, 'kitchen', 9) + Tx(95.3, 426.6, 'kitchen', 9);
  for (const [x, z, w, axis] of DOORS) s += R(axis === 'x' ? [x - w / 2, z - 0.35, x + w / 2, z + 0.35] : [x - 0.35, z - w / 2, x + 0.35, z + w / 2], `fill="#c0392b"`);
  for (const t of PIECES) {
    const [a, c, d, e] = t.rect, up = e - c > d - a;
    s += t.kind === 'tree' ? (t.rect[2] - a > 2 ? R(t.rect, 'fill="#c3c8cd" stroke="#555"') : '') + `<circle cx="${px((a + d) / 2)}" cy="${py((c + e) / 2)}" r="${2 * k}" fill="${FILL.tree}" fill-opacity="0.45"/><circle cx="${px((a + d) / 2)}" cy="${py((c + e) / 2)}" r="${0.45 * k}" fill="#4a3b2a"/>` : R(t.rect, `fill="${FILL[t.kind] ?? (t.tall ? '#7f858c' : '#c3c8cd')}" stroke="#2b2d31"`);
    if (t.kind !== 'tree' && Math.min(d - a, e - c) > 0.7 && Math.max(d - a, e - c) * k > t.name.length * 4.7) s += Tx((a + d) / 2 - (up ? 0.25 : 0), (c + e) / 2 + (up ? 0 : 0.28), t.name, 8.5, `fill="${t.tall ? '#fff' : '#222'}"`, up);
  }
  for (const [x, z, w, axis] of GATES) s += R(axis === 'x' ? [x - w / 2, z - 0.3, x + w / 2, z + 0.3] : [x - 0.3, z - w / 2, x + 0.3, z + w / 2], 'fill="#e08a1e"');
  for (const [x, z, w] of [[94.4, 405, 'oak'], [94.4, 414, 'birch'], [101.4, 406.8, 'power compound'], [100.6, 402.6, 'switch room']]) s += Tx(x, z, w, 8.5, 'fill="#222" stroke="#fff" stroke-width="2" paint-order="stroke"');
  for (const [x, z, w, a] of [[76, 393.4, 'the yard'], [117, 398, 'parking'], [150, 398, 'drive'], [65.2, 411.4, 'vegetable plots'], [88, 441, 'way to the beach'], [51.5, 402, 'cove'], [127, 419.6, 'woods, up to the lot'], [85.8, 369.8, 'planted row, the woods behind']]) s += Tx(x, z, w, 11.5, 'font-weight="700" fill="#3a3f2c" stroke="#fff" stroke-width="2.5" paint-order="stroke"', a);
  s += SEARCH.map(([x, z], i) => `<circle cx="${px(x)}" cy="${py(z)}" r="9" fill="#f5c518" stroke="#2b2d31" stroke-width="1.5"/><text x="${px(x)}" y="${py(z) + 4.5}" font-size="12.5" font-weight="700" text-anchor="middle">${i + 1}</text>`).join('');
  return s + Tx(161.4, 407, 'shelf road', 11, 'fill="#fff" font-weight="700"');
}

if (import.meta.filename === process.argv[1]) {
  const out = resolve(process.argv[2] ?? 'node_modules/.cache/blackwater-dorms-grounds-plan.png');
  mkdirSync(dirname(out), { recursive: true });
  const say = (n, { median, over, long }) => `${n}: median ${median.toFixed(0)} m, ${over}% over 25 m, longest ${long[0].toFixed(0)} m`;
  const solid = [ONE, ...TWO, ...LEGS, ...PIECES.filter((t) => t.tall).map(({ rect: [a, b, c, d] }) => [a - 0.05, b - 0.05, c + 0.05, d + 0.05])];
  const yard = sight([72, 391, 104, 416], solid), all = sight(GROUNDS, solid), bare = sight(GROUNDS, [ONE, ...TWO]);
  const lines = [say('Yard between the blocks', yard), say('All the grounds', all), say('As it stands now', bare)];
  const M = 40, K = 12.5, V = [48, 362, 166, 446], top = 112, w = (V[2] - V[0]) * K, h = (V[3] - V[1]) * K, hx = M + w + 40, width = hx + 551 + M, height = top + h + 30;
  const notes = [['To search (yellow numbers)', SEARCH.map(([, , t], i) => `${i + 1}. ${t}`)], ['Power compound', 'Brick walls over head height. Its two gates sit at opposite ends, so it is a covered way from the lot to the yard with no line straight through. The switch room is roofed, with one door.'], ['The yard', "The van stands between the two blocks' front doors; the compound closes the east mouth in the bike shed's place."], ['Ways in', "The drive, the woods north and east, the cove and the beach. No fence."], ['The blocks', 'Not changed: this is outside work only.']];
  let ny = top + 20;
  const wrap = (t, n) => t.split(' ').reduce((a, q) => ((a.at(-1) + ' ' + q).length > n ? a.push(q) : (a[a.length - 1] += (a.at(-1) ? ' ' : '') + q), a), ['']);
  const text = notes.map(([a, b]) => { const rows = Array.isArray(b) ? b : wrap(b, 78), s = `<text x="${hx}" y="${ny}" font-size="13.5" font-weight="700">${a}</text>` + rows.map((r, i) => `<text x="${hx}" y="${ny + 17 * (i + 1)}" font-size="13" fill="#444">${r}</text>`).join(''); ny += 17 * rows.length + 28; return s; }).join('');
  const doc = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" font-family="Helvetica" fill="#222"><defs><clipPath id="site"><rect x="${M}" y="${top}" width="${w}" height="${h}"/></clipPath></defs><rect width="100%" height="100%" fill="#fff"/>
<text x="${M}" y="34" font-size="20" font-weight="700">Blackwater Dorms grounds, plan for review. North up, true to scale.</text><text x="${M}" y="57" font-size="13" fill="#444">Dark gray blocks a standing eye, light gray you see over, green is hedge or undergrowth (hides you, stops no shots). Red way into a block, orange gate or door of the power compound, blue steel stair outside, yellow something to search.</text><text x="${M}" y="77" font-size="13" fill="#444">Sightlines on the plan. ${lines.join('. ')}.</text>
<g clip-path="url(#site)">${site(M, top, V, K)}</g>${text}</svg>`;
  const { chromium } = await import('playwright');
  await (await import('./heavy-slot.mjs')).heavySlot('blackwater-dorms-grounds-plan');
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: Math.ceil(width), height: Math.ceil(height) } });
  await page.setContent(`<body style="margin:0">${doc}</body>`);
  await page.screenshot({ path: out });
  await browser.close();
  console.log(out + '\n' + lines.join('\n'), yard.long.slice(1), all.long.slice(1));
  const hit = (a, b) => a[0] < b[2] - 0.01 && b[0] < a[2] - 0.01 && a[1] < b[3] - 0.01 && b[1] < a[3] - 0.01;
  const list = [...PIECES, T('block 1', ...ONE), ...TWO.map((r) => T('block 2', ...r)), ...STAIRS.map((r) => T('steel stair', ...r)), T('tower', ...TOWER)];
  list.forEach((a, i) => list.slice(i + 1).forEach((b) => hit(a.rect, b.rect) && console.log(`overlap: ${a.name} ${a.rect} / ${b.name} ${b.rect}`)));
  for (const t of PIECES) for (const p of PATHS) if (!['moving van', 'ramp'].includes(t.name) && hit(t.rect, p)) console.log(`on a path: ${t.name} ${t.rect} / ${p}`);
  for (const [x, z, w, axis] of DOORS) for (const t of PIECES) if (hit(t.rect, axis === 'x' ? [x - w / 2, z - 1.6, x + w / 2, z + 1.6] : [x - 1.6, z - w / 2, x + 1.6, z + w / 2])) console.log(`in a doorway: ${t.name} ${t.rect}`);
}
