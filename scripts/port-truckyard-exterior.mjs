// The tally sheds' and the weighbridge hut's outsides (docs/exteriors.md), used by
// gen-port.mjs, each in its own frame (front +z, the upper avenue). Cargo is counted on and
// off the trucks here, and each says which part of that it does. Three sheds of one size, so
// each has its own roof, walls and name:
//
// - Shed 1, INBOUND: brown boards and battens under a low gabled roof along the avenue.
// - Shed 2, CARGO CHECK: gray corrugated sheet under one roof sloping up to a tall front,
//   the name across it.
// - Shed 3, OUTBOUND: pale block under a wide gable facing the avenue.
// - The weighbridge hut: white weatherboard with dark green trims under a green gabled roof.
//
// Roofs collide and are out of reach; the rest is drawn. Their pallets stand as they did.
import { along, box, drawn } from './mapkit/nodes.mjs';
import { buildingKit } from './mapkit/building.mjs';
import { cornersOf, dresser } from './mapkit/cladding.mjs';

const { roof } = buildingKit({ C: {} });

export const TALLY_LOOK = [
  {
    name: 'INBOUND',
    wall: '#a9a297',
    skin: '#6e5f4f',
    line: '#5c4f41',
    trim: '#4a4036',
    roof: '#4d5052',
    letters: '#e0d9c6',
  },
  {
    name: 'CARGO CHECK',
    wall: '#a9a59b',
    skin: '#78848b',
    line: '#69757c',
    trim: '#3a4349',
    roof: '#5f686d',
    letters: '#e6e3d9',
  },
  {
    name: 'OUTBOUND',
    wall: '#a39a88',
    skin: '#a39a88',
    line: '#8e8675',
    trim: '#4c4a46',
    roof: '#6d4436',
    letters: '#e0d9c6',
  },
];
const GUARD = '#b8962f';

/** @param {{ id: string, nodes: any[], k: 0 | 1 | 2, half: number[], h: number }} o */
export function tallyOutside({ id, nodes, k, half: [hx, hz], h }) {
  const L = TALLY_LOOK[k];
  const rooms = [{ r: [-hx, -hz, hx, hz], yb: 0, yt: h }];
  const d = dresser({ id, nodes, rooms, colors: [L.wall] });
  const front = d.face('+z');
  const bay = front.ops[0];
  const corners = cornersOf([-hx, -hz, hx, hz]);
  for (const f of d.faces) {
    if (k === 0) {
      d.cover(f, 0, h, 0.02, L.skin, 'boards');
      d.ribs(f, 0, h, { step: 0.5, color: L.line, clear: 0.02 });
    } else if (k === 1) {
      d.cover(f, 0.5, h, 0.02, L.skin, 'sheet');
      d.ribs(f, 0.5, h, { step: 0.45, w: 0.1, color: L.line, clear: 0.02 });
      d.cover(f, 0, 0.5, 0.06, L.trim, 'base');
    } else {
      d.cover(f, 0, 0.7, 0.05, L.trim, 'base');
      d.laps(f, 0.7, h, { step: 0.42, p: 0.015, color: L.line, clear: 0 });
    }
  }
  d.corners(corners, 0, h, L.trim);
  // steel guards on the bay's jambs, where trucks back up to it
  for (const [a, b] of [
    [front.a, bay.a],
    [bay.b, front.b],
  ])
    d.skin(front, a, b, 0, 1.1, 0.08, GUARD, 'guard');
  // its number on both ends
  for (const dir of ['+x', '-x']) d.letters(d.face(dir), `${k + 1}`, 0, 1.2, 0.24, L.letters, 0.06);

  const slab = (y1) =>
    d.put(box(-hx - 0.1, -hz - 0.1, hx + 0.1, hz + 0.1, h, y1, L.trim), 'ceiling');
  if (k === 0) {
    slab(h + 0.3);
    roof(`${id}-roof`, -hx - 0.1, hx + 0.1, -hz - 0.1, hz + 0.1, h + 0.45, 22, {
      roof: L.roof,
      gable: L.skin,
    }).nodes.forEach((n) => d.put(n, 'roof'));
    d.sign(front, L.name, 0, h - 0.36, 0.085, { board: L.trim, color: L.letters, w: 3.4, p: 0.12 });
  } else if (k === 1) {
    slab(h + 0.1);
    d.put(
      along([0, h + 1.2, hz + 0.9], [0, h + 0.28, -hz - 0.4], 2 * hx + 0.8, 0.12, L.roof, {
        collide: true,
      }),
      'roof',
    );
    // the wall up to it: the front's, and the ends' wedges
    d.put(box(-hx - 0.1, hz - 0.1, hx + 0.1, hz + 0.1, h + 0.1, h + 0.9, L.skin), 'rise');
    for (const s of [-1, 1])
      d.put(
        drawn(s * hx - 0.1, -hz - 0.1, s * hx + 0.1, hz + 0.1, h + 0.1, h + 0.92, L.skin, {
          top: [0.2, 0],
          lean: [0, hz + 0.1],
        }),
        'end',
      );
    d.put(drawn(-hx - 0.1, -hz - 0.1, hx + 0.1, -hz + 0.1, h + 0.1, h + 0.22, L.skin), 'rise-back');
    d.sign(front, L.name, 0, h - 0.1, 0.14, { board: L.trim, color: L.letters, w: 7 });
  } else {
    slab(h + 0.3);
    const top = roof(`${id}-roof`, -hz - 0.1, hz + 0.1, -hx - 0.1, hx + 0.1, h + 0.42, 20, {
      roof: L.roof,
      gable: L.wall,
    });
    d.out.push({ type: 'group', pos: [0, 0, 0], yaw: 90, nodes: top.nodes });
    d.sign(front, L.name, 0, h + 0.42, 0.13, { board: L.trim, color: L.letters, w: 4.8 });
  }
  return d.out;
}

