// Downtown's loot plan, as data in map meters, drawn as one sheet for the user's review before any loot is
// placed: what each place is for, its own find and what a raid should turn up there, the locked rooms, and
// what is cut because it repeats. Values are thousands, a whole raid's average at that place, as
// `node scripts/loot-report.mjs downtown --places` counts them. The loot pass reads its targets from here;
// the numbers in loot-check-keep.json follow once the pass is in.
//
//   node scripts/downtown-loot-plan.mjs [out.png]   (default node_modules/.cache/downtown-loot-plan.png)
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { BUILDINGS, EXTRACTS, m, mr, STARTS } from './downtown-plan.mjs';
import { HALF, REACHES } from './downtown-river-plan.mjs';

/** Each place: `open` what anyone can walk to, `locked` what its key room adds. Tier 1 is a reason for a raid, 2 worth a detour, 3 pocket change on the way. */
export const PLACES = [
  { name: 'Voltex headquarters', at: [176, 121], tier: 1, open: 170, locked: 140, find: 'Servers in the glass hall; the chief\'s desk' },
  { name: 'Central bank', at: [246, 293], tier: 1, open: 150, locked: 110, find: 'Cash handling, every raid; deposit boxes' },
  { name: 'Department store', at: [275, 131], tier: 1, open: 120, locked: 80, find: 'Cash room takings; packs and rigs in Travel' },
  { name: 'Hotel', at: [273, 191], tier: 1, open: 100, locked: 110, find: 'Luggage room; wedding gifts' },
  { name: 'Police station', at: [58, 196], tier: 1, open: 100, locked: 130, find: 'Evidence store: seized cash, goods, one gun' },
  { name: 'Security company', at: [212, 293], tier: 2, open: 35, locked: 70, find: 'Cash bags in the van; the key board' },
  { name: 'Jeweler', at: [347, 170], tier: 2, open: 60, find: 'Gems and gold on the strongroom trays' },
  { name: 'Gunsmith and cafe', at: [346, 199], tier: 2, open: 50, find: 'One fitted gun; ammo; laptops' },
  { name: 'Construction site', at: [306, 46], tier: 2, open: 45, find: 'Power tools, copper, building stock' },
  { name: 'Hardware, locksmith', at: [69, 155], tier: 2, open: 45, find: 'Tool chests; a key on the board some raids' },
  { name: 'Army surplus', at: [90, 47], tier: 2, open: 45, find: 'A vest or a helmet; packs; two footlockers' },
  { name: 'Bookstore, post office', at: [205, 193], tier: 2, open: 45, find: 'Unopened parcels; a rare book' },
  { name: 'Gallery', at: [298, 292], tier: 2, open: 45, find: 'Paintings, loose against the racks' },
  { name: 'Tailor, hidden bar', at: [369, 292], tier: 2, open: 45, find: 'Smuggled luxuries' },
  { name: 'Coffee, camera shop', at: [86, 27], tier: 2, open: 40, find: 'Scopes; contraband in one sack' },
  { name: 'Bar, boxing gym', at: [133, 30], tier: 2, open: 40, find: 'The map\'s one medical store' },
  { name: 'Radio station', at: [105, 301], tier: 2, open: 40, find: 'Military radios' },
  { name: 'Karaoke den', at: [143, 293], tier: 2, open: 40, find: 'Blackmail files, drives' },
  { name: 'Cantina, engraver', at: [292, 277], tier: 2, open: 40, find: 'Bearer bonds' },
  { name: 'Nightclub', at: [79, 96], tier: 2, open: 35, find: 'Stims; bags left on the floor' },
  { name: 'Wine cellar, souvenirs', at: [85, 265], tier: 2, open: 35, find: 'Antiques; good wine' },
  { name: 'Pawn shop', at: [26, 127], tier: 2, open: 30, find: 'Watches; a hocked gun some raids' },
  { name: 'Diner, garage', at: [341, 291], tier: 2, open: 30, find: 'Vehicle parts, batteries' },
  { name: 'Oyster bar, hat shop', at: [222, 245], tier: 2, open: 30, find: 'A helmet; a headset some raids' },
  { name: 'Dive shop', at: [337, 245], tier: 2, open: 30, find: 'River finds: gold coin, rings' },
  { name: 'Boathouse', at: [292, 245], tier: 2, open: 30, find: 'Night vision, some raids; pumps' },
  { name: 'Convenience, print shop', at: [133, 48], tier: 2, open: 25, find: 'Forged papers; food' },
  { name: 'Steakhouse', at: [186, 281], tier: 3, open: 20, find: 'Prime beef, one or two cuts' },
  { name: 'Restaurant, laundromat', at: [70, 128], tier: 3, open: 20, find: 'Food; clothes in the dryers' },
  { name: 'Ice cream, candy', at: [92, 298], tier: 3, open: 20, find: 'Smoke grenades' },
  { name: 'Barbershop', at: [26, 152], tier: 3, open: 15, find: 'Stolen bags' },
  { name: 'Tattoo parlor', at: [63, 301], tier: 3, open: 15, find: 'Grenades in a gym bag' },
  { name: 'Record store', at: [68, 257], tier: 3, open: 15, find: 'Headphones, players' },
  { name: 'Arcade', at: [96, 257], tier: 3, open: 15, find: 'Bags of coin' },
  { name: 'Jazz club and cellar', at: [42, 301], tier: 3, open: 15, find: 'Bottles; an instrument case' },
  { name: 'Brewery', at: [43, 257], tier: 3, open: 10, find: 'Copper, fuel' },
  { name: 'Chili parlor', at: [158, 300], tier: 3, open: 10, find: 'Gas bottles' },
  { name: 'Cocktail cellar', at: [339, 277], tier: 3, open: 10, find: 'Bottles' },
  { name: 'Dance hall', at: [214, 277], tier: 3, open: 10, find: 'Jackets' },
  { name: 'River restaurants', at: [52, 263], tier: 3, open: 10, find: 'Food, knives' },
  { name: 'News kiosk', at: [94, 201], tier: 3, open: 10, find: 'Lighters, batteries' },
  { name: 'Guitar shop', at: [107, 264], tier: 3, open: 5, find: 'Strings, small parts' },
  { name: 'Boat tickets', at: [186, 247], tier: 3, open: 5, find: 'River maps' },
  { name: 'Espresso, flowers', at: [256, 246], tier: 3, open: 5, find: 'A laptop bag; honey' },
];
/** The crashed armored vehicle, cars, bus stops and the night market. */
export const BETWEEN = 45;

