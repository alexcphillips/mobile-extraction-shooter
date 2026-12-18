// Helmet and headset models: every helmet built on our head from one kit (a shell with its
// rim cut per face, rails, front mounts, pouches, ear covers and cheek plates, a face
// plate), each helmet with its own look, and the headsets that fit under them all
// (docs/props.md → Helmets). Replaces only `model` in each item
// file. The reference build is `combat-helmet`; every other helmet is built to its bar.
//
//   node scripts/gear-helmets.mjs [--dry] [--only <id>]
//
// Check after a change: `node scripts/anim-check.mjs --fit --each` (nothing through or into
// it, worn alone), `--fit --kit helmet=<id>` (with the headset and mask), then
// `node scripts/anim-check.mjs --zones` (its hit zone is its outline), and look at it with
// `node scripts/item-shot.mjs <id>` and the body sheet. The JSON is the model once anyone
// edits it: run with --dry first, and if it says a file differs, fold the edit in here.
//
// The head (rest pose): the skull is 16 cm wide and 19 deep at the brow, its middle at
// z −0.03; the hair tops out at 1.762 and the brow at 1.69. A shell starts at the band,
// 1.69 (above the brow and the ears, so a headset's cups and a mask's brow bar fit under
// it), its sides about 4 cm off the skull, faceted 8-sided rings (flat faces to the
// front, back and sides). Detail stands proud of the shell by a few millimeters, never
// flush with it.
import { r5, v3, writeModel } from './gun-kit.mjs';

const item = (id) => new URL(`../content/items/${id}.json`, import.meta.url).pathname;
const only = process.argv.includes('--only')
  ? process.argv[process.argv.indexOf('--only') + 1]
  : null;

/** The head's middle front to back, where every shell is centered. */
const Z = -0.03;

/** A part list, dropping undefined keys and rounding numbers. */
function partList() {
  const parts = [];
  const add = (p) => {
    for (const k of Object.keys(p)) if (p[k] === undefined) delete p[k];
    if (p.pos) p.pos = v3(p.pos);
    if (p.size) p.size = v3(p.size);
    if (p.points) p.points = p.points.map(v3);
    if (p.rings) p.rings = p.rings.map((r) => r.map(r5));
    parts.push(p);
    return p;
  };
  return { parts, add };
}

/**
 * Where a shell's face is at a height, front to back: its ring there, worked out between
 * the rings around it. Returns [halfWidth, front z, back z].
 */
function faceAt(rings, y) {
  for (let i = 0; i + 1 < rings.length; i++) {
    const [y0, w0, d0, , dz0 = 0] = rings[i];
    const [y1, w1, d1, , dz1 = 0] = rings[i + 1];
    if (y < y0 || y > y1) continue;
    const t = (y - y0) / (y1 - y0);
    const w = w0 + (w1 - w0) * t;
    const d = d0 + (d1 - d0) * t;
    const dz = dz0 + (dz1 - dz0) * t;
    return [w / 2, Z + dz - d / 2, Z + dz + d / 2];
  }
  throw new Error(`no ring at ${y}`);
}

// ---------------------------------------------------------------- the kit

/** A shell's ring at a height, worked out between its rings: [y, w, d, 0, dz]. */
function ringAt(rings, y) {
  const [hw, front, back] = faceAt(rings, Math.max(y, rings[0][0]));
  return [y, hw * 2, back - front, 0, (front + back) / 2 - Z];
}

/**
 * A ring's corner i of 8 (loftRing's order: i = 0 at 22.5° from +x toward +z, so 1 and 2
 * are the back face's corners, 5 and 6 the front's), pushed out by `out` meters.
 */
function corner(ring, i, out = 0) {
  const [y, w, d, , dz] = ring;
  const k = 1 / Math.cos(Math.PI / 8);
  const a = ((i + 0.5) / 8) * Math.PI * 2;
  return [Math.cos(a) * (w / 2 + out) * k, y, Z + dz + Math.sin(a) * (d / 2 + out) * k];
}

/**
 * The shell, faceted rings rim to crown, with its edge cut: `cut` gives the rim's height
 * at each of the 8 corners (high over the ears, low at the brow and the nape on a
 * high-cut). The dome is one loft down to the highest corner; below it each face hangs as
 * a plate to its corners' heights. A band stands a little proud all round the rim, so the
 * edge reads as a thick shell rather than a bowl.
 */
function cutShell(add, rings, cut, colors, { plate = 0.012, band = 0.011, proud = 0.005 } = {}) {
  const [color, rimColor] = colors;
  const top = Math.max(...cut);
  add({
    type: 'loft',
    name: 'shell',
    pos: [0, 0, Z],
    sides: 8,
    rings: [ringAt(rings, top), ...rings.filter((r) => r[0] > top + 0.001)],
    color,
  });
  const at = (i, y, out = 0) => corner(ringAt(rings, y), i, out);
  for (let i = 0; i < 8; i++) {
    const j = (i + 1) % 8;
    const [yi, yj] = [cut[i], cut[j]];
    if (Math.max(yi, yj) < top - 0.001)
      add({
        type: 'hull',
        name: `shell skirt ${i + 1}`,
        pos: [0, 0, 0],
        points: [
          at(i, top),
          at(j, top),
          at(i, yi),
          at(j, yj),
          at(i, top, -plate),
          at(j, top, -plate),
          at(i, yi, -plate),
          at(j, yj, -plate),
        ],
        color,
      });
    add({
      type: 'hull',
      name: `rim ${i + 1}`,
      pos: [0, 0, 0],
      points: [
        at(i, yi - 0.002, proud),
        at(j, yj - 0.002, proud),
        at(i, yi + band, proud),
        at(j, yj + band, proud),
        at(i, yi - 0.002, -plate * 0.6),
        at(j, yj - 0.002, -plate * 0.6),
        at(i, yi + band, -plate * 0.6),
        at(j, yj + band, -plate * 0.6),
      ],
      color: rimColor,
    });
  }
}

/**
 * A side rail (an accessory rail along the shell's side face, above the ear): a bar with
 * its slots and the two bolts that hold it, leaning with the face.
 */
function sideRail(add, rings, side, { y = 1.712, from = -0.105, to = 0.035 } = {}, colors) {
  const [rail, dark, bolt] = colors;
  const [hw, f, b] = faceAt(rings, y);
  // on the side face only: its corners are 0.414 of the way from the middle to front and back
  const mid0 = (f + b) / 2;
  const half = ((b - f) / 2) * Math.tan(Math.PI / 8) - 0.004;
  from = Math.max(from, mid0 - half);
  to = Math.min(to, mid0 + half);
  const x = side * (hw + 0.008);
  const len = to - from;
  const mid = (from + to) / 2;
  const tag = side < 0 ? 'L' : 'R';
  // A notched accessory rail: a darker base on the shell, raised teeth on it with gaps
  // between, so the notches read as cut into it. The teeth's outer face is the rail's.
  const h = 0.03;
  add({
    type: 'box',
    name: `rail ${tag}`,
    pos: [x - side * 0.002, y, mid],
    size: [0.01, h, len],
    color: dark,
  });
  const teeth = 5;
  const gap = 0.007;
  const tooth = (len - gap * (teeth - 1)) / teeth;
  for (let i = 0; i < teeth; i++) {
    const z = from + tooth / 2 + i * (tooth + gap);
    add({
      type: 'box',
      name: `rail ${tag} tooth ${i + 1}`,
      pos: [x, y, z],
      size: [0.014, h, tooth],
      color: rail,
    });
  }
  // a bolt through each end tooth, proud of it
  for (const z of [from + tooth / 2, to - tooth / 2])
    add({
      type: 'cylinder',
      name: `rail ${tag} bolt`,
      pos: [x + side * 0.008, y, z],
      radius: 0.0055,
      height: 0.004,
      sides: 6,
      roll: 90,
      color: bolt,
    });
}

/**
 * The front mount for night vision: a shroud plate on the brow, leaning with the shell's
 * front, its slot and the two screws that hold it.
 */
