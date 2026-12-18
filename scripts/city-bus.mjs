// Calder's city bus, doors open (`city-bus-open`), from the user's notes on the southeast gate's
// bus: an aisle a player fits down, seats you can't climb, real windows and a way out on the
// far side. `node scripts/city-bus.mjs` writes it through the guarded writer.
//
// 12 × 2.55 m, origin on the floor under its middle, front on +z. Doors: front and middle on
// +x (the curb), and a rear door on −x so a player inside isn't trapped against one side.
// The sides are solid below 1.15 m and above 2.35 m with solid pillars between; the band
// between is glass panes (seen through, shot out), as are the windshield and rear window, so
// a bus is crouch cover, not a wall. Seats are slimmed for a 0.9 m aisle (the player is 0.7 m
// across), and an invisible box over every seat up to the ceiling stops stepping onto them
// (a cushion is a step from the floor) without stopping shots. No loot.
import { writePrefabs } from './mapkit/prefab-writer.mjs';

const r3 = (n) => Math.round(n * 1000) / 1000;
/** A box by its ends. */
const b = (x0, x1, y0, y1, z0, z1, color, extra = {}) => ({
  type: 'box',
  pos: [r3((x0 + x1) / 2), r3(y0), r3((z0 + z1) / 2)],
  size: [r3(x1 - x0), r3(y1 - y0), r3(z1 - z0)],
  color,
  ...extra,
});
/** Drawn only. */
const d = (x0, x1, y0, y1, z0, z1, color, extra = {}) =>
  b(x0, x1, y0, y1, z0, z1, color, { collide: false, ...extra });
/** An invisible collider. */
const solid = (x0, x1, y0, y1, z0, z1) => b(x0, x1, y0, y1, z0, z1, '#000000', { invisible: true });
const cyl = (x, y, z, radius, height, color, extra = {}) => ({
  type: 'cylinder',
  pos: [r3(x), r3(y), r3(z)],
  radius,
  height,
  sides: 8,
  color,
  collide: false,
  ...extra,
});
/** A pane of glass in a side wall (along z) or an end wall (along x), by its ends. */
const paneZ = (x, z0, z1, y0, y1) => ({
  type: 'glass',
  pos: [r3(x), r3(y0), r3((z0 + z1) / 2)],
  yaw: 90,
  size: [r3(z1 - z0), r3(y1 - y0)],
  thickness: 0.03,
  color: 'glass',
});
const paneX = (z, x0, x1, y0, y1) => ({
  type: 'glass',
  pos: [r3((x0 + x1) / 2), r3(y0), r3(z)],
  size: [r3(x1 - x0), r3(y1 - y0)],
  thickness: 0.03,
  color: 'glass',
});

const HX = 1.275; // half the outside width
const IN = 1.175; // the walls' inside faces
const WALL = (HX + IN) / 2;
const BASE = 0.202; // the body's bottom: nothing sees or crawls under it
const FLOOR = 0.36;
const SILL = 1.15; // the window band
const HEAD = 2.35;
const TOP = 2.948;
const CEIL = 2.8;
const END = 6; // half the length
const END_IN = 5.9;
const PILLAR = 0.12;

const nodes = [];
const add = (...n) => nodes.push(...n);

// --- floor, ends, roof
add(b(-1.265, 1.265, 0.205, FLOOR, -5.98, 5.98, 'floor'));
add(b(-1.2, 1.2, CEIL, 2.95, -END_IN, END_IN, 'inside'));
add(d(-1.225, 1.225, 2.95, 3.1, -5.9, 5.9, 'roof'));
add(d(-0.8, 0.8, 3.1, 3.42, -2.5, 0.1, 'roof-dark'));

/**
 * One side wall: spans along z, each a window run, a doorway or plain wall. A window run is
 * solid below the sill and above the head, pillars between panes; a doorway is open to the
 * floor under a header.
 */
