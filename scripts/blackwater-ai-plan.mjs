// Blackwater's scavs and PMC stops (scripts/blackwater-ai.mjs) measured on the map and drawn as one sheet
// for the user's review. Blackwater is far more open than Calder, so each scav's stop and walk is held
// to a limit on how open it is, and each PMC squad's walk is measured by its longest open stretch.
//
//   node scripts/blackwater-ai-plan.mjs [out.png] [--no-sheet]   (default node_modules/.cache/blackwater-ai-plan.png)
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { CHOKES, BLACKWATER_PMCS, PMC_PLACES, ROAMS, SECTORS } from './blackwater-ai.mjs';
import PLAN from './blackwater-plans/c.mjs';
import { loadLoot } from './mapkit/loot-math.mjs';

/** Open: this many of 24 directions clear past FAR meters. The AI sees 70 m. */
const FAR = 60, OPEN = 6;
const EYE = 1.6;
/** ROUTES.bossClear in sim/routes.ts, which isn't exported. */
const BOSS_CLEAR = 25;
/** No scav stop in view of a spawn within this, from it or a few steps round it (the first bot raids: a roamer at 70 m opened every raid). */
const SPAWN_VIEW = 120;
const ROUND = [[0, 0], [4, 0], [-4, 0], [0, 4], [0, -4]];

const { lib, compile } = await loadLoot();
const map = compile('blackwater'), world = new lib.CollisionWorld(map.world), nav = new lib.NavGrid(world);
const main = nav.componentSizes.indexOf(Math.max(...nav.componentSizes));
const open = new Map();
/** How open a nav node is: directions clear past FAR, and the mean clear line. */
function openness(n) {
  let v = open.get(n);
  if (!v) {
    let far = 0, sum = 0;
    for (let q = 0; q < 24; q++) {
      const a = (q * Math.PI) / 12, h = Math.min(120, world.raycast(nav.nodeX(n), nav.nodeY(n) + EYE, nav.nodeZ(n), Math.sin(a), 0, Math.cos(a), 120));
      sum += h; if (h >= FAR) far++;
    }
    open.set(n, (v = { far, mean: sum / 24 }));
  }
  return v;
}
const nodeAt = (p) => nav.nearest(...p);
const reached = (p) => { const n = nodeAt(p); return n >= 0 && nav.component[n] === main && Math.hypot(nav.nodeX(n) - p[0], nav.nodeZ(n) - p[2]) <= 1 && Math.abs(nav.nodeY(n) - p[1]) <= 0.5; };
/** The walk from a to b as points a meter apart, each with its openness. */
function walk(a, b) {
  const path = []; // flat x, y, z waypoints
  if (lib.findPath(nav, nodeAt(a), nodeAt(b), path) !== 'found') return null;
  const pts = [];
  for (let i = 3; i < path.length; i += 3) {
    const p = path.slice(i - 3, i), q = path.slice(i, i + 3);
    const d = Math.hypot(q[0] - p[0], q[2] - p[2]), steps = Math.max(1, Math.round(d));
    for (let k = 0; k < steps; k++) { const t = k / steps, at = p.map((v, j) => v + (q[j] - v) * t), n = nodeAt(at); pts.push({ at, len: d / steps, open: n >= 0 && openness(n).far >= OPEN }); }
  }
  let run = 0, worst = 0, total = 0, bare = 0;
  for (const p of pts) { total += p.len; if (p.open) { run += p.len; bare += p.len; worst = Math.max(worst, run); } else run = 0; }
  return { pts, total, bare, worst };
}
const spawns = map.markers.filter((m) => m.type === 'playerSpawn').map((m) => ({ id: m.id, p: [m.x, m.y, m.z] }));
const seen = (a, b) => { const A = [a[0], a[1] + EYE, a[2]], d = [0, 1, 2].map((i) => b[i] + (i === 1 ? EYE : 0) - A[i]), l = Math.hypot(...d); return l <= SPAWN_VIEW && world.raycast(...A, d[0] / l, d[1] / l, d[2] / l, l) >= l - 0.05; };
const fromSpawns = (p) => spawns.map((s) => ({ id: s.id, d: Math.hypot(s.p[0] - p[0], s.p[2] - p[2]), seen: ROUND.some(([x, z]) => seen([s.p[0] + x, s.p[1], s.p[2] + z], p)) })).sort((a, b) => a.d - b.d);