function shroud(
  add,
  rings,
  colors,
  { bottom = 1.698, top = 1.758, wBottom = 0.096, wTop = 0.076 } = {},
) {
  const [plate, dark, bolt] = colors;
  const [, fb] = faceAt(rings, bottom);
  const [, ft] = faceAt(rings, top);
  const t = 0.014;
  add({
    type: 'hull',
    name: 'shroud',
    pos: [0, 0, 0],
    points: [
      [-wBottom / 2, bottom, fb + 0.002],
      [wBottom / 2, bottom, fb + 0.002],
      [-wTop / 2, top, ft + 0.002],
      [wTop / 2, top, ft + 0.002],
      [-wBottom / 2 + 0.004, bottom + 0.003, fb - t],
      [wBottom / 2 - 0.004, bottom + 0.003, fb - t],
      [-wTop / 2 + 0.004, top - 0.003, ft - t],
      [wTop / 2 - 0.004, top - 0.003, ft - t],
    ],
    color: plate,
  });
  // Where the plate's face is at a height, and how it leans.
  const faceZ = (y) => fb + ((ft - fb) * (y - bottom)) / (top - bottom) - t;
  const lean = -Math.atan2(ft - fb, top - bottom) * (180 / Math.PI);
  // A dark window framed by the plate, then the bracket the mount drops onto standing out
  // of it, with its slot; a tab over the top.
  const yw = bottom + (top - bottom) * 0.48;
  add({
    type: 'box',
    name: 'shroud window',
    pos: [0, yw, faceZ(yw) - 0.001],
    size: [wTop - 0.022, (top - bottom) * 0.56, 0.004],
    pitch: lean,
    color: dark,
  });
  const yb = bottom + (top - bottom) * 0.42;
  add({
    type: 'box',
    name: 'shroud bracket',
    pos: [0, yb, faceZ(yb) - 0.004],
    size: [0.03, 0.026, 0.008],
    pitch: lean,
    color: plate,
  });
  add({
    type: 'box',
    name: 'shroud slot',
    pos: [0, yb - 0.002, faceZ(yb) - 0.008],
    size: [0.014, 0.012, 0.003],
    pitch: lean,
    color: dark,
  });
  add({
    type: 'box',
    name: 'shroud tab',
    pos: [0, top - 0.002, faceZ(top) + 0.002],
    size: [wTop * 0.5, 0.01, 0.01],
    pitch: lean,
    color: plate,
  });
  // four screws in the frame's corners
  for (const x of [-1, 1])
    for (const [y, w] of [
      [top - 0.01, wTop],
      [bottom + 0.01, wBottom],
    ])
      add({
        type: 'cylinder',
        name: 'shroud screw',
        pos: [x * (w / 2 - 0.009), y, faceZ(y) - 0.001],
        radius: 0.0045,
        height: 0.004,
        sides: 6,
        pitch: 90,
        color: bolt,
      });
}

/**
 * A pouch on the back of the shell (a counterweight or a battery pack), leaning with the
 * back face, with its flap.
 */
function rearPouch(add, rings, colors, { y = 1.735, w = 0.09, h = 0.048, d = 0.024 } = {}) {
  const [pouch, flap] = colors;
  const [, , b0] = faceAt(rings, y - h / 2);
  const [, , b1] = faceAt(rings, y + h / 2);
  const lean = Math.atan2(b1 - b0, h) * (180 / Math.PI);
  const back = (b0 + b1) / 2;
  add({
    type: 'box',
    name: 'rear pouch',
    pos: [0, y, back + d / 2 - 0.004],
    size: [w, h, d],
    pitch: lean,
    color: pouch,
  });
  add({
    type: 'box',
    name: 'rear pouch flap',
    pos: [0, y + h / 2 - 0.009, back + d - 0.002],
    size: [w + 0.004, 0.02, 0.006],
    pitch: lean,
    color: flap,
  });
  // two straps down over it, holding it to the shell
  for (const x of [-1, 1])
    add({
      type: 'box',
      name: 'rear pouch strap',
      pos: [x * w * 0.28, y - 0.004, back + d - 0.001],
      size: [0.012, h + 0.004, 0.004],
      pitch: lean,
      color: flap,
    });
}

/** A hook-and-loop patch lying on the shell's top facet, a little forward. */
function topPatch(add, rings, color, { w = 0.072, d = 0.062, dz = -0.012 } = {}) {
  const top = rings.at(-1);
  add({
    type: 'box',
    name: 'top patch',
    pos: [0, top[0] + 0.0025, Z + (top[4] ?? 0) + dz],
    size: [w, 0.005, d],
    color,
  });
}

/** A patch on a side facet, low on the dome behind the rail. */
function sidePatch(add, rings, side, color, { y = 1.77, z = 0.0, w = 0.05, h = 0.034 } = {}) {
  const [hw0] = faceAt(rings, y - h / 2);
  const [hw1] = faceAt(rings, y + h / 2);
  const lean = Math.atan2(hw0 - hw1, h) * (180 / Math.PI);
  add({
    type: 'box',
    name: `side patch ${side < 0 ? 'L' : 'R'}`,
    pos: [side * ((hw0 + hw1) / 2 + 0.002), y, z],
    size: [0.005, h, w],
    roll: side * lean,
    color,
  });
}

/** A dial on the back face (the fit dial of a light shell), turned to face out. */
function dial(add, rings, colors, { y = 1.705, r = 0.016 } = {}) {
  const [body, dark] = colors;
  const [, , back] = faceAt(rings, y);
  add({
    type: 'cylinder',
    name: 'dial',
    pos: [0, y, back + 0.006],
    radius: r,
    height: 0.014,
    sides: 8,
    pitch: 90,
    color: body,
  });
  add({
    type: 'box',
    name: 'dial grip',
    pos: [0, y, back + 0.0135],
    size: [r * 1.3, 0.005, 0.003],
    color: dark,
  });
}

/** A pivot boss on a side face, where a riot shield's arms turn: a disc and its bolt. */
function pivot(add, rings, side, colors, { y = 1.718, z = -0.036, r = 0.022 } = {}) {
  const [body, bolt] = colors;
  const [hw] = faceAt(rings, y);
  const tag = side < 0 ? 'L' : 'R';
  add({
    type: 'cylinder',
    name: `pivot ${tag}`,
    pos: [side * (hw + 0.005), y, z],
    radius: r,
    height: 0.012,
    sides: 8,
    roll: 90,
    color: body,
  });
  add({
    type: 'cylinder',
    name: `pivot ${tag} bolt`,
    pos: [side * (hw + 0.0125), y, z],
    radius: r * 0.4,
    height: 0.004,
    sides: 6,
    roll: 90,
    color: bolt,
  });
}

/** A padded curtain hanging from the back rim over the nape, flaring out a little. */
function neckGuard(add, rings, color, { top = 1.672, bottom = 1.6, w = 0.17 } = {}) {
  const [, , b] = faceAt(rings, top);
  const t = 0.02;
  add({
    type: 'hull',
    name: 'neck guard',
    pos: [0, 0, 0],
    points: [
      [-w / 2, top, b - 0.006],
      [w / 2, top, b - 0.006],
      [-w / 2, top, b - 0.006 - t],
      [w / 2, top, b - 0.006 - t],
      [-w / 2 + 0.01, bottom, b + 0.02],
      [w / 2 - 0.01, bottom, b + 0.02],
      [-w / 2 + 0.01, bottom, b + 0.02 - t],
      [w / 2 - 0.01, bottom, b + 0.02 - t],
    ],
    color,
  });
}

/** An ear dome built into a full-cut shell's side (an electronic ear defender). */
function earDome(add, rings, side, colors, { y = 1.636, z = -0.016, r = 0.037 } = {}) {
  const [body, cap] = colors;
  const [hw] = faceAt(rings, y);
  const tag = side < 0 ? 'L' : 'R';
  add({
    type: 'cylinder',
    name: `ear dome ${tag}`,
    pos: [side * (hw + 0.008), y, z],
    radius: r,
    radiusTop: r * 0.82,
    height: 0.022,
    sides: 8,
    roll: side * 90,
    color: body,
  });
  add({
    type: 'cylinder',
    name: `ear dome ${tag} cap`,
    pos: [side * (hw + 0.021), y, z],
    radius: r * 0.5,
    height: 0.006,
    sides: 8,
    roll: side * 90,
    color: cap,
  });
}

