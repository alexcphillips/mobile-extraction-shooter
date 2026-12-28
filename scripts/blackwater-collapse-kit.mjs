// Blackwater's collapse kit (HB-2, Customs' wrecked scanner control): a floor slab fallen one storey
// as a walkable slope, the broken end of an interior wall, and a low rubble heap. Blackwater's own
// pieces, not Port's floor-collapse or Calder's collapsed-floor. Sized to Blackwater's buildings: a
// 4.2 m storey (blackwater-customs-plan.mjs → FLOOR), 0.2 m interior walls, the Dorms' plaster.
//
//   node scripts/blackwater-collapse-kit.mjs [--dry]
//
// Frames (docs/props.md → Frame and shape rules): every origin is the floor under the piece's
// middle. fallen-slab rises towards +z: its foot on the lower floor at z −3.7, its top level with
// the upper floor at z +3.7, 2.4 m wide; cut the upper floor's hole to its footprint. broken-wall-end
// runs along x, 1.2 m long, 0.2 m thick: full height at −x (butt the standing wall there), falling
// away to +x. rubble-heap is a low pile about 1.8 × 1.4 m, under knee height, so it slows no one and
// hides no one. Writes through mapkit/prefab-writer.mjs.
import { writePrefabs } from './mapkit/prefab-writer.mjs';

const r3 = (v) => Math.round(v * 1000) / 1000;
const DEG = 180 / Math.PI;

const COLORS = {
  slab: '#a9a69e', // the floor slab's concrete
  finish: '#8b8d89', // the upper floor's vinyl, still stuck to the slab
  rubble: '#8f8b82',
  'rubble-dark': '#77736b',
  rebar: '#4f443a',
  plaster: '#b7b2a6', // Blackwater's inside walls (blackwater-dorms.mjs → LOOK.inside)
  block: '#8c877d', // the block core where the plaster broke away
};

/** A box by the middle of its base. */
const box = (x, y, z, w, h, d, color, extra = {}) => ({
  type: 'box',
  pos: [r3(x), r3(y), r3(z)],
  size: [r3(w), r3(h), r3(d)],
  color,
  ...extra,
});
const drawn = { collide: false };

