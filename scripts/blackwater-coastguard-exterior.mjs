// The coast guard station's outsides (HB-2, after the bones; docs/exteriors.md), dressed from the
// walls blackwater-coastguard.mjs built. Used by gen-blackwater.mjs; y 0 the buildings' floor.
//
// - The livery is the service's own, as Port's station has it: white walls on a navy base, the
//   slanted orange and navy stripe, COAST GUARD in navy.
// - Operations: a flat roof behind a parapet, its cooling plant and aerials up there. No lookout on
//   it: the watch room is the lookout, and a cabin nobody can enter would only look like one.
// - The hangar: a long gable roof, ribbed walls, RESCUE over its mouth, the shops under a lean-to
//   roof, a windsock at its gable. Inside, over head height: the trusses and a hoist.
// - The crew block: low, a parapet, the kitchen's flues, a name over each door from the court.
import { coastguardBones, COURT, CREW_TOP, DOOR_TOP, grow, HALL_TOP, LOOK, LOW, OPS_TOP } from './blackwater-coastguard.mjs';
import { CREW, FLOOR, HANGAR, MOUTH, OPS } from './blackwater-coastguard-plan.mjs';
import { cornersOf, dresser } from './mapkit/cladding.mjs';
import { along, box, drawn, r2, r3 } from './mapkit/nodes.mjs';
import { union } from './mapkit/rooms.mjs';

export const LIVERY = { navy: '#24324a', orange: '#d9582b', white: '#e6e6e0', trim: '#8d9296', roof: '#5f686d', plant: '#9aa1a3', dark: '#3a4147' };
const C = LIVERY, T = 0.1, SHOPS = 70;

/** A solid with one profile all along x ([z, y] corners) or z ([x, y] corners). */
const prism = (axis, a, b, profile, color) => {
  const m = (a + b) / 2, [p, q] = [profile[0][0], 0];
  return { type: 'hull', pos: axis === 'x' ? [r3(m), q, r3(p)] : [r3(p), q, r3(m)], points: [a, b].flatMap((v) => profile.map(([u, y]) => (axis === 'x' ? [r3(v - m), r3(y), r3(u - p)] : [r3(u - p), r3(y), r3(v - m)]))), color };
};
const near = (a, b) => Math.abs(a - b) < 0.05;
/** Whether a face lies on a building's outline. */
const on = (f, [a, b, c, d]) => (f.alongZ ? (near(f.c, a) && f.s < 0) || (near(f.c, c) && f.s > 0) : (near(f.c, b) && f.s < 0) || (near(f.c, d) && f.s > 0));

/** The stripe on a face: an orange bar and a thin navy one, both leaning toward +x or +z. */
function stripe(D, f, u, y0, y1, lean) {
  const n = f.c + f.s * T, [n0, n1] = f.s > 0 ? [n, n + 0.05] : [n - 0.05, n];
  for (const [du, w, color] of [[0, 1.5, C.orange], [1.2, 0.4, C.navy]]) {
    const a = u + du - w / 2;
    D.put(f.alongZ ? drawn(n0, a, n1, a + w, y0, y1, color, { lean: [0, lean] }) : drawn(a, n0, a + w, n1, y0, y1, color, { lean: [lean, 0] }), 'stripe');
  }
}
/** What every building's outside faces share: the base, frames, bars and canopies. */
function dress(D, rect) {
  const mine = D.faces.filter((f) => on(f, rect));
  for (const f of mine) {
    if (f.yb < 0.1) D.cover(f, 0, 0.6, 0.04, C.navy, 'base');
    D.trims(f, { color: C.trim, w: 0.1, p: 0.06 });
    D.bars(f, { color: C.trim, pane: 1.5, cross: false });
    for (const o of f.ops) if (o.door && o.w < 3) D.skin(f, o.a - 0.3, o.b + 0.3, o.top + 0.15, o.top + 0.27, 0.8, C.navy, 'canopy');
  }
  return mine;
}
function parapet(D, rect, y, h) {
  const out = grow(rect, 0.3), hole = grow(rect, 0.05);
  union([out], [hole], y, r2(y + h), C.white).forEach((b) => D.put(b, 'parapet'));
  union([out], [hole], r2(y + h), r2(y + h + 0.09), C.navy, { collide: false }).forEach((b) => D.put(b, 'coping'));
}
/** A cooling unit on a roof: a box on feet, a grille on its long sides, its fan on top. */
function cooler(D, x, z, y) {
  D.put(box(x - 1, z - 0.6, x + 1, z + 0.6, r2(y + 0.15), r2(y + 1.15), C.plant), 'cooler');
  for (const s of [-0.7, 0.7]) D.put(box(x + s - 0.1, z - 0.6, x + s + 0.1, z + 0.6, y, r2(y + 0.15), C.dark), 'cooler');
  for (const s of [-1, 1]) D.put(drawn(x - 0.8, s < 0 ? z - 0.63 : z + 0.6, x + 0.8, s < 0 ? z - 0.6 : z + 0.63, r2(y + 0.35), r2(y + 0.95), C.dark), 'cooler');
  D.put({ type: 'cylinder', pos: [x, r2(y + 1.15), z], radius: 0.45, height: 0.12, color: C.dark, sides: 10 }, 'cooler');
}
const flue = (D, x, z, y, h, r = 0.18) => D.put({ type: 'cylinder', pos: [x, y, z], radius: r, height: h, color: C.trim, sides: 8 }, 'flue');

