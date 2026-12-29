// Blackwater's rail tunnel (HB-2, m5), built from its plan (blackwater-tunnel-plan.mjs), used by
// gen-blackwater.mjs in map meters, heights too. The line itself is laid by the plan's tracks. It builds:
// - The bore between its two portals, refuges let into its walls, its cable run, dead lamps and
//   distance plates over head height.
// - The pump and relay room off its south side, and the stair up out of it.
// - The ventilation house on the shelf over the stair's head: brick, no windows, so nobody holds
//   the shelf from inside it.
// The terrain is open over the bore, the room and the stair (tunnelStairCells, and gen-blackwater's own
// for the first two), and roofed just over the shelf. Its loot is blackwater-loot.mjs. Not yet: light.
import { BORE, FLOORS, HOUSE, LOW, PIECES, REFUGE, ROOM, SHELF, STAIR, WALL, WAY_IN, WELL } from './blackwater-tunnel-plan.mjs';
import { piece, settle } from './blackwater-dorms-interior.mjs';
import { cornersOf, dresser } from './mapkit/cladding.mjs';
import { paint } from './mapkit/lettering.mjs';
import { box, drawn, prefab, r2, r3 } from './mapkit/nodes.mjs';
import { railing, WELL_LIP } from './mapkit/railing.mjs';
import { roomWalls, union } from './mapkit/rooms.mjs';

const C = { concrete: '#9a978d', lining: '#8d8a80', rib: '#7d7a71', floor: '#8b887e', steel: '#4a5056', cable: '#26282a', lamp: '#c9c6b4', plate: '#d8d3c2', word: '#26282a', band: '#c9a63f', stair: '#98958b', brick: '#8a5644', stone: '#b3ab98', roof: '#565d63', inside: '#b3b0a4', door: '#3f4b46', dark: '#2b2f31', louver: '#59646a' };
const FOOT = r2(LOW - 0.2), CEIL = r2(LOW + 4.48), LID = r2(CEIL + 0.6), PORTAL = 2, WING = 14, OVER = 2.5; // the roof reaches just past the opened ground
const F = r2(SHELF + 0.14), TOP = r2(F + 3), UNDER = r2(F - 0.5), T = 0.1;
const [X0, Z0, X1, Z1] = BORE, [W0, W1] = [X0 + PORTAL, X1 - PORTAL], MID = (Z0 + Z1) / 2, HIGH = 2.2;
const [SA, SB, SC, SD] = STAIR.rect;
const grow = ([a, b, c, d], by) => [a - by, b - by, c + by, d + by];
const ided = (id, nodes) => nodes.map((n, k) => ({ id: `${id}-${k + 1}`, ...n }));

/** The bore's wall on one side, its refuges let into it and, on the south, the way into the room. */
function side(which) {
  const n = which === 'n', [near, far] = n ? [Z0, Z0 - WALL] : [Z1, Z1 + WALL], at = (d) => (n ? near - d : near + d);
  const wall = (x0, x1, d0, d1, y0, y1) => { const [p, q] = [at(d0), at(d1)].sort((a, b) => a - b); return box(x0, p, x1, q, y0, y1, C.concrete); };
  const cuts = [...REFUGE.at.filter(([s]) => s === which).map(([, x]) => [x - REFUGE.w / 2, x + REFUGE.w / 2, 'refuge']), ...(n ? [] : [[...WAY_IN, 'way']])].sort((a, b) => a[0] - b[0]);
  const out = []; let x = W0;
  for (const [a, b, kind] of cuts) {
    out.push(wall(x, a, 0, WALL, FOOT, CEIL));
    const h = kind === 'way' ? 2.6 : HIGH;
    out.push(wall(a, b, 0, WALL, LOW + h, CEIL));
    if (kind === 'refuge') { out.push(wall(a, b, REFUGE.deep, WALL, FOOT, LOW + h)); const [p, q] = [at(0), at(REFUGE.deep)].sort((u, v) => u - v); out.push(box(a, p, b, q, FOOT, LOW, C.floor)); }
    x = b;
  }
  out.push(wall(x, W1, 0, WALL, FOOT, CEIL));
  return ided(`tunnel-wall-${which}`, out);
}