function side(sx, spans) {
  const x0 = sx < 0 ? -HX : IN;
  const x1 = sx < 0 ? -IN : HX;
  const outer = sx * (HX + 0.003);
  for (const [kind, z0, z1] of spans) {
    if (kind === 'wall') add(b(x0, x1, BASE, TOP, z0, z1, 'paint'));
    if (kind === 'door') {
      add(b(x0, x1, HEAD, TOP, z0, z1, 'paint'));
      // frame posts inside the opening, and a yellow step edge on the floor
      for (const z of [z0 + 0.025, z1 - 0.025])
        add(d(sx * IN - 0.04, sx * IN + 0.04, FLOOR, HEAD, z - 0.025, z + 0.025, 'paint-dark'));
      const e0 = sx * (IN - 0.12);
      add(
        d(
          Math.min(e0, sx * IN),
          Math.max(e0, sx * IN),
          FLOOR,
          FLOOR + 0.005,
          z0 + 0.05,
          z1 - 0.05,
          'rail',
        ),
      );
      continue;
    }
    if (kind === 'win') {
      add(b(x0, x1, BASE, SILL, z0, z1, 'paint'));
      add(b(x0, x1, HEAD, TOP, z0, z1, 'paint'));
      const n = Math.max(1, Math.round((z1 - z0) / 1.25));
      const step = (z1 - z0) / n;
      const posts = Array.from({ length: n + 1 }, (_, i) => z0 + i * step);
      posts.forEach((z, i) => {
        const a = i === 0 ? z0 : i === n ? z1 - PILLAR : z - PILLAR / 2;
        add(b(x0, x1, SILL, HEAD, a, a + PILLAR, 'paint'));
        if (i < n) {
          const g0 = i === 0 ? z0 + PILLAR : z - PILLAR / 2 + PILLAR;
          const g1 = i === n - 1 ? z1 - PILLAR : posts[i + 1] - PILLAR / 2;
          add(paneZ(sx * WALL, g0, g1, SILL, HEAD));
        }
      });
      // a black seal under the band outside, the ad strip and stop cord inside
      add(
        d(
          Math.min(outer, sx * HX),
          Math.max(outer, sx * HX),
          SILL - 0.04,
          SILL - 0.003,
          z0,
          z1,
          'trim',
        ),
      );
      // inside, between the end walls
      const [i0, i1] = [Math.max(z0, -END_IN), Math.min(z1, END_IN)];
      const ad0 = sx * (IN - 0.01);
      add(
        d(
          Math.min(ad0, sx * IN),
          Math.max(ad0, sx * IN),
          HEAD + 0.04,
          CEIL - 0.04,
          i0 + 0.02,
          i1 - 0.02,
          'ad',
        ),
      );
      const c0 = sx * (IN - 0.03);
      add(
        d(
          Math.min(c0, sx * (IN - 0.01)),
          Math.max(c0, sx * (IN - 0.01)),
          HEAD - 0.03,
          HEAD - 0.015,
          i0,
          i1,
          'rail',
        ),
      );
    }
    // the dark skirt along the bottom outside, where there's wall
    add(d(Math.min(outer, sx * HX), Math.max(outer, sx * HX), BASE, 0.75, z0, z1, 'paint-dark'));
  }
}

// −x: a window over the rear bench, the rear door, then windows to the driver's
side(-1, [
  ['win', -END, -4.85],
  ['door', -4.85, -3.7],
  ['win', -3.7, END],
]);
// +x (the curb): windows, the middle door, windows, the front door, the wall by the dash
side(1, [
  ['win', -END, 0.325],
  ['door', 0.325, 1.475],
  ['win', 1.475, 4.175],
  ['door', 4.175, 5.325],
  ['wall', 5.325, END],
]);

// front: the windshield in its frame, destination sign above, bumper and lamps
add(b(-IN, IN, BASE, 0.95, END_IN, END, 'paint'));
add(b(-IN, IN, 2.5, TOP, END_IN, END, 'paint'));
for (const sx of [-1, 1])
  add(b(sx < 0 ? -IN : IN - 0.075, sx < 0 ? -IN + 0.075 : IN, 0.95, 2.5, END_IN, END, 'paint'));
add(paneX(END - 0.05, -IN + 0.075, IN - 0.075, 0.95, 2.5));
add(d(-1.025, 1.025, 2.58, 2.88, END + 0.003, END + 0.03, 'sign'));
add(d(-1.25, 1.25, 0.2, 0.5, END, END + 0.12, 'trim'));
for (const sx of [-1, 1])
  add(d(sx * 0.95 - 0.175, sx * 0.95 + 0.175, 0.62, 0.78, END + 0.003, END + 0.03, 'lamp'));

// rear: a window over the bench, bumper and tail lamps
add(b(-IN, IN, BASE, 1.45, -END, -END_IN, 'paint'));
add(b(-IN, IN, 2.45, TOP, -END, -END_IN, 'paint'));
for (const sx of [-1, 1])
  add(b(sx < 0 ? -IN : 1, sx < 0 ? -1 : IN, 1.45, 2.45, -END, -END_IN, 'paint'));
add(paneX(-END + 0.05, -1, 1, 1.45, 2.45));
add(d(-1.25, 1.25, 0.2, 0.5, -END - 0.12, -END, 'trim'));
for (const sx of [-1, 1])
  add(d(sx * 0.95 - 0.15, sx * 0.95 + 0.15, 0.62, 0.82, -END - 0.03, -END - 0.003, 'lamp-red'));

// wheels, set into the body, and their arches inside where no seat covers them
for (const z of [3.6, -2.9])
  for (const sx of [-1, 1]) {
    add(cyl(sx * 1.105, 0.35, z, 0.5, 0.3, 'tire', { roll: 90, sides: 10 }));
    add(cyl(sx * 1.275, 0.485, z, 0.28, 0.03, 'hub', { roll: 90 }));
  }
add(b(0.9, IN, FLOOR, 0.66, 3.1, 4.1, 'inside'));
add(b(-IN, -0.9, FLOOR, 0.66, 3.55, 3.9, 'inside'));

