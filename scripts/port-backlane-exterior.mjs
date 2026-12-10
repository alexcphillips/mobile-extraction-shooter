// The welding and tire shops' outsides (docs/exteriors.md), used by port-backlane.mjs, each in
// its own frame, dressed from its own walls. Neither borrows the other's look or the
// smokehouse's:
//
// - The welding shop: gray-green corrugated sheet on a dark brick base, steel-framed windows,
//   WELDING over the roller door and on its west gable, a louvred vent along the ridge and
//   two fume stacks; its lean-to store in boards under a lean-to's sloped roof.
// - The tire shop: pale render on a charcoal base, flat roofs behind parapets, a stepped false
//   front over the bay with TIRES on it, TIRE REPAIR along the canopy, tires stacked at the
//   door and a pylon sign with a tire on it by the road.
//
// Roofs, parapets and posts collide; the rest is drawn (the vent and stacks, out of reach).
import { along, box, drawn, prefab } from './mapkit/nodes.mjs';
import { cornersOf, dresser } from './mapkit/cladding.mjs';
import { paint } from './mapkit/lettering.mjs';

export const WELD_LOOK = {
  wall: '#8f8a80',
  sheet: '#66756b',
  rib: '#5a685f',
  brick: '#574640',
  dark: '#343a38',
  cream: '#ddd6c4',
  steel: '#777d7f',
  roof: '#5d4538',
  board: '#6f6250',
  batten: '#5d5142',
};