/**
 * A cheek plate hanging from the rim in front of the ear, between a headset's cup and a
 * mask's strap, angled in toward the jaw at its foot, with its two bolts.
 */
function cheekPlate(
  add,
  side,
  colors,
  { top = 1.708, bottom = 1.6, front = -0.112, back = -0.064 } = {},
) {
  const [plate, bolt] = colors;
  const tag = side < 0 ? 'L' : 'R';
  const x = (v) => side * v;
  add({
    type: 'hull',
    name: `cheek plate ${tag}`,
    pos: [0, 0, 0],
    points: [
      [x(0.136), top, front],
      [x(0.136), top, back],
      [x(0.124), top, front],
      [x(0.124), top, back],
      [x(0.121), bottom, front + 0.006],
      [x(0.121), bottom, back - 0.004],
      [x(0.111), bottom, front + 0.006],
      [x(0.111), bottom, back - 0.004],
    ],
    color: plate,
  });
  for (const [y, z] of [
    [top - 0.014, (front + back) / 2],
    [bottom + 0.016, (front + back) / 2],
  ])
    add({
      type: 'cylinder',
      name: `cheek plate ${tag} bolt`,
      pos: [x(0.1365 - ((top - y) / (top - bottom)) * 0.015), y, z],
      radius: 0.0045,
      height: 0.004,
      sides: 6,
      roll: 90,
      color: bolt,
    });
}

/**
 * A face plate hung from the brow rim: a front plate with its vision slit and two wings
 * turned back to the shell's sides, held at the top corners by hinge bolts.
 */
function facePlate(add, colors, { top = 1.692, bottom = 1.584, slitY = 1.655 } = {}) {
  const [plate, slit, bolt] = colors;
  const t = 0.013;
  // the front: outer face leaning back a little toward its foot
  const zt = -0.174;
  const zb = -0.163;
  add({
    type: 'hull',
    name: 'face plate',
    pos: [0, 0, 0],
    points: [
      [-0.062, top, zt],
      [0.062, top, zt],
      [-0.062, top, zt + t],
      [0.062, top, zt + t],
      [-0.05, bottom, zb],
      [0.05, bottom, zb],
      [-0.05, bottom, zb + t],
      [0.05, bottom, zb + t],
    ],
    color: plate,
  });
  for (const side of [-1, 1]) {
    const x = (v) => side * v;
    add({
      type: 'hull',
      name: `face plate wing ${side < 0 ? 'L' : 'R'}`,
      pos: [0, 0, 0],
      points: [
        [x(0.06), top, zt],
        [x(0.06), top, zt + t],
        [x(0.119), top, -0.088],
        [x(0.107), top, -0.084],
        [x(0.048), bottom, zb],
        [x(0.048), bottom, zb + t],
        [x(0.108), bottom + 0.012, -0.094],
        [x(0.097), bottom + 0.012, -0.09],
      ],
      color: plate,
    });
    add({
      type: 'cylinder',
      name: 'face plate hinge',
      pos: [x(0.05), top - 0.012, zt - 0.002],
      radius: 0.006,
      height: 0.005,
      sides: 6,
      pitch: 90,
      color: bolt,
    });
  }
  const f = zt + ((zb - zt) * (top - slitY)) / (top - bottom);
  add({
    type: 'box',
    name: 'vision slit',
    pos: [0, slitY, f - 0.0015],
    size: [0.112, 0.014, 0.004],
    pitch: -Math.atan2(zb - zt, top - bottom) * (180 / Math.PI),
    color: slit,
  });
}

/** An elastic band round the dome (a steel pot's), a few millimeters proud of its faces. */
function domeBand(add, rings, color, { y = 1.742, h = 0.013, proud = 0.005 } = {}) {
  const ring = (yy) => {
    const [, w, d, , dz] = ringAt(rings, yy);
    return [yy, w + proud * 2, d + proud * 2, 0, dz];
  };
  add({
    type: 'loft',
    name: 'dome band',
    pos: [0, 0, Z],
    sides: 8,
    rings: [ring(y), ring(y + h)],
    color,
  });
}

/** Two bolts on a side face (a chin strap's bales, a rail's mounts). */
function sideBolts(add, rings, side, color, { y = 1.704, zs = [-0.05, -0.005] } = {}) {
  const [hw] = faceAt(rings, y);
  for (const z of zs)
    add({
      type: 'cylinder',
      name: `bolt ${side < 0 ? 'L' : 'R'}`,
      pos: [side * (hw + 0.002), y, z],
      radius: 0.005,
      height: 0.005,
      sides: 6,
      roll: 90,
      color,
    });
}

/**
 * An ear cover on a full-cut's side face: a plate from below the ear up onto the shell,
 * reaching forward over the side's sloping edge, so a shell cut at the brow for a visor
 * still covers the ear. Its bolts at the top and bottom.
 */
function earCover(
  add,
  rings,
  side,
  colors,
  { top = 1.7, bottom = 1.592, front = -0.08, back = 0.026 } = {},
) {
  const [plate, bolt] = colors;
  const tag = side < 0 ? 'L' : 'R';
  const [hwT] = faceAt(rings, top);
  const [hwB] = faceAt(rings, Math.max(bottom, rings[0][0]));
  const x = (v) => side * v;
  const t = 0.012;
  add({
    type: 'hull',
    name: `ear cover ${tag}`,
    pos: [0, 0, 0],
    points: [
      [x(hwT + 0.004), top, front + 0.012],
      [x(hwT + 0.004), top, back - 0.008],
      [x(hwT + 0.004 - t), top, front + 0.012],
      [x(hwT + 0.004 - t), top, back - 0.008],
      [x(hwB + 0.006), bottom, front],
      [x(hwB + 0.006), bottom, back],
      [x(hwB + 0.006 - t), bottom, front],
      [x(hwB + 0.006 - t), bottom, back],
    ],
    color: plate,
  });
  for (const y of [top - 0.016, bottom + 0.016]) {
    const [hw] = faceAt(rings, y);
    add({
      type: 'cylinder',
      name: `ear cover ${tag} bolt`,
      pos: [x(hw + 0.0065), y, (front + back) / 2],
      radius: 0.005,
      height: 0.004,
      sides: 6,
      roll: 90,
      color: bolt,
    });
  }
}

/**
 * Every helmet's size, after it's built: in toward the head across and front to back, and
 * lower above the brow, so a shell sits about 2 cm off the skull and 4 cm over the hair
 * (built bigger, they read as a mushroom on our head). Below the brow it eases off to none
 * by the ears, which a full-cut's sides must clear. Positions, points, rings and sizes all
 * go through it, so the kit can be laid out at any size.
 */
const SX = 0.86;
const SZ = 0.88;
const SY = 0.75;
const BROW = 1.69;
const ease = (y) => Math.min(1, Math.max(0, (y - 1.6) / (BROW - 1.6)));
const sxAt = (y) => 1 - (1 - SX) * ease(y);
const szAt = (y) => 1 - (1 - SZ) * ease(y);
const yOf = (y) => (y > BROW ? BROW + (y - BROW) * SY : y);
const pt = ([x, y, z]) => [x * sxAt(y), yOf(y), Z + (z - Z) * szAt(y)];
function trim(parts) {
  for (const p of parts) {
    const y = p.pos[1];
    if (p.points)
      p.points = p.points.map((q) =>
        pt([q[0] + p.pos[0], q[1] + p.pos[1], q[2] + p.pos[2]]).map((v, k) => v - pt(p.pos)[k]),
      );
    if (p.rings)
      p.rings = p.rings.map(([ry, w, d, o, dz = 0]) => {
        const yy = ry + p.pos[1];
        return [yOf(yy) - p.pos[1], w * sxAt(yy), d * szAt(yy), o, dz * szAt(yy)];
      });
    if (p.size)
      p.size = v3([
        p.size[0] * sxAt(y),
        p.size[1] * (y > BROW ? (1 + SY) / 2 : 1),
        p.size[2] * szAt(y),
      ]);
    if (p.radius) p.radius = r5(p.radius * szAt(y));
    if (p.radiusTop) p.radiusTop = r5(p.radiusTop * szAt(y));
    p.pos = v3(pt(p.pos));
    if (p.points) p.points = p.points.map(v3);
    if (p.rings) p.rings = p.rings.map((r) => r.map(r5));
  }
  return parts;
}

