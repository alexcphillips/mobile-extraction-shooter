// Blackwater's loot and quest plan (HB-2, HB-5), as data in map meters, drawn as one sheet for the user's
// review before any loot is placed: what each place is for and what a raid should turn up there, its
// locked rooms, and spots that would suit a quest (the quests themselves are to be redone). Values are thousands, a whole
// raid's average at that place, as `node scripts/loot-report.mjs blackwater --places` counts them. The loot pass
// reads its targets from here; the numbers in loot-check-keep.json follow once the pass is in.
//
//   node scripts/blackwater-loot-plan.mjs [out.png]   (default node_modules/.cache/blackwater-loot-plan.png)
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import PLAN from './blackwater-plans/c.mjs';

/** Each place: `now` its placeholder value (null: not counted apart), `target`, `locked` how much of that is behind keys. */
export const PLACES = [
  { name: 'Customs', at: [301, 408], now: 655, target: 430, locked: 190, major: true, what: 'Contraband, cash, seized art' },
  { name: 'Ship and berth', at: [560, 345], now: null, target: 310, locked: 160, major: true, what: 'Cargo, cabins; the Captain' },
  { name: 'Container depot', at: [194, 237], now: 249, target: 300, locked: 0, major: true, what: 'Freight, robotics; the released cage' },
  { name: 'Coast guard station', at: [106, 72], now: 81, target: 280, locked: 130, major: true, what: 'Weapons, ammo, radios, medical' },
  { name: 'Dorms', at: [106, 404], now: 226, target: 260, locked: 105, major: true, what: 'Household, keepsakes' },
  { name: 'Rail depot', at: [534, 134], now: 50, target: 250, locked: 60, major: true, what: 'Machine tools, parts, rail freight' },
  { name: 'Substation', at: [344, 60], now: null, target: 210, locked: 60, major: true, what: 'Electrical, control electronics' },
  { name: 'Cable station', at: [36, 300], now: null, target: 75, what: 'Telecom electronics' },
  { name: 'Transit shed', at: [459, 332], now: null, target: 70, what: 'Loose freight; papers in the tally office' },
  { name: 'Divers\' workshop', at: [327, 323], now: null, target: 60, what: 'Salvage, tools' },
  { name: 'Ship chandler', at: [326, 347], now: null, target: 45, what: 'Marine hardware' },
  { name: 'Pilots\' office', at: [330, 304], now: null, target: 40, what: 'Radios, charts' },
  { name: 'Tunnel, vent house', at: [440, 152], now: null, target: 40, what: 'Hand tools, one good electrical find' },
  { name: 'Lock keeper', at: [391, 429], now: null, target: 35, what: 'A few good small finds, for the exposed walk' },
  { name: 'Rail end', at: [378, 226], now: 2, target: 35, what: 'Rail freight' },
  { name: 'Canteen and van', at: [332, 285], now: 4, target: 30, what: 'Food; the van\'s duffel' },
  { name: 'Mooring store', at: [463, 408], now: null, target: 25, what: 'Work gear' },
  { name: 'South-east quay, trailers', at: [500, 412], now: null, target: 30, what: 'Toolboxes, one open trailer' },
];
/** Vehicles, drops and small searches along the woods and roads, spread over the ground between places. */
export const BETWEEN = 95;

/** The locked rooms; `key` the key item, `fresh` one the loot pass made. */
export const KEYS = [
  { room: 'Customs: director\'s strongroom', key: 'blackwater-strongroom-key', rarity: 'epic', at: [268, 394] },
  { room: 'Customs: antiquities room', key: 'blackwater-antiquities-key', rarity: 'rare', at: [320, 394] },
  { room: 'Rail depot: parts store', key: 'blackwater-spares-key', rarity: 'uncommon', at: [561, 121] },
  { room: 'Ship: strongroom', key: 'blackwater-ship-strongroom-key', rarity: 'epic', at: [582, 392], fresh: true },
  { room: 'Coast guard: armory', key: 'blackwater-armory-key', rarity: 'epic', at: [93, 52], fresh: true },
  { room: 'Substation: key room', key: 'blackwater-substation-key', rarity: 'rare', at: [308, 66], fresh: true },
  // a key each, the user's call
  { room: 'Dorms: flat 1-210', key: 'blackwater-dorms-1-210-key', rarity: 'rare', at: [78, 386], fresh: true },
  { room: 'Dorms: flat 2-203', key: 'blackwater-dorms-2-203-key', rarity: 'rare', at: [89, 424], fresh: true },
  { room: 'Dorms: flat 2-307', key: 'blackwater-dorms-2-307-key', rarity: 'rare', at: [74, 418], fresh: true },
];