const problems = [];
const scavRows = [...SECTORS.map((s) => ({ id: s.id, spawns: s.spawns, stops: s.stops, loop: true })), ...ROAMS.map((r) => ({ id: `roamer ${r.id}`, spawns: [r.line[0]], stops: r.line }))].map((s) => {
  for (const p of [...s.spawns, ...s.stops]) if (!reached(p)) problems.push(`${s.id}: ${p} isn't on ground the AI can walk to`);
  const far = Math.max(...s.stops.map((p) => openness(nodeAt(p)).far)), mean = Math.max(...s.stops.map((p) => openness(nodeAt(p)).mean));
  const legs = s.stops.slice(0, s.loop ? undefined : -1).map((p, k) => walk(p, s.stops[(k + 1) % s.stops.length]));
  if (legs.some((l) => !l)) problems.push(`${s.id}: no way between two of its stops`);
  const near = fromSpawns(s.spawns[0])[0], sees = s.stops.flatMap((p) => fromSpawns(p).filter((q) => q.seen).map((q) => q.id));
  for (const p of s.stops) { const o = openness(nodeAt(p)).far; if (o >= OPEN) problems.push(`${s.id}: ${p} stands in the open (${o} of 24 directions past ${FAR} m)`); }
  if (sees.length) problems.push(`${s.id}: in view of ${[...new Set(sees)].join(', ')}`);
  return { id: s.id, far, mean, legs: legs.filter(Boolean), worst: Math.max(...legs.map((l) => l?.worst ?? 0)), near, sees: [...new Set(sees)] };
});
console.log('scavs                 most open stop   longest open walk   nearest spawn          seen from');
for (const r of scavRows) console.log(r.id.padEnd(22), `${r.far}/24, ${r.mean.toFixed(0)} m`.padEnd(16), `${r.worst.toFixed(0)} m`.padEnd(19), `${r.near.id} ${r.near.d.toFixed(0)} m`.padEnd(22), r.sees.join(' '));

const stops = PMC_PLACES.flatMap((s) => s.spawns.map((p, k) => ({ id: `${s.id}${s.spawns.length > 1 ? `-${k + 1}` : ''}`, place: s.id, area: s.area, major: s.major, p }))).concat(CHOKES.map((c) => ({ id: c.id, place: c.id, area: c.area, p: c.at, choke: true })));
for (const s of stops) if (!reached(s.p)) problems.push(`${s.id}: ${s.p} isn't on ground the AI can walk to`);
for (const c of stops.filter((s) => s.choke)) { const o = openness(nodeAt(c.p)); if (o.far >= OPEN) problems.push(`${c.id}: a covered point stands in the open (${o.far} of 24)`); }
/** Each stop's walks to the nearest two other places in its area, once each. */
const links = [];
for (const a of stops) {
  const near = stops.filter((b) => b.area === a.area && b.place !== a.place).sort((x, y) => Math.hypot(x.p[0] - a.p[0], x.p[2] - a.p[2]) - Math.hypot(y.p[0] - a.p[0], y.p[2] - a.p[2])).slice(0, 2);
  for (const b of near) if (!links.some((l) => (l.a === b && l.b === a) || (l.a.place === b.place && l.b.place === a.place) || (l.a.place === a.place && l.b.place === b.place))) { const w = walk(a.p, b.p); if (w) links.push({ a, b, ...w }); else problems.push(`${a.id} to ${b.id}: no way`); }
}
console.log('\nPMC walks, longest open stretch first');
for (const l of [...links].sort((x, y) => y.worst - x.worst)) console.log(`${l.a.area}: ${l.a.id} to ${l.b.id}`.padEnd(48), `${l.total.toFixed(0)} m, longest open ${l.worst.toFixed(0)} m`);
// late in the raid the squads push between the big places: each one's walks to its nearest two
const majors = stops.filter((s) => s.major && s.id.replace(/-1$/, '') === s.place), pushes = [];
for (const a of majors) for (const b of majors.filter((q) => q.area !== a.area).sort((x, y) => Math.hypot(x.p[0] - a.p[0], x.p[2] - a.p[2]) - Math.hypot(y.p[0] - a.p[0], y.p[2] - a.p[2])).slice(0, 2)) if (!pushes.some((l) => l.a === b && l.b === a)) { const w = walk(a.p, b.p); if (w) pushes.push({ a, b, ...w }); }
console.log('\nbetween big places, late');
for (const l of pushes.sort((x, y) => y.worst - x.worst)) console.log(`${l.a.id} to ${l.b.id}`.padEnd(48), `${l.total.toFixed(0)} m, ${l.bare.toFixed(0)} m open, longest ${l.worst.toFixed(0)} m`);
const slots = [...SECTORS.map((s) => ({ n: s.group ? 2 : 1, chance: s.chance })), ...ROAMS.map((r) => ({ n: 1, chance: r.chance }))];
console.log(`\n${slots.length} scav slots, ${slots.reduce((a, s) => a + s.n * s.chance, 0).toFixed(1)} scavs a raid if each slot fills once`);
// how the sim gives a squad its area (pickArea in sim/squads.ts): by each area's middle, the ones on the Captain's ground left out
const boss = map.markers.filter((m) => m.type === 'enemySpawn' && m.enemy === 'captain').flatMap((m) => [[m.x, m.y, m.z], ...(map.patrols.find((p) => p.id === m.patrol)?.points.map((p) => p.pos ?? [p.x, p.y, p.z]) ?? [])]);
const areas = [...new Set(stops.map((s) => s.area))].map((id) => { const q = stops.filter((s) => s.area === id); return { id, at: [0, 1, 2].map((i) => q.reduce((a, s) => a + s.p[i], 0) / q.length), boss: q.some((s) => boss.some((b) => Math.hypot(b[0] - s.p[0], b[2] - s.p[2]) <= BOSS_CLEAR)) }; });
console.log('\nleft to the boss early:', areas.filter((a) => a.boss).map((a) => a.id).join(', ') || 'none', '\nspawns: the chance of each area, with none taken, and how near its walks there come to another spawn');
for (const s of spawns) {
  const rows = areas.filter((a) => !a.boss).map((a) => ({ a, d: Math.hypot(a.at[0] - s.p[0], a.at[2] - s.p[2]) + Math.abs(a.at[1] - s.p[1]) * lib.PMC_SQUADS.areaFloor }));
  const near = Math.min(...rows.map((r) => r.d)), w = rows.map((r) => Math.exp(-(r.d - near) / lib.PMC_SQUADS.areaSpread)), sum = w.reduce((a, b) => a + b, 0);
  console.log(s.id.padEnd(18), rows.map((r, i) => ({ ...r, p: w[i] / sum })).filter((r) => r.p >= 0.03).sort((a, b) => b.p - a.p).map((r) => {
    const first = stops.filter((q) => q.area === r.a.id).sort((x, y) => Math.hypot(x.p[0] - s.p[0], x.p[2] - s.p[2]) - Math.hypot(y.p[0] - s.p[0], y.p[2] - s.p[2]))[0], pts = walk(s.p, first.p)?.pts ?? [];
    const pass = spawns.filter((q) => q !== s).map((q) => ({ id: q.id, d: Math.min(...pts.map((p) => Math.hypot(p.at[0] - q.p[0], p.at[2] - q.p[2]))) })).sort((x, y) => x.d - y.d)[0];
    return `${r.a.id} ${(100 * r.p).toFixed(0)}%${pass.d < 70 ? ` (passes ${pass.id} at ${pass.d.toFixed(0)} m)` : ''}`;
  }).join(', '));
}
console.log(`\n${problems.length} problems`); for (const p of problems) console.log(' -', p);

