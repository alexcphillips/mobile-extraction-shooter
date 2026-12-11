// The Container Yard's customs inspection (docs/exteriors.md), used by port-container-yard.mjs
// in map axes: the scanner portal over the truck lane, and the inspectors' post beside it.
//
// - The post is a small gabled customs house in buff brick and cream boards, teal its accent
//   (no other place on Port uses it; burgundy is the Customs Office's): CUSTOMS on the gable
//   over the truck lane, a canopy on posts over the drivers' window, a flag.
// - Two rooms, each with its own door to the lane and one between, so there's a way through:
//   the scan office (its console under the window on the portal) and the bond store behind,
//   where what's been seized is weighed and shelved.
// - The portal: two detector towers and a beam, banded for the trucks.
//
// The roof, canopy, posts and towers collide; the rest is drawn.
import { buildingKit } from './mapkit/building.mjs';
import { cornersOf, dresser } from './mapkit/cladding.mjs';
import { paint } from './mapkit/lettering.mjs';
import { box, drawn, prefab } from './mapkit/nodes.mjs';
import { roomWalls } from './mapkit/rooms.mjs';

export const POST_LOOK = {
  wall: '#d8d2c1',
  lap: '#c6bfad',
  brick: '#9a7a55',
  teal: '#235a5c',
  frame: '#33393c',
  white: '#ece9e0',
  roof: '#4b5256',
  steel: '#8b9296',
  tower: '#b4bab8',
  panel: '#3f474b',
  yellow: '#c99a2a',
  lamp: '#f2ecd0',
};
const ided = (id, node) => ({ id, ...node });
const H = 3; // the eaves