// ---------------------------------------------------------------- the helmets

/**
 * The reference build: a high-cut ballistic shell, faceted planes like the look target's,
 * a thick rim, accessory rails over the ears, the night-vision shroud on the brow, a
 * counterweight pouch on the back and hook-and-loop patches.
 */
function combatHelmet() {
  const { parts, add } = partList();
  // one gray shell with darker, warmer hardware, like the look target: no colored patches
  const c = {
    shell: '#5d6266',
    rim: '#3d4245',
    rail: '#55534d',
    dark: '#232527',
    metal: '#8a8f92',
    mount: '#5f5c55',
    pouch: '#4a4e51',
    flap: '#404447',
  };
  // y, width, depth (face to face), 0, z offset: the brow plane stands near upright, the
  // widest just over the ears, the dome rounding over to a small crown.
  const rings = [
    [1.678, 0.222, 0.262, 0, -0.004],
    [1.725, 0.232, 0.272, 0, -0.002],
    [1.764, 0.226, 0.266, 0, 0],
    [1.794, 0.204, 0.244, 0, 0.002],
    [1.818, 0.166, 0.206, 0, 0.003],
    [1.835, 0.11, 0.142, 0, 0.003],
    [1.843, 0.056, 0.072, 0, 0.003],
  ];
  // the rim's height at each corner: the brow (5, 6) and nape (1, 2) low, cut high over
  // the ears (0, 3, 4, 7)
  const cut = [1.716, 1.684, 1.684, 1.716, 1.712, 1.69, 1.69, 1.712];
  cutShell(add, rings, cut, [c.shell, c.rim]);
  for (const side of [-1, 1]) sideRail(add, rings, side, { y: 1.738 }, [c.rail, c.dark, c.metal]);
  shroud(add, rings, [c.mount, c.dark, c.metal]);
  rearPouch(add, rings, [c.pouch, c.flap]);
  topPatch(add, rings, c.flap);
  for (const side of [-1, 1]) sidePatch(add, rings, side, c.flap);
  return parts;
}

/** Ridge: a light bump shell, low and high-cut, vent slots along its sides, a fit dial. */
function bumpHelmet() {
  const { parts, add } = partList();
  const c = {
    shell: '#2d2f31',
    rim: '#1d1f20',
    dark: '#141516',
    clip: '#3a3c3e',
    metal: '#7d8285',
  };
  const rings = [
    [1.68, 0.218, 0.258, 0, -0.004],
    [1.72, 0.226, 0.266, 0, -0.002],
    [1.756, 0.218, 0.258, 0, 0],
    [1.786, 0.204, 0.242, 0, 0.002],
    [1.808, 0.168, 0.206, 0, 0.003],
    [1.822, 0.108, 0.138, 0, 0.003],
    [1.828, 0.054, 0.07, 0, 0.003],
  ];
  cutShell(add, rings, [1.724, 1.69, 1.69, 1.724, 1.72, 1.692, 1.692, 1.72], [c.shell, c.rim], {
    band: 0.008,
    proud: 0.003,
    plate: 0.009,
  });
  for (const side of [-1, 1])
    for (const [i, z] of [-0.062, -0.034, -0.006].entries())
      sidePatch(add, rings, side, c.dark, { y: 1.764 - i * 0.002, z, w: 0.018, h: 0.03 });
  shroud(add, rings, [c.clip, c.dark, c.metal], {
    bottom: 1.702,
    top: 1.732,
    wBottom: 0.05,
    wTop: 0.044,
  });
  dial(add, rings, [c.clip, c.dark]);
  return parts;
}

/**
 * Patrol: a round riot shell, mid-cut over a headset, pivot bosses for a shield's arms,
 * a thick brow lip and a padded neck curtain.
 */
function riotHelmet() {
  const { parts, add } = partList();
  const c = {
    shell: '#1f2a3a',
    rim: '#141b26',
    pivot: '#2b3546',
    metal: '#7d8590',
    guard: '#181d24',
  };
  const rings = [
    [1.66, 0.236, 0.276, 0, 0],
    [1.71, 0.246, 0.288, 0, 0],
    [1.755, 0.242, 0.284, 0, 0.002],
    [1.79, 0.22, 0.262, 0, 0.003],
    [1.816, 0.18, 0.222, 0, 0.004],
    [1.834, 0.12, 0.152, 0, 0.004],
    [1.842, 0.06, 0.078, 0, 0.004],
  ];
  cutShell(add, rings, [1.704, 1.668, 1.668, 1.704, 1.702, 1.69, 1.69, 1.702], [c.shell, c.rim], {
    band: 0.015,
    proud: 0.007,
  });
  for (const side of [-1, 1]) pivot(add, rings, side, [c.pivot, c.metal]);
  neckGuard(add, rings, c.guard);
  return parts;
}

/** Scout: the lightest high-cut, cut highest over the ears, short rails, a small weight. */
function scoutHighCut() {
  const { parts, add } = partList();
  const c = {
    shell: '#57563f',
    rim: '#3b3a2c',
    rail: '#3e3f3b',
    dark: '#1f2021',
    metal: '#86897f',
    pouch: '#4b4a37',
    flap: '#424131',
  };
  const rings = [
    [1.68, 0.224, 0.264, 0, -0.004],
    [1.722, 0.234, 0.274, 0, -0.002],
    [1.758, 0.228, 0.268, 0, 0],
    [1.787, 0.206, 0.246, 0, 0.002],
    [1.809, 0.166, 0.206, 0, 0.003],
    [1.823, 0.11, 0.142, 0, 0.003],
    [1.83, 0.056, 0.072, 0, 0.003],
  ];
  cutShell(add, rings, [1.742, 1.686, 1.686, 1.742, 1.736, 1.69, 1.69, 1.736], [c.shell, c.rim], {
    band: 0.009,
  });
  for (const side of [-1, 1])
    sideRail(add, rings, side, { y: 1.756, from: -0.082, to: 0.018 }, [c.rail, c.dark, c.metal]);
  shroud(add, rings, [c.rail, c.dark, c.metal], {
    bottom: 1.7,
    top: 1.742,
    wBottom: 0.07,
    wTop: 0.056,
  });
  rearPouch(add, rings, [c.pouch, c.flap], { y: 1.73, w: 0.068, h: 0.036, d: 0.018 });
  return parts;
}

/**
 * Trench: a steel pot, tall and round with a rolled lip a little flared, an elastic band
 * round the dome, chin-strap bales and a strap-on night-vision bracket.
 */
function steelHelmet() {
  const { parts, add } = partList();
  const c = {
    shell: '#56603f',
    rim: '#454d33',
    band: '#2f3428',
    metal: '#6f7468',
    mount: '#3a3d38',
    dark: '#1b1c1a',
  };
  const rings = [
    [1.68, 0.254, 0.294, 0, 0],
    [1.698, 0.242, 0.282, 0, 0],
    [1.74, 0.24, 0.28, 0, 0.002],
    [1.78, 0.224, 0.264, 0, 0.004],
    [1.808, 0.188, 0.228, 0, 0.005],
    [1.828, 0.13, 0.162, 0, 0.005],
    [1.837, 0.064, 0.082, 0, 0.005],
  ];
  cutShell(add, rings, [1.702, 1.682, 1.682, 1.702, 1.702, 1.69, 1.69, 1.702], [c.shell, c.rim], {
    band: 0.007,
    proud: 0.006,
  });
  domeBand(add, rings, c.band);
  for (const side of [-1, 1]) sideBolts(add, rings, side, c.metal, { y: 1.716, zs: [-0.03] });
  shroud(add, rings, [c.mount, c.dark, c.metal], {
    bottom: 1.71,
    top: 1.74,
    wBottom: 0.06,
    wTop: 0.054,
  });
  return parts;
}

/**
 * Sentry: a sealed full-cut, the shell down over the ears behind ear covers with ear
 * defenders built in, a short rail above each and a plain brow for a visor.
 */