/** The locked rooms. `from` is where the key item is today; `safe` what this plan asks for. */
export const KEYS = [
  { room: 'Voltex: prototype store', at: [152.7, 107.3], take: 140, holds: 'Top electronics on the shelves', key: 'voltex-server-key', from: 'Calder' },
  { room: 'Police: armory', at: [74, 182.5], take: 130, holds: 'Racked rifles, armor, one weapon crate', key: 'police-armory-key', from: 'new' },
  { room: 'Hotel: card room', at: [244, 188], take: 110, holds: 'Stakes on the tables; watches', key: 'hotel-card-room-key', from: 'new', safe: true },
  { room: 'Bank: private vault', at: [225.7, 284.4], take: 110, holds: 'Two richer walls of deposit boxes', key: 'bank-deposit-key', from: 'Calder', safe: true },
  { room: 'Store: fur vault', at: [252, 121], take: 80, holds: 'Fur coats, loose jewels', key: 'fur-vault-key', from: 'new' },
  { room: 'Security: arms store', at: [216, 301], take: 70, holds: 'Guards\' guns and vests', key: 'security-arms-key', from: 'new' },
];

/** What repeats too often today: [thing, now, planned, why]. */
export const CUTS = [
  ['Safes', '26', '0 (2 if you say yes)', 'Every back room had the same hook. All are out'],
  ['Metal cabinets', '45', '8', 'Calder has 6. The next repeat after the safes. Keep at workplaces only'],
  ['Locker banks', '25', '12', 'Blackwater has 7. Keep the gym, police, security company and hotel staff'],
  ['Deposit box walls', '9', '7, all in the bank', 'The jeweler gets open trays, the fur vault loose jewels'],
  ['Loose guns a raid', '4.2', '2', 'Calder has 0.8. Half of them behind the two gun rooms\' keys'],
  ['Loose armor a raid', '4.0', '0.8', 'Calder has 0.1. One stand in the surplus, the rest empty'],
  ['Places with guns', '11', '5', 'Kept: evidence store, gunsmith, pawn shop, the two gun rooms'],
];

