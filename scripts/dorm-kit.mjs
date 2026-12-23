// The Harbor Dorms' furniture kit (HB-2): beds, a wardrobe, bookcases, tables, chairs, a desk,
// a nightstand, counters and the front desk, new for the next port map. One worn finish for the
// whole kit (pale veneer and gray-green painted steel), so the rooms read as one tired dormitory;
// variety comes from form and wear, not color (docs/props.md → Style). Open shelving under the
// counters, no cupboard doors: a door-fronted box reads as something to search, so the only door
// fronts in the kit are the wardrobe's, and every wardrobe is a container.
//
//   node scripts/dorm-kit.mjs [--dry]
//
// Writes through mapkit/prefab-writer.mjs (it refuses ids this script doesn't own).
import { writePrefabs } from './mapkit/prefab-writer.mjs';

const r3 = (v) => Math.round(v * 1000) / 1000;
/** A box by the middle of its base. */
const box = (x, y, z, w, h, d, color, extra = {}) => ({ type: 'box', pos: [r3(x), r3(y), r3(z)], size: [r3(w), r3(h), r3(d)], color, ...extra });
const cyl = (x, y, z, radius, height, color, extra = {}) => ({ type: 'cylinder', pos: [r3(x), r3(y), r3(z)], radius, height, sides: 8, color, ...extra });
const drawn = { collide: false };

/** The kit's one finish; each prefab carries only the slots it uses. */
const PALETTE = {
  wood: '#9b8063', // worn pale veneer
  'wood-dark': '#80684f', // door and drawer faces, a shade under the carcass
  edge: '#5f4c3b', // edge banding, plinths, cornices
  top: '#b3aa96', // laminate worktops
  frame: '#5b6866', // painted steel, gray-green
  'frame-dark': '#434d4c',
  handle: '#8c877c',
  mattress: '#8e8b7d',
  blanket: '#5c6656', // army-gray wool
  pillow: '#bdb7a8',
  sheet: '#b4ae9f',
  inside: '#2e2924', // the dark inside of an opened wardrobe
  cloth: '#6d6a5e',
  book1: '#8a725b', // dusty, faded spines
  book2: '#6d7d81',
  book3: '#9c8c6a',
  paper: '#c9c1ad',
  steel: '#9aa0a0',
  dark: '#3a3a38',
};
const slots = (...names) => Object.fromEntries(names.map((n) => [n, PALETTE[n]]));
const prefab = (id, name, colors, nodes, extra = {}) => ({ formatVersion: 3, id, name, tags: ['home'], colors, front: 0, ...extra, nodes });

// ---- beds: head at -z, against the wall; origin on the floor under the middle. Never made:
// rumpled sheets and blankets are faceted hulls, drawn only; the mattress is what collides ----

/** A small fixed sequence of numbers in [0, 1) per seed: the same piece every run. */
function seq(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}
const hull = (points, color, extra = {}) => ({ type: 'hull', pos: [0, 0, 0], color, points: points.map((p) => p.map(r3)), ...extra });

/** A rumpled heap of cloth over [x0..x1] x [z0..z1], its base at y0 and its crown near y1. */
function heap(rnd, x0, x1, z0, z1, y0, y1, n = 7) {
  const [cx, cz, rx, rz] = [(x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2];
  const pts = [];
  for (let k = 0; k < n; k++) {
    const a = (k / n) * 2 * Math.PI + (rnd() - 0.5) * 0.6;
    const f = 0.85 + rnd() * 0.2;
    pts.push([cx + Math.cos(a) * rx * f, y0, cz + Math.sin(a) * rz * f]);
  }
  for (let k = 0; k < n; k++) {
    const a = (k / n) * 2 * Math.PI + 0.4 + (rnd() - 0.5) * 0.6;
    const f = 0.5 + rnd() * 0.4;
    pts.push([cx + Math.cos(a) * rx * f, y0 + (y1 - y0) * (0.4 + rnd() * 0.45), cz + Math.sin(a) * rz * f]);
  }
  for (let k = 0; k < 3; k++) pts.push([cx + (rnd() - 0.5) * rx * 0.7, y1 - rnd() * (y1 - y0) * 0.2, cz + (rnd() - 0.5) * rz * 0.7]);
  return pts;
}

/** The single bed's tube frame and bare mattress (top at 0.47 m). */
function singleFrame() {
  const n = [];
  for (const sx of [-1, 1]) {
    n.push(cyl(sx * 0.43, 0, -0.98, 0.022, 0.9, 'frame', drawn)); // head posts
    n.push(cyl(sx * 0.43, 0, 0.98, 0.022, 0.62, 'frame', drawn)); // foot posts
    n.push(box(sx * 0.43, 0.27, 0, 0.04, 0.06, 1.92, 'frame', drawn)); // side rails
  }
  n.push(box(0, 0.8, -0.98, 0.84, 0.04, 0.04, 'frame', drawn)); // head top rail
  n.push(box(0, 0.56, -0.98, 0.84, 0.03, 0.03, 'frame', drawn)); // head mid rail
  n.push(box(0, 0.54, 0.98, 0.84, 0.04, 0.04, 'frame', drawn)); // foot rail
  n.push(box(0, 0.3, 0, 0.82, 0.03, 1.9, 'frame-dark', drawn)); // the sprung base
  n.push(box(0, 0.33, -0.01, 0.82, 0.14, 1.88, 'mattress', { bulge: [0, 0, 0, 0.015, 0, 0] })); // mattress: collides
  return n;
}
const BED_SLOTS = ['frame', 'frame-dark', 'mattress', 'sheet', 'blanket', 'pillow'];

/** A single bed left unmade: the sheet dragged askew off one corner, the blanket kicked into a heap at the foot with a tail down the side, the pillow shoved over. */
function bedSingle() {
  const rnd = seq(41);
  const n = singleFrame();
  n.push(hull([[-0.4, 0.47, -0.9], [0.36, 0.47, -0.86], [-0.38, 0.47, 0.55], [0.3, 0.47, 0.62], [-0.2, 0.53, -0.3], [0.15, 0.51, 0.1], [-0.05, 0.54, 0.35], [0.25, 0.5, -0.5]], 'sheet')); // rucked sheet, the foot corner bare
  n.push(hull(heap(rnd, -0.4, 0.4, 0.35, 0.96, 0.48, 0.74), 'blanket')); // the blanket, kicked down
  n.push(hull([[0.3, 0.6, 0.45], [0.3, 0.6, 0.9], [0.42, 0.5, 0.4], [0.42, 0.5, 0.92], [0.5, 0.2, 0.42], [0.48, 0.18, 0.88], [0.56, 0.02, 0.5], [0.52, 0.02, 0.86]], 'blanket')); // its tail down the side
  n.push(box(-0.14, 0.5, -0.74, 0.56, 0.09, 0.34, 'pillow', { ...drawn, yaw: 17, bulge: [0.02, 0.02, 0, 0.035, 0.02, 0.02] })); // pillow, shoved over
  return prefab('dorm-bed-single', 'Dorm bed (single, unmade)', slots(...BED_SLOTS), n, { instanced: true });
}

/** A single bed slept in and left: the sheet balled up in the middle, the blanket dragged half onto the floor on the left. */
function bedSingle2() {
  const rnd = seq(57);
  const n = singleFrame();
  n.push(hull(heap(rnd, -0.36, 0.36, -0.55, 0.65, 0.465, 0.6), 'sheet')); // the sheet in a ball
  n.push(hull([[0.05, 0.58, -0.05], [0.05, 0.58, 0.62], [-0.42, 0.52, -0.15], [-0.42, 0.52, 0.72], [-0.5, 0.22, -0.18], [-0.5, 0.2, 0.75], [-0.66, 0.02, -0.25], [-0.66, 0.02, 0.8]], 'blanket')); // over the edge
  n.push(hull(heap(rnd, -1.2, -0.55, -0.35, 0.85, 0.0, 0.2), 'blanket')); // and in a heap on the floor
  n.push(box(0.1, 0.5, -0.72, 0.58, 0.1, 0.35, 'pillow', { ...drawn, yaw: -22, bulge: [0.02, 0.02, 0, 0.03, 0.02, 0.02] }));
  return prefab('dorm-bed-single-2', 'Dorm bed (single, blanket on the floor)', slots(...BED_SLOTS), n, { instanced: true });
}

/** The flats' wide bed: a veneer frame and headboard, the bedding thrown back in a heap toward the foot, the pillows knocked askew. */
function bedDouble() {
  const rnd = seq(73);
  const n = [
    box(0, 0, -0.985, 1.46, 0.95, 0.05, 'wood-dark'), // headboard
    box(0, 0.95, -0.985, 1.52, 0.04, 0.08, 'edge', drawn), // its cap
    box(0, 0, 0.985, 1.46, 0.5, 0.05, 'wood-dark'), // footboard
    box(0, 0.5, 0.985, 1.5, 0.03, 0.07, 'edge', drawn),
  ];
  for (const sx of [-1, 1]) n.push(box(sx * 0.71, 0.08, 0, 0.04, 0.26, 1.92, 'wood', drawn)); // side boards
  n.push(box(0, 0.12, 0, 1.38, 0.03, 1.92, 'edge', drawn)); // slats
  n.push(box(0, 0.15, 0, 1.36, 0.22, 1.9, 'mattress', { bulge: [0, 0, 0, 0.015, 0, 0] })); // collides; top at 0.37
  n.push(hull(heap(rnd, -0.62, 0.6, -0.6, 0.3, 0.365, 0.44, 8), 'sheet')); // rumpled sheet
  n.push(hull(heap(rnd, -0.66, 0.7, 0.15, 0.96, 0.37, 0.68, 8), 'blanket')); // bedding thrown back
  n.push(hull([[0.5, 0.5, 0.3], [0.5, 0.5, 0.85], [0.72, 0.42, 0.25], [0.72, 0.42, 0.9], [0.78, 0.15, 0.3], [0.8, 0.12, 0.8], [0.86, 0.02, 0.35], [0.84, 0.02, 0.78]], 'blanket')); // down the right side
  n.push(box(-0.33, 0.38, -0.74, 0.56, 0.11, 0.34, 'pillow', { ...drawn, yaw: 9, bulge: [0.02, 0.02, 0, 0.03, 0.02, 0.02] }));
  n.push(box(0.38, 0.38, -0.66, 0.56, 0.1, 0.34, 'pillow', { ...drawn, yaw: -28, bulge: [0.02, 0.02, 0, 0.03, 0.02, 0.02] }));
  return prefab('dorm-bed-double', 'Dorm bed (double, unmade)', slots('wood', 'wood-dark', 'edge', 'mattress', 'sheet', 'blanket', 'pillow'), n, { instanced: true });
}

// ---- the wardrobe: a container, with its open look ----

const WD = { W: 1.1, D: 0.58, H: 1.93 };
const WARDROBE_COLORS = { paint: '#a49d87', door: '#948d78', trim: '#5c5a52', leg: '#3e3f3b', mirror: '#b7c2c3', knob: '#8d8471', inside: '#2e2a25', steel: '#9aa0a0', cloth: '#6d6a5e', blanket: '#5c6656', pillow: '#bdb7a8' };

/** The wardrobe's two doors in its own frame: the left one carries a mirror, the right a raised panel. Each is [door, its face parts], centered at x = ±0.2725. */
function wardrobeDoor(sx) {
  const z = WD.D / 2 + 0.009;
  const face = sx < 0
    ? [[0, 0.68, 0.0115, 0.4, 1.04, 0.006, 'trim'], [0, 0.7, 0.0145, 0.36, 1.0, 0.004, 'mirror']] // mirror in a dark frame
    : [[0, 0.6, 0.012, 0.4, 1.16, 0.006, 'paint']]; // raised panel, a shade lighter than the door
  return { z, face };
}

/** A painted two-door wardrobe on short steel legs: a mirror on the left door, a raised panel on the right, a full-width drawer under them. Searchable. */
function wardrobe() {
  const { W, D } = WD;
  const z = D / 2;
  const parts = [
    box(0, 0.12, 0, W, 1.78, D, 'paint'), // carcass: collides
    box(0, 1.9, 0.005, W + 0.02, 0.03, D + 0.02, 'trim', drawn), // top cap
  ];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) parts.push(box(sx * 0.5, 0, sz * 0.23, 0.05, 0.12, 0.05, 'leg', drawn)); // legs
  parts.push(box(0, 0.16, z + 0.009, W - 0.04, 0.24, 0.018, 'door', drawn)); // drawer front
  for (const x of [-0.27, 0.27]) parts.push(cyl(x, 0.265, z + 0.03, 0.016, 0.03, 'knob', { ...drawn, pitch: 90 }));
  for (const sx of [-1, 1]) {
    const cx = sx * 0.2725;
    const { face } = wardrobeDoor(sx);
    parts.push(box(cx, 0.44, z + 0.009, 0.535, 1.42, 0.018, 'door', drawn)); // door
    for (const [dx, y, dz, w, h, d, c] of face) parts.push(box(cx + dx, y, z + 0.009 + dz, w, h, d, c, drawn));
    parts.push(cyl(sx * 0.05, 1.085, z + 0.03, 0.016, 0.03, 'knob', { ...drawn, pitch: 90 })); // knob by the meeting edge
  }
  return prefab('dorm-wardrobe', 'Dorm wardrobe', WARDROBE_COLORS, [
    { type: 'group', name: 'Wardrobe', pos: [0, 0, 0], loot: { container: 'cabinet', mix: { blend: 'home', empty: 0.3 }, searched: 'dorm-wardrobe-open' }, nodes: parts },
  ]);
}