function sentrySealed() {
  const { parts, add } = partList();
  const c = {
    shell: '#3d4a5a',
    rim: '#2a3440',
    dome: '#2b3540',
    cap: '#1c232b',
    rail: '#333d49',
    dark: '#161b21',
    metal: '#7d8794',
  };
  const rings = [
    [1.598, 0.238, 0.282, 0, 0.004],
    [1.66, 0.246, 0.29, 0, 0.002],
    [1.72, 0.252, 0.294, 0, 0],
    [1.765, 0.242, 0.284, 0, 0.002],
    [1.795, 0.216, 0.258, 0, 0.003],
    [1.818, 0.174, 0.214, 0, 0.003],
    [1.834, 0.116, 0.148, 0, 0.003],
    [1.842, 0.058, 0.076, 0, 0.003],
  ];
  cutShell(add, rings, [1.6, 1.622, 1.622, 1.6, 1.69, 1.69, 1.69, 1.69], [c.shell, c.rim]);
  for (const side of [-1, 1]) {
    earCover(add, rings, side, [c.shell, c.metal], { top: 1.684, bottom: 1.598 });
    earDome(add, rings, side, [c.dome, c.cap]);
    sideRail(add, rings, side, { y: 1.726, from: -0.07, to: 0.02 }, [c.rail, c.dark, c.metal]);
  }
  return parts;
}

/**
 * Crest: a high-cut whose crown sweeps back, the ear cut deep and long, long rails, a
 * wide shroud and a counterweight to balance it.
 */
function crestAth() {
  const { parts, add } = partList();
  const c = {
    shell: '#4e5357',
    rim: '#2c2e30',
    rail: '#1f2122',
    dark: '#141516',
    metal: '#7f8488',
    mount: '#2b2d2f',
    pouch: '#36393c',
    flap: '#2e3133',
  };
  const rings = [
    [1.68, 0.232, 0.272, 0, -0.008],
    [1.725, 0.244, 0.288, 0, -0.004],
    [1.765, 0.238, 0.286, 0, 0.002],
    [1.795, 0.214, 0.268, 0, 0.008],
    [1.817, 0.172, 0.226, 0, 0.013],
    [1.832, 0.112, 0.152, 0, 0.017],
    [1.84, 0.054, 0.074, 0, 0.019],
  ];
  cutShell(add, rings, [1.73, 1.68, 1.68, 1.73, 1.728, 1.69, 1.69, 1.728], [c.shell, c.rim]);
  for (const side of [-1, 1])
    sideRail(add, rings, side, { y: 1.744, from: -0.112, to: 0.04 }, [c.rail, c.dark, c.metal]);
  shroud(add, rings, [c.mount, c.dark, c.metal], {
    bottom: 1.7,
    top: 1.756,
    wBottom: 0.096,
    wTop: 0.07,
  });
  rearPouch(add, rings, [c.pouch, c.flap], { y: 1.738, w: 0.1, h: 0.05, d: 0.026 });
  return parts;
}

/**
 * Rampart: a thick, broad mid-cut with a heavy rim, bolted cheek plates in front of the
 * ears (between a headset's cups and a mask's straps) and a rail above each ear.
 */
function heavyHelmet() {
  const { parts, add } = partList();
  const c = {
    shell: '#3e4a3a',
    rim: '#2a3228',
    plate: '#354032',
    rail: '#2f362c',
    dark: '#151815',
    metal: '#788073',
    pouch: '#323b2f',
    flap: '#2b3229',
  };
  const rings = [
    [1.68, 0.25, 0.29, 0, 0],
    [1.725, 0.262, 0.302, 0, 0],
    [1.765, 0.256, 0.296, 0, 0.002],
    [1.797, 0.232, 0.272, 0, 0.003],
    [1.82, 0.19, 0.23, 0, 0.004],
    [1.836, 0.126, 0.16, 0, 0.004],
    [1.844, 0.064, 0.082, 0, 0.004],
  ];
  cutShell(add, rings, [1.708, 1.672, 1.672, 1.708, 1.708, 1.69, 1.69, 1.708], [c.shell, c.rim], {
    plate: 0.018,
    band: 0.016,
    proud: 0.008,
  });
  for (const side of [-1, 1]) {
    cheekPlate(add, side, [c.plate, c.metal]);
    sideRail(add, rings, side, { y: 1.732, from: -0.06, to: 0.04 }, [c.rail, c.dark, c.metal]);
  }
  rearPouch(add, rings, [c.pouch, c.flap], { y: 1.73, w: 0.1, h: 0.044, d: 0.022 });
  return parts;
}

/**
 * Basalt Mk II: one-piece full-cut armor in big flat facets, cut level with the brow for a
 * visor, broad bolted covers over the ears reaching forward toward the cheeks, a rail
 * above each and a rear plate.
 */
function basaltMk2() {
  const { parts, add } = partList();
  const c = {
    shell: '#45403a',
    rim: '#2f2b27',
    rail: '#38342f',
    dark: '#181614',
    metal: '#857e74',
    pouch: '#3a3631',
    flap: '#312e2a',
  };
  const rings = [
    [1.596, 0.238, 0.284, 0, 0.004],
    [1.7, 0.252, 0.296, 0, 0],
    [1.776, 0.238, 0.28, 0, 0.003],
    [1.816, 0.182, 0.224, 0, 0.004],
    [1.84, 0.092, 0.118, 0, 0.004],
  ];
  cutShell(add, rings, [1.622, 1.642, 1.642, 1.622, 1.69, 1.69, 1.69, 1.69], [c.shell, c.rim], {
    plate: 0.016,
    band: 0.013,
    proud: 0.006,
  });
  for (const side of [-1, 1]) {
    earCover(add, rings, side, [c.rim, c.metal], { top: 1.694, bottom: 1.584, front: -0.092 });
    sideRail(add, rings, side, { y: 1.716, from: -0.07, to: 0.03 }, [c.rail, c.dark, c.metal]);
  }
  rearPouch(add, rings, [c.pouch, c.flap], { y: 1.712, w: 0.11, h: 0.05, d: 0.018 });
  return parts;
}

/**
 * Citadel: a heavy full-cut with a face plate hung from the brow, a vision slit across
 * it, ears covered, a night-vision mount above the plate and a counterweight.
 */
function assaultHelmet() {
  const { parts, add } = partList();
  const c = {
    shell: '#4a5340',
    rim: '#33392c',
    plate: '#3d4436',
    slit: '#101211',
    metal: '#7c8178',
    mount: '#30352b',
    dark: '#151714',
    pouch: '#363d2f',
    flap: '#2e3428',
  };
  const rings = [
    [1.598, 0.24, 0.284, 0, 0.004],
    [1.66, 0.248, 0.292, 0, 0.002],
    [1.72, 0.254, 0.298, 0, 0],
    [1.765, 0.244, 0.288, 0, 0.002],
    [1.796, 0.218, 0.262, 0, 0.003],
    [1.82, 0.176, 0.216, 0, 0.004],
    [1.836, 0.118, 0.15, 0, 0.004],
    [1.844, 0.06, 0.078, 0, 0.004],
  ];
  cutShell(add, rings, [1.6, 1.62, 1.62, 1.6, 1.6, 1.69, 1.69, 1.6], [c.shell, c.rim], {
    plate: 0.016,
    band: 0.013,
    proud: 0.006,
  });
  facePlate(add, [c.plate, c.slit, c.metal]);
  shroud(add, rings, [c.mount, c.dark, c.metal], {
    bottom: 1.708,
    top: 1.756,
    wBottom: 0.078,
    wTop: 0.062,
  });
  for (const side of [-1, 1]) sideBolts(add, rings, side, c.metal, { y: 1.64, zs: [-0.045, 0.0] });
  rearPouch(add, rings, [c.pouch, c.flap], { y: 1.73, w: 0.096, h: 0.048, d: 0.024 });
  return parts;
}

// ---------------------------------------------------------------- the headsets

/**
 * A headset that fits under every helmet: six-sided cups on the ears, tipped with the jaw,
 * and a thin band lying on the hair, up the sides and over the crown, low enough that a
 * shell 2 cm off the skull clears it. Every headset shares it in its own colors; a boom
 * mic is the elite kind's.
 */
