// Blackwater's coast guard station (HB-2, M1), built from its plan (blackwater-coastguard-plan.mjs): the
// bones only, Operations, the crew block and the hangar. Used by gen-blackwater.mjs. y 0 is the
// buildings' floor, GROUND over the site's ground. It builds:
// - Operations, two floors: the U stair in its well, the steel stair outside to the watch room, the
//   watch room's long window, the armory (locked).
// - The crew block, one floor, its hall right through it to the way out over the bluff.
// - The hangar, 8 m tall, its mouth the width of two sliding doors: the south one shut, the north
//   one slid back over it; the workshop and the rescue gear under a low roof down its west side.
// The furniture is blackwater-coastguard-interior.mjs; the wall, the court and what stands in it are
// blackwater-coastguard-grounds.mjs; the outsides blackwater-coastguard-exterior.mjs. Its loot is blackwater-loot.mjs.
import { CREW, FLOOR, FLOORS, HANGAR, MOUTH, OPS } from './blackwater-coastguard-plan.mjs';
import { box, drawn, r2, r3 } from './mapkit/nodes.mjs';
import { railing, WELL_LIP } from './mapkit/railing.mjs';
import { roomWalls, union } from './mapkit/rooms.mjs';

export const GROUND = 0.14; // the floor over the ground
export const COURT = -0.04; // the court's top, from the floor
export const BOTTOM = r2(-GROUND - 0.3);
export const OPS_TOP = 7; // the roofs' undersides
export const CREW_TOP = 3.4;
export const HALL_TOP = 8;
export const LOW = 3.6; // the hangar's shops
export const DOOR_TOP = 5.6; // the hangar's mouth
const SLAB = 0.15;
const T = 0.1; // half a wall
const SHOPS = FLOORS.hangar.rooms[0].rect[0];
export const LOOK = { inside: '#b9bcb6', outside: '#dcdcd4', floor: '#8b8c88', upper: '#7d7466', steel: '#5a6166', roof: '#6c7276', door: '#3f5a73', glass: '#c2cdc8', leaf: '#8f979b', stair: '#a3a49e' };

export const grow = ([a, b, c, d], by) => [a - by, b - by, c + by, d + by];
const ided = (id, nodes) => nodes.map((n, k) => ({ id: `${id}-${k + 1}`, ...n }));
const seg = (axis, c, a, b, yb, yt) => ({ axis, c, a, b, yb, yt });
const outline = ([a, b, c, d], yb, yt) => [seg('x', b, a, c, yb, yt), seg('x', d, a, c, yb, yt), seg('z', a, b, d, yb, yt), seg('z', c, b, d, yb, yt)];

/** A plan floor's doors, openings and windows: `high` says how high an open way is. */
function ways(id, floor, y, high = () => 2.7) {
  const openings = [], doors = [];
  for (const d of floor.doors) {
    const [c, at] = d.axis === 'x' ? [d.z, d.x] : [d.x, d.z];
    const o = { axis: d.axis, c, at, w: d.w, y };
    if (d.style === 'open') { const h = high(d); if (h) openings.push({ ...o, h }); continue; }
    const solid = d.style !== 'door', h = solid ? 2.3 : 2.1;
    openings.push({ ...o, h });
    doors.push({ type: 'door', pos: d.axis === 'x' ? [at, y, c] : [c, y, at], ...(d.axis === 'z' && { yaw: 90 }), size: [r2(d.w - 0.04), r2(h - 0.02)], ...(d.style === 'locked' && { name: 'Armory', key: 'blackwater-armory-key', thickness: 0.12 }), color: solid ? LOOK.steel : LOOK.door });
  }
  for (const r of floor.rooms) for (const [x0, z0, x1, z1] of r.windows ?? []) {
    if (r.name === 'Hangar hall') continue; // high up, below
    const o = z0 === z1 ? { axis: 'x', c: z0, at: (x0 + x1) / 2, w: r2(x1 - x0) } : { axis: 'z', c: x0, at: (z0 + z1) / 2, w: r2(z1 - z0) };
    openings.push({ ...o, y: r2(y + 0.9), h: r.name === 'Watch room' ? 1.8 : 1.5, glass: LOOK.glass });
  }
  return { openings, doors: ided(`${id}-door`, doors) };
}

