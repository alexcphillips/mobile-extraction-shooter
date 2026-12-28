// Blackwater's ship (HB-2, M4), built from its plan (blackwater-ship-plan.mjs): the bones only. Used by
// gen-blackwater.mjs; map meters, y 0 the quay's ground (the berth's concrete is PAVE over it). It builds:
// - The hull: solid from the sea bed to the vehicle deck, its walls the ship's side above that, the
//   bow a drawn hull over unseen solid bands (a hull shape never collides), its bulwark solid.
// - The vehicle deck, trucks then cars, its ramp down to the quay; the companion up to the bow.
// - The house: the engine room, control room and strongroom at the vehicle deck's level (its
//   door locked), the crew floor, the command floor; the U stair
//   through all three, the steel stair up its back.
// - The gangway, and the gangplank to the side door.
// - The Captain's round and the zone that is his ground.
// The furniture and what stands on the decks are blackwater-ship-interior.mjs; the quay is
// blackwater-berth.mjs; the outsides blackwater-ship-exterior.mjs. Its loot is blackwater-loot.mjs.
import { AFT_LANDING, AFT_STAIR, BOW, COMPANION, FLOORS, GANGWAY, HOUSE, LEVELS, PATROL, RAMP, SHIP, WELL } from './blackwater-ship-plan.mjs';
import { along, box, drawn, r2, r3 } from './mapkit/nodes.mjs';
import { railing, WELL_LIP } from './mapkit/railing.mjs';
import { roomWalls, union } from './mapkit/rooms.mjs';

export const PAVE = 0.12;
export const LOOK = { hull: '#2f4656', red: '#8a4236', house: '#dcddd6', inside: '#c6c6b9', hold: '#a3aaa6', deck: '#6b7a72', plate: '#7d837f', floor: '#77807b', cabin: '#8b7a63', steel: '#59626a', white: '#d9dbd6', door: '#5f7a70', glass: '#c2cdc8', stair: '#8f9792', timber: '#6e5f4a', roof: '#c9ccc6' };
const T = 0.1, SLAB = 0.2, BED = -5, WATER = -1.6; // half a wall; a deck's thickness; the sea bed; where the red stops
const [W, STEM, E, STERN] = SHIP, [V, TOP, COMMAND, ROOF] = LEVELS, [, HN, , HS] = HOUSE;
const FORE = BOW - T, MID = (W + E) / 2;

export const ided = (id, nodes) => nodes.map((n, k) => ({ id: `${id}-${k + 1}`, ...n }));
const seg = (axis, c, a, b, yb, yt) => ({ axis, c, a, b, yb, yt });
const outline = ([a, b, c, d], yb, yt) => [seg('x', b, a, c, yb, yt), seg('x', d, a, c, yb, yt), seg('z', a, b, d, yb, yt), seg('z', c, b, d, yb, yt)];

/** The lobby's door to the engine room, opened from the engine room's side only (blackwater-ship-interior.mjs: release). */
export const ENGINE_DOOR = 'ship-engine-door';
/** A plan floor's doors, openings and windows; `high` is how high an open way is. */
export function ways(id, floor, y, high = () => 2.4) {
  const openings = [], doors = [];
  for (const d of floor.doors) {
    const [c, at] = d.axis === 'x' ? [d.z, d.x] : [d.x, d.z], o = { axis: d.axis, c, at, w: d.w, y };
    if (d.style === 'open') { openings.push({ ...o, h: high(d) }); continue; }
    const steel = d.style !== 'door', h = steel ? 2.3 : 2.1;
    openings.push({ ...o, h });
    doors.push({ type: 'door', pos: d.axis === 'x' ? [at, y, c] : [c, y, at], ...(d.axis === 'z' && { yaw: 90 }), size: [r2(d.w - 0.04), r2(h - 0.02)], ...(d.style === 'locked' && { name: 'Strongroom', key: 'blackwater-ship-strongroom-key', thickness: 0.12 }), ...(d.style === 'release' && { id: ENGINE_DOOR, name: 'Engine room', lamp: { pos: [0, 2.42, 0], size: [0.3, 0.12, 0.34] } }), color: steel ? LOOK.steel : LOOK.door });
  }
  for (const r of floor.rooms) for (const [x0, z0, x1, z1] of r.windows ?? []) openings.push({ ...(z0 === z1 ? { axis: 'x', c: z0, at: (x0 + x1) / 2, w: r2(x1 - x0) } : { axis: 'z', c: x0, at: (z0 + z1) / 2, w: r2(z1 - z0) }), y: r2(y + (r.name === 'Bridge' ? 1 : 0.9)), h: 1.4, glass: LOOK.glass });
  return { openings, doors: ided(`${id}-door`, doors) };
}