/** The wardrobe searched: both doors left ajar (the mirror with them), the drawer pulled out, its dark inside, a rail with two coats, a shelf with a folded stack. */
function wardrobeOpen() {
  const { W, D } = WD;
  const z = D / 2;
  const n = [
    box(-(W / 2 - 0.01), 0.12, 0, 0.02, 1.78, D, 'paint', drawn), // sides
    box(W / 2 - 0.01, 0.12, 0, 0.02, 1.78, D, 'paint', drawn),
    box(0, 0.12, -(z - 0.01), W - 0.04, 1.78, 0.02, 'inside', drawn), // back
    box(0, 0.42, 0.01, W - 0.04, 0.02, D - 0.02, 'inside', drawn), // floor over the drawer
    box(0, 0.12, 0.01, W - 0.04, 0.02, D - 0.02, 'paint', drawn), // bottom
    box(0, 1.88, 0.01, W - 0.04, 0.02, D - 0.02, 'paint', drawn), // roof
    box(0, 1.62, 0.01, W - 0.04, 0.02, D - 0.06, 'paint', drawn), // hat shelf
    box(0, 1.9, 0.005, W + 0.02, 0.03, D + 0.02, 'trim', drawn),
    cyl(0, r3(1.5 - (W - 0.04) / 2), 0, 0.012, W - 0.04, 'steel', { ...drawn, roll: 90 }), // hanging rail, its middle at 1.5 m
    box(-0.2, 0.72, 0, 0.42, 0.78, 0.12, 'cloth', { ...drawn, bulge: [0.02, 0.02, 0, 0, 0.03, 0.03] }), // a coat on the rail
    box(0.19, 0.92, 0.02, 0.36, 0.58, 0.1, 'blanket', { ...drawn, bulge: [0.02, 0.02, 0, 0, 0.02, 0.02] }), // a jacket
    box(0.25, 1.64, 0.02, 0.34, 0.12, 0.3, 'blanket', drawn), // folded stack on the shelf
    box(0.25, 1.76, 0.02, 0.3, 0.06, 0.26, 'pillow', drawn),
    // the drawer, pulled out: its dark box and its front
    box(0, 0.16, z - 0.06, W - 0.1, 0.22, 0.4, 'inside', drawn),
    box(0, 0.16, z + 0.149, W - 0.04, 0.24, 0.018, 'door', drawn),
    cyl(-0.27, 0.265, z + 0.17, 0.016, 0.03, 'knob', { ...drawn, pitch: 90 }),
    cyl(0.27, 0.265, z + 0.17, 0.016, 0.03, 'knob', { ...drawn, pitch: 90 }),
  ];
  for (const sx of [-1, 1]) n.push(box(sx * 0.5, 0, 0.23, 0.05, 0.12, 0.05, 'leg', drawn));
  for (const sx of [-1, 1]) n.push(box(sx * 0.5, 0, -0.23, 0.05, 0.12, 0.05, 'leg', drawn));
  // the doors, swung about their hinges at the outer front edges, past square
  for (const sx of [-1, 1]) {
    const hx = sx * (W / 2), hz = z;
    const dx = sx * 0.906, dz = 0.423; // ajar, about 25° open: searched, not in the way of a look across the room
    const yaw = r3((Math.atan2(-dz, dx) * 180) / Math.PI); // the door's local x along the open direction
    const c = 0.2675 - 0.01; // its hinge edge a centimeter into the side
    const [cx, cz] = [hx + dx * c, hz + dz * c];
    const [nx, nz] = [Math.sin((yaw * Math.PI) / 180), Math.cos((yaw * Math.PI) / 180)]; // the door's front, turned
    n.push(box(cx, 0.44, cz, 0.535, 1.42, 0.018, 'door', { ...drawn, yaw }));
    for (const [, y, dz2, w, h, d, col] of wardrobeDoor(sx).face) n.push(box(cx + nx * dz2, y, cz + nz * dz2, w, h, d, col, { ...drawn, yaw }));
  }
  return prefab('dorm-wardrobe-open', 'Dorm wardrobe (searched)', WARDROBE_COLORS, n);
}

