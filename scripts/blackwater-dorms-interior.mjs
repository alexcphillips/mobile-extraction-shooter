// The Blackwater Dorms' insides (HB-2, after the bones and outsides): lays each room's furniture
// from the plan sheet's own list (blackwater-dorms-plan.mjs, `things`), so the sheet and the rooms
// can't drift apart. Each plan item becomes one or more of the dorm kit's prefabs
// (scripts/dorm-kit.mjs), in the block's plan frame:
//
// - Every piece stands centered on its plan rectangle, turned so its footprint fits it and its
//   back is to the nearest wall; chairs face the nearest desk or table instead.
// - Wall pieces (the key board, pipework) hang flush on the wall's inside face.
// - Rows (washers, dryers, shelving, a row of chairs) are several copies along the rectangle.
// - Left out on purpose: fridges (their doors would make them searchable, and the user wants
//   few), baskets, the linen cart, the tool rack and sacks (they'd read as loot to pick up).
// - Beds and bookcases alternate between the kit's two looks, by room, so no two rooms match.
import fs from 'node:fs';
import { prefab, r2 } from './mapkit/nodes.mjs';
import { FLOOR_TOP } from './mapkit/rooms.mjs';
import { layoutFloor } from './blackwater-dorms-plan.mjs';

const STOREY = 3.6;
const T = 0.1; // half a wall

/**
 * Pieces placed by their frame, not their whole outline: their drawn bedding spills off one side
 * onto the floor (a blanket dragged half off), and that side is turned to face into the room.
 */
const FRAME = {
  'dorm-bed-single': [-0.45, -1, 0.45, 1],
  'dorm-bed-single-2': [-0.45, -1, 0.45, 1],
  'dorm-mattress-floor': [-0.45, -1, 0.45, 1],
};
/** A prefab's whole outline in its own frame, spills included: [x0, z0, x1, z1]. */
const FOOT = new Map();
/** What stands on the floor: the frame where FRAME names one, else the whole outline. */
const footprint = (id) => FRAME[id] ?? whole(id);
function whole(id) {
  if (FOOT.has(id)) return FOOT.get(id);
  const p = JSON.parse(fs.readFileSync(new URL(`../content/prefabs/${id}.json`, import.meta.url)));
  let b = [Infinity, Infinity, -Infinity, -Infinity];
  const grow = (x0, z0, x1, z1) => (b = [Math.min(b[0], x0), Math.min(b[1], z0), Math.max(b[2], x1), Math.max(b[3], z1)]);
  const walk = (ns, ox = 0, oz = 0) => {
    for (const n of ns) {
      const [x, , z] = n.pos ?? [0, 0, 0];
      if (n.type === 'box' && n.size) {
        const side = Math.abs((((n.yaw ?? 0) % 180) + 180) % 180 - 90) < 1;
        const [sx, sz] = side ? [n.size[2], n.size[0]] : [n.size[0], n.size[2]];
        grow(ox + x - sx / 2, oz + z - sz / 2, ox + x + sx / 2, oz + z + sz / 2);
      } else if (n.type === 'cylinder') grow(ox + x - n.radius, oz + z - n.radius, ox + x + n.radius, oz + z + n.radius);
      else if (n.type === 'hull') for (const q of n.points) grow(ox + x + q[0], oz + z + q[2], ox + x + q[0], oz + z + q[2]);
      if (n.nodes) walk(n.nodes, ox + x, oz + z);
    }
  };
  walk(p.nodes);
  // made only of other prefabs (a stack of packs): their outlines, where they stand in it
  if (!Number.isFinite(b[0]))
    for (const n of p.nodes.filter((q) => q.prefab)) {
      const [x0, z0, x1, z1] = whole(n.prefab), [x, , z] = n.pos ?? [0, 0, 0];
      const side = Math.abs((((n.yaw ?? 0) % 180) + 180) % 180 - 90) < 45;
      grow(...(side ? [x + z0, z - x1, x + z1, z - x0] : [x + x0, z + z0, x + x1, z + z1]));
    }
  FOOT.set(id, b);
  return b;
}

