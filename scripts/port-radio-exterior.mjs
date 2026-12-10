// The Radio Hut's outside (docs/exteriors.md), used by port-small.mjs, in the hut's frame
// (front +z, the ring road). Its own look: a 1950s signal station in pale render on a
// charcoal base, with teal doors, trims and parapet, PORT RADIO standing on its roof, and a
// red and white lattice mast beside it as the landmark.
//
// The parapet, the roof's plant, the sign and the mast's feet collide; all of it is out of
// reach but the feet. The rest is drawn, read from the hut's own walls.
import { along, box, drawn, prefab } from './mapkit/nodes.mjs';
import { cornersOf, dresser } from './mapkit/cladding.mjs';
import { paint, textLength } from './mapkit/lettering.mjs';

export const RADIO_LOOK = {
  wall: '#c3c0b2',
  base: '#464a4a',
  teal: '#3c6366',
  white: '#e4e1d6',
  steel: '#7a7f82',
  dark: '#33383a',
  red: '#a8402e',
};

/** @param {{ nodes: any[], rooms: any[], half: number[], h: number }} o */
export function radioOutside({ nodes, rooms, half: [hx, hz], h }) {
  const L = RADIO_LOOK;
  const d = dresser({ id: 'radio', nodes, rooms, colors: [L.wall] });
  for (const f of d.faces) {
    d.cover(f, 0, 0.6, 0.05, L.base, 'base');
    d.cover(f, h - 0.35, h, 0.04, L.teal, 'band');
    d.trims(f, { color: L.teal, w: 0.12 });
    d.bars(f, { color: L.teal, pane: 0.9, cross: false });
    // a hood over each door
    for (const o of f.ops.filter((q) => q.door))
      d.skin(f, o.a - 0.4, o.b + 0.4, o.top + 0.16, o.top + 0.28, 0.9, L.teal, 'hood');
  }
  const corners = cornersOf([-hx, -hz, hx, hz]);
  d.corners(corners, 0, 0.6, L.base);
  d.corners(corners, 0.6, h - 0.35, L.white);
  d.corners(corners, h - 0.35, h, L.teal);
  // the generator room: louvres on its front and east wall, its exhaust up the wall
  const front = d.face('+z');
  const east = d.face('+x');
  for (const [f, a, b] of [
    [front, 6.4, 7.5],
    [east, -3, -1.2],
  ]) {
    d.skin(f, a, b, 0.9, 2.1, 0.03, L.dark, 'louvre');
    for (let y = 0.95; y < 2.05; y += 0.18)
      d.skin(f, a + 0.05, b - 0.05, y, y + 0.08, 0.07, L.steel, 'slat');
  }
  d.put(
    {
      type: 'cylinder',
      pos: [hx + 0.28, 1.6, 2.6],
      radius: 0.11,
      height: 3.4,
      sides: 8,
      color: L.steel,
      collide: false,
    },
    'exhaust',
  );
  d.put(
    {
      type: 'cylinder',
      pos: [hx + 0.28, 2.3, 2.6],
      radius: 0.14,
      height: 0.9,
      sides: 8,
      color: L.dark,
      collide: false,
    },
    'silencer',
  );
  d.put(drawn(hx + 0.1, 2.5, hx + 0.28, 2.7, 1.6, 1.8, L.steel), 'exhaust-elbow');

  // the parapet round the roof, coped; the roof's plant; the name standing over the front
  const top = h + 0.25;
  const [px, pz] = [hx + 0.2, hz + 0.2];
  for (const [x0, z0, x1, z1] of [
    [-px, -pz, px, -pz + 0.2],
    [-px, pz - 0.2, px, pz],
    [-px, -pz + 0.2, -px + 0.2, pz - 0.2],
    [px - 0.2, -pz + 0.2, px, pz - 0.2],
  ]) {
    d.put(box(x0, z0, x1, z1, top, top + 0.45, L.wall), 'parapet');
    d.put(
      drawn(x0 - 0.04, z0 - 0.04, x1 + 0.04, z1 + 0.04, top + 0.45, top + 0.53, L.base),
      'coping',
    );
  }
  const [cell, u, y] = [0.17, -2.2, top + 0.75];
  const w = textLength('PORT RADIO', cell) / 2 + 0.3;
  d.put(box(u - w, pz - 0.5, u + w, pz - 0.38, y, y + 1.25, L.teal), 'name-board');
  for (const x of [u - w + 0.4, u, u + w - 0.4])
    d.put(box(x - 0.06, pz - 0.5, x + 0.06, pz - 0.38, top, y, L.dark), 'name-post');
  paint('PORT RADIO', {
    at: [u, y + 0.2, pz - 0.38],
    out: [0, 1],
    cell,
    color: L.white,
    off: 0,
  }).forEach((q) => d.put(q, 'letter'));
  d.put(box(3.4, -2.6, 6.4, -0.4, top, top + 1.2, L.wall), 'plant-room');
  d.put(box(3.2, -2.8, 6.6, -0.2, top + 1.2, top + 1.32, L.base), 'plant-roof');
  d.put(prefab('ac-condenser', 0.4, -2.2, {}, top), 'condenser');
  // the dish on its post, tipped up to the sea, and the whips
  d.put(box(-5.1, -2.3, -4.9, -2.1, top, top + 1.3, L.steel), 'dish-post');
  d.put(
    {
      type: 'cylinder',
      pos: [-5, top + 1.5, -2.0],
      radius: 0.85,
      height: 0.14,
      sides: 14,
      pitch: 60,
      color: L.white,
    },
    'dish',
  );
  for (const [x, z, t] of [
    [-7.4, -3.6, 4.5],
    [-2.6, -3.8, 3.4],
    [6.2, -0.6, 5.2],
  ])
    d.put(drawn(x - 0.03, z - 0.03, x + 0.03, z + 0.03, top, top + t, L.white), 'whip');

  mast(d, hx + 4, -2.3, [hx + 0.2, top]);
  return d.out;
}