const [OX0, OZ0, OX1, OZ1] = OPS;
const WELL = [80 + T, OZ0 + T, 85 - T, 55.4];

/** The U stair: up its east lane from the lobby, a landing on the north wall, back down to the south. */
function uStair() {
  const [a, b, c, d] = WELL, [mid, land, half] = [r3((a + c) / 2), r3(b + 1.4), r2(FLOOR / 2)];
  const flight = (id, l, r, y, yaw) => ({ type: 'stairs', id: `cg-stair-${id}`, color: LOOK.stair, pos: [r3((l + r) / 2), y, r3((land + d) / 2)], ...(yaw && { yaw }), size: [r3(r - l), half, r3(d - land)] });
  const edge = c + 0.05;
  return [
    flight('up', mid + T, c, 0, 180), flight('back', a, mid - T, half, 0),
    { id: 'cg-stair-landing', ...box(a, b, c, land, 0, half, LOOK.stair) }, { id: 'cg-stair-under', ...box(a, land, mid - T, d, 0, half, LOOK.inside) },
    // one face from the floor up, in the walls' color: the flight's own end is the stair's
    { id: 'cg-stair-end', ...drawn(a, d, mid - T, d + 0.03, 0, r2(FLOOR - SLAB), LOOK.inside) },
    { id: 'cg-stair-divider', ...box(mid - T, land, mid + T, d, 0, FLOOR + 1.05, LOOK.inside) },
    // its open side to the lobby, and the edges of the well upstairs
    ...railing('cg-stair-rail-up', [edge, d - WELL_LIP], [edge, land + WELL_LIP], 0, LOOK.steel, half), ...railing('cg-stair-rail-landing', [edge, land - 0.02], [edge, b + WELL_LIP], half, LOOK.steel),
    ...railing('cg-well-rail-e', [c + WELL_LIP, b + WELL_LIP], [c + WELL_LIP, d + WELL_LIP], FLOOR, LOOK.steel), ...railing('cg-well-rail-s', [mid + T + WELL_LIP, d + WELL_LIP], [c - 0.04, d + WELL_LIP], FLOOR, LOOK.steel),
  ];
}

/** The steel stair up Operations' west wall, to the watch room's own door. */
export const STEEL = [66.3, 49.2, OX0 - T, 58];
function steelStair() {
  const [a, b, c, d] = STEEL, land = 50.8, rise = r2(FLOOR - COURT);
  return [
    { type: 'stairs', id: 'cg-steel-stair', color: LOOK.steel, pos: [r3((a + c) / 2), COURT, r3((land + d) / 2)], yaw: 180, size: [r3(c - a), rise, r3(d - land)], thickness: 0.25 },
    { id: 'cg-steel-landing', ...box(a, b, c, land, FLOOR - SLAB, FLOOR, LOOK.steel) },
    ...ided('cg-steel-post', [[a + 0.08, b + 0.08], [c - 0.1, b + 0.08], [a + 0.08, land - 0.08]].map(([x, z]) => box(x - 0.07, z - 0.07, x + 0.07, z + 0.07, COURT, FLOOR - SLAB, LOOK.steel))),
    ...railing('cg-steel-rail-n', [a + 0.12, b + WELL_LIP], [c - 0.03, b + WELL_LIP], FLOOR, LOOK.steel), ...railing('cg-steel-rail-w', [a + WELL_LIP, b + WELL_LIP], [a + WELL_LIP, land], FLOOR, LOOK.steel),
    ...railing('cg-steel-rail-down', [a + WELL_LIP, land + 0.1], [a + WELL_LIP, d - 0.1], FLOOR - 0.05, LOOK.steel, COURT + 0.05),
  ];
}

