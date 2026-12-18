// Body armor and chest rig models (CH-3d): every armor and rig built on our body and inside
// its layer's room (skeleton-pose.ts → LAYER_BOXES), from one kit of plate bags,
// cummerbunds, straps and shoulder pads, each armor with its own look. Replaces only `model`
// in each item file; items that share a model (the plate carrier's family, every rig) get
// it in their own colors. It also writes the item editor's model for a new rig
// (templates.ts → RIG_MODEL).
//
//   node scripts/gear-armor.mjs [--dry] [--only <id>]
//
// Check after a change: `node scripts/anim-check.mjs --envelope` (every point inside its
// layer, 0.95–1.45 m), `--fit --each` (nothing through or into it), and the body sheet.
// The JSON is the model once anyone edits it: run with --dry first, and if it says a file
// differs, fold the edit in here before running it.
//
// The room (rest pose, chest joint at 1.28): front plates to z −0.17, back to +0.15, 15 cm
// out up by the armpits, the vertical edges rounded 5 cm (so a front face is about ±0.12
// wide at −0.163); a cummerbund 1.07–1.29, 18 cm out. Nothing below 1.07 but the bare body,
// so armor stops there. The builders draw from 1.18 up and `stretch` lowers it to LOW. Above 1.45 is free: straps, collars, and shoulder pads, which ride
// the collarbones (group clavicleL/R; props.md → Worn gear). A rig's room is in front of
// that: pouches to z −0.225 between 1.22 and 1.37, 16.5 cm out; side straps 19 cm out.
import * as prettier from 'prettier';
import { r5, v3, writeModel } from './gun-kit.mjs';

const item = (id) => new URL(`../content/items/${id}.json`, import.meta.url).pathname;
const only = process.argv.includes('--only')
  ? process.argv[process.argv.indexOf('--only') + 1]
  : null;

/**
 * Where an armor's shoulder straps run (their middle, and the top they stay under) and
 * where a rig's harness lies on them, over the trapezius between a jacket's collar and the
 * shoulder pads (which start at PAD_X).
 */
const STRAP = { x: 0.097, top: 1.523 };
const PAD_X = 0.128;
/**
 * A rig harness's width over the shoulder: wider than any armor's strap (≤ 0.04), so the
 * strap's sides are inside it, not beside it (a strap's side just outside the harness
 * shows through it: the fit check).
 */
const HARNESS_W = 0.044;

/**
 * The room left for a jacket (outfit plating: scripts/gen-scav-jacket.mjs stands it 6 mm
 * off the body) between the body and the gear: no inner face nearer the body than these
 * (rest pose). Gear that cuts into a jacket shows it through at the gear's edges.
 */
/** Magazines standing in a rig's pouches (CS-5): one dark polymer gray on every rig. */
const MAG = '#2b2c2e';
const JACKET = { front: -0.128, back: 0.118, side: 0.166 };

// ---- Part makers (the item-model frame: meters, front −z, y up)
const box = (name, pos, size, color, extra = {}) => ({
  name,
  type: 'box',
  pos: v3(pos),
  size: v3(size),
  color,
  ...extra,
});
const hull = (name, points, color, extra = {}) => ({
  name,
  type: 'hull',
  pos: [0, 0, 0],
  points: points.map(v3),
  color,
  ...extra,
});
/** A part and its mirror on the body's other side (x flipped, names L and R). */
function pair(make) {
  return [make(1, 'R'), make(-1, 'L')];
}
const mirrorX = (pts) => pts.map(([x, y, z]) => [-x, y, z]);

/**
 * A plate bag: a front (or back) face of `w` half width from `y0` to `y1` at depth `zo`,
 * on a wider inner face (`wi`) against the body at `zi`, so its sides turn back round the
 * ribs; the top corners cut (`cut`, a shooter's cut) and the bottom ones beveled. `side` is
 * −1 for the front, +1 for the back.
 */
function bag(name, { side, zi, zo, w, wi, y0, y1, cut = 0.04, bevel = 0.015, top = 0 }, color) {
  const pts = [];
  for (const s of [1, -1]) {
    // Outer face, round from the bottom up.
    pts.push([s * (w - bevel), y0, zo], [s * w, y0 + bevel, zo]);
    pts.push([s * w, y1 - cut, zo], [s * (w - cut * 0.8), y1, zo]);
    // Inner face: wider, a little taller, against the body.
    pts.push([s * wi, y0, zi], [s * wi, y1 - cut * 1.2, zi], [s * (w - cut * 0.6), y1 + top, zi]);
    // Halfway back, so the side turns round the ribs in two facets.
    pts.push([s * (w + (wi - w) * 0.6), y0 + bevel * 0.5, zo + (zi - zo) * 0.45]);
    pts.push([s * (w + (wi - w) * 0.6), y1 - cut * 1.1, zo + (zi - zo) * 0.45]);
  }
  void side;
  return hull(name, pts, color);
}

