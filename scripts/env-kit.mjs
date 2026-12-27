// The woods kit's prefabs (EN-1, grown in EN-3): rocks, trees and undergrowth drawn from
// faceted hulls (docs/features/environment.md). Each shape is authored: its points come from
// a fixed recipe per piece (a seed per prefab, so a piece never changes between runs), and
// what has to stop you or a shot is a plain shape inside it (a trunk's cylinder, a rock's
// invisible solid). Leaves and bushes are foliage: drawn, hiding, never solid.
//
//   node scripts/env-kit.mjs [--dry]
//
// Writes through mapkit/prefab-writer.mjs (it refuses ids this script doesn't own).
import { writePrefabs } from './mapkit/prefab-writer.mjs';

const r3 = (v) => Math.round(v * 1000) / 1000;

/** A small fixed sequence of numbers in [0, 1) per seed: the same piece every run. */
function seq(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

/**
 * An irregular ring of n points round (cx, cz) at height y: radii rx, rz, each point's
 * radius and height nudged by `wobble` (a share of the radius) and `lift` (meters).
 */
function ring(rnd, n, cx, y, cz, rx, rz, wobble, lift, turn = 0) {
  const out = [];
  for (let k = 0; k < n; k++) {
    const a = turn + (k / n) * Math.PI * 2 + (rnd() - 0.5) * (Math.PI / n);
    const f = 1 + (rnd() - 0.5) * 2 * wobble;
    out.push([r3(cx + Math.cos(a) * rx * f), r3(y + (rnd() - 0.5) * 2 * lift), r3(cz + Math.sin(a) * rz * f)]);
  }
  return out;
}

const hull = (points, color, extra = {}) => ({ type: 'hull', pos: [0, 0, 0], color, points, ...extra });

/** A boulder: a squat lump sunk a little into the ground, a darker spall off one side. */
function boulder() {
  const rnd = seq(11);
  const body = [
    ...ring(rnd, 7, 0, -0.15, 0, 1.0, 0.75, 0.18, 0.05),
    ...ring(rnd, 6, 0.05, 0.55, -0.05, 0.95, 0.7, 0.2, 0.12, 0.4),
    ...ring(rnd, 4, 0.12, 1.05, 0.02, 0.45, 0.35, 0.25, 0.08, 0.9),
  ];
  const spall = [
    ...ring(rnd, 5, 0.85, -0.12, 0.35, 0.42, 0.34, 0.2, 0.04),
    ...ring(rnd, 3, 0.8, 0.42, 0.3, 0.22, 0.18, 0.2, 0.06, 0.6),
  ];
  return {
    formatVersion: 3,
    id: 'rock-boulder-1',
    name: 'Boulder',
    tags: ['nature'],
    instanced: true,
    colors: { stone: '#8a877f', 'stone-dark': '#6f6c66' },
    nodes: [
      hull(body, 'stone'),
      hull(spall, 'stone-dark'),
      // what stops you and a shot: a solid inside the lump, not drawn
      { type: 'box', pos: [0.05, 0, 0], size: [1.6, 0.85, 1.1], color: 'stone', invisible: true, stopsShots: true },
    ],
  };
}

/** A point on a trunk leaning by (lx, lz) per meter, at height y. */
const onTrunk = (y, lx, lz) => [r3(y * lx), y, r3(y * lz)];

/**
 * A drooping tier of branches: an outer ring lower than the inner one (the branch tips
 * hang), radius varying round the ring (`gap` thins one side), and a tip above.
 */
function tier(rnd, { y, r, top, n = 7, droop = 0.45, gap = 0, gapAt = 0, cx = 0, cz = 0 }) {
  const pts = [];
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2 + (rnd() - 0.5) * 0.5;
    const thin = gap ? 1 - gap * Math.max(0, Math.cos(a - gapAt)) : 1;
    const rr = r * thin * (0.8 + rnd() * 0.4);
    pts.push([r3(cx + Math.cos(a) * rr), r3(y - droop * (0.6 + rnd() * 0.6)), r3(cz + Math.sin(a) * rr)]);
  }
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + rnd();
    pts.push([r3(cx + Math.cos(a) * r * 0.35), r3(y + 0.15 + rnd() * 0.2), r3(cz + Math.sin(a) * r * 0.35)]);
  }
  pts.push([r3(cx + (rnd() - 0.5) * 0.25), r3(top), r3(cz + (rnd() - 0.5) * 0.25)]);
  return pts;
}

/** A lumpy blob of leaves round (cx, cy, cz): two rings and a cap, flattened a little. */
function blob(rnd, cx, cy, cz, rx, ry, rz) {
  return [
    ...ring(rnd, 6, cx, cy - ry * 0.55, cz, rx * 0.75, rz * 0.75, 0.2, ry * 0.1),
    ...ring(rnd, 7, cx, cy + ry * 0.05, cz, rx, rz, 0.18, ry * 0.12, 0.4),
    ...ring(rnd, 3, cx, cy + ry * 0.7, cz, rx * 0.45, rz * 0.45, 0.25, ry * 0.1, 1.1),
  ];
}

/**
 * A limb from the trunk at height y, out toward heading a (radians, 0 = +x, turning toward
 * −z as a prefab's yaw does), tilted t degrees from upright, len long. A shape tilts about
 * its middle, so its base is set back to meet the trunk. Returns the limb and where its tip is.
 */
function limb({ x = 0, z = 0, y, a, t, len, r, rTop, color, collide = false }) {
  const tr = (t * Math.PI) / 180;
  const [dx, dz] = [Math.cos(a), -Math.sin(a)];
  const out = (len / 2) * Math.sin(tr);
  const pos = [r3(x + dx * out), r3(y + (len / 2) * Math.cos(tr) - len / 2), r3(z + dz * out)];
  const node = { type: 'cylinder', pos, radius: r, radiusTop: rTop, height: r3(len), sides: 5, color, yaw: r3((a * 180) / Math.PI), roll: -t, ...(collide ? {} : { collide: false }) };
  const tip = [x + dx * len * Math.sin(tr), y + len * Math.cos(tr), z + dz * len * Math.sin(tr)];
  return { node, tip };
}

const tree = (id, name, colors, nodes, tags = ['nature']) => ({
  formatVersion: 3, id, name, tags, instanced: true, colors, nodes,
});
const PINE = { bark: '#5d4532', needles: '#33523a', 'needles-dark': '#2a4530', 'needles-light': '#3d5f40', 'needles-shade': '#213a28' };

/**
 * Pines: a tall trunk bare most of the way up, and an open, clumpy crown: flattened clumps
 * of needles on short limbs at uneven heights, one side fuller than the other, a tuft on top.
 * Easy to see past below the crown, unlike a spruce.
 */
