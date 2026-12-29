// The next port map's Customs (HB-2), built from its plan: the bones only (the walls, floors and
// stairs; the user's order: furniture, outsides, grounds and loot after). Used by gen-blackwater.mjs.
//
// Every room, opening, stair, column and window the plan draws comes from
// scripts/blackwater-customs-plan.mjs (FLOORS), so the sheet the user reviewed and the building can't
// drift apart. It is drawn in map coordinates, y 0 the ground. What it builds:
// - Walls (mapkit/rooms.mjs): wherever two of the plan's spaces meet. Halls are one open floor, so
//   there is no wall between them. The plan's openings, doors, glass and bulletproof pane.
// - Windows in the outside walls (OUTSIDE below): few and wide, clear of the plan's furniture.
// - The slabs, holed over the stairs, the atrium and scanner control's collapse; the roofs; the
//   lobby's roof with its parapet; the bridge.
// - The house's open stair and U stair, the seizure building's wide stair, the Long Room's columns.
// - The collapse (blackwater-collapse-kit.mjs): the fallen slab, and the walls broken down round it.
// The furniture is blackwater-customs-interior.mjs. The outsides are
// blackwater-customs-exterior.mjs, the yard blackwater-customs-grounds.mjs. The loot: blackwater-customs-loot.mjs.
import { ANTIQUITIES_KEY, BRIDGE, FLOOR, FLOORS, HOUSE, SHED, SHED_UPPER, STRONGROOM_KEY } from './blackwater-customs-plan.mjs';
import { box, prefab, r2, r3 } from './mapkit/nodes.mjs';
import { railing, WELL_LIP } from './mapkit/railing.mjs';
import { planSegments, roomWalls, union } from './mapkit/rooms.mjs';

export const CEIL = 3.95; // a storey's ceiling over its floor: the collapse kit's walls are this tall
export const TOP = FLOOR + CEIL; // the upper floor's ceiling
const BRIDGE_TOP = FLOOR + 3;
const T = 0.1; // half a wall
// A door's least width: at 0.9 m the AI's path has exactly one cell to pass, and rounding shuts it out of some rooms
const NARROWEST = 1;
export const LOOK = {
  inside: '#b7b2a6', // the collapse kit's plaster
  house: '#b3a28a',
  seizures: '#9a9c98',
  floor: '#8d897f',
  roof: '#77756e',
  column: '#a9a59a',
  steel: '#5a5d60',
  wood: '#7a6048',
  cold: '#bfc4c2', // the cold store's insulated door
  glass: '#c2cdc8',
};
/** The key rooms' locks, by their door's wall line: [line along z, room, key]. */
const LOCKS = [[318, 'Antiquities', ANTIQUITIES_KEY], [294, 'Strongroom', STRONGROOM_KEY]];

/**
 * Windows in the outside walls, which the plan leaves to the building: [axis, line, middle, width,
 * floor, kind]. None in the seizure building's east wall or by the U stair (the jammed bridge's
 * line), in the key rooms, the director's office, the cold store or seized cash.
 */
const OUTSIDE = [
  // the house's ground floor
  ['x', 388, 265.6, 2.8, 0], // the waiting room
  ['x', 388, 282.5, 5, 0], // declarations
  ['z', 262, 404.4, 2.6, 0], // the Long Room, west
  ['x', 412, 265.6, 3, 0], // the Long Room, south, across from the waiting room
  ['z', 298, 407.6, 2.6, 0], // inspection, onto the yard
  // the house's upper floor
  ['x', 388, 274.3, 5, 1], // over the radio desk
  ['x', 388, 281, 3, 1], ['x', 388, 288, 4, 1], // the hall along the north face
  ['z', 262, 403.3, 1.8, 1], // the gallery at the open stair's head
  // the seizure building's ground floor
  ['x', 417.8, 316.6, 4, 0], ['x', 417.8, 327, 4.4, 0], ['x', 417.8, 334, 3.4, 0], // the lobby
  ['x', 390.8, 333, 4, 0, 'high'], // over the evidence shelves
  // the seizure building's upper floor
  ['z', 312, 395, 5, 1], ['z', 312, 408.6, 5, 1], // the hall on the yard
  ['x', 390.8, 318.8, 5, 1], ['x', 390.8, 331, 5, 1], // the hall on the road
];
const SILL = { plain: [0.9, 1.6], high: [2.4, 0.8], low: [0.55, 1.75], post: [1.0, 1.5] };