/** The bow's outline at a height, west to east round the stem; it rakes in toward the keel. */
const CURVE = [[W - T, FORE], [578.94, 314.75], [580.75, 312], [583.44, 309.75], [MID, STEM], [590.56, 309.75], [593.25, 312], [595.06, 314.75], [E + T, FORE]];
const bowAt = (y) => { const k = 0.55 + (0.45 * (y - BED)) / (TOP - BED); return CURVE.map(([x, z]) => [r3(MID + (x - MID) * (0.75 + 0.25 * k)), y, r3(FORE - (FORE - z) * k)]); };
const hull = (y0, y1, color) => ({ type: 'hull', pos: [MID, y0, FORE], points: [y0, y1].flatMap((y) => bowAt(y).map(([x, , z]) => [r3(x - MID), r3(y - y0), r3(z - FORE)])), color });
function bow() {
  /** Half the bow's width at z, on deck. */
  const half = (z) => { for (let k = 1; k < 5; k++) { const [[x0, z0], [x1, z1]] = [CURVE[k - 1], CURVE[k]]; if (z <= z0 && z >= z1) return MID - (x0 + ((x1 - x0) * (z0 - z)) / (z0 - z1)); } return 0; };
  const bands = Array.from({ length: Math.ceil((FORE - 308.4) / 0.4) + 1 }, (_, k) => r3(Math.min(FORE, 308.4 + k * 0.4)));
  return [
    { id: 'ship-bow-red', ...hull(BED, WATER, LOOK.red) }, { id: 'ship-bow', ...hull(WATER, r2(TOP - 0.06), LOOK.hull) }, { id: 'ship-bow-deck', ...hull(r2(TOP - 0.06), TOP, LOOK.deck) },
    // what stops you and a shot: bands under the drawn deck, each as wide as its narrow end: wider, its corners were a ledge outside the bulwark
    ...ided('ship-bow-solid', bands.slice(1).map((z, k) => { const h = Math.max(0.3, half(bands[k])); return box(MID - h, bands[k], MID + h, z, BED, r2(TOP - 0.005), LOOK.hull, { invisible: true, stopsShots: true }); })),
    ...ided('ship-bulwark', CURVE.slice(1).map((p, k) => { const q = CURVE[k], y = TOP + 1.1; return along([q[0], y - 0.55, q[1]], [p[0], y - 0.55, p[1]], 0.16, 1.1, LOOK.hull, { collide: true }); })),
  ];
}

/** One flight of stairs in a rectangle, rising the way `up` says; thick: solid to the ground when null. */
const UP = { n: 180, s: 0, e: 90, w: 270 };
function flight(id, [x0, z0, x1, z1], y, rise, up, color, thickness) {
  const ew = up === 'e' || up === 'w';
  return { type: 'stairs', id, color, pos: [r3((x0 + x1) / 2), y, r3((z0 + z1) / 2)], ...(UP[up] && { yaw: UP[up] }), size: ew ? [r3(z1 - z0), r2(rise), r3(x1 - x0)] : [r3(x1 - x0), r2(rise), r3(z1 - z0)], ...(thickness && { thickness }) };
}

/** Where the first bay's containers start behind the companion. */
const LOCKER = [588];
const PIT = [W + T, HN + T, WELL[2] - T, WELL[3]];
/** The U stair, twice over: up its east lane to the north landing, back down its west lane to the hall. */
function uStair() {
  const [a, b, c, d] = PIT, mid = r3((a + c) / 2), land = b + 1.5;
  const storey = (n, y, top) => {
    const half = r2((top - y) / 2), thin = n > 1 ? 0.25 : null;
    return [
      flight(`ship-stair-${n}-up`, [mid + T, land, c, d], y, half, 'n', LOOK.stair, thin), flight(`ship-stair-${n}-back`, [a, land, mid - T, d], r2(y + half), half, 's', LOOK.stair, thin),
      { id: `ship-stair-${n}-landing`, ...box(a, b, c, land, thin ? r2(y + half - SLAB) : y, r2(y + half), LOOK.stair) },
    ];
  };
  return [
    ...storey(1, V, TOP), ...storey(2, TOP, COMMAND), { id: 'ship-stair-under', ...box(a, land, mid - T, d, V, r2(V + (TOP - V) / 2), LOOK.hold) },
    { id: 'ship-stair-divider', ...box(mid - T, land, mid + T, d, V, COMMAND + 1.05, LOOK.inside) },
    // open to the lobby at the foot; at the head, the drop back down the up lane
    ...railing('ship-stair-rail-up', [c + WELL_LIP, d - WELL_LIP], [c + WELL_LIP, land + WELL_LIP], V, LOOK.steel, r2(V + (TOP - V) / 2)), ...railing('ship-stair-rail-landing', [c + WELL_LIP, land - WELL_LIP], [c + WELL_LIP, b + WELL_LIP], r2(V + (TOP - V) / 2), LOOK.steel),
    ...railing('ship-stair-rail-head', [mid + T + WELL_LIP, d + WELL_LIP], [c - WELL_LIP, d + WELL_LIP], COMMAND, LOOK.steel),
  ];
}

