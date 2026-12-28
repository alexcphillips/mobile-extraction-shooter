// The cable landing station's outside (HB-2, after the bones; docs/exteriors.md), dressed from the
// walls blackwater-cable.mjs built. Used by gen-blackwater.mjs, in map meters.
//
// - A plain 1960s utility building: buff render between piers, teal bands, a flat roof behind a low
//   parapet, its name to the yard and to the cove. Below the yard it is bare board-marked concrete.
// - The racks' cooling plant stands on the roof over them, and their louvers are down the west wall.
import { CABLE_RECTS, cableBones, grow, LOOK, ROOF, UNDER } from './blackwater-cable.mjs';
import { HOUSE, LOW, STAIR, TOP, VAULT } from './blackwater-cable-plan.mjs';
import { cornersOf, dresser } from './mapkit/cladding.mjs';
import { box, drawn, r2 } from './mapkit/nodes.mjs';
import { union } from './mapkit/rooms.mjs';

export const LIVERY = { teal: '#2f5d62', pier: '#b9b19d', trim: '#8d9296', plant: '#9aa1a3', dark: '#3a4147', cap: '#a8a397', board: '#7f7c74', curtain: '#8a9094' };
const C = LIVERY;

function cooler(D, x, z, y) {
  D.put(box(x - 1, z - 0.6, x + 1, z + 0.6, r2(y + 0.15), r2(y + 1.15), C.plant), 'cooler');
  for (const s of [-0.7, 0.7]) D.put(box(x + s - 0.1, z - 0.6, x + s + 0.1, z + 0.6, y, r2(y + 0.15), C.dark), 'cooler');
  for (const s of [-1, 1]) D.put(drawn(x - 0.8, s < 0 ? z - 0.63 : z + 0.6, x + 0.8, s < 0 ? z - 0.6 : z + 0.63, r2(y + 0.35), r2(y + 0.95), C.dark), 'cooler');
  D.put({ type: 'cylinder', pos: [x, r2(y + 1.15), z], radius: 0.45, height: 0.12, color: C.dark, sides: 10 }, 'cooler');
}

function upper(bones) {
  const D = dresser({ id: 'cable-up', nodes: bones, rooms: [{ r: HOUSE, yb: TOP, yt: ROOF }], colors: [LOOK.outside] });
  for (const f of D.faces) {
    D.cover(f, TOP, TOP + 0.45, 0.04, C.teal, 'base');
    D.skin(f, f.a, f.b, ROOF - 0.35, ROOF, 0.05, C.teal, 'band');
    D.ribs(f, TOP + 0.45, ROOF - 0.35, { step: 3.3, w: 0.4, p: 0.09, color: C.pier, clear: 0.25 });
    D.trims(f, { color: C.trim, w: 0.1, p: 0.06 }); D.bars(f, { color: C.trim, pane: 1.1, cross: false });
    for (const o of f.ops) if (o.door) D.skin(f, o.a - 0.35, o.b + 0.35, o.top + 0.12, o.top + 0.24, 0.9, C.teal, 'canopy');
  }
  D.corners(cornersOf(HOUSE), TOP + 0.45, ROOF - 0.35, C.pier);
  const [north, south, west] = [D.face('-z', TOP + 1, HOUSE[1]), D.face('+z', TOP + 1, HOUSE[3]), D.face('-x', TOP + 1, HOUSE[0])];
  D.sign(north, 'CABLE STATION', 31, TOP + 1.35, 0.14, { board: C.teal, color: '#e3dcc6', p: 0.12, pad: 0.2 });
  D.sign(south, 'CABLE STATION', 31, TOP + 1.25, 0.16, { board: C.teal, color: '#e3dcc6', p: 0.12, pad: 0.2 });
  // the racks' louvers, high up the west wall
  for (const u of [300.6, 308]) {
    D.skin(west, u - 0.7, u + 0.7, TOP + 1.7, TOP + 2.5, 0.05, C.trim, 'louver');
    for (let i = 0; i < 4; i++) D.skin(west, u - 0.62, u + 0.62, r2(TOP + 1.77 + i * 0.18), r2(TOP + 1.85 + i * 0.18), 0.09, C.dark, 'louver');
  }
  const top = r2(ROOF + 0.3), out = grow(HOUSE, 0.3), hole = grow(HOUSE, 0.05);
  union([out], [hole], top, r2(top + 0.45), LOOK.outside).forEach((b) => D.put(b, 'parapet'));
  union([out], [hole], r2(top + 0.45), r2(top + 0.53), C.cap, { collide: false }).forEach((b) => D.put(b, 'coping'));
  cooler(D, 28.6, 301.6, top); cooler(D, 28.6, 306, top); cooler(D, 32.6, 301.6, top); // over the racks
  D.put({ type: 'cylinder', pos: [43, top, 307.6], radius: 0.2, height: 0.9, color: C.trim, sides: 8 }, 'flue'); // the battery room's vent
  return D.out;
}

/** Below the yard: board marks and piers on the concrete, and the vault's shutter run up. */
function lower(bones) {
  const D = dresser({ id: 'cable-low', nodes: bones, rooms: [VAULT, STAIR].map((r) => ({ r, yb: LOW, yt: UNDER })), colors: [LOOK.concrete] });
  const [x0, , x1, z1] = CABLE_RECTS[0], south = D.face('+z', LOW + 1, VAULT[3]);
  for (const y of [1.7, 2.4, 3.1]) for (const [a, b] of [[x0, 28.3], [31.7, 43.9]]) D.put(drawn(a, z1, b, z1 + 0.012, y, y + 0.03, C.board), 'board-mark');
  for (const x of [x0 + 0.35, 34, 38.6, 42.4, x1 - 0.35]) D.put(box(x - 0.3, z1, x + 0.3, z1 + 0.35, 0.96, UNDER - 0.2, C.board), 'buttress');
  for (const o of south.ops) if (o.w >= 3) D.shutter(south, o, { box: C.plant, curtain: C.curtain, drop: 0.25, h: 0.34 });
  D.trims(south, { color: C.trim, w: 0.12, p: 0.08 });
  return D.out;
}

export const cableExterior = (bones = cableBones()) => [...upper(bones), ...lower(bones)];