/** The weighbridge hut's outside: its roof over the hut's flat one, its walls and name. */
export function weighHutOutside({ C, id, nodes, half: [hx, hz], h = 3 }) {
  const L = {
    board: '#d6d3c7',
    lap: '#bfbcb0',
    green: '#3b5145',
    roof: '#47584e',
    cream: '#e6e3d9',
  };
  const rooms = [{ r: [-hx, -hz, hx, hz], yb: 0, yt: h }];
  const d = dresser({ id, nodes, rooms, colors: [C.offices] });
  for (const f of d.faces) {
    d.cover(f, 0.5, h, 0.02, L.board, 'boards');
    d.laps(f, 0.5, h, { step: 0.35, color: L.lap });
    d.cover(f, 0, 0.5, 0.05, L.green, 'base');
    d.trims(f, { color: L.green });
    d.bars(f, { color: L.green, pane: 0.9 });
  }
  const corners = cornersOf([-hx, -hz, hx, hz]);
  d.corners(corners, 0, h, L.green);
  const [y0, y1] = [h + 0.25, h + 0.45];
  d.put(box(-hx - 0.1, -hz - 0.1, hx + 0.1, hz + 0.1, y0, y1, L.green), 'eaves');
  roof(`${id}-top`, -hx - 0.1, hx + 0.1, -hz - 0.1, hz + 0.1, y1 + 0.12, 28, {
    roof: L.roof,
    gable: L.board,
  }).nodes.forEach((n) => d.put(n, 'roof'));
  const front = d.face('+z');
  d.sign(front, 'WEIGHBRIDGE', 0, h - 0.6, 0.075, { board: L.green, color: L.cream, p: 0.08 });
  // the scale's big readout on the end by the plate
  const east = d.face('+x');
  d.skin(east, 1.2, 2.3, 1.9, 2.5, 0.2, '#23282a', 'readout');
  d.letters(east, '0000', 1.75, 2.06, 0.06, '#c98f3a', 0.2);
  return d.out;
}