function decks() {
  const body = [W - T, FORE, E + T, STERN + T], cutC = COMPANION, house = [W + T, HN + T, E - T, HS - T], out = [W - T - 0.25, HN - T - 0.25, E + T + 0.25, HS + T + 0.25];
  return [
    { id: 'ship-body-red', ...box(...body, BED, WATER, LOOK.red) }, { id: 'ship-body', ...box(...body, WATER, V - SLAB, LOOK.hull) },
    ...ided('ship-vehicle-deck', union([[body[0], body[1], body[2], HN]], [], V - SLAB, V, LOOK.plate)), ...ided('ship-lower-floor', union([[body[0], HN, body[2], body[3]]], [], V - SLAB, V, LOOK.floor)),
    ...ided('ship-top-deck', union([body], [cutC, [W + T, HN, E - T, HS]], TOP - SLAB, TOP, LOOK.deck)), ...ided('ship-crew-floor', union([[W + T, HN, E - T, HS]], [PIT], TOP - SLAB, TOP, LOOK.floor)),
    ...ided('ship-command-floor', union([house], [PIT], COMMAND - SLAB, COMMAND, LOOK.floor)),
    ...ided('ship-house-roof', union([out], [], ROOF, ROOF + 0.25, LOOK.roof)),
  ];
}

/** Her side's plating: a wall is one color through, so the navy is drawn over its outside, round the ramp's door and the side door. */
function plating() {
  const w = [W - T - 0.03, W - T], y0 = V - SLAB, y1 = TOP - 0.02, P = (z0, z1, a, b, x = w) => drawn(x[0], z0, x[1], z1, a, b, LOOK.hull);
  const [r0, r1, d0, d1] = [RAMP[1], RAMP[3], 382.2, 383.8], end = STERN + T + 0.03;
  return ided('ship-plating', [P(FORE, r0, y0, y1), P(r1, d0, y0, y1), P(d1, end, y0, y1), P(r0, r1, V + 4.2, y1), P(d0, d1, V + 2.3, y1), P(FORE, end, y0, y1, [E + T, E + T + 0.03]), drawn(W - T, STERN + T, E + T, end, y0, y1, LOOK.hull)]);
}

function walls() {
  const under = TOP - SLAB, low = COMMAND - SLAB, HALL = 345, body = [W, BOW, E, STERN];
  const v = ways('ship-1', FLOORS.vehicle, V, (d) => (d.w > 2 ? 4.2 : 2.3)), t = ways('ship-2', FLOORS.top, TOP), c = ways('ship-3', FLOORS.command, COMMAND);
  const hullSegs = outline(body, V, under), cross = [seg('x', HALL, W, E, V, under), seg('x', HN, W, E, V, under), seg('x', 387.5, W, 585, V, under), seg('x', 387.5, 585, E, V, under), seg('z', 585, HN, 387.5, V, under), seg('z', 585, 387.5, STERN, V, under)];
  const crew = [...outline(HOUSE, TOP, COMMAND), seg('z', 583, HN, WELL[3], TOP, low), seg('z', 583, 382, 386.5, TOP, low), seg('z', 583, 386.5, HS, TOP, low), seg('x', 382, W, 583, TOP, low), seg('x', 386.5, W, 583, TOP, low), seg('z', 585.6, HN, 381, TOP, low), seg('z', 585.6, 381, HS, TOP, low), seg('x', 381, 585.6, E, TOP, low)];
  const command = [...outline(HOUSE, COMMAND, ROOF), seg('z', 583, HN, 380, COMMAND, ROOF), seg('x', 380, 583, E, COMMAND, ROOF), seg('z', 585.6, 380, HS, COMMAND, ROOF), seg('x', 384, W, 583, COMMAND, ROOF), seg('z', 583, 384, HS, COMMAND, ROOF)];
  const wall = (rooms, segs, openings, inside, outside) => roomWalls({ rooms, segs, openings, inside, outside });
  return [
    ...ided('ship-wall-1', wall([{ r: body, yb: V, yt: under }], [...hullSegs, ...cross], v.openings, LOOK.hold, LOOK.hold)), ...plating(),
    ...ided('ship-wall-2', wall([{ r: HOUSE, yb: TOP, yt: COMMAND }], crew, t.openings, LOOK.inside, LOOK.house)),
    ...ided('ship-wall-3', wall([{ r: HOUSE, yb: COMMAND, yt: ROOF }], command, c.openings, LOOK.inside, LOOK.house)),
    ...v.doors, ...t.doors, ...c.doors,
  ];
}