/** The post: x 375–381.4, z 39.6–47, the truck lane to its east. */
export function inspectionPost({ C }) {
  const L = POST_LOOK;
  const [x0, z0, x1, z1] = [375, 39.6, 381.4, 47];
  const zm = 42.6; // between the bond store (north) and the scan office
  const out = [];
  const put = (name, x, z, id, yaw = 0) =>
    out.push(prefab(name, x, z, { id: `yc-customs-${id}`, ...(yaw ? { yaw } : {}) }));
  const door = (name) => ({ color: L.teal, name });
  const glass = C['ship-glass'];
  const rooms = [
    { r: [x0, z0, x1, zm], yb: 0, yt: H },
    { r: [x0, zm, x1, z1], yb: 0, yt: H },
  ];
  const walls = roomWalls({
    floor: '#86827a',
    rooms,
    openings: [
      { axis: 'z', c: x1, at: 43.5, w: 1, y: 0, h: 2.1, door: door('Customs post') },
      { axis: 'z', c: x1, at: 45.5, w: 1.6, y: 1, h: 1.1, glass },
      { axis: 'z', c: x1, at: 41, w: 1.1, y: 0, h: 2.1, door: door('Bond store') },
      { axis: 'x', c: z1, at: 378.2, w: 2.6, y: 1.6, h: 0.8, glass },
      { axis: 'x', c: z0, at: 379.6, w: 1, y: 1.4, h: 0.7, glass },
      { axis: 'x', c: zm, at: 376.3, w: 0.9, y: 0, h: 2.1, door: door('Bond store inner') },
    ],
    inside: '#d8d3c4',
    outside: L.wall,
  });
  out.push(...walls);
  out.push(
    ided('yc-customs-ceiling', box(x0 - 0.1, z0 - 0.1, x1 + 0.1, z1 + 0.1, H, H + 0.15, '#cfcabd')),
  );

  // ---------------------------------------------------------------- inside
  // the scan office: the console on the portal, the inspector's desk and files
  put('scanner-console', 378.2, 46.4, 'console', 180);
  put('office-chair', 378.2, 45.2, 'console-chair');
  put('metal-desk', 375.55, 44.9, 'desk', 90);
  put('filing-cabinet', 375.5, 46.5, 'files', 90);
  put('coat-rack', 377.7, zm + 0.11, 'coats');
  put('notice-board', 379.5, zm + 0.12, 'board');
  put('water-cooler', 381.0, 46.5, 'cooler', -90);
  // the bond store: the seized goods shelved and stacked, the scale by its door
  put('evidence-shelf', 376.2, 40.0, 'bond-1');
  put('evidence-shelf', 377.5, 40.0, 'bond-2');
  put('contraband-pallet', 379.4, 40.35, 'bond-3');
  put('platform-scale', 378.9, 41.8, 'bond-scale');

  // ---------------------------------------------------------------- outside
  const d = dresser({ id: 'yc-customs', nodes: walls, rooms, colors: [L.wall] });
  for (const f of d.faces) {
    d.cover(f, 0, 0.9, 0.04, L.brick, 'brick');
    d.cover(f, 0.9, 0.98, 0.07, L.teal, 'belt');
    d.laps(f, 0.98, H, { step: 0.24, p: 0.025, color: L.lap });
    d.trims(f, { color: L.teal, p: 0.06, sill: L.white });
    d.bars(f, { color: L.white, pane: 0.8 });
  }
  const at = cornersOf([x0, z0, x1, z1]);
  d.corners(at, 0, 0.9, L.brick);
  d.corners(at, 0.9, H, L.teal);
  // the roof, its ridge along the lane's crossing: the gable faces the trucks
  const { roof } = buildingKit({ C: {} });
  const r = roof('yc-customs-roof', x0 - 0.1, x1 + 0.1, z0 - 0.1, z1 + 0.1, H + 0.15, 28, {
    roof: L.roof,
    gable: L.teal,
  });
  out.push(...r.nodes);
  out.push(
    ided(
      'yc-customs-ridge',
      drawn(x0 - 0.4, 43.18, x1 + 0.4, 43.42, r.ridge - 0.05, r.ridge + 0.12, L.frame),
    ),
  );
  const g = x1 + 0.1; // the gable's face
  const name = (y) => ({ at: [g, y, 43.3], out: [1, 0], color: L.white, off: 0.01 });
  out.push(...paint('CUSTOMS', { ...name(3.62), cell: 0.13 }));
  out.push(
    ...paint('CUSTOMS', { ...name(3.62), at: [x0 - 0.1, 3.62, 43.3], out: [-1, 0], cell: 0.13 }),
  );
  // gutters and downpipes along the eaves
  for (const [z, s] of [
    [z0 - 0.55, -1],
    [z1 + 0.55, 1],
  ]) {
    d.put(drawn(x0 - 0.3, z - 0.06, x1 + 0.3, z + 0.06, 2.8, 2.92, L.frame), 'gutter');
    const w = s < 0 ? z0 - 0.17 : z1 + 0.17;
    d.put(drawn(x0 + 0.2, w - 0.05, x0 + 0.3, w + 0.05, 0, 2.85, L.frame), 'downpipe');
  }
  // the stove's flue
  d.put(
    {
      type: 'cylinder',
      collide: false,
      pos: [376.2, 3.4, 45.4],
      radius: 0.13,
      height: 1.9,
      sides: 8,
      color: L.frame,
    },
    'flue',
  );
  d.put(
    {
      type: 'cylinder',
      collide: false,
      pos: [376.2, 5.3, 45.4],
      radius: 0.22,
      height: 0.1,
      sides: 8,
      color: L.frame,
    },
    'flue-cap',
  );
  // the canopy over the drivers' window and the doors, on its posts
  const [ca, cb, cx] = [40.2, 46.8, x1 + 1.9];
  d.put(box(x1 + 0.1, ca, cx, cb, 2.5, 2.62, L.roof), 'canopy');
  d.put(drawn(cx, ca - 0.04, cx + 0.04, cb + 0.04, 2.42, 2.72, L.teal), 'canopy-fascia');
  for (const z of [ca - 0.04, cb])
    d.put(drawn(x1 + 0.2, z, cx, z + 0.04, 2.42, 2.72, L.teal), 'canopy-fascia');
  out.push(
    ...paint('INSPECTION', {
      at: [cx + 0.04, 2.48, 43.5],
      out: [1, 0],
      cell: 0.037,
      color: L.white,
      off: 0.005,
    }),
  );
  for (const z of [ca + 0.15, 42.3, cb - 0.15])
    d.put(box(cx - 0.2, z - 0.06, cx - 0.08, z + 0.06, 0, 2.5, L.frame), 'canopy-post');
  for (const z of [41, 43.5])
    d.put(drawn(x1 + 0.8, z - 0.3, x1 + 1.0, z + 0.3, 2.45, 2.5, L.lamp), 'lamp');
  // the ledge the drivers pass their papers over
  d.put(drawn(x1 + 0.16, 44.8, x1 + 0.45, 46.2, 0.94, 1.0, L.steel), 'ledge');
  // bollards against the trucks, the flag
  for (const z of [40.0, 43.0, 47.2])
    d.put(box(cx + 0.35, z - 0.09, cx + 0.53, z + 0.09, 0, 0.95, L.yellow), 'bollard');
  d.put(box(381.75, 47.5, 381.85, 47.6, 0, 6.2, L.white), 'flagpole');
  d.put(drawn(381.85, 47.53, 383.25, 47.57, 5.2, 6.1, L.teal), 'flag');
  d.put(drawn(381.85, 47.52, 383.25, 47.58, 5.58, 5.72, L.white), 'flag-band');
  return [...out, ...d.out];
}

