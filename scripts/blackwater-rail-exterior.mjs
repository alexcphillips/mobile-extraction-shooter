// The rail depot's outsides (HB-2, after the bones; docs/exteriors.md), dressed from the walls
// blackwater-rail.mjs built. Used by gen-blackwater.mjs; y 0 the buildings' floor.
//
// - The engine shed: old brick under a long gable roof, a smoke vent down its ridge, brick piers
//   between tall steel windows, its road doors folded back, numbered 1 and 2.
// - The workshops: the same brick, lower: flat roofs behind parapets either side of the offices'
//   lean-to roof, the machine shop's chimney.
// - The signal box: painted boards on a brick base under its own small gable.
// - Inside the shed, over head height: roof trusses and the bridge crane that lifts the engines.
import { MID_TOP, LOW, LOOK, railBones, SIGNAL_TOP, signalBox, TOP } from './blackwater-rail.mjs';
import { RANGE, ROADS, SHED, SIGNAL, SIGNAL_FLOOR, WING } from './blackwater-rail-plan.mjs';
import { cornersOf, dresser } from './mapkit/cladding.mjs';
import { box, drawn, r2, r3 } from './mapkit/nodes.mjs';
import { union } from './mapkit/rooms.mjs';

const C = { pier: '#7d5141', stone: '#b5ab97', steel: '#3f4a4c', door: '#4a5a4a', roof: '#555b5e', ridge: '#474c4f', glass: '#8fa3a3', letter: '#e2dccb', board: '#34443f', cream: '#c9c0a4', trim: '#5d3a30', crane: '#b8923a' };
const [X0, Z0, X1, Z1] = SHED;
const T = 0.1, E = RANGE[2], N = RANGE[1], DECK = r2(TOP + 0.3);
const [M0, M1] = [535, 553];

/** A solid with one profile ([z, y] corners) all along x. */
const prism = (x0, x1, profile, color) => {
  const cx = (x0 + x1) / 2, cz = profile[0][0];
  return { type: 'hull', pos: [r3(cx), 0, r3(cz)], points: [x0, x1].flatMap((x) => profile.map(([z, y]) => [r3(x - cx), r3(y), r3(z - cz)])), color };
};
/** A gable over x0..x1, z0..z1 from `y`: the brick ends, and a sheet down each side. */
function gable(put, [x0, z0, x1, z1], y, rise, colors, eave = 0.4) {
  const m = (z0 + z1) / 2, t = rise / (m - z0);
  put(prism(x0, x1, [[z0, y], [z1, y], [m, y + rise]], colors.gable), 'gable');
  for (const s of [-1, 1]) {
    const edge = s < 0 ? z0 - eave : z1 + eave, low = y - eave * t;
    put(prism(x0 - 0.35, x1 + 0.35, [[edge, low + 0.03], [edge, low + 0.17], [m, y + rise + 0.17], [m, y + rise + 0.03]], colors.roof), 'roof');
  }
  return y + rise;
}