function headset({ cup, cap, band, mic }) {
  const { parts, add } = partList();
  // Electronic ear defenders (CS-4): 8-sided cups, a stepped outer cap with a rib across
  // it, held in yokes on a thin band over a pad. Nothing stands further out than the cap's
  // face (x ±0.152), so the head's outline is unchanged.
  for (const side of [-1, 1]) {
    const tag = side < 0 ? 'L' : 'R';
    add({
      name: `cup ${tag}`,
      type: 'cylinder',
      pos: [side * 0.122, 1.643, -0.008],
      radius: 0.044,
      radiusTop: 0.041,
      height: 0.04,
      sides: 8,
      color: cup,
      roll: side * 90,
      pitch: 22.5,
    });
    add({
      name: `cup cap ${tag}`,
      type: 'cylinder',
      pos: [side * 0.145, 1.643, -0.008],
      radius: 0.036,
      radiusTop: 0.03,
      height: 0.014,
      sides: 8,
      color: cap,
      roll: side * 90,
      pitch: 22.5,
    });
    // the rib across the cap, and the cup's buttons on its front edge
    add({
      name: `cup rib ${tag}`,
      type: 'box',
      pos: [side * 0.147, 1.643, -0.008],
      size: [0.01, 0.05, 0.012],
      color: cup,
    });
    if (side > 0)
      for (const y of [1.656, 1.636])
        add({
          name: 'cup button',
          type: 'box',
          pos: [0.13, y, -0.056],
          size: [0.012, 0.009, 0.008],
          color: cap,
        });
    // the yoke's hub on the cup's flat top, where the band comes in (the band on the old
    // headset's line, so nothing stands where a helmet's shell is)
    add({
      name: `yoke hub ${tag}`,
      type: 'box',
      pos: [side * 0.11, 1.684, -0.008],
      size: [0.016, 0.01, 0.03],
      color: band,
    });
    add({
      name: `band side ${tag}`,
      type: 'box',
      pos: [side * 0.091, 1.722, -0.008],
      size: [0.008, 0.08, 0.018],
      color: band,
      roll: side * 14,
    });
  }
  add({
    name: 'band top',
    type: 'box',
    pos: [0, 1.768, -0.008],
    size: [0.15, 0.008, 0.018],
    color: band,
  });
  add({
    name: 'band pad',
    type: 'box',
    pos: [0, 1.766, -0.008],
    size: [0.1, 0.008, 0.03],
    color: cap,
  });
  if (mic) {
    add({
      name: 'mic boom',
      type: 'box',
      pos: [-0.112, 1.618, -0.075],
      size: [0.008, 0.008, 0.08],
      yaw: -28,
      pitch: 14,
      color: band,
    });
    add({
      name: 'mic',
      type: 'box',
      pos: [-0.088, 1.6, -0.11],
      size: [0.018, 0.016, 0.02],
      color: mic,
    });
  }
  return parts;
}

// ---------------------------------------------------------------- the face shield

/**
 * Clearguard: a riot face shield, three tinted panels wrapping the face 3 cm off it from
 * over the helmet's brow rim to below the chin, a rubber edge round the top, and arms
 * running back outside every helmet's rails to pivots on the shell's sides. Fits every
 * helmet that takes a visor; its sides stop short of a heavy helmet's cheek plates.
 */
function clearguardVisor() {
  const { parts, add } = partList();
  const c = { mid: '#5f6f78', side: '#52616a', edge: '#262a2d', arm: '#3a3f43', metal: '#7d8590' };
  const top = 1.722;
  const bottom = 1.556;
  const t = 0.006;
  // [x, z] across the top and the foot: the middle panel, then the side's back edge
  const T = { mid: [0.056, -0.171], edge: [0.112, -0.13] };
  const B = { mid: [0.048, -0.163], edge: [0.088, -0.118] };
  const slab = (name, a, b, color) =>
    add({
      type: 'hull',
      name,
      pos: [0, 0, 0],
      points: [
        [a[0][0], top, a[0][1]],
        [a[1][0], top, a[1][1]],
        [a[0][0], top, a[0][1] + t],
        [a[1][0], top, a[1][1] + t],
        [b[0][0], bottom, b[0][1]],
        [b[1][0], bottom, b[1][1]],
        [b[0][0], bottom, b[0][1] + t],
        [b[1][0], bottom, b[1][1] + t],
      ],
      color,
    });
  slab('shield', [[-T.mid[0], T.mid[1]], T.mid], [[-B.mid[0], B.mid[1]], B.mid], c.mid);
  for (const side of [-1, 1]) {
    const tag = side < 0 ? 'L' : 'R';
    const m = (p) => [side * p[0], p[1]];
    slab(`shield ${tag}`, [m(T.mid), m(T.edge)], [m(B.mid), m(B.edge)], c.side);
    // the arm: from the shield's top corner back and out past the rails to its pivot
    add({
      type: 'hull',
      name: `arm ${tag}`,
      pos: [0, 0, 0],
      points: [
        [side * T.edge[0], top - 0.002, T.edge[1] + 0.004],
        [side * T.edge[0], top - 0.016, T.edge[1] + 0.004],
        [side * (T.edge[0] - 0.008), top - 0.002, T.edge[1] + 0.01],
        [side * (T.edge[0] - 0.008), top - 0.016, T.edge[1] + 0.01],
        [side * 0.141, 1.712, -0.03],
        [side * 0.141, 1.698, -0.03],
        [side * 0.133, 1.712, -0.03],
        [side * 0.133, 1.698, -0.03],
      ],
      color: c.arm,
    });
    add({
      type: 'cylinder',
      name: `pivot ${tag}`,
      pos: [side * 0.14, 1.705, -0.03],
      radius: 0.014,
      height: 0.008,
      sides: 8,
      roll: side * 90,
      color: c.arm,
    });
    add({
      type: 'cylinder',
      name: `pivot ${tag} bolt`,
      pos: [side * 0.145, 1.705, -0.03],
      radius: 0.006,
      height: 0.004,
      sides: 6,
      roll: side * 90,
      color: c.metal,
    });
  }
  // the rubber edge along the top, standing a little proud of the panels
  const e = 0.012;
  const edge = (name, a, b) =>
    add({
      type: 'hull',
      name,
      pos: [0, 0, 0],
      points: [
        [a[0], top + 0.003, a[1] - 0.002],
        [b[0], top + 0.003, b[1] - 0.002],
        [a[0], top + 0.003, a[1] + t + 0.002],
        [b[0], top + 0.003, b[1] + t + 0.002],
        [a[0], top - e, a[1] - 0.002],
        [b[0], top - e, b[1] - 0.002],
        [a[0], top - e, a[1] + t + 0.002],
        [b[0], top - e, b[1] + t + 0.002],
      ],
      color: c.edge,
    });
  edge('edge', [-T.mid[0], T.mid[1]], T.mid);
  for (const side of [-1, 1])
    edge(
      `edge ${side < 0 ? 'L' : 'R'}`,
      [side * T.mid[0], T.mid[1]],
      [side * T.edge[0], T.edge[1]],
    );
  return parts;
}

// --- Visors: a faceted mask (CS-4), to the look target's (docs/reference/character-target.png):
// big angled planes, a dark goggle band set back in its frames, a beak with a ridge.

/** A plate from its front face (four corners) pushed back along `back`: one hull. */
function slab(add, name, front, back, color) {
  add({
    type: 'hull',
    name,
    pos: [0, 0, 0],
    points: [...front, ...front.map(([x, y, z]) => [x + back[0], y + back[1], z + back[2]])],
    color,
  });
}

const lerp3 = (a, b, t) => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];
/** A point on a four-cornered face, u across (0→1 from corner 0 to 1) and v down (0→1 to 3, 2). */
const onQuad = (q, u, v) => lerp3(lerp3(q[0], q[1], u), lerp3(q[3], q[2], u), v);

/**
 * A frame round an opening: four bars between the outline `q` and the outline drawn in by
 * `inset` (a share of the way to the middle), and the lens behind it, set back so the frame
 * stands round it.
 */