/** The scanner portal, over the truck lane (x 387–394). */
export function scannerPortal() {
  const L = POST_LOOK;
  const n = [];
  const towers = [
    [1, 385.8, 387.2],
    [2, 393.8, 395.2],
  ];
  for (const [k, x0, x1] of towers) {
    n.push(ided(`yc-scanner-tower-${k}`, box(x0, 44, x1, 48, 0, 5.2, L.tower)));
    // the detectors, facing each other across the lane
    const f = k === 1 ? [x1, x1 + 0.05] : [x0 - 0.05, x0];
    n.push(ided(`yc-scanner-panel-${k}`, drawn(f[0], 44.5, f[1], 47.5, 0.6, 4.8, L.panel)));
    for (const [i, y] of [1.2, 2, 2.8, 3.6, 4.4].entries()) {
      const g = k === 1 ? [x1 + 0.05, x1 + 0.07] : [x0 - 0.07, x0 - 0.05];
      n.push(
        ided(`yc-scanner-slot-${k}-${i + 1}`, drawn(g[0], 44.7, g[1], 47.3, y, y + 0.08, L.teal)),
      );
    }
    // the ends the trucks drive at: yellow and dark bands, a teal collar
    for (const [e, z] of [
      ['n', 44 - 0.03],
      ['s', 48],
    ]) {
      for (let i = 0; i < 6; i++)
        n.push(
          ided(
            `yc-scanner-band-${k}-${e}${i + 1}`,
            drawn(
              x0 - 0.02,
              z,
              x1 + 0.02,
              z + 0.03,
              0.1 + i * 0.25,
              0.35 + i * 0.25,
              i % 2 ? L.frame : L.yellow,
            ),
          ),
        );
      // the stop and go lamps
      n.push(
        ided(
          `yc-scanner-signal-${k}-${e}`,
          drawn((x0 + x1) / 2 - 0.2, z - 0.02, (x0 + x1) / 2 + 0.2, z + 0.05, 2.6, 3.3, L.frame),
        ),
      );
      const face = e === 'n' ? [z - 0.04, z - 0.02] : [z + 0.05, z + 0.07];
      for (const [c, y] of [
        ['#9c3428', 3.0],
        ['#4f8a55', 2.7],
      ])
        n.push(
          ided(
            `yc-scanner-signal-${k}-${e}-${y * 10}`,
            drawn((x0 + x1) / 2 - 0.1, face[0], (x0 + x1) / 2 + 0.1, face[1], y, y + 0.2, c),
          ),
        );
    }
    n.push(
      ided(`yc-scanner-collar-${k}`, drawn(x0 - 0.04, 43.96, x1 + 0.04, 48.04, 4.9, 5.2, L.teal)),
    );
    n.push(
      ided(`yc-scanner-foot-${k}`, drawn(x0 - 0.05, 43.95, x1 + 0.05, 48.05, 0, 0.1, L.frame)),
    );
  }
  n.push(ided('yc-scanner-beam', drawn(385.8, 44.4, 395.2, 47.6, 5.2, 6, L.tower)));
  for (const [e, z, s] of [
    ['n', 44.4, -1],
    ['s', 47.6, 1],
  ]) {
    const zb = s < 0 ? [z - 0.05, z] : [z, z + 0.05];
    n.push(ided(`yc-scanner-board-${e}`, drawn(387.4, zb[0], 393.6, zb[1], 5.28, 5.92, L.teal)));
    n.push(
      ...paint('CARGO SCANNER', {
        at: [390.5, 5.39, z + s * 0.05],
        out: [0, s],
        cell: 0.085,
        color: L.white,
        off: 0.005,
      }),
    );
  }
  return n;
}