function bore() {
  const n = [], add = (id, ...a) => n.push({ id: `tunnel-${id}`, ...box(...a) });
  add('floor-n', X0, Z0, X1, MID - 1.6, FOOT, LOW, C.floor); add('floor-s', X0, MID + 1.6, X1, Z1, FOOT, LOW, C.floor);
  n.push(...side('n'), ...side('s'));
  add('roof', W0, Z0 - OVER, W1, Z1 + OVER, CEIL, LID, C.concrete);
  for (const [end, x] of [['w', X0], ['e', W1]]) {
    add(`portal-${end}-lintel`, x, Z0, x + PORTAL, Z1, CEIL - 0.3, LID + 0.2, C.concrete);
    add(`portal-${end}-wing-n`, x, MID - WING, x + PORTAL, Z0, LOW - 0.5, LID + 0.2, C.concrete); add(`portal-${end}-wing-s`, x, Z1, x + PORTAL, MID + WING, LOW - 0.5, LID + 0.2, C.concrete);
  }
  return n;
}

/** The lining's joints, the cable run, the lamps and the plates: all drawn, flat to the wall or over head height. */
function fittings() {
  const n = [], clear = (s, x, w) => !REFUGE.at.some(([q, at]) => q === s && Math.abs(at - x) < REFUGE.w / 2 + w) && !(s === 's' && x > WAY_IN[0] - w && x < WAY_IN[1] + w);
  for (let x = W0 + 4, k = 1; x < W1; x += 6.5, k++) {
    for (const [s, a, b] of [['n', Z0, Z0 + 0.05], ['s', Z1 - 0.05, Z1]]) if (clear(s, x, 0.2)) n.push(drawn(x - 0.14, a, x + 0.14, b, LOW, CEIL, C.rib));
    n.push(drawn(x - 0.14, Z0 + 0.05, x + 0.14, Z1 - 0.05, CEIL - 0.05, CEIL, C.rib));
  }
  // cables on brackets down the north wall, a tray over them
  const y = LOW + 2.75;
  for (const [i, h] of [0, 0.16, 0.32].entries()) n.push(drawn(W0, Z0 + 0.06, W1, Z0 + 0.15, y + h, y + h + 0.08, i === 1 ? C.steel : C.cable));
  for (let x = W0 + 1.4; x < W1; x += 3.2) n.push(drawn(x - 0.03, Z0, x + 0.03, Z0 + 0.19, y - 0.06, y - 0.01, C.steel), drawn(x - 0.03, Z0 + 0.151, x + 0.03, Z0 + 0.19, y - 0.01, y + 0.46, C.steel));
  // lamps, all out, down the south wall, spaced to miss the pump room's sign
  for (let x = W0 + 5.5; x < W1; x += 7.5) n.push(drawn(x - 0.45, Z1 - 0.12, x + 0.45, Z1, LOW + 3, LOW + 3.14, C.steel), drawn(x - 0.4, Z1 - 0.14, x + 0.4, Z1 - 0.02, LOW + 2.92, LOW + 3, C.lamp));
  // a pale edge round each refuge, and the distance plates
  for (const [s, x] of REFUGE.at) { const h = REFUGE.w / 2, [a, b] = s === 'n' ? [Z0, Z0 + 0.03] : [Z1 - 0.03, Z1]; n.push(drawn(x - h - 0.12, a, x - h, b, LOW + 0.02, LOW + HIGH + 0.12, C.plate), drawn(x + h, a, x + h + 0.12, b, LOW + 0.02, LOW + HIGH + 0.12, C.plate), drawn(x - h, a, x + h, b, LOW + HIGH, LOW + HIGH + 0.12, C.plate)); }
  for (const [k, x] of [401, 421, 441].entries()) n.push(drawn(x - 0.32, Z0, x + 0.32, Z0 + 0.03, LOW + 1.75, LOW + 2.3, C.plate), ...paint(`${k + 1}`, { at: [x, LOW + 1.85, Z0 + 0.03], out: [0, 1], cell: 0.07, color: C.word, off: 0, depth: 0.012, fine: true }));
  const m = (WAY_IN[0] + WAY_IN[1]) / 2;
  n.push(drawn(m - 1.1, Z1 - 0.04, m + 1.1, Z1, LOW + 2.68, LOW + 3.1, C.band), ...paint('PUMP ROOM', { at: [m, LOW + 2.75, Z1 - 0.04], out: [0, -1], cell: 0.05, color: C.word, off: 0, depth: 0.012, fine: true }));
  return ided('tunnel-fit', n);
}

