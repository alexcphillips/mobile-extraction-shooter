// The Dorms' floorplans (scripts/port-dorms-layout.mjs), drawn as sheets and checked.
//
//   node scripts/port-dorms-plan.mjs [outDir]   (default node_modules/.cache/port-dorms-plan)
//
// One PNG a block. The north and south blocks are drawn north up, in meters from the block's
// middle (the south block is turned 180° on the map, so its block frame is this one negated).
// The west block keeps its layout (port-barracks.mjs): only its upstairs doors get numbers.
// It checks the plan as it draws: rooms tile the floor, links share a wall, every room is
// reached, a key room has one way in, corridors stay short, corridor doors don't face.
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium } from 'playwright';
import { plans, shared, TYPES } from './port-barracks.mjs';
import { BLOCKS, checkFurniture, WEST_NUMBERS } from './port-dorms-layout.mjs';

const X = 29.475;
const Z = 7.875;

// ------------------------------------------------------------------ checks

const width = (t) => TYPES[t].w;
const WALKED = new Set(['door', 'gap', 'arch', 'well', 'breach', 'big', 'key']);

function check(id, fl) {
  const bad = [];
  const say = (s) => bad.push(`${id} ${fl.name}: ${s}`);
  const R = Object.entries(fl.rooms);
  const area = R.reduce((s, [, r]) => s + (r[2] - r[0]) * (r[3] - r[1]), 0);
  if (Math.abs(area - 4 * X * Z) > 0.1)
    say(`rooms cover ${area.toFixed(1)} m² of ${(4 * X * Z).toFixed(1)}`);
  R.forEach(([a, p], i) =>
    R.slice(i + 1).forEach(([b, q]) => {
      if (
        Math.min(p[2], q[2]) - Math.max(p[0], q[0]) > 1e-6 &&
        Math.min(p[3], q[3]) - Math.max(p[1], q[1]) > 1e-6
      )
        say(`${a} and ${b} overlap`);
    }),
  );
  const joins = {};
  const onWall = [];
  for (const [a, b, t, at] of fl.links) {
    const s = fl.rooms[a] && fl.rooms[b] && shared(fl.rooms[a], fl.rooms[b]);
    if (!s) {
      say(`${a}–${b} share no wall`);
      continue;
    }
    const h = width(t) / 2;
    if (at - h < s.a + 0.1 || at + h > s.b - 0.1)
      say(`${a}–${b} ${t} at ${at} off its wall ${s.a}..${s.b}`);
    onWall.push({ ...s, at, t, rooms: [a, b] });
    if (WALKED.has(t)) {
      (joins[a] ??= []).push(b);
      (joins[b] ??= []).push(a);
    }
  }
  // every room reached on foot
  const seen = new Set([R[0][0]]);
  for (const k of seen) for (const j of joins[k] ?? []) seen.add(j);
  for (const [k] of R) if (!seen.has(k)) say(`${k} is cut off`);
  // a locked flat has one way in: only the key door leaves the key rooms
  for (const [a, b, t] of fl.links) {
    const n = [a, b].filter((k) => fl.rooms[k]?.[4] === 'key').length;
    if (n === 1 && t !== 'key') say(`${a}–${b} is a second way into a key room`);
  }
  for (const [k, r] of R) {
    if (r[4] !== 'corr') continue;
    const long = Math.max(r[2] - r[0], r[3] - r[1]);
    if (long > 17) say(`corridor ${k} is ${long.toFixed(1)} m`);
    const doors = onWall.filter((o) => o.rooms.includes(k) && ['door', 'key'].includes(o.t));
    doors.forEach((p, i) =>
      doors.slice(i + 1).forEach((q) => {
        if (p.axis === q.axis && p.c !== q.c && Math.abs(p.at - q.at) < 1.6)
          say(`${k}: doors face at ${p.at} and ${q.at}`);
      }),
    );
  }
  // nothing opens in front of a furniture pile
  for (const [x, z] of fl.blocks ?? [])
    for (const o of onWall)
      if (o.axis === 'x' && Math.abs(o.c - z) < 1.5 && Math.abs(o.at - x) < 0.85 + width(o.t) / 2)
        say(`pile at ${x} blocks ${o.rooms.join('–')}`);
  // no opening into a stair's walls
  for (const [x0, z0, x1, z1] of fl.stairs)
    for (const o of onWall) {
      const h = width(o.t) / 2;
      const b =
        o.axis === 'x'
          ? [o.at - h, o.c - 0.5, o.at + h, o.c + 0.5]
          : [o.c - 0.5, o.at - h, o.c + 0.5, o.at + h];
      if (!['arch', 'well'].includes(o.t) && b[0] < x1 && b[2] > x0 && b[1] < z1 && b[3] > z0)
        say(`${o.rooms.join('–')} opens at a stair`);
    }
  return bad;
}

// ------------------------------------------------------------------ drawing

