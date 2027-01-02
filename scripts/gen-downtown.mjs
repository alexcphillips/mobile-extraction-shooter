// Generates Downtown (docs/features/maps/downtown.md): content/maps/downtown.json and its
// dev-only raid, as close as the kit gets to the picture the user shared, traced in
// scripts/downtown-plan.mjs. Bones only: streets, blocks, buildings with empty ground floors,
// the site and its crane, the plaza, trees and the city round the edge. No interiors, loot,
// enemies, cars or baked light yet. Re-runs keep hand edits (scripts/mapkit/generated.mjs).
//
//   node scripts/gen-downtown.mjs [--dry-run] [--reclaim <key>,… | all] [--dump <file>]
//
// Map meters: x east 0..W, z south 0..D, y up; the blocks stand SLAB above the roadway.
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { writeGenerated, writeOnce } from './mapkit/generated.mjs';
import { frame } from './mapkit/frame.mjs';
import { along, box, drawn, group, label, prefab, r2, r3 } from './mapkit/nodes.mjs';
import { less } from './mapkit/faces.mjs';
import { terrainGrid } from './mapkit/terrain.mjs';
import { cityFront, crown, foot, hung, onFace, opening, roof, shutFront, SIDES, upstairs } from './downtown-exteriors.mjs';
import { bank, bankFace } from './downtown-bank.mjs';
import { hotel, hotelFaces } from './downtown-hotel.mjs';
import { store, storeFaces } from './downtown-store.mjs';
import { placeFaces, places as smallPlaces } from './downtown-places.mjs';
import { streetFaces, streetPlaces } from './downtown-streets.mjs';
import { farFaces, farPlaces } from './downtown-farbank.mjs';
import { riverRooms } from './downtown-riverrooms.mjs';
import { police, policeFaces } from './downtown-police.mjs';
import { siteBuild } from './downtown-site.mjs';
import { curbLeaves, left, powerOff } from './downtown-evacuated.mjs';
import { voltex, VOLTEX_GAPS, voltexFace } from './downtown-voltex.mjs';
import { REACHES, ROAD_BRIDGES, WALK } from './downtown-river-plan.mjs';
import * as P from './downtown-plan.mjs';
import { below, GAPS, holes, overCut, riverLabels, riverwalk, SLOTS, taxi } from './downtown-river.mjs';

const ROOT = resolve(import.meta.dirname, '..');
const argv = process.argv.slice(2);
const { m, mr, W, D } = P;
/** The curb, the ground storey's ceiling, and the wall's thickness. */
const SLAB = 0.15;
const GROUND = 4;
const T = 0.3;
const C = {
  asphalt: '#33363a', walk: '#8f8b84', plaza: '#a59b8a', curb: '#b9b4aa', floor: '#77736c', roof: '#45484c',
  glass: '#a8c8d8', window: '#28313a', lit: '#e6b765', grass: '#55713f', yellow: '#c9a43a', white: '#d9d8d2',
  crane: '#e0a81e', block: '#9b9790', concrete: '#a09c93',
};
const RAD = Math.PI / 180;
const yawOf = (a, b) => r2((Math.atan2(-(b[1] - a[1]), b[0] - a[0]) / RAD));
const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

// ---------------------------------------------------------------- blocks

const PARTS = P.BUILDINGS.flatMap((b) => b.parts.map((p) => ({ ...p, b, m: mr(p.r) })));
const JOINT = { plaza: '#8d8373' };

/** Drawn as its true outline; walked on as invisible strips, since only boxes collide. */
function block(id, px) {
  const pts = px.map(m);
  const [cx, cz] = [0, 1].map((k) => r2(pts.reduce((n, p) => n + p[k], 0) / pts.length));
  const out = [{
    type: 'hull', id: `block-${id}`, pos: [cx, 0, cz], color: /plaza/.test(id) ? C.plaza : C.walk,
    points: pts.flatMap(([x, z]) => [[r2(x - cx), -0.05, r2(z - cz)], [r2(x - cx), SLAB, r2(z - cz)]]),
  }];
  const spanAt = (z) => {
    const xs = pts.flatMap(([ax, az], i) => {
      const [bx, bz] = pts[(i + 1) % pts.length];
      return az > z !== bz > z ? [ax + ((bx - ax) * (z - az)) / (bz - az)] : [];
    });
    return [Math.min(...xs), Math.max(...xs)];
  };
  const [z0, z1] = [Math.min(...pts.map((p) => p[1])), Math.max(...pts.map((p) => p[1]))];
  // over the river's rooms the pavement is a roof: solid to shots too, and cut finer at its slants
  const roofed = id.startsWith('r-');
  const n = Math.max(1, Math.round((z1 - z0) * (roofed ? 2 : 1)));
  let run = null;
  const strips = [];
  for (let i = 0; i < n; i++) {
    const [a, b] = [z0 + ((z1 - z0) * i) / n, z0 + ((z1 - z0) * (i + 1)) / n];
    const [x0, x1] = spanAt((a + b) / 2);
    if (run && Math.abs(run[0] - x0) < 0.12 && Math.abs(run[2] - x1) < 0.12) run[3] = b;
    else strips.push((run = [x0, a, x1, b]));
  }
  strips.forEach((s, k) => out.push(box(...s, roofed ? -0.05 : 0, SLAB, C.walk, { id: `block-${id}-walk-${k + 1}`, invisible: true, ...(roofed ? { stopsShots: true } : {}) })));
  return out;
}
const blocks = Object.entries(P.BLOCKS).flatMap(([id, px]) => block(id, px));