/** Where the walls fell: [axis, line, from, to], cut out of the upper floor's walls whole. */
const FALLEN = [
  ['z', 314.4, 397.2, 404], // the conference room's west wall
  ['x', 393.2, 326.2, 335.6], // scanner control's north wall
  ['z', 335.6, 393.2, 398.6], // and its east
];
const RAMP = FLOORS[1].rooms.find((r) => r.ramps).ramps[0];

const ided = (id, nodes) => nodes.map((n, k) => ({ id: `${id}-${k + 1}`, ...n }));
const within = ([x0, z0, x1, z1], x, z) => x > x0 && x < x1 && z > z0 && z < z1;
const grow = ([x0, z0, x1, z1], d) => [r3(x0 - d), r3(z0 - d), r3(x1 + d), r3(z1 + d)];
const area = ([x0, z0, x1, z1]) => (x1 - x0) * (z1 - z0);

/** Both buildings' outlines, out to their walls' outside faces: the paving stops there. */
export const CUSTOMS_RECTS = [grow(HOUSE, T), grow(SHED, T)];

/** One building's walls on one floor, as segments: the smallest of the plan's rooms at a point is its space, and every hall is the same one. */
function floorSegments(k, outline) {
  const list = FLOORS[k].rooms
    .filter((r) => !['yard', 'roof', 'bridge'].includes(r.kind))
    .filter((r) => within(grow(outline, 0.01), (r.rect[0] + r.rect[2]) / 2, (r.rect[1] + r.rect[3]) / 2))
    .map((r, i) => ({ rect: r.rect, space: r.kind === 'hall' || r.name === 'Long Room' ? 'hall' : i }))
    .sort((a, b) => area(a.rect) - area(b.rect));
  const yb = k * FLOOR;
  return planSegments({
    xs: list.flatMap((r) => [r.rect[0], r.rect[2]]),
    zs: list.flatMap((r) => [r.rect[1], r.rect[3]]),
    spaceAt: (x, z) => (within(outline, x, z) ? list.find((r) => within(r.rect, x, z))?.space : undefined),
    yb,
    yt: yb + CEIL,
  });
}

/** What stands in no wall: where they fell, and where the plan leaves a room open: [axis, line, from, to, floor]. */
const CUT = [
  ...FALLEN.map((f) => [...f, 1]),
  ...FLOORS.flatMap((f, k) => f.doors.filter((d) => d.style === 'gone').map((d) => {
    const [c, at] = d.axis === 'x' ? [d.z, d.x] : [d.x, d.z];
    return [d.axis, c, r3(at - d.w / 2), r3(at + d.w / 2), k];
  })),
];
/** A segment less those stretches. */
const standing = (s) =>
  CUT.reduce((left, [axis, c, a, b, k]) => left.flatMap((p) => {
    if (p.axis !== axis || p.c !== c || p.yb !== k * FLOOR || a >= p.b || b <= p.a) return [p];
    return [{ ...p, b: a }, { ...p, a: b }].filter((q) => q.b - q.a > 0.05);
  }), [s]);