const S = 30;
const M = 60;
const FILL = {
  room: '#ead9b5', key: '#e3a79a', corr: '#f6f4ee', hall: '#d7e3ea', common: '#cfddb9',
  wet: '#b7d6dc', store: '#cfc9bf', wreck: '#d3bfa6', kept: '#e9e7e1',
}; // prettier-ignore
const LINK = {
  door: '#e07b1f',
  key: '#c0261c',
  gap: '#e07b1f',
  arch: '#e07b1f',
  well: '#fff',
  breach: '#8a4fbf',
  big: '#8a4fbf',
  port: '#1f9a55',
  hatch: '#1f9a55',
  odoor: '#111',
  doorway: '#111',
};

function drawFloor(fl, oy, hx, hz) {
  const px = (x) => M + (x + hx) * S;
  const pz = (z) => oy + (z + hz) * S;
  const rect = ([a, b, c, d], a2) =>
    `<rect x="${px(a)}" y="${pz(b)}" width="${(c - a) * S}" height="${(d - b) * S}" ${a2}/>`;
  const text = (x, y, s, size, a = '') =>
    `<text x="${x}" y="${y}" font-size="${size}" text-anchor="middle" ${a}>${s}</text>`;
  let s = `<text x="${M}" y="${oy - 34}" font-size="26" font-weight="700">${fl.name}</text>`;
  for (const r of Object.values(fl.rooms))
    s += rect(r, `fill="${FILL[r[4]]}" stroke="#2b2d31" stroke-width="5"`);
  if (fl.collapse)
    s += rect(
      fl.collapse,
      'fill="#a98a66" stroke="#5d4630" stroke-width="3" stroke-dasharray="8 5"',
    );
  for (const [x0, z0, x1, z1, side] of fl.stairs) {
    s += rect([x0, z0, x1, z1], 'fill="#fff" stroke="#3572b0" stroke-width="4"');
    const along = side === 'e' || side === 'w';
    for (let q = 0.5; q < (along ? x1 - x0 : z1 - z0) - 0.1; q += 0.5)
      s += rect(
        along ? [x0 + q, z0, x0 + q + 0.06, z1] : [x0, z0 + q, x1, z0 + q + 0.06],
        'fill="#3572b0"',
      );
    // the open front
    const f = {
      e: [x1 - 0.1, z0 + 0.2, x1 + 0.1, z1 - 0.2],
      w: [x0 - 0.1, z0 + 0.2, x0 + 0.1, z1 - 0.2],
      s: [x0 + 0.2, z1 - 0.1, x1 - 0.2, z1 + 0.1],
      n: [x0 + 0.2, z0 - 0.1, x1 - 0.2, z0 + 0.1],
    }[side];
    s += rect(f, 'fill="#fff"');
  }
  const opening = (axis, c, at, t) => {
    const h = width(t) / 2;
    const d = 0.16;
    return rect(
      axis === 'x' ? [at - h, c - d, at + h, c + d] : [c - d, at - h, c + d, at + h],
      `fill="${LINK[t]}"`,
    );
  };
  for (const [a, b, t, at] of fl.links) {
    const w = shared(fl.rooms[a], fl.rooms[b]);
    if (w) s += opening(w.axis, w.c, at, t);
  }
  for (const [k, side, at, t, tag] of fl.out) {
    const [x0, z0, x1, z1] = fl.rooms[k];
    const [axis, c] = { n: ['x', z0], s: ['x', z1], w: ['z', x0], e: ['z', x1] }[side];
    s += opening(axis, c, at, t);
    const out = { n: [0, -9], s: [0, 22], w: [-28, 4], e: [28, 4] }[side];
    const word = tag ?? 'way in';
    const [tx, ty] = axis === 'x' ? [px(at), pz(c)] : [px(c), pz(at)];
    s += text(tx + out[0], ty + out[1], word, 13, 'font-weight="700"');
  }
  for (const [x, z] of fl.blocks ?? []) {
    s += rect([x - 0.75, z - 1, x + 0.75, z + 1], 'fill="#6b4a2f"');
    s += text(px(x), pz(z) + 4, 'PILE', 12, 'fill="#fff" font-weight="700"');
  }
  for (const [x0, z0, x1, z1, kind, name, note] of Object.values(fl.rooms)) {
    if (!name) continue;
    // keep words off the stairs standing in the room
    let [a, b, c, d] = [x0, z0, x1, z1];
    for (const q of fl.stairs)
      if (q[0] >= a - 0.1 && q[2] <= c + 0.1 && q[1] >= b - 0.1 && q[3] <= d + 0.1) {
        if (q[1] - b > d - q[3]) d = q[1];
        else b = q[3];
      }
    const w = (c - a) * S - 16;
    const words = (str, size) => {
      const lines = [];
      for (const word of str.split(' ')) {
        const l = lines.at(-1);
        if (l && (l.length + word.length + 1) * size * 0.54 < w)
          lines[lines.length - 1] = `${l} ${word}`;
        else lines.push(word);
      }
      return lines;
    };
    const big = words(name, 17);
    const small = note ? words(note, 13) : [];
    let y = pz((b + d) / 2) - (big.length * 20 + small.length * 16) / 2 + 15;
    const cx = px((a + c) / 2);
    const halo = `paint-order="stroke" stroke="${FILL[kind]}" stroke-width="4"`;
    for (const l of big) {
      s += text(cx, y, l, 17, `font-weight="700" ${halo}`);
      y += 20;
    }
    for (const l of small) {
      s += text(cx, y - 1, l, 13, `fill="#444" ${halo}`);
      y += 16;
    }
  }
  return s;
}