/**
 * The lattice mast at (x, z): four legs straight and solid as high as a player reaches, then
 * tapering, braced, in red and white bands; its dishes, its light, and the cables to the hut
 * at `from` [x, y].
 */
function mast(d, x, z, from) {
  const L = RADIO_LOOK;
  const [H, N] = [16, 6];
  const y = (i) => (i * H) / N;
  const r = (i) => (i <= 1 ? 0.9 : 0.9 - (0.6 * (i - 1)) / (N - 1));
  const at = (i, sx, sz) => [x + sx * r(i), y(i), z + sz * r(i)];
  const around = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ];
  for (let i = 0; i < N; i++) {
    const color = i % 2 ? L.white : L.red;
    for (const [k, [sx, sz]] of around.entries()) {
      const [nx, nz] = around[(k + 1) % 4];
      if (i === 0) {
        const [cx, , cz] = at(0, sx, sz);
        d.put(box(cx - 0.1, cz - 0.1, cx + 0.1, cz + 0.1, 0, y(1), color), 'mast-leg');
        d.put(box(cx - 0.3, cz - 0.3, cx + 0.3, cz + 0.3, 0, 0.3, '#8c8a84'), 'mast-foot');
      } else d.put(along(at(i, sx, sz), at(i + 1, sx, sz), 0.16, 0.16, color), 'mast-leg');
      // a brace up each face, the other way on each band, and a ring at its top
      const [a, b] =
        i % 2
          ? [
              [sx, sz],
              [nx, nz],
            ]
          : [
              [nx, nz],
              [sx, sz],
            ];
      d.put(along(at(i, ...a), at(i + 1, ...b), 0.07, 0.07, color), 'mast-brace');
      d.put(along(at(i + 1, sx, sz), at(i + 1, nx, nz), 0.09, 0.09, color), 'mast-ring');
    }
  }
  for (const [dy, dx, yaw] of [
    [10.4, 0.75, 90],
    [12.6, -0.65, -90],
  ])
    d.put(
      {
        type: 'cylinder',
        pos: [x + dx, dy, z],
        radius: 0.6,
        height: 0.16,
        sides: 14,
        roll: yaw,
        color: L.white,
        collide: false,
      },
      'mast-dish',
    );
  d.put(drawn(x - 0.04, z - 0.04, x + 0.04, z + 0.04, H, H + 2, L.steel), 'mast-whip');
  d.put(drawn(x - 0.14, z - 0.14, x + 0.14, z + 0.14, H, H + 0.28, L.red), 'mast-light');
  // the cable tray across from the roof
  d.put(
    along([from[0], from[1] + 0.15, z], [x - 0.8, from[1] + 0.15, z], 0.4, 0.12, L.steel),
    'cable-tray',
  );
}
