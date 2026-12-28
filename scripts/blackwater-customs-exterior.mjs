// Blackwater Customs' outsides (HB-2, after the bones; docs/exteriors.md), dressed from the walls
// blackwater-customs.mjs built, so they follow any change to its openings. Map coordinates, y 0 the
// ground. Used by gen-blackwater.mjs. Two buildings that never look alike:
//
// - The customs house is the old one: brick over a stone base, stone corners, string course and
//   cornice, a slate hip roof with chimneys, a portico at the front doors, and over them the
//   clock tower, the site's landmark from across the map.
// - The seizure building is the later one: bare concrete below, ribbed steel above, a flat roof
//   behind a parapet with its plant and a radio mast, and CUSTOMS across the blank wall that
//   faces the jammed bridge.
// - The bridge between them: steel beams, and two pairs of legs in the yard.
//
// Skins, trims and letters are drawn; what looks structural and can be reached is solid
// (portico columns, pilasters, legs, parapet). Every new top is out of a jump's reach.
import { BRIDGE, FLOOR, HOUSE, SHED, SHED_UPPER } from './blackwater-customs-plan.mjs';
import { CEIL, customsBones, LOOK, TOP } from './blackwater-customs.mjs';
import { cornersOf, dresser } from './mapkit/cladding.mjs';
import { box, drawn, prefab, r3 } from './mapkit/nodes.mjs';

const H = { brick: '#84594a', infill: '#745044', stone: '#b5ab97', slate: '#4a5256', frame: '#d0cabb', letter: '#3b3a36', door: '#3f4a45', clock: '#ddd8c8', hand: '#26282a', copper: '#5f8577' };
const S = { concrete: '#a3a49f', steel: '#4f5d66', rib: '#45525a', trim: '#33393d', letter: '#d9dbd6', mast: '#8b8f91' };
const PAVE = 0.12;
const grow = ([x0, z0, x1, z1], d) => [x0 - d, z0 - d, x1 + d, z1 + d];
const ROOMS = [
  { r: HOUSE, yb: 0, yt: CEIL }, { r: HOUSE, yb: FLOOR, yt: TOP },
  { r: SHED, yb: 0, yt: CEIL }, { r: SHED_UPPER, yb: FLOOR, yt: TOP },
  { r: BRIDGE, yb: FLOOR, yt: FLOOR + 3 },
];

/** Four strips round a rect, `d0` to `d1` out from it. */
const ring = (rect, d0, d1) => {
  const [a, b, c, d] = grow(rect, d1);
  const [e, f, g, h] = grow(rect, d0);
  return [[a, b, c, f], [a, h, c, d], [a, f, e, h], [g, f, c, h]];
};

/** One clock face, `out` the way it looks: a dial, its marks, and hands stopped at twenty to four. */
function clockFace(put, [x, y, z], [ox, oz], r) {
  // the viewer's right, looking at the face
  const [rx, rz] = [oz, -ox];
  const flat = ox ? { roll: 90 } : { pitch: 90 };
  const disc = (rad, off, t, color) => put({ type: 'cylinder', pos: [r3(x + ox * (off + t / 2)), r3(y - t / 2), r3(z + oz * (off + t / 2))], radius: rad, height: t, ...flat, color, collide: false }, 'clock');
  disc(r + 0.14, 0, 0.06, H.stone);
  disc(r, 0.06, 0.03, H.clock);
  /** A bar on the dial from r0 to r1 at `turn` (0 to 1 clockwise from twelve). */
  const bar = (turn, r0, r1, w, off) => {
    const [s, c] = [Math.sin(turn * 2 * Math.PI), Math.cos(turn * 2 * Math.PI)];
    const points = [r0, r1].flatMap((q) => [-w / 2, w / 2].flatMap((p) => [off, off + 0.03].map((n) => {
      const [u, v] = [s * q + c * p, c * q - s * p];
      return [r3(rx * u + ox * n), r3(v), r3(rz * u + oz * n)];
    })));
    put({ type: 'hull', pos: [r3(x), r3(y), r3(z)], points, color: H.hand }, 'clock');
  };
  for (let k = 0; k < 12; k++) bar(k / 12, r * (k % 3 ? 0.84 : 0.76), r * 0.95, k % 3 ? 0.07 : 0.12, 0.09);
  bar((3 + 40 / 60) / 12, -0.15, r * 0.55, 0.15, 0.1);
  bar(40 / 60, -0.2, r * 0.82, 0.1, 0.135);
}

