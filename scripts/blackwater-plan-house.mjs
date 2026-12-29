// Turns one building of the middle's plan (blackwater-middle-plan.mjs, BUILDINGS) into its floor, walls,
// doors, steps, ceilings and furniture, for the builders that dress it (blackwater-mooring.mjs,
// blackwater-divers.mjs). Map meters, heights too. Each room may have its own height: a wall between a
// tall room and a low one shows outside above the low roof.
import { onWall, piece, row, settle } from './blackwater-dorms-interior.mjs';
import { box, prefab, r2, r3 } from './mapkit/nodes.mjs';
import { roomWalls, union } from './mapkit/rooms.mjs';

/** The top of the concrete along the harbor row's fronts (blackwater-row-grounds.mjs), under every house's step. */
export const ROW_PAVING = 2.06;
const T = 0.1;
const ided = (id, nodes) => nodes.map((n, k) => ({ id: `${id}-${k + 1}`, ...n }));

/**
 * A tall room's wall that a low room shares, in two at the low ceiling: its light is baked at its corners,
 * and the ones up over the low roof, out in the sun, lit a patch of the wall inside the low room. Called
 * once the outside is dressed, which reads each wall whole.
 */
export const splitShared = ({ nodes, rooms }) => nodes.flatMap((w) => split(w, rooms));
function split(w, rooms) {
  if (w.type !== 'wall') return [w];
  const [x, y, z] = w.pos, [len, h] = w.size, along = w.yaw ? 1 : 0;
  const low = rooms.find(({ r, yt }) => {
    const touches = Math.abs(r[1 - along] - (along ? x : z)) < 0.01 || Math.abs(r[3 - along] - (along ? x : z)) < 0.01;
    const mid = along ? z : x;
    return touches && yt > y + 0.1 && yt < y + h - 0.1 && Math.min(r[2 + along], mid + len / 2) - Math.max(r[along], mid - len / 2) > 0.3;
  });
  const cut = low && r2(low.yt - y);
  if (!cut || w.openings.some((o) => o.bottom < cut && o.top > cut)) return [w];
  return [
    { ...w, size: [len, cut, w.size[2]], openings: w.openings.filter((o) => o.top <= cut) },
    { ...w, pos: [x, r2(y + cut), z], size: [len, r2(h - cut), w.size[2]], openings: w.openings.filter((o) => o.bottom >= cut).map((o) => ({ ...o, bottom: r2(o.bottom - cut), top: r2(o.top - cut) })) },
  ];
}

/**
 * The building before its outside is dressed.
 * @param {object} o
 * @param {any} o.plan its entry in the plan
 * @param {string} o.id the nodes' id prefix
 * @param {number} o.ground the ground's height
 * @param {number} o.floor the floor's height, over it
 * @param {Record<string, string>} o.colors door, floor, inside, lining (the outer walls, seen from inside), ceiling, glass, step
 * @param {Record<string, number>} [o.heights] a room's own wall height by its name, else the plan's
 * @param {any[]} [o.high] openings the plan doesn't draw, over head height: { axis, c, at, w, y, h } with y over the floor
 * @param {number} [o.cart] a door this wide or wider is a cart door: open, for a shutter
 * @param {number} [o.cartH] how high a cart door is
 */