export const open = () => PLACES.reduce((a, p) => a + p.open, BETWEEN);
export const locked = () => KEYS.reduce((a, k) => a + k.take, 0);

const COLOR = { 1: ['#d9822b', '#8c4a0c'], 2: ['#3f7fb5', '#1d4a70'], 3: ['#9a9a92', '#5c5c55'] };
const esc = (t) => String(t).replaceAll('&', '&amp;').replaceAll('<', '&lt;');
const tx = (x, y, t, size = 15, extra = '') => `<text x="${x}" y="${y}" font-size="${size}" ${extra}>${esc(t)}</text>`;
const halo = 'stroke="#fff" stroke-width="4" paint-order="stroke"';

function map(ox, oy, k) {
  const X = (x) => ox + x * k, Z = (z) => oy + z * k;
  let s = `<rect x="${X(0)}" y="${Z(0)}" width="${385 * k}" height="${322 * k}" fill="#ecebe6"/>`;
  for (const r of Object.values(REACHES)) { const [dx, dz] = r.dir; s += `<line x1="${X(r.at[0])}" y1="${Z(r.at[1])}" x2="${X(r.at[0] + dx * r.len)}" y2="${Z(r.at[1] + dz * r.len)}" stroke="#a9c8d6" stroke-width="${HALF * 2 * k}"/>`; }
  for (const b of BUILDINGS) for (const p of b.parts) { const [x0, z0, x1, z1] = mr(p.r); s += `<rect x="${X(x0)}" y="${Z(z0)}" width="${(x1 - x0) * k}" height="${(z1 - z0) * k}" fill="${p.open ? '#fbfaf6' : '#cfcdc5'}" stroke="#8b8980"/>`; }
  PLACES.forEach((p, i) => {
    const r = Math.max(11, Math.sqrt(p.open + (p.locked ?? 0)) * 2.1), [f, e] = COLOR[p.tier];
    s += `<circle cx="${X(p.at[0])}" cy="${Z(p.at[1])}" r="${r}" fill="${f}" fill-opacity="0.82" stroke="${e}" stroke-width="1.5"/>${tx(X(p.at[0]), Z(p.at[1]) + 5, i + 1, 14, 'fill="#fff" font-weight="700" text-anchor="middle"')}`;
  });
  for (const q of KEYS) s += `<rect x="${X(q.at[0]) - 7}" y="${Z(q.at[1]) - 7}" width="14" height="14" fill="${q.safe ? '#f2c230' : '#fff'}" stroke="#7b2fa0" stroke-width="3.5"/>`;
  for (const [id, at] of STARTS) { const [x, z] = m(at); s += `<path d="M${X(x)},${Z(z) - 10} l10,18 h-20 z" fill="#1f8a4c" stroke="#fff" stroke-width="2"/>${tx(X(x), Z(z) + 24, id, 14, `text-anchor="middle" font-weight="700" fill="#14572f" ${halo}`)}`; }
  for (const q of EXTRACTS) { const [x, z] = m(q.at); s += `<circle cx="${X(x)}" cy="${Z(z)}" r="8" fill="none" stroke="#b3261e" stroke-width="4"/>`; }
  return s;
}