/** The plan's doors and openings, and the glass, on one floor. */
function floorOpenings(k, segs) {
  const y = k * FLOOR;
  const out = [];
  const doors = [];
  const put = (o) => out.push(o);
  /** An opening kept between the faces of the walls that meet its line at either end. */
  const clear = (axis, c, at, w) => {
    let [a, b] = [at - w / 2, at + w / 2];
    for (const s of segs) {
      if (s.axis === axis || s.yb !== y || s.a > c + 1e-6 || s.b < c - 1e-6) continue;
      if (Math.abs(s.c - a) < T) a = s.c + T;
      if (Math.abs(s.c - b) < T) b = s.c - T;
    }
    return { at: r3((a + b) / 2), w: r3(b - a) };
  };
  for (const d of FLOORS[k].doors) {
    if (d.style === 'gone') continue; // no wall to open
    const [c, at] = d.axis === 'x' ? [d.z, d.x] : [d.x, d.z];
    if (FALLEN.some(([axis, line, a, b]) => k && axis === d.axis && line === c && at > a && at < b)) continue;
    const o = { axis: d.axis, c, y, ...clear(d.axis, c, at, Math.max(d.w, NARROWEST)) };
    if (d.style === 'window') {
      put({ ...o, y: y + SILL.plain[0], h: SILL.plain[1], glass: LOOK.glass });
    } else if (d.style === 'open') {
      // a stair's foot or head and a hall's mouth run to the ceiling; a room's wide opening keeps a head over it
      const stair = FLOORS[k].rooms.some((r) => r.kind === 'stairwell' && [r.rect[1], r.rect[3]].includes(c) && within(grow(r.rect, 0.01), d.x, d.z));
      const hall = c === 412.8 && at === 321.2;
      put({ ...o, h: stair || hall ? CEIL : d.w > 2 ? 2.9 : 2.5 });
    } else if (c === 312 && at === 407.6) {
      put({ ...o, h: 3.2 }); // the roller door's opening: its stuck curtain hangs in it (blackwater-customs-interior.mjs)
    } else {
      const h = d.style === 'outside' ? 2.3 : 2.1;
      put({ ...o, h });
      doors.push({ ...o, h, outside: d.style === 'outside', locked: d.style === 'locked', cold: c === 282 });
    }
  }
  for (const r of FLOORS[k].rooms) {
    const line = ([x0, z0, x1, z1]) => (x0 === x1 ? { axis: 'z', c: x0, at: r3((z0 + z1) / 2), w: r3(z1 - z0) } : { axis: 'x', c: z0, at: r3((x0 + x1) / 2), w: r3(x1 - x0) });
    // the rooms on the lobby's roof have sills low enough to climb out over
    const [sill, h] = r.name === 'Security post' ? SILL.post : r.kind === 'void' ? SILL.plain : SILL.low;
    for (const w of r.windows ?? []) put({ ...line(w), y: r2(y + sill), h, glass: LOOK.glass });
    // the bulletproof pane is the size of the openings beside it
    for (const w of r.bulletproof ?? []) put({ ...line(w), y, h: 2.9, glass: LOOK.glass, bulletproof: true });
  }
  for (const [axis, c, at, w, floor, kind = 'plain'] of OUTSIDE)
    if (floor === k) put({ axis, c, at, w, y: r2(y + SILL[kind][0]), h: SILL[kind][1], glass: LOOK.glass });
  return { openings: out, doors };
}

/** A door's leaf, or two meeting in the middle where the opening is over 1.5 m. */
function leaves({ axis, c, at, w, y, h, outside, locked, cold }) {
  const lock = locked && LOCKS.find(([line]) => line === c);
  if (locked && !lock) throw new Error(`customs: no lock for the door at ${c}, ${at}`);
  const pair = w > 1.5;
  const lw = pair ? r2(w / 2 - 0.03) : r2(w - 0.04);
  // local +x is map +x on a wall along x, map −z on one along z
  return (pair ? [-1, 1] : [0]).map((side) => {
    const u = axis === 'x' ? at + (side * w) / 4 : at - (side * w) / 4;
    return {
      type: 'door',
      pos: axis === 'x' ? [r2(u), r2(y), r2(c)] : [r2(c), r2(y), r2(u)],
      ...(axis === 'z' && { yaw: 90 }),
      size: [lw, r2(h - 0.02)],
      ...(lock && { name: lock[1], key: lock[2], thickness: 0.12 }),
      ...(side > 0 && { hinge: 'right' }),
      color: cold ? LOOK.cold : outside || locked ? LOOK.steel : LOOK.wood,
    };
  });
}

const onFloor = (o, k) => (o.y >= FLOOR ? 1 : 0) === k;

/** One building's walls, both floors, and its ground floor. */
function building(outline, upper, color) {
  const segs = [floorSegments(0, outline), floorSegments(1, upper)].map((f) => f.flatMap(standing));
  const all = segs.flat();
  const rooms = [{ r: outline, yb: 0, yt: CEIL }, { r: upper, yb: FLOOR, yt: TOP }];
  const near = grow(outline, 0.01);
  const openings = [];
  const doors = [];
  for (const k of [0, 1]) {
    const f = floorOpenings(k, all);
    const mine = (o) => onFloor(o, k) && within(near, o.axis === 'x' ? o.at : o.c, o.axis === 'x' ? o.c : o.at);
    openings.push(...f.openings.filter(mine));
    doors.push(...f.doors.filter(mine));
  }
  return [...roomWalls({ rooms, segs: all, openings, inside: LOOK.inside, outside: color, floor: LOOK.floor }), ...doors.flatMap(leaves)];
}

/** A slab with its holes, its top on the upper floor. */
const slab = (id, rects, holes, color = LOOK.floor) => ided(id, union(rects, holes, CEIL, FLOOR, color));