// the four turns: where the piece's back (−z) points in the plan frame
export const TURNS = [
  { yaw: 0, back: [0, -1] },
  { yaw: 90, back: [-1, 0] },
  { yaw: 180, back: [0, 1] },
  { yaw: 270, back: [1, 0] },
];
/** A local point (x, z) turned by yaw, in the plan frame (+x → (cos, −sin), +z → (sin, cos)). */
const turn = (x, z, yaw) => {
  const a = (yaw * Math.PI) / 180;
  return [x * Math.cos(a) + z * Math.sin(a), -x * Math.sin(a) + z * Math.cos(a)];
};

/** The gap from a rect's side to the room's wall on that side, for a back pointing `d`. */
function gapTo(rect, room, [dx, dz]) {
  if (dx < 0) return rect[0] - room[0];
  if (dx > 0) return room[2] - rect[2];
  if (dz < 0) return rect[1] - room[1];
  return room[3] - rect[3];
}

/**
 * One piece centered on `rect`: turned so its footprint fits the rect's shape and its back is to
 * the nearest wall (or, given `face`, its front toward that point).
 */
export function piece(id, rect, room, { face, yaw: fixed } = {}) {
  const [fx0, fz0, fx1, fz1] = footprint(id);
  const W = fx1 - fx0, D = fz1 - fz0;
  const w = rect[2] - rect[0], d = rect[3] - rect[1];
  const fit = (t) => (t.yaw % 180 === 0 ? Math.abs(W - w) + Math.abs(D - d) : Math.abs(D - w) + Math.abs(W - d));
  let choices = fixed != null ? TURNS.filter((t) => t.yaw === fixed) : TURNS;
  const best = Math.min(...choices.map(fit));
  // a square-ish piece fits every way; a long one only along its rect
  choices = choices.filter((t) => fit(t) <= best + Math.max(0.15, Math.abs(W - D) * 0.5 > 0.15 ? 0.05 : 0.5));
  const cx = (rect[0] + rect[2]) / 2, cz = (rect[1] + rect[3]) / 2;
  const t = face
    ? choices.sort((p, q) => dot(q.back, face, cx, cz) - dot(p.back, face, cx, cz))[0] // back away from what it faces
    : choices.sort((p, q) => gapTo(rect, room, p.back) - gapTo(rect, room, q.back))[0];
  // the footprint's middle lands on the rect's middle
  const [ox, oz] = turn((fx0 + fx1) / 2, (fz0 + fz1) / 2, t.yaw);
  return { id, x: cx - ox, z: cz - oz, yaw: t.yaw };
}
/** A placed piece's outline in the plan frame: the whole of it, or (`frame`) only what stands on the floor. */
function placed(p, frame) {
  const [x0, z0, x1, z1] = frame ? footprint(p.id) : whole(p.id);
  const pts = [[x0, z0], [x1, z0], [x0, z1], [x1, z1]].map(([x, z]) => turn(x, z, p.yaw));
  return [p.x + Math.min(...pts.map((q) => q[0])), p.z + Math.min(...pts.map((q) => q[1])), p.x + Math.max(...pts.map((q) => q[0])), p.z + Math.max(...pts.map((q) => q[1]))];
}
const extent = (p) => placed(p, false);
const body = (p) => placed(p, true);
const dot = ([bx, bz], [px, pz], cx, cz) => -(bx * (px - cx) + bz * (pz - cz));

/** A wall piece flush on the inside face of the wall nearest its rect. */
export function onWall(id, rect, room) {
  const [, fz0] = footprint(id);
  const t = TURNS.slice().sort((p, q) => gapTo(rect, room, p.back) - gapTo(rect, room, q.back))[0];
  const cx = (rect[0] + rect[2]) / 2, cz = (rect[1] + rect[3]) / 2;
  const [bx, bz] = t.back;
  // the inside face of that wall, then out by the piece's own back
  const face = bx < 0 ? room[0] + T : bx > 0 ? room[2] - T : bz < 0 ? room[1] + T : room[3] - T;
  const along = bx ? [face - bx * (-fz0 + 0.005), cz] : [cx, face - bz * (-fz0 + 0.005)];
  return { id, x: along[0], z: along[1], yaw: t.yaw };
}

/** `n` copies along a rect's long side, each in its share. */
export function row(id, rect, room, n) {
  const w = rect[2] - rect[0], d = rect[3] - rect[1];
  return Array.from({ length: n }, (_, i) =>
    piece(
      id,
      w >= d
        ? [rect[0] + (w * i) / n, rect[1], rect[0] + (w * (i + 1)) / n, rect[3]]
        : [rect[0], rect[1] + (d * i) / n, rect[2], rect[1] + (d * (i + 1)) / n],
      room,
    ),
  );
}