/** The companion: a stair up the deck's fore end, its opening housed on the top deck, open to the east. */
function companion() {
  const [x0, z0, x1, z1] = COMPANION, w = 0.12, high = TOP + 2.3, rise = TOP - V, stop = 0.68;
  return [
    flight('ship-companion', COMPANION, V, rise, 'e', LOOK.stair), { id: 'ship-companion-side', ...box(x0, FORE + 0.2, x1, z0, V, TOP - SLAB, LOOK.hold) },
    ...railing('ship-companion-rail', [x0 + 0.1, z1 + WELL_LIP], [x0 + (x1 - x0) * stop, z1 + WELL_LIP], V, LOOK.steel, r2(V + rise * stop)),
    // the slot between it and the containers behind, plated shut: a locker for the lashing gear
    { id: 'ship-companion-locker', ...box(LOCKER[0], z1 + w, x1, 320.52, TOP, r2(TOP + 2.2), LOOK.house) },
    ...ided('ship-companion-house', [box(x0 - w, z0 - w, x1, z0, TOP, high, LOOK.house), box(x0 - w, z1, x1, z1 + w, TOP, high, LOOK.house), box(x0 - w, z0, x0, z1, TOP, high, LOOK.house), box(x0 - 0.3, z0 - 0.3, x1 + 0.35, z1 + 0.3, high, high + 0.1, LOOK.roof)]),
  ];
}

