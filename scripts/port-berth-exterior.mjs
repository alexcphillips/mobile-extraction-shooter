// The berth's outsides (docs/exteriors.md), used by gen-port.mjs, dressed from the nodes
// port-berth.mjs built, in the quay's frame:
//
// - Its own look, the stevedores': green-gray cladding and white render, and their deep green
//   as the accent on the bands, coping and sign (no other place on Port uses it).
// - The shed: one long low gable over the hall, its ridge down the quay, ridge vents; a dark
//   base course, a green eave band and pilasters (facade()); BERTH 3 painted big on the quay
//   face, so the berth reads from the ship and across the water.
// - The tower: green bands at each floor, a green fascia round the lookout's sunshade roof,
//   STEVEDORES on a board up there (what it is, no company name) and a radio mast: the
//   berth's landmark.
//
// Everything is drawn except the roofs' slabs and facade()'s pilasters. Nothing new is in
// reach: the shed's roof had no way up, and the tower's sign and mast stand on the lookout's
// roof, out of a jump's reach from the walkway's rail.
import { buildingKit } from './mapkit/building.mjs';
import { paint, textLength } from './mapkit/lettering.mjs';
import { drawn } from './mapkit/nodes.mjs';
import { BERTH_LOOK, SHED, TOWER } from './port-berth.mjs';
import { facade } from './port-works-exterior.mjs';

export const BERTH_FACADE = {
  base: '#4b5052',
  band: BERTH_LOOK.green,
  trim: '#3b3f42',
  roof: '#59605c',
  glass: '#5d7b8c',
  letters: '#ece9e0',
};
const LIFT = 0.25; // the gable stands this far off the shed's ceiling slab, the strip filled
const ided = (id, node) => ({ id, ...node });

/** The shed's nodes with its outside added. */
export function withBerthShedOutside(nodes) {
  const L = BERTH_LOOK;
  const P = BERTH_FACADE;
  const S = SHED;
  const { roof } = buildingKit({ C: {} });
  const out = [...facade('bb-ext', nodes, { color: L.clad, mid: [35, 25], palette: P })];
  const top = S.h + 0.2;
  const r = roof('bb-ext-roof', S.x0 - 0.1, S.x1 + 0.1, S.z0 - 0.1, S.z1 + 0.1, top + LIFT, 10, {
    roof: P.roof,
    gable: L.clad,
  });
  out.push(...r.nodes);
  out.push(
    ided(
      'bb-ext-roof-fill',
      drawn(S.x0 - 0.09, S.z0 - 0.1, S.x1 + 0.09, S.z1 + 0.1, top, top + LIFT - 0.08, L.clad),
    ),
  );
  const zc = (S.z0 + S.z1) / 2;
  for (const [k, [a, b]] of [
    [S.x0 + 3, 33],
    [37, S.x1 - 3],
  ].entries())
    out.push(
      ided(
        `bb-ext-vent-${k + 1}`,
        drawn(a, zc - 0.5, b, zc + 0.5, r.ridge - 0.05, r.ridge + 0.35, P.trim),
      ),
    );
  // BERTH 3 on the quay face, between the east big door and the gable
  out.push(
    ...paint('BERTH 3', {
      at: [47, 2.3, S.z0 - 0.1],
      out: [0, -1],
      cell: 0.42,
      color: P.letters,
      off: 0.05,
    }),
  );
  return [...nodes, ...out];
}

/** The tower's nodes with its outside added. */
export function withTowerOutside(nodes) {
  const L = BERTH_LOOK;
  const P = BERTH_FACADE;
  const T = TOWER;
  const F = T.f;
  const out = [...facade('st-ext', nodes, { color: L.render, mid: [121, 26], palette: P })];
  // a green band at each floor line, round the shaft (the outside stair's side too, behind it)
  const o = 0.13;
  for (const [k, y] of [F, 2 * F].entries()) {
    const [y0, y1] = [y - 0.35, y - 0.05];
    out.push(
      ided(
        `st-ext-band-n-${k + 1}`,
        drawn(T.x0 - o, T.z0 - o, T.x1 + o, T.z0 - 0.1, y0, y1, P.band),
      ),
    );
    out.push(
      ided(
        `st-ext-band-s-${k + 1}`,
        drawn(T.x0 - o, T.z1 + 0.1, T.x1 + o, T.z1 + o, y0, y1, P.band),
      ),
    );
    out.push(
      ided(
        `st-ext-band-w-${k + 1}`,
        drawn(T.x0 - o, T.z0 - 0.1, T.x0 - 0.1, T.z1 + 0.1, y0, y1, P.band),
      ),
    );
  }
  // the lookout's sunshade: a green fascia under its roof's edge
  const [c0, c1, c2, c3] = T.cab;
  const fy = [3 * F + 2.5, 3 * F + 2.8];
  const e = 0.5;
  out.push(ided('st-ext-fascia-n', drawn(c0 - e, c1 - e, c2 + e, c1 - e + 0.04, ...fy, P.band)));
  out.push(ided('st-ext-fascia-s', drawn(c0 - e, c3 + e - 0.04, c2 + e, c3 + e, ...fy, P.band)));
  out.push(
    ided(
      'st-ext-fascia-w',
      drawn(c0 - e, c1 - e + 0.04, c0 - e + 0.04, c3 + e - 0.04, ...fy, P.band),
    ),
  );
  out.push(
    ided(
      'st-ext-fascia-e',
      drawn(c2 + e - 0.04, c1 - e + 0.04, c2 + e, c3 + e - 0.04, ...fy, P.band),
    ),
  );
  // what it is on a board on the roof, read from the quay and from the land
  const roofTop = 3 * F + 3.0;
  const name = 'STEVEDORES';
  const cell = 0.17;
  const w = textLength(name, cell) + 0.8;
  const xm = (c0 + c2) / 2;
  const zb = c1 + 0.6;
  out.push(
    ided(
      'st-ext-sign',
      drawn(xm - w / 2, zb - 0.06, xm + w / 2, zb + 0.06, roofTop + 0.2, roofTop + 1.35, P.band),
    ),
  );
  for (const k of [-1, 1])
    out.push(
      ided(
        `st-ext-sign-leg-${k > 0 ? 'e' : 'w'}`,
        drawn(
          xm + k * (w / 2 - 0.4) - 0.05,
          zb - 0.05,
          xm + k * (w / 2 - 0.4) + 0.05,
          zb + 0.05,
          roofTop,
          roofTop + 0.2,
          P.trim,
        ),
      ),
    );
  out.push(
    ...paint(name, {
      at: [xm, roofTop + 0.35, zb - 0.06],
      out: [0, -1],
      cell,
      color: P.letters,
      off: 0.02,
    }),
  );
  out.push(
    ...paint(name, {
      at: [xm, roofTop + 0.35, zb + 0.06],
      out: [0, 1],
      cell,
      color: P.letters,
      off: 0.02,
    }),
  );
  // the radio mast at the lookout's south-west corner, its light
  const [mx, mz] = [c0 + 0.6, c3 - 0.6];
  out.push({
    type: 'cylinder',
    id: 'st-ext-mast',
    pos: [mx, roofTop, mz],
    radius: 0.07,
    height: 5,
    color: P.trim,
    sides: 6,
    collide: false,
  });
  out.push({
    type: 'cylinder',
    id: 'st-ext-mast-light',
    pos: [mx, roofTop + 5, mz],
    radius: 0.14,
    height: 0.25,
    color: '#c23a2a',
    sides: 8,
    collide: false,
  });
  return [...nodes, ...out];
}