function sheet(b, hx, hz) {
  const W = 2 * M + 2 * hx * S;
  const FH = 2 * hz * S + 100;
  const H = 150 + b.floors.length * FH;
  const key = [
    ['door', LINK.door],
    ['locked', LINK.key],
    ['knocked through', LINK.breach],
    ['vault only (AI can not)', LINK.port],
    ['outside', '#111'],
    ['stair', '#3572b0'],
    ['collapse you climb', '#a98a66'],
    ['PILE: corridor blocked', '#6b4a2f'],
  ];
  let kx = M;
  const legend = key
    .map(([t, c]) => {
      const r = `<rect x="${kx}" y="76" width="18" height="14" fill="${c}"/><text x="${kx + 24}" y="89" font-size="16">${t}</text>`;
      kx += 52 + t.length * 8.6;
      return r;
    })
    .join('');
  return {
    W,
    H,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" font-family="Helvetica" fill="#222"><rect width="100%" height="100%" fill="#fff"/><text x="${M}" y="36" font-size="28" font-weight="700">${b.title}</text><text x="${M}" y="62" font-size="17">${b.sub}</text>${legend}${b.floors.map((f, k) => drawFloor(f, 165 + k * FH, hx, hz)).join('')}</svg>`,
  };
}

/** The west block from port-barracks.mjs, its upstairs doors numbered. */
function west() {
  const [hx, hz] = [30.825, 8.775];
  const kinds = { corridor: 'corr', stairs: 'hall', bath: 'wet', entry: 'hall', lobby: 'hall' };
  const p = plans(hx, hz).bw;
  const floors = p.floors.map((f, k) => ({
    name: k ? 'Upper floor (doors numbered)' : 'Ground floor (kept)',
    rooms: Object.fromEntries(
      Object.entries(f.rooms).map(([id, r]) => {
        const num = k ? WEST_NUMBERS[id] : null;
        return [
          id,
          [
            ...r.slice(0, 4),
            num ? 'room' : (kinds[r[4]] ?? 'kept'),
            num ?? (r[4] === 'corridor' ? '' : r[4][0].toUpperCase() + r[4].slice(1)),
            num ? r[4] : '',
          ],
        ];
      }),
    ),
    stairs: [
      [-30.72, -8.67, -26.5, -5.62, 'e'],
      [9.68, 5.62, 13.9, 8.67, 'w'],
    ],
    collapse: k ? [-20, -6.5, -15.5, -4.1] : [-20, -6.5, -14, -4.1],
    out: k ? [['lobby', 's', 16.29, 'arch', 'bridge']] : f.out,
    links: f.links,
  }));
  return {
    b: {
      title: 'Block 1 (west): the mess hall and lounge, kept',
      sub: 'North is to the RIGHT here; the courtyard is at the bottom.',
      floors,
    },
    hx,
    hz,
  };
}

if (import.meta.filename === process.argv[1]) {
  const bad = Object.entries(BLOCKS).flatMap(([id, b]) =>
    b.floors.flatMap((f, k) => [...check(id, f), ...checkFurniture(id, k, TYPES, shared)]),
  );
  for (const b of bad) console.log('!', b);
  const dir = resolve(process.argv[2] ?? 'node_modules/.cache/port-dorms-plan');
  mkdirSync(dir, { recursive: true });
  await (await import("./heavy-slot.mjs")).heavySlot("port-dorms-plan");
  const browser = await chromium.launch();
  const w = west();
  for (const [name, b, hx, hz] of [
    ['block-2-north', BLOCKS.bn, X, Z],
    ['block-3-south', BLOCKS.bs, X, Z],
    ['block-1-west', w.b, w.hx, w.hz],
  ]) {
    const { W, H, svg } = sheet(b, hx, hz);
    const page = await browser.newPage({ viewport: { width: Math.ceil(W), height: Math.ceil(H) } });
    await page.setContent(`<body style="margin:0">${svg}</body>`);
    await page.screenshot({ path: resolve(dir, `${name}.png`) });
    console.log(resolve(dir, `${name}.png`));
  }
  await browser.close();
  if (bad.length) process.exitCode = 1;
}