function pines() {
  const recipes = [
    { id: 'tree-pine-1', seed: 23, h: 10, clumps: [[7.2, 0.3, 1.8], [7.9, 2.6, 1.6], [8.6, 4.5, 1.4], [9.3, 1.5, 1.1]] },
    { id: 'tree-pine-2', seed: 41, h: 12, clumps: [[9.4, 5.6, 1.9], [10.1, 2.0, 1.6], [10.9, 3.9, 1.3]] },
    { id: 'tree-pine-3', seed: 59, h: 8.5, clumps: [[5.4, 2.8, 1.9], [6.0, 0.7, 1.7], [6.6, 4.9, 1.5], [7.3, 3.0, 1.2], [7.8, 1.4, 0.9]] },
  ];
  return recipes.map(({ id, seed, h, clumps }) => {
    const rnd = seq(seed);
    const shades = ['needles-dark', 'needles', 'needles-light'];
    const nodes = [{ type: 'cylinder', pos: [0, 0, 0], radius: 0.31, radiusTop: 0.13, height: h - 0.4, sides: 6, color: 'bark' }];
    clumps.forEach(([y, a, r], k) => {
      const reach = r * 0.85;
      const { node, tip } = limb({ y, a, t: 72, len: reach, r: 0.1, rTop: 0.06, color: 'bark' });
      nodes.push(node);
      // a clump of needles: a thick top and, under it, a smaller darker mass in its shade
      const [cx, cy, cz] = [r3(tip[0]), r3(tip[1] + 0.2), r3(tip[2])];
      nodes.push(hull(blob(rnd, cx, cy, cz, r, r * 0.6, r * 0.85), shades[k % 3], { foliage: true }));
      nodes.push(hull(blob(rnd, cx, r3(cy - r * 0.32), cz, r * 0.8, r * 0.3, r * 0.7), 'needles-shade', { foliage: true }));
    });
    nodes.push(hull(blob(rnd, 0, h - 0.2, 0, 0.7, 0.55, 0.65), 'needles-light', { foliage: true }));
    return tree(id, 'Pine', PINE, nodes);
  });
}

/**
 * Spruces: dense dark cones held up on a bare trunk. Forest-grown spruces shed their low limbs, and
 * foliage that doesn't collide must not reach the ground (it would be a hiding spot nobody can see
 * into or shoot through), so the lowest needles start above head height and the bare trunk carries
 * a few gray dead stubs. They block sight in the crown, not at eye level.
 */
function spruces() {
  const recipes = [
    { id: 'tree-spruce-1', seed: 71, h: 12.5, base: 2.6, from: 3.1, count: 7 },
    { id: 'tree-spruce-2', seed: 83, h: 10, base: 2.2, from: 3.1, count: 6 },
  ];
  return recipes.map(({ id, seed, h, base, from, count }) => {
    const rnd = seq(seed);
    const nodes = [{ type: 'cylinder', pos: [0, 0, 0], radius: 0.26, radiusTop: 0.08, height: h - 0.5, sides: 6, color: 'bark' }];
    // dead stubs on the bare trunk, drooping a little
    for (let k = 0; k < 5; k++) {
      const y = 1.3 + (k / 5) * (from - 1.4) + rnd() * 0.2;
      nodes.push(limb({ x: 0, z: 0, y, a: k * 2.4 + rnd(), t: 95 + rnd() * 15, len: 0.5 + rnd() * 0.5, r: 0.04, rTop: 0.02, color: 'dead' }).node);
    }
    for (let k = 0; k < count; k++) {
      const t = k / count;
      const y = from + t * (h - from - 1.2);
      const r = base * (1 - t * 0.85);
      const top = y + (h - from) / count + 0.9;
      nodes.push(hull(tier(rnd, { y, r, top: Math.min(top, h), n: 8, droop: 0.4 }), k % 2 ? 'needles' : 'needles-dark', { foliage: true }));
    }
    return tree(id, 'Spruce', { bark: '#4f3c2c', dead: '#6e6a62', needles: '#2c4a33', 'needles-dark': '#233d2b' }, nodes);
  });
}

/** Birches: a pale trunk banded dark, a light crown of small blobs held high. */
function birches() {
  const recipes = [
    { id: 'tree-birch-1', seed: 97, h: 9, lean: [0.05, 0.02], blobs: [[0.7, 4.6, 0.2, 0.9], [-0.8, 5.2, -0.3, 0.9], [0.2, 5.6, 0.8, 0.8], [0.4, 6.6, -0.5, 1.0], [-0.4, 7.3, 0.3, 0.9], [0.1, 8.2, 0, 0.7]] },
    { id: 'tree-birch-2', seed: 109, h: 7.5, lean: [-0.04, 0.06], blobs: [[0.6, 3.9, -0.3, 0.8], [-0.6, 4.6, 0.4, 0.8], [0.3, 5.5, 0.4, 0.9], [-0.2, 6.4, -0.3, 0.8], [0, 7.1, 0.1, 0.6]] },
  ];
  return recipes.map(({ id, seed, h, lean: [lx, lz], blobs }) => {
    const rnd = seq(seed);
    const nodes = [];
    // bands up the trunk, pale with a few dark rings, each its own short cylinder
    const bands = [[0, 1.1, 'bark'], [1.1, 0.12, 'bark-dark'], [1.22, 1.5, 'bark'], [2.72, 0.1, 'bark-dark'], [2.82, 1.7, 'bark'], [4.52, 0.12, 'bark-dark'], [4.64, h - 5.4, 'bark']];
    for (const [y0, len, color] of bands) {
      const [x, , z] = onTrunk(y0 + len / 2, lx, lz);
      const r0 = 0.22 - (y0 / h) * 0.11;
      nodes.push({ type: 'cylinder', pos: [x, y0, z], radius: r3(r0), radiusTop: r3(r0 - (len / h) * 0.11), height: r3(len), sides: 6, color, pitch: r3(lz * 57.3), roll: r3(-lx * 57.3) });
    }
    for (const [dx, y, dz, r] of blobs) {
      const [x, , z] = onTrunk(y, lx, lz);
      // a birch's leaves hang: each clump taller than wide, so the crown reads as a soft column
      // each clump split in two smaller, offset ones: a ragged edge, not a ball
      const [x2, z2] = [r3(x + dx * 0.7 + (rnd() - 0.5) * 0.5), r3(z + dz * 0.7 + (rnd() - 0.5) * 0.5)];
      nodes.push(hull(blob(rnd, r3(x + dx), y, r3(z + dz), r * 0.62, r * 1.05, r * 0.55), rnd() < 0.5 ? 'leaves' : 'leaves-light', { foliage: true }));
      nodes.push(hull(blob(rnd, x2, r3(y - r * 0.55), z2, r * 0.45, r * 0.8, r * 0.42), rnd() < 0.5 ? 'leaves-light' : 'leaves', { foliage: true }));
    }
    return tree(id, 'Birch', { bark: '#d8d3c6', 'bark-dark': '#3b3a36', leaves: '#7a8f48', 'leaves-light': '#8c9f55' }, nodes);
  });
}