// ---- bookcases: open shelves, no doors ----

const BK = { W: 0.9, D: 0.32, H: 1.8 };
function bookcaseFrame() {
  const { W, D, H } = BK;
  const n = [
    box(-(W / 2 - 0.015), 0, 0, 0.03, H, D, 'wood'), // sides
    box(W / 2 - 0.015, 0, 0, 0.03, H, D, 'wood'),
    box(0, H - 0.03, 0, W - 0.06, 0.03, D, 'wood'), // top
    box(0, 0, 0.005, W - 0.06, 0.08, D - 0.01, 'edge', drawn), // plinth
    box(0, 0.08, -(D / 2 - 0.008), W - 0.06, H - 0.11, 0.016, 'wood-dark'), // back: collides, so it stops a shot
  ];
  const shelves = [];
  for (let k = 1; k <= 3; k++) {
    const y = 0.08 + (k * (H - 0.11 - 0.08)) / 4;
    shelves.push(r3(y));
    n.push(box(0, y, 0.004, W - 0.06, 0.02, D - 0.024, 'wood', drawn));
  }
  return { n, shelves: [0.08, ...shelves.map((y) => r3(y + 0.02))] };
}

/** A tall open bookcase with a few dusty books: a leaning row, one lying flat, two stacked. Nothing else on it: a box on a shelf reads as loot. */
function bookcaseDusty() {
  const { n, shelves } = bookcaseFrame();
  const books = [
    // [x, width, height, color]
    [-0.37, 0.035, 0.24, 'book1'], [-0.33, 0.045, 0.26, 'book2'], [-0.285, 0.03, 0.22, 'book3'],
  ];
  const y = shelves[2];
  for (const [x, w, h, c] of books) n.push(box(x, y, 0.03, w, h, 0.2, c, drawn));
  // one leaning against the row, its foot slid out
  n.push(box(-0.22, y - 0.001, 0.03, 0.035, 0.24, 0.2, 'book1', { ...drawn, roll: -18 }));
  // a book lying flat on the next shelf up
  n.push(box(0.18, shelves[3], 0.03, 0.2, 0.035, 0.26, 'book3', { ...drawn, yaw: 8 }));
  // a stack of two at the bottom
  n.push(box(0.22, shelves[0], 0.03, 0.24, 0.04, 0.18, 'book2', drawn));
  n.push(box(0.21, r3(shelves[0] + 0.04), 0.03, 0.22, 0.035, 0.17, 'book1', { ...drawn, yaw: -6 }));
  return prefab('dorm-bookcase', 'Dorm bookcase (a few books)', slots('wood', 'wood-dark', 'edge', 'book1', 'book2', 'book3'), n, { instanced: true });
}

/** The same bookcase emptied out, but for one book lying on its side. */
function bookcaseBare() {
  const { n, shelves } = bookcaseFrame();
  n.push(box(0.25, shelves[2], 0.03, 0.18, 0.03, 0.24, 'book2', { ...drawn, yaw: -12 }));
  return prefab('dorm-bookcase-bare', 'Dorm bookcase (bare)', slots('wood', 'wood-dark', 'edge', 'book2'), n, { instanced: true });
}

// ---- tables and chairs ----

/** A small veneer table on four square legs with an apron; top at 0.75 m. */
function table() {
  const W = 0.8, D = 0.6, T = 0.75;
  const n = [box(0, T - 0.03, 0, W, 0.03, D, 'wood')]; // top: collides
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) n.push(box(sx * (W / 2 - 0.05), 0, sz * (D / 2 - 0.05), 0.04, T - 0.03, 0.04, 'edge', drawn));
  n.push(box(0, T - 0.11, -(D / 2 - 0.05), W - 0.14, 0.08, 0.02, 'edge', drawn)); // aprons
  n.push(box(0, T - 0.11, D / 2 - 0.05, W - 0.14, 0.08, 0.02, 'edge', drawn));
  n.push(box(-(W / 2 - 0.05), T - 0.11, 0, 0.02, 0.08, D - 0.14, 'edge', drawn));
  n.push(box(W / 2 - 0.05, T - 0.11, 0, 0.02, 0.08, D - 0.14, 'edge', drawn));
  return prefab('dorm-table', 'Dorm table', slots('wood', 'edge'), n, { instanced: true });
}

/** A plain wooden chair: four legs, a seat at 0.47 m, two back rails between the back legs. Faces +z. */
function chair() {
  const S = 0.45;
  const n = [box(0, S, 0, 0.42, 0.025, 0.4, 'wood')]; // seat: collides
  for (const sx of [-1, 1]) {
    n.push(box(sx * 0.18, 0, 0.165, 0.032, S, 0.032, 'edge', drawn)); // front legs
    n.push(box(sx * 0.18, 0, -0.165, 0.032, 0.92, 0.032, 'edge', drawn)); // back legs, up into the back
  }
  n.push(box(0, 0.62, -0.165, 0.33, 0.05, 0.018, 'wood', drawn)); // lower back rail
  n.push(box(0, 0.8, -0.165, 0.39, 0.1, 0.022, 'wood')); // top back rail: collides
  n.push(box(0, 0.15, 0, 0.35, 0.02, 0.02, 'edge', drawn)); // stretcher between the side ones
  for (const sx of [-1, 1]) n.push(box(sx * 0.18, 0.15, 0, 0.02, 0.025, 0.3, 'edge', drawn));
  return prefab('dorm-chair', 'Dorm chair', slots('wood', 'edge'), n, { instanced: true });
}

/** A gray steel office desk: a pale laminate top with a black rubber edge, a closed end, a pedestal of three drawers with recessed pulls. Not searchable. */
function desk() {
  const W = 1.2, D = 0.6, T = 0.75;
  const n = [
    box(0, T - 0.03, 0, W, 0.03, D, 'top'), // laminate top: collides
    box(0, T - 0.035, D / 2 + 0.004, W, 0.035, 0.008, 'rubber', drawn), // its front edge
    box(-(W / 2 - 0.02), 0, 0, 0.04, T - 0.03, D - 0.02, 'steel'), // closed end
    box(0.39, 0, 0, 0.4, T - 0.03, D - 0.02, 'steel'), // pedestal
    box(-0.19, 0.22, -(D / 2 - 0.03), 0.76, 0.48, 0.015, 'steel-dark', drawn), // modesty panel
    box(0.39, 0, D / 2 - 0.004, 0.37, 0.08, 0.012, 'slot', drawn), // kick under the drawers
  ];
  for (const [y, h] of [[0.1, 0.2], [0.32, 0.18], [0.52, 0.18]]) {
    n.push(box(0.39, y, D / 2 - 0.004, 0.37, h, 0.012, 'steel-dark', drawn)); // drawer fronts
    n.push(box(0.39, r3(y + h - 0.05), D / 2 + 0.004, 0.22, 0.022, 0.006, 'slot', drawn)); // recessed pull
  }
  return prefab('dorm-desk', 'Dorm desk (steel)', { top: '#a8aba6', rubber: '#2e3130', steel: '#7b8483', 'steel-dark': '#5f6766', slot: '#2a2d2c' }, n, { instanced: true });
}

/** A bedside stand: an open cubby with a shelf, no door or drawer, and nothing on it (anything small on top reads as loot). */
function nightstand() {
  const n = [
    box(-0.21, 0, 0, 0.03, 0.52, 0.38, 'wood'),
    box(0.21, 0, 0, 0.03, 0.52, 0.38, 'wood'),
    box(0, 0.52, 0, 0.45, 0.03, 0.4, 'wood'),
    box(0, 0, 0.005, 0.39, 0.05, 0.36, 'edge', drawn), // kick
    box(0, 0.05, -0.18, 0.39, 0.47, 0.02, 'wood-dark', drawn), // back
    box(0, 0.26, 0.005, 0.39, 0.02, 0.35, 'wood', drawn), // shelf
  ];
  return prefab('dorm-nightstand', 'Dorm nightstand', slots('wood', 'wood-dark', 'edge'), n, { instanced: true });
}

// ---- counters: a laminate worktop on a steel frame, open below ----