export function railExterior(bones = railBones()) {
  const rooms = [{ r: SHED, yb: 0, yt: TOP }, { r: [X0, N, E, Z0], yb: 0, yt: LOW }, { r: [M0, N, M1, Z0], yb: 0, yt: MID_TOP }, { r: WING, yb: 0, yt: LOW }];
  const D = dresser({ id: 'rail', nodes: bones, rooms, colors: [LOOK.outside] });
  const { put } = D;
  const near = (a, b) => Math.abs(a - b) < 0.05;
  for (const f of D.faces) {
    const outside = f.alongZ ? near(f.c, X0) || near(f.c, X1) || near(f.c, E) || near(f.c, WING[0]) : near(f.c, Z1) || near(f.c, N) || near(f.c, WING[1]) || (near(f.c, Z0) && f.a > X1 - 0.3);
    if (!outside) continue;
    const foot = f.yb < 0.1;
    if (foot) D.cover(f, 0, 0.6, 0.06, C.stone, 'base');
    D.trims(f, { color: C.stone, w: 0.18, p: 0.07 });
    D.bars(f, { color: C.steel, pane: 0.75 });
    if (foot) for (const o of f.ops) if (o.door && o.w < 2) D.skin(f, o.a - 0.3, o.b + 0.3, o.top + 0.3, o.top + 0.4, 1, C.steel, 'canopy');
    // piers up the shed's own walls, bay by bay, and a stone band under the eaves
    if (near(f.c, Z1) || (near(f.c, X1) && f.alongZ)) {
      if (foot) D.ribs(f, 0.6, f.yt, { step: f.alongZ ? 6.3 : 7.6, w: 0.6, p: 0.16, color: C.pier, clear: 0.2 });
    }
    if (f.yt > TOP - 0.1) D.skin(f, f.a, f.b, TOP - 0.45, TOP, 0.2, C.stone, 'band');
    else if (foot && f.yt < LOW + 0.1 && !near(f.c, Z1) && !(near(f.c, X0) && f.a > Z0 - 0.2)) D.skin(f, f.a, f.b, LOW - 0.35, LOW, 0.12, C.stone, 'band');
  }
  D.corners(cornersOf(SHED).filter(([, z]) => z === Z1), 0.6, TOP - 0.45, C.pier);

  // the shed's gable and the smoke vent down its ridge
  const ridge = gable(put, [X0 - T, Z0 - T, X1 + T, Z1 + T], DECK, 3.4, { gable: LOOK.outside, roof: C.roof });
  const m = (Z0 + Z1) / 2;
  put(box(527, m - 1.3, 555, m + 1.3, r2(ridge - 0.6), r2(ridge + 0.9), C.ridge), 'vent');
  for (const s of [-1, 1]) for (let i = 0; i < 9; i++) put(drawn(528 + i * 3, s < 0 ? m - 1.34 : m + 1.3, 530 + i * 3, s < 0 ? m - 1.3 : m + 1.34, r2(ridge + 0.1), r2(ridge + 0.65), C.glass), 'louver');
  gable(put, [526.9, m - 1.35, 555.1, m + 1.35], r2(ridge + 0.9), 0.5, { gable: C.ridge, roof: C.roof }, 0.35);
  // a round window's worth of louvers and the name, in each gable end
  for (const [dir, x] of [['-x', X0], ['+x', X1]]) {
    const s = dir[0] === '-' ? -1 : 1, face = x + s * T;
    const flat = (z0, z1, y0, y1, p, color) => put(drawn(...(s < 0 ? [face - p, z0, face, z1] : [face, z0, face + p, z1]), y0, y1, color), 'gable-trim');
    flat(m - 1, m + 1, 12.4, 13.7, 0.06, C.stone);
    for (let i = 0; i < 4; i++) flat(m - 0.8, m + 0.8, r2(12.55 + i * 0.28), r2(12.72 + i * 0.28), 0.1, C.steel);
  }
  // the offices' lean-to roof, its slope down to the yard; cheeks of brick
  const mid = r2(MID_TOP + 0.3);
  put(prism(M0 - 0.1, M1 + 0.1, [[N - 0.1, mid], [Z0 - 0.5, mid], [Z0 - 0.5, mid + 1.5]], LOOK.outside), 'cheek');
  put(prism(M0 - 0.35, M1 + 0.35, [[N - 0.5, mid - 0.03], [N - 0.5, mid + 0.12], [Z0 - 0.5, mid + 1.68], [Z0 - 0.5, mid + 1.53]], C.roof), 'lean-to');
  // parapets round the flat roofs
  const flat = r2(LOW + 0.3), up = r2(flat + 0.8);
  const parapet = (rects, holes) => {
    union(rects, holes, flat, up, LOOK.outside).forEach((b) => put(b, 'parapet'));
    union(rects, holes, up, r2(up + 0.12), C.stone, { collide: false }).forEach((b) => put(b, 'coping'));
  };
  parapet([[X0 - T, N - T, M0 - T, Z0 - 0.5]], [[X0 + 0.15, N + 0.15, M0, Z0]]);
  parapet([[M1 + T, N - T, E + T, Z0 - 0.5], [X1 + 0.5, Z0 - 0.5, E + T, Z0 + T], [WING[0] - T, WING[1] - T, E + T, N - T]], [[M1, N + 0.15, E - 0.15, Z0 - 0.15], [WING[0] + 0.15, WING[1] + 0.15, E - 0.15, N + 0.15]]);
  // the machine shop's chimney
  put(box(523, 133.6, 524.3, 134.9, flat, 15.4, C.pier), 'chimney');
  put(drawn(522.85, 133.45, 524.45, 135.05, 14.6, 15, C.stone), 'chimney');
  // the road doors, folded back against nothing: a leaf either side of each road, square to the wall
  for (const [k, z] of ROADS.entries()) {
    for (const s of [-1, 1]) {
      const at = z + s * 2.56;
      put(box(X0 - T - 2.45, at - 0.05, X0 - T - 0.02, at + 0.05, 0.03, 4.75, C.door), 'road-door');
      for (const y of [0.4, 2.3, 4.2]) put(drawn(X0 - T - 2.4, at - 0.09, X0 - T - 0.05, at + 0.09, y, r2(y + 0.16), C.steel), 'road-door');
    }
    D.sign(D.face('-x', 1, X0), String(k + 1), z, 5.3, 0.2, { board: C.board, color: C.letter, p: 0.14, pad: 0.24 });
  }
  D.sign(D.face('+z', 7, Z1), 'BLACKWATER LOCOMOTIVE WORKS', 541, 5.2, 0.17, { board: C.board, color: C.letter, p: 0.2, pad: 0.3 });
  D.sign(D.face('-z', 1, N), 'STORES', 552, 3.6, 0.1, { board: C.board, color: C.letter, p: 0.16, pad: 0.16 });
  D.sign(D.face('-z', 1, N), 'WAY OUT ONLY', 554.6, 3.1, 0.05, { board: C.board, color: C.letter, p: 0.16, pad: 0.1 }); // it opens from inside
  D.sign(D.face('-z', 1, N), 'MACHINE SHOP', 526, 4.15, 0.08, { board: C.board, color: C.letter, p: 0.16, pad: 0.14 });

  // inside, over the gallery's heads: trusses, the crane's rails and its bridge
  for (const x of [529.6, 537.2, 544.8, 552.4]) put(box(x - 0.12, Z0 + T, x + 0.12, Z1 - T, 10.45, TOP, LOOK.steel), 'truss');
  for (const z of [Z0 + 0.35, Z1 - 0.35]) put(box(X0 + 0.3, z - 0.18, X1 - 0.3, z + 0.18, 9.2, 9.5, LOOK.steel), 'crane-rail');
  for (const x of [547.6, 549]) put(box(x - 0.2, Z0 + 0.2, x + 0.2, Z1 - 0.2, 9.5, 10.2, C.crane), 'crane');
  put(box(547.4, 146.2, 549.2, 147.8, 10.2, 10.42, LOOK.steel), 'crane');
  for (const z of [146.8, 147.2]) put(drawn(548.28, z - 0.02, 548.32, z + 0.02, 6.5, 10.2, LOOK.steel), 'crane-rope');
  put(drawn(548.1, 146.7, 548.5, 147.3, 6, 6.5, C.crane), 'crane-hook');
  return D.out;
}