/** An oak: a thick short trunk, two limbs, a wide crown of big lumps. */
function oak() {
  const rnd = seq(127);
  return tree('tree-oak-1', 'Oak', { bark: '#5a4a3a', leaves: '#55693a', 'leaves-dark': '#475a31' }, [
    { type: 'cylinder', pos: [0, 0, 0], radius: 0.5, radiusTop: 0.34, height: 3.4, sides: 7, color: 'bark' },
    limb({ y: 2.8, a: 0.1, t: 48, len: 2.6, r: 0.24, rTop: 0.14, color: 'bark' }).node,
    limb({ y: 3.0, a: 2.9, t: 44, len: 2.4, r: 0.22, rTop: 0.12, color: 'bark' }).node,
    limb({ y: 3.1, a: 4.6, t: 35, len: 2.0, r: 0.2, rTop: 0.1, color: 'bark' }).node,
    hull(blob(rnd, 1.7, 5.4, 0.2, 2.1, 1.6, 1.9), 'leaves', { foliage: true }),
    hull(blob(rnd, -1.6, 5.6, 0.5, 2.0, 1.5, 1.8), 'leaves-dark', { foliage: true }),
    hull(blob(rnd, 0.1, 6.6, -0.6, 2.2, 1.5, 2.0), 'leaves', { foliage: true }),
    hull(blob(rnd, -0.2, 5.0, 1.6, 1.6, 1.2, 1.4), 'leaves-dark', { foliage: true }),
  ]);
}

/** Dead snags: gray bare trunks snapped off in a splintered break, stubs of old limbs. */
function snags() {
  const recipes = [
    { id: 'tree-dead-1', seed: 139, h: 7.5, r: 0.3, stubs: [[3.0, 0.4, 1.4], [4.3, 2.6, 1.1], [5.4, 4.4, 1.0], [6.3, 1.4, 0.7]] },
    { id: 'tree-dead-2', seed: 151, h: 4.2, r: 0.4, stubs: [[2.2, 1.0, 1.0], [3.1, 3.9, 0.6]] },
  ];
  return recipes.map(({ id, seed, h, r, stubs }) => {
    const rnd = seq(seed);
    const top = r * 0.6;
    // the break: the trunk's end with splinters standing up round its rim, unevenly
    const jag = [...ring(rnd, 7, 0, h - 0.1, 0, top, top, 0.1, 0.02)];
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2 + rnd();
      jag.push([r3(Math.cos(a) * top * 0.75), r3(h + 0.15 + rnd() * 0.55), r3(Math.sin(a) * top * 0.75)]);
    }
    return tree(id, 'Dead tree', { wood: '#7b7368', 'wood-dark': '#5f5951' }, [
      { type: 'cylinder', pos: [0, 0, 0], radius: r, radiusTop: top, height: h - 0.1, sides: 7, color: 'wood' },
      hull(jag, 'wood-dark'),
      ...stubs.map(([y, a, len]) => limb({ y, a, t: 62 + rnd() * 18, len, r: 0.12, rTop: 0.05, color: 'wood-dark' }).node),
    ]);
  });
}

/** Saplings: a young pine and a young broadleaf, chest to head height. */
function saplings() {
  const a = seq(163);
  const b = seq(173);
  const c = seq(181);
  const d = seq(191);
  return [
    tree('tree-sapling-pine', 'Young pine', PINE, [
      { type: 'cylinder', pos: [0, 0, 0], radius: 0.06, radiusTop: 0.03, height: 2.2, sides: 5, color: 'bark', collide: false },
      hull(tier(a, { y: 0.7, r: 0.75, top: 1.8, n: 6, droop: 0.25 }), 'needles', { foliage: true }),
      hull(tier(a, { y: 1.4, r: 0.45, top: 2.4, n: 6, droop: 0.2 }), 'needles-light', { foliage: true }),
    ]),
    // seedlings: what the forest's rule lays (kept under a meter, so they never hide a crouched body);
    // the saplings above are for hand placing
    tree('tree-seedling-pine', 'Pine seedling', PINE, [
      hull(tier(c, { y: 0.25, r: 0.4, top: 0.55, n: 6, droop: 0.12 }), 'needles', { foliage: true }),
      hull(tier(c, { y: 0.45, r: 0.22, top: 0.75, n: 5, droop: 0.08 }), 'needles-light', { foliage: true }),
    ]),
    tree('tree-seedling-broadleaf', 'Broadleaf seedling', { leaves: '#6d8344', 'leaves-dark': '#5b7139' }, [
      hull(blob(d, 0.05, 0.42, 0, 0.38, 0.26, 0.34), 'leaves', { foliage: true }),
      hull(blob(d, -0.2, 0.28, 0.15, 0.26, 0.2, 0.24), 'leaves-dark', { foliage: true }),
    ]),
    tree('tree-sapling-broadleaf', 'Young broadleaf', { bark: '#6a5a46', leaves: '#6d8344' }, [
      { type: 'cylinder', pos: [0, 0, 0], radius: 0.05, radiusTop: 0.03, height: 1.9, sides: 5, color: 'bark', collide: false },
      hull(blob(b, 0.1, 2.0, 0, 0.7, 0.55, 0.6), 'leaves', { foliage: true }),
      hull(blob(b, -0.3, 1.6, 0.2, 0.5, 0.4, 0.45), 'leaves', { foliage: true }),
    ]),
  ];
}

const piece = (id, name, tags, colors, nodes) => ({ formatVersion: 3, id, name, tags, instanced: true, colors, nodes });

/** A lump: three rings rising from the ground to a narrow cap; `lean` shifts the cap. */
function lump(rnd, cx, cz, rx, rz, h, { y = 0, lean = [0, 0], n = 7 } = {}) {
  return [
    ...ring(rnd, n, cx, y, cz, rx, rz, 0.2, 0.04),
    ...ring(rnd, n - 1, cx + lean[0] * 0.5, y + h * 0.6, cz + lean[1] * 0.5, rx * 0.95, rz * 0.9, 0.22, h * 0.08, 0.5),
    ...ring(rnd, 3, cx + lean[0], y + h, cz + lean[1], rx * 0.35, rz * 0.35, 0.3, h * 0.06, 1.1),
  ];
}

// ---- undergrowth: foliage, never solid ----
const BUSH = { leaves: '#4c5c34', 'leaves-dark': '#3f4d2c', 'leaves-shade': '#323f24' };

/**
 * Junipers, soft and rounded, never pointed: a low spreading mound of overlapping cushions over
 * a shaded skirt, and a taller rounded clump of three stacked cushions, its top a dome.
 */
function junipers() {
  const a = seq(37);
  const b = seq(43);
  return [
    piece('bush-juniper-1', 'Juniper', ['nature'], BUSH, [
      hull(blob(a, -0.3, 0.5, 0.05, 0.95, 0.5, 0.85), 'leaves', { foliage: true }),
      hull(blob(a, 0.6, 0.4, 0.3, 0.7, 0.42, 0.65), 'leaves-dark', { foliage: true }),
      hull(blob(a, 0.15, 0.36, -0.6, 0.65, 0.38, 0.55), 'leaves-dark', { foliage: true }),
      hull(blob(a, 0.05, 0.17, 0.05, 1.4, 0.2, 1.1), 'leaves-shade', { foliage: true }),
    ]),
    piece('bush-juniper-2', 'Tall juniper', ['nature'], BUSH, [
      // one tall rounded body, a smaller one leaning off its side, a shaded skirt: an egg, not a stack
      hull([...ring(b, 7, 0, 0.05, 0, 0.62, 0.58, 0.15, 0.05), ...ring(b, 7, 0.03, 0.75, 0.02, 0.72, 0.66, 0.15, 0.08, 0.45), ...ring(b, 6, 0.06, 1.45, 0.04, 0.5, 0.46, 0.18, 0.08, 0.9), ...ring(b, 3, 0.08, 1.95, 0.05, 0.22, 0.2, 0.25, 0.06, 1.3)], 'leaves-dark', { foliage: true }),
      hull(blob(b, 0.42, 0.85, 0.22, 0.42, 0.5, 0.4), 'leaves', { foliage: true }),
      hull(blob(b, 0.02, 0.16, 0.02, 0.85, 0.18, 0.78), 'leaves-shade', { foliage: true }),
    ]),
  ];
}