function operations(bones) {
  const D = dresser({ id: 'cg-ops', nodes: bones, rooms: [{ r: OPS, yb: 0, yt: OPS_TOP }], colors: [LOOK.outside] });
  for (const f of dress(D, OPS)) if (f.yb < 0.1) D.skin(f, f.a, f.b, FLOOR - 0.2, FLOOR, 0.07, C.trim, 'band');
  D.corners(cornersOf(OPS), 0.6, OPS_TOP, C.white);
  const [east, north, south] = [D.face('+x', 5, OPS[2]), D.face('-z', 5, OPS[1]), D.face('+z', 5, OPS[3])];
  // the name and the stripe toward the pad, and out over the bluff
  D.letters(east, 'COAST GUARD', 56.9, 5, 0.17, C.navy); stripe(D, east, 49.4, 0.62, OPS_TOP, 1.6);
  D.letters(north, 'COAST GUARD', 74, 5, 0.17, C.navy); stripe(D, north, 79.4, 0.62, OPS_TOP, 1.6);
  D.letters(south, 'OPERATIONS', 93, 5, 0.15, C.navy);
  const top = r2(OPS_TOP + 0.3);
  parapet(D, OPS, top, 0.7);
  cooler(D, 72, 51.5, top); cooler(D, 75.4, 51.5, top); // over the radar plant's racks
  // the radio room's aerials
  for (const [x, z, h] of [[91, 57, 5], [94, 57, 3.6], [96.4, 59.6, 4.4]]) D.put(drawn(x - 0.05, z - 0.05, x + 0.05, z + 0.05, top, r2(top + h), C.trim), 'aerial');
  D.put(drawn(90.2, 56.96, 91.8, 57.04, top + 3.6, top + 3.68, C.trim), 'aerial'); D.put(drawn(90.5, 56.96, 91.5, 57.04, top + 4.3, top + 4.38, C.trim), 'aerial');
  return D.out;
}

function crewBlock(bones) {
  const D = dresser({ id: 'cg-crew', nodes: bones, rooms: [{ r: CREW, yb: 0, yt: CREW_TOP }], colors: [LOOK.outside] });
  dress(D, CREW);
  D.corners(cornersOf(CREW), 0.6, CREW_TOP, C.white);
  const west = D.face('-x', 1, CREW[0]), top = r2(CREW_TOP + 0.3);
  for (const [text, z] of [['CREW', 61.5], ['MESS', 73], ['SICK BAY', 57]]) D.letters(west, text, z, 2.72, 0.09, C.navy);
  stripe(D, west, 49.6, 0.62, CREW_TOP, 0.75); stripe(D, D.face('+x', 1, CREW[2]), 66, 0.62, CREW_TOP, 0.75);
  parapet(D, CREW, top, 0.45);
  flue(D, 139, 75, top, 1.3); flue(D, 140.4, 75, top, 1.7, 0.24); flue(D, 134.4, 49.4, top, 0.8); cooler(D, 142.4, 54, top);
  return D.out;
}