/** A color made darker by `k` (0–1, a share of each channel kept): slits, buckles, mag tops. */
function darker(hex, k = 0.55) {
  const n = parseInt(hex.slice(1), 16);
  const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(v * k));
  return `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

/**
 * Rows of webbing across a face, `n` strips from y0 up `step` apart, at depth z: MOLLE
 * (CS-5). On a front face (z < 0) the strips stand 6 mm proud and dark slits cut each one
 * every 4 cm, where the stitching holds it, so the rows read as webbing, not stripes; a
 * back face stays 4 mm (the back room ends at +0.15) and plain.
 */
function webbing(name, { n, y0, step, w, z, h = 0.016, d = z < 0 ? 0.006 : 0.004 }, color) {
  const out = [];
  const slit = darker(color);
  const cols = Math.floor((w * 2) / 0.04);
  for (let i = 0; i < n; i++) {
    const y = y0 + i * step;
    out.push(box(`${name} ${i + 1}`, [0, y, z], [w * 2, h, d], color));
    if (z < 0)
      for (let k = 1; k < cols; k++)
        out.push(
          box(
            `${name} ${i + 1} slit ${k}`,
            [-w + (k * w * 2) / cols, y, z - d / 2 - 0.001],
            [0.004, h + 0.002, 0.002],
            slit,
          ),
        );
  }
  return out;
}

/**
 * A cummerbund side (x > 0, mirrored): a front panel from under the front bag's edge, a
 * side panel, a back panel, `y0` to `y1`, out to `out`, and webbing rows across the side
 * panel so it reads, 2 mm proud. `t` thick, by default down to the jacket's room. The room
 * is 18 cm out, but a hanging arm is drawn wider than the arm solver keeps clear, so the
 * cummerbund stays a few millimeters inside it.
 */
function cummerbund(
  { y0 = 1.18, y1 = 1.31, out = 0.173, t = out - JACKET.side, rows = 3 },
  color,
  web,
) {
  const h = y1 - y0;
  return pair((s, LR) => {
    const parts = [
      // Side panel, faceted: front and back halves turned a few degrees.
      hull(
        `cummerbund ${LR}`,
        [
          [s * (out - t), y0, -0.1],
          [s * (out - t), y1, -0.1],
          [s * out, y0, -0.085],
          [s * out, y1, -0.085],
          [s * out, y0, 0.06],
          [s * out, y1, 0.06],
          [s * (out - t), y0, 0.075],
          [s * (out - t), y1, 0.075],
          [s * (out - t - 0.03), y0, -0.125],
          [s * (out - t - 0.03), y1, -0.125],
          [s * (out - t - 0.03), y0, 0.1],
          [s * (out - t - 0.03), y1, 0.1],
          [s * (out - 0.035), y0, -0.126],
          [s * (out - 0.035), y1, -0.126],
          [s * (out - 0.035), y0, 0.122],
          [s * (out - 0.035), y1, 0.122],
        ],
        color,
      ),
    ];
    for (let i = 0; i < rows; i++) {
      const y = y0 + (h * (i + 0.5)) / rows;
      parts.push(
        box(`cummerbund row ${LR}${i + 1}`, [s * out, y, -0.012], [0.006, 0.016, 0.13], web),
      );
    }
    return parts;
  }).flat();
}

/**
 * Shoulder straps over the trapezius (on the chest), from the front bag's top to the back's:
 * a run over the top and a drop at each end (three pieces, as a hull is convex: one piece
 * would fill under the arch, into the shoulder).
 */
function straps({ w = 0.04, t = 0.012, front = -0.132, back = 0.122 }, color) {
  // Every armor's straps lie on one line, flat, so a rig's harness (chestRig) lies on them.
  const { x, top } = STRAP;
  const y = top - t / 2;
  const xs = (s) => [s * (x - w / 2), s * (x + w / 2)];
  const slab = (s, at) => xs(s).flatMap((px) => at.map(([py, pz]) => [px, py, pz]));
  return pair((s, LR) => [
    hull(
      `strap ${LR}`,
      slab(s, [
        [y - t / 2, front + 0.02],
        [y + t / 2, front + 0.025],
        [y - t / 2, back - 0.02],
        [y + t / 2, back - 0.025],
      ]),
      color,
    ),
    hull(
      `strap front ${LR}`,
      slab(s, [
        [y - t / 2, front + 0.02],
        [y + t / 2, front + 0.025],
        [y - 0.05, front - 0.008],
        [y - 0.05, front + 0.012],
      ]),
      color,
    ),
    hull(
      `strap back ${LR}`,
      slab(s, [
        [y - t / 2, back - 0.02],
        [y + t / 2, back - 0.025],
        [y - 0.05, back + 0.008],
        [y - 0.05, back - 0.012],
      ]),
      color,
    ),
    // a buckle on the front drop, where the strap adjusts (CS-5)
    box(
      `buckle ${LR}`,
      [s * x, y - 0.034, front - 0.007],
      [w + 0.006, 0.014, 0.006],
      darker(color),
      {
        pitch: -28,
      },
    ),
  ]).flat();
}

/**
 * A shoulder pad on the collarbone (CH-3f): a pad on top of the shoulder, outboard of the
 * strap, `x0` to `x1` out, `t` thick at its crown, its flat underside `lift` over the
 * shoulder's flat top (clear of a jacket's shoulder). It rides the collarbone so it shrugs and rolls with the shoulder.
 * It stays within the shoulder's top (z ±0.058, x up to 0.2) and outboard of the straps: a
 * pad that overhangs it, or reaches the neck, chest or straps (which don't move with it),
 * shows them through (the fit check).
 */
function shoulderPads({ x0 = PAD_X, x1 = 0.195, t = 0.022, lift = 0.014, d = 0.05 }, color) {
  // The shoulder's top (body.json's shoulder hull): 1.51 by the neck (x 0.055), 1.486 at
  // 0.14, 1.48 at 0.205.
  const topAt = (x) =>
    x < 0.14 ? 1.51 - ((x - 0.055) / 0.085) * 0.024 : 1.486 - ((x - 0.14) / 0.065) * 0.006;
  return pair((s, LR) => {
    const pts = [];
    for (const x of [x0, (x0 + x1) / 2, x1]) {
      const y = topAt(x) + lift;
      const k = x === (x0 + x1) / 2 ? 1 : 0.75;
      for (const z of [-1, 1]) {
        pts.push([s * x, y, z * d]);
        pts.push([s * x, y + t * 0.55 * k, z * d]);
        pts.push([s * x, y + t * k, z * d * 0.45]);
      }
    }
    return hull(`shoulder pad ${LR}`, pts, color, { group: `clavicle${LR}` });
  });
}

// ---- The armors

/**
 * The plate carrier (CH-3 test kit; its family shares the model): front and back plate
 * bags with webbing, a kangaroo flap low on the front, a patch panel up top, a cummerbund
 * that shows, shoulder pads, a drag handle.
 */
function plateCarrier(main, web) {
  const parts = [
    bag(
      'front bag',
      {
        side: -1,
        zi: JACKET.front,
        zo: -0.158,
        w: 0.112,
        wi: 0.142,
        y0: 1.19,
        y1: 1.47,
        top: 0.02,
      },
      main,
    ),
    bag(
      'back bag',
      { side: 1, zi: JACKET.back, zo: 0.147, w: 0.115, wi: 0.142, y0: 1.19, y1: 1.475, top: 0.02 },
      main,
    ),
    ...webbing('front row', { n: 3, y0: 1.3, step: 0.03, w: 0.1, z: -0.16 }, web),
    // Kangaroo flap: a pouch front low on the plate, standing proud, its flap's lip lower.
    hull(
      'kangaroo',
      [
        [-0.1, 1.2, -0.157],
        [0.1, 1.2, -0.157],
        [-0.1, 1.28, -0.157],
        [0.1, 1.28, -0.157],
        [-0.095, 1.205, -0.167],
        [0.095, 1.205, -0.167],
        [-0.095, 1.275, -0.167],
        [0.095, 1.275, -0.167],
      ],
      main,
    ),
    box('kangaroo lip', [0, 1.268, -0.1675], [0.17, 0.012, 0.004], web),
    box('patch panel', [0, 1.425, -0.1585], [0.11, 0.055, 0.006], web, { pitch: -6 }),
    ...webbing('back row', { n: 4, y0: 1.26, step: 0.03, w: 0.1, z: 0.148 }, web),
    box('drag handle', [0, 1.468, 0.149], [0.08, 0.02, 0.012], web),
    ...cummerbund({}, web, main),
    ...straps({}, web),
    ...shoulderPads({}, main),
  ];
  return parts;
}

/** Side straps of a soft vest (x > 0, mirrored): bands round the ribs with a buckle each. */
function sideStraps(ys, { out = 0.175, h = 0.035, t = out - JACKET.side - 0.001 }, color, buckle) {
  return pair((s, LR) =>
    ys.flatMap((y, i) => [
      hull(
        `side strap ${LR}${i + 1}`,
        [-0.11, -0.07, 0.05, 0.1].flatMap((z) => {
          const x = Math.abs(z) > 0.08 ? out - 0.025 : out;
          return [
            [s * x, y - h / 2, z],
            [s * x, y + h / 2, z],
            [s * (x - t), y - h / 2, z],
            [s * (x - t), y + h / 2, z],
          ];
        }),
        color,
      ),
      box(`buckle ${LR}${i + 1}`, [s * (out + 0.001), y, -0.03], [0.006, h + 0.006, 0.03], buckle),
    ]),
  ).flat();
}

/** The courier soft vest: thin soft panels front and back, elastic side straps, a zip. */
function softVest(main, dark) {
  return [
    bag(
      'front panel',
      {
        side: -1,
        zi: JACKET.front,
        zo: -0.153,
        w: 0.118,
        wi: 0.146,
        y0: 1.18,
        y1: 1.455,
        cut: 0.055,
        top: 0.015,
      },
      main,
    ),
    bag(
      'back panel',
      {
        side: 1,
        zi: JACKET.back,
        zo: 0.146,
        w: 0.12,
        wi: 0.146,
        y0: 1.18,
        y1: 1.465,
        cut: 0.045,
        top: 0.015,
      },
      main,
    ),
    box('zip', [0, 1.32, -0.1545], [0.006, 0.24, 0.004], dark),
    box('hem', [0, 1.186, -0.154], [0.2, 0.012, 0.004], dark),
    ...sideStraps([1.21, 1.285], {}, dark, '#26282a'),
    ...straps({}, main),
  ];
}

/** The patrol vest: a soft vest that wraps the ribs, an ID placard, a radio pouch. */
function policeVest(main, dark) {
  return [
    bag(
      'front panel',
      {
        side: -1,
        zi: JACKET.front,
        zo: -0.155,
        w: 0.118,
        wi: 0.148,
        y0: 1.18,
        y1: 1.46,
        cut: 0.05,
        top: 0.015,
      },
      main,
    ),
    bag(
      'back panel',
      {
        side: 1,
        zi: JACKET.back,
        zo: 0.146,
        w: 0.12,
        wi: 0.148,
        y0: 1.18,
        y1: 1.47,
        cut: 0.04,
        top: 0.015,
      },
      main,
    ),
    // Wrap panels round the waist under the arms, front to back, past the ribs.
    ...pair((s, LR) =>
      hull(
        `wrap ${LR}`,
        [
          [s * 0.17, 1.19, -0.08],
          [s * 0.17, 1.33, -0.08],
          [s * 0.17, 1.19, 0.07],
          [s * 0.17, 1.33, 0.07],
          [s * 0.14, 1.19, -0.115],
          [s * 0.14, 1.33, -0.115],
          [s * 0.14, 1.19, 0.105],
          [s * 0.14, 1.33, 0.105],
          [s * JACKET.side, 1.19, -0.06],
          [s * JACKET.side, 1.33, -0.06],
          [s * JACKET.side, 1.19, 0.05],
          [s * JACKET.side, 1.33, 0.05],
        ],
        dark,
      ),
    ),
    // The placard: a pale band across the chest, front and back, that reads at a distance.
    box('placard', [0, 1.385, -0.1565], [0.17, 0.045, 0.004], '#6d7888'),
    box('back placard', [0, 1.39, 0.1475], [0.19, 0.05, 0.004], '#6d7888'),
    box('radio pouch', [-0.072, 1.31, -0.163], [0.04, 0.075, 0.016], dark),
    box('radio antenna', [-0.084, 1.37, -0.164], [0.008, 0.045, 0.008], '#202326'),
    box('mic loop', [0.06, 1.44, -0.159], [0.025, 0.012, 0.008], dark),
    ...sideStraps([1.225], {}, dark, '#1a1d22'),
    ...straps({}, main),
  ];
}

/** The ranger vest: split front with a plate pocket in the middle, webbing, a soft back. */
function tacticalVest(main, dark) {
  return [
    // Two front halves, a zip between them, and the plate pocket over both.
    ...pair((s, LR) =>
      hull(
        `front ${LR}`,
        [
          [s * 0.005, 1.18, JACKET.front],
          [s * 0.005, 1.46, JACKET.front],
          [s * 0.005, 1.18, -0.155],
          [s * 0.005, 1.46, -0.155],
          [s * 0.13, 1.18, -0.155],
          [s * 0.13, 1.46, -0.155],
          [s * 0.142, 1.18, JACKET.front],
          [s * 0.148, 1.18, -0.095],
          [s * 0.148, 1.46, -0.095],
          // A flat top over the harness and out to the side: a slope over the harness, or
          // a cut beside it, shows it through (the fit check).
          [s * 0.142, 1.46, JACKET.front],
        ],
        main,
      ),
    ),
    box('zip', [0, 1.3, -0.1545], [0.008, 0.25, 0.004], dark),
    bag(
      'plate pocket',
      {
        side: -1,
        zi: -0.14,
        zo: -0.162,
        w: 0.095,
        wi: 0.1,
        y0: 1.245,
        y1: 1.44,
        cut: 0.03,
        bevel: 0.012,
      },
      main,
    ),
    ...webbing('row', { n: 4, y0: 1.265, step: 0.04, w: 0.09, z: -0.1635, h: 0.014 }, dark),
    bag(
      'back panel',
      {
        side: 1,
        zi: JACKET.back,
        zo: 0.146,
        w: 0.12,
        wi: 0.148,
        y0: 1.18,
        y1: 1.47,
        cut: 0.04,
        top: 0.015,
      },
      main,
    ),
    ...webbing('back row', { n: 3, y0: 1.28, step: 0.04, w: 0.1, z: 0.1475, h: 0.014 }, dark),
    ...cummerbund({ y0: 1.18, y1: 1.3, rows: 2 }, main, dark),
    // Wide padded straps.
    ...straps({}, dark),
  ];
}

/**
 * The heavy carrier (blocks a rig, so it carries its own pouch row): thick plate bags, a
 * row of flush magazine pouches with flaps standing proud, side plates in a thick
 * cummerbund, big shoulder pads, a padded collar at the back.
 */
function heavyCarrier(main, dark) {
  const pouches = [-0.075, -0.025, 0.025, 0.075].flatMap((x, i) => [
    box(`mag pouch ${i + 1}`, [x, 1.25, -0.1595], [0.044, 0.09, 0.012], main),
    hull(
      `mag flap ${i + 1}`,
      [
        [x - 0.024, 1.3, -0.153],
        [x + 0.024, 1.3, -0.153],
        [x - 0.024, 1.3, -0.168],
        [x + 0.024, 1.3, -0.168],
        [x - 0.024, 1.268, -0.169],
        [x + 0.024, 1.268, -0.169],
        [x - 0.024, 1.268, -0.163],
        [x + 0.024, 1.268, -0.163],
      ],
      dark,
    ),
  ]);
  return [
    bag(
      'front bag',
      {
        side: -1,
        zi: JACKET.front,
        zo: -0.153,
        w: 0.118,
        wi: 0.146,
        y0: 1.18,
        y1: 1.475,
        top: 0.02,
        cut: 0.035,
      },
      main,
    ),
    bag(
      'back bag',
      {
        side: 1,
        zi: JACKET.back,
        zo: 0.146,
        w: 0.118,
        wi: 0.146,
        y0: 1.18,
        y1: 1.48,
        top: 0.02,
        cut: 0.035,
      },
      main,
    ),
    ...pouches,
    ...webbing('front row', { n: 2, y0: 1.36, step: 0.035, w: 0.1, z: -0.155, h: 0.014 }, dark),
    ...webbing('back row', { n: 4, y0: 1.24, step: 0.035, w: 0.1, z: 0.148, h: 0.014 }, dark),
    // Side plates: a thick cummerbund with a plate pocket on each side.
    ...cummerbund({ y0: 1.18, y1: 1.315, rows: 0 }, dark, main),
    ...pair((s, LR) =>
      box(`side plate ${LR}`, [s * 0.1715, 1.247, -0.012], [0.011, 0.11, 0.13], main),
    ),
    box('collar', [0, 1.505, 0.113], [0.15, 0.045, 0.024], dark, { pitch: -12 }),
    ...straps({}, dark),
    ...shoulderPads({ t: 0.028 }, main),
  ];
}

/**
 * The assault armor (blocks a rig): hard plates in overlapping rows down the front and
 * back, each row's lower edge standing proud; hard side plates; pauldrons on the
 * collarbones; a raised collar round the neck.
 */
function assaultArmor(main, dark) {
  /** One row of plate, its top tucked under the row above and its bottom edge proud. */
  const lame = (name, side, y0, y1, w, zTop, zBot, color, cut = 0) => {
    const zi = side < 0 ? JACKET.front : JACKET.back;
    return hull(
      name,
      [
        ...[1, -1].flatMap((s) => [
          [s * w, y0, zBot],
          [s * (w - cut), y1, zTop],
          [s * w, y1 - cut, zTop],
          [s * (w + 0.025), y0, zi + side * 0.006],
          [s * (w + 0.025), y1 - cut * 1.3, zi + side * 0.006],
          [s * (w - 0.012), y0 - 0.004, zBot - side * 0.002],
        ]),
        [0, y0, zi],
        [0, y1, zi],
      ],
      color,
    );
  };
  return [
    lame('front top', -1, 1.37, 1.475, 0.112, -0.146, -0.16, main, 0.035),
    lame('front middle', -1, 1.275, 1.375, 0.115, -0.15, -0.165, dark),
    lame('front low', -1, 1.18, 1.28, 0.11, -0.152, -0.166, main),
    lame('back top', 1, 1.37, 1.48, 0.115, 0.135, 0.147, main, 0.035),
    lame('back middle', 1, 1.275, 1.375, 0.118, 0.138, 0.148, dark),
    lame('back low', 1, 1.18, 1.28, 0.112, 0.138, 0.148, main),
    // Hard side plates, faceted, over a dark cummerbund.
    ...cummerbund({ y0: 1.18, y1: 1.315, rows: 0 }, dark, main),
    ...pair((s, LR) =>
      hull(
        `side plate ${LR}`,
        [
          [s * 0.168, 1.19, -0.07],
          [s * 0.168, 1.305, -0.07],
          [s * 0.168, 1.19, 0.05],
          [s * 0.168, 1.305, 0.05],
          [s * 0.177, 1.2, -0.04],
          [s * 0.177, 1.295, -0.04],
          [s * 0.177, 1.2, 0.025],
          [s * 0.177, 1.295, 0.025],
        ],
        main,
      ),
    ),
    // Collar: front and back halves standing off the gaiter, above the plates.
    hull(
      'collar front',
      [
        [-0.072, 1.465, -0.132],
        [0.072, 1.465, -0.132],
        [-0.072, 1.465, -0.11],
        [0.072, 1.465, -0.11],
        [-0.06, 1.51, -0.106],
        [0.06, 1.51, -0.106],
        [-0.06, 1.51, -0.088],
        [0.06, 1.51, -0.088],
      ],
      dark,
    ),
    hull(
      'collar back',
      [
        [-0.08, 1.47, 0.13],
        [0.08, 1.47, 0.13],
        [-0.08, 1.47, 0.108],
        [0.08, 1.47, 0.108],
        [-0.065, 1.55, 0.115],
        [0.065, 1.55, 0.115],
        [-0.065, 1.55, 0.095],
        [0.065, 1.55, 0.095],
      ],
      dark,
    ),
    ...straps({}, dark),
    ...shoulderPads({ x1: 0.2, t: 0.034 }, main),
  ];
}

/**
 * Jug's armor: a ridged steel breastplate with a gorget, riveted; steel back plate with
 * the brass emblem; side plates; a leather belt across the front; steel pauldrons.
 */
function jugArmor() {
  const CLOTH = '#4a4636';
  const STEEL = '#5f6469';
  const STEEL_HI = '#6b7075';
  const STEEL_LO = '#575c61';
  const RIVET = '#2b2d2f';
  const LEATHER = '#5a4a3c';
  const BRASS = '#a08a4a';
  const rivets = (side, z, at) =>
    at.map(([x, y], i) =>
      box(`rivet ${side < 0 ? 'front' : 'back'} ${i + 1}`, [x, y, z], [0.018, 0.018, 0.006], RIVET),
    );
  return [
    // Breastplate: two halves meeting at a ridge down the middle.
    hull(
      'breastplate',
      [
        [0, 1.18, -0.165],
        [0, 1.455, -0.166],
        ...[1, -1].flatMap((s) => [
          [s * 0.112, 1.18, -0.152],
          [s * 0.112, 1.42, -0.152],
          [s * 0.07, 1.465, -0.155],
          [s * 0.142, 1.18, JACKET.front],
          [s * 0.142, 1.42, JACKET.front],
          [s * 0.09, 1.475, JACKET.front],
        ]),
      ],
      STEEL,
    ),
    // Gorget: angled plates round the throat, above the breastplate.
    hull(
      'gorget',
      [
        [-0.085, 1.45, -0.137],
        [0.085, 1.45, -0.137],
        [-0.085, 1.45, -0.11],
        [0.085, 1.45, -0.11],
        [-0.068, 1.505, -0.108],
        [0.068, 1.505, -0.108],
        [-0.068, 1.505, -0.088],
        [0.068, 1.505, -0.088],
      ],
      STEEL_HI,
    ),
    hull(
      'gorget back',
      [
        [-0.085, 1.46, 0.13],
        [0.085, 1.46, 0.13],
        [-0.085, 1.46, 0.108],
        [0.085, 1.46, 0.108],
        [-0.07, 1.535, 0.115],
        [0.07, 1.535, 0.115],
        [-0.07, 1.535, 0.095],
        [0.07, 1.535, 0.095],
      ],
      STEEL_HI,
    ),
    box('belt', [0, 1.22, -0.1655], [0.2, 0.022, 0.006], LEATHER),
    box('buckle', [0, 1.22, -0.169], [0.03, 0.03, 0.004], BRASS),
    ...rivets(-1, -0.156, [
      [0.098, 1.4],
      [-0.098, 1.4],
      [0.098, 1.3],
      [-0.098, 1.3],
    ]),
    // Back plate and its emblem.
    bag(
      'back plate',
      {
        side: 1,
        zi: JACKET.back,
        zo: 0.146,
        w: 0.118,
        wi: 0.146,
        y0: 1.18,
        y1: 1.48,
        cut: 0.03,
        top: 0.02,
      },
      STEEL_LO,
    ),
    box('emblem', [0, 1.33, 0.1475], [0.1, 0.045, 0.004], BRASS),
    box('emblem bar', [0, 1.33, 0.149], [0.065, 0.011, 0.003], RIVET),
    ...rivets(1, 0.1465, [
      [0.098, 1.42],
      [-0.098, 1.42],
      [0.098, 1.22],
      [-0.098, 1.22],
    ]),
    // Padded cloth under the plates at the sides, steel side plates on it.
    ...cummerbund({ y0: 1.18, y1: 1.32, rows: 0 }, CLOTH, CLOTH),
    ...pair((s, LR) =>
      box(`side plate ${LR}`, [s * 0.1715, 1.25, -0.01], [0.011, 0.12, 0.15], STEEL_LO),
    ),
    ...straps({}, LEATHER),
    ...shoulderPads({ x0: 0.145, x1: 0.2, t: 0.034 }, STEEL),
  ];
}

/**
 * The chest rig (every rig shares it for now: props.md → Fitting worn gear): a backing that
 * fills down to the shirt, so it sits on a bare chest and over any armor alike; four
 * magazine pouches, their flaps standing proud of the pouch fronts with a pull tab; a
 * harness over the shoulders and straps round the sides. The backing and the outer pouches
 * are beveled at their outer edges, where the support arm crosses at the low ready.
 */
function chestRig(web, pouch, flap, o = {}) {
  const {
    bw = 0.142,
    bwFront = 0.122,
    px = [-0.105, -0.035, 0.035, 0.105],
    pw = 0.062,
    chamfer = 0.012,
  } = o;
  const y0 = 1.235;
  const y1 = 1.365;
  const parts = [
    hull(
      'backing',
      [1, -1].flatMap((s) => [
        [s * bw, y0, JACKET.front],
        [s * bw, y1, JACKET.front],
        [s * bwFront, y0, -0.168],
        [s * bwFront, y1, -0.168],
        [s * (bw - 0.008), y0, -0.152],
        [s * (bw - 0.008), y1, -0.152],
      ]),
      web,
    ),
  ];
  px.forEach((x, i) => {
    const n = i + 1;
    const outer = Math.abs(x) > 0.07 ? Math.sign(x) : 0;
    const xl = x - pw / 2;
    const xr = x + pw / 2;
    const zb = -0.168;
    const zf = -0.208;
    // The pouch: a box, its outer front-to-back edge chamfered on the outer pouches.
    const cut = (sx, z) => (outer && sx === outer ? (z === zb ? chamfer : chamfer * 0.5) : 0);
    const pts = [];
    for (const [sx, xe] of [
      [-1, xl],
      [1, xr],
    ])
      for (const z of [zb, zf]) for (const y of [y0, 1.335]) pts.push([xe - sx * cut(sx, z), y, z]);
    parts.push(hull(`pouch ${n}`, pts, pouch));
    // Open top (CS-5): two magazines standing out of it, the pouch's binding round its
    // mouth (the `flap` color), a bungee across the mags and a pull tab hanging from it.
    // Everything stays under the rig room's top (1.37).
    const zm = (zb + zf) / 2;
    for (const dx of [-1, 1])
      parts.push(
        box(
          `mag ${n}${dx < 0 ? 'a' : 'b'}`,
          [x + dx * pw * 0.22, 1.345, zm],
          [pw * 0.36, 0.03, 0.026],
          MAG,
          {
            pitch: -6,
          },
        ),
      );
    parts.push(box(`flap ${n}`, [x, 1.33, zm], [pw + 0.003, 0.012, zb - zf + 0.003], flap));
    parts.push(box(`bungee ${n}`, [x, 1.352, zf + 0.002], [pw - 0.008, 0.005, 0.005], flap));
    parts.push(box(`tab ${n}`, [x, 1.338, zf - 0.002], [0.016, 0.022, 0.004], flap));
  });
  parts.push(
    // The harness runs down the chest and back thin, between a jacket and any armor's inner
    // faces: under armor, as a rig's straps are, so armor never shows through it (a strap
    // inside a plate bag, near its faces, shows the bag's edges through it: the fit check).
    ...pair((s, LR) => [
      box(
        `harness front ${LR}`,
        [s * STRAP.x, 1.435, JACKET.front + 0.003],
        [HARNESS_W, 0.14, 0.003],
        web,
      ),
      box(
        `harness top ${LR}`,
        [s * STRAP.x, STRAP.top + 0.006, -0.005],
        [HARNESS_W, 0.012, 0.2],
        web,
      ),
      // Down from the shoulder to the runs under the armor, sloped as the trapezius is.
      hull(
        `harness rise front ${LR}`,
        [
          [s * (STRAP.x - HARNESS_W / 2), 1.505, JACKET.front + 0.001],
          [s * (STRAP.x + HARNESS_W / 2), 1.505, JACKET.front + 0.001],
          [s * (STRAP.x - HARNESS_W / 2), STRAP.top, -0.105],
          [s * (STRAP.x + HARNESS_W / 2), STRAP.top, -0.105],
          [s * (STRAP.x - HARNESS_W / 2), STRAP.top + 0.012, -0.105],
          [s * (STRAP.x + HARNESS_W / 2), STRAP.top + 0.012, -0.105],
          [s * (STRAP.x - HARNESS_W / 2), 1.505, JACKET.front + 0.004],
          [s * (STRAP.x + HARNESS_W / 2), 1.505, JACKET.front + 0.004],
        ],
        web,
      ),
      hull(
        `harness rise back ${LR}`,
        [
          [s * (STRAP.x - HARNESS_W / 2), 1.505, JACKET.back - 0.001],
          [s * (STRAP.x + HARNESS_W / 2), 1.505, JACKET.back - 0.001],
          [s * (STRAP.x - HARNESS_W / 2), STRAP.top, 0.095],
          [s * (STRAP.x + HARNESS_W / 2), STRAP.top, 0.095],
          [s * (STRAP.x - HARNESS_W / 2), STRAP.top + 0.012, 0.095],
          [s * (STRAP.x + HARNESS_W / 2), STRAP.top + 0.012, 0.095],
          [s * (STRAP.x - HARNESS_W / 2), 1.505, JACKET.back - 0.004],
          [s * (STRAP.x + HARNESS_W / 2), 1.505, JACKET.back - 0.004],
        ],
        web,
      ),
      box(
        `harness back ${LR}`,
        [s * STRAP.x, 1.42, JACKET.back - 0.003],
        [HARNESS_W, 0.17, 0.003],
        web,
      ),
      box(`side strap ${LR}`, [s * 0.178, 1.3, -0.005], [0.025, 0.03, 0.23], web),
    ]).flat(),
    box('back strap', [0, 1.3, JACKET.back - 0.0025], [0.27, 0.03, 0.003], web),
  );
  return parts;
}

const RIGS = [
  'armored-chest-rig',
  'dragoon-chest-rig',
  'expedition-chest-rig',
  'm12-patrol-rig',
  'm24-combat-rig',
  'mako-12-tactical-rig',
  'mako-6-chest-rig',
  'pathfinder-chest-rig',
  'r-45b-chest-harness',
  'reaper-assault-rig',
  'sabre-armored-rig',
  'scout-utility-rig',
  'sentinel-protective-vest',
  'specter-modular-rig',
  'talon-plate-rig',
  'trail-4-chest-rig',
  'viper-12-chest-rig',
  'warlord-heavy-rig',
];

const MODELS = [
  // Each rig keeps its own three colors: the webbing's, the pouches' and the flaps'.
  { ids: RIGS, build: chestRig, rig: true },
  {
    ids: [
      'plate-carrier',
      'kite-lv-carrier',
      'vanguard-carrier',
      'bastion-soft-armor',
      'warden-soft-armor',
    ],
    // Each keeps its own two colors: the bag's and the webbing's.
    build: plateCarrier,
  },
  { ids: ['soft-vest'], build: softVest, colors: ['#3a3d40', '#2c2f32'] },
  { ids: ['police-vest'], build: policeVest, colors: ['#1f2a3a', '#172030'] },
  { ids: ['tactical-vest'], build: tacticalVest, colors: ['#6b6450', '#544e3e'] },
  { ids: ['heavy-plate-carrier'], build: heavyCarrier, colors: ['#2f3a2c', '#232c21'] },
  { ids: ['assault-armor'], build: assaultArmor, colors: ['#3a3f44', '#2c3035'] },
  { ids: ['jug-armor'], build: jugArmor, colors: [] },
];

import fs from 'node:fs';
/**
 * An item's own colors, read from its current model: an armor's first part's and its
 * straps'; a rig's backing's, pouches' and flaps'.
 */
function colorsOf(id, rig) {
  const parts = JSON.parse(fs.readFileSync(item(id), 'utf8')).model.parts;
  if (rig) {
    const named = (re) => parts.find((p) => re.test(p.name ?? '')).color;
    return [named(/^backing/), named(/^pouch/), named(/^flap/)];
  }
  const main = parts[0].color;
  const web = parts.find((p) => /strap/.test(p.name ?? ''))?.color ?? parts.at(-1).color;
  return [main, web];
}

/**
 * Body armor reaches down to the thorax zone's lower edge (the user's call, 2026-12-16: it
 * read as a strip across the chest). The builders draw it from 1.18 up; this stretches
 * everything between there and HOLD up, about HOLD, so it starts at LOW, each look's rows,
 * pouches and plates taller in proportion. Above HOLD (the plates' tops, straps, collars,
 * pads) is left as built. Rigs keep their height: they sit high on the chest.
 */
const BUILT_LOW = 1.18;
const LOW = 1.08;
const HOLD = 1.4;
const K = (HOLD - LOW) / (HOLD - BUILT_LOW);
const sy = (y) => (y < HOLD ? r5(HOLD - (HOLD - y) * K) : y);
function stretch(parts) {
  return parts.map((p) => {
    if (p.points) return { ...p, points: p.points.map(([x, y, z]) => [x, sy(y), z]) };
    if (p.type !== 'box') return p;
    // A box keeps its edges where the stretch puts them (a pitched box, its middle's scale).
    const [x, y, z] = p.pos;
    const h = p.size[1];
    const lo = sy(y - h / 2);
    const hi = sy(y + h / 2);
    return { ...p, pos: v3([x, (lo + hi) / 2, z]), size: v3([p.size[0], hi - lo, p.size[2]]) };
  });
}

let changed = 0;
for (const { ids, build, colors, rig } of MODELS)
  for (const id of ids) {
    if (only && id !== only) continue;
    const parts = build(...(colors ?? colorsOf(id, rig)));
    if (await writeModel(item(id), { parts: rig ? parts : stretch(parts) })) changed++;
  }
console.log(
  `${changed} item file(s) ${process.argv.includes('--dry') ? 'would change' : 'written'}`,
);

// The item editor gives a new rig this model (templates.ts → RIG_MODEL, in the
// armored-chest-rig's colors; item-editor.test.ts holds it to that item's model).
const TEMPLATES = new URL('../packages/client/src/item-editor/templates.ts', import.meta.url)
  .pathname;
const src = fs.readFileSync(TEMPLATES, 'utf8');
const start = src.indexOf('const RIG_MODEL: ItemModel = ');
const end = src.indexOf('\n};\n', start) + 3;
const rigModel = JSON.parse(fs.readFileSync(item('armored-chest-rig'), 'utf8')).model;
const options = (await prettier.resolveConfig(TEMPLATES)) ?? {};
const next = await prettier.format(
  `${src.slice(0, start)}const RIG_MODEL: ItemModel = ${JSON.stringify(rigModel)};\n${src.slice(end)}`,
  { ...options, filepath: TEMPLATES },
);
if (next !== src) {
  if (process.argv.includes('--dry')) console.log(`${TEMPLATES}: would change`);
  else fs.writeFileSync(TEMPLATES, next);
}
void r5;