/** @param {{ id: string, nodes: any[], rooms: any[], half: number[], H: number, LEAN: number, ridge: number }} o */
export function weldingOutside({ id, nodes, rooms, half: [hx, hz], H, LEAN, ridge }) {
  const L = WELD_LOOK;
  const d = dresser({ id, nodes, rooms, colors: [L.wall] });
  for (const f of d.faces) {
    const lean = f.alongZ ? f.c < -hx - 1 : f.b <= -hx + 0.3;
    if (lean) {
      d.cover(f, 0, f.yt, 0.02, L.board, 'boards');
      d.ribs(f, 0, f.yt, { step: 0.5, color: L.batten });
    } else {
      if (f.yb < 0.1) d.cover(f, 0, 1.1, 0.05, L.brick, 'brick');
      d.cover(f, Math.max(f.yb, 1.1), f.yt, 0.02, L.sheet, 'sheet');
      d.ribs(f, Math.max(f.yb, 1.1), f.yt, { step: 0.5, color: L.rib });
    }
    d.trims(f, { color: L.dark });
    d.bars(f, { color: L.dark });
  }
  const hall = cornersOf([-hx, -hz, hx, hz]);
  d.corners(hall, 0, 1.1, L.brick);
  d.corners(hall, 1.1, H, L.dark);
  d.corners(
    [
      [-hx - LEAN, -hz + 2, -1, -1],
      [-hx - LEAN, hz - 3, -1, 1],
    ],
    0,
    2.8,
    L.batten,
  );

  // the roller door, the name over it; the name again on the gable over the lean-to
  const front = d.face('+z');
  const bay = front.ops.find((o) => o.w > 4);
  d.shutter(front, bay, { box: L.dark, curtain: L.steel, drop: 0.7 });
  d.sign(front, 'WELDING', bay.at, 4.48, 0.1, { board: L.dark, color: L.cream, w: 4.4 });
  const west = d.face('-x', 4.5, -hx);
  // the sheet over the lean-to's roof too, where the wall's foot is indoors
  if (west) {
    const [a, b] = [-hz + 2, hz - 3];
    d.skin(west, a - 0.3, b + 0.3, 3.6, H, 0.025, L.sheet, 'sheet');
    for (let u = a + 0.25; u < b; u += 0.5)
      d.skin(west, u - 0.03, u + 0.03, 3.6, H, 0.04, L.rib, 'rib');
  }
  if (west) d.sign(west, 'WELDING', -0.5, 4.25, 0.15, { board: L.dark, color: L.cream });
  for (const [k, x] of [bay.a - 0.45, bay.b + 0.45].entries())
    d.put(box(x - 0.1, hz + 0.45, x + 0.1, hz + 0.65, 0, 1, '#b89a3a'), `bollard-${k}`);

  // gutters and downpipes
  for (const s of [-1, 1]) {
    const z = s * (hz + 0.44);
    d.put(drawn(-hx - 0.3, z - 0.07, hx + 0.3, z + 0.07, H - 0.34, H - 0.2, L.dark), 'gutter');
    const y = s * (hz + 0.17);
    d.put(drawn(-hx + 0.25, y - 0.05, -hx + 0.35, y + 0.05, 0, H - 0.25, L.dark), 'downpipe');
  }
  // the louvred vent along the ridge, the two fume stacks on the back slope
  d.put(drawn(-4.5, -0.8, 4.5, 0.8, ridge - 0.35, ridge + 0.6, L.sheet), 'vent');
  for (const y of [0.12, 0.28, 0.44])
    for (const s of [-1, 1])
      d.put(
        drawn(
          -4.4,
          s > 0 ? 0.8 : -0.84,
          4.4,
          s > 0 ? 0.84 : -0.8,
          ridge + y,
          ridge + y + 0.07,
          L.dark,
        ),
        'louver',
      );
  d.put(drawn(-4.8, -1.1, 4.8, 1.1, ridge + 0.6, ridge + 0.72, L.roof), 'vent-cap');
  for (const x of [-6.4, -5.2]) {
    d.put(
      {
        type: 'cylinder',
        collide: false,
        pos: [x, H, -3],
        radius: 0.28,
        height: 3.9,
        sides: 10,
        color: L.steel,
      },
      'stack',
    );
    d.put(
      {
        type: 'cylinder',
        collide: false,
        pos: [x, H + 3.9, -3],
        radius: 0.4,
        height: 0.14,
        sides: 10,
        color: L.dark,
      },
      'stack-cap',
    );
  }

  // the lean-to's sloped roof, its ends filled in
  const [z0, z1] = [-hz + 2, hz - 3];
  const zm = (z0 + z1) / 2;
  d.put(
    along([-hx - 0.12, 3.68, zm], [-hx - LEAN - 0.4, 2.82, zm], z1 - z0 + 0.6, 0.12, L.roof, {
      collide: true,
    }),
    'lean-roof',
  );
  for (const z of [z0, z1])
    d.put(
      drawn(-hx - LEAN - 0.1, z - 0.1, -hx - 0.1, z + 0.1, 2.8, 3.6, L.board, {
        top: [0, 0.2],
        lean: [LEAN / 2, 0],
      }),
      'lean-end',
    );
  // the gas cage by the store, clear of the window
  d.put(prefab('gas-cylinder-cage', -hx + 0.75, hz + 0.6), 'gas');
  return d.out;
}

export const TIRE_LOOK = {
  wall: '#cdc6b4',
  base: '#3f4347',
  blue: '#3b5a78',
  white: '#e6e3d9',
  coping: '#8f8c84',
  roof: '#55585a',
  steel: '#7b8184',
  tire: '#2b2d30',
};