/** The pavement's detail: a pale curbstone round each block and the joints of its slabs. */
const paving = [];
for (const [id, px] of Object.entries(P.BLOCKS)) {
  const pts = px.map(m);
  const outer = (x, z) => inside(P.EDGE.map(m), x, z) && !Object.entries(P.BLOCKS).some(([o, q]) => o !== id && inside(q.map(m), x, z));
  pts.forEach((a, i) => {
    const b = pts[(i + 1) % pts.length];
    const len = far(a, b);
    const [ux, uz] = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
    const [mx, mz] = lerp(a, b, 0.5);
    const [px1, pz1] = [mx + uz * 1, mz - ux * 1];
    if (!outer(px1, pz1) || overCut(px1, pz1) || below(px1, pz1)) return;
    paving.push({ ...drawn(-1, -1, 1, 1, SLAB - 0.1, SLAB + 0.03, C.curb), id: `curb-${id}-${i + 1}`, pos: [r3(mx - uz * 0.16), SLAB - 0.1, r3(mz + ux * 0.16)], size: [r3(len - 0.1), 0.13, 0.34], yaw: yawOf(a, b) });
  });
  const cross = (axis, v) => {
    const at = pts.flatMap((a, i) => {
      const b = pts[(i + 1) % pts.length];
      return a[axis] > v !== b[axis] > v ? [a[1 - axis] + ((b[1 - axis] - a[1 - axis]) * (v - a[axis])) / (b[axis] - a[axis])] : [];
    });
    return [Math.min(...at) + 0.4, Math.max(...at) - 0.4];
  };
  if (id === 'construction') continue; // bare earth
  const pitch = /plaza/.test(id) ? 3 : 4;
  for (const axis of [0, 1]) {
    const v = pts.map((p) => p[axis]);
    for (let q = Math.ceil(Math.min(...v) / pitch) * pitch, k = 0; q < Math.max(...v) - 0.5; q += pitch) {
      if (q - Math.min(...v) < 0.5) continue;
      const [a, b] = cross(axis, q);
      // no joints under the buildings: they'd be drawn for nobody
      const under = PARTS.filter((p) => !p.yaw && p.m[axis] < q && p.m[axis + 2] > q).map((p) => [p.m[1 - axis], p.m[3 - axis]]);
      for (const [s, e] of b - a > 0.6 ? less([a, b], under) : [])
        paving.push(axis ? drawn(s, q - 0.03, e, q + 0.03, SLAB, SLAB + 0.012, JOINT[id] ?? '#7d7972', { id: `joint-${id}-z${++k}` }) : drawn(q - 0.03, s, q + 0.03, e, SLAB, SLAB + 0.016, JOINT[id] ?? '#7d7972', { id: `joint-${id}-x${++k}` }));
    }
  }
}
// Rings of darker stone round the fountain.
[[7.2, 0.8, '#8a6f5a'], [10.5, 0.5, '#7f776a'], [13.8, 0.8, '#8a6f5a']].forEach(([radius, width, color], r) => {
  const [fx, fz] = m(P.FOUNTAIN);
  const n = 28;
  // each stone is a wedge, so its ends lie on the next one's
  for (let i = 0; i < n; i++) {
    const mid = ((i + 0.5) / n) * 2 * Math.PI, [px, pz] = [r3(fx + radius * Math.cos(mid)), r3(fz + radius * Math.sin(mid))];
    const corner = (e, d, y) => [r3(fx + (radius + (d * width) / 2) * Math.cos((e / n) * 2 * Math.PI) - px), y, r3(fz + (radius + (d * width) / 2) * Math.sin((e / n) * 2 * Math.PI) - pz)];
    paving.push({ id: `ring-${r + 1}-${i + 1}`, type: 'hull', pos: [px, SLAB + 0.015, pz], color, points: [0, 0.03].flatMap((y) => [[i, -1], [i, 1], [i + 1, 1], [i + 1, -1]].map(([e, d]) => corner(e, d, y))) });
  }
});

// ---------------------------------------------------------------- street marks

const marks = [];
P.LANES.forEach((line, l) => {
  const pts = line.map(m);
  for (let s = 0, k = 0; s + 1 < pts.length; s++) {
    const [a, b] = [pts[s], pts[s + 1]];
    const n = Math.max(1, Math.floor(far(a, b) / 6));
    for (let i = 0; i < n; i++)
      marks.push({ id: `lane-${l + 1}-${++k}`, points: [lerp(a, b, i / n), lerp(a, b, (i + 0.5) / n)].map((p) => p.map(r2)), width: 0.15, radius: 0, color: C.yellow });
  }
});
P.CROSSINGS.forEach(([pa, pb], c) => {
  const [a, b] = [m(pa), m(pb)];
  const len = far(a, b);
  const [ux, uz] = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
  const n = Math.floor((len - 1) / 1.2);
  for (let i = 0; i < n; i++) {
    const t = (len - (n - 1) * 1.2) / 2 + i * 1.2;
    const [x, z] = [a[0] + ux * t, a[1] + uz * t];
    marks.push({ id: `crossing-${c + 1}-${i + 1}`, points: [[r2(x - uz * 1.5), r2(z + ux * 1.5)], [r2(x + uz * 1.5), r2(z - ux * 1.5)]], width: 0.55, radius: 0, color: C.white });
  }
});

P.BAYS.forEach(([pa, pb, [dx, dz]], r) => {
  const [a, b] = [m(pa), m(pb)];
  const n = Math.max(1, Math.floor(far(a, b) / 6));
  const line = (id, p, q) => marks.push({ id: `bay-${r + 1}-${id}`, points: [p, q].map((v) => v.map(r2)), width: 0.12, radius: 0, color: C.white });
  for (let i = 0; i <= n; i++) { const [x, z] = lerp(a, b, i / n); line(i + 1, [x + dx * 0.08, z + dz * 0.08], [x + dx, z + dz]); }
  line('edge', [a[0] + dx, a[1] + dz], [b[0] + dx, b[1] + dz]);
});
const covers = P.COVERS.flatMap((px, k) => {
  const [x, z] = m(px);
  const disc = (id, radius, y, color) => ({ type: 'cylinder', id: `cover-${k + 1}-${id}`, pos: [x, y, z], radius, height: 0.03, sides: 12, color, collide: false });
  return [disc('ring', 0.48, -0.012, '#26282b'), disc('lid', 0.38, 0, '#4b4f53')];
});

// ---------------------------------------------------------------- buildings

/**
 * Buildings with their insides built from a plan: what their faces open with, by part and side. An
 * opening may be `raw` (no frame: a hole), without a `canopy`, or `blind` (a bay drawn on solid wall).
 */