// ---- fallen-slab -----------------------------------------------------------------------------
// The slab's top runs from a 0.21 m lip at the foot (one easy step up) to the upper floor's level.
// Its high end is cut short so its underside corner, not its top, meets the hole's edge: nothing
// of it reaches into the floor it fell from.
const STOREY = 4.2;
const RUN = 7.4;
const WIDE = 2.4; // the footprint, its ragged edges included
const CORE = 1.9; // the slab's whole middle; broken pieces of different widths stand out of each side
const T = 0.22; // the slab's thickness
const LIP = 0.21;
function fallenSlab() {
  // solve for the angle: the top runs from (z0, LIP) to (z1, STOREY), z1 = RUN/2 − T·sin θ
  let th = Math.atan2(STOREY - LIP, RUN);
  for (let k = 0; k < 20; k++) th = Math.atan2(STOREY - LIP, RUN - T * Math.sin(th));
  const [s, c] = [Math.sin(th), Math.cos(th)];
  const z0 = -RUN / 2;
  const z1 = RUN / 2 - T * s;
  const len = Math.hypot(z1 - z0, STOREY - LIP);
  // a point on the top's center line, t along it from the foot
  const onTop = (t) => [z0 + t * c, LIP + t * s];
  const mid = onTop(len / 2);
  // the box's center sits T/2 below the top, along the slab's normal (0, cos θ, −sin θ)
  const center = [mid[0] + (T / 2) * s, mid[1] - (T / 2) * c];
  const tilt = { pitch: r3(-th * DEG) };
  /** A thin piece lying on the top, t along it, x across, l long, w wide. */
  const onSlab = (t, x, l, w, h, color, extra = {}) => {
    const [zz, yy] = onTop(t);
    const cy = yy + (h / 2) * c;
    const cz = zz - (h / 2) * s;
    return box(x, cy - h / 2, cz, w, h, l, color, { ...tilt, ...extra });
  };
  /** A piece in the slab's own plane, t along it, x across: chips standing out of its broken sides. */
  const inSlab = (t, x, l, w, h, color, extra = {}) => {
    const [zz, yy] = onTop(t);
    const cy = yy - (T / 2) * c;
    const cz = zz + (T / 2) * s;
    return box(x, cy - h / 2, cz, w, h, l, color, { ...tilt, ...extra });
  };
  /** The underside's height above z (the slab's bottom face, straight down from its top). */
  const under = (z) => LIP + (z - z0) * Math.tan(th) - T / c;
  const nodes = [
    // the slab itself: it collides as a sloped solid, walkable at under 45°
    box(0, center[1] - T / 2, center[0], CORE, T, len, 'slab', tilt),
    // the upper floor's vinyl, in broken sheets on its top
    onSlab(len * 0.62, 0.15, 2.6, 1.4, 0.012, 'finish', drawn),
    onSlab(len * 0.3, -0.35, 1.5, 1.0, 0.012, 'finish', drawn),
    onSlab(len * 0.86, -0.25, 1.0, 1.2, 0.012, 'finish', drawn),
    // a crack across it, where it bent as it fell
    onSlab(len * 0.47, 0.05, 0.06, 1.7, 0.014, 'rubble-dark', drawn),
    // its broken sides: pieces of the slab's edge, each its own width and length, with bites
    // between them, so the outline is ragged. They collide (you can stand on them), a little
    // thinner than the slab so no face is shared; the last stops short of the high end
    ...[[0.02, 0.17, 0.26], [0.21, 0.36, 0.12], [0.42, 0.53, 0.3], [0.56, 0.75, 0.18], [0.81, 0.93, 0.28]].map(([a, b, w]) =>
      inSlab((len * (a + b)) / 2, CORE / 2 + w / 2, len * (b - a), w, T - 0.05, 'slab'),
    ),
    ...[[0, 0.11, 0.16], [0.15, 0.33, 0.3], [0.39, 0.46, 0.1], [0.5, 0.68, 0.26], [0.72, 0.85, 0.3], [0.89, 0.95, 0.14]].map(([a, b, w]) =>
      inSlab((len * (a + b)) / 2, -CORE / 2 - w / 2, len * (b - a), w, T - 0.05, 'slab'),
    ),
    // bars standing out of the bites, bent down
    ...[[1, 0.385], [1, 0.395], [-1, 0.475], [-1, 0.488], [1, 0.78], [-1, 0.13]].map(([side, f]) =>
      inSlab(len * f, side * (CORE / 2 + 0.14), 0.025, 0.3, 0.025, 'rebar', { roll: side * 35, ...drawn }),
    ),
    // the rubble it came down on, under its middle: closes the space under the slope to the
    // knee, so nobody crawls under; its top stops short of the underside
    box(0, 0, -1.3, 2.2, under(-1.9) - 0.04, 1.2, 'rubble-dark', { top: [1.7, 0.9], yaw: 4 }),
    box(0.05, 0, -0.1, 2.0, under(-0.7) - 0.04, 1.2, 'rubble', { top: [1.5, 0.85], yaw: -5 }),
    // chunks round the foot, clear of the way up
    box(-1.55, 0, -3.3, 0.6, 0.42, 0.48, 'rubble', { yaw: 20 }),
    box(1.6, 0, -2.9, 0.7, 0.5, 0.56, 'rubble-dark', { yaw: -15 }),
    box(1.55, 0, -3.75, 0.36, 0.2, 0.3, 'rubble', { yaw: 35, ...drawn }),
    box(-1.45, 0, -4.1, 0.3, 0.16, 0.26, 'rubble-dark', { yaw: -25, ...drawn }),
    // a broken-off piece of the slab leaning on the rubble beside it, under knee height
    box(1.55, 0, -1.6, 0.9, 0.14, 0.7, 'slab', { pitch: 38, roll: 8, ...drawn }),
  ];
  return {
    formatVersion: 3,
    id: 'fallen-slab',
    name: 'Fallen floor slab (one storey, walkable)',
    tags: ['debris'],
    colors: { slab: COLORS.slab, finish: COLORS.finish, rubble: COLORS.rubble, 'rubble-dark': COLORS['rubble-dark'], rebar: COLORS.rebar },
    nodes,
  };
}