/** Spots that suit a quest, each shown by a quest that ran on Port. Examples of what a place can ask for, not a
 * list to move over: the user is having the quests redone, with more of them and a better climb in difficulty. */
export const QUESTS = [
  { id: 'car-7193', at: [[424, 158]], where: 'Mark the stalled wagon in the dark middle of the tunnel' },
  { id: 'down-the-line', at: [[350, 164]], where: 'Leave by the west portal with found loot' },
  { id: 'boarding-party', at: [[590, 318]], where: 'Kill armored PMCs aboard the ship' },
  { id: 'the-captain', at: [[590, 345]], where: 'Kill the Captain, on his new ship' },
  { id: 'the-log', at: [[590, 372]], where: 'Bring the ship\'s log out of the Captain\'s cabin or the bridge' },
  { id: 'lights-out', at: [[382, 76]], where: 'Charges on the Substation\'s transformers' },
  { id: 'panel-readings', at: [[40, 322]], where: 'Read the panels in the cable station (was a second Substation quest)' },
  { id: 'the-ledger', at: [[330, 412], [446, 356]], where: 'Find Customs\' seizure room, then copy the tally office\'s second set of books' },
  { id: 'dead-drop', at: [[314, 339]], where: 'Stash cigarettes in the ship chandler\'s rope store' },
  { id: 'next-run', at: [[318, 299]], where: 'Stock the pilots\' trauma kit, against the clock' },
  { id: 'walk-it-off', at: [], where: 'Get out of Blackwater with a broken limb (no spot)' },
];

export const total = () => PLACES.reduce((a, p) => a + p.target, BETWEEN);

const esc = (t) => String(t).replaceAll('&', '&amp;').replaceAll('<', '&lt;');
const halo = 'stroke="#fff" stroke-width="3.5" paint-order="stroke"';
const tx = (x, y, t, size = 14, extra = '') => `<text x="${x}" y="${y}" font-size="${size}" ${extra}>${esc(t)}</text>`;

function map(ox, oy, k) {
  const X = (x) => ox + x * k, Z = (z) => oy + z * k;
  const line = (pts, w, c, extra = '') => `<polyline points="${pts.map(([x, z]) => `${X(x)},${Z(z)}`).join(' ')}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linejoin="round" ${extra}/>`;
  let s = '';
  for (let x = 0; x < 600; x += 5) for (let z = 0; z < 470; z += 5) {
    const h = PLAN.heightAt(x + 2.5, z + 2.5), t = Math.max(0, Math.min(1, h / 16));
    s += `<rect x="${X(x)}" y="${Z(z)}" width="${5 * k + 0.4}" height="${5 * k + 0.4}" fill="${h < 0 ? '#a9c1cf' : `rgb(${Math.round(222 + 22 * t)},${Math.round(226 + 16 * t)},${Math.round(210 + 26 * t)})`}"/>`;
  }
  for (const r of PLAN.roads) s += line(r.pts, r.w * k, '#c3c3be');
  for (const q of PLAN.sites) { const [a, b, c, d] = q.rect; s += `<rect x="${X(a)}" y="${Z(b)}" width="${(c - a) * k}" height="${(d - b) * k}" fill="none" stroke="#8a8a80" stroke-dasharray="5 4"/>`; }
  for (const p of PLACES) s += `<circle cx="${X(p.at[0])}" cy="${Z(p.at[1])}" r="${Math.sqrt(p.target) * 2.9}" fill="${p.major ? '#d9822b' : '#6b9a4b'}" fill-opacity="0.5" stroke="${p.major ? '#8c4a0c' : '#3d6226'}" stroke-width="1.5"/>`;
  PLAN.spawns.forEach((q) => { s += `<path d="M${X(q.x)},${Z(q.z) - 9} l9,16 h-18 z" fill="#1f5fb2" stroke="#fff" stroke-width="2"/>`; });
  for (const q of KEYS) s += `<rect x="${X(q.at[0]) - 7}" y="${Z(q.at[1]) - 7}" width="14" height="14" fill="${q.fresh ? '#fff' : '#7b2fa0'}" stroke="#7b2fa0" stroke-width="3"/>`;
  QUESTS.forEach((q, i) => q.at.forEach(([x, z]) => { s += `<circle cx="${X(x)}" cy="${Z(z)}" r="11" fill="#b3261e" stroke="#fff" stroke-width="2"/>${tx(X(x), Z(z) + 4.5, i + 1, 13, 'fill="#fff" font-weight="700" text-anchor="middle"')}`; }));
  for (const p of PLACES) if (!p.major) s += tx(X(p.at[0]) + Math.sqrt(p.target) * 2.9 + 5, Z(p.at[1]) + 4, p.name, 12, halo);
  for (const p of PLACES) s += tx(X(p.at[0]), Z(p.at[1]) + (p.major ? 5 : 4), p.major ? `${p.name} ${p.target}k` : `${p.target}k`, p.major ? 15 : 12, `text-anchor="middle" font-weight="700" ${halo}`);
  return s;
}