const PLANNED = { bank: { 0: bankFace }, hq: voltexFace, police: policeFaces, hotel: hotelFaces, department: storeFaces, ...placeFaces, ...streetFaces, ...farFaces };
/** Drawn facade pieces cut away round holes in upper walls: { part, r: [x0, z0, x1, z1], y: [y0, y1] }. */
const CUT = { hq: VOLTEX_GAPS };
function cutAway(nodes, { r: [a, b, c, d], y: [lo, hi] }) {
  return nodes.flatMap((n) => {
    if (n.type !== 'box' || n.collide !== false || n.yaw) return [n];
    const [x0, z0, x1, z1, y0, y1] = [n.pos[0] - n.size[0] / 2, n.pos[2] - n.size[2] / 2, n.pos[0] + n.size[0] / 2, n.pos[2] + n.size[2] / 2, n.pos[1], n.pos[1] + n.size[1]];
    if (x1 <= a || x0 >= c || z1 <= b || z0 >= d || y1 <= lo || y0 >= hi) return [n];
    const p0 = Math.max(y0, lo), p1 = Math.min(y1, hi);
    return [[x0, z0, x1, z1, y0, lo], [x0, z0, x1, z1, hi, y1], [x0, z0, x1, b, p0, p1], [x0, d, x1, z1, p0, p1]]
      .filter(([, q, , s, u, v]) => s - q > 0.02 && v - u > 0.02).map((q) => drawn(...q, n.color));
  });
}
/** Doorways in map meters, kept clear of lamps. */
const doorways = [];
/** The stretches of a side with open air in front of them at height y. */
function clear(part, side, y) {
  const f = SIDES[side](part.m);
  let runs = [[f.a, f.b]];
  for (const q of PARTS) {
    if (q === part || q.yaw || q.h + 0.7 <= y) continue;
    const [x0, z0, x1, z1] = q.m;
    const [n0, n1, a, b] = f.along === 'x' ? [z0, z1, x0, x1] : [x0, x1, z0, z1];
    if (f.c + f.s * 0.3 <= n0 || f.c + f.s * 0.3 >= n1) continue;
    runs = runs.flatMap(([s, t]) => [[s, Math.min(t, a)], [Math.max(s, b), t]].filter(([p, r]) => r - p > 0.05));
  }
  return runs;
}
/** Whether a part's corner, at `t` along the face, has open air on its other side too. */
const freeCorner = (p, y = p.h) => (f, t) => {
  const side = f.along === 'x' ? (Math.abs(t - f.a) < 0.05 ? 'w' : 'e') : Math.abs(t - f.a) < 0.05 ? 'n' : 's';
  const end = f.s > 0 ? SIDES[side](p.m).b : SIDES[side](p.m).a;
  return clear(p, side, y).some(([a, b]) => Math.abs(a - end) < 0.05 || Math.abs(b - end) < 0.05);
};