/** The counter's frame: worktop 0.9 m high, a splashback, a low shelf, four legs. `L` long along x. */
function counterFrame(L) {
  const D = 0.6, T = 0.9;
  const n = [
    box(0, T - 0.04, 0, L, 0.04, D, 'top'), // worktop: collides
    box(0, T - 0.07, D / 2 - 0.006, L, 0.03, 0.012, 'edge', drawn), // its edge band
    box(0, T, -(D / 2 - 0.01), L, 0.1, 0.02, 'top', drawn), // splashback
    box(0, 0.14, 0, L - 0.04, 0.02, D - 0.04, 'frame', drawn), // low shelf
  ];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) n.push(box(sx * (L / 2 - 0.03), 0, sz * (D / 2 - 0.03), 0.04, T - 0.04, 0.04, 'frame', drawn));
  return n;
}

/** A plain 1.2 m counter: a faded curtain hung across half the open front, a pot and a bucket on the shelf. */
function counter() {
  const n = counterFrame(1.2);
  n.push(box(-0.29, 0.16, 0.276, 0.58, 0.64, 0.012, 'cloth', { ...drawn, bulge: [0, 0, 0, 0, 0, 0.015] })); // curtain
  n.push(box(-0.29, 0.8, 0.276, 0.6, 0.015, 0.015, 'steel', drawn)); // its wire
  n.push(cyl(0.3, 0.16, -0.02, 0.14, 0.16, 'steel', drawn)); // pot
  n.push(cyl(0.3, 0.32, -0.02, 0.145, 0.015, 'dark', drawn)); // its lid
  n.push(cyl(-0.3, 0.16, -0.05, 0.13, 0.26, 'frame-dark', drawn)); // bucket behind the curtain
  return prefab('dorm-counter', 'Dorm counter', slots('top', 'edge', 'frame', 'frame-dark', 'cloth', 'steel', 'dark'), n, { instanced: true });
}

/** The counter with a steel sink and a tap; a basin under it on the shelf. */
function counterSink() {
  const n = counterFrame(1.2);
  // the sink: a steel rim round a dark well, set on the worktop
  n.push(box(0, 0.9, 0.02, 0.5, 0.012, 0.06, 'steel', drawn));
  n.push(box(0, 0.9, 0.02 + 0.17, 0.5, 0.012, 0.06, 'steel', drawn));
  n.push(box(0, 0.9, 0.02 - 0.17, 0.5, 0.012, 0.06, 'steel', drawn));
  n.push(box(-0.22, 0.9, 0.02, 0.06, 0.012, 0.28, 'steel', drawn));
  n.push(box(0.22, 0.9, 0.02, 0.06, 0.012, 0.28, 'steel', drawn));
  n.push(box(0, 0.9, 0.02, 0.38, 0.004, 0.28, 'dark', drawn)); // the well
  n.push(cyl(0, 0.9, -0.22, 0.018, 0.24, 'steel', drawn)); // tap
  n.push(box(0, 1.12, -0.15, 0.03, 0.03, 0.16, 'steel', drawn)); // spout
  n.push(cyl(0.25, 0.16, 0.0, 0.18, 0.12, 'frame-dark', drawn)); // a basin on the shelf
  return prefab('dorm-counter-sink', 'Dorm counter (sink)', slots('top', 'edge', 'frame', 'frame-dark', 'steel', 'dark'), n, { instanced: true });
}

/**
 * The lobby's front desk, 2.2 m long, its visitor side on +z: a painted steel counter (a dark kick,
 * a brushed band, reeded upper panels) under a gray laminate ledge, open above (no screen). A
 * writing shelf behind for the warden. Nothing on it: small things on a surface read as loot.
 */
function frontDesk() {
  const L = 2.2, D = 0.6, H = 1.0;
  const n = [
    box(0, 0.12, D / 2 - 0.03, L, H - 0.12, 0.06, 'panel'), // front: collides
    box(0, 0, D / 2 - 0.03, L - 0.04, 0.12, 0.04, 'kick'), // dark kick, a little back
    box(-(L / 2 - 0.02), 0, 0, 0.04, H, D, 'panel'), // ends
    box(L / 2 - 0.02, 0, 0, 0.04, H, D, 'panel'),
    box(0, 0.5, D / 2 + 0.004, L, 0.05, 0.008, 'band', drawn), // brushed band across the front
    box(0, H, 0.17, L + 0.06, 0.04, 0.34, 'ledge'), // the ledge
    box(0, 0.72, -0.08, L - 0.08, 0.03, 0.44, 'ledge', drawn), // writing shelf behind
  ];
  for (const x of [-0.88, -0.66, -0.44, -0.22, 0, 0.22, 0.44, 0.66, 0.88]) n.push(box(x, 0.6, D / 2 + 0.002, 0.012, 0.34, 0.006, 'kick', drawn)); // reeding
  return prefab('dorm-front-desk', 'Dorm front desk', { panel: '#4c6663', kick: '#2f3433', band: '#a3a8a6', ledge: '#5d605d' }, n);
}

// ---- batch 2: the lounges, the mess hall and the kitchen. Each piece takes its own finish
// where the room calls for it (worn vinyl, steel, enamel), and nothing small rests on any surface ----

const FABRIC = { fabric: '#7b5a47', 'fabric-dark': '#5e4537', leg: '#2f302d' };

/**
 * An upholstered seat W wide, D deep, faces +z: a base, padded arms `armW` wide, an upright back
 * frame with a loose cushion leaning on it per seat, and `n` seat cushions (the second one sagging).
 */
function upholstered(W, D, n, armW) {
  const half = W / 2, inner = half - armW;
  // base: collides up to the seat, past a step up (0.45 m), so nobody walks up seat, arm and back like stairs
  const parts = [box(0, 0.1, 0, W - 0.02, 0.38, D - 0.02, 'fabric-dark')]; // a centimeter in from the arms' faces
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) parts.push(box(sx * (half - 0.08), 0, sz * (D / 2 - 0.06), 0.05, 0.1, 0.05, 'leg', drawn)); // legs
  for (const sx of [-1, 1]) parts.push(box(sx * (half - armW / 2), 0.38, 0, armW, 0.24, D, 'fabric', { bulge: [0, 0, 0, 0.03, 0, 0] })); // arms
  parts.push(box(0, 0.38, -(D / 2 - 0.09), 2 * inner, 0.52, 0.18, 'fabric-dark', { bulge: [0, 0, 0, 0.03, 0, 0] })); // back frame: collides
  const cw = (2 * inner - 0.01 * (n - 1)) / n;
  for (let k = 0; k < n; k++) {
    const x = -inner + cw / 2 + k * (cw + 0.01);
    const sag = k === 1;
    parts.push(box(x, 0.5, -(D / 2 - 0.25), cw, 0.4, 0.14, 'fabric', { ...drawn, pitch: -10, bulge: [0.01, 0.01, 0, 0.03, 0, 0.05] })); // back cushion, leaning on the frame
    parts.push(box(x, 0.38, 0.16, cw, sag ? 0.11 : 0.14, D - 0.32, 'fabric', { ...drawn, bulge: [0, 0, 0, sag ? 0.005 : 0.03, 0, 0.02] })); // seat cushion
  }
  return parts;
}
function couch() {
  return prefab('dorm-couch', 'Dorm couch', FABRIC, upholstered(2.0, 0.9, 2, 0.18), { instanced: true });
}
function armchair() {
  return prefab('dorm-armchair', 'Dorm armchair', FABRIC, upholstered(0.86, 0.86, 1, 0.13), { instanced: true });
}

/** A low smoked-laminate coffee table on chrome legs, with an empty shelf under it. */
function coffeeTable() {
  const n = [box(0, 0.39, 0, 1.0, 0.03, 0.6, 'top'), box(0, 0.1, 0, 0.92, 0.02, 0.52, 'top-dark', drawn)];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) n.push(box(sx * 0.46, 0, sz * 0.26, 0.03, 0.39, 0.03, 'leg', drawn));
  return prefab('dorm-coffee-table', 'Dorm coffee table', { top: '#4e4a44', 'top-dark': '#3d3a36', leg: '#7e8382' }, n, { instanced: true });
}