function room() {
  const [a, b, c, d] = ROOM, n = [], add = (id, ...q) => n.push({ id: `tunnel-room-${id}`, ...box(...q) });
  add('floor', a, b, c, d, FOOT, LOW, C.floor); add('sill', WAY_IN[0], Z1, WAY_IN[1], b, FOOT, LOW, C.floor);
  add('wall-w', a - WALL, b, a, d, FOOT, CEIL, C.lining); add('wall-back', a - WALL, d, c + WALL, d + WALL, FOOT, CEIL, C.lining);
  add('wall-e-1', c, b, c + WALL, SB, FOOT, CEIL, C.lining); add('wall-e-2', c, SD, c + WALL, d, FOOT, CEIL, C.lining);
  add('roof', a - WALL - 1, Z1 + OVER, c + WALL + 1, d + WALL + 1.3, CEIL, LID, C.concrete);
  // the stair's bay: its walls stand under the house's floor
  const end = SC + 0.6, w = 0.4, from = c + WALL;
  add('stair-floor', c, SB, SC, SD, FOOT, LOW, C.floor); add('stair-n', from, SB - w, end, SB, FOOT, UNDER, C.lining); add('stair-s', from, SD, end, SD + w, FOOT, UNDER, C.lining); add('stair-e', SC, SB, end, SD, FOOT, UNDER, C.lining);
  add('stair-roof', c + WALL + 1, Z1 + OVER, HOUSE[0] - T, d + WALL + 1.3, CEIL, LID, C.concrete); // right up to the house's west door
  // one flight, laid as two where it comes out from under the roof into the well, solid below
  const [bx, by] = [WELL[0], r3(LOW + ((F - LOW) * (WELL[0] - SA)) / (SC - SA))];
  for (const [k, x0, x1, y0, y1] of [[1, SA, bx, LOW, by], [2, bx, SC, by, F]]) n.push({ type: 'stairs', id: `tunnel-stair-${k}`, color: C.stair, pos: [r3((x0 + x1) / 2), y0, r3((SB + SD) / 2)], yaw: 90, size: [r2(SD - SB), r3(y1 - y0), r3(x1 - x0)] });
  add('stair-under', bx, SB, SC, SD, LOW, by, C.lining);
  const rail = (z) => ({ ...railing('q', [SA, z], [SC, z], LOW, C.steel, F).find((q) => q.id === 'q-top'), collide: false });
  n.push({ ...rail(SB + 0.08), id: 'tunnel-stair-rail-n' }, { ...rail(SD - 0.08), id: 'tunnel-stair-rail-s' });
  return n;
}