/** @param {{ id: string, nodes: any[], rooms: any[], h: number }} o */
export function tireOutside({ id, nodes, rooms, h }) {
  const L = TIRE_LOOK;
  const d = dresser({ id, nodes, rooms, colors: [L.wall] });
  for (const f of d.faces) {
    if (f.yb < 0.1) d.cover(f, 0, 0.8, 0.04, L.base, 'base');
    d.cover(f, f.yt - 0.4, f.yt - 0.1, 0.03, L.blue, 'band');
    d.trims(f, { color: L.white });
    d.bars(f, { color: L.white, pane: 1 });
  }
  const ends = [
    [-6, -4, -1, -1],
    [-6, 4, -1, 1],
    [6, -4, 1, -1],
    [6, 9, 1, 1],
    [1, 9, -1, 1],
  ];
  d.corners(ends, 0, 0.8, L.base);
  d.corners(ends.slice(0, 2), 0.8, h, L.white);
  d.corners(ends.slice(2), 0.8, h + 0.8, L.white);

  // parapets round the flat roofs, coped
  const parapet = (x0, z0, x1, z1, y0, y1) => {
    d.put(box(x0, z0, x1, z1, y0, y1, L.wall), 'parapet');
    d.put(drawn(x0 - 0.04, z0 - 0.04, x1 + 0.04, z1 + 0.04, y1, y1 + 0.07, L.coping), 'coping');
  };
  const [m, b] = [h + 0.25, h + 1.05];
  parapet(-6.3, -4.3, 0.9, -4.1, m, m + 0.4);
  parapet(-6.3, 4.1, 0.9, 4.3, m, m + 0.4);
  parapet(-6.3, -4.1, -6.1, 4.1, m, m + 0.4);
  parapet(1, -4.3, 6.3, -4.1, b, b + 0.4);
  parapet(1, -4.1, 1.2, 9.05, b, b + 0.4);
  parapet(6.1, -4.1, 6.3, 9.05, b, b + 0.4);
  // the false front over the bay, stepped up in the middle, TIRES across it
  parapet(1, 9.1, 6.3, 9.3, b, b + 0.65);
  parapet(1.5, 9.1, 5.8, 9.3, b + 0.72, b + 1.4);
  d.put(drawn(1.55, 9.3, 5.75, 9.35, b - 0.15, b + 1.35, L.blue), 'board');
  paint('TIRES', {
    at: [3.65, b + 0.12, 9.35],
    out: [0, 1],
    cell: 0.19,
    color: L.white,
    off: 0,
  }).forEach((q) => d.put(q, 'letter'));
  const front = d.face('+z', 1, 9);
  d.shutter(
    front,
    front.ops.find((o) => o.w > 3),
    { box: L.base, curtain: L.steel, drop: 0.6, h: 0.35 },
  );

  // the canopy's deep fascia, its name
  d.put(drawn(-6.35, 7.4, 1, 7.46, 2.85, 3.35, L.blue), 'fascia');
  d.put(drawn(-6.36, 4.15, -6.3, 7.46, 2.85, 3.35, L.blue), 'fascia');
  paint('TIRE REPAIR', {
    at: [-2.65, 2.93, 7.46],
    out: [0, 1],
    cell: 0.07,
    color: L.white,
    off: 0,
  }).forEach((q) => d.put(q, 'letter'));
  // tires for sale: along the bay's wall under the canopy, either side of the bay's door
  for (const [k, [x, z]] of [
    [0.5, 5.4],
    [0.5, 6.2],
    [1.4, 9.6],
    [5.6, 9.6],
  ].entries())
    d.put(prefab('tire-stack', x, z), `tires-${k + 1}`);

  // the pylon by the road, read from both ways along it, a tire on top
  const [px, pz] = [-5.6, 10.4];
  d.put(box(px - 0.12, pz - 0.12, px + 0.12, pz + 0.12, 0, 3.2, L.base), 'pylon');
  d.put(drawn(px - 0.16, pz - 1, px + 0.16, pz + 1, 3.2, 4.2, L.blue), 'pylon-board');
  for (const s of [-1, 1])
    paint('TIRES', {
      at: [px + s * 0.16, 3.45, pz],
      out: [s, 0],
      cell: 0.09,
      color: L.white,
      off: 0,
    }).forEach((q) => d.put(q, 'letter'));
  for (const [r, w, color] of [
    [0.55, 0.3, L.tire],
    [0.3, 0.34, L.steel],
  ])
    d.put(
      {
        type: 'cylinder',
        pos: [px, 4.75 - w / 2, pz],
        radius: r,
        height: w,
        roll: 90,
        sides: 14,
        color,
        collide: false,
      },
      'pylon-tire',
    );
  return d.out;
}