/** An old tube TV with rabbit ears on a steel cart on casters; its screen faces +z. */
function tv() {
  const n = [
    box(0, 0.57, 0, 0.8, 0.03, 0.45, 'cart'), // cart top: collides
    box(0, 0.12, 0, 0.76, 0.02, 0.41, 'cart', drawn), // lower shelf
    box(0, 0.6, -0.02, 0.62, 0.5, 0.46, 'tv', { bulge: [0, 0, 0, 0, 0.12, 0] }), // the set: collides, its back humped
    box(-0.06, 0.66, 0.212, 0.44, 0.36, 0.006, 'screen', drawn),
    box(0.24, 0.66, 0.212, 0.08, 0.36, 0.006, 'tv-dark', drawn), // control strip
    cyl(0, 1.1, -0.05, 0.04, 0.03, 'tv-dark', drawn), // antenna base
  ];
  for (const [x, z] of [[-0.38, -0.2], [0.38, -0.2], [-0.38, 0.2], [0.38, 0.2]]) {
    n.push(box(x, 0.03, z, 0.03, 0.54, 0.03, 'cart', drawn)); // posts
    n.push(cyl(x, 0, z, 0.03, 0.03, 'tv-dark', drawn)); // casters
  }
  for (const y of [0.74, 0.82]) n.push(cyl(0.24, y - 0.01, 0.215, 0.015, 0.02, 'knob', { ...drawn, pitch: 90 }));
  for (const sx of [-1, 1]) n.push(box(sx * 0.074, 1.11, -0.05, 0.008, 0.35, 0.008, 'knob', { ...drawn, roll: -sx * 25 })); // rabbit ears
  return prefab('dorm-tv', 'Dorm TV on a cart', { cart: '#5c6362', tv: '#4a4541', 'tv-dark': '#2b2a28', screen: '#262c2e', knob: '#9aa0a0' }, n, { instanced: true });
}

/** A straight steel member from (y0, z0) to (y1, z1) at x, `w` wide and `t` thick: a tilted box. */
function strut(x, y0, z0, y1, z1, w, t, color, extra = {}) {
  const [dy, dz] = [y1 - y0, z1 - z0];
  const L = Math.hypot(dy, dz);
  const pitch = r3((Math.atan2(dz, dy) * 180) / Math.PI);
  return box(x, r3((y0 + y1) / 2 - L / 2), r3((z0 + z1) / 2), w, r3(L), t, color, { ...extra, pitch });
}

/**
 * A mess-hall table and its two benches on one welded frame, 2.6 m long along x: a pale laminate
 * top with aluminum edging, A-frame legs of painted tube at each end, crossbars carrying both
 * benches on their own posts, stretchers between the ends. The seats are a darker laminate.
 */
function messTable() {
  const L = 2.6, X = 1.05;
  const n = [
    box(0, 0.71, 0, L, 0.04, 0.8, 'top'), // top: collides
    box(0, 0.705, 0.405, L, 0.05, 0.01, 'edge', drawn), // aluminum edging
    box(0, 0.705, -0.405, L, 0.05, 0.01, 'edge', drawn),
    box(L / 2 + 0.005, 0.705, 0, 0.01, 0.05, 0.82, 'edge', drawn),
    box(-(L / 2 + 0.005), 0.705, 0, 0.01, 0.05, 0.82, 'edge', drawn),
    box(0, 0.66, 0.3, 2.3, 0.05, 0.04, 'frame', drawn), // rails under the top
    box(0, 0.66, -0.3, 2.3, 0.05, 0.04, 'frame', drawn),
  ];
  for (const x of [-X, X]) {
    n.push(box(x, 0.36, 0, 0.05, 0.05, 1.6, 'frame', drawn)); // crossbar under both benches
    for (const s of [-1, 1]) {
      n.push(strut(x, 0.0, s * 0.42, 0.68, s * 0.12, 0.05, 0.05, 'frame', drawn)); // A-frame leg up to the top
      n.push(box(x, 0, s * 0.45, 0.08, 0.015, 0.08, 'foot', drawn)); // its foot
      n.push(box(x, 0, s * 0.72, 0.05, 0.36, 0.05, 'frame', drawn)); // bench post
      n.push(box(x, 0, s * 0.72, 0.08, 0.015, 0.08, 'foot', drawn));
    }
  }
  for (const s of [-1, 1]) {
    n.push(box(0, 0.18, s * 0.335, 2.05, 0.04, 0.04, 'frame', drawn)); // stretchers between the A-frames
    n.push(box(0, 0.41, s * 0.62, L, 0.04, 0.32, 'seat')); // bench seat: collides
    n.push(box(0, 0.405, s * 0.785, L, 0.05, 0.01, 'edge', drawn)); // its edging
    n.push(box(0, 0.405, s * 0.455, L, 0.05, 0.01, 'edge', drawn));
  }
  return prefab('dorm-mess-table', 'Dorm mess table and benches', { top: '#c2bba8', edge: '#a4a9a8', frame: '#3f5f6b', foot: '#2b2d2d', seat: '#4f6d6a' }, n, { instanced: true });
}

/** The mess hall's serving counter, 2 m long: steel panels, a tray slide along the diners' side (+z). */
function servingCounter() {
  const n = [
    box(0, 0.1, 0, 2.0, 0.82, 0.6, 'steel'), // body: collides
    box(0, 0, 0, 1.96, 0.1, 0.56, 'dark', drawn), // kick
    box(0, 0.92, 0, 2.04, 0.03, 0.64, 'steel-light'), // top
    box(0, 0.82, 0.4, 2.0, 0.02, 0.2, 'steel-light', drawn), // tray slide
  ];
  for (const x of [-0.9, 0.9]) n.push(box(x, 0.74, 0.36, 0.03, 0.08, 0.16, 'steel', drawn)); // its brackets
  for (const x of [-0.5, 0, 0.5]) n.push(box(x, 0.12, 0.302, 0.008, 0.68, 0.006, 'dark', drawn)); // panel seams
  return prefab('dorm-serving-counter', 'Dorm serving counter', { steel: '#8f9595', 'steel-light': '#aeb3b2', dark: '#3a3d3d' }, n, { instanced: true });
}

/** A steel stool with a black vinyl seat, its legs splayed. */
function stool() {
  const n = [cyl(0, 0.62, 0, 0.18, 0.04, 'seat')];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) n.push(box(sx * 0.14, 0, sz * 0.14, 0.025, 0.62, 0.025, 'steel', { ...drawn, lean: [-sx * 0.04, -sz * 0.04] }));
  for (const sz of [-1, 1]) n.push(box(0, 0.25, sz * 0.125, 0.26, 0.02, 0.02, 'steel', drawn));
  for (const sx of [-1, 1]) n.push(box(sx * 0.125, 0.27, 0, 0.02, 0.02, 0.26, 'steel', drawn));
  return prefab('dorm-stool', 'Dorm stool', { seat: '#3f3d39', steel: '#8b908f' }, n, { instanced: true });
}

/** A slatted wooden bench on steel frames, 1.4 m long. */
function bench() {
  const n = [];
  for (const z of [-0.13, 0, 0.13]) n.push(box(0, 0.42, z, 1.4, 0.03, 0.11, 'wood')); // slats: collide
  for (const x of [-0.6, 0.6]) {
    for (const z of [-0.15, 0.15]) n.push(box(x, 0, z, 0.04, 0.42, 0.04, 'steel', drawn));
    n.push(box(x, 0.38, 0, 0.04, 0.04, 0.34, 'steel', drawn));
    n.push(box(x, 0.08, 0, 0.04, 0.03, 0.34, 'steel', drawn));
  }
  n.push(box(0, 0.085, 0, 1.2, 0.02, 0.03, 'steel', drawn)); // stretcher
  return prefab('dorm-bench', 'Dorm bench', { wood: '#8a6e52', steel: '#4a5251' }, n, { instanced: true });
}

/** A pool table, 1.4 x 2.5 m long along z: a worn green bed, wooden cushion rails, six pockets, heavy legs. No balls or cues: they'd read as loot. */
function poolTable() {
  const n = [box(0, 0.25, 0, 1.3, 0.5, 2.4, 'wood-dark')]; // body: collides
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) n.push(box(sx * 0.55, 0, sz * 1.05, 0.14, 0.25, 0.14, 'wood-dark', drawn));
  n.push(box(0, 0.75, 0, 1.14, 0.03, 2.24, 'felt', drawn));
  for (const sx of [-1, 1]) n.push(box(sx * 0.62, 0.75, 0, 0.16, 0.07, 2.4, 'wood', drawn));
  for (const sz of [-1, 1]) n.push(box(0, 0.75, sz * 1.12, 1.08, 0.07, 0.16, 'wood', drawn));
  for (const [x, z] of [[-0.6, -1.12], [0.6, -1.12], [-0.6, 1.12], [0.6, 1.12], [-0.62, 0], [0.62, 0]]) n.push(cyl(x, 0.82, z, 0.06, 0.005, 'pocket', drawn));
  return prefab('dorm-pool-table', 'Dorm pool table', { 'wood-dark': '#4e3a2c', wood: '#6e523d', felt: '#3f5a44', pocket: '#1e1d1b' }, n, { instanced: true });
}

