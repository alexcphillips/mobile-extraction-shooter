// The Shipyard Workshop's workrooms as seen from its hall (the user's notes: "give love to all
// of these exteriors", "giant plain wall"), used by gen-port.mjs after the outside's dressing.
// The wall was one beige sheet; now the strip reads as the yard's old brick shops, which the
// steel hall was built against (its road side is dressed to match, port-shipyard-exterior.mjs):
//
// - At ground level: brick over a dark base, piers at the party walls, pipes along it, and
//   each shop's name over its door.
// - Upstairs, over the balcony: the mold loft's and pattern deck's boards, the plan room's and
//   yard office's painted panels, the rigging loft's sheet, each with its windows framed.
// - Above their eaves the wall is the hall's again: blue-gray sheet, posts and corbels
//   carrying the crane's rail, and a glazed ribbon.
// - The balcony: steel panels under a yellow handrail, a steel edge, joists underneath.
//
// Read from the wall's own openings, so it follows any change to them. Everything is drawn
// but the piers; the rails and the slab keep their shapes, only their colors change.
import { dresser } from './mapkit/cladding.mjs';
import { less } from './mapkit/faces.mjs';
import { box, drawn, prefab } from './mapkit/nodes.mjs';
import { YARD } from './port-shipyard-exterior.mjs';

const LOOK = {
  board: '#8f7a5f',
  lap: '#7c6950',
  panel: '#b4b1a3',
  sheet: '#75858b',
  steel: '#53595e',
  yellow: '#c9962f',
  glass: '#a9bcc2', // daylight
  frosted: '#93a5a8',
  red: '#9a3a2c',
};
const Z = 17; // the wall's line
const FACE = Z - 0.1; // its face on the hall
const [X0, X1] = [-42.64, 42.64];
const U = 4.4;
const EAVE = 8.4;
const BALCONY = 15; // its edge
/** The posts under the crane's rail. */
const POSTS = Array.from({ length: 9 }, (_, k) => -38 + k * 9.5);