function part(p, k) {
  const { b } = p;
  const [x0, z0, x1, z1] = p.m;
  const out = [];
  const solidFrom = p.open ? SLAB + GROUND : SLAB;
  const planned = PLANNED[b.id]?.[k];
  if (p.core) out.push(box(x0 + p.core[0], z0, x1, z1, solidFrom, p.core[1], b.wall), box(x0, z0, x1, z1, p.core[1], p.h, b.wall));
  else if (!planned) out.push(box(x0, z0, x1, z1, solidFrom, p.h, b.wall));
  if (p.open && !planned) out.push(drawn(x0 + T, z0 + T, x1 - T, z1 - T, SLAB, SLAB + 0.02, C.floor));
  for (const side of 'nswe') {
    const f = SIDES[side](p.m);
    const runs = clear(p, side, 1);
    const ops = [];
    if (p.open) {
      const put = (at, width, bottom, top, glass) => {
        if (ops.some((o) => Math.abs(o.at - at) < (o.width + width) / 2 + 0.35)) return;
        ops.push({ at, width, bottom, top, ...(glass ? { glass: C.glass } : {}) });
      };
      const joins = [];
      for (const [axis, line, mid] of b.links ?? []) {
        const [lx, lz] = axis === 'x' ? m([line, mid]) : m([mid, line]);
        if ((f.along === 'z') === (axis === 'x') && Math.abs(f.c - (axis === 'x' ? lx : lz)) < 0.05) joins.push(axis === 'x' ? lz : lx);
      }
      for (const at of joins) put(at, 3, 0, 2.8);
      const shop = (p.front ?? '').includes(side);
      const high = shop ? 3 : 2.5;
      if (planned) ops.push(...planned(side));
      const doors = (p.doors ?? []).filter(([s]) => s === side).map(([, share]) => f.a + (f.b - f.a) * share);
      for (const at of doors) {
        if (!runs.some(([a, c]) => at - 1.2 > a && at + 1.2 < c)) throw new Error(`${b.id}: door ${side} opens onto a wall`);
        if (!planned) put(at, 2, 0, 2.6);
        doorways.push(f.along === 'x' ? [at, f.c] : [f.c, at]);
      }
      // bays fill what the doors leave, so every stretch between two doors is spaced evenly
      if (!planned) for (const [a, c] of runs.flatMap((r) => less(r, doors.map((d) => [d - 1.3, d + 1.3])))) {
        const [w, pitch] = shop ? [2.8, 3.5] : b.style === 'club' ? [0, 99] : [1.4, 4.8];
        const n = Math.floor((c - a - 0.6) / pitch) || (c - a > w + 0.8 ? 1 : 0);
        for (let i = 0; i < n && w; i++) put(a + ((c - a) * (i + 0.5)) / n, w, shop ? 0.55 : 1.1, high, true);
      }
      const short = f.along === 'z' ? T : 0;
      const [a, c, mid] = [f.a + short, f.b - short, (f.a + f.b) / 2];
      const n = f.c - (f.s * T) / 2;
      if (!planned) out.push({
        type: 'wall', pos: f.along === 'x' ? [r3(mid), SLAB, r3(n)] : [r3(n), SLAB, r3(mid)], ...(f.along === 'z' ? { yaw: 90 } : {}),
        size: [r3(c - a), GROUND, T], color: b.wall,
        openings: ops.map(({ at, ...o }) => ({ ...o, along: r3(f.along === 'x' ? at - mid : mid - at) })),
      });
      for (const o of ops) if (o.blind) out.push(onFace(f, o.at - o.width / 2, o.at + o.width / 2, 0, 0.05, SLAB + o.bottom, SLAB + o.top, C.window));
      for (const o of ops) if (!joins.includes(o.at) && !o.raw) opening(f, o, SLAB, shop, b.style, { ...b, caught: true }, out);
      // The fascia over a shopfront, its lamps, awnings over the glass and its picture sign.
      const front = shop || (doors.length > 0 && side === (p.doors?.[0]?.[0] ?? ''));
      if (shop) for (const [q, r] of runs) if (r - q > 3) {
        out.push(onFace(f, q + 0.3, r - 0.3, 0, 0.14, SLAB + 3.2, SLAB + 3.85, b.accent), onFace(f, q + 0.2, r - 0.2, 0, 0.24, SLAB + 3.85, SLAB + 3.97, b.trim), onFace(f, q + 0.2, r - 0.2, 0, 0.18, SLAB + 3.12, SLAB + 3.2, b.trim));
      }
      if ((b.awnings ?? '').includes(side)) for (const o of ops) if (o.glass) out.push(hung(f, left('shop-awning'), o.at, SLAB + 2.45, 0.02, { colors: { canvas: b.canvas, stripe: '#e6dcc6' } }));
      if (front && doors.length) {
        const at = doors[0];
        if (b.sign && p.sign !== false) out.push(hung(f, `blade-sign-${b.sign}`, at + 1.55, SLAB + 4.25, 0.02, { colors: { board: b.accent } }));
        if (b.style !== 'glass' && b.style !== 'modern') { const wide = Math.max(1.45, (ops.find((o) => Math.abs(o.at - at) < 0.1)?.width ?? 2) / 2 + 0.5); for (const d of [-wide, wide]) out.push(hung(f, 'wall-lantern', at + d, SLAB + 1.95, 0.02)); } // on the wall, whatever the door's width
      }
      for (const [q, at, kind, board] of b.signs ?? []) if (q === side) out.push(hung(f, `blade-sign-${kind}`, at + 1.55, SLAB + 4.25, 0.02, { colors: { board } }));
      if (!shop && doors.length) for (const at of doors) if (!(b.columns || p.columns) || side !== p.columns) for (const { width, top } of [planned ? ops.find((o) => Math.abs(o.at - at) < 0.1) : { width: 2, top: 2.6 }].filter((o) => o.canopy !== false)) out.push(onFace(f, at - width / 2 - 0.4, at + width / 2 + 0.4, 0, 1.1, SLAB + top + 0.26, SLAB + top + 0.38, b.style === 'club' ? b.accent : b.trim));
      foot(f, runs, ops.filter((o) => !o.glass || shop), SLAB, SLAB + GROUND, b.style, b, freeCorner(p, 1), out);
    } else foot(f, runs, [], SLAB, Math.min(p.h - 0.6, SLAB + GROUND), b.style, b, freeCorner(p, 1), out);
    // a building of its own that nobody enters is shut up along the street; a closed part of an open one keeps its windows
    const shut = !b.name && !p.open;
    if (shut) for (const [a, c] of runs) if (c - a > 3) shutFront(f, a, c, SLAB, Math.round(f.c), b, out);
    upstairs(f, p.open ? SLAB + GROUND : shut ? SLAB + 4.2 : SLAB + 0.3, p.h, b.style, b, (y) => clear(p, side, y), out);
    crown(f, p.h, b.style, b, clear(p, side, p.h), freeCorner(p), out);
    if (p.glow) for (const [a, c] of clear(p, side, p.h - 0.6)) {
      out.push(onFace(f, a, c, 0.12, 0.18, p.h - 0.75, p.h - 0.6, p.glow));
      if (p.open && c - a > 12) for (const t of [a + 0.6, c - 0.6]) out.push(onFace(f, t - 0.06, t + 0.06, 0.12, 0.2, SLAB + 0.5, p.h - 0.9, p.glow));
    }
  }
  for (const [side, share, floors, at] of b.escapes ?? []) if (at === k) {
    const f = SIDES[side](p.m);
    for (let i = 0; i < floors; i++) out.push(hung(f, 'fire-escape', f.a + (f.b - f.a) * share, SLAB + GROUND + 0.35 + i * 3.4, 0.12));
  }
  for (const [side, share] of b.units ?? []) if (k === 0) {
    const f = SIDES[side](p.m);
    out.push(hung(f, 'rooftop-condenser', f.a + (f.b - f.a) * share, SLAB + 3.1, 0.62));
  }
  roof(p.m, p.h, b, p.plant, out);
  const [cx, cz] = [(x0 + x1) / 2, (z0 + z1) / 2];
  if (p.helipad) {
    const top = p.h + 1.2;
    out.push(box(cx - 9, cz - 9, cx + 9, cz + 9, p.h + 0.04, top, '#565a5f'));
    for (let i = 0; i < 16; i++) {
      const at = (j) => [cx + 7 * Math.cos((j / 8) * Math.PI), top + 0.05, cz + 7 * Math.sin((j / 8) * Math.PI)];
      out.push(along(at(i), at(i + 1), 0.4, 0.04, C.crane));
    }
    out.push(drawn(cx - 2.2, cz - 3, cx - 1.4, cz + 3, top, top + 0.05, C.white), drawn(cx + 1.4, cz - 3, cx + 2.2, cz + 3, top, top + 0.05, C.white), drawn(cx - 1.4, cz - 0.4, cx + 1.4, cz + 0.4, top, top + 0.05, C.white));
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) out.push(drawn(cx + sx * 8.6 - 0.15, cz + sz * 8.6 - 0.15, cx + sx * 8.6 + 0.15, cz + sz * 8.6 + 0.15, top, top + 0.25, '#c9503a'));
  }
  // The nightclub's way in: a black portal ringed in light, and the rope line beside it.
  if (b.id === 'nightclub' && k === 0) {
    const f = SIDES[p.doors[0][0]](p.m);
    const at = f.a + (f.b - f.a) * p.doors[0][1];
    for (const [d, c, w] of [[0.32, '#17131c', 2.6], [0.4, b.accent, 2.62]]) {
      const e = w - (c === b.accent ? 0.18 : 1.4);
      out.push(onFace(f, at - w, at - e, 0.13, d, SLAB, SLAB + 5, c), onFace(f, at + e, at + w, 0.13, d, SLAB, SLAB + 5, c), onFace(f, at - e, at + e, 0.13, d, SLAB + (c === b.accent ? 4.82 : 3.1), SLAB + 5, c));
    }
    // three bars of light over the door, like a level meter
    [0.5, 1.1, 0.8, 1.3, 0.6].forEach((h, i) => out.push(onFace(f, at - 0.95 + i * 0.42, at - 0.7 + i * 0.42, 0.32, 0.38, SLAB + 3.25, SLAB + 3.25 + h, i % 2 ? '#5a6df0' : b.accent)));
    for (let i = 0; i < 5; i++) out.push(onFace(f, at + 2.2 + i * 1.5 - 0.04, at + 2.2 + i * 1.5 + 0.04, 1.76, 1.84, SLAB, SLAB + 1, '#b8954a', box));
    for (let i = 0; i < 4; i++) out.push(onFace(f, at + 2.24 + i * 1.5, at + 3.66 + i * 1.5, 1.78, 1.82, SLAB + 0.78, SLAB + 0.86, '#8f2f4a'));
  }
  // The hotel's roof bar, as in the picture: a warm deck with its umbrellas in rows.
  if (p.terrace) {
    out.push(drawn(x0 + 2, z0 + 3, x1 - 9, z1 - 2, p.h + 0.04, p.h + 0.09, '#9a7048'));
    for (let i = 0; i < Math.round((x1 - x0 - 11) / 4); i++) for (const s of [0.3, 0.62]) out.push(prefab('umbrella-table', x0 + 4.4 + i * 4, z0 + 2 + (z1 - z0 - 4) * s, { colors: { canopy: i % 2 ? '#e0d3b8' : '#8f2f2f' } }, p.h + 0.09));
    out.push(prefab('roof-hut', x1 - 4, z0 + 4, {}, p.h + 0.04), prefab('roof-chiller', x1 - 5, z1 - 5, {}, p.h + 0.04));
  }
  // The bank's front: six columns with bases and capitals under a beam and a pediment.
  if (p.columns) {
    const top = SLAB + 5.2;
    const f = SIDES[p.columns](p.m);
    const on = (...q) => onFace(f, ...q);
    for (let i = 0; i < 6; i++) {
      const [x, z] = [cx - 10 + i * 4, f.c + f.s * 2.2];
      out.push({ type: 'cylinder', pos: [r2(x), SLAB, r2(z)], radius: 0.46, radiusTop: 0.38, height: 5.05, sides: 10, color: b.trim });
      out.push(on(x - 0.6, x + 0.6, 1.6, 2.8, SLAB, SLAB + 0.3, b.trim), on(x - 0.58, x + 0.58, 1.62, 2.78, top - 0.35, top, b.trim));
    }
    // a plain course from the wall to the beam, where its roof would cut the windows
    out.push(on(cx - 11.2, cx + 11.2, 0, 0.5, SLAB + 4.2, top + 1.35, b.wall, box));
    out.push(on(cx - 11.2, cx + 11.2, 0.5, 3.1, top, top + 1.1, b.wall, box), on(cx - 11.4, cx + 11.4, 0.5, 3.3, top + 1.1, top + 1.35, b.trim), on(cx - 9, cx + 9, 3.1, 3.16, top + 0.35, top + 0.75, b.accent));
    out.push({ type: 'hull', pos: [r2(cx), r2(top + 1.35), r2(f.c + f.s * 1.8)], color: b.wall, points: [[-11.2, 0, -1.8], [11.2, 0, -1.8], [0, 1.5, -1.8], [-11.2, 0, 1.3], [11.2, 0, 1.3], [0, 1.5, 1.3]] });
    out.push(on(cx - 0.5, cx + 0.5, 3.1, 3.2, top + 1.55, top + 2.35, b.accent));
  }
  if (b.id === 'hotel' && k === 0) out.push(prefab('hotel-marquee', x0 + (x1 - x0) * p.doors[0][1], z1 + 0.25, {}, SLAB));
  // The headquarters' lobby canopy, and its mark: a lightning bolt, no words.
  if (b.id === 'hq' && k === 3) {
    out.push(box(cx - 9, z1 + 0.45, cx + 9, z1 + 3.4, SLAB + 3.3, SLAB + 3.6, b.trim), drawn(cx - 9, z1 + 3.4, cx + 9, z1 + 3.46, SLAB + 3.38, SLAB + 3.52, b.accent));
    for (const x of [-8.5, 8.5]) out.push(box(cx + x - 0.12, z1 + 3, cx + x + 0.12, z1 + 3.24, SLAB, SLAB + 3.3, b.trim));
    out.push(drawn(cx - 2.2, z1 + 0.4, cx + 2.2, z1 + 0.5, p.h - 5.2, p.h - 0.6, b.trim));
    const bolt = [[0.7, 1.9, 0], [-1.1, -0.3, 0], [-0.1, -0.3, 0], [0.2, 1.9, 0]];
    const low = [[-0.7, -1.9, 0], [1.1, 0.3, 0], [0.1, 0.3, 0], [-0.2, -1.9, 0]];
    for (const q of [bolt, low]) out.push({ type: 'hull', pos: [r2(cx), r2(p.h - 2.9), r2(z1 + 0.5)], color: b.accent, points: q.flatMap(([x, y]) => [[x, y, 0], [x, y, 0.12]]) });
  }
  const kept = (CUT[b.id] ?? []).filter((g) => g.part === k).reduce(cutAway, out);
  kept.forEach((n, i) => (n.id = `${b.id}-${k + 1}-${i + 1}`));
  return kept;
}
/** A closed building square on in its own frame: the turned ones, and the city's. */
function mass(id, r, y0, h, colors, sides, k, plant) {
  const out = [box(...r, y0, h, colors.wall)];
  for (const s of sides) cityFront(SIDES[s](r), y0, h, k, colors, out);
  roof(r, h, colors, plant, out);
  out.forEach((n, i) => (n.id = `${id}-${i + 1}`));
  return out;
}
function turned(b, p) {
  const [x0, z0, x1, z1] = mr(p.r);
  const f = frame({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, yaw: p.yaw });
  const [hw, hd] = [(x1 - x0) / 2, (z1 - z0) / 2];
  return f.group(`${b.id} mass`, mass(b.id, [-hw, -hd, hw, hd], SLAB, p.h, b, 'nswe', 0, p.plant));
}
const places = P.BUILDINGS.map((b) => group(b.name ?? b.id, b.parts.flatMap((p, k) => (p.yaw ? [turned(b, p)] : part(PARTS.find((q) => q.b === b && q.r === p.r), k)))));