if (import.meta.filename === process.argv[1]) {
  const out = resolve(process.argv[2] ?? 'node_modules/.cache/blackwater-loot-plan.png');
  mkdirSync(dirname(out), { recursive: true });
  const M = 36, k = 2.3, top = 96, rx = M + 600 * k + 36, W = rx + 800, H = top + 470 * k + 330;
  const row = (y, cells, extra = '') => cells.map(([x, t, a = 'start']) => tx(rx + x, y, t, 14, `text-anchor="${a}" ${extra}`)).join('');
  let y = top + 4, s = tx(rx, y, 'What each place turns up in a raid, in thousands', 18, 'font-weight="700"');
  s += row((y += 26), [[0, 'Place'], [270, 'Now', 'end'], [340, 'Target', 'end'], [415, 'Locked', 'end'], [440, 'What it holds']], 'font-weight="700" fill="#555"');
  for (const p of PLACES) s += row((y += 22), [[0, p.name], [270, p.now ?? '-', 'end'], [340, p.target, 'end'], [415, p.locked || '-', 'end'], [440, p.what]], p.major ? 'font-weight="700"' : '');
  s += row((y += 22), [[0, 'Between places'], [340, BETWEEN, 'end'], [440, 'Vehicles and small searches on the way']]);
  s += row((y += 26), [[0, 'Whole map'], [270, 1384, 'end'], [340, total(), 'end'], [440, 'Calder: 2,016 (five spawns; Blackwater has seven)']], 'font-weight="700"');
  s += tx(rx, (y += 44), 'Locked rooms (purple squares; white inside: a key made with the loot pass)', 18, 'font-weight="700"');
  for (const q of KEYS) s += row((y += 22), [[0, q.room], [270, q.rarity], [350, q.key]]);
  s += tx(rx, (y += 28), 'Every key turns up on any map, from reception desks and lab coats. None gets a spot of its own.', 14, 'fill="#444"');
  s += tx(rx, (y += 44), 'Spots that suit a quest, by example (red circles)', 18, 'font-weight="700"');
  QUESTS.forEach((q, i) => { s += row((y += 22), [[0, `${i + 1}  ${q.id.replaceAll('-', ' ')}`], [150, q.where]]); });
  const by = top + 470 * k + 34;
  const notes = ['Circles: size is the target value. Orange, a big place; green, a small one. Blue triangles are spawns.',
    'A dash under Now: the loot report doesn\'t count that place apart yet. All loot on the map today is a placeholder.'];
  const doc = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${Math.max(by + 60, y + 40)}" font-family="Helvetica" fill="#222">${tx(M, 38, 'Blackwater: loot and quest plan, for review', 24, 'font-weight="700"')}${tx(M, 64, 'Targets and spots only. Nothing is placed yet. North is up.', 15, 'fill="#444"')}${map(M, top, k)}${s}${notes.map((t, i) => tx(M, by + i * 22, t, 14)).join('')}</svg>`;
  const { chromium } = await import('playwright');
  await (await import('./heavy-slot.mjs')).heavySlot('blackwater-loot-plan');
  const browser = await chromium.launch(), page = await browser.newPage({ viewport: { width: Math.ceil(W), height: Math.ceil(Math.max(by + 60, y + 40, 0)) } });
  await page.setContent(`<body style="margin:0;background:#fff">${doc}</body>`);
  await page.screenshot({ path: out });
  await browser.close();
  // which side of the basin the value lies, and what each spawn has within a fair walk (straight line)
  const side = (f) => PLACES.filter((p) => f(p.at[0])).reduce((a, p) => a + p.target, 0);
  console.log(out, '\ntotal', total(), 'west', side((x) => x < 340), 'middle north (Substation)', side((x) => x >= 340 && x < 346), 'east', side((x) => x >= 346), 'locked', PLACES.reduce((a, p) => a + (p.locked ?? 0), 0));
  for (const q of PLAN.spawns) console.log(q.id, 'within 200 m:', PLACES.filter((p) => Math.hypot(p.at[0] - q.x, p.at[1] - q.z) < 200).reduce((a, p) => a + p.target, 0));
}