/** An old enamel cooker: four burner grates, a backguard with knobs, an oven door with a dark window, a drawer under it. Front +z. */
function range() {
  const n = [
    box(0, 0.08, 0, 0.76, 0.82, 0.64, 'enamel'), // body: collides
    box(0, 0, -0.02, 0.72, 0.08, 0.58, 'dark', drawn), // kick
    box(0, 0.9, 0, 0.76, 0.02, 0.64, 'enamel-dark', drawn), // hob
    box(0, 0.92, -0.3, 0.76, 0.18, 0.04, 'enamel', drawn), // backguard
    box(0, 0.2, 0.329, 0.68, 0.5, 0.018, 'enamel-dark', drawn), // oven door
    box(0, 0.34, 0.34, 0.4, 0.2, 0.004, 'dark', drawn), // its window
    box(0, 0.64, 0.36, 0.5, 0.025, 0.025, 'steel', drawn), // handle
    box(0, 0.1, 0.329, 0.68, 0.08, 0.018, 'enamel-dark', drawn), // drawer
  ];
  for (const x of [-0.22, 0.22]) n.push(box(x, 0.64, 0.345, 0.02, 0.025, 0.03, 'steel', drawn)); // handle standoffs
  for (const x of [-0.18, 0.18]) for (const z of [-0.15, 0.13]) n.push(box(x, 0.92, z, 0.26, 0.02, 0.24, 'iron', drawn)); // grates
  for (const x of [-0.27, -0.09, 0.09, 0.27]) n.push(cyl(x, 0.99, -0.27, 0.018, 0.02, 'iron', { ...drawn, pitch: 90 })); // knobs
  return prefab('dorm-range', 'Dorm cooker', { enamel: '#c4c0b2', 'enamel-dark': '#a9a596', iron: '#2c2c2a', dark: '#1f2122', steel: '#9aa0a0' }, n, { instanced: true });
}

/** A stainless prep table, 1.8 m long, with a backsplash and an empty undershelf. */
function prepTable() {
  const n = [
    box(0, 0.86, 0, 1.8, 0.04, 0.65, 'steel'), // top: collides
    box(0, 0.9, -0.315, 1.8, 0.12, 0.02, 'steel', drawn), // backsplash
    box(0, 0.18, 0, 1.74, 0.02, 0.6, 'steel-dark', drawn), // undershelf
  ];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) n.push(cyl(sx * 0.87, 0, sz * 0.29, 0.02, 0.86, 'steel', drawn));
  return prefab('dorm-prep-table', 'Dorm prep table', { steel: '#a6abab', 'steel-dark': '#868b8b' }, n, { instanced: true });
}

/** Open steel shelving, 1.2 m long, five shelves, a lip on each, empty (pantry and linen room). */
function shelving() {
  const n = [];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) n.push(box(sx * 0.58, 0, sz * 0.23, 0.035, 1.8, 0.035, 'shelf', drawn)); // posts
  for (const y of [0.15, 0.55, 0.95, 1.35, 1.75]) {
    n.push(box(0, y, 0, 1.2, 0.02, 0.48, 'shelf')); // shelf: collides
    n.push(box(0, y - 0.03, 0.245, 1.2, 0.03, 0.01, 'shelf-dark', drawn)); // its lip
  }
  return prefab('dorm-shelving', 'Dorm steel shelving', { shelf: '#6d7679', 'shelf-dark': '#535b5d' }, n, { instanced: true });
}

/** A bare mattress on the floor, slept on: a balled sheet, a blanket half off, a flattened pillow. */
function floorMattress() {
  const rnd = seq(91);
  const n = [
    box(0, 0, 0, 0.9, 0.18, 2.0, 'mattress', { bulge: [0, 0, 0, 0.015, 0, 0] }), // collides
    hull(heap(rnd, -0.36, 0.3, -0.5, 0.55, 0.175, 0.3), 'sheet'),
    hull([[0.0, 0.3, 0.2], [0.0, 0.3, 0.9], [0.44, 0.22, 0.15], [0.44, 0.22, 0.95], [0.6, 0.02, 0.1], [0.62, 0.02, 1.0], [0.3, 0.26, 0.55]], 'blanket'),
    box(-0.05, 0.18, -0.76, 0.56, 0.07, 0.34, 'pillow', { ...drawn, yaw: 12, bulge: [0.02, 0.02, 0, 0.02, 0.02, 0.02] }),
  ];
  return prefab('dorm-mattress-floor', 'Dorm mattress on the floor', slots('mattress', 'sheet', 'blanket', 'pillow'), n, { instanced: true });
}

// ---- batch 3: the washrooms, the laundry, the boiler room, the lobby's walls and the lockers ----

const PORCELAIN = { porcelain: '#d6d3ca', 'porcelain-dark': '#b9b6ad', chrome: '#9aa0a0', dark: '#2b2d2d' };

/** A close-coupled toilet, its tank against the wall (-z), the seat lid up. */
function toilet() {
  const n = [
    box(0, 0, 0.02, 0.22, 0.36, 0.36, 'porcelain', { top: [0.3, 0.44] }), // pedestal: collides
    box(0, 0.3, 0.08, 0.38, 0.1, 0.5, 'porcelain', { ...drawn, bulge: [0.02, 0.02, 0, 0, 0.02, 0.06] }), // bowl
    box(0, 0.4, 0.08, 0.38, 0.03, 0.48, 'porcelain-dark', drawn), // seat
    box(0, 0.43, -0.155, 0.36, 0.44, 0.025, 'porcelain-dark', drawn), // lid, up
    box(0, 0.4, -0.26, 0.42, 0.38, 0.18, 'porcelain'), // tank: collides
    box(0, 0.78, -0.26, 0.44, 0.03, 0.2, 'porcelain-dark', drawn), // tank lid
    box(-0.15, 0.7, -0.168, 0.06, 0.015, 0.02, 'chrome', drawn), // flush lever
  ];
  return prefab('dorm-toilet', 'Dorm toilet', PORCELAIN, n, { instanced: true });
}

/** A pedestal basin, its back to the wall (-z), one mixer tap. */
function sink() {
  const n = [
    box(0, 0, -0.05, 0.18, 0.72, 0.16, 'porcelain', { top: [0.22, 0.2] }), // pedestal: collides
    box(0, 0.72, 0, 0.52, 0.14, 0.42, 'porcelain', { bulge: [0.02, 0.02, 0.04, 0, 0.0, 0.03] }), // basin
    box(0, 0.86, 0.02, 0.4, 0.004, 0.3, 'porcelain-dark', drawn), // its bowl
    cyl(0, 0.86, -0.17, 0.018, 0.07, 'chrome', drawn), // tap
    box(0, 0.9, -0.12, 0.03, 0.03, 0.1, 'chrome', drawn), // spout
  ];
  return prefab('dorm-sink', 'Dorm basin', PORCELAIN, n, { instanced: true });
}

/** A tiled shower stall 0.95 m square, open at +z: a tray, three tiled walls, a curtain half drawn, a head on a riser. */
function shower() {
  const n = [
    box(0, 0, 0, 0.95, 0.06, 0.95, 'porcelain'), // tray
    box(0, 0.06, -0.465, 0.91, 2.0, 0.02, 'tile'), // back
    box(-0.465, 0.06, 0, 0.02, 2.0, 0.95, 'tile'), // sides
    box(0.465, 0.06, 0, 0.02, 2.0, 0.95, 'tile'),
    cyl(0, 0.06, 0, 0.04, 0.003, 'dark', drawn), // drain
    cyl(0, r3(1.95 - 0.455), 0.44, 0.012, 0.91, 'chrome', { ...drawn, roll: 90 }), // curtain rail
    box(-0.24, 0.3, 0.44, 0.44, 1.64, 0.04, 'curtain', { ...drawn, bulge: [0, 0, 0, 0, 0.03, 0.03] }), // curtain, pushed aside
    cyl(0.2, 1.2, -0.443, 0.012, 0.8, 'chrome', drawn), // riser
    box(0.2, 1.98, -0.415, 0.025, 0.025, 0.06, 'chrome', drawn), // arm
    box(0.2, 1.95, -0.37, 0.1, 0.03, 0.08, 'chrome', drawn), // head
    cyl(0.2, 1.19, -0.445, 0.04, 0.02, 'chrome', { ...drawn, pitch: 90 }), // valve
  ];
  for (const y of [0.56, 1.06, 1.56]) n.push(box(0, y, -0.455, 0.91, 0.006, 0.004, 'grout', drawn)); // tile courses
  return prefab('dorm-shower', 'Dorm shower stall', { ...PORCELAIN, tile: '#a3b3ae', grout: '#7d8b87', curtain: '#8d9a8f' }, n, { instanced: true });
}