function house(bones) {
  const D = dresser({ id: 'customs-house', nodes: bones, rooms: ROOMS, colors: [LOOK.house] });
  const { put } = D;
  for (const f of D.faces) {
    const upper = f.yb > 1;
    if (!upper) {
      D.cover(f, PAVE, 0.95, 0.09, H.stone, 'base');
      D.cover(f, 0.95, CEIL - 0.1, 0.04, H.brick, 'brick');
      D.skin(f, f.a, f.b, CEIL - 0.1, FLOOR + 0.12, 0.13, H.stone, 'course');
    } else {
      D.cover(f, FLOOR + 0.12, TOP - 0.45, 0.04, H.brick, 'brick');
      D.skin(f, f.a, f.b, TOP - 0.45, TOP - 0.2, 0.12, H.stone, 'cornice');
      D.skin(f, f.a, f.b, TOP - 0.2, TOP, 0.3, H.stone, 'cornice');
    }
    D.trims(f, { color: H.stone, w: 0.16, p: 0.1 });
    D.bars(f, { color: H.frame, pane: 1.3 });
    for (const o of f.ops) if (o.door && !upper && o.w < 1.6) D.skin(f, o.a - 0.35, o.b + 0.35, o.top + 0.25, o.top + 0.37, 0.95, H.slate, 'canopy');
  }
  D.corners(cornersOf(HOUSE), PAVE, TOP - 0.2, H.stone, 'quoin');
  // the roof: a gutter round the flat slab's edge, the slates over it, two chimneys
  for (const r of ring(HOUSE, 0.3, 0.52)) put(drawn(...r, TOP - 0.04, TOP + 0.34, H.stone), 'gutter');
  const [x0, z0, x1, z1] = grow(HOUSE, 0.44);
  put(drawn(x0, z0, x1, z1, TOP + 0.34, TOP + 5.3, H.slate, { top: [13.5, 0.5] }), 'slates');
  put(drawn(273.3, 399.85, 286.7, 400.15, TOP + 5.26, TOP + 5.42, H.stone), 'ridge');
  for (const [x, z] of [[267, 404.5], [292.5, 396]]) {
    put(box(x - 0.6, z - 0.45, x + 0.6, z + 0.45, TOP + 0.3, TOP + 5.2, H.brick), 'chimney');
    put(drawn(x - 0.72, z - 0.57, x + 0.72, z + 0.57, TOP + 5.2, TOP + 5.42, H.stone), 'chimney');
  }

  // bricked-up windows where the rooms behind have none: old brick frames, no opening
  const blind = (dir, at, y0 = 5.1, w = 1.7, h = 1.6) => {
    const f = D.face(dir, y0 + 0.1);
    for (const u of at) {
      D.skin(f, u - w / 2, u + w / 2, y0, y0 + h, 0.055, H.infill, 'blind');
      for (const s of [-1, 1]) D.skin(f, u + (s * (w + 0.16)) / 2 - 0.08, u + (s * (w + 0.16)) / 2 + 0.08, y0, y0 + h, 0.1, H.stone, 'blind');
      D.skin(f, u - w / 2 - 0.16, u + w / 2 + 0.16, y0 + h, y0 + h + 0.16, 0.1, H.stone, 'blind');
      D.skin(f, u - w / 2 - 0.16, u + w / 2 + 0.16, y0 - 0.1, y0, 0.14, H.stone, 'blind');
    }
  };
  blind('+z', [265.6, 270.8, 276, 281.2, 286.4, 291.6]);
  blind('-x', [397.5, 408.6]);

  // the front: pilasters either side of the doors' bay, the portico, the name under the cornice
  const front = D.face('-z', 6);
  const face = HOUSE[1] - T;
  for (const x of [271.2, 277.3]) put(box(x - 0.28, face - 0.28, x + 0.28, face, 0, 6.84, H.stone), 'pilaster');
  for (const x of [271.95, 276.05]) {
    put(box(x - 0.2, face - 1.55, x + 0.2, face - 1.15, PAVE, 2.85, H.stone), 'column');
    put(drawn(x - 0.28, face - 1.63, x + 0.28, face - 1.07, PAVE, PAVE + 0.22, H.stone), 'column');
  }
  put(box(271.55, face - 1.75, 276.45, face - 0.14, 2.85, 3.2, H.stone), 'portico');
  put(drawn(271.4, face - 1.9, 276.6, face - 0.14, 3.2, 3.32, H.slate), 'portico');
  D.sign(front, 'CUSTOMS HOUSE', 274.25, 6.86, 0.105, { board: H.stone, color: H.letter, p: 0.3, pad: 0.24, w: 7.4 });

  // the clock tower over the front doors: a brick shaft through the slates, the clock, an open belfry, a spire
  const [cx, cz, w] = [274.25, 390.6, 2.35];
  const stage = (d, y0, y1, color, solid = true) => put((solid ? box : drawn)(cx - d, cz - d, cx + d, cz + d, y0, y1, color), 'tower');
  stage(w, TOP + 0.3, 17.6, H.brick);
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]])
    put(drawn(cx + sx * w - 0.3, cz + sz * w - 0.3, cx + sx * w + 0.3, cz + sz * w + 0.3, TOP + 0.5, 17.6, H.stone), 'tower');
  for (const y of [11.2, 14.4]) for (const [ox, oz] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) // louvered slits up the shaft
    put(ox ? drawn(cx + ox * w - 0.04, cz - 0.35, cx + ox * w + 0.04, cz + 0.35, y, y + 1.9, H.hand) : drawn(cx - 0.35, cz + oz * w - 0.04, cx + 0.35, cz + oz * w + 0.04, y, y + 1.9, H.hand), 'tower');
  stage(w + 0.42, 17.6, 18, H.stone);
  stage(w, 18, 21.6, H.stone);
  for (const o of [[0, -1], [0, 1], [-1, 0], [1, 0]]) clockFace(put, [cx + o[0] * w, 19.8, cz + o[1] * w], o, 1.4);
  stage(w + 0.42, 21.6, 22, H.stone);
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) put(box(cx + sx * 1.75 - 0.3, cz + sz * 1.75 - 0.3, cx + sx * 1.75 + 0.3, cz + sz * 1.75 + 0.3, 22, 24.4, H.stone), 'belfry');
  put({ type: 'cylinder', pos: [cx, 22.7, r3(cz)], radius: 0.6, height: 1, color: H.copper, collide: false }, 'bell');
  put(drawn(cx - 0.08, cz - 0.08, cx + 0.08, cz + 0.08, 23.7, 24.4, H.hand), 'bell');
  stage(w + 0.1, 24.4, 24.8, H.stone);
  put(drawn(cx - w - 0.2, cz - w - 0.2, cx + w + 0.2, cz + w + 0.2, 24.8, 28.4, H.copper, { top: [0.16, 0.16] }), 'spire');
  put(drawn(cx - 0.05, cz - 0.05, cx + 0.05, cz + 0.05, 28.3, 29.6, H.hand), 'spire');
  return D.out;
}