/** The workshop's nodes with its workrooms' front dressed. */
export function withShipyardFront(nodes, { C }) {
  const wall = nodes.find(
    (n) => n.type === 'wall' && !n.yaw && Math.abs(n.pos[2] - Z) < 0.01 && n.size[0] > 60,
  );
  if (!wall) throw new Error("shipyard front: the hall's south wall isn't one run");
  const d = dresser({ id: 'sy-front', nodes: [], rooms: [], colors: [] });
  const { skin, put } = d;
  const ops = wall.openings.map((o) => ({
    a: wall.pos[0] + o.along - o.width / 2,
    b: wall.pos[0] + o.along + o.width / 2,
    at: wall.pos[0] + o.along,
    w: o.width,
    bottom: o.bottom,
    top: o.top,
    door: !o.glass,
  }));
  const front = { alongZ: false, c: Z, s: -1, t: 0.2, yb: 0, yt: 12, a: X0, b: X1, ops };
  const part = (a, b) => ({ ...front, a, b, ops: ops.filter((o) => o.b > a && o.a < b) });
  const clear = (a, b, y0, y1) =>
    !ops.some((o) => o.a < b && o.b > a && o.bottom < y1 && o.top > y0);

  // ---- the shops at ground level
  // the tool store's own front stands in its opening, flush with the wall
  const store = {
    ...front,
    a: -13,
    b: -3,
    ops: [{ a: -9.5, b: -6.5, at: -8, w: 3, bottom: 0, top: 2.8, door: true }],
  };
  for (const f of [front, store]) {
    d.cover(f, 0, 0.5, 0.05, YARD.base, 'base');
    d.cover(f, 0.5, 3.9, 0.02, YARD.brick, 'brick');
    d.laps({ ...f, yt: 3.9 }, 0.5, 3.9, { step: 0.57, p: 0.035, color: YARD.course, clear: 0.2 });
    d.cover(f, 3.9, 4.19, 0.06, YARD.stone, 'string');
  }
  for (const o of [...ops, ...store.ops]) {
    if (o.bottom > 0.1 || o.w > 6) continue;
    for (const [a, b] of [
      [o.a - 0.2, o.a],
      [o.b, o.b + 0.2],
    ])
      skin(front, a, b, 0, Math.min(o.top, 3.9), 0.08, YARD.trim, 'jamb');
    if (o.top < 3.6)
      skin(front, o.a - 0.3, o.b + 0.3, o.top, o.top + 0.25, 0.1, YARD.stone, 'lintel');
  }
  // piers at the party walls: they look structural, so they're solid
  for (const x of [-28, -14, -2.35, 10, 24, 34])
    if (clear(x - 0.25, x + 0.25, 0, 3.9))
      put(box(x - 0.22, FACE - 0.14, x + 0.22, FACE, 0, 3.9, YARD.brick), 'pier');
  // air, gas and water along under the balcony, with drops to a valve box
  const tall = ops.filter((o) => o.bottom < 0.1 && o.top > 3).map((o) => [o.a - 0.1, o.b + 0.1]);
  for (const [a, b] of less([X0 + 0.2, X1 - 0.2], tall)) {
    if (b - a < 4) continue;
    for (const [y, h, color] of [
      [3.45, 0.1, '#2f5f8a'],
      [3.6, 0.08, LOOK.yellow],
      [3.72, 0.14, LOOK.steel],
    ])
      put(drawn(a, FACE - 0.28, b, FACE - 0.18, y, y + h, color), 'pipe');
    for (let x = a + 1; x < b; x += 3)
      put(drawn(x - 0.04, FACE - 0.2, x + 0.04, FACE, 3.35, 3.9, LOOK.steel), 'pipe-bracket');
  }
  for (const x of [-30.3, -22.8, 12, 21.5, 33]) {
    put(drawn(x - 0.05, FACE - 0.16, x + 0.05, FACE - 0.04, 1.6, 3.45, '#2f5f8a'), 'drop');
    put(drawn(x - 0.2, FACE - 0.2, x + 0.2, FACE, 1.15, 1.6, LOOK.steel), 'valve-box');
  }
  // frosted lights into the changing room, and into the weld test shop
  for (const [a, b] of [
    [-27.2, -23.6],
    [-22.1, -19.6],
    [29.6, 32.6],
  ]) {
    skin(front, a, b, 2.4, 3.1, 0.05, LOOK.frosted, 'frosted');
    const n = Math.round((b - a) / 0.6);
    for (let k = 0; k <= n; k++) {
      const u = a + ((b - a) * k) / n;
      skin(front, u - 0.04, u + 0.04, 2.35, 3.15, 0.08, YARD.trim, 'frosted-bar');
    }
    for (const y of [2.3, 3.1])
      skin(front, a - 0.04, b + 0.04, y, y + 0.1, 0.09, YARD.trim, 'frosted-bar');
  }
  // the paint store's louvers; the X-ray room's lead panels and warning lamp
  for (let y = 2.35; y < 3.15; y += 0.2)
    skin(front, 16.5, 20, y, y + 0.12, 0.08, YARD.trim, 'louver');
  skin(front, 16.3, 20.2, 2.2, 3.25, 0.04, YARD.base, 'louver-back');
  for (let x = 35; x < 41.5; x += 1.7) {
    skin(front, x, x + 1.6, 0.6, 2.5, 0.06, '#6b7073', 'lead');
    skin(front, x, x + 1.6, 1.45, 1.6, 0.08, LOOK.yellow, 'lead-stripe');
  }
  skin(front, 36.2, 36.6, 2.75, 3.05, 0.16, LOOK.red, 'lamp');
  // a fire point and a notice board on the long stretch under the stair's landing
  skin(front, -32.1, -31.1, 0.9, 2.2, 0.05, LOOK.red, 'fire-board');
  d.letters(front, 'FIRE', -31.6, 1.85, 0.05, YARD.letters, 0.05);
  for (const x of [-31.85, -31.35])
    put(drawn(x - 0.09, FACE - 0.22, x + 0.09, FACE - 0.05, 1.0, 1.5, '#b5483a'), 'extinguisher');
  put(prefab('notice-board', -18.3, FACE - 0.08, { yaw: 180 }, 1.1), 'notice');
  const sign = (text, x, y, cell = 0.08) =>
    d.sign(front, text, x, y, cell, { board: YARD.trim, color: YARD.letters, p: 0.12 });
  sign('PIPE SHOP', -40, 2.5);
  sign('CHANGING', -16, 2.45);
  d.sign(store, 'TOOL STORE', -8, 3.2, 0.1, { board: YARD.trim, color: YARD.letters, p: 0.1 });
  sign('PAINT STORE', 14, 2.45);
  sign('WELD TEST', 27, 2.45);
  sign('X-RAY', 38.4, 2.65);

  // ---- the propeller bay's portal: painted steel up both sides and over
  const bay = ops.find((o) => o.w > 11);
  for (const [a, b] of [
    [bay.a - 0.28, bay.a],
    [bay.b, bay.b + 0.28],
  ])
    skin(front, a, b, U, EAVE, 0.1, YARD.band, 'portal');
  skin(front, bay.a, bay.b, bay.top, EAVE, 0.05, YARD.band, 'portal');
  d.letters(front, 'PROPELLERS', bay.at, bay.top + 0.15, 0.1, YARD.letters, 0.05);

  // ---- upstairs
  const upper = [
    [X0, -22, LOOK.board],
    [-22, -14, LOOK.panel],
    [-14, bay.a - 0.28, LOOK.board],
    [bay.b + 0.28, 26, LOOK.panel],
    [26, X1, LOOK.sheet],
  ];
  for (const [a, b, color] of upper) {
    const f = part(a, b);
    d.cover(f, U, EAVE, 0.02, color, 'upper');
    if (color === LOOK.board)
      d.laps({ ...f, yb: U }, U, EAVE, { step: 0.45, color: LOOK.lap, clear: 0.12 });
    else if (color === LOOK.sheet)
      d.ribs(f, U, EAVE, { step: 0.9, w: 0.08, color: YARD.rib, clear: 0.15 });
    else d.ribs(f, U, EAVE, { step: 2, w: 0.05, color: '#9a978a', clear: 0.15 });
    const up = { ...f, yb: U, ops: f.ops.filter((o) => o.bottom >= U - 0.1) };
    d.trims(up, { color: YARD.trim, w: 0.12, p: 0.07 });
    d.bars(up, { color: YARD.trim, pane: 1.2, cross: false });
  }
  for (const x of [-22, -14, 26]) skin(front, x - 0.12, x + 0.12, U, EAVE, 0.09, YARD.trim, 'post');
  sign('MOLD LOFT', -30, 6.75);
  sign('PLAN ROOM', -18, 6.75);
  sign('YARD OFFICE', 12.6, 6.75);
  sign('RIGGING LOFT', 30.5, 6.75);

  // ---- the hall's wall above their eaves
  skin(front, X0, X1, EAVE, 8.75, 0.2, YARD.base, 'eave');
  skin(front, X0, X1, 8.75, 11.98, 0.02, C.workshop, 'hall');
  for (const x of POSTS) {
    skin(front, x - 0.2, x + 0.2, 8.75, 11.98, 0.14, LOOK.steel, 'crane-post');
    put(drawn(x - 0.14, FACE - 0.58, x + 0.14, FACE - 0.14, 9.2, 9.49, LOOK.steel), 'corbel');
    put(drawn(x - 0.14, FACE - 0.36, x + 0.14, FACE - 0.14, 8.9, 9.2, LOOK.steel), 'corbel');
  }
  const ends = [X0, ...POSTS, X1];
  for (let k = 0; k + 1 < ends.length; k++) {
    const [a, b] = [ends[k] + 0.6, ends[k + 1] - 0.6];
    if (ends[k] === 0) {
      // over the propeller bay, the yard's slogan
      skin(front, a - 0.2, b + 0.2, 10.3, 11.75, 0.06, YARD.band, 'slogan');
      d.letters(front, 'SAFETY FIRST', (a + b) / 2, 10.6, 0.17, YARD.letters, 0.06);
      continue;
    }
    skin(front, a, b, 10.3, 11.6, 0.05, LOOK.glass, 'pane');
    for (const y of [10.2, 11.6])
      skin(front, a - 0.1, b + 0.1, y, y + 0.1, 0.1, YARD.trim, 'pane-rail');
    const n = Math.max(2, Math.round((b - a) / 1.4));
    for (let j = 0; j <= n; j++) {
      const u = a + ((b - a) * j) / n;
      skin(front, u - 0.05, u + 0.05, 10.3, 11.6, 0.08, YARD.trim, 'mullion');
    }
    for (let u = a; u < b; u += 1.2) skin(front, u, u + 0.08, 8.8, 9.45, 0.05, YARD.rib, 'rib');
  }

  // ---- the balcony: steel edge, joists, its rails' handrail and posts
  const landing = [-31.15, -29.45];
  for (const span of [
    [X0, -2],
    [10, X1],
  ]) {
    for (const [a, b] of less(span, [landing]))
      put(drawn(a, BALCONY - 0.05, b, BALCONY - 0.005, 4.08, 4.42, LOOK.steel), 'edge');
    for (let x = Math.ceil(span[0] / 4.75) * 4.75; x < span[1]; x += 4.75)
      put(drawn(x - 0.1, BALCONY + 0.02, x + 0.1, FACE - 0.3, 3.96, 4.19, LOOK.steel), 'joist');
  }
  const dressed = nodes.map((n) => {
    // the balcony's slab, plain steel underfoot
    if (/^ws-floor-/.test(n.id ?? '')) return { ...n, color: '#666b6d' };
    if (!/^ws-balcony-(rail-|end-)/.test(n.id ?? '')) return n;
    const [x, y, z] = n.pos;
    const [w, h, t] = n.size;
    const top = y + h;
    put(
      drawn(
        x - w / 2 - 0.02,
        z - t / 2 - 0.04,
        x + w / 2 + 0.02,
        z + t / 2 + 0.04,
        top,
        top + 0.07,
        LOOK.yellow,
      ),
      'handrail',
    );
    if (w > t) {
      const k = Math.max(1, Math.round(w / 2.2));
      for (let i = 0; i <= k; i++) {
        const u = x - w / 2 + 0.05 + ((w - 0.1) * i) / k;
        put(
          drawn(u - 0.05, z - t / 2 - 0.04, u + 0.05, z - t / 2, y + 0.03, top, LOOK.yellow),
          'rail-post',
        );
      }
      put(
        drawn(x - w / 2, z - t / 2 - 0.02, x + w / 2, z - t / 2, y + 0.03, y + 0.16, YARD.trim),
        'kick',
      );
    }
    return { ...n, color: '#6a7276' };
  });
  return [...dressed, ...d.out];
}