/** The house's stairs: the open one on the west wall, and the U in its well. Returns the holes over them. */
function houseStairs() {
  const n = [];
  const [, z0, x1, z1] = FLOORS[0].rooms[0].stair;
  const x0 = HOUSE[0] + T; // against the wall
  n.push({ type: 'stairs', id: 'customs-stair-west', color: LOOK.inside, pos: [r3((x0 + x1) / 2), 0, r3((z0 + z1) / 2)], size: [r3(x1 - x0), FLOOR, r3(z1 - z0)], thickness: 0.25 });
  n.push(...railing('customs-stair-west-rail', [x1 - WELL_LIP, z0 + 0.1], [x1 - WELL_LIP, z1 - 0.1], 0.06, LOOK.steel, FLOOR - 0.06));
  // round the hole on the upper floor: along the gallery, and across the end over the stair's foot
  n.push(...railing('customs-stair-west-guard', [x1 + WELL_LIP, z1 - WELL_LIP], [x1 + WELL_LIP, z0 - WELL_LIP], FLOOR, LOOK.steel));
  n.push(...railing('customs-stair-west-end', [x1 - 0.1, z0 - WELL_LIP], [x0 + WELL_LIP, z0 - WELL_LIP], FLOOR, LOOK.steel));

  // the U: up the east lane from the hall, a half landing at the north wall, back up the west lane
  const [a, b, c, d] = grow(FLOORS[0].rooms.find((r) => r.kind === 'stairwell' && r.rect[0] < HOUSE[2]).rect, -T);
  const mid = r3((a + c) / 2);
  const half = r2(FLOOR / 2);
  const land = r3(b + 1.4);
  const run = r3(d - land);
  const flight = (id, l, r, y, yaw) => ({ type: 'stairs', id: `customs-stair-u-${id}`, color: LOOK.inside, pos: [r3((l + r) / 2), y, r3((land + d) / 2)], ...(yaw && { yaw }), size: [r3(r - l), half, run] });
  n.push(flight('up', mid + T, c, 0, 180), flight('back', a, mid - T, half, 0));
  n.push({ id: 'customs-stair-u-landing', ...box(a, b, c, land, 0, half, LOOK.floor) });
  n.push({ id: 'customs-stair-u-under', ...box(a, land, mid - T, d, 0, half, LOOK.inside) });
  n.push({ id: 'customs-stair-u-divider', ...box(mid - T, land, mid + T, d, 0, FLOOR + 1.05, LOOK.inside) });
  return { nodes: n, holes: [[x0, z0, x1, z1], [a, b, c, d]] };
}

/** The seizure building's wide stair, between its walls, rising north from the lobby. */
function wideStair() {
  const [a, b, c, d] = grow(FLOORS[0].rooms.find((r) => r.kind === 'stairwell' && r.rect[0] >= SHED[0]).rect, -T);
  return {
    node: { type: 'stairs', id: 'customs-stair-wide', color: LOOK.inside, pos: [r3((a + c) / 2), 0, r3((b + d) / 2)], yaw: 180, size: [r3(c - a), FLOOR, r3(d - b)] },
    hole: [a, b, c, d],
  };
}

/** The walls that fell: a broken end at each side, and the corner left standing between scanner control's two. */
function collapse() {
  const n = [];
  const end = (id, x, z, yaw) => n.push(prefab('broken-wall-end', x, z, { id: `customs-broken-${id}`, ...(yaw && { yaw }) }, FLOOR));
  // the piece is 1.2 m, whole at its −x end; −90 turns that end north, 90 south
  end('conference-n', 314.4, 397.2 + T + 0.6, -90);
  end('conference-s', 314.4, 404 - T - 0.6, 90);
  end('scanner-n', 326.2 + T + 0.6, 393.2);
  end('scanner-e', 335.6, 398.6 - T - 0.6, 90);
  // the corner between: two short stubs meeting, each course set back from the one below
  [[0, 0.7, 0.9], [0.7, 1.5, 0.68], [1.5, 2.6, 0.42], [2.6, CEIL, 0.24]].forEach(([y0, y1, l], k) => {
    n.push({ id: `customs-broken-corner-x-${k + 1}`, ...box(335.7 - l, 393.1, 335.7, 393.3, FLOOR + y0, FLOOR + y1, LOOK.inside) });
    if (l > 0.3) n.push({ id: `customs-broken-corner-z-${k + 1}`, ...box(335.5, 393.3, 335.7, 393.1 + l * 0.92, FLOOR + y0, FLOOR + y1, LOOK.inside) });
  });
  // scanner control's floor, down in the evidence store: its high end at the west
  const [x0, z0, x1, z1] = RAMP;
  n.push(prefab('fallen-slab', (x0 + x1) / 2, (z0 + z1) / 2, { id: 'customs-fallen-slab', yaw: -90 }));
  return n;
}