function framedLens(add, name, q, colors, { inset = 0.2, depth = 0.016, back = [0, 0, 1] } = {}) {
  const [frame, lens] = colors;
  const mid = q.reduce((m, c) => [m[0] + c[0] / 4, m[1] + c[1] / 4, m[2] + c[2] / 4], [0, 0, 0]);
  const i = q.map((c) => lerp3(c, mid, inset));
  const b = back.map((v) => v * depth);
  for (let k = 0; k < 4; k++) {
    const n = (k + 1) % 4;
    slab(add, `${name} frame ${k + 1}`, [q[k], q[n], i[n], i[k]], b, frame);
  }
  const set = back.map((v) => v * 0.006);
  slab(
    add,
    `${name} lens`,
    i.map((c) => [c[0] + set[0], c[1] + set[1], c[2] + set[2]]),
    b.map((v) => v * 0.4),
    lens,
  );
}

/**
 * A faceted mask under the helmet's rim: a brow bar on the rim's line (1.69), eyes (two
 * goggles or one band), a beak of two planes meeting on a ridge, a chin plate and cheek
 * plates turned back toward the ear cups, held on by straps up under the helmet.
 */
function faceMask(
  add,
  c,
  { band = false, ridge = -0.164, side = -0.13, vents = 2, grill = 0, chin = 0.046 } = {},
) {
  const X = (sd, v) => sd * v;
  // brow bar: a shallow V along the rim's line
  slab(
    add,
    'brow bar',
    [
      [-0.086, 1.69, -0.126],
      [0.086, 1.69, -0.126],
      [0.086, 1.674, -0.128],
      [-0.086, 1.674, -0.128],
    ],
    [0, 0, 0.014],
    c.dark,
  );
  add({
    type: 'hull',
    name: 'brow bar nose',
    pos: [0, 0, 0],
    points: [
      [-0.03, 1.69, -0.126],
      [0.03, 1.69, -0.126],
      [-0.03, 1.674, -0.128],
      [0.03, 1.674, -0.128],
      [0, 1.689, -0.15],
      [0, 1.675, -0.152],
    ],
    color: c.dark,
  });
  // eyes
  if (band) {
    framedLens(
      add,
      'visor',
      [
        [-0.078, 1.672, -0.13],
        [0.078, 1.672, -0.13],
        [0.074, 1.643, -0.13],
        [-0.074, 1.643, -0.13],
      ].map(([x, y, z]) => [x, y, z - 0.024 * (1 - Math.abs(x) / 0.078)]),
      [c.frame, c.lens],
      { inset: 0.16 },
    );
  } else {
    for (const sd of [-1, 1]) {
      const tag = sd < 0 ? 'L' : 'R';
      const q = [
        [X(sd, 0.011), 1.673, -0.153],
        [X(sd, 0.076), 1.673, -0.134],
        [X(sd, 0.072), 1.641, -0.131],
        [X(sd, 0.016), 1.643, -0.15],
      ];
      framedLens(add, `goggle ${tag}`, sd < 0 ? [q[1], q[0], q[3], q[2]] : q, [c.frame, c.lens], {
        inset: 0.22,
      });
    }
    slab(
      add,
      'bridge',
      [
        [-0.013, 1.672, -0.155],
        [0.013, 1.672, -0.155],
        [0.016, 1.644, -0.152],
        [-0.016, 1.644, -0.152],
      ],
      [0, 0, 0.016],
      c.frame,
    );
  }
  // beak: two planes meeting on a ridge down the middle
  for (const sd of [-1, 1]) {
    const tag = sd < 0 ? 'L' : 'R';
    const q = [
      [0, 1.642, ridge],
      [X(sd, 0.074), 1.642, side],
      [X(sd, 0.052), 1.58, side + 0.004],
      [0, 1.584, ridge + 0.014],
    ];
    slab(add, `beak ${tag}`, q, [0, 0, 0.014], c.plate);
    // vents: dark slots angled down the plane
    for (let k = 0; k < vents; k++) {
      const v = 0.38 + k * 0.26;
      const a = onQuad(q, 0.36, v);
      const b = onQuad(q, 0.74, v + 0.06);
      const d = [0, -0.006, 0.0015];
      slab(
        add,
        `vent ${tag} ${k + 1}`,
        [
          a,
          b,
          [b[0] + d[0], b[1] + d[1], b[2] + d[2]],
          [a[0] + d[0], a[1] + d[1], a[2] + d[2]],
        ].map(([x, y, z]) => [x, y, z - 0.002]),
        [0, 0, 0.004],
        c.frame,
      );
    }
    // a grill across the beak's foot: dark bars lying on each plane, so they follow the V
    for (let k = 0; k < grill; k++) {
      const v = 0.62 + k * 0.13;
      const a = onQuad(q, 0.04, v);
      const b = onQuad(q, 0.62, v);
      const d = [0, -0.004, 0.001];
      slab(
        add,
        `grill ${tag} ${k + 1}`,
        [
          a,
          b,
          [b[0] + d[0], b[1] + d[1], b[2] + d[2]],
          [a[0] + d[0], a[1] + d[1], a[2] + d[2]],
        ].map(([x, y, z]) => [x, y, z - 0.003]),
        [0, 0, 0.005],
        c.frame,
      );
    }
    // cheek plates, turned back toward the ear cups (whose fronts are at z −0.054)
    const cq = [
      [X(sd, 0.074), 1.678, -0.128],
      [X(sd, 0.1), 1.676, -0.08],
      [X(sd, 0.094), 1.592, -0.084],
      [X(sd, 0.052), 1.576, -0.124],
    ];
    slab(add, `cheek ${tag}`, cq, [-sd * 0.012, 0, 0.004], c.dark);
    // the cheek's wing, running back along the jaw inside the ear cups' line (x 0.102), so
    // the mask guards the face from the side as far back as the old box mask did
    slab(
      add,
      `cheek wing ${tag}`,
      [
        [X(sd, 0.1), 1.676, -0.082],
        [X(sd, 0.092), 1.672, -0.044],
        [X(sd, 0.088), 1.598, -0.048],
        [X(sd, 0.094), 1.592, -0.086],
      ],
      [-sd * 0.01, 0, 0],
      c.dark,
    );
    const bp = onQuad(cq, 0.6, 0.35);
    add({
      type: 'cylinder',
      name: `cheek bolt ${tag}`,
      pos: [bp[0] + sd * 0.002, bp[1], bp[2] - 0.002],
      radius: 0.006,
      height: 0.004,
      sides: 6,
      roll: 90,
      yaw: sd * -56,
      color: c.bolt,
    });
    // strap up the cheek's back edge to just under the helmet's rim: no higher, and no
    // further back, where a full-cut's shell and ear covers come down round it
    slab(
      add,
      `strap ${tag}`,
      [
        [X(sd, 0.099), 1.694, -0.096],
        [X(sd, 0.099), 1.694, -0.082],
        [X(sd, 0.096), 1.64, -0.084],
        [X(sd, 0.096), 1.64, -0.098],
      ],
      [-sd * 0.006, 0, 0],
      c.strap,
    );
  }
  // chin plate, set back under the beak
  slab(
    add,
    'chin',
    [
      [-chin, 1.584, ridge + 0.02],
      [chin, 1.584, ridge + 0.02],
      [chin - 0.008, 1.545, -0.13],
      [-chin + 0.008, 1.545, -0.13],
    ],
    [0, 0, 0.014],
    c.dark,
  );
}

/** Heavy visor: the look target's mask, gray plates, two goggles, a vented beak. */
function heavyVisor() {
  const { parts, add } = partList();
  faceMask(add, {
    plate: '#5d6266',
    dark: '#4e5357',
    frame: '#2b2d2f',
    lens: '#141516',
    strap: '#3f4636',
    bolt: '#8a8f92',
  });
  return parts;
}

/** Anvil: a blunter, darker faceplate: one wide visor band, a flatter beak with a grill. */
function anvilFaceplate() {
  const { parts, add } = partList();
  faceMask(
    add,
    {
      plate: '#33363a',
      dark: '#2a2c2f',
      frame: '#1d1f21',
      lens: '#101112',
      strap: '#3f4636',
      bolt: '#6e7376',
    },
    { band: true, ridge: -0.158, side: -0.134, vents: 0, grill: 3, chin: 0.056 },
  );
  return parts;
}