/**
 * A fern bed: fronds arching out of a few crowns, knee high. Each frond rises, then bends
 * over: an inner blade going up and an outer one hanging down, widest at the bend, a darker
 * underside under the outer blade. Fronds vary in length and lean so no two crowns match.
 */
function ferns() {
  const rnd = seq(191);
  const nodes = [];
  const crowns = [[0, 0, 8, 1], [1.0, 0.55, 7, 0.85], [-0.8, 0.75, 6, 0.75], [0.35, -1.0, 7, 0.95], [-1.2, -0.5, 5, 0.65]];
  const shade = ['frond', 'frond-light', 'frond'];
  for (const [cx, cz, count, size] of crowns)
    for (let k = 0; k < count; k++) {
      const a = (k / count) * Math.PI * 2 + rnd() * 0.7;
      const len = (0.6 + rnd() * 0.4) * size;
      const [dx, dz] = [Math.cos(a), Math.sin(a)];
      const [px, pz] = [-dz, dx];
      const bend = len * (0.5 + rnd() * 0.1);
      const peak = (0.5 + rnd() * 0.2) * size;
      const w = 0.13 * size;
      const P = (d, y, side) => [r3(cx + dx * d + px * side), r3(y), r3(cz + dz * d + pz * side)];
      // rising blade: from the crown up to the bend
      nodes.push(hull([P(0, 0, 0), P(0, 0.05, 0.02), P(bend * 0.45, peak * 0.7, w * 0.7), P(bend * 0.45, peak * 0.7, -w * 0.7), P(bend, peak, w), P(bend, peak, -w), P(bend, peak + 0.04, 0)], shade[k % 3], { foliage: true }));
      // hanging blade: from the bend out and down to the tip, its underside darker
      const tipY = (0.12 + rnd() * 0.12) * size;
      nodes.push(hull([P(bend, peak, w), P(bend, peak, -w), P(bend, peak + 0.03, 0), P(len * 0.8, (peak + tipY) / 2 + 0.05, w * 0.6), P(len * 0.8, (peak + tipY) / 2 + 0.05, -w * 0.6), P(len, tipY, 0)], shade[(k + 1) % 3], { foliage: true }));
      nodes.push(hull([P(bend * 1.05, peak - 0.05, w * 0.8), P(bend * 1.05, peak - 0.05, -w * 0.8), P(len * 0.78, (peak + tipY) / 2 - 0.02, w * 0.5), P(len * 0.78, (peak + tipY) / 2 - 0.02, -w * 0.5), P(len * 0.95, tipY - 0.02, 0), P(len * 0.6, peak - 0.12, 0)], 'frond-dark', { foliage: true }));
    }
  return piece('fern-bed-1', 'Fern bed', ['nature'], { frond: '#5b7036', 'frond-light': '#687d3e', 'frond-dark': '#43552a' }, nodes);
}

/**
 * A fern clump: one crown of six fronds, each a single arching blade, knee high: the light
 * fern the forest floor is filled with by rule (fern-bed-1, many times its parts, is for
 * places set by hand).
 */
function fernClump() {
  const rnd = seq(223);
  const nodes = [];
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2 + rnd() * 0.6;
    const len = 0.55 + rnd() * 0.3;
    const [dx, dz] = [Math.cos(a), Math.sin(a)];
    const [px, pz] = [-dz, dx];
    const peak = 0.42 + rnd() * 0.15, w = 0.11;
    const P = (d, y, side) => [r3(dx * d + px * side), r3(y), r3(dz * d + pz * side)];
    nodes.push(hull([P(0, 0, 0), P(len * 0.5, peak, w), P(len * 0.5, peak, -w), P(len * 0.55, peak + 0.04, 0), P(len, 0.12 + rnd() * 0.08, 0)], ['frond', 'frond-light', 'frond-dark'][k % 3], { foliage: true }));
  }
  return piece('fern-clump-1', 'Fern clump', ['nature'], { frond: '#5b7036', 'frond-light': '#687d3e', 'frond-dark': '#43552a' }, nodes);
}

/**
 * Ground clutter, filled by rule in patches (docs/features/environment.md): grass tufts and
 * fallen twigs, a few triangles each, ankle high. Drawn only: never cover, never foliage, no
 * effect on play.
 */
function clutter() {
  const tuft = (id, seed, n, colors) => {
    const rnd = seq(seed);
    const nodes = [];
    for (let k = 0; k < n; k++) {
      const a = rnd() * Math.PI * 2, r = 0.05 + rnd() * 0.12, h = 0.22 + rnd() * 0.2;
      const [x, z] = [Math.cos(a) * r, Math.sin(a) * r];
      const [lx, lz] = [Math.cos(a) * h * 0.35, Math.sin(a) * h * 0.35];
      nodes.push(hull([[r3(x - 0.03), 0, r3(z)], [r3(x + 0.03), 0, r3(z)], [r3(x), 0, r3(z + 0.035)], [r3(x + lx), r3(h), r3(z + lz)]], Object.keys(colors)[k % 2]));
    }
    return piece(id, 'Grass tuft', ['nature'], colors, nodes);
  };
  const twigs = (id, seed) => {
    const rnd = seq(seed);
    const nodes = [];
    for (let k = 0; k < 3; k++) {
      const a = rnd() * Math.PI, len = 0.35 + rnd() * 0.35, [ox, oz] = [(rnd() - 0.5) * 0.4, (rnd() - 0.5) * 0.4];
      const [dx, dz] = [Math.cos(a) * len / 2, Math.sin(a) * len / 2];
      nodes.push(hull([[r3(ox - dx), -0.03, r3(oz - dz)], [r3(ox + dx), -0.03, r3(oz + dz)], [r3(ox), -0.03, r3(oz + 0.04)], [r3(ox + dx * 0.2), 0.05, r3(oz + dz * 0.2)]], k % 2 ? 'twig' : 'twig-dark'));
    }
    return piece(id, 'Fallen twigs', ['nature'], { twig: '#6b5a44', 'twig-dark': '#54463a' }, nodes);
  };
  return [
    tuft('clutter-grass-1', 229, 5, { blade: '#6b7a3c', 'blade-light': '#7c8a45' }),
    tuft('clutter-grass-2', 233, 4, { blade: '#5f6f36', 'blade-dry': '#8a8650' }),
    twigs('clutter-twigs-1', 239),
  ];
}