if (import.meta.filename === process.argv[1]) {
  const out = resolve(process.argv[2] ?? 'node_modules/.cache/downtown-loot-plan.png');
  mkdirSync(dirname(out), { recursive: true });
  const M = 36, k = 3.1, top = 92, rx = M + 385 * k + 40, W = rx + 860;
  const row = (x0, y, cells, extra = '') => cells.map(([x, t, a = 'start']) => tx(x0 + x, y, t, 15, `text-anchor="${a}" ${extra}`)).join('');
  const bold = 'font-weight="700"';
  let y = top + 6, s = tx(rx, y, 'What each place turns up in a raid, in thousands', 19, bold);
  s += row(rx, (y += 26), [[34, 'Place'], [300, 'Open', 'end'], [370, 'Locked', 'end'], [400, 'Its own find']], `${bold} fill="#555"`);
  const HEAD = { 1: 'A reason for a raid', 2: 'Worth a detour', 3: 'Pocket change on the way' };
  PLACES.forEach((p, i) => {
    if (p.tier !== PLACES[i - 1]?.tier) s += tx(rx, (y += 30), HEAD[p.tier], 15, `${bold} fill="${COLOR[p.tier][1]}"`);
    s += row(rx, (y += 21), [[22, i + 1, 'end'], [34, p.name], [300, p.open, 'end'], [370, p.locked ?? '', 'end'], [400, p.find]], p.tier === 1 ? bold : '');
  });
  s += row(rx, (y += 30), [[34, 'Streets and plaza'], [300, BETWEEN, 'end'], [400, 'The crashed armored vehicle, cars, stalls']]);
  s += row(rx, (y += 24), [[34, 'Whole map'], [300, open(), 'end'], [370, locked(), 'end'], [400, 'Calder 1,342 + 537; Blackwater 1,800 + 854']], bold);
  let by = top + 322 * k + 34;
  let t = tx(M, by, 'Circles are places, sized by value. Green triangles: starts. Red rings: street extracts. Squares: locked rooms, yellow where a safe is asked for.', 14, 'fill="#444"');
  t += tx(M, (by += 40), 'The six locked rooms', 19, bold);
  t += row(M, (by += 26), [[0, 'Room'], [270, 'Take', 'end'], [295, 'What is in it'], [610, 'Key today, from'], [900, 'Safe?']], `${bold} fill="#555"`);
  for (const q of KEYS) t += row(M, (by += 22), [[0, q.room], [270, q.take, 'end'], [295, q.holds], [610, `${q.key} (${q.from})`], [900, q.safe ? 'Asked for: one' : 'No']]);
  t += tx(M, (by += 42), 'What is cut, because it repeats', 19, bold);
  t += row(M, (by += 26), [[0, 'Thing'], [250, 'Now', 'end'], [275, 'Planned'], [440, 'Why']], `${bold} fill="#555"`);
  for (const [a, b, c, d] of CUTS) t += row(M, (by += 22), [[0, a], [250, b, 'end'], [275, c], [440, d]]);
  const H = Math.max(by, y) + 36;
  const doc = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" font-family="Helvetica" fill="#222">${tx(M, 40, 'Downtown: loot plan, for review', 26, bold)}${tx(M, 66, 'Targets only: nothing is placed yet.', 15, 'fill="#444"')}${map(M, top, k)}${s}${t}</svg>`;
  const { chromium } = await import('playwright');
  await (await import('./heavy-slot.mjs')).heavySlot('downtown-loot-plan');
  const browser = await chromium.launch(), page = await browser.newPage({ viewport: { width: Math.ceil(W), height: Math.ceil(H) } });
  await page.setContent(`<body style="margin:0;background:#fff">${doc}</body>`);
  await page.screenshot({ path: out });
  await browser.close();
  console.log(out, '\nopen', open(), 'locked', locked(), 'by tier', [1, 2, 3].map((n) => PLACES.filter((p) => p.tier === n).reduce((a, p) => a + p.open, 0)).join(' / '));
  // what each start has open to it within a fair walk, in a straight line, and its nearest tier 1 place
  for (const [id, at] of STARTS) {
    const [x, z] = m(at), far = (p) => Math.hypot(p.at[0] - x, p.at[1] - z), big = PLACES.filter((p) => p.tier === 1).sort((a, b) => far(a) - far(b))[0];
    console.log(id, [x, z].map(Math.round).join(','), 'open value within 90 m:', PLACES.filter((p) => far(p) < 90).reduce((a, p) => a + p.open, 0), '| places', PLACES.filter((p) => far(p) < 90).length, '| nearest big', big.name, Math.round(far(big)), 'm');
  }
}