if (!process.argv.includes('--no-sheet')) {
  const out = resolve(process.argv.slice(2).find((a) => !a.startsWith('--')) ?? 'node_modules/.cache/blackwater-ai-plan.png');
  mkdirSync(dirname(out), { recursive: true });
  const M = 36, k = 2.5, top = 96, X = (x) => M + x * k, Z = (z) => top + z * k;
  const COLOR = { coastguard: '#1f77b4', depot: '#8c564b', southwest: '#2ca02c', customs: '#9467bd', north: '#e08a00', rail: '#17869a', southeast: '#d1478f', ship: '#555' };
  const NAME = { coastguard: 'Coast guard and west wood', depot: 'Depot', southwest: 'Dorms', customs: 'Customs and the row', north: 'Substation, rail end', rail: 'Rail depot, tunnel', southeast: 'Transit shed, trailers', ship: 'Ship: the Captain\'s, left alone early' };
  const esc = (t) => String(t).replaceAll('&', '&amp;').replaceAll('<', '&lt;');
  const tx = (x, y, t, size = 14, extra = '') => `<text x="${x}" y="${y}" font-size="${size}" ${extra}>${esc(t)}</text>`;
  let s = '';
  // the ground, tinted by how open it is: pale where covered, red where a quarter of the view runs past FAR
  const cell = new Map();
  for (let i = 0; i < nav.nodeCount; i++) if (nav.component[i] === main) { const key = `${Math.floor(nav.nodeX(i) / 5)},${Math.floor(nav.nodeZ(i) / 5)}`; if (!cell.has(key)) cell.set(key, i); }
  for (let x = 0; x < 600; x += 5) for (let z = 0; z < 470; z += 5) {
    const n = cell.get(`${x / 5},${z / 5}`), far = n === undefined ? -1 : openness(n).far;
    const c = far < 0 ? (PLAN.heightAt(x + 2.5, z + 2.5) < 0 ? '#a9c1cf' : '#d6d6d0') : far < OPEN ? '#e6eedd' : far < 12 ? '#f3dccb' : '#ecbfae';
    s += `<rect x="${X(x)}" y="${Z(z)}" width="${5 * k + 0.4}" height="${5 * k + 0.4}" fill="${c}"/>`;
  }
  const line = (pts, w, c, extra = '') => `<polyline points="${pts.map(([x, z]) => `${X(x)},${Z(z)}`).join(' ')}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linejoin="round" ${extra}/>`;
  for (const q of PLAN.sites) { const [a, b, c, d] = q.rect; s += `<rect x="${X(a)}" y="${Z(b)}" width="${(c - a) * k}" height="${(d - b) * k}" fill="none" stroke="#77776e" stroke-dasharray="5 4"/>`; }
  for (const l of links) s += line(l.pts.map((p) => [p.at[0], p.at[2]]), 2.5, COLOR[l.a.area], 'stroke-dasharray="7 5" opacity="0.8"');
  for (const r of scavRows) for (const l of r.legs) s += line(l.pts.map((p) => [p.at[0], p.at[2]]), r.id.startsWith('roamer') ? 4 : 2, '#222', 'opacity="0.75"');
  for (const q of stops) s += q.choke ? `<rect x="${X(q.p[0]) - 7}" y="${Z(q.p[2]) - 7}" width="14" height="14" fill="#fff" stroke="${COLOR[q.area]}" stroke-width="4"/>` : `<circle cx="${X(q.p[0])}" cy="${Z(q.p[2])}" r="${q.major ? 9 : 6.5}" fill="${COLOR[q.area]}" stroke="#fff" stroke-width="2"/>`;
  for (const q of SECTORS) { const p = q.spawns[0]; s += tx(X(p[0]) + 11, Z(p[2]) - 9, `${q.group ? '2 scavs' : '1 scav'}${q.chance < 1 ? `, ${q.chance * 100}%` : ''}`, 13, 'font-weight="700" stroke="#fff" stroke-width="4" paint-order="stroke"'); }
  for (const r of ROAMS) s += tx(X(r.line.at(-1)[0]) + 8, Z(r.line.at(-1)[2]) - 10, `roamer, ${r.chance * 100}%`, 13, 'font-weight="700" stroke="#fff" stroke-width="4" paint-order="stroke"');
  for (const q of PLAN.spawns) s += `<path d="M${X(q.x)},${Z(q.z) - 11} l10,18 h-20 z" fill="#111" stroke="#fff" stroke-width="2"/>`;
  let y = top + 470 * k + 34;
  const key = Object.keys(NAME).map((a, i) => `<circle cx="${M + 8 + (i % 4) * 300}" cy="${y - 5 + Math.floor(i / 4) * 24}" r="7" fill="${COLOR[a]}"/>${tx(M + 22 + (i % 4) * 300, y + Math.floor(i / 4) * 24, NAME[a], 14)}`).join('');
  y += 56;
  const notes = [`Colors: the seven areas AI PMC squads spread over (${BLACKWATER_PMCS.count.join(' to ')} PMCs in up to ${BLACKWATER_PMCS.squads} squads). Large circle: a big place, pushed to late. Small circle: a small stop. White square: a covered point to stop and watch from.`,
    'Black lines: scav patrols, thick for roamers. Dashed: PMC walks between near stops. Black triangles: the seven spawns.',
    `Ground: green is covered; pink and red are open (a quarter, then half, of all directions clear past ${FAR} m). The Captain and his crew hold the ship.`];
  const W = M * 2 + 600 * k, H = y + notes.length * 22 + 10;
  const doc = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" font-family="Helvetica" fill="#222">${tx(M, 38, 'Blackwater: scavs and AI PMC stops', 24, 'font-weight="700"')}${tx(M, 64, 'As scripts/blackwater-ai.mjs has them. North is up.', 15, 'fill="#444"')}${s}${key}${notes.map((t, i) => tx(M, y + i * 22, t, 14)).join('')}</svg>`;
  const { chromium } = await import('playwright');
  await (await import('./heavy-slot.mjs')).heavySlot('blackwater-ai-plan');
  const browser = await chromium.launch(), page = await browser.newPage({ viewport: { width: Math.ceil(W), height: Math.ceil(H) } });
  await page.setContent(`<body style="margin:0;background:#fff">${doc}</body>`);
  await page.screenshot({ path: out });
  await browser.close();
  console.log(out);
}