/**
 * A bramble thicket: a low, spreading tangle, chest high at its heart and falling away at
 * the edges, so it reads as one growth, not boulders: low trailing lumps spill out round it,
 * paler new growth sits on top. It stops sight, never solid.
 */
function brambles() {
  const rnd = seq(199);
  const nodes = [
    hull(lump(rnd, -0.4, 0, 1.5, 1.1, 1.4, { lean: [0.2, 0] }), 'bramble-dark', { foliage: true }),
    hull(lump(rnd, 1.1, 0.3, 1.2, 0.9, 1.05), 'bramble', { foliage: true }),
    hull(lump(rnd, -1.8, 0.2, 0.9, 0.8, 0.75), 'bramble', { foliage: true }),
    hull(lump(rnd, 0.3, -0.9, 1.1, 0.6, 0.7), 'bramble', { foliage: true }),
    hull(lump(rnd, 2.2, -0.2, 0.7, 0.6, 0.5), 'bramble-dark', { foliage: true }),
    // new growth on top, paler
    hull(blob(rnd, -0.2, 1.35, 0.1, 0.8, 0.3, 0.6), 'bramble-light', { foliage: true }),
    hull(blob(rnd, 1.0, 1.05, 0.35, 0.6, 0.25, 0.45), 'bramble-light', { foliage: true }),
  ];
  // low trailing growth spilling out round the edges, so the thicket fades into the ground
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2 + (rnd() - 0.5) * 0.6;
    const [ox, oz] = [r3(Math.cos(a) * 2.2 + 0.2), r3(-Math.sin(a) * 1.4)];
    nodes.push(hull(lump(rnd, ox, oz, 0.55 + rnd() * 0.25, 0.45 + rnd() * 0.2, 0.35 + rnd() * 0.2), k % 2 ? 'bramble' : 'bramble-dark', { foliage: true }));
  }
  return piece('bramble-thicket-1', 'Bramble thicket', ['nature'], { bramble: '#3c4a2a', 'bramble-dark': '#303b22', 'bramble-light': '#4f5f33' }, nodes);
}

/** A low broadleaf shrub: three soft lumps of lighter leaves, knee to waist high. */
function shrub() {
  const rnd = seq(211);
  return piece('shrub-low-1', 'Low shrub', ['nature'], { leaves: '#64793f', 'leaves-dark': '#55683a' }, [
    hull(blob(rnd, 0, 0.42, 0, 0.7, 0.62, 0.62), 'leaves', { foliage: true }),
    hull(blob(rnd, 0.55, 0.32, 0.3, 0.5, 0.48, 0.48), 'leaves-dark', { foliage: true }),
    hull(blob(rnd, -0.5, 0.3, 0.35, 0.46, 0.44, 0.42), 'leaves-dark', { foliage: true }),
    hull(blob(rnd, 0.1, 0.75, -0.15, 0.4, 0.35, 0.38), 'leaves', { foliage: true }),
  ]);
}

// ---- rocks: drawn hulls, a plain solid inside where they're cover ----
const STONE = { stone: '#8a877f', 'stone-dark': '#6f6c66', 'stone-light': '#9a978e', moss: '#5a6a3c' };
const solid = (pos, size) => ({ type: 'box', pos, size, color: 'stone', invisible: true, stopsShots: true });

/** Boulders: a small one to step round (not solid, below the knee) and a large one you hide behind. */
function boulders() {
  const a = seq(223);
  const b = seq(229);
  return [
    piece('rock-boulder-small', 'Small boulder', ['nature'], STONE, [
      hull([...ring(a, 6, 0, -0.08, 0, 0.45, 0.35, 0.2, 0.03), ...ring(a, 5, 0.04, 0.28, 0, 0.36, 0.28, 0.22, 0.05, 0.4), ...ring(a, 3, 0.05, 0.45, 0, 0.15, 0.12, 0.3, 0.03, 1)], 'stone'),
    ]),
    piece('rock-boulder-large', 'Large boulder', ['nature'], STONE, [
      hull([...ring(b, 8, 0, -0.2, 0, 2.1, 1.5, 0.15, 0.08), ...ring(b, 7, 0.1, 1.2, 0.05, 1.9, 1.35, 0.18, 0.2, 0.4), ...ring(b, 5, 0.3, 2.2, -0.05, 1.0, 0.8, 0.22, 0.15, 0.9)], 'stone'),
      hull([...ring(b, 5, -1.7, -0.15, 0.6, 0.8, 0.6, 0.2, 0.05), ...ring(b, 4, -1.6, 0.9, 0.55, 0.45, 0.35, 0.2, 0.08, 0.6)], 'stone-dark'),
      // moss on the cap's shaded side
      hull([...ring(b, 5, 0.1, 2.05, -0.4, 0.75, 0.5, 0.2, 0.06), ...ring(b, 3, 0.15, 2.3, -0.3, 0.35, 0.25, 0.2, 0.03, 0.5)], 'moss'),
      solid([0.1, 0, 0], [3.4, 2.0, 2.3]),
    ]),
  ];
}

/** Outcrops: a tilted, layered slab of bedrock and a tall split block; landmarks and cover. */
function outcrops() {
  const a = seq(233);
  const b = seq(239);
  // the slab: three beds of rock stepping up, each a little smaller and offset
  const bed = (y, hx, hz, ox, color) =>
    hull([...ring(a, 7, ox, y, 0, hx, hz, 0.12, 0.05), ...ring(a, 7, ox + 0.2, y + 0.55, 0.1, hx * 0.92, hz * 0.88, 0.12, 0.06, 0.3)], color);
  const block = (cx, cz, w, d, h, color, lean) =>
    hull([...ring(b, 6, cx, -0.2, cz, w, d, 0.12, 0.05), ...ring(b, 6, cx + lean, h * 0.55, cz, w * 0.95, d * 0.92, 0.15, 0.15, 0.3), ...ring(b, 5, cx + lean * 1.6, h, cz, w * 0.78, d * 0.7, 0.25, 0.25, 0.8)], color);
  return [
    piece('rock-outcrop-slab', 'Bedrock slab', ['nature'], STONE, [
      bed(-0.25, 2.8, 1.7, 0, 'stone-dark'),
      bed(0.3, 2.3, 1.4, 0.5, 'stone'),
      bed(0.85, 1.5, 1.0, 1.0, 'stone-light'),
      solid([0.3, 0, 0], [4.6, 1.1, 2.6]),
    ]),
    piece('rock-outcrop-block', 'Split rock', ['nature'], STONE, (() => {
      // one rounded boulder cleft down the middle: each half keeps the round outside and a
      // flat, rough inner face; the smaller half has slumped away and tilted
      const half = (side, gap, tilt, color) => {
        const pts = [];
        for (const [y, r] of [[-0.25, 1.9], [0.7, 2.1], [1.6, 1.8], [2.35, 1.1], [2.7, 0.4]])
          for (let k = 0; k <= 4; k++) {
            const t = (k / 4) * Math.PI;
            const rr = r * (0.88 + b() * 0.22);
            const x = side * (gap + Math.sin(t) * rr * 0.85) + side * tilt * y;
            pts.push([r3(x), r3(y + (b() - 0.5) * 0.12), r3(-Math.cos(t) * rr)]);
          }
        // the inner face, rough: a few points standing proud of the cleft
        for (const y of [0.3, 1.2, 2.0]) pts.push([r3(side * (gap - 0.06) + side * tilt * y), y, r3((b() - 0.5) * 1.6)]);
        return hull(pts, color);
      };
      return [
        half(-1, 0.22, 0, 'stone'),
        half(1, 0.3, 0.12, 'stone-dark'),
        solid([-1.1, 0, 0], [1.7, 2.5, 3.6]),
        solid([1.25, 0, 0], [1.7, 2.3, 3.6]),
      ];
    })()),
  ];
}