// ---------------------------------------------------------------- the construction site

/** A tower crane: a latticed mast and jib. The legs are solid, the bracing drawn. */
function crane() {
  const [bx, bz] = m(P.SITE.crane.base);
  const [tx, tz] = m(P.SITE.crane.tip);
  const f = frame({ x: bx, z: bz, yaw: yawOf([bx, bz], [tx, tz]) });
  const reach = far([bx, bz], [tx, tz]);
  const H = 34;
  const out = [box(-3, -3, 3, 3, SLAB, SLAB + 0.9, C.concrete)];
  const foot = SLAB + 0.9;
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) out.push(box(x - 0.13, z - 0.13, x + 0.13, z + 0.13, foot, H, C.crane));
  const step = (H - foot) / 12;
  for (let i = 0; i < 12; i++) {
    const [a, b] = [foot + step * i, foot + step * (i + 1)];
    const [p, q] = i % 2 ? [-1, 1] : [1, -1];
    for (const s of [-1, 1]) out.push(along([p, a, s], [q, b, s], 0.1, 0.1, C.crane), along([s, a, p], [s, b, q], 0.1, 0.1, C.crane));
  }
  out.push(box(-1.4, -1.4, 1.4, 1.4, H, H + 1, C.crane), box(0.4, 1.4, 2.4, 3, H - 1.6, H + 0.6, '#d8d4c8'));
  const y = H + 1;
  // the jib and, behind it, the counter-jib with its weights
  for (const z of [-0.8, 0.8]) out.push(box(-15, z - 0.1, reach, z + 0.1, y, y + 0.2, C.crane));
  out.push(box(-1, -0.1, reach - 1, 0.1, y + 1.6, y + 1.8, C.crane));
  const n = Math.floor(reach / 3);
  for (let i = 0; i < n; i++)
    for (const z of [-0.8, 0.8]) out.push(along([i * 3, y + 0.2, z], [i * 3 + 1.5, y + 1.6, 0], 0.09, 0.09, C.crane), along([i * 3 + 1.5, y + 1.6, 0], [i * 3 + 3, y + 0.2, z], 0.09, 0.09, C.crane));
  out.push(box(-15, -1.3, -11, 1.3, y - 2, y, C.concrete), box(-0.35, -0.35, 0.35, 0.35, y + 1.8, y + 7, C.crane));
  out.push(along([0, y + 7, 0], [reach * 0.7, y + 1.8, 0], 0.08, 0.08, '#2c2e30'), along([0, y + 7, 0], [-13, y + 0.2, 0], 0.08, 0.08, '#2c2e30'));
  out.push(drawn(reach * 0.6 - 0.04, -0.04, reach * 0.6 + 0.04, 0.04, 14, y, '#2c2e30'), drawn(reach * 0.6 - 0.3, -0.3, reach * 0.6 + 0.3, 0.3, 13.2, 14, C.crane));
  out.forEach((q, i) => (q.id = `crane-${i + 1}`));
  return f.group('Crane', out, { landmark: true });
}
const site = [crane()];
P.SITE.earth.forEach((px, k) => {
  const pts = px.map(m);
  site.push({ type: 'hull', id: `site-earth-${k + 1}`, pos: [pts[0][0], SLAB - 0.05, pts[0][1]], color: '#7a674f', points: pts.flatMap(([x, z]) => [[r2(x - pts[0][0]), 0, r2(z - pts[0][1])], [r2(x - pts[0][0]), 0.07, r2(z - pts[0][1])]]) });
});