/** Split a rect in two along its long side. */
const halves = (rect) => {
  const w = rect[2] - rect[0], d = rect[3] - rect[1];
  return w >= d
    ? [[rect[0], rect[1], rect[0] + w / 2, rect[3]], [rect[0] + w / 2, rect[1], rect[2], rect[3]]]
    : [[rect[0], rect[1], rect[2], rect[1] + d / 2], [rect[0], rect[1] + d / 2, rect[2], rect[3]]];
};

/** The tables and desks a chair may face, in a room. */
const SEATS_AT = ['desk', 'table', 'dining table', 'front desk', 'folding table'];

/** One plan item as kit pieces. `v` varies looks by room. */
function lay(thing, r, v) {
  const room = r.rect;
  const rect = thing.rect;
  const mid = (q) => [(q[0] + q[2]) / 2, (q[1] + q[3]) / 2];
  const nearest = (names) => {
    const c = mid(rect);
    return r.things
      .filter((t) => names.includes(t.name))
      .map((t) => mid(t.rect))
      .sort((a, b) => Math.hypot(a[0] - c[0], a[1] - c[1]) - Math.hypot(b[0] - c[0], b[1] - c[1]))[0];
  };
  const w = rect[2] - rect[0], d = rect[3] - rect[1];
  switch (thing.name) {
    case 'bed': {
      if (w > 1.2 && d > 1.2) return [piece('dorm-bed-double', rect, room)];
      // the dragged-off blanket only where its side has floor to fall on
      const p = piece(v % 2 ? 'dorm-bed-single-2' : 'dorm-bed-single', rect, room);
      const [ex0, ez0, ex1, ez1] = extent(p);
      const inside = ex0 >= room[0] + T && ez0 >= room[1] + T && ex1 <= room[2] - T && ez1 <= room[3] - T;
      return [inside ? p : { ...p, id: 'dorm-bed-single' }];
    }
    case 'double bed':
      return [piece('dorm-bed-double', rect, room)];
    case 'nightstand':
    case 'side table':
      return [piece('dorm-nightstand', rect, room)];
    case 'wardrobe':
      return [piece('dorm-wardrobe', rect, room)];
    case 'desk':
      return [piece('dorm-desk', rect, room)];
    case 'chair':
    case 'camp chair': {
      // at a desk: pulled up to its front (the side away from its wall), facing it
      const desk = r.things
        .filter((t) => t.name === 'desk')
        .sort((a, b) => Math.hypot(...mid(a.rect).map((v, i) => v - mid(rect)[i])) - Math.hypot(...mid(b.rect).map((v, i) => v - mid(rect)[i])))[0];
      if (thing.name === 'chair' && desk && Math.hypot(...mid(desk.rect).map((v, i) => v - mid(rect)[i])) < 1.6) {
        const back = TURNS.find((t) => t.yaw === piece('dorm-desk', desk.rect, room).yaw).back; // the way the desk turned
        const [dx, dz] = mid(desk.rect);
        const half = back[0] ? (desk.rect[2] - desk.rect[0]) / 2 : (desk.rect[3] - desk.rect[1]) / 2;
        const [cx, cz] = [dx - back[0] * (half + 0.22), dz - back[1] * (half + 0.22)];
        return [piece('dorm-chair', [cx - 0.22, cz - 0.22, cx + 0.22, cz + 0.22], room, { face: [dx, dz] })];
      }
      const at = nearest(SEATS_AT);
      return [piece(thing.name === 'chair' ? 'dorm-chair' : 'folding-chair', rect, room, at ? { face: at } : {})];
    }
    case 'table':
      return [piece('dorm-table', rect, room)];
    case 'locker': {
      // lockers side by side face the same way: their backs to the wall they stand along together
      const mate = r.things.find((t) => t !== thing && t.name === 'locker' && Math.hypot(...mid(t.rect).map((q, i) => q - mid(rect)[i])) < 0.8);
      if (!mate) return [piece('dorm-locker', rect, room)];
      const alongZ = Math.abs(mid(mate.rect)[1] - mid(rect)[1]) > Math.abs(mid(mate.rect)[0] - mid(rect)[0]);
      const sides = TURNS.filter((t) => (alongZ ? t.back[0] !== 0 : t.back[1] !== 0));
      const yaw = sides.sort((p, q) => gapTo(rect, room, p.back) - gapTo(rect, room, q.back))[0].yaw;
      return [piece('dorm-locker', rect, room, { yaw })];
    }
    case 'toolbox':
      // searchable like every toolbox (the user's rule: lootable all or nothing); the plan names the toolbox blend
      return [{ ...piece('toolbox', rect, room), loot: { container: 'toolbox', mix: { blend: 'toolbox', empty: 0.25 } } }];
    case 'bookcase':
      return [piece(v % 2 ? 'dorm-bookcase-bare' : 'dorm-bookcase', rect, room)];
    case 'mattress (floor)':
      return [piece('dorm-mattress-floor', rect, room)];
    case 'front desk':
      return [piece('dorm-front-desk', rect, room)];
    case 'key board (wall)':
      return [onWall('dorm-key-board', rect, room)];
    case 'pipework (wall)':
      return [onWall('dorm-pipes-wall', rect, room)];
    case 'stool':
      return [piece('dorm-stool', rect, room)];
    case 'chairs':
      return row('dorm-chair', rect, room, Math.max(1, Math.floor(Math.max(w, d) / 0.55)));
    case 'prep table (steel)':
      return [piece(Math.max(w, d) >= 1.75 ? 'dorm-prep-table' : 'dorm-counter', rect, room)];
    case 'range':
      return [piece('dorm-range', rect, room)];
    case 'dining table':
      return halves(rect).map((h) => piece('dorm-table', h, room));
    case 'couch':
      return [piece('dorm-couch', rect, room)];
    case 'TV':
      return [piece('dorm-tv', rect, room)];
    case 'coffee table':
      return [piece('dorm-coffee-table', rect, room)];
    case 'armchair':
      return [piece('dorm-armchair', rect, room)];
    case 'toilet':
      return [piece('dorm-toilet', rect, room)];
    case 'sink':
      return [piece('dorm-sink', rect, room)];
    case 'shower stall':
    case 'shower':
      return [piece('dorm-shower', rect, room)];
    case 'stall':
      return [piece('dorm-toilet-stall', rect, room)];
    case 'sinks':
      return [piece('dorm-sinks', rect, room)];
    case 'washers':
      return row('dorm-washer', rect, room, Math.floor(Math.max(w, d) / 0.66));
    case 'dryers':
      return row('dorm-dryer', rect, room, Math.floor(Math.max(w, d) / 0.84));
    case 'folding table':
      return [piece('folding-table', rect, room)];
    case 'kitchenette':
      return halves(rect).map((h, i) => piece(i ? 'dorm-counter-sink' : 'dorm-counter', h, room));
    case 'table + 2 chairs': {
      const c = mid(rect);
      const long = d >= w; // chairs at the ends of the long side
      const off = (Math.max(w, d) - 0.4) / 2;
      const seats = [-1, 1].map((s) => (long ? [rect[0], c[1] + s * off - 0.2, rect[2], c[1] + s * off + 0.2] : [c[0] + s * off - 0.2, rect[1], c[0] + s * off + 0.2, rect[3]]));
      return [
        piece('dorm-table', long ? [rect[0], c[1] - 0.3, rect[2], c[1] + 0.3] : [c[0] - 0.3, rect[1], c[0] + 0.3, rect[3]], room),
        ...seats.map((q) => piece('dorm-chair', q, room, { face: c })),
      ];
    }
    case 'long table + benches':
      return [piece('dorm-mess-table', rect, room)];
    case 'serving counter':
      return [piece('dorm-serving-counter', rect, room)];
    case 'shelving':
      return row('dorm-shelving', rect, room, Math.floor(Math.max(w, d) / 1.25));
    case 'pool table':
      return [piece('dorm-pool-table', rect, room)];
    case 'bench':
      return [piece('dorm-bench', rect, room)];
    case 'boiler':
      return [piece('dorm-boiler', rect, room)];
    case 'water heater':
      return [piece('dorm-water-heater', rect, room)];
    case 'workbench':
      return [piece('workbench', rect, room)];
    case 'safe':
      // a safe is always a loot container (the user's rule); the plan names its table
      return [{ ...piece('office-safe', rect, room), loot: { container: 'office-safe', mix: { blend: 'private-safe' }, searched: 'office-safe-open' } }];
    // left out on purpose (see the header)
    case 'fridge':
    case 'baskets':
    case 'linen cart':
    case 'tool rack (wall)':
    case 'sacks':
      return [];
    default:
      throw new Error(`blackwater-dorms-interior: no kit piece for plan item "${thing.name}"`);
  }
}