export function planHouse({ plan, id, ground, floor, colors: C, heights = {}, high = [], cart = 3, cartH = 3.4 }) {
  const topOf = (r) => r2(floor + (heights[r.name] ?? plan.h));
  const rooms = plan.rooms.map((r) => ({ r: r.rect, yb: floor, yt: topOf(r) }));
  const openings = [], doors = [], steps = [];
  for (const d of plan.doors) {
    const x = d.axis === 'x', line = x ? d.z : d.x, at = x ? d.x : d.z, wide = d.w >= cart;
    openings.push({ axis: d.axis, c: line, at, w: d.w, y: floor, h: wide ? cartH : d.style === 'open' ? 2.4 : 2.2 });
    if (d.style !== 'open' && !wide) doors.push({ type: 'door', pos: [d.x, floor, d.z], ...(!x && { yaw: 90 }), size: [r2(d.w - 0.04), 2.18], color: C.door });
    if (d.style !== 'outside') continue;
    // a step on whichever side has no room
    const has = (s) => plan.rooms.some(({ rect: [a, b, c, e] }) => { const [p, q] = x ? [at, line + s] : [line + s, at]; return p > a && p < c && q > b && q < e; });
    const s = has(-0.5) ? 1 : -1, [n, f] = [line + s * T, line + s * (T + (wide ? 1.4 : 0.6))].sort((p, q) => p - q), w = d.w / 2 + 0.2;
    steps.push(x ? box(at - w, n, at + w, f, ground, floor - 0.03, C.step) : box(n, at - w, f, at + w, ground, floor - 0.03, C.step));
  }
  for (const r of plan.rooms) for (const [x0, z0, x1, z1] of r.windows ?? []) {
    const x = z0 === z1;
    openings.push({ axis: x ? 'x' : 'z', c: x ? z0 : x0, at: r3(x ? (x0 + x1) / 2 : (z0 + z1) / 2), w: r2(x ? x1 - x0 : z1 - z0), y: r2(floor + 1), h: 1.1, glass: C.glass });
  }
  for (const o of high) openings.push({ glass: C.glass, ...o, y: r2(floor + o.y) });
  const grown = rooms.map(({ r: [a, b, c, d] }) => [a - T, b - T, c + T, d + T]);
  const tops = [...new Set(rooms.map((r) => r.yt))].sort((a, b) => b - a), ceilings = [];
  for (const y of tops) {
    const over = grown.filter((_, i) => rooms[i].yt === y), taller = rooms.map((r, i) => r.yt > y && grown[i]).filter(Boolean);
    ceilings.push(...union(over, taller, y, r2(y + 0.12), C.ceiling));
  }
  return {
    rooms, rects: grown,
    nodes: [
      ...ided(`${id}-floor`, union(grown, [], ground, floor, C.floor)),
      ...roomWalls({ rooms, openings, inside: C.inside, outside: C.lining }),
      ...ided(`${id}-door`, doors), ...ided(`${id}-step`, steps), ...ided(`${id}-ceiling`, ceilings),
    ],
  };
}

/** A rect split into `m` lanes along its long side. */
const lanes = ([a, b, c, d], m) => Array.from({ length: m }, (_, i) => (c - a >= d - b ? [a, b + ((d - b) * i) / m, c, b + ((d - b) * (i + 1)) / m] : [a + ((c - a) * i) / m, b, a + ((c - a) * (i + 1)) / m, d]));

/** Its furniture as prefabs: `kit` names the prefab of each thing in the plan ([prefab, n] for n of them along it, [prefab, n, m] for m rows of n), `walls` those that hang on a wall. */
export const planFurniture = ({ plan, id, floor, kit, walls = {}, yaws = {}, ups = {} }) => plan.rooms.flatMap((r, i) => {
  // a chair faces the nearest desk or table: its back to the nearest wall sat it the wrong way round
  const seat = (t) => { if (kit[t.name] !== 'office-chair') return null; const at = (q) => [(q.rect[0] + q.rect[2]) / 2, (q.rect[1] + q.rect[3]) / 2], [x, z] = at(t), far = (q) => Math.hypot(at(q)[0] - x, at(q)[1] - z); const near = r.things.filter((q) => /desk|table|counter/.test(q.name)).sort((p, q) => far(p) - far(q))[0]; return near && { face: at(near) }; };
  const laid = r.things.flatMap((t) => (walls[t.name] ? { ...onWall(walls[t.name], t.rect, r.rect), wall: true, up: ups[t.name] ?? 0 } : Array.isArray(kit[t.name]) ? lanes(t.rect, kit[t.name][2] ?? 1).flatMap((q) => row(kit[t.name][0], q, r.rect, kit[t.name][1])) : piece(kit[t.name], t.rect, r.rect, seat(t) ?? (yaws[t.name] == null ? {} : { yaw: yaws[t.name] }))));
  settle(laid, r.rect);
  return laid.map((p, j) => prefab(p.id, r2(p.x), r2(p.z), { id: `${id}-room-${i + 1}-in-${j + 1}`, ...(p.yaw && { yaw: p.yaw }) }, r2(floor + (p.up ?? 0))));
});