function hangar(bones) {
  const [a, b, c, d] = HANGAR, m = (b + d) / 2, hall = [SHOPS, b, c, d];
  const D = dresser({ id: 'cg-hangar', nodes: bones, rooms: [{ r: [a, b, SHOPS, d], yb: 0, yt: LOW }, { r: hall, yb: 0, yt: HALL_TOP }], colors: [LOOK.outside] });
  const { put } = D;
  for (const f of dress(D, HANGAR)) D.ribs(f, f.yb < 0.1 ? 0.6 : f.yb, f.yt, { step: 1.6, w: 0.08, p: 0.035, color: C.white, clear: 0.15, grid: true });
  D.corners(cornersOf(HANGAR).filter(([x]) => x === c), 0.6, HALL_TOP, C.white);
  const front = D.face('+x', 6.5, c);
  D.sign(front, 'RESCUE', (MOUTH[0] + MOUTH[2]) / 2, 6.35, 0.22, { board: C.white, color: C.orange, p: 0.07, pad: 0.2 });
  // the roof: white gable ends, a sheet down each side, a ridge
  const y = r2(HALL_TOP + 0.35), rise = 2.8, [x0, x1, z0, z1] = [SHOPS - T, c + T, b - T, d + T], t = rise / (m - z0), eave = 0.55;
  put(prism('x', x0, x1, [[z0, y], [z1, y], [m, y + rise]], C.white), 'gable');
  for (const s of [-1, 1]) {
    const e = s < 0 ? z0 - eave : z1 + eave, low = y - eave * t;
    put(prism('x', x0 - 0.4, x1 + 0.5, [[e, low + 0.03], [e, low + 0.18], [m, y + rise + 0.18], [m, y + rise + 0.03]], C.roof), 'roof');
  }
  for (const x of [76, 81, 86]) put(box(x - 0.6, m - 0.5, x + 0.6, m + 0.5, y + rise - 0.1, y + rise + 0.65, C.plant), 'vent');
  // a louver in the gable end toward the pad
  put(drawn(x1, m - 1.2, x1 + 0.05, m + 1.2, y + 0.7, y + 1.7, C.trim), 'louver');
  for (let i = 0; i < 4; i++) put(drawn(x1 + 0.05, m - 1.1, x1 + 0.08, m + 1.1, r2(y + 0.8 + i * 0.22), r2(y + 0.9 + i * 0.22), C.dark), 'louver');
  // the shops' lean-to roof, up against the hall, its cheeks closed
  const low = r2(LOW + 0.3), w = SHOPS - T;
  put(prism('z', b - T, d + T, [[a - T, low], [w, low], [w, low + 1.2]], C.white), 'cheek');
  put(prism('z', b - 0.4, d + 0.4, [[a - 0.45, low - 0.04], [a - 0.45, low + 0.1], [w, low + 1.38], [w, low + 1.24]], C.roof), 'lean-to');
  // the door leaves: ribs and a navy foot on the one you see
  const leaf = c + T + 0.35, [z2, z3] = [MOUTH[1] - 0.1, MOUTH[2] + 0.1];
  for (let i = 0; i < 6; i++) { const z = z2 + ((i + 0.5) * (z3 - z2)) / 6; put(drawn(leaf, z - 0.05, leaf + 0.04, z + 0.05, 0.9, DOOR_TOP, C.trim), 'leaf'); }
  put(drawn(leaf, z2, leaf + 0.05, z3, COURT + 0.02, 0.9, C.navy), 'leaf');
  // the windsock, on a pole at the front gable's foot
  const [px, pz, py] = [c - 0.6, d - 1.2, y];
  put(drawn(px - 0.06, pz - 0.06, px + 0.06, pz + 0.06, py, py + 4.4, C.trim), 'windsock');
  for (const [k, color] of [C.orange, C.white, C.orange, C.white].entries()) put(along([px + 0.06 + k * 0.5, py + 4.2 - k * 0.09, pz], [px + 0.56 + k * 0.5, py + 4.11 - k * 0.09, pz], 0.5 - k * 0.08, 0.5 - k * 0.08, color), 'windsock');

  // inside, over head height: the trusses, and a hoist on its beam over the helicopter's engine
  for (const x of [74.5, 79.5, 84.5, 89.5]) put(box(x - 0.1, b + T, x + 0.1, d - T, 7.55, HALL_TOP, LOOK.steel), 'truss');
  put(box(SHOPS + 0.3, 85.98, c - 0.4, 86.22, 7.2, 7.55, C.orange), 'hoist');
  put(box(81.4, 85.85, 82, 86.35, 6.8, 7.2, LOOK.steel), 'hoist'); put(drawn(81.68, 86.08, 81.72, 86.12, 5, 6.8, LOOK.steel), 'hoist'); put(drawn(81.6, 86, 81.8, 86.2, 4.75, 5, C.orange), 'hoist');
  return D.out;
}

export function coastguardExterior(bones = coastguardBones()) {
  return [...operations(bones), ...crewBlock(bones), ...hangar(bones)];
}