/** A walled toilet stall 0.95 x 1.5 m: partitions on chrome feet, a door with a vacancy lock at +z, a toilet against the back wall. */
function toiletStall() {
  const n = [];
  for (const sx of [-1, 1]) {
    n.push(box(sx * 0.465, 0.15, -0.015, 0.03, 1.75, 1.47, 'partition')); // side partitions
    for (const z of [-0.6, 0.55]) n.push(box(sx * 0.465, 0, z, 0.04, 0.15, 0.04, 'chrome', drawn)); // feet
    n.push(box(sx * 0.395, 0.15, 0.735, 0.17, 1.75, 0.03, 'partition')); // front panels beside the door
    n.push(box(sx * 0.395, 0, 0.735, 0.04, 0.15, 0.04, 'chrome', drawn));
  }
  n.push(box(0, 1.9, 0.735, 0.96, 0.04, 0.04, 'chrome', drawn)); // head rail
  n.push({ type: 'door', pos: [0, 0.15, 0.735], size: [0.6, 1.73], thickness: 0.03, color: 'partition', hinge: 'left', vacancy: true });
  n.push({ type: 'prefab', prefab: 'dorm-toilet', pos: [0, 0, -0.4], yaw: 0 });
  return prefab('dorm-toilet-stall', 'Dorm toilet stall', { partition: '#6f8582', chrome: '#9aa0a0' }, n);
}

/** A run of three basins in a stone counter, 1.6 m along x, its back to the wall: a skirt, a splashback, a mirror over it. */
function sinkRun() {
  const n = [
    box(0, 0.78, 0, 1.6, 0.06, 0.5, 'counter'), // collides
    box(0, 0.62, 0.235, 1.6, 0.16, 0.03, 'counter', drawn), // skirt
    box(0, 0.84, -0.24, 1.6, 0.2, 0.02, 'tile', drawn), // splashback
    box(0, 1.04, -0.24, 1.5, 0.66, 0.012, 'mirror', drawn), // mirror
    box(-0.78, 0, 0.0, 0.04, 0.78, 0.46, 'chrome', drawn), // end brackets
    box(0.78, 0, 0.0, 0.04, 0.78, 0.46, 'chrome', drawn),
  ];
  for (const x of [-0.52, 0, 0.52]) {
    n.push(box(x, 0.84, 0.03, 0.38, 0.004, 0.3, 'porcelain-dark', drawn)); // bowl
    n.push(cyl(x, 0.84, -0.19, 0.016, 0.1, 'chrome', drawn)); // tap
    n.push(box(x, 0.91, -0.14, 0.025, 0.025, 0.1, 'chrome', drawn)); // spout
  }
  return prefab('dorm-sinks', 'Dorm basin run', { counter: '#9a9a92', tile: '#a3b3ae', mirror: '#b7c2c3', 'porcelain-dark': '#b9b6ad', chrome: '#9aa0a0' }, n, { instanced: true });
}

const LAUNDRY = { enamel: '#cfccc2', 'enamel-dark': '#aeaba1', panel: '#7d8382', dark: '#262829' };

/** A top-loading washer with its lid propped open on an empty drum; controls on a backsplash (-z). */
function washer() {
  const n = [
    box(0, 0.02, 0, 0.64, 0.86, 0.64, 'enamel'), // collides
    box(0, 0.88, 0.04, 0.64, 0.02, 0.56, 'enamel-dark', drawn), // top
    cyl(0, 0.9, 0.06, 0.2, 0.004, 'dark', { ...drawn, sides: 12 }), // the empty drum
    box(0, 0.88, -0.29, 0.64, 0.18, 0.06, 'enamel', drawn), // backsplash
    box(0, 0.9, -0.22, 0.5, 0.46, 0.02, 'enamel', { ...drawn, pitch: -12 }), // lid, open
  ];
  for (const x of [-0.2, 0.15]) n.push(cyl(x, 0.97, -0.25, 0.035, 0.02, 'panel', { ...drawn, pitch: 90 })); // dials
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) n.push(box(sx * 0.27, 0, sz * 0.27, 0.05, 0.02, 0.05, 'dark', drawn)); // feet
  return prefab('dorm-washer', 'Dorm washer', LAUNDRY, n, { instanced: true });
}

/** A front-loading dryer, its round door hanging open on an empty drum. */
function dryer() {
  const n = [
    box(0, 0.02, 0, 0.64, 0.86, 0.64, 'enamel'), // collides
    box(0, 0.88, 0, 0.66, 0.02, 0.66, 'enamel-dark', drawn), // top
    box(0, 0.72, 0.322, 0.6, 0.12, 0.006, 'panel', drawn), // control strip
    cyl(0, 0.41, 0.32, 0.22, 0.01, 'dark', { ...drawn, sides: 12, pitch: 90 }), // the empty drum
  ];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) n.push(box(sx * 0.27, 0, sz * 0.27, 0.05, 0.02, 0.05, 'dark', drawn));
  // the door, hinged at the drum's left edge, swung a little past square
  const [hx, hz] = [-0.22, 0.32];
  const [dx, dz] = [-0.17, 0.985];
  const yaw = r3((Math.atan2(-dz, dx) * 180) / Math.PI);
  const c = 0.21;
  const [cx, cz] = [hx + dx * c, hz + dz * c];
  const [nx, nz] = [Math.sin((yaw * Math.PI) / 180), Math.cos((yaw * Math.PI) / 180)];
  n.push(box(cx, 0.195, cz, 0.44, 0.44, 0.06, 'enamel-dark', { ...drawn, yaw }));
  n.push(box(cx + nx * 0.031, 0.265, cz + nz * 0.031, 0.3, 0.3, 0.004, 'dark', { ...drawn, yaw })); // its glass
  return prefab('dorm-dryer', 'Dorm dryer', LAUNDRY, n, { instanced: true });
}

/** A cast-iron boiler painted green: a burner hatch, a pressure gauge, a flue and two pipes up to the ceiling. */
function boiler() {
  const n = [
    box(0, 0, 0, 1.14, 0.1, 0.94, 'dark', drawn), // plinth
    box(0, 0.1, 0, 1.1, 1.3, 0.9, 'green'), // body: collides
    box(0, 1.4, 0, 1.14, 0.05, 0.94, 'green-dark', drawn), // cap
    box(0, 0.35, 0.455, 0.4, 0.3, 0.02, 'green-dark', drawn), // burner hatch
    box(0.15, 0.48, 0.47, 0.06, 0.02, 0.03, 'steel', drawn), // its handle
    cyl(0.3, 1.14, 0.46, 0.06, 0.02, 'steel', { ...drawn, pitch: 90 }), // gauge
    cyl(0.3, 1.147, 0.473, 0.05, 0.006, 'gauge', { ...drawn, pitch: 90 }),
    cyl(0, 1.45, -0.2, 0.12, 1.0, 'flue', drawn), // flue
  ];
  for (const x of [-0.3, 0.3]) n.push(box(x, 0.12, 0.452, 0.01, 1.26, 0.006, 'green-dark', drawn)); // section seams
  for (const x of [-0.35, 0.35]) n.push(cyl(x, 1.45, -0.3, 0.04, 0.9, 'pipe', drawn)); // flow and return
  return prefab('dorm-boiler', 'Dorm boiler', { green: '#5d6e5a', 'green-dark': '#465444', dark: '#2b2d2d', steel: '#9aa0a0', gauge: '#d8d2c0', flue: '#5a5d5c', pipe: '#7a6a58' }, n, { instanced: true });
}

/** A tall hot-water cylinder on a base ring, two pipes up from its cap and a relief valve. */
function waterHeater() {
  const n = [
    cyl(0, 0, 0, 0.32, 0.05, 'dark', { ...drawn, sides: 12 }),
    cyl(0, 0.05, 0, 0.3, 1.45, 'tank', { sides: 12 }), // collides
    cyl(0, 1.5, 0, 0.26, 0.05, 'tank-dark', { ...drawn, sides: 12 }),
    box(0.3, 1.2, 0, 0.06, 0.04, 0.04, 'steel', drawn), // relief valve
  ];
  for (const x of [-0.1, 0.1]) n.push(cyl(x, 1.55, 0, 0.025, 0.6, 'pipe', drawn));
  return prefab('dorm-water-heater', 'Dorm water heater', { tank: '#c9c6bc', 'tank-dark': '#a9a69c', dark: '#2b2d2d', steel: '#9aa0a0', pipe: '#7a6a58' }, n, { instanced: true });
}