// ---------------------------------------------------------------- plaza, green, lamps

const green = [prefab('plaza-fountain-dry', ...m(P.FOUNTAIN), { id: 'fountain' }, SLAB)];
P.BEDS.forEach((px, k) => {
  const [x0, z0, x1, z1] = mr(px);
  const t = 0.35;
  const [y0, y1] = [SLAB, SLAB + 0.3]; // under MOVEMENT.stepUp: walked over, never vaulted (the user's note)
  const id = (s) => ({ id: `bed-${k + 1}-${s}` });
  green.push(
    box(x0, z0, x1, z0 + t, y0, y1, C.curb, id('n')), box(x0, z1 - t, x1, z1, y0, y1, C.curb, id('s')),
    box(x0, z0 + t, x0 + t, z1 - t, y0, y1, C.curb, id('w')), box(x1 - t, z0 + t, x1, z1 - t, y0, y1, C.curb, id('e')),
    drawn(x0 + t, z0 + t, x1 - t, z1 - t, y0, y0 + 0.06, C.grass, id('grass')),
  );
  const long = x1 - x0 > z1 - z0;
  const [L, S] = long ? [x1 - x0, z1 - z0] : [z1 - z0, x1 - x0];
  const n = Math.max(1, Math.floor(L / 8));
  for (let i = 0; i < n; i++) {
    const t0 = (L * (i + 0.5)) / n;
    const at = long ? [x0 + t0, z0 + S / 2] : [x0 + S / 2, z0 + t0];
    // low juniper between the trunks
    if (S >= 4.5) for (const s of [-1, 1]) {
      const [u, v] = [t0 + s * Math.min(L / n / 2 - 1.7, 2.6), S / 2 + s * (S / 2 - 1.75)];
      green.push(prefab('bush-juniper-1', ...(long ? [x0 + u, z0 + v] : [x0 + v, z0 + u]), { id: `bed-${k + 1}-bush-${i + 1}${s > 0 ? 'b' : 'a'}`, ...(long ? {} : { yaw: 90 }) }, SLAB));
    }
    green.push(prefab(S < 4.5 ? 'tree-sapling-broadleaf' : 'park-tree', ...at, { id: `bed-${k + 1}-tree-${i + 1}`, yaw: (i * 77 + k * 40) % 360 }, SLAB));
  }
});
P.TREES.forEach((px, k) => green.push(prefab('park-tree', ...m(px), { id: `tree-${k + 1}`, yaw: (k * 67) % 360 }, SLAB)));