function seizures(bones) {
  const D = dresser({ id: 'customs-seizures', nodes: bones, rooms: ROOMS, colors: [LOOK.seizures] });
  const { put } = D;
  for (const f of D.faces) {
    if (!f.alongZ && (f.c === BRIDGE[1] || f.c === BRIDGE[3])) continue; // the bridge has its own
    const upper = f.yb > 1;
    if (!upper) {
      D.cover(f, PAVE, 0.45, 0.06, S.trim, 'base');
      D.cover(f, 0.45, CEIL - 0.12, 0.03, S.concrete, 'concrete');
      D.skin(f, f.a, f.b, CEIL - 0.12, FLOOR, 0.08, S.trim, 'band');
    } else {
      D.cover(f, FLOOR, TOP, 0.04, S.steel, 'steel');
      // the bridge's wall is left plain for its letters
      if (!(f.alongZ && f.s > 0)) D.ribs(f, FLOOR + 0.05, TOP - 0.05, { step: 0.6, w: 0.1, p: 0.09, color: S.rib, clear: 0.12 });
    }
    // the strip window high over the evidence shelves is framed without a sill, clear of the concrete's joint at its foot
    const strip = (o) => !o.door && o.bottom - f.yb > 2;
    D.trims({ ...f, ops: f.ops.filter((o) => !strip(o)) }, { color: S.trim, w: 0.08, p: 0.08 });
    for (const o of f.ops.filter(strip)) for (const [a, b, y0, y1] of [[o.a - 0.08, o.b + 0.08, o.top, o.top + 0.08], [o.a - 0.08, o.b + 0.08, o.bottom - 0.1, o.bottom - 0.02], [o.a - 0.08, o.a, o.bottom, o.top], [o.b, o.b + 0.08, o.bottom, o.top]]) D.skin(f, a, b, y0, y1, 0.08, S.trim, 'strip');
    D.bars(f, { color: S.trim, pane: 1.7, cross: false });
    for (const o of f.ops) if (o.door && !upper && o.w < 1.7) D.skin(f, o.a - 0.3, o.b + 0.3, o.top + 0.18, o.top + 0.28, 1.05, S.trim, 'canopy');
  }
  D.corners(cornersOf(SHED), PAVE, FLOOR - 0.02, S.trim);
  D.corners(cornersOf(SHED_UPPER), FLOOR + 1.02, TOP, S.trim);
  // the parapet on the roof slab, its coping, and what stands behind it
  for (const r of ring(SHED_UPPER, 0, 0.3)) put(box(...r, TOP + 0.3, TOP + 1.15, S.steel), 'parapet');
  for (const r of ring(SHED_UPPER, -0.05, 0.36)) put(drawn(...r, TOP + 1.15, TOP + 1.25, S.trim), 'coping');
  for (const [k, [x, z]] of [[329, 397], [331, 397], [329, 401]].entries()) put(prefab('ac-condenser', x, z, { id: `customs-seizures-ac-${k + 1}` }, TOP + 0.3), 'ac');
  put(box(316, 395, 321, 399, TOP + 0.3, TOP + 2.7, S.concrete), 'stairhead');
  put(drawn(315.8, 394.8, 321.2, 399.2, TOP + 2.7, TOP + 2.85, S.trim), 'stairhead');
  // the radio mast on the stairhead: a post, crossbars, a dish
  put(box(318.4, 396.9, 318.6, 397.1, TOP + 2.85, TOP + 11, S.mast), 'mast');
  for (const [y, w] of [[6, 1.1], [7.6, 0.85], [9.2, 0.6]]) put(drawn(318.5 - w, 396.96, 318.5 + w, 397.04, TOP + y, TOP + y + 0.08, S.mast), 'mast');
  put({ type: 'cylinder', pos: [318.5, r3(TOP + 4.4), 396.75], radius: 0.7, height: 0.16, pitch: 78, color: S.letter, collide: false }, 'dish');

  // its names: huge toward the jammed bridge, plainer over the north door and along the lobby
  D.letters(D.face('+x', 6), 'CUSTOMS', 401.8, 5.0, 0.44, S.letter, 0.06);
  D.sign(D.face('-z', 6), 'CUSTOMS', 324.9, 6.95, 0.14, { board: S.trim, color: S.letter, p: 0.12, pad: 0.16 });
  D.sign(D.face('+z', 1, SHED[3]), 'SEIZED PROPERTY', 325.2, 2.82, 0.12, { board: S.trim, color: S.letter, p: 0.1, pad: 0.16 });
  // the roller door: its housing, and a solid guard post either side
  const west = D.face('-x', 1, SHED[0]);
  D.skin(west, 405.6, 409.6, 3.2, 3.65, 0.35, S.trim, 'shutter-box');
  for (const z of [405.35, 409.85]) {
    put(box(311.35, z - 0.12, 311.6, z + 0.12, 0, 1.15, '#b08f3a'), 'guard');
  }
  return D.out;
}