/**
 * A ballistic face shield (CS-4b): thick smoked glass in three angled panels, framed all
 * round by a heavy rim with bolts at its corners, hung on armored hinge plates at the
 * helmet's sides. Heavier than the riot visor's clear sheet and rubber edge, so the two read
 * apart at range: the frame is what you see.
 */
function faceShield() {
  const { parts, add } = partList();
  const c = {
    glass: '#2c3a44',
    side: '#24313a',
    frame: '#2a2c2e',
    plate: '#3d4246',
    metal: '#7d8590',
  };
  // the top stands clear in front of every visor helmet's rim (fit-checked under each)
  const top = 1.706;
  const bottom = 1.566;
  const t = 0.012;
  // [x, z] across the top and the foot: the middle panel's corner, then the side's back edge
  const T = { mid: [0.054, -0.18], edge: [0.108, -0.138] };
  const B = { mid: [0.046, -0.172], edge: [0.086, -0.128] };
  const at = (p, y) => [p[0], y, p[1]];
  const panel = (name, a, b, color) =>
    add({
      type: 'hull',
      name,
      pos: [0, 0, 0],
      points: [
        at(a[0], top),
        at(a[1], top),
        [a[0][0], top, a[0][1] + t],
        [a[1][0], top, a[1][1] + t],
        at(b[0], bottom),
        at(b[1], bottom),
        [b[0][0], bottom, b[0][1] + t],
        [b[1][0], bottom, b[1][1] + t],
      ],
      color,
    });
  const L = (p) => [-p[0], p[1]];
  panel('glass', [L(T.mid), T.mid], [L(B.mid), B.mid], c.glass);
  for (const side of [-1, 1]) {
    const tag = side < 0 ? 'L' : 'R';
    const m = (p) => [side * p[0], p[1]];
    panel(`glass ${tag}`, [m(T.mid), m(T.edge)], [m(B.mid), m(B.edge)], c.side);
  }
  // the frame: a bar standing proud of the glass along each edge, top and foot per panel
  const f = 0.014;
  const bar = (name, a, b, y0, y1) =>
    add({
      type: 'hull',
      name,
      pos: [0, 0, 0],
      points: [
        [a[0], y0, a[1] - 0.004],
        [b[0], y0, b[1] - 0.004],
        [a[0], y0, a[1] + t + 0.002],
        [b[0], y0, b[1] + t + 0.002],
        [a[0], y1, a[1] - 0.004],
        [b[0], y1, b[1] - 0.004],
        [a[0], y1, a[1] + t + 0.002],
        [b[0], y1, b[1] + t + 0.002],
      ],
      color: c.frame,
    });
  bar('frame top', L(T.mid), T.mid, top + 0.002, top - f);
  bar('frame foot', L(B.mid), B.mid, bottom + f, bottom - 0.002);
  for (const side of [-1, 1]) {
    const tag = side < 0 ? 'L' : 'R';
    const m = (p) => [side * p[0], p[1]];
    bar(`frame top ${tag}`, m(T.mid), m(T.edge), top + 0.002, top - f);
    bar(`frame foot ${tag}`, m(B.mid), m(B.edge), bottom + f, bottom - 0.002);
    // the side edge: a post from top to foot at the panel's back
    add({
      type: 'hull',
      name: `frame side ${tag}`,
      pos: [0, 0, 0],
      points: [
        [side * T.edge[0], top + 0.002, T.edge[1] - 0.004],
        [side * (T.edge[0] - 0.012), top + 0.002, T.edge[1] - 0.012],
        [side * T.edge[0], top + 0.002, T.edge[1] + t],
        [side * (T.edge[0] - 0.012), top + 0.002, T.edge[1] - 0.012 + t],
        [side * B.edge[0], bottom - 0.002, B.edge[1] - 0.004],
        [side * (B.edge[0] - 0.012), bottom - 0.002, B.edge[1] - 0.012],
        [side * B.edge[0], bottom - 0.002, B.edge[1] + t],
        [side * (B.edge[0] - 0.012), bottom - 0.002, B.edge[1] - 0.012 + t],
      ],
      color: c.frame,
    });
    // bolts at the middle panel's corners, on the frame
    for (const [p, y] of [
      [T.mid, top - f / 2],
      [B.mid, bottom + f / 2],
    ])
      add({
        type: 'cylinder',
        name: `bolt ${tag} ${y > 1.65 ? 'top' : 'foot'}`,
        pos: [side * (p[0] - 0.008), y, p[1] - 0.006],
        radius: 0.0035,
        height: 0.004,
        sides: 6,
        pitch: 90,
        color: c.metal,
      });
    // the hinge plate: from the frame's top corner back along the helmet's side to its pivot
    add({
      type: 'hull',
      name: `hinge plate ${tag}`,
      pos: [0, 0, 0],
      points: [
        [side * T.edge[0], top + 0.002, T.edge[1] + 0.006],
        [side * T.edge[0], top - 0.024, T.edge[1] + 0.006],
        [side * (T.edge[0] - 0.01), top + 0.002, T.edge[1] + 0.014],
        [side * (T.edge[0] - 0.01), top - 0.024, T.edge[1] + 0.014],
        [side * 0.142, 1.716, -0.034],
        [side * 0.142, 1.692, -0.034],
        [side * 0.132, 1.716, -0.034],
        [side * 0.132, 1.692, -0.034],
      ],
      color: c.plate,
    });
    add({
      type: 'cylinder',
      name: `pivot ${tag}`,
      pos: [side * 0.141, 1.704, -0.032],
      radius: 0.017,
      height: 0.01,
      sides: 8,
      roll: side * 90,
      color: c.plate,
    });
    add({
      type: 'cylinder',
      name: `pivot ${tag} knob`,
      pos: [side * 0.148, 1.704, -0.032],
      radius: 0.008,
      height: 0.006,
      sides: 6,
      roll: side * 90,
      color: c.metal,
    });
  }
  return parts;
}

const MODELS = [
  { id: 'combat-helmet', build: combatHelmet },
  { id: 'bump-helmet', build: bumpHelmet },
  { id: 'riot-helmet', build: riotHelmet },
  { id: 'scout-high-cut', build: scoutHighCut },
  { id: 'steel-helmet', build: steelHelmet },
  { id: 'sentry-sealed', build: sentrySealed },
  { id: 'crest-ath-helmet', build: crestAth },
  { id: 'heavy-helmet', build: heavyHelmet },
  { id: 'basalt-mk2-helmet', build: basaltMk2 },
  { id: 'assault-helmet', build: assaultHelmet },
  { id: 'clearguard-riot-visor', build: clearguardVisor, raw: true },
  { id: 'face-shield', build: faceShield, raw: true },
  { id: 'heavy-visor', build: heavyVisor, raw: true },
  { id: 'anvil-faceplate', build: anvilFaceplate, raw: true },
  {
    id: 'tactical-headset',
    build: () => headset({ cup: '#5a6340', cap: '#2b2d2f', band: '#2b2d2f' }),
  },
  {
    id: 'basic-headset',
    build: () => headset({ cup: '#3a3d40', cap: '#1d1f21', band: '#1d1f21' }),
  },
  { id: 'echo-headset', build: () => headset({ cup: '#404245', cap: '#5c5f63', band: '#5c5f63' }) },
  {
    id: 'elite-headset',
    build: () => headset({ cup: '#a08c64', cap: '#1d1f21', band: '#1d1f21', mic: '#141516' }),
  },
  {
    id: 'phantom-headset',
    build: () => headset({ cup: '#292c25', cap: '#3b3f36', band: '#3b3f36', mic: '#141516' }),
  },
];

let changed = 0;
for (const { id, build, raw } of MODELS) {
  if (only && id !== only) continue;
  if (
    await writeModel(item(id), { parts: raw || id.endsWith('headset') ? build() : trim(build()) })
  )
    changed++;
}
console.log(
  `${changed} item file(s) ${process.argv.includes('--dry') ? 'would change' : 'written'}`,
);