const furniture = [];
{
  const beds = P.BEDS.map(mr);
  const hits = ([x, z], [x0, z0, x1, z1], by) => x > x0 - by && x < x1 + by && z > z0 - by && z < z1 + by;
  const blocked = (p) => PARTS.some((q) => hits(p, q.m, q.yaw ? 4 : 0.6)) || beds.some((r) => hits(p, r, 0.5)) || doorways.some((d) => far(d, p) < 3) || P.TREES.some((t) => far(m(t), p) < 3.6) || P.SIGNALS.some(([t]) => far(m(t), p) < 3) || P.STREET.some(([, t, c, [dx, dz]]) => Array.from({ length: c }, (_, i) => i).some((i) => far([m(t)[0] + dx * i, m(t)[1] + dz * i], p) < 2.6)) || P.EXTRACTS.some((e) => far(m(e.at), p) < 9);
  let n = 0;
  for (const [id, px] of Object.entries(P.BLOCKS)) {
    const pts = px.map(m);
    pts.forEach((a, i) => {
      const b = pts[(i + 1) % pts.length];
      const len = far(a, b);
      if (len < 14) return;
      const [nx, nz] = [-(b[1] - a[1]) / len, (b[0] - a[0]) / len]; // into the block
      const count = Math.max(1, Math.round(len / 26));
      for (let k = 0; k < count; k++) {
        const [x, z] = lerp(a, b, (k + 0.5) / count);
        // only along a curb: a side shared with the next block, or on the map's edge, has none
        const [ox, oz] = [x - nx * 2, z - nz * 2];
        if (Object.entries(P.BLOCKS).some(([o, q]) => o !== id && inside(q.map(m), ox, oz)) || !inside(P.EDGE.map(m), ox, oz)) continue;
        const at = [x + nx * 0.8, z + nz * 0.8];
        if (!blocked(at) && !GAPS.some((g) => far(g, at) < 2.6) && !SLOTS.some((r) => hits(at, r, 0.8))) furniture.push(prefab('street-lamp', ...at, { id: `lamp-${++n}`, yaw: yawOf(a, b) }, SLAB));
      }
    });
  }
}
P.STREET.forEach(([name, px, n, [dx, dz], yaw, colors], r) => {
  const [x, z] = m(px);
  for (let i = 0; i < n; i++) furniture.push(prefab(left(name), x + dx * i, z + dz * i, { id: `street-${r + 1}-${i + 1}`, ...(yaw ? { yaw } : {}), ...(colors ? { colors: colors.canvas && name === 'umbrella-table' ? { canopy: colors.canvas } : colors } : {}) }, SLAB));
});
P.SIGNALS.forEach(([px, yaw], k) => furniture.push(prefab('traffic-signal', ...m(px), { id: `signal-${k + 1}`, ...(yaw ? { yaw } : {}) }, SLAB)));
furniture.push(...curbLeaves({
  blocks: P.BLOCKS, crossings: P.CROSSINGS.map((q) => q.map(m)), trees: green.filter((n) => /tree/.test(n.prefab ?? '')).map((n) => [n.pos[0], n.pos[2]]), m,
  curb: (id, x, z) => inside(P.EDGE.map(m), x, z) && !Object.entries(P.BLOCKS).some(([o, q]) => o !== id && inside(q.map(m), x, z)) && !overCut(x, z) && !below(x, z),
}));
function inside(pts, x, z) {
  let c = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [[a, b], [d, e]] = [pts[i], pts[j]];
    if (b > z !== e > z && x < ((d - a) * (z - b)) / (e - b) + a) c = !c;
  }
  return c;
}

// ---------------------------------------------------------------- the edge: the city goes on

const city = [];
const cordon = [];
const GATE = 7; // half a street's mouth
const SILL = 9; // the side the river runs out under
const CITY = [
  ['#6b4c40', '#9a8a70', '#33423a'], ['#5f666c', '#42494f', '#2f4a5c'], ['#8a7a64', '#b9aa8c', '#5a2c2a'],
  ['#7a5a48', '#a89878', '#3a3040'], ['#6e6c67', '#504e4a', '#6a4a2a'], ['#54443e', '#8c7b64', '#2f4038'], ['#777a7a', '#55595a', '#4a3a34'],
];
{
  const pts = P.EDGE.map(m);
  /** How far a side bends inward at corner i, in radians: over 0, the buildings there would meet. */
  const bend = (i) => {
    const [a, b, c] = [pts[(i + pts.length - 1) % pts.length], pts[i], pts[(i + 1) % pts.length]];
    const [u, v] = [[b[0] - a[0], b[1] - a[1]], [c[0] - b[0], c[1] - b[1]]];
    return -Math.atan2(u[0] * v[1] - u[1] * v[0], u[0] * v[0] + u[1] * v[1]);
  };
  let n = 0;
  pts.forEach((a, i) => {
    const b = pts[(i + 1) % pts.length];
    const len = far(a, b);
    const yaw = yawOf(a, b);
    const f = frame({ x: a[0], z: a[1], yaw });
    const gate = P.EXTRACTS.find((e) => { const [lx, lz] = f.toLocal(...m(e.at)); return Math.abs(lz) < 1.5 && lx > 0 && lx < len; });
    let runs = [[0, len]];
    if (gate) {
      const g = f.toLocal(...m(gate.at))[0];
      const [g0, g1] = [Math.max(0, g - GATE), Math.min(len, g + GATE)];
      runs = [[0, g0 - 0.6], [g1 + 1.9, len]];
      const count = Math.ceil((g1 - g0) / 3);
      for (let k = 0; k < count; k++) cordon.push(prefab('concrete-panel-fence', ...f.toWorld(g0 + 3 * k + 1.5, -0.4), { id: `gate-${gate.id}-${k + 1}`, yaw }));
      // blocks across the lane in front, with the way through between them
      for (const [k, u] of [-4.4, -1.6, 4].entries()) cordon.push(prefab('barrier-block', ...f.toWorld(g + u, 8.4), { id: `gate-${gate.id}-block-${k + 1}`, yaw }));
    }
    // nobody gets past the line, whatever stands on it
    cordon.push({ ...box(-0.2, -0.3, 0.2, 0.3, 0, 12, C.concrete), id: `edge-${i + 1}`, pos: [r3((a[0] + b[0]) / 2), 0, r3((a[1] + b[1]) / 2)], size: [r3(len), 12, 0.2], yaw, invisible: true });
    // the city stands back from the line: where the ground is open to the river, a sill closes the gap under it
    if (i === SILL) cordon.push(box(a[0] - 0.04, 248, 384, 272, -0.6, 0, C.concrete, { id: 'edge-sill' }));
    const [b0, b1] = [bend(i), bend((i + 1) % pts.length)];
    if (P.EDGE[i][0] === P.EDGE[(i + 1) % pts.length][0] && P.EDGE[i][1] < 90) return; // the north street's own sides
    for (const [s, t] of runs) {
      if (t - s < 4) continue;
      const count = Math.max(1, Math.round((t - s) / 22));
      const nodes = [];
      for (let k = 0; k < count; k++) {
        const w = (t - s) / count;
        let [p0, p1, deep] = [s + w * k + 0.15, s + w * (k + 1) - 0.15, 18 + (n % 3) * 2];
        // by a corner bending in, shallower and pulled back, so it clears the one round it
        for (const [angle, first] of [[b0, k === 0 && s === 0], [b1, k === count - 1 && t === len]]) {
          if (!first || angle < 0.02) continue;
          deep = Math.min(deep, angle > 1 ? 9 : 11);
          const back = Math.min(w - 5, deep * Math.tan(Math.min(angle, 1.2) / 2) + 0.1);
          if (angle === b0) p0 += back; else p1 -= back;
        }
        const h = 11 + ((++n * 37) % 23);
        const [wall, trim, accent] = CITY[n % CITY.length];
        const plant = [['roof-hut', 0.3, 0.4], ...(n % 3 === 0 && deep > 12 ? [['water-tank-tower', 0.7, 0.5]] : [['roof-chiller', 0.7, 0.55]])];
        nodes.push(...mass(`city-${n}`, [p0, -deep, p1, -0.25], 0, h, { wall, trim, accent }, 's', n, plant));
      }
      city.push(f.group(`City ${i + 1}${s ? 'b' : ''}`, nodes));
    }
  });
}