export function signalExterior(bones = signalBox()) {
  const r = SIGNAL[0].rect;
  const D = dresser({ id: 'signal', nodes: bones, rooms: [{ r, yb: 0, yt: SIGNAL_TOP }], colors: [LOOK.signal] });
  for (const f of D.faces) {
    if (f.yb < 0.1) {
      D.cover(f, 0, SIGNAL_FLOOR - 0.3, 0.05, LOOK.outside, 'brick');
      D.skin(f, f.a, f.b, SIGNAL_FLOOR - 0.3, SIGNAL_FLOOR, 0.1, C.trim, 'band');
    } else D.laps(f, SIGNAL_FLOOR, SIGNAL_TOP, { step: 0.24, color: C.cream });
    D.trims(f, { color: C.trim, w: 0.1, p: 0.08 });
    D.bars(f, { color: C.cream, pane: 0.9 });
  }
  D.corners(cornersOf(r), 0, SIGNAL_FLOOR - 0.3, C.pier, 'pier', 0.18); // out past the brick's own skin
  D.corners(cornersOf(r), SIGNAL_FLOOR, SIGNAL_TOP, C.trim);
  gable(D.put, [r[0] - 0.3, r[1] - 0.3, r[2] + 0.3, r[3] + 0.3], r2(SIGNAL_TOP + 0.25), 1.5, { gable: C.cream, roof: C.roof }, 0.35);
  for (const s of ['-x', '+x']) D.sign(D.face(s, 5), 'BLACKWATER YARD', (r[1] + r[3]) / 2, r2(SIGNAL_FLOOR - 0.95), 0.09, { board: C.board, color: C.letter, p: 0.12, pad: 0.14 });
  return D.out;
}