// ---- fallen wood ----
const WOOD = { bark: '#5d4532', 'bark-old': '#6a5d4f', wood: '#8f7a5e', earth: '#4e4033', root: '#5a4a3a' };

/**
 * A cylinder lying along x (rolled 90°) with its middle at (x, y, z), turned by yaw (degrees).
 * A cylinder turns about its middle, so its base point is set half its length below.
 */
const lying = (x, y, z, len, r, rTop, color, yaw = 0, extra = {}) => ({
  type: 'cylinder', pos: [r3(x), r3(y - len / 2), r3(z)], radius: r, radiusTop: rTop, height: r3(len), sides: 7, color, roll: 90, yaw, ...extra,
});

/** A fallen trunk: long, lying on the ground with stubs of limbs; low cover. */
function fallenTrunk() {
  const rnd = seq(241);
  const nodes = [lying(0, 0.34, 0, 9, 0.36, 0.2, 'bark-old')];
  // broken limbs standing up off its top, thin, not solid
  for (const [x, a] of [[-2.2, 1.2], [0.4, 4.6], [2.6, 1.8]])
    nodes.push(limb({ x, y: 0.55, a, t: 25 + rnd() * 25, len: 0.9 + rnd() * 0.5, r: 0.07, rTop: 0.03, color: 'bark-old' }).node);
  // the snapped end: splinters off the thick end
  const jag = [...ring(rnd, 6, -4.55, 0.34, 0, 0.05, 0.3, 0.1, 0.25)].map(([x, y, z]) => [x, y, z]);
  for (let k = 0; k < 4; k++) jag.push([r3(-4.75 - rnd() * 0.4), r3(0.2 + rnd() * 0.3), r3((rnd() - 0.5) * 0.4)]);
  nodes.push(hull(jag, 'wood'));
  return piece('log-fallen-1', 'Fallen trunk', ['nature'], WOOD, nodes);
}

/** An upturned root plate: a fallen tree's ragged disc of roots and earth stood on edge, roots fanning off its rim, its trunk lying back from it. */
function rootPlate() {
  const rnd = seq(251);
  const [cy, R] = [1.35, 1.6];
  const rim = [];
  for (let k = 0; k < 14; k++) {
    const t = (k / 14) * Math.PI * 2 + (rnd() - 0.5) * 0.25;
    rim.push([t, R * (0.65 + rnd() * 0.5)]);
  }
  const at = (x, t, r) => [r3(x), r3(cy + Math.cos(t) * r), r3(Math.sin(t) * r)];
  const disc = rim.flatMap(([t, r]) => [at(-0.2 + (rnd() - 0.5) * 0.15, t, r), at(0.3 + (rnd() - 0.5) * 0.15, t, r * 0.8)]).filter(([, y]) => y > -0.15);
  const nodes = [
    hull(disc, 'earth'),
    // the root mass bulging out of the face that was underground
    hull([...ring(rnd, 7, -0.3, cy - 0.1, 0, 0.14, 0.9, 0.25, 0.5), [-0.75, r3(cy - 0.2), 0.1], [-0.7, r3(cy + 0.3), -0.2]].map(([x, y, z]) => [x, y, z]), 'root'),
    lying(4.1, 0.38, 0.1, 7, 0.4, 0.22, 'bark', -4),
    // the pit where it stood, a low lip of turned earth on the far side
    hull([...ring(rnd, 7, -1.3, -0.08, 0, 0.9, 1.5, 0.2, 0.02), ...ring(rnd, 5, -1.25, 0.16, 0, 0.5, 1.0, 0.2, 0.03, 0.5)], 'earth'),
    solid([0.05, 0, 0], [0.6, 2.6, 2.8]),
  ];
  // roots fanning out from the rim in the plate's plane, thin, not solid
  for (const [t, r] of rim) {
    const deg = ((t * 180) / Math.PI) % 360;
    if (deg > 115 && deg < 245) continue; // below ground
    const [x, y, z] = at(-0.1, t, r * 0.9);
    const side = Math.sin(t) >= 0 ? -Math.PI / 2 : Math.PI / 2;
    const tilt = Math.sin(t) >= 0 ? deg : 360 - deg;
    nodes.push(limb({ x, z, y, a: side, t: r3(tilt + (rnd() - 0.5) * 20), len: r3(0.5 + rnd() * 0.6), r: 0.06, rTop: 0.02, color: 'root' }).node);
  }
  return piece('root-plate-1', 'Upturned roots', ['nature'], { ...WOOD, stone: '#8a877f' }, nodes);
}

/** Stumps: one sawn flat with a pale top, one broken off ragged. Knee high, solid. */
function stumps() {
  const rnd = seq(257);
  const ragged = [...ring(rnd, 7, 0, 0.75, 0, 0.3, 0.3, 0.1, 0.03)];
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + rnd();
    ragged.push([r3(Math.cos(a) * 0.22), r3(1.0 + rnd() * 0.45), r3(Math.sin(a) * 0.22)]);
  }
  return [
    piece('stump-sawn-1', 'Sawn stump', ['nature'], WOOD, [
      { type: 'cylinder', pos: [0, 0, 0], radius: 0.42, radiusTop: 0.36, height: 0.55, sides: 8, color: 'bark' },
      { type: 'cylinder', pos: [0, 0.55, 0], radius: 0.33, radiusTop: 0.33, height: 0.02, sides: 8, color: 'wood', collide: false },
    ]),
    piece('stump-broken-1', 'Broken stump', ['nature'], WOOD, [
      { type: 'cylinder', pos: [0, 0, 0], radius: 0.4, radiusTop: 0.32, height: 0.78, sides: 7, color: 'bark-old' },
      hull(ragged, 'wood'),
    ]),
  ];
}

/** A branch pile: cut limbs heaped crosswise over a mat of dead needles. Low, not solid. */
function branchPile() {
  const rnd = seq(263);
  const nodes = [hull([...ring(rnd, 7, 0, 0, 0, 1.6, 0.9, 0.2, 0.02), ...ring(rnd, 5, 0.1, 0.35, 0, 1.1, 0.6, 0.2, 0.05, 0.5)], 'litter', { foliage: true })];
  for (let k = 0; k < 9; k++) {
    const y = 0.15 + (k % 3) * 0.12 + rnd() * 0.05;
    nodes.push(lying((rnd() - 0.5) * 0.8, y, (rnd() - 0.5) * 0.8, 1.8 + rnd() * 1.2, 0.05 + rnd() * 0.04, 0.03, k % 2 ? 'bark' : 'bark-old', r3(rnd() * 180), { sides: 5, collide: false }));
  }
  return piece('branch-pile-1', 'Branch pile', ['nature'], { ...WOOD, litter: '#6b5a40' }, nodes);
}

