// Draws a building's plan as its review sheet: each floor at the same true scale with its own
// outline, every way in by kind, rooms colored by whose part of the building they are (`zone`), each
// group's way drawn as a line (`flows`), and each room measured against the room rule. It prints what
// overlaps, stands in a wall or a doorway, or breaks the rule. A plan is `{ name, scale, floors:
// [{ name, foot, context, flows, doors, windows, rooms }] }` in the helpers of
// scripts/calder-office-plan.mjs; a floor that isn't a rectangle names the ground inside its `foot` that
// isn't its own (`outside`) and any of its rooms' rects as `edge`, so no wall is drawn round the foot.
// `rows` on the plan draws its floors as separate places, each from its own corner, that many meters to a row.
// scripts/downtown-bank-plan.mjs is the example to copy.
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { RULE, rooms } from '../blackwater-customs-plan.mjs';
import { pen, sight } from '../blackwater-depot-plan.mjs';
import { walls } from '../calder-office-plan.mjs';

const FILL = { room: '#e8ddc0', hall: '#f6f4ee', stairwell: '#ffffff', sealed: '#9aa0a6', hot: '#f0c48e' };
/** Whose part of the building a room is: `zone` on a space. */
const ZONE = { crew: ['#dbe6ef', 'crew'], works: ['#ece3cc', 'work in progress'], stores: ['#e3dcd6', 'materials'], open: ['#d9d9d4', 'open to the sky'], public: ['#dbe6ef', 'customers'], staff: ['#e6e2c8', 'staff'], money: ['#dcebd2', 'money'], back: ['#e3dcd6', 'back of house'], shop: ['#efdcea', 'the front shop'], key: ['#f3cf8f', 'key room'], event: ['#f2b3a0', 'event only'],
  visitors: ['#dbe6ef', 'visitors'], research: ['#e2dbef', 'research'], goods: ['#e3dcd6', 'goods'], machines: ['#d3e6e3', 'machines'], board: ['#efdcea', 'the board'],
  custody: ['#ecd9cf', 'custody'], evidence: ['#dcebd2', 'evidence'], yard: ['#d9d9d4', 'open yard'],
  guests: ['#dbe6ef', 'guests'], events: ['#efdcea', 'events'], garden: ['#d3e3c4', 'open court'] };
/** Who walks where, drawn as a line: `flows` on a floor, [who, points]. */
const FLOW = { crew: '#2f6fb0', materials: '#a0522d', customers: '#2f6fb0', furs: '#a33f8c', takings: '#3c8a34', parcels: '#d07a1f', staff: '#8a7a1e', money: '#3c8a34', diggers: '#a33f8c', visitors: '#2f6fb0', goods: '#a0522d', board: '#a33f8c', prisoners: '#b0462f', evidence: '#3c8a34', escapers: '#a33f8c', guests: '#2f6fb0', wedding: '#a33f8c', luggage: '#3c8a34', players: '#6b3fa0' };
const DOOR = { door: ['#e8842c', 'inside door'], outside: ['#c0392b', 'way in from outside'], locked: ['#8e44ad', 'locked: needs the key'], breach: ['#1f8a5b', 'broken wall'], vault: ['#d1331f', 'vault door: event only'], gate: ['#444', 'grille gate, open'], drop: ['#d63fa0', 'broken window: a way down, never up'] };