/** The enclosed bridge between the buildings, glazed both sides. */
function bridge() {
  const [x0, z0, x1, z1] = BRIDGE;
  const segs = [z0, z1].map((c) => ({ axis: 'x', c, a: x0 + T, b: x1 - T, yb: FLOOR, yt: BRIDGE_TOP }));
  // each side in three panes between posts
  const w = (x1 - x0 - 2 * T - 0.8) / 3;
  const openings = segs.flatMap(({ c }) => [0, 1, 2].map((k) => ({ axis: 'x', c, at: r3(x0 + T + 0.2 + w / 2 + k * (w + 0.2)), w: r3(w), y: FLOOR + 0.9, h: 1.7, glass: LOOK.glass })));
  const deck = [x0 + T, z0 - T, x1 - T, z1 + T];
  return [
    ...roomWalls({ rooms: [{ r: BRIDGE, yb: FLOOR, yt: BRIDGE_TOP }], segs, openings, inside: LOOK.inside, outside: LOOK.seizures }),
    { id: 'customs-bridge-floor', ...box(...deck, CEIL, FLOOR, LOOK.floor) },
    { id: 'customs-bridge-roof', ...box(...deck, BRIDGE_TOP, BRIDGE_TOP + 0.2, LOOK.roof) },
  ];
}

/** Customs' bones, both buildings and the bridge, in map coordinates with the ground at y 0. */
export function customsBones() {
  const n = [...building(HOUSE, HOUSE, LOOK.house), ...building(SHED, SHED_UPPER, LOOK.seizures), ...bridge(), ...collapse()];

  // the house: its floor holed over the stairs and the atrium (an L: the archive and the closed block stand on the rest)
  const stairs = houseStairs();
  const open = FLOORS[1].rooms.find((r) => r.kind === 'void').rect;
  const block = FLOORS[1].rooms.filter((r) => r.name === 'Archive' || r.kind === 'solid').map((r) => r.rect);
  const [ax, az, bx, bz] = grow(open, -T);
  const [cx, cz] = [Math.min(...block.map((r) => r[0])) - T, Math.max(...block.map((r) => r[3])) + T];
  n.push(...stairs.nodes);
  n.push(...slab('customs-house-floor', [grow(HOUSE, T)], [...stairs.holes, [ax, az, cx, bz], [cx, cz, bx, bz]]));
  n.push(...ided('customs-house-roof', union([grow(HOUSE, 0.3)], [], TOP, TOP + 0.3, LOOK.roof)));
  for (const [k, t] of FLOORS[0].rooms.flatMap((r) => r.things).filter((p) => p.name === '(column)').entries())
    n.push(
      { id: `customs-column-${k + 1}`, ...box(...t.rect, 0, CEIL - 0.2, LOOK.column) },
      { id: `customs-column-head-${k + 1}`, ...box(...grow(t.rect, 0.1), CEIL - 0.2, CEIL, LOOK.column) },
    );

  // the seizure building: its floor holed over the stair and the collapse, the lobby's flat roof
  const wide = wideStair();
  const [ux0, uz0, ux1, uz1] = grow(SHED_UPPER, T);
  const [, , , lz1] = grow(SHED, T);
  n.push(wide.node);
  n.push(...slab('customs-seizures-floor', [[ux0, uz0, ux1, uz1]], [wide.hole, RAMP.slice(0, 4)]));
  n.push(...slab('customs-lobby-roof', [[ux0, uz1, ux1, lz1]], [], LOOK.roof));
  n.push(...ided('customs-parapet', union([[ux0, uz1, ux0 + 0.2, lz1], [ux0, lz1 - 0.2, ux1, lz1], [ux1 - 0.2, uz1, ux1, lz1]], [], FLOOR, FLOOR + 1, LOOK.seizures)));
  n.push(...ided('customs-seizures-roof', union([grow(SHED_UPPER, 0.3)], [], TOP, TOP + 0.3, LOOK.roof)));
  return n;
}