// ---- rock faces (EN-5): dressing for the terrain's own cliffs ----
//
// A rock face stands against a cliff the terrain already has, its face toward local +z and
// its foot at y 0, to hide the terrain's 2 m steps. It's drawn only: the terrain behind it is
// what stops you (too steep to climb), so nothing is solid here and it reaches out of the
// cliff at most about half a meter at its foot. Each is a few beds of rock stacked up the
// face, each bed's front uneven and set back a little from the one below, so the face leans.
// Three heights (the gully's and banks' low faces, the shelf edges, the bluff) in two
// variants each; the generator turns each to face downhill and sizes it to the cliff.
/**
 * An old dry stone field wall, 4 m long and waist high: two courses of rough stones laid
 * offset, a row of capstones on edge along the top, a tumbled stone at its foot. Cover, so a
 * solid runs inside it, not drawn. Segments laid end to end follow a line the plan draws.
 */
function wallDrystone() {
  const rnd = seq(251);
  const nodes = [];
  const stone = (x, y, len, h, w, color) => {
    const [x0, x1] = [x - len / 2, x + len / 2];
    const j = () => (rnd() - 0.5) * 0.06;
    nodes.push(hull([
      [r3(x0 + j()), r3(y), r3(-w + j())], [r3(x1 + j()), r3(y), r3(-w + j())], [r3(x0 + j()), r3(y), r3(w + j())], [r3(x1 + j()), r3(y), r3(w + j())],
      [r3(x0 + 0.05 + j()), r3(y + h + j()), r3(-w * 0.85 + j())], [r3(x1 - 0.05 + j()), r3(y + h + j()), r3(-w * 0.85 + j())],
      [r3(x0 + 0.05 + j()), r3(y + h + j()), r3(w * 0.85 + j())], [r3(x1 - 0.05 + j()), r3(y + h + j()), r3(w * 0.85 + j())],
    ], color));
  };
  const shades = ['stone', 'stone-dark', 'stone-light'];
  // the bottom course, a little wider, sunk into the ground
  let x = -2;
  for (let k = 0; x < 2; k++) { const len = Math.min(0.7 + rnd() * 0.3, 2 - x); stone(x + len / 2, -0.12, len - 0.03, 0.5 + rnd() * 0.06, 0.3, shades[k % 3]); x += len; }
  // the second course, offset by half a stone, a little narrower and lower each
  x = -2;
  for (let k = 0; x < 2; k++) { const len = Math.min(k === 0 ? 0.35 : 0.6 + rnd() * 0.3, 2 - x); stone(x + len / 2, 0.4, len - 0.03, 0.3 + rnd() * 0.05, 0.25, shades[(k + 1) % 3]); x += len; }
  // capstones on edge along the top
  x = -1.95;
  for (let k = 0; x < 1.95; k++) { const len = Math.min(0.3 + rnd() * 0.12, 1.95 - x); stone(x + len / 2, 0.71, len - 0.02, 0.2 + rnd() * 0.05, 0.16, shades[(k + 2) % 3]); x += len; }
  // a stone tumbled off at its foot
  nodes.push(hull([...ring(rnd, 5, 1.2, -0.08, 0.55, 0.28, 0.22, 0.2, 0.03), ...ring(rnd, 3, 1.22, 0.22, 0.55, 0.16, 0.12, 0.2, 0.04, 0.6)], 'stone-dark'));
  nodes.push({ type: 'box', pos: [0, 0, 0], size: [4, 0.88, 0.58], color: 'stone', invisible: true, stopsShots: true });
  return piece('wall-drystone-1', 'Dry stone wall', ['nature'], STONE, nodes);
}

const ROCK = { stone: '#86827a', 'stone-dark': '#7a766f', 'stone-light': '#8f8a80' };
function rockFace(id, seed, height, beds, width = 2.5) {
  const rnd = seq(seed);
  const W = width; // half its width
  const nodes = [];
  // the face leans back with the slope it dresses (less than the bank itself, so the rock stands proud of it),
  // each bed a little behind the one below, so it reads as layered rock laid up the bank rather
  // than boulders stacked on end
  const LEAN = 0.3;
  let y0 = -0.4;
  let off = 0; // how far back this bed's foot is
  beds.forEach((share, k) => {
    const y1 = k === beds.length - 1 ? height + 0.15 : y0 + share * height;
    const top = off + (y1 - y0) * LEAN;
    const bedW = W * (0.95 + rnd() * 0.2);
    const shift = (rnd() - 0.5) * 0.5;
    const pts = [];
    // the front: six points along the foot of the bed and six along its top, bowed a little in
    // the middle and curving back at the ends; the top dips a little toward its ends
    for (const [y, back, edgeDrop] of [[y0, off, 0], [y1, top, (y1 - y0) * 0.15]])
      for (let q = 0; q < 6; q++) {
        const u = -1 + (q / 5) * 2 + (rnd() - 0.5) * 0.18;
        const bow = 0.35 * (1 - u * u);
        pts.push([r3(shift + u * bedW), r3(y - edgeDrop * u * u + (rnd() - 0.5) * 0.25), r3(bow - 0.2 * u * u - back - rnd() * 0.25)]);
      }
    // the ends, tucked back halfway up
    for (const side of [-1, 1]) pts.push([r3(shift + side * bedW * 1.04), r3((y0 + y1) / 2), r3(-0.7 - (off + top) / 2)]);
    // the back, deep in the bank; each bed a little deeper, so no two share a plane
    for (const [x, y, d] of [[-W, y0, off], [W, y0, off], [-W, y1, top], [W, y1, top]])
      pts.push([r3(x * (0.95 - k * 0.03)), r3(y), r3(-2.4 - d - k * 0.11)]);
    nodes.push(hull(pts, ['stone', 'stone-dark', 'stone-light'][(k + seed) % 3]));
    // a hull is drawn only: these stop you and a shot, so nobody stands inside the rock
    const [low, high] = [r3(y0), r3(y1 - (y1 - y0) * 0.1)];
    for (const [half, front] of [[bedW * 0.9, -0.15], [bedW * 0.55, 0.15]])
      nodes.push({ type: 'box', pos: [r3(shift), low, r3((front - 2.4) / 2 - off)], size: [r3(half * 2), r3(high - low), r3(front + 2.4)], color: 'stone', invisible: true, stopsShots: true });
    off = top + 0.12 + rnd() * 0.2;
    y0 = y1 - 0.12 - rnd() * 0.2;
  });
  return piece(id, 'Rock face', ['nature'], ROCK, nodes);
}
const rockFaces = () => [
  rockFace('rock-face-low-1', 271, 2.6, [0.55, 0.45], 2.2),
  rockFace('rock-face-low-2', 277, 2.6, [0.4, 0.6], 2.8),
  rockFace('rock-face-mid-1', 281, 5, [0.35, 0.3, 0.35], 2.4),
  rockFace('rock-face-mid-2', 283, 5, [0.3, 0.4, 0.3], 2.9),
  rockFace('rock-face-tall-1', 293, 8, [0.25, 0.2, 0.3, 0.25], 2.6),
  rockFace('rock-face-tall-2', 307, 8, [0.3, 0.25, 0.2, 0.25], 3.1),
];