/**
 * Keep every piece inside its room's walls (the plan's rects start at the walls' middle line) and
 * off its neighbors: a piece poking into a wall slides back out; two touching or overlapping a
 * little (a pair of lockers side by side) are eased apart.
 */
// pieces built to stand in a row touching (toilet stalls share their side panels): never eased apart
const ROWS = new Set(['dorm-toilet-stall']);

export function settle(laid, room) {
  const lo = [room[0] + T + 0.01, room[1] + T + 0.01], hi = [room[2] - T - 0.01, room[3] - T - 0.01];
  const clamp = (p) => {
    if (p.wall) return;
    const [x0, z0, x1, z1] = extent(p);
    p.x += Math.max(0, lo[0] - x0) - Math.max(0, x1 - hi[0]);
    p.z += Math.max(0, lo[1] - z0) - Math.max(0, z1 - hi[1]);
  };
  laid.forEach(clamp);
  for (let pass = 0; pass < 4; pass++)
    for (let a = 0; a < laid.length; a++)
      for (let b = a + 1; b < laid.length; b++) {
        const [p, q] = [laid[a], laid[b]];
        if (p.wall || q.wall) continue;
        const [P, Q] = [body(p), body(q)];
        const ox = Math.min(P[2], Q[2]) - Math.max(P[0], Q[0]);
        const oz = Math.min(P[3], Q[3]) - Math.max(P[1], Q[1]);
        if (ox < -0.01 || oz < -0.01 || Math.min(ox, oz) > 0.3) continue; // apart, or one meant to stand by the other
        if (p.id === q.id && ROWS.has(p.id) && Math.min(ox, oz) < 0.005) continue; // a row that shares its partitions: no gap between
        const gap = Math.min(ox, oz) + 0.015;
        const along = ox < oz ? 0 : 1;
        const s = Math.sign((along ? q.z - p.z : q.x - p.x) || 1);
        const k = along ? 'z' : 'x';
        p[k] -= (s * gap) / 2;
        q[k] += (s * gap) / 2;
        clamp(p);
        clamp(q);
      }
}