/** Pipework up a wall: two risers from the floor, two runs along x, a valve wheel on each riser. Its back is to the wall (-z). */
function pipesWall() {
  const n = [
    cyl(-0.8, 0, 0, 0.04, 2.6, 'pipe'),
    cyl(-0.65, 0, 0, 0.04, 2.3, 'pipe'),
    cyl(0.05, r3(2.2 - 0.9), 0, 0.04, 1.8, 'pipe', { roll: 90 }), // top run, its middle at 2.2 m
    cyl(0.125, r3(0.4 - 0.775), 0, 0.04, 1.55, 'pipe', { roll: 90 }), // low run, its middle at 0.4 m
  ];
  for (const x of [-0.8, -0.65]) n.push(cyl(x, 1.19, 0.045, 0.08, 0.02, 'valve', { ...drawn, pitch: 90 }));
  return prefab('dorm-pipes-wall', 'Dorm wall pipework', { pipe: '#7a6a58', valve: '#7d3a32' }, n, { instanced: true });
}

/** The lobby's key board, hung on the wall behind the front desk: an open frame of brass hooks, numbered, every hook empty. Hangs 1.2 to 1.9 m up. */
function keyBoard() {
  const n = [
    box(0, 1.2, 0, 0.6, 0.7, 0.02, 'board'),
    box(-0.29, 1.2, 0.03, 0.02, 0.7, 0.04, 'frame'),
    box(0.29, 1.2, 0.03, 0.02, 0.7, 0.04, 'frame'),
    box(0, 1.2, 0.03, 0.56, 0.02, 0.04, 'frame'),
    box(0, 1.88, 0.03, 0.56, 0.02, 0.04, 'frame'),
  ];
  for (const y of [1.34, 1.5, 1.66, 1.82]) for (const x of [-0.2, -0.1, 0, 0.1, 0.2]) {
    n.push(box(x, y, 0.03, 0.008, 0.008, 0.04, 'brass', drawn)); // hook
    n.push(box(x, y - 0.045, 0.0105, 0.05, 0.025, 0.002, 'label', drawn)); // its number tag
  }
  return prefab('dorm-key-board', 'Dorm key board (wall)', { board: '#6e5a46', frame: '#4f4033', brass: '#8d8471', label: '#d8d2c2' }, n, { instanced: true });
}

/** A wall of open pigeonholes for the residents' mail, 1.2 m wide, every cubby empty. */
function pigeonholes() {
  const n = [
    box(-0.585, 0, 0, 0.03, 1.6, 0.32, 'wood'),
    box(0.585, 0, 0, 0.03, 1.6, 0.32, 'wood'),
    box(0, 1.57, 0, 1.14, 0.03, 0.32, 'wood'),
    box(0, 0, 0, 1.14, 0.1, 0.32, 'wood-dark'),
    box(0, 0.1, -0.152, 1.14, 1.47, 0.016, 'wood-dark'), // back
  ];
  for (const x of [-0.285, 0, 0.285]) n.push(box(x, 0.1, 0.005, 0.012, 1.47, 0.3, 'wood', drawn));
  for (const y of [0.39, 0.68, 0.97, 1.26]) n.push(box(0, y, 0.0075, 1.14, 0.012, 0.305, 'wood', drawn));
  return prefab('dorm-pigeonholes', 'Dorm pigeonholes', { wood: '#9b8063', 'wood-dark': '#80684f' }, n, { instanced: true });
}

/** A cork notice board in a wooden frame, hung 1.0 to 1.9 m up, with a few faded notices pinned crooked. */
function noticeBoard() {
  const n = [
    box(0, 1.0, 0, 1.2, 0.9, 0.02, 'cork'),
    box(-0.61, 0.99, 0.005, 0.03, 0.92, 0.035, 'frame'),
    box(0.61, 0.99, 0.005, 0.03, 0.92, 0.035, 'frame'),
    box(0, 0.98, 0.005, 1.25, 0.03, 0.035, 'frame'),
    box(0, 1.9, 0.005, 1.25, 0.03, 0.035, 'frame'),
  ];
  for (const [x, y, roll, c] of [[-0.35, 1.35, 4, 'paper'], [-0.05, 1.5, -3, 'paper-2'], [0.3, 1.25, 6, 'paper'], [0.05, 1.1, -2, 'paper-2']]) n.push(box(x, y, 0.0105, 0.21, 0.3, 0.002, c, { ...drawn, roll }));
  return prefab('dorm-notice-board', 'Dorm notice board (wall)', { cork: '#a8875f', frame: '#5f4c3b', paper: '#d8d2c2', 'paper-2': '#c9cfc9' }, n, { instanced: true });
}

// ---- the double room's locker: a container, with its open look ----
const LK = { W: 0.5, D: 0.5, H: 1.8 };
const LOCKER_COLORS = { steel: '#6b7a7c', door: '#768587', dark: '#2a2d2e', chrome: '#9aa0a0', inside: '#2e2f2d', cloth: '#6d6a5e' };
/** A tall steel locker, two narrow doors with vents and a pull; it stands on a dark plinth. Searchable. */
function locker() {
  const { W, D } = LK;
  const z = D / 2;
  const parts = [box(0, 0.1, 0, W, 1.7, D, 'steel'), box(0, 0, 0, W - 0.04, 0.1, D - 0.04, 'dark', drawn)];
  for (const sx of [-1, 1]) {
    const cx = sx * 0.1225;
    parts.push(box(cx, 0.12, z + 0.006, 0.235, 1.66, 0.012, 'door', drawn));
    for (const y of [1.55, 1.6, 1.65, 0.25, 0.3]) parts.push(box(cx, y, z + 0.0125, 0.14, 0.012, 0.004, 'dark', drawn)); // vents
    parts.push(box(sx * 0.03, 0.9, z + 0.015, 0.02, 0.12, 0.02, 'chrome', drawn)); // pull
  }
  return prefab('dorm-locker', 'Dorm locker', LOCKER_COLORS, [
    { type: 'group', name: 'Locker', pos: [0, 0, 0], loot: { container: 'locker', searched: 'dorm-locker-open' }, nodes: parts },
  ]);
}
/** The locker searched: its doors swung wide, a dark inside, a shelf, a coat on the hook. */
function lockerOpen() {
  const { W, D } = LK;
  const z = D / 2;
  const n = [
    box(-(W / 2 - 0.01), 0.1, 0, 0.02, 1.7, D, 'steel', drawn),
    box(W / 2 - 0.01, 0.1, 0, 0.02, 1.7, D, 'steel', drawn),
    box(0, 0.1, -(z - 0.01), W - 0.04, 1.7, 0.02, 'inside', drawn), // back
    box(0, 0.1, 0.01, W - 0.04, 0.02, D - 0.02, 'inside', drawn), // floor
    box(0, 1.78, 0.01, W - 0.04, 0.02, D - 0.02, 'steel', drawn), // roof
    box(0, 1.5, 0.01, W - 0.04, 0.02, D - 0.06, 'steel', drawn), // shelf
    box(0, 0, 0, W - 0.04, 0.1, D - 0.04, 'dark', drawn),
    box(0, 0.62, -0.16, 0.36, 0.86, 0.12, 'cloth', { ...drawn, bulge: [0.02, 0.02, 0, 0, 0.02, 0.03] }), // a coat on the hook
    box(0, 1.46, -0.21, 0.04, 0.04, 0.06, 'chrome', drawn), // the hook
  ];
  for (const sx of [-1, 1]) {
    const [hx, hz] = [sx * (W / 2), z];
    const [dx, dz] = [sx * 0.906, 0.423]; // ajar, about 25°
    const yaw = r3((Math.atan2(-dz, dx) * 180) / Math.PI);
    const c = 0.1175 - 0.01;
    n.push(box(hx + dx * c, 0.12, hz + dz * c, 0.235, 1.66, 0.012, 'door', { ...drawn, yaw }));
  }
  return prefab('dorm-locker-open', 'Dorm locker (searched)', LOCKER_COLORS, n);
}

const prefabs = [bedSingle(), bedSingle2(), bedDouble(), wardrobe(), wardrobeOpen(), bookcaseDusty(), bookcaseBare(), table(), chair(), desk(), nightstand(), counter(), counterSink(), frontDesk(),
  couch(), armchair(), coffeeTable(), tv(), messTable(), servingCounter(), stool(), bench(), poolTable(), range(), prepTable(), shelving(), floorMattress(),
  toilet(), sink(), shower(), toiletStall(), sinkRun(), washer(), dryer(), boiler(), waterHeater(), pipesWall(), keyBoard(), pigeonholes(), noticeBoard(), locker(), lockerOpen()];
await writePrefabs(prefabs, { by: 'scripts/dorm-kit.mjs', dryRun: process.argv.includes('--dry') });
console.log(`dorm-kit: ${prefabs.map((p) => p.id).join(', ')}`);