function ventHouse() {
  const [a, b, c, d] = HOUSE, openings = [], doors = [];
  for (const q of FLOORS.up.doors) {
    const [line, at] = q.axis === 'x' ? [q.z, q.x] : [q.x, q.z];
    openings.push({ axis: q.axis, c: line, at, w: q.w, y: F, h: 2.2 });
    doors.push({ type: 'door', pos: [q.x, F, q.z], ...(q.axis === 'z' && { yaw: 90 }), size: [r2(q.w - 0.04), 2.18], color: C.door });
  }
  const seg = (axis, line, p, q) => ({ axis, c: line, a: p, b: q, yb: F, yt: TOP });
  const bones = [
    ...ided('vent-floor', union([grow(HOUSE, T)], [WELL], UNDER, F, C.floor)),
    ...roomWalls({ rooms: [{ r: HOUSE, yb: F, yt: TOP }], segs: [seg('x', b, a, c), seg('x', d, a, c), seg('z', a, b, d), seg('z', c, b, d)], openings, inside: C.inside, outside: C.brick }), ...ided('vent-door', doors),
    ...railing('vent-rail-w', [WELL[0] - WELL_LIP, WELL[1] - 0.1], [WELL[0] - WELL_LIP, WELL[3] + WELL_LIP], F, C.steel), ...railing('vent-rail-s', [WELL[0], WELL[3] + WELL_LIP], [WELL[2], WELL[3] + WELL_LIP], F, C.steel),
    // the wall thickened along the stair, or a lip of floor beside it carries whoever hugs the wall down
    { id: 'vent-upstand', ...box(WELL[0], b + T, WELL[2], WELL[1] + 0.01, F, F + 1.1, C.stone) },
    ...ided('vent-step', [box(451.5, d + T, 453.3, d + 0.8, SHELF - 0.2, SHELF + 0.07, C.stone)]),
    ...ided('vent-roof', union([grow(HOUSE, 0.35)], [], TOP, TOP + 0.25, C.roof)),
  ];
  const D = dresser({ id: 'vent', nodes: bones, rooms: [{ r: HOUSE, yb: F, yt: TOP }], colors: [C.brick] });
  for (const f of D.faces) {
    D.cover(f, F, F + 0.4, 0.05, C.stone, 'base'); D.skin(f, f.a, f.b, TOP - 0.28, TOP, 0.06, C.stone, 'band'); D.trims(f, { color: C.stone, w: 0.14, p: 0.05 });
    // tall louvers between the doors, blind
    const n = f.b - f.a > 8 ? 3 : 2;
    for (let i = 0; i < n; i++) {
      const u = f.a + ((i + 0.5) * (f.b - f.a)) / n;
      if (f.ops.some((o) => o.a < u + 1 && o.b > u - 1)) continue;
      D.skin(f, u - 0.6, u + 0.6, F + 1.1, F + 2.4, 0.03, C.dark, 'louver');
      for (let k = 0; k < 5; k++) D.skin(f, u - 0.56, u + 0.56, r2(F + 1.16 + k * 0.25), r2(F + 1.32 + k * 0.25), 0.07, C.louver, 'louver');
    }
  }
  // each doorway's inner half lined: a reveal is one face from outdoors to in, and the bake lit its inside edge with the daylight past the shut door
  for (const q of FLOORS.up.doors) {
    const [line, at, s] = q.axis === 'x' ? [q.z, q.x, q.z === d ? -1 : 1] : [q.x, q.z, q.x === c ? -1 : 1];
    const [n0, n1] = [line + s * 0.03, line + s * (T + 0.01)].sort((p, o) => p - o);
    const lining = (u0, u1, y0, y1) => D.put(q.axis === 'x' ? box(u0, n0, u1, n1, y0, y1, C.steel) : box(n0, u0, n1, u1, y0, y1, C.steel), 'lining');
    lining(at - q.w / 2, at - q.w / 2 + 0.018, F, F + 2.182); lining(at + q.w / 2 - 0.018, at + q.w / 2, F, F + 2.182); lining(at - q.w / 2, at + q.w / 2, F + 2.182, F + 2.2);
  }
  D.corners(cornersOf(HOUSE), F + 0.4, TOP - 0.28, C.stone);
  // the shaft's cowl over the fan, the mark you see from the shelf
  const [x, z, y] = [448.6, 161.6, r2(TOP + 0.25)];
  D.put(box(x - 1.3, z - 0.7, x + 1.3, z + 0.7, y, y + 0.9, C.brick), 'cowl'); D.put(box(x - 1.5, z - 0.9, x + 1.5, z + 0.9, y + 1.35, y + 1.5, C.roof), 'cowl');
  for (const [p, q] of [[-1.2, -0.6], [1.08, -0.6], [-1.2, 0.48], [1.08, 0.48]]) D.put(box(x + p, z + q, x + p + 0.12, z + q + 0.12, y + 0.9, y + 1.35, C.steel), 'cowl');
  return [...bones, ...D.out];
}

const THING = { 'crossing timbers': 'crossing-timber-stack', 'loaded trolley': 'track-trolley-loaded', 'wagon, as now': 'boxcar-ajar', pump: 'pump-set', desk: 'ship-office-desk', fan: 'tunnel-fan', 'relay racks': 'relay-rack' };
const mid = ([a, b, c, d]) => [r2((a + c) / 2), r2((b + d) / 2)];
const cover = () => PIECES.map((t, k) => prefab(THING[t.name], ...mid(t.rect), { id: `tunnel-out-${k + 1}-${THING[t.name]}` }, LOW));
const inside = (key, y) => FLOORS[key].rooms.flatMap((r) => {
  const laid = r.things.map((t) => piece(THING[t.name], t.rect, r.rect, t.name === 'fan' ? { yaw: 0 } : {}));
  // the relay room's walls are a tunnel's: its plan is their inside
  if (key === 'up') settle(laid, r.rect);
  return laid.map((p, j) => prefab(p.id, r2(p.x), r2(p.z), { id: `tunnel-${key}-in-${j + 1}`, ...(p.yaw && { yaw: p.yaw }) }, y));
});

export const railTunnel = () => [...bore(), ...fittings(), ...room(), ...cover(), ...inside('low', LOW)];
export const tunnelVent = () => [...ventHouse(), ...inside('up', F)];
/** The terrain's cells opened for the stair, east of the room's own. */
export function tunnelStairCells(cell = 2) {
  const out = [];
  for (let j = 156 / cell; j < 160 / cell; j++) for (let i = 442 / cell; i < 450 / cell; i++) out.push([i, j]);
  return out;
}