function operations() {
  const below = r2(FLOOR - SLAB), g = ways('cg-ops-1', FLOORS.ops, 0), u = ways('cg-ops-2', FLOORS.upper, FLOOR);
  const cross = (yb, yt) => [80, 88].map((x) => seg('z', x, OZ0, OZ1, yb, yt));
  const segs = [...outline(OPS, 0, FLOOR), ...outline(OPS, FLOOR, OPS_TOP), ...cross(0, below), ...cross(FLOOR, OPS_TOP), seg('x', 55, OX0, 80, 0, below), seg('x', 55, 88, OX1, 0, below), seg('x', 55, 88, OX1, FLOOR, OPS_TOP)];
  return [
    ...ided('cg-ops-floor', union([grow(OPS, T)], [], BOTTOM, 0, LOOK.floor)),
    ...roomWalls({ rooms: [{ r: OPS, yb: 0, yt: OPS_TOP }], segs, openings: [...g.openings, ...u.openings], inside: LOOK.inside, outside: LOOK.outside }),
    ...g.doors, ...u.doors, ...uStair(), ...steelStair(),
    ...ided('cg-ops-upper', union([grow(OPS, -T)], [WELL], below, FLOOR, LOOK.upper)),
    ...ided('cg-ops-roof', union([grow(OPS, 0.3)], [], OPS_TOP, OPS_TOP + 0.3, LOOK.roof)),
  ];
}

function crewBlock() {
  const [a, b, c, d] = CREW, w = ways('cg-crew', FLOORS.crew, 0);
  const segs = [...outline(CREW, 0, CREW_TOP), seg('x', 60, a, c, 0, CREW_TOP), seg('x', 63, a, c, 0, CREW_TOP), seg('x', 54, a, 139, 0, CREW_TOP), seg('z', 139, b, 60, 0, CREW_TOP)];
  return [
    ...ided('cg-crew-floor', union([grow(CREW, T)], [], BOTTOM, 0, LOOK.floor)),
    ...roomWalls({ rooms: [{ r: [a, b, c, d], yb: 0, yt: CREW_TOP }], segs, openings: w.openings, inside: LOOK.inside, outside: LOOK.outside }), ...w.doors,
    ...ided('cg-crew-roof', union([grow(CREW, 0.3)], [], CREW_TOP, CREW_TOP + 0.3, LOOK.roof)),
  ];
}

function hangar() {
  const [a, b, c, d] = HANGAR, [open, shut, end] = MOUTH;
  const w = ways('cg-hangar', FLOORS.hangar, 0, (q) => (q.x === c ? 0 : 3));
  const segs = [
    ...[b, d].flatMap((z) => [seg('x', z, a, c, 0, LOW), seg('x', z, SHOPS, c, LOW, HALL_TOP)]),
    seg('z', a, b, d, 0, LOW), seg('z', SHOPS, b, d, 0, HALL_TOP), seg('z', c, b, d, 0, HALL_TOP), seg('x', 86, a, SHOPS, 0, LOW),
  ];
  const high = [[b, 76], [b, 84.5], [d, 76], [d, 84.5]].map(([z, x]) => ({ axis: 'x', c: z, at: x, w: 5, y: 4.8, h: 1.7, glass: LOOK.glass }));
  const leaf = (id, x) => ({ id, ...box(x, shut - 0.1, x + 0.15, end + 0.1, COURT, DOOR_TOP + 0.1, LOOK.leaf) });
  return [
    ...ided('cg-hangar-floor', union([grow(HANGAR, T)], [], BOTTOM, 0, LOOK.floor)),
    ...roomWalls({ rooms: [{ r: [a, b, SHOPS, d], yb: 0, yt: LOW }, { r: [SHOPS, b, c, d], yb: 0, yt: HALL_TOP }], segs, openings: [...w.openings, ...high, { axis: 'z', c, at: (open + end) / 2, w: end - open, y: 0, h: DOOR_TOP }], inside: LOOK.inside, outside: LOOK.outside }), ...w.doors,
    // the doors run outside the wall, one track behind the other
    leaf('cg-hangar-leaf-shut', c + T), leaf('cg-hangar-leaf-open', c + T + 0.2), { id: 'cg-hangar-track', ...box(c + T, open - 0.2, c + T + 0.4, end + 0.2, DOOR_TOP + 0.1, DOOR_TOP + 0.35, LOOK.steel) },
    ...ided('cg-hangar-roof', union([[SHOPS - 0.3, b - 0.3, c + 0.3, d + 0.3]], [], HALL_TOP, HALL_TOP + 0.35, LOOK.roof)),
    ...ided('cg-shops-roof', union([[a - 0.3, b - 0.3, SHOPS - T, d + 0.3]], [], LOW, LOW + 0.3, LOOK.roof)),
  ];
}

/** The outlines the site's ground stops at. */
export const CG_RECTS = [OPS, CREW, HANGAR].map((r) => grow(r, T));
export const coastguardBones = () => [...operations(), ...crewBlock(), ...hangar()];