function bridge() {
  const n = [];
  const put = (node) => n.push({ id: `customs-bridge-ext-${n.length + 1}`, ...node });
  const [x0, z0, x1, z1] = [BRIDGE[0] + 0.42, BRIDGE[1], BRIDGE[2] - 0.42, BRIDGE[3]];
  // a deep beam under each side, crossbeams between, and legs clear of the way to the roller door
  for (const z of [z0 + 0.1, z1 - 0.1]) {
    put(drawn(x0, z - 0.12, x1, z + 0.12, CEIL - 0.4, CEIL, S.trim));
    put(box(306.4, z - 0.16, 306.72, z + 0.16, PAVE, CEIL - 0.4, S.trim));
    put(drawn(306.26, z - 0.3, 306.86, z + 0.3, PAVE, PAVE + 0.1, S.concrete));
  }
  for (let x = x0 + 1; x < x1; x += 2.75) put(drawn(x - 0.07, z0 + 0.22, x + 0.07, z1 - 0.22, CEIL - 0.25, CEIL, S.trim));
  for (const [z, s] of [[z0, -1], [z1, 1]]) {
    const f = z + s * T;
    for (const [y0, y1] of [[CEIL, FLOOR + 0.12], [FLOOR + 2.72, FLOOR + 3.2]]) put(drawn(x0, Math.min(f, f + s * 0.06), x1, Math.max(f, f + s * 0.06), y0, y1, S.trim));
  }
  return n;
}

const T = 0.1;

/** Both buildings' outsides and the bridge's, from their bones. */
export function customsExterior(bones = customsBones()) {
  return [...house(bones), ...seizures(bones), ...bridge()];
}