function outside() {
  const rail = (id, a, b, y, y1) => railing(`ship-rail-${id}`, a, b, y, LOOK.white, y1), n = r3(W - T + WELL_LIP), e = r3(E + T - WELL_LIP), st = r3(STERN + T - WELL_LIP);
  const [[gx0, gz0, gx1, gz1], [lx0, lz0, lx1, lz1]] = GANGWAY, [ax0, az0, ax1, az1] = AFT_STAIR, [bx0, , bx1, bz1] = AFT_LANDING, bz0 = HS + T;
  const [rx0, rz0, , rz1] = RAMP, lip = W - T;
  const post = (x, z, y0, y1) => box(x - 0.07, z - 0.07, x + 0.07, z + 0.07, y0, y1, LOOK.steel);
  return [
    // the deck's rails, open so nobody holds the quay from behind them
    ...rail('w-fore', [n, BOW + 0.1], [n, lz0], TOP), ...rail('w-aft', [n, lz1], [n, HN - 0.2], TOP), ...rail('e', [e, BOW + 0.1], [e, HN - 0.2], TOP),
    ...rail('stern-w', [n, HS + 0.2], [n, st], TOP), ...rail('stern', [n + 0.1, st], [e - 0.1, st], TOP), ...rail('stern-e', [e, HS + 0.2], [e, st], TOP),
    // the house stands to the ship's side: nobody climbs out of its windows onto the plating's edge (a shot passes)
    ...ided('ship-house-side', [[W - T - 0.04, W - T + 0.02], [E + T - 0.02, E + T + 0.04]].map(([a, b]) => box(a, HN - T, b, HS + T, TOP - 0.5, ROOF, LOOK.house, { invisible: true }))),
    // the ramp, down on the quay, its hinge and chains
    { id: 'ship-ramp', ...along([rx0, PAVE + 0.08, (rz0 + rz1) / 2], [lip, V - 0.06, (rz0 + rz1) / 2], r2(rz1 - rz0 - 0.1), 0.12, LOOK.steel, { collide: true }) },
    ...ided('ship-ramp-chain', [rz0 + 0.12, rz1 - 0.12].map((z) => along([rx0 + 1.4, PAVE + 0.1, z], [lip, 4.75, z], 0.07, 0.07, LOOK.white))),
    // the gangplank to the side door
    { id: 'ship-plank', ...along([574, PAVE + 0.07, 383], [lip, V - 0.05, 383], 1.6, 0.1, LOOK.steel, { collide: true }) },
    // the gangway: up along the ship, then across
    flight('ship-gangway', [gx0, gz0, gx1, gz1], PAVE, r2(TOP - PAVE), 'n', LOOK.steel, 0.25), { id: 'ship-gangway-landing', ...box(lx0, lz0, lip, lz1, TOP - 0.15, TOP, LOOK.steel) },
    ...ided('ship-gangway-post', [[lx0 + 0.1, lz0 + 0.1], [gx1 - 0.1, lz0 + 0.1], [lx0 + 0.1, lz1 - 0.1], [gx1 - 0.1, lz1 - 0.1]].map(([x, z]) => post(x, z, PAVE, TOP - 0.15))),
    ...rail('gang-w', [gx0 + WELL_LIP, gz1 - 0.1], [gx0 + WELL_LIP, gz0 + 0.1], PAVE, TOP), ...rail('gang-e', [gx1 - WELL_LIP, gz1 - 0.1], [gx1 - WELL_LIP, gz0 + 0.1], PAVE, TOP),
    ...rail('gang-top-n', [lx0 + WELL_LIP, lz0 + WELL_LIP], [lip - WELL_LIP, lz0 + WELL_LIP], TOP), ...rail('gang-top-w', [lx0 + WELL_LIP, lz0 + 0.15], [lx0 + WELL_LIP, lz1 - WELL_LIP], TOP), ...rail('gang-top-s', [gx1 + WELL_LIP, lz1 - WELL_LIP], [lip - WELL_LIP, lz1 - WELL_LIP], TOP),
    // the steel stair behind the house, to the command floor's back door
    flight('ship-aft-stair', [ax0, az0, ax1, az1], TOP, COMMAND - TOP, 'w', LOOK.steel, 0.25), { id: 'ship-aft-landing', ...box(bx0, bz0, bx1, bz1, COMMAND - 0.15, COMMAND, LOOK.steel) },
    ...ided('ship-aft-post', [[bx0 + 0.1, bz1 - 0.1], [bx1 - 0.1, bz1 - 0.1]].map(([x, z]) => post(x, z, TOP, COMMAND - 0.15))),
    ...rail('aft-w', [bx0 + WELL_LIP, bz0 + WELL_LIP], [bx0 + WELL_LIP, bz1 - WELL_LIP], COMMAND), ...rail('aft-s', [bx0 + 0.15, bz1 - WELL_LIP], [bx1, bz1 - WELL_LIP], COMMAND), ...rail('aft-e', [bx1 - WELL_LIP, bz0 + WELL_LIP], [bx1 - WELL_LIP, az0 - WELL_LIP], COMMAND),
    ...rail('aft-down-n', [ax1 - 0.1, az0 + WELL_LIP], [ax0 + 0.1, az0 + WELL_LIP], TOP, COMMAND), ...rail('aft-down-s', [ax1 - 0.1, az1 - WELL_LIP], [ax0 + 0.1, az1 - WELL_LIP], TOP, COMMAND),
    { id: 'ship-boot-line', ...drawn(W - T - 0.02, FORE, W - T, STERN, WATER - 0.12, WATER + 0.02, LOOK.white) },
  ];
}

/** The zone that is the Captain's ground: the ship's outline. */
export const SHIP_GROUND = 'blackwater-ship';
export const shipZone = () => ({ id: SHIP_GROUND, name: 'The ship', points: [[W, BOW], [581, 312], [MID, STEM], [593, 312], [E, BOW], [E, STERN], [W, STERN]] });
/** The Captain on his round, floor by floor and back (docs/features/bosses/captain.md); `ground` is the quay's height. */
export function captain(ground) {
  const y = { vehicle: V, top: TOP, command: COMMAND };
  const at = (key, k, wait) => { const [x, z] = PATROL[key][k], pos = [x, r2(ground + y[key]), z]; return wait ? { pos, wait, radius: 1 } : pos; };
  const start = at('command', 1);
  return [
    { type: 'patrol', id: 'cm-hb-captain', points: [at('command', 6, 4), at('command', 3, 4), at('command', 1), at('top', 0), at('top', 3, 4), at('top', 6, 3), at('vehicle', 0), at('vehicle', 1), at('vehicle', 2), at('vehicle', 3), at('vehicle', 4, 4), at('vehicle', 5), at('vehicle', 6, 4)] },
    { type: 'enemySpawn', id: 'cm-hb-boss-captain', pos: start, yaw: 0, enemy: 'captain', patrol: 'cm-hb-captain', ground: SHIP_GROUND },
  ];
}

export const shipBones = () => [...decks(), ...bow(), ...walls(), ...uStair(), ...companion(), ...outside()];
