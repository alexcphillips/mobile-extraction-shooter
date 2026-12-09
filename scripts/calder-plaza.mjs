// Calder's plaza (CA-6b), built for scripts/gen-calder.mjs: the open ground between the
// hotel and the offices made a fight across layers rather than an open field (docs/features/
// maps/calder.md → The plaza). A raised monument terrace stands on Corwin Way's line in the
// middle; round it, clusters that each belong to the side they're on: the army's evacuation
// lines by the checkpoint, its post by the hotel's court, the bank's back, the food stalls by
// the alley, the offices' forecourt. Trees are dressing; cover is the solid pieces.
// Everything shares the streets' grid. Map meters.
import { box, drawn, group, prefab } from './mapkit/nodes.mjs';

const C = {
  stone: '#a9a295',
  pale: '#c9c1b0',
  dark: '#5d5f5f',
  bronze: '#5f7a6a',
  paving: '#b9ae99',
};
const ARMY = { paint: '#4f5a42', box: '#59654a', stripe: '#59654a', trim: '#3b4433' };
const BLOCK = 1.4;

/** The terrace: its top, over the paving, and how it opens on each side. */
const T = [171, 156, 185, 170];
const RISE = 0.9;
const STEPS = { width: 4, run: 1.8 };

/** `street`: the block slab's top. */
export function plaza(street) {
  const nodes = [];
  const id = (s) => `plaza-${s}`;
  const y = street + 0.02; // on the paving
  let n = 0;
  const put = (name, x, z, yaw = 0, extra = {}) =>
    nodes.push(
      prefab(name, x, z, { id: id(`${++n}-${name}`), ...(yaw ? { yaw } : {}), ...extra }, y),
    );
  /** Barrier blocks butted along x (or z), `k` of them from (x, z). */
  const blocks = (x, z, k, alongZ = false) => {
    for (let i = 0; i < k; i++)
      put('barrier-block', x + (alongZ ? 0 : i * BLOCK), z + (alongZ ? i * BLOCK : 0));
  };

  // ------------------------------------------------------------ the monument terrace
  const [x0, z0, x1, z1] = T;
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  const top = street + RISE;
  const wall = (name, a0, b0, a1, b1) =>
    nodes.push(
      box(a0, b0, a1, b1, top, top + 0.85, C.stone, { id: id(`parapet-${name}`) }),
      box(a0, b0, a1, b1, top + 0.85, top + 0.95, C.pale, { id: id(`parapet-${name}-cap`) }),
    );
  const half = STEPS.width / 2;
  const w = 0.4;
  nodes.push(
    box(x0, z0, x1, z1, street, top, C.stone, { id: id('terrace') }),
    drawn(x0 + 0.5, z0 + 0.5, x1 - 0.5, z1 - 0.5, top, top + 0.015, C.paving, {
      id: id('terrace-paving'),
    }),
  );
  const stairs = (name, x, z, yaw) =>
    nodes.push({
      id: id(`steps-${name}`),
      type: 'stairs',
      pos: [x, street, z],
      size: [STEPS.width, RISE, STEPS.run],
      ...(yaw ? { yaw } : {}),
      steps: 5,
      color: C.pale,
    });
  stairs('n', cx, z0 - STEPS.run / 2, 0);
  stairs('s', cx, z1 + STEPS.run / 2, 180);
  stairs('w', x0 - STEPS.run / 2, cz, 90);
  stairs('e', x1 + STEPS.run / 2, cz, -90);
  // its parapets, eye height from the plaza and waist height from the terrace, and a lamp
  // pier at each corner
  for (const [tag, a0, b0, a1, b1] of [
    ['n1', x0 + 1, z0, cx - half, z0 + w],
    ['n2', cx + half, z0, x1 - 1, z0 + w],
    ['s1', x0 + 1, z1 - w, cx - half, z1],
    ['s2', cx + half, z1 - w, x1 - 1, z1],
    ['w1', x0, z0 + 1, x0 + w, cz - half],
    ['w2', x0, cz + half, x0 + w, z1 - 1],
    ['e1', x1 - w, z0 + 1, x1, cz - half],
    ['e2', x1 - w, cz + half, x1, z1 - 1],
  ])
    wall(tag, a0, b0, a1, b1);
  for (const [k, [x, z]] of [
    [x0, z0],
    [x1 - 1, z0],
    [x0, z1 - 1],
    [x1 - 1, z1 - 1],
  ].entries())
    nodes.push(
      box(x, z, x + 1, z + 1, top, top + 2.1, C.stone, { id: id(`pier-${k + 1}`) }),
      drawn(x + 0.2, z + 0.2, x + 0.8, z + 0.8, top + 2.1, top + 2.7, '#efe6c8', {
        id: id(`pier-${k + 1}-lamp`),
      }),
    );
  // the monument: a stepped plinth and a tall shaft
  nodes.push(
    box(cx - 3, cz - 3, cx + 3, cz + 3, top, top + 2.6, C.stone, { id: id('plinth') }),
    box(cx - 1.7, cz - 1.7, cx + 1.7, cz + 1.7, top + 2.6, top + 4.2, C.pale, {
      id: id('plinth-2'),
    }),
    box(cx - 0.9, cz - 0.9, cx + 0.9, cz + 0.9, top + 4.2, top + 14, C.pale, { id: id('shaft') }),
    box(cx - 1.2, cz - 1.2, cx + 1.2, cz + 1.2, top + 14, top + 14.5, C.stone, { id: id('cap') }),
    box(cx - 0.7, cz - 0.7, cx + 0.7, cz + 0.7, top + 14.5, top + 16.2, C.bronze, {
      id: id('finial'),
    }),
    ...[
      ['n', cx - 1.2, cz - 3.04, cx + 1.2, cz - 3],
      ['s', cx - 1.2, cz + 3, cx + 1.2, cz + 3.04],
      ['w', cx - 3.04, cz - 1.2, cx - 3, cz + 1.2],
      ['e', cx + 3, cz - 1.2, cx + 3.04, cz + 1.2],
    ].map(([tag, a0, b0, a1, b1]) =>
      drawn(a0, b0, a1, b1, top + 0.8, top + 2, C.bronze, { id: id(`plaque-${tag}`) }),
    ),
  );

  // ------------------------------------------------------------ the evacuation lines (NW)
  put('army-tent', 144.5, 135.4);
  put('army-tent', 153.4, 130.4);
  put('army-tent', 160.6, 139.2);
  put('registration-screen', 152.4, 136.4, 90);
  put('registration-screen', 167, 136, 90);
  put('folding-table-set', 144.5, 135, 0);
  put('folding-table', 160.6, 138.4);
  put('crate-pallet', 149.8, 128.2);
  put('crate-pallet', 155, 138.6, 90);
  put('city-bus', 152, 149.2, 90);
  blocks(163.4, 130, 4);
  put('sandbag-wall', 150, 142.2);
  put('box-van', 165.4, 146.6, 8, { colors: ARMY });

  put('digital-billboard-wide', 168, 151);
  put('ad-shelter', 160.4, 160, 90);

  // ------------------------------------------------------------ the post by the court (NE)
  blocks(194.4, 130.6, 5);
  blocks(190.4, 136.2, 1);
  blocks(205.6, 137, 4);
  put('guard-booth', 206.6, 127.4, 90);
  put('sandbag-wall', 200, 133.6);
  put('flood-light', 203, 131.4);
  put('ad-column', 199, 140.2);
  put('digital-billboard-wide', 190.6, 130.8);
  put('crate-pallet', 197.4, 134.2, 90);
  put('ad-column', 183.4, 138.4);
  put('ad-column', 172.4, 142.6);

  // ------------------------------------------------------------ the bank's back (W)
  blocks(136.8, 147, 4, true);
  blocks(137, 164.6, 3, true);
  put('armored-van', 144.6, 160, 4);
  put('digital-billboard', 151.6, 161.6, 90);
  put('photo-booth', 137.4, 177.4, 90);
  put('ad-shelter', 143.4, 174, 0);
  put('crate-pallet', 141.4, 154.4, 12);
  put('digital-billboard-wide', 157.4, 155.4);
  put('ad-column', 164.6, 164);
  put('digital-billboard', 148.4, 177.4, 90);
  put('ad-column', 154, 166.6);

  // ------------------------------------------------------------ stalls by the alley (E)
  put('snack-van', 204.4, 154.6, 86);
  put('kiosk-booth', 195.4, 146.8);
  put('service-hutch', 209, 166.4, 90);
  put('service-hutch', 203.4, 170.8);
  put('service-hutch', 201, 170.8);
  put('picnic-bench', 198, 159.4);
  put('picnic-bench', 202, 162.2, 90);
  put('parasol', 198, 156.4);
  put('ad-column', 192.4, 162.4);
  put('digital-billboard', 207.6, 146.8, 90);
  put('vending-machine', 206.4, 170.8);
  put('clock-tower', 207.6, 180.2);

  // ------------------------------------------------------------ the offices' forecourt (S)
  put('kiosk-booth', 182.6, 182);
  put('art-slabs', 170, 178.4);
  put('digital-billboard-wide', 152.4, 180.4);
  put('digital-billboard', 146.4, 187.4, 90);
  put('ad-shelter', 155.2, 189.4, 180);
  put('digital-billboard', 169.4, 189.6, 90);
  put('ad-column', 162.4, 183.6);
  put('city-bus', 196.8, 183.6, 62);
  put('photo-booth', 179, 190.6, 90);
  put('mall-bench', 160, 176.4);
  put('mall-bench', 188, 176.8);

  put('digital-billboard-wide', 163, 187.6);
  put('ad-column', 188.4, 187);
  put('ad-shelter', 206, 190.8);
  // off the terrace's corners, across the diagonals past it
  put('digital-billboard', 168.6, 155.4, 90);
  put('ad-column', 190.4, 157.8);
  put('digital-billboard', 182.4, 175.4);
  put('service-hutch', 168.4, 173.2, 90);

  // trees and lamps, dressing
  for (const [x, z] of [
    [158.4, 168.6],
    [165.6, 172.6],
    [190, 169.4],
    [189.2, 152.6],
    [163, 151.6],
    [176, 147.6],
    [181.6, 148.4],
    [148.4, 169.4],
    [174.6, 185.6],
  ])
    put('tree-planter', x, z);
  for (const [x, z] of [
    [160, 144.8],
    [190.6, 143.6],
    [154, 173.6],
    [190.4, 187.8],
  ])
    put('street-lamp', x, z);

  return group('Plaza cover', nodes);
}