/**
 * What stands in one block's upstairs halls, in its plan frame. Kept out of dormsInterior, in a group of its
 * own on the map: block 2's group holds the user's hand edits and isn't laid again.
 */
const IN_HALL = { 'beds on end': 'dorm-beds-on-end', 'couch on end': 'dorm-couch-on-end', 'loaded shelves': 'dorm-shelving-loaded' };
export const dormsHalls = (b) => b.floors.flatMap((f, k) => (f.hall ?? []).map(({ name, wall, rect: [x0, z0, x1, z1] }, i) => prefab(IN_HALL[name], r2((x0 + x1) / 2), r2((z0 + z1) / 2), { id: `dorms-${b.id}-${k + 1}-hall-${i + 1}`, yaw: wall === 'n' ? 270 : 90 }, r2(k * STOREY))));

/** One block's furniture, in its plan frame. */
export function dormsInterior(b) {
  const id = `dorms-${b.id}`;
  const out = [];
  b.floors.forEach((f, k) => {
    const y = k ? k * STOREY : FLOOR_TOP;
    layoutFloor(b, f).forEach((r, i) => {
      if (r.closed) return;
      const tag = (r.num || r.kind).toLowerCase().replace(/[^a-z0-9]+/g, '-');
      const laid = (r.things ?? []).flatMap((t) => lay(t, r, i + k).map((p) => ({ ...p, wall: /wall/.test(t.name) })));
      settle(laid, r.rect);
      let j = 0;
      for (const p of laid)
          out.push(prefab(p.id, r2(p.x), r2(p.z), { id: `${id}-${k + 1}-${tag}-${i + 1}-in-${++j}`, ...(p.yaw && { yaw: p.yaw }), ...(p.loot && { loot: p.loot }) }, r2(y)));
    });
  });
  return out;
}