export async function sheet(plan, out) {
  mkdirSync(dirname(out), { recursive: true });
  const K = plan.scale ?? 20, M = 40;
  let head = 176, wide = 0;
  const corner = (floors) => [Math.min(...floors.flatMap((f) => [f.foot[0], ...f.context.map((c) => c[1][0])])) - 1.5, Math.min(...floors.flatMap((f) => [f.foot[1], ...f.context.map((c) => c[1][1])])) - 1.5, 0, 0];
  let s = '', ox = M, bottom = 0;
  for (const f of plan.floors) {
    const V = corner(plan.rows ? [f] : plan.floors);
    const right = Math.max(f.foot[2], ...f.context.map((c) => c[1][2])) + 1.5, low = Math.max(f.foot[3], ...f.context.map((c) => c[1][3])) + 1.5;
    if (plan.rows && ox > M && ox + (right - V[0]) * K > M + plan.rows * K) [ox, head] = [M, bottom + 64];
    const { px, py, R, Tx } = pen([V[0], V[1], right, low], K, ox, head);
    const list = rooms(f);
    const tall = [...walls(f, f.edge ?? f.foot), ...(f.outside ?? []), ...f.rooms.filter((r) => r.kind === 'sealed').map((r) => r.rect), ...f.rooms.flatMap((r) => r.things.filter((t) => t.tall).map((t) => t.rect))];
    const view = sight(f.foot, tall);
    const floor = list.filter((r) => r.kind !== 'sealed').flatMap((r) => [[r.rect, 1], ...(r.minus ?? []).map((q) => [q, -1])]).reduce((n, [[a, c, d, e], by]) => n + by * (d - a) * (e - c), 0);
    s += `<text x="${ox}" y="${head - 26}" font-size="22" font-weight="700">${f.name}</text><text x="${ox}" y="${head - 7}" font-size="13" fill="#555">${Math.round(floor)} m² of floor. Longest line ${view.long[0].toFixed(0)} m, median ${view.median.toFixed(0)} m</text>`;
    for (const [name, r] of f.context) s += R(r, `fill="${/river/i.test(name) && r[1] < 271 ? '#b9d3cb' : '#dedbd3'}" stroke="#aaa" stroke-width="1"`) + Tx((r[0] + r[2]) / 2, (r[1] + r[3]) / 2, name, 13, 'fill="#555" font-style="italic"');
    for (const r of [...list].sort((p, q) => (p.kind === 'sealed') - (q.kind === 'sealed'))) s += R(r.rect, `fill="${r.zone && !(r.kind === 'stairwell') ? ZONE[r.zone][0] : r.hot ? FILL.hot : FILL[r.kind]}"`);
    for (const r of list) for (const t of r.things) {
      s += R(t.rect, `fill="${t.tall ? '#7f858c' : '#c8ccd0'}" stroke="#555" stroke-width="1"`);
      if (!/^(up|down)/.test(t.name)) continue;
      const [a, c, d, e] = t.rect; // treads
      const long = d - a > e - c;
      for (let i = 0.4; i < (long ? d - a : e - c); i += 0.4) s += long ? R([a + i, c, a + i + 0.04, e], 'fill="#777"') : R([a, c + i, d, c + i + 0.04], 'fill="#777"');
    }
    for (const r of walls(f, f.edge ?? f.foot)) s += R(r, 'fill="#2b2d31"');
    const bar = (d, t) => (d.axis === 'x' ? [d.x - d.w / 2, d.z - t, d.x + d.w / 2, d.z + t] : [d.x - t, d.z - d.w / 2, d.x + t, d.z + d.w / 2]);
    for (const w of f.windows) s += R(bar(w, w.proof ? 0.2 : 0.12), `fill="${w.proof ? '#0d3f8a' : '#3d8fd1'}"`);
    for (const d of f.doors) if (DOOR[d.style]) s += R(bar(d, d.style === 'door' ? 0.16 : 0.24), `fill="${DOOR[d.style][0]}"`);
    for (const [who, pts] of f.flows ?? []) s += `<polyline points="${pts.map(([x, z]) => `${px(x)},${py(z)}`).join(' ')}" fill="none" stroke="${FLOW[who]}" stroke-width="3" stroke-dasharray="9 6" stroke-linejoin="round" opacity="0.75"/><circle cx="${px(pts.at(-1)[0])}" cy="${py(pts.at(-1)[1])}" r="5" fill="${FLOW[who]}"/>`;
    const text = (x, z, dy, t, size, extra) => `<text x="${px(x)}" y="${py(z) + dy}" font-size="${size}" text-anchor="middle" stroke="#fff" stroke-width="3" stroke-opacity="0.75" paint-order="stroke" ${extra}>${t}</text>`;
    for (const r of list) for (const t of r.things) {
      const [a, c, d, e] = t.rect;
      const turned = e - c > d - a;
      if (t.name && Math.max(d - a, e - c) >= 0.9) s += Tx((a + d) / 2, (c + e) / 2 + (turned ? 0 : 0.14), t.name, 10, `fill="${t.tall && !/^(up|down)/.test(t.name) ? '#fff' : '#222'}" ${/^(up|down)/.test(t.name) ? 'font-weight="700" stroke="#fff" stroke-width="3" paint-order="stroke"' : ''}`, turned);
    }
    for (const r of list) {
      if (!r.name) continue;
      const [x, z] = r.label ?? [(r.rect[0] + r.rect[2]) / 2, (r.rect[1] + r.rect[3]) / 2];
      s += text(x, z, 0, r.name, 15, `font-weight="700"`);
      if (r.m && r.kind === 'room') s += text(x, z, 14, `${Math.round(r.m.area)} m²`, 11, r.breaks.length ? 'fill="#c0392b" font-weight="700"' : 'fill="#444"');
      if (r.loot) s += text(x, z, 27, r.loot, 10.5, `fill="#8a4b12" ${r.hot ? 'font-weight="700"' : ''}`);
    }
    // what the drawing itself gets wrong
    const hit = (p, q) => p[0] < q[2] - 0.01 && q[0] < p[2] - 0.01 && p[1] < q[3] - 0.01 && q[1] < p[3] - 0.01;
    f.rooms.forEach((r, i) => f.rooms.slice(i + 1).forEach((q) => hit(r.rect, q.rect) && ![...(r.minus ?? []), ...(q.minus ?? [])].some((m) => m === q.rect || m === r.rect) && console.log(`rooms overlap: ${r.name || r.kind} / ${q.name || q.kind}`)));
    for (const r of f.rooms) {
      r.things.forEach((p, i) => r.things.slice(i + 1).forEach((q) => hit(p.rect, q.rect) && console.log(`overlap (${r.name}): ${p.prefab ?? p.name} / ${q.prefab ?? q.name} at ${q.rect}`)));
      for (const t of r.things) {
        if (/^(up|down|lift)/.test(t.name) || r.kind === 'stairwell') continue; // a stair starts at its own opening
        if (t.rect[0] < r.rect[0] + 0.1 || t.rect[1] < r.rect[1] + 0.1 || t.rect[2] > r.rect[2] - 0.1 || t.rect[3] > r.rect[3] - 0.1) console.log(`in a wall (${r.name}): ${t.prefab ?? t.name} ${t.rect}`);
        for (const d of f.doors) if (d.style !== 'counter' && hit(t.rect, d.axis === 'x' ? [d.x - d.w / 2, d.z - 1, d.x + d.w / 2, d.z + 1] : [d.x - 1, d.z - d.w / 2, d.x + 1, d.z + d.w / 2])) console.log(`in a doorway (${r.name}): ${t.prefab ?? t.name} ${t.rect}`);
      }
    }
    console.log(`${f.name}: ${Math.round(floor)} m², longest line ${view.long[0].toFixed(0)} m`, view.long.slice(1).flat());
    for (const r of list) if (r.m && r.kind === 'room') console.log(`  ${r.name}: ${Math.round(r.m.area)} m², walk ${r.m.walkable}%, ${r.doors.length} ways in${r.breaks.length ? `  BREAKS ${r.breaks.join(', ')}` : ''}`);
    ox += (right - V[0]) * K + 30;
    wide = Math.max(wide, ox);
    bottom = Math.max(bottom, head + (low - V[1]) * K);
  }
  let lx = M, ly = 50;
  const key = Object.values(DOOR).filter(([c]) => s.includes(c)).concat([['#3d8fd1', 'window'], ...(s.includes('#0d3f8a') ? [['#0d3f8a', 'bulletproof glass, wire grid']] : []), ['#7f858c', 'blocks a standing eye'], ['#c8ccd0', 'waist high'], [FILL.sealed, 'earth or concrete'], ...Object.entries(ZONE).filter(([z]) => plan.floors.some((f) => f.rooms.some((q) => q.zone === z))).map(([, v]) => v), ...Object.entries(FLOW).filter(([k]) => plan.floors.some((f) => (f.flows ?? []).some(([who]) => who === k))).map(([k, c]) => [c, `way in: ${k}`])]).map(([c, t]) => { if (lx > 1750) { lx = M; ly += 22; } const g = `<rect x="${lx}" y="${ly}" width="14" height="14" fill="${c}"/><text x="${lx + 19}" y="${ly + 12}" font-size="13" fill="#333">${t}</text>`; lx += 40 + t.length * 6.7; return g; }).join('');
  const width = Math.max(wide, 1950) + 10, height = bottom + 20;
  const doc = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" font-family="Helvetica" fill="#222"><rect width="100%" height="100%" fill="#fff"/><text x="${M}" y="34" font-size="24" font-weight="700">${plan.name}: plan for review</text>${key}<text x="${M}" y="112" font-size="13" fill="#555">North up, true to scale. A red area breaks the room rule (${RULE.narrowest} m wide, ${RULE.area} m², ${RULE.walkable}% walkable).</text>${s}</svg>`;
  const { chromium } = await import('playwright');
  await (await import('../heavy-slot.mjs')).heavySlot('plan-sheet');
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: Math.ceil(width), height: Math.ceil(height) } });
  await page.setContent(`<body style="margin:0">${doc}</body>`);
  await page.screenshot({ path: out });
  await browser.close();
  console.log(out);
}