// ---- broken-wall-end -------------------------------------------------------------------------
// Steps of plaster falling away from the standing wall, each broken end showing its block core,
// with a little of the wall on the floor beside it.
const WALL = 0.2;
const CEIL = STOREY - 0.25; // a storey less the slab above it
function brokenWallEnd() {
  // courses stacked from the floor, each set back from the one below (a ledge) and its +x side
  // slanting in, so the broken edge zigzags
  // (`top` narrows the top face, `lean` keeps its −x side plumb against the standing wall)
  const courses = [
    [0, 0.65, 0.62, 0.14],
    [0.65, 1.45, 0.34, 0.18],
    [1.45, 2.55, 0.04, 0.2],
    [2.55, CEIL, -0.26, 0.12],
  ];
  const nodes = [];
  for (const [y0, y1, x1, cut] of courses) {
    const w = x1 + 0.6;
    nodes.push(box((x1 - 0.6) / 2, y0, 0, w, y1 - y0, WALL, 'plaster', { top: [r3(w - cut), WALL], lean: [r3(-cut / 2), 0] }));
  }
  // the block core showing on each ledge where the plaster broke away
  courses.slice(0, 3).forEach(([, y1, x1, cut]) => {
    nodes.push(box(x1 - cut - 0.04, y1, 0, 0.12, 0.08, WALL - 0.05, 'block', { roll: 12, ...drawn }));
  });
  // a bar hanging out of the second course's ledge
  nodes.push(box(0.15, 1.45, 0, 0.02, 0.5, 0.02, 'rebar', { roll: -24, ...drawn }));
  // what came down, on the floor past the end
  nodes.push(box(0.9, 0, 0.12, 0.36, 0.16, 0.3, 'block', { yaw: 25, ...drawn }));
  nodes.push(box(0.8, 0, -0.25, 0.28, 0.12, 0.22, 'plaster', { yaw: -30, ...drawn }));
  nodes.push(box(1.1, 0, -0.05, 0.42, 0.04, 0.3, 'plaster', { yaw: 10, roll: 6, ...drawn }));
  return {
    formatVersion: 3,
    id: 'broken-wall-end',
    name: 'Broken wall end (interior)',
    tags: ['debris', 'wall'],
    colors: { plaster: COLORS.plaster, block: COLORS.block, rebar: COLORS.rebar },
    nodes,
  };
}

// ---- rubble-heap -----------------------------------------------------------------------------
function rubbleHeap() {
  const nodes = [
    // the heap's body: low, collides (you walk over it at a step)
    box(0, 0, 0, 1.6, 0.3, 1.2, 'rubble', { top: [1.1, 0.75] }),
    // slabs of concrete and plaster tipped on it
    box(-0.35, 0.18, 0.1, 0.7, 0.08, 0.55, 'rubble-dark', { pitch: 14, roll: -10, ...drawn }),
    box(0.4, 0.2, -0.15, 0.55, 0.07, 0.5, 'block', { pitch: -18, roll: 9, ...drawn }),
    box(0.15, 0.24, 0.3, 0.42, 0.05, 0.3, 'plaster', { pitch: 22, yaw: 30, ...drawn }),
    // blocks and lumps round its foot
    box(-0.85, 0, -0.35, 0.36, 0.2, 0.26, 'block', { yaw: 18, ...drawn }),
    box(0.9, 0, 0.35, 0.32, 0.16, 0.3, 'rubble-dark', { yaw: -22, ...drawn }),
    box(0.65, 0, -0.62, 0.26, 0.12, 0.22, 'rubble', { yaw: 40, ...drawn }),
    box(-0.55, 0, 0.62, 0.3, 0.12, 0.24, 'block', { yaw: -12, ...drawn }),
    // a bent bar out of the top
    box(0.05, 0.28, -0.05, 0.02, 0.02, 0.7, 'rebar', { pitch: -16, yaw: 35, ...drawn }),
  ];
  return {
    formatVersion: 3,
    id: 'rubble-heap',
    name: 'Rubble heap (low)',
    tags: ['debris'],
    colors: { rubble: COLORS.rubble, 'rubble-dark': COLORS['rubble-dark'], block: COLORS.block, plaster: COLORS.plaster, rebar: COLORS.rebar },
    nodes,
  };
}

await writePrefabs([fallenSlab(), brokenWallEnd(), rubbleHeap()], { by: 'scripts/blackwater-collapse-kit.mjs', dryRun: process.argv.includes('--dry') });