// ---- designed clumps: small set groups of the pieces above, each with a job in play ----
//
// A clump is not instanced itself: each piece in it joins its own instanced mesh, so a wood
// of many clumps still costs one draw per kind of piece. Pieces sit a little sunk (SINK) so a
// clump on gently rolling ground doesn't leave a trunk hanging; the generator warns when a
// piece stands too far off the ground under it. Each clump fits in about 6 m round its origin.
const SINK = -0.12;
const at = (prefab, x, z, yaw = 0, scale = 1) => ({
  type: 'prefab', prefab, pos: [x, SINK, z], yaw, ...(scale !== 1 && { scale }),
});
const clump = (id, name, job, nodes) => ({
  formatVersion: 3, id, name, tags: ["nature"], nodes, // job: the clump's reason, kept in this script
});

const clumps = () => [
  clump('clump-pine-rock', 'Pines on a rock', 'Three pines round a big boulder: cover at the rock, open under the crowns.', [
    at('rock-boulder-large', 0, 0, 20),
    at('tree-pine-2', -3.2, 1.6, 0, 1.05),
    at('tree-pine-1', 2.6, 2.4, 140, 0.9),
    at('tree-pine-3', 1.2, -3.1, 260, 0.85),
    at('bush-juniper-1', -2.4, -1.9, 70),
    at('rock-boulder-small', 3.4, -0.6, 10),
  ]),
  clump('clump-pine-open', 'Open pines', 'Tall pines over ferns: easy to see past, little to stop a shot but the trunks.', [
    at('tree-pine-2', 0, 0, 30, 1.1),
    at('tree-pine-1', 3.8, 1.8, 200),
    at('tree-pine-3', -2.6, 3.4, 110, 0.95),
    at('fern-bed-1', 1.6, -1.8, 0),
    at('fern-bed-1', -3.0, -0.4, 140, 0.8),
    at('tree-sapling-pine', 4.4, -2.2, 50),
  ]),
  clump('clump-spruce-dense', 'Spruce knot', 'Spruces packed close: a dark roof of crowns and a knot of trunks to break contact behind.', [
    at('tree-spruce-1', 0, 0, 0, 1.1),
    at('tree-spruce-2', 2.3, 1.1, 90),
    at('tree-spruce-1', -1.8, 1.9, 200, 0.85),
    at('tree-spruce-2', 0.6, -2.4, 300, 1.15),
    at('tree-sapling-pine', -2.9, -1.4, 20, 1.2),
    at('tree-sapling-pine', 3.1, -1.6, 170),
  ]),
  clump('clump-birch-ferns', 'Birch stand', 'Pale birches over ferns: the grove you name, thin cover.', [
    at('tree-birch-1', 0, 0, 0, 1.05),
    at('tree-birch-2', 2.2, 1.6, 80),
    at('tree-birch-1', -1.9, 2.4, 190, 0.85),
    at('tree-birch-2', 1.0, -2.6, 250, 0.95),
    at('fern-bed-1', -1.2, -0.9, 30),
    at('fern-bed-1', 2.8, -1.0, 200, 0.9),
    at('rock-boulder-small', -3.0, 0.4, 60),
  ]),
  clump('clump-thicket-log', 'Thicket and log', 'Brambles round a fallen trunk: low hard cover with sight blocked over it.', [
    at('log-fallen-1', 0, 0, 10),
    at('bramble-thicket-1', -1.0, 2.0, 0),
    at('bramble-thicket-1', 2.6, -1.8, 160, 0.8),
    at('shrub-low-1', 4.4, 1.2, 40),
    at('tree-sapling-broadleaf', -4.6, -1.4, 0, 1.2),
  ]),
  clump('clump-edge', 'Wood edge', 'Saplings, junipers and shrubs where a wood thins into open ground.', [
    // denser toward the wood (+z), thinning out toward the open (−z)
    at('tree-sapling-pine', 0, 1.2, 0, 1.5),
    at('tree-sapling-broadleaf', 2.2, 2.4, 60, 1.3),
    at('bush-juniper-1', -1.8, 2.6, 0, 1.15),
    at('bush-juniper-2', 1.0, -0.4, 120),
    at('bush-juniper-1', 3.6, 0.6, 210, 0.85),
    at('shrub-low-1', -2.8, 0.2, 200, 1.1),
    at('tree-sapling-pine', -0.6, 3.8, 250, 1.1),
    at('shrub-low-1', 1.6, -2.6, 90, 0.75),
    at('tree-sapling-pine', -3.4, -2.4, 40, 0.8),
  ]),
  clump('clump-deadfall', 'Deadfall', 'A storm-felled tree, its roots up, dead wood round it: hard cover and a landmark.', [
    // the root plate faces −x; the dead trees stand off to its sides, not in front of it
    at('root-plate-1', 0, 0, 0),
    at('tree-dead-1', 1.6, 4.4, 40),
    at('stump-broken-1', 5.2, 2.6, 0),
    at('branch-pile-1', -2.8, -3.0, 70),
    at('tree-dead-2', 5.0, -3.0, 200),
  ]),
  clump('clump-oak-meadow', 'Meadow oak', 'A lone oak with a shrub at its foot: the tree a clearing is known by.', [
    at('tree-oak-1', 0, 0, 0, 1.1),
    at('shrub-low-1', 2.6, 1.4, 30),
    at('rock-boulder-small', -2.0, -1.8, 0),
    at('fern-bed-1', -1.6, 2.2, 90, 0.8),
  ]),
  clump('clump-rocks', 'Rock strip', 'Bedrock breaking the surface with boulders and a juniper: cover along a rim.', [
    at('rock-outcrop-slab', 0, 0, 0),
    at('rock-boulder-1', 3.6, 2.0, 70),
    at('rock-boulder-small', -3.6, 1.6, 0),
    at('bush-juniper-1', 2.4, -2.4, 160),
    at('rock-boulder-1', -3.2, -2.0, 220, 0.8),
  ]),
];

const prefabs = [
  boulder(), ...boulders(), ...outcrops(),
  ...pines(), ...spruces(), ...birches(), oak(), ...snags(), ...saplings(),
  ...junipers(), ferns(), fernClump(), brambles(), shrub(), ...clutter(),
  fallenTrunk(), rootPlate(), ...stumps(), branchPile(), wallDrystone(),
  ...rockFaces(),
  ...clumps(),
];
await writePrefabs(prefabs, { by: 'scripts/env-kit.mjs', dryRun: process.argv.includes('--dry') });
console.log(`env-kit: ${prefabs.map((p) => p.id).join(', ')}`);