// --- seats: pairs along each side, slimmed for the aisle; a grab handle on each back's aisle
// corner; an invisible box over each to the ceiling so none is a step up
const SEAT_IN = 0.457;
const SEAT_OUT = IN - 0.002;
function seat(sx, z) {
  const [x0, x1] = sx < 0 ? [-SEAT_OUT, -SEAT_IN] : [SEAT_IN, SEAT_OUT];
  add(b(x0, x1, FLOOR, 0.8, z - 0.22, z + 0.22, 'seat-dark'));
  add(d(x0, x1, 0.8, 0.87, z - 0.23, z + 0.23, 'seat'));
  add(b(x0, x1, 0.79, 1.42, z - 0.285, z - 0.195, 'seat'));
  const hx = sx * (SEAT_IN + 0.04);
  add(d(hx - 0.02, hx + 0.02, 1.42, 1.5, z - 0.26, z - 0.22, 'rail'));
  add(solid(x0, x1, 0.81, CEIL, z - 0.3, z + 0.24));
}
for (const z of [-3.3, -2.2, -1.1, 0, 1.1, 2.2, 3.3]) seat(-1, z);
for (const z of [-4.4, -3.3, -2.2, -1.1, 2.6]) seat(1, z);
// the rear bench, the width of the bus
add(b(-SEAT_OUT, SEAT_OUT, FLOOR, 0.8, -5.78, -5.32, 'seat-dark'));
add(d(-SEAT_OUT, SEAT_OUT, 0.8, 0.87, -5.79, -5.31, 'seat'));
add(b(-SEAT_OUT, SEAT_OUT, 0.79, 1.46, -5.87, -5.77, 'seat'));
add(solid(-SEAT_OUT, SEAT_OUT, 0.81, CEIL, -END_IN, -5.3));

// --- the driver's place: seat, wheel, dash, the partition behind and the farebox on it
add(b(-1.05, -0.45, FLOOR, 0.8, 4.35, 4.85, 'seat-dark'));
add(b(-1.03, -0.47, 0.79, 1.5, 4.28, 4.38, 'seat'));
add(solid(-1.05, -0.45, 0.81, CEIL, 4.28, 4.85));
add(b(-1.15, 0.45, FLOOR, 1.11, 5.15, 5.75, 'trim'));
add(cyl(-0.75, 1.2, 5.1, 0.2, 0.04, 'trim', { pitch: 60 }));
add(b(-1.15, -0.28, FLOOR, 1.66, 3.92, 3.98, 'trim'));
add(b(-0.5, -0.3, FLOOR, 1.25, 3.98, 4.2, 'farebox'));
add(d(-0.48, -0.32, 1.25, 1.3, 4.0, 4.18, 'lamp'));

// --- poles at the aisle's edges and the doors, overhead rails with straps, ceiling lights
const POLE_H = CEIL - FLOOR;
for (const [x, z] of [
  [0.43, -3.9],
  [0.43, -1.7],
  [-0.43, 1.7],
  [-0.43, -0.6],
  [1.0, 0.25],
  [1.0, 1.55],
  [-1.0, -4.93],
  [-1.0, -3.62],
  [0.43, 3.95],
])
  add(cyl(x, FLOOR, z, 0.02, POLE_H, 'rail'));
for (const sx of [-1, 1]) {
  add(d(sx * 0.43 - 0.015, sx * 0.43 + 0.015, 2.45, 2.48, -5.2, 3.8, 'rail'));
  for (let z = -4.6; z < 3.6; z += 1.4)
    add(d(sx * 0.43 - 0.02, sx * 0.43 + 0.02, 2.22, 2.45, z - 0.02, z + 0.02, 'strap'));
  add(d(sx * 0.75 - 0.1, sx * 0.75 + 0.1, CEIL - 0.02, CEIL, -5.6, 5.4, 'lamp'));
}

const bus = {
  formatVersion: 3,
  id: 'city-bus-open',
  name: 'City bus, doors open',
  tags: ['vehicle', 'street'],
  colors: {
    paint: '#d9d5c9',
    'paint-dark': '#a8a397',
    roof: '#e8e5dc',
    'roof-dark': '#b9b5aa',
    glass: '#26343d',
    sign: '#e0a526',
    trim: '#3a3a3e',
    lamp: '#e8e2b0',
    'lamp-red': '#9a2a22',
    tire: '#232323',
    hub: '#8a8a8a',
    floor: '#4c5052',
    inside: '#b9b5aa',
    seat: '#4a6272',
    'seat-dark': '#3a4d5a',
    rail: '#c9a53a',
    ad: '#8c9488',
    strap: '#2e3236',
    farebox: '#55595e',
  },
  front: 0,
  nodes,
};

await writePrefabs([bus], {
  by: 'scripts/city-bus.mjs',
  replace: process.argv.includes('--replace'),
});
console.log(
  `city-bus-open: ${nodes.length} parts, ${nodes.filter((n) => n.type === 'glass').length} panes`,
);