// ---------------------------------------------------------------- starts, extracts, labels

const center = [W / 2, D / 2];
const spawns = P.STARTS.map(([id, px]) => {
  const [x, z] = m(px);
  return { type: 'playerSpawn', id, pos: [x, 0, z], yaw: r2(Math.atan2(-(center[0] - x), -(center[1] - z)) / RAD) };
});
const zones = P.EXTRACTS.map((e) => {
  const [x, z] = m(e.at);
  const [dx, dz] = { 'north-street': [0, 1], 'south-street': [0, -1], 'east-street': [-1, 0], 'west-street': [1, 0] }[e.id];
  const [a, b] = [1, 7]; // meters in from the edge
  const pts = [[a, -5], [b, -5], [b, 5], [a, 5]].map(([d, s]) => [r2(x + dx * d + dz * s), r2(z + dz * d + dx * s)]);
  return { id: e.id, name: e.name, points: pts, extraction: { y: 0, height: 4 } };
});
zones.push(taxi);
const labels = [
  ...riverLabels,
  ...P.BUILDINGS.filter((b) => b.name).map((b) => {
    const rs = b.parts.map((p) => mr(p.r));
    const mid = (i, j) => (Math.min(...rs.map((r) => r[i])) + Math.max(...rs.map((r) => r[j]))) / 2;
    return label(b.name, mid(0, 2), mid(1, 3), 'area');
  }),
  label('Construction site', ...m([1190, 170]), 'area'),
  label('Plaza', ...m([680, 640]), 'area'),
];

// The ground opens over the riverwalk; each opened cell must be roofed by a pavement or a bridge.
const GRID = { origin: [-40, -40], cellSize: 2, cols: Math.ceil((W + 80) / 2), rows: Math.ceil((D + 80) / 2) };
const openCells = holes(GRID.origin, GRID.cellSize, GRID.cols, GRID.rows);
{
  const roofs = [...Object.values(P.BLOCKS).map((q) => q.map(m)), ...ROAD_BRIDGES.map(({ r, x: [a, b] }) => { const z = REACHES[r].at[1]; const e = r === 'A' ? 13 : 12; return [[a, z - e], [b, z - e], [b, z + e], [a, z + e]]; })];
  const bare = [];
  for (const [i, j] of openCells) for (const [a, b] of [[0.1, 0.1], [1.9, 0.1], [0.1, 1.9], [1.9, 1.9], [1, 1]]) {
    const [x, z] = [GRID.origin[0] + i * 2 + a, GRID.origin[1] + j * 2 + b];
    if (inside(P.EDGE.map(m), x, z) && !below(x, z) && !roofs.some((q) => inside(q, x, z))) bare.push(`${x.toFixed(1)}, ${z.toFixed(1)}`);
  }
  if (bare.length) throw new Error(`open ground with nothing over it at ${bare.slice(0, 12).join(' | ')} (${bare.length})`);
}

const map = {
  formatVersion: 4,
  id: 'downtown',
  name: 'Downtown',
  environment: { sky: '#a9b4bb', fogNear: 70, fogFar: 200 },
  floors: [{ name: 'Riverwalk', y: WALK }, { name: 'Street', y: 0 }],
  terrain: terrainGrid({ ...GRID, height: () => 0 }).node(C.asphalt, openCells),
  pmcs: { count: [0, 0] },
  marks,
  zones,
  nodes: powerOff([
    group('Spawns', spawns), group('Blocks', blocks), group('Paving', [...paving, ...covers]), group('Places', places), bank(), voltex(), smallPlaces(P.BUILDINGS), streetPlaces(P.BUILDINGS), farPlaces(P.BUILDINGS), riverRooms(), police(P.BUILDINGS.find((b) => b.id === 'police')), hotel(P.BUILDINGS.find((b) => b.id === 'hotel')), store(P.BUILDINGS.find((b) => b.id === 'department')), ...riverwalk(), group('Construction site', [...site, ...siteBuild()]),
    group('Plaza and green', green), group('Street furniture', furniture), group('City', city), group('Cordon', cordon),
    group('Map labels', labels),
  ]),
};
const raid = { formatVersion: 1, id: 'downtown', name: 'Downtown', map: 'downtown', duration: 1500, order: 2, tags: ['test'], dev: true };
await writeGenerated({ file: resolve(ROOT, 'content/maps/downtown.json'), map, by: fileURLToPath(import.meta.url), root: ROOT, argv });
await writeOnce({ file: resolve(ROOT, 'content/raids/downtown.json'), doc: raid, root: ROOT, argv });
console.log(`downtown: ${places.length} buildings, ${doorways.length} doorways, ${furniture.length} lamps, ${spawns.length} starts, ${zones.length} extracts`);
