// Builds our character's skeleton and body from one proportions table (CH-3b, 2026-11-13):
// content/characters/skeleton.json's bone offsets and content/characters/body.json's parts.
// Change the numbers in P and re-run; the head, chest, neck and shoulder joints should stay
// put (the sim's head and arm zones are fitted to them), and every head vertex must stay
// inside the skeleton's head volume (body-model.test.ts checks it).
//
//   node scripts/gen-body.mjs && npx prettier --write content/characters
//
// Rest pose: a T-pose facing −z, x right, feet at y = 0. Parts are lofts (rings up the
// part's y) and hulls (docs/props.md → The body). The left side is the right mirrored.
import { readFileSync, writeFileSync } from 'node:fs';

/** Proportions, meters. Joints are where the bones start. */
const P = {
  hips: 0.91, // the root, in the pelvis
  hipJointX: 0.1,
  hipJoint: 0.85, // legs about 48% of 1.78 m
  knee: 0.465,
  ankle: 0.075,
  spine: 1.1,
  chest: 1.28,
  neck: 1.48,
  head: 1.56,
  shoulderX: 0.19,
  shoulder: 1.43,
  // The collarbone's inner end (CH-3f): it turns there to shrug and roll the shoulder
  // forward, carrying the shoulder joint, which stays at shoulderX at rest.
  clavicleX: 0.04,
  clavicle: 1.45,
  // Arm span about the height (the look target: shorter, thicker arms).
  upperArm: 0.28,
  forearm: 0.25,
};

// Colors as authored (the default soldier outfit); the game tints each slot per channel.
const SKIN = '#c99a78';
const SKIN_D = '#a67b5c';
const HAIR = '#3a2e26';
const EYES = '#1e1a18';
const SHIRT = '#5e6650'; // top: the sleeves, the outfit's own color
// A combat shirt (CS-6): the torso a lighter knit of the sleeves' color, the same hue, so the
// two read apart without a second color. The torso is in the top slot, so it keeps this
// ratio to the sleeves in every outfit.
const TORSO = '#727b62';
const SHIRT_D = '#4c533f';
const GAITER = '#3f4539'; // on the neck, which wears the top's color
// Coyote pants under a green-gray shirt, so top and bottom read apart at a distance.
const PANTS = '#6a6250'; // bottom
const PANTS_D = '#57503f';
const BELT = '#2a2c27';
const GLOVE = '#2b2d2f'; // hands
const GLOVE_D = '#1f2123';
const BOOT = '#3a3229'; // feet
const SOLE = '#211d18';
const STUBBLE = '#8f6c55'; // a shaved jaw's shadow, on the skin
const LACES = '#4d4236';
const BUCKLE = '#4a4b47';

const r3 = (n) => Math.round(n * 1000) / 1000 || 0;
const clean = (p) => {
  const out = { name: p.name, group: p.group, type: p.type, pos: p.pos.map(r3) };
  for (const k of ['yaw', 'pitch', 'roll']) if (p[k]) out[k] = p[k];
  if (p.sides && p.sides !== 8) out.sides = p.sides;
  if (p.rings) out.rings = p.rings.map((r) => r.map(r3));
  if (p.points) out.points = p.points.map((q) => q.map(r3));
  if (p.size) out.size = p.size.map(r3);
  out.color = p.color;
  return out;
};
const loft = (name, group, pos, rings, color, extra = {}) => ({
  name,
  group,
  type: 'loft',
  pos,
  rings,
  color,
  ...extra,
});
const hull = (name, group, pos, points, color, extra = {}) => ({
  name,
  group,
  type: 'hull',
  pos,
  points,
  color,
  ...extra,
});
const box = (name, group, pos, size, color, extra = {}) => ({
  name,
  group,
  type: 'box',
  pos,
  size,
  color,
  ...extra,
});
/** A part on the right side, and its mirror on the left. */
const both = (p) => {
  const m = structuredClone(p);
  m.name = p.name.replace(/ R$/, ' L').replace(/([a-z])R$/, '$1L');
  m.group = p.group.replace(/R$/, 'L');
  m.pos = [-p.pos[0], p.pos[1], p.pos[2]];
  if (m.yaw) m.yaw = -m.yaw;
  if (m.roll) m.roll = -m.roll;
  if (m.rings) m.rings = m.rings.map(([y, w, d, dx = 0, dz = 0]) => [y, w, d, -dx, dz]);
  if (m.points) m.points = m.points.map(([x, y, z]) => [-x, y, z]);
  return [p, m];
};
/** Points mirrored across x = 0 in a part's own frame, for symmetric hulls. */
const sym = (pts) =>
  pts.flatMap(([x, y, z]) =>
    x
      ? [
          [x, y, z],
          [-x, y, z],
        ]
      : [[x, y, z]],
  );

const parts = [];
const add = (...ps) => parts.push(...ps.flat());

// --- Pelvis and belt (hips). Pants up to the waist; the shirt tucks in under the belt.
add(
  loft(
    'pelvis',
    'hips',
    [0, 0, 0.005],
    [
      [0.78, 0.16, 0.15],
      [0.84, 0.3, 0.2],
      [0.93, 0.33, 0.215, 0, 0.005],
      [1.06, 0.3, 0.195],
    ],
    PANTS,
  ),
  loft(
    'belt',
    'hips',
    [0, 0, 0.005],
    [
      [1.025, 0.31, 0.203],
      [1.06, 0.308, 0.2],
    ],
    BELT,
  ),
  box('buckle', 'hips', [0, 1.043, -0.098], [0.045, 0.03, 0.01], BUCKLE),
  // Belt loops over the belt, front and sides, no taller than it: armor reaches down to it.
  ...both(box('loop R', 'hips', [0.085, 1.042, -0.098], [0.012, 0.032, 0.006], PANTS_D)),
  ...both(box('loop side R', 'hips', [0.151, 1.042, -0.01], [0.006, 0.032, 0.012], PANTS_D)),
  // Back pockets on the seat, with their flaps.
  ...both(box('back pocket R', 'hips', [0.07, 0.93, 0.112], [0.085, 0.09, 0.008], PANTS_D)),
  ...both(box('back flap R', 'hips', [0.07, 0.968, 0.117], [0.09, 0.024, 0.006], PANTS_D)),
);

// --- Belly (spine) and chest: narrow at the armpits so hanging arms clear the ribs, broad
// across the upper chest, a sloped top to the shoulders.
add(
  loft(
    'belly',
    'spine',
    [0, 0, 0],
    [
      [1.04, 0.295, 0.19],
      [1.16, 0.3, 0.195],
      [1.28, 0.31, 0.205],
    ],
    TORSO,
  ),
  loft(
    'ribs',
    'chest',
    [0, 0, 0],
    [
      [1.25, 0.305, 0.205],
      [1.33, 0.315, 0.22, 0, -0.005],
      [1.41, 0.33, 0.215, 0, -0.005],
      [1.47, 0.31, 0.185],
      [1.51, 0.2, 0.13],
    ],
    TORSO,
  ),
);

// --- Neck and head (inside the head volume). No neck shows: a gaiter fills from the
// shirt's neckline up under the jaw, between a mask and a carrier (the look target).
add(
  loft(
    'gaiter',
    'neck',
    [0, 0, -0.005],
    [
      [1.45, 0.145, 0.14, 0, 0.005],
      [1.52, 0.128, 0.128],
      [1.585, 0.112, 0.118, 0, -0.012],
    ],
    GAITER,
    { sides: 6 },
  ),
  // The combat shirt's mandarin collar, zipped up round the gaiter's foot.
  loft(
    'collar',
    'chest',
    [0, 0, -0.005],
    [
      [1.485, 0.172, 0.165, 0, 0.004],
      [1.548, 0.15, 0.146],
    ],
    SHIRT_D,
    { sides: 6 },
  ),
  box('zip', 'chest', [0, 1.515, -0.084], [0.012, 0.05, 0.006], SHIRT_D, { pitch: -12 }),
  loft(
    'skull',
    'head',
    [0, 0, -0.03],
    [
      [1.54, 0.065, 0.07, 0, -0.04],
      [1.575, 0.125, 0.145, 0, -0.008],
      [1.63, 0.15, 0.18],
      [1.69, 0.158, 0.188],
      [1.735, 0.132, 0.155, 0, -0.004],
      [1.755, 0.075, 0.095, 0, -0.005],
    ],
    SKIN,
  ),
  loft(
    'hair',
    'head',
    [0, 0, -0.03],
    [
      [1.705, 0.161, 0.19, 0, 0.003],
      [1.74, 0.14, 0.158, 0, -0.004],
      [1.762, 0.07, 0.09, 0, -0.005],
    ],
    HAIR,
  ),
  // Cut short and faded down the sides and back (a high-and-tight), its front tucked under
  // the forehead's skin, so the top reads as hair, not a cap.
  loft(
    'hair fade',
    'head',
    [0, 0, -0.03],
    [
      [1.625, 0.152, 0.16, 0, 0.022],
      [1.66, 0.162, 0.186, 0, 0.012],
      [1.705, 0.165, 0.194, 0, 0.004],
    ],
    HAIR,
  ),
  // A brow ridge and a short nose, low on the face; the eyes a dark band set in under it.
  hull(
    'brow',
    'head',
    [0, 0, 0],
    sym([
      [0.066, 1.671, -0.108],
      [0.066, 1.686, -0.106],
      [0.03, 1.671, -0.121],
      [0.03, 1.689, -0.119],
      [0, 1.671, -0.123],
      [0, 1.69, -0.121],
    ]),
    SKIN_D,
  ),
  hull(
    'nose',
    'head',
    [0, 0, 0],
    sym([
      [0.008, 1.668, -0.117],
      [0.016, 1.612, -0.116],
      [0.008, 1.612, -0.132],
    ]).concat([[0, 1.618, -0.134]]),
    SKIN_D,
  ),
  box('eyes', 'head', [0, 1.655, -0.112], [0.105, 0.014, 0.012], EYES),
  ...both(
    box('eyebrow R', 'head', [0.035, 1.686, -0.121], [0.042, 0.009, 0.008], HAIR, { yaw: -12 }),
  ),
  box('mouth', 'head', [0, 1.585, -0.114], [0.036, 0.006, 0.006], SKIN_D),
  // A shaved jaw's shadow: under the mouth, round the chin and up the jaw line.
  hull(
    'stubble',
    'head',
    [0, 0, 0],
    sym([
      [0, 1.545, -0.108],
      [0, 1.572, -0.117],
      [0.03, 1.548, -0.1],
      [0.03, 1.574, -0.112],
      [0.058, 1.575, -0.085],
      [0.06, 1.61, -0.088],
      [0.045, 1.56, -0.075],
      [0.055, 1.6, -0.07],
    ]),
    STUBBLE,
  ),
  ...both(
    hull(
      'ear R',
      'head',
      [0, 0, 0],
      [
        [0.078, 1.6, -0.015],
        [0.078, 1.665, -0.025],
        [0.078, 1.66, 0.012],
        [0.093, 1.605, -0.008],
        [0.093, 1.655, -0.012],
        [0.093, 1.652, 0.01],
      ],
      SKIN_D,
    ),
  ),
);

// --- Arms (rolled so the loft runs out along +x). Ring w is up and down, d front to back.
const arm = (group, at, rings, color, extra = {}) =>
  loft(group, group, at, rings, color, { roll: -90, ...extra });
// The shoulder (collarbone): the trapezius sloping from the neck, over the joint as a cap,
// so the deltoid under it never shows a gap or pokes out as the arm turns or shrugs.
add(
  ...both(
    hull(
      'shoulder R',
      'clavicleR',
      [0, 0, 0],
      [
        [0.055, 1.51, -0.045],
        [0.055, 1.51, 0.05],
        [0.055, 1.47, -0.05],
        [0.055, 1.47, 0.055],
        [0.14, 1.484, -0.058],
        [0.14, 1.488, 0.065],
        [0.205, 1.48, -0.066],
        [0.205, 1.48, 0.062],
        [0.252, 1.452, -0.05],
        [0.252, 1.452, 0.045],
        [0.262, 1.41, -0.04],
        [0.262, 1.41, 0.035],
        [0.175, 1.4, -0.062],
        [0.175, 1.4, 0.06],
      ],
      SHIRT,
    ),
  ),
);
// Thick arms in a loose sleeve, bunched at the elbow; the deltoid's mass at the top.
add(
  ...both(
    arm(
      'upperArmR',
      [P.shoulderX, P.shoulder, 0],
      [
        [-0.04, 0.12, 0.125],
        [0.04, 0.142, 0.142],
        [0.15, 0.114, 0.112],
        [0.275, 0.118, 0.114],
      ],
      SHIRT,
    ),
  ),
  // A flag patch on the shoulder (velcro), facing out and back as the arm hangs.
  ...both(
    box(
      'patch R',
      'upperArmR',
      [P.shoulderX + 0.1, P.shoulder + 0.064, 0.005],
      [0.07, 0.008, 0.05],
      SHIRT_D,
      { roll: -8 },
    ),
  ),
  // The sleeve pocket the patch rides on, its flap over the top.
  ...both(
    box(
      'sleeve pocket R',
      'upperArmR',
      [P.shoulderX + 0.1, P.shoulder + 0.058, 0.005],
      [0.1, 0.006, 0.065],
      SHIRT,
      { roll: -8 },
    ),
  ),
  ...both(
    box(
      'sleeve flap R',
      'upperArmR',
      [P.shoulderX + 0.045, P.shoulder + 0.068, 0.005],
      [0.025, 0.008, 0.07],
      SHIRT_D,
      { roll: -8 },
    ),
  ),
  // Elbow pads: a faceted cap on the point of the elbow (the back, +z, in the T-pose).
  ...both(
    hull(
      'elbow pad R',
      'forearmR',
      [0, 0, 0],
      [
        [P.shoulderX + P.upperArm - 0.03, P.shoulder + 0.03, 0.045],
        [P.shoulderX + P.upperArm - 0.03, P.shoulder - 0.03, 0.045],
        [P.shoulderX + P.upperArm + 0.07, P.shoulder + 0.028, 0.048],
        [P.shoulderX + P.upperArm + 0.07, P.shoulder - 0.028, 0.048],
        [P.shoulderX + P.upperArm + 0.01, P.shoulder + 0.02, 0.064],
        [P.shoulderX + P.upperArm + 0.01, P.shoulder - 0.02, 0.064],
        [P.shoulderX + P.upperArm + 0.045, P.shoulder, 0.063],
      ],
      SHIRT_D,
    ),
  ),
  ...both(
    arm(
      'forearmR',
      [P.shoulderX + P.upperArm, P.shoulder, 0],
      [
        [-0.02, 0.1, 0.1],
        [0.06, 0.106, 0.11],
        [0.16, 0.084, 0.088],
        [0.215, 0.078, 0.082],
      ],
      SHIRT,
    ),
  ),
  // The cuff, loose and bunched over the glove.
  ...both(
    arm(
      'cuff R',
      [P.shoulderX + P.upperArm, P.shoulder, 0],
      [
        [0.19, 0.094, 0.098],
        [0.245, 0.088, 0.092],
      ],
      SHIRT_D,
      { group: 'forearmR' },
    ),
  ),
);
// Gloved hands: palm down, fingers out along x, thumb forward (−z).
const wrist = P.shoulderX + P.upperArm + P.forearm;
add(
  ...both(
    arm(
      'handR',
      [wrist, P.shoulder, 0],
      [
        [-0.015, 0.048, 0.07],
        [0.05, 0.04, 0.088],
        [0.1, 0.032, 0.085],
        [0.165, 0.022, 0.07],
      ],
      GLOVE,
      { sides: 6 },
    ),
  ),
  ...both(
    hull(
      'knuckles R',
      'handR',
      [0, 0, 0],
      [
        [wrist + 0.06, P.shoulder + 0.018, -0.04],
        [wrist + 0.06, P.shoulder + 0.018, 0.04],
        [wrist + 0.1, P.shoulder + 0.02, -0.04],
        [wrist + 0.1, P.shoulder + 0.02, 0.04],
        [wrist + 0.08, P.shoulder + 0.03, 0],
        [wrist + 0.07, P.shoulder + 0.01, 0],
      ],
      GLOVE_D,
    ),
  ),
  ...both(
    loft(
      'thumb R',
      'handR',
      [wrist + 0.03, P.shoulder - 0.008, -0.035],
      [
        [0, 0.026, 0.028],
        [0.07, 0.02, 0.02],
      ],
      GLOVE,
      { sides: 6, roll: -90, yaw: 40 },
    ),
  ),
);

// --- Legs: thighs and shins hang straight down from the hip joints.
const hx = P.hipJointX;
add(
  ...both(
    loft(
      'thighR',
      'thighR',
      [hx, P.hipJoint, 0],
      [
        [-0.39, 0.122, 0.13],
        [-0.3, 0.148, 0.158],
        [-0.15, 0.168, 0.182],
        [-0.02, 0.178, 0.192, -0.005, 0.005],
        [0.05, 0.168, 0.18, -0.015, 0.005],
      ],
      PANTS,
    ),
  ),
  // Cargo pocket on the outside of the thigh, with its flap.
  ...both(
    box('cargo R', 'thighR', [hx + 0.088, P.hipJoint - 0.215, 0.0], [0.026, 0.145, 0.12], PANTS, {
      roll: 3,
    }),
  ),
  ...both(
    box(
      'cargo flap R',
      'thighR',
      [hx + 0.092, P.hipJoint - 0.148, 0.0],
      [0.028, 0.032, 0.126],
      PANTS_D,
      { roll: 3 },
    ),
  ),
  ...both(
    loft(
      'shinR',
      'shinR',
      [hx, P.knee, 0],
      [
        [-0.33, 0.094, 0.1],
        [-0.17, 0.122, 0.142, 0, 0.016],
        [-0.02, 0.12, 0.128],
        [0.04, 0.11, 0.118],
      ],
      PANTS,
    ),
  ),
  // Knee pads: a faceted cap over the front of the knee, darker.
  ...both(
    hull(
      'knee pad R',
      'shinR',
      [hx, P.knee, 0],
      sym([
        [0.05, 0.068, -0.048],
        [0.05, -0.068, -0.048],
        [0.04, 0.056, -0.074],
        [0.04, -0.056, -0.074],
        [0, 0.078, -0.068],
        [0, -0.078, -0.068],
        [0, 0.05, -0.086],
        [0, -0.05, -0.086],
      ]),
      PANTS_D,
    ),
  ),
  // The knee pad's straps round the back of the knee, above and below it.
  ...both(
    loft(
      'pad strap R',
      'shinR',
      [hx, P.knee, 0],
      [
        [0.05, 0.124, 0.138, 0, 0.004],
        [0.066, 0.124, 0.138, 0, 0.004],
      ],
      BELT,
      { sides: 6 },
    ),
  ),
  ...both(
    loft(
      'pad strap low R',
      'shinR',
      [hx, P.knee, 0],
      [
        [-0.066, 0.128, 0.15, 0, 0.012],
        [-0.05, 0.128, 0.15, 0, 0.012],
      ],
      BELT,
      { sides: 6 },
    ),
  ),
  // The pants bloused over the boot tops.
  ...both(
    loft(
      'blousing R',
      'shinR',
      [hx, P.knee, 0],
      [
        [-0.305, 0.116, 0.13, 0, 0.004],
        [-0.278, 0.126, 0.14, 0, 0.004],
        [-0.25, 0.11, 0.122, 0, 0.004],
      ],
      PANTS_D,
    ),
  ),
);

// --- Boots (foot bone, from the ankle): a shaft round the ankle, the upper with a toe, a sole.
add(
  ...both(
    loft(
      'boot shaft R',
      'footR',
      [hx, 0, 0.005],
      [
        [0.04, 0.112, 0.128],
        [0.14, 0.108, 0.12],
        [0.175, 0.104, 0.114],
      ],
      BOOT,
    ),
  ),
  ...both(
    hull(
      'boot R',
      'footR',
      [hx, 0, 0],
      sym([
        [0.054, 0.028, 0.065],
        [0.056, 0.028, -0.1],
        [0.04, 0.028, -0.18],
        [0.052, 0.12, 0.064],
        [0.053, 0.11, -0.03],
        [0.045, 0.074, -0.136],
        [0.032, 0.056, -0.178],
      ]),
      BOOT,
    ),
  ),
  ...both(
    hull(
      'sole R',
      'footR',
      [hx, 0, 0],
      sym([
        [0.058, 0, 0.07],
        [0.059, 0, -0.1],
        [0.043, 0, -0.188],
        [0.058, 0.032, 0.07],
        [0.059, 0.032, -0.1],
        [0.043, 0.032, -0.186],
      ]),
      SOLE,
    ),
  ),
  // The laced front, up the instep, and a scuffed rubber toe cap.
  ...both(
    hull(
      'laces R',
      'footR',
      [hx, 0, 0],
      sym([
        [0.024, 0.128, -0.042],
        [0.024, 0.092, -0.124],
        [0.017, 0.134, -0.044],
        [0.017, 0.097, -0.128],
      ]),
      LACES,
    ),
  ),
  ...both(
    hull(
      'toe cap R',
      'footR',
      [hx, 0, 0],
      sym([
        [0.044, 0.03, -0.15],
        [0.04, 0.032, -0.184],
        [0.037, 0.066, -0.15],
        [0.029, 0.058, -0.178],
      ]),
      SOLE,
    ),
  ),
);

// --- Write the skeleton's offsets and the body's parts.
// --- Surface detail (CS-7): drawn only in the lobby, seen close and never fought, so the
// raid, the fit check and the hit zones never see it. Each piece sits on a surface measured
// from the parts above (a loft's faces are flat face to face, so its front is at its depth's
// half) and stands no more than a few millimeters proud, inside the jacket's room that gear
// keeps clear, so worn gear still covers it.
const detail = [];
const addDetail = (...ps) => detail.push(...ps.flat());
/** A thin bar on a surface from a to b ([x, y, z] each), `t` thick along y, its front z0 → z1. */
const bar = (name, group, a, b, t, color, proud = 0.002) =>
  hull(
    name,
    group,
    [0, 0, 0],
    [a, b].flatMap(([x, y, z]) => [
      [x, y + t / 2, z - proud],
      [x, y - t / 2, z - proud],
      [x, y + t / 2, z + 0.001],
      [x, y - t / 2, z + 0.001],
    ]),
    color,
  );
const lerp = (a, b, t) => a + (b - a) * t;
const elbowX = P.shoulderX + P.upperArm;

// The combat shirt's sides in the sleeves' fabric, up from the belt to the armpit (on the
// rings' flat side faces, which the belly's and the ribs' widths put at these x).
const sidePanel = (name, group, rows) =>
  hull(
    name,
    group,
    [0, 0, 0],
    rows.flatMap(([y, x]) => [
      [x + 0.002, y, -0.031],
      [x + 0.002, y, 0.025],
      [x - 0.002, y, -0.031],
      [x - 0.002, y, 0.025],
    ]),
    SHIRT,
  );
addDetail(
  ...both(
    sidePanel('side panel low R', 'spine', [
      [1.07, 0.148],
      [1.16, 0.15],
      [1.27, 0.1546],
    ]),
  ),
  ...both(
    sidePanel('side panel R', 'chest', [
      [1.27, 0.1538],
      [1.33, 0.1575],
      [1.39, 0.163],
    ]),
  ),
  // the collar zip's pull, hanging from the zip's foot
  box('zip pull', 'chest', [0, 1.478, -0.0885], [0.008, 0.018, 0.004], BUCKLE),
  // the buckle's frame: a dark bar across its face
  box('buckle bar', 'hips', [0, 1.043, -0.1035], [0.03, 0.016, 0.002], BELT),
);

// Trousers: snaps on the cargo flaps, a pleat down each cargo pocket, the slash pockets'
// openings on the thighs' fronts, buckles on the knee pads' straps, and two folds over the
// shins where the blousing gathers them.
const shinFront = (off) => {
  // the shin's front face, between its rings at -0.33 and -0.17 below the knee
  const t = (off + 0.33) / 0.16;
  return lerp(0, 0.016, t) - lerp(0.1, 0.142, t) / 2;
};
addDetail(
  ...[0.035, -0.035].flatMap((z) =>
    both(
      box(
        `cargo snap ${z > 0 ? 'back' : 'front'} R`,
        'thighR',
        [hx + 0.107, P.hipJoint - 0.15, z],
        [0.004, 0.01, 0.01],
        BUCKLE,
        { roll: 3 },
      ),
    ),
  ),
  ...both(
    box(
      'cargo pleat R',
      'thighR',
      [hx + 0.1015, P.hipJoint - 0.225, 0],
      [0.003, 0.11, 0.008],
      PANTS_D,
      {
        roll: 3,
      },
    ),
  ),
  ...both(
    hull(
      'slash pocket R',
      'thighR',
      [0, 0, 0],
      [
        [hx + 0.009, P.hipJoint - 0.03],
        [hx + 0.015, P.hipJoint - 0.03],
        [hx + 0.026, P.hipJoint - 0.11],
        [hx + 0.032, P.hipJoint - 0.11],
      ].flatMap(([x, y]) => [
        [x, y, -0.0928],
        [x, y, -0.0898],
      ]),
      PANTS_D,
    ),
  ),
  ...both(
    box(
      'pad buckle R',
      'shinR',
      [hx + 0.0635, P.knee + 0.058, 0.004],
      [0.004, 0.022, 0.018],
      BUCKLE,
    ),
  ),
  ...both(
    box(
      'pad buckle low R',
      'shinR',
      [hx + 0.0655, P.knee - 0.058, 0.012],
      [0.004, 0.022, 0.018],
      BUCKLE,
    ),
  ),
  ...both(
    bar(
      'shin fold R',
      'shinR',
      [hx - 0.017, P.knee - 0.19, shinFront(-0.19)],
      [hx + 0.017, P.knee - 0.205, shinFront(-0.205)],
      0.004,
      PANTS_D,
    ),
  ),
  ...both(
    bar(
      'shin fold low R',
      'shinR',
      [hx - 0.016, P.knee - 0.215, shinFront(-0.215)],
      [hx + 0.016, P.knee - 0.228, shinFront(-0.228)],
      0.004,
      PANTS_D,
    ),
  ),
);

// Boots: eyelets down both edges of the laces.
for (const side of [1, -1])
  for (const t of [0.1, 0.37, 0.63, 0.9])
    addDetail(
      ...both(
        box(
          `eyelet ${side > 0 ? 'out' : 'in'} ${Math.round(t * 100)} R`,
          'footR',
          [hx + side * 0.026, lerp(0.128, 0.092, t) + 0.002, lerp(-0.042, -0.124, t)],
          [0.006, 0.006, 0.006],
          BUCKLE,
        ),
      ),
    );

// Sleeves and gloves: a tab on each cuff, and each glove's wrist strap, a band round it.
addDetail(
  ...both(
    box(
      'cuff tab R',
      'forearmR',
      [elbowX + 0.22, P.shoulder + 0.047, 0],
      [0.03, 0.004, 0.024],
      SHIRT_D,
    ),
  ),
  ...both(
    loft(
      'wrist strap R',
      'handR',
      [elbowX + P.forearm, P.shoulder, 0],
      [
        [0, 0.0502, 0.0781],
        [0.02, 0.0477, 0.0835],
      ],
      GLOVE_D,
      { sides: 6, roll: -90 },
    ),
  ),
);

const skeletonFile = 'content/characters/skeleton.json';
const sk = JSON.parse(readFileSync(skeletonFile, 'utf8'));
const OFFSETS = {
  hips: [0, P.hips, 0],
  spine: [0, P.spine - P.hips, 0],
  chest: [0, P.chest - P.spine, 0],
  neck: [0, P.neck - P.chest, 0],
  head: [0, P.head - P.neck, 0],
  clavicleL: [-P.clavicleX, P.clavicle - P.chest, 0],
  upperArmL: [P.clavicleX - P.shoulderX, P.shoulder - P.clavicle, 0],
  forearmL: [-P.upperArm, 0, 0],
  handL: [-P.forearm, 0, 0],
  clavicleR: [P.clavicleX, P.clavicle - P.chest, 0],
  upperArmR: [P.shoulderX - P.clavicleX, P.shoulder - P.clavicle, 0],
  forearmR: [P.upperArm, 0, 0],
  handR: [P.forearm, 0, 0],
  thighL: [-P.hipJointX, P.hipJoint - P.hips, 0],
  shinL: [0, P.knee - P.hipJoint, 0],
  footL: [0, P.ankle - P.knee, 0],
  thighR: [P.hipJointX, P.hipJoint - P.hips, 0],
  shinR: [0, P.knee - P.hipJoint, 0],
  footR: [0, P.ankle - P.knee, 0],
};
for (const b of sk.bones) b.offset = OFFSETS[b.name].map(r3);
writeFileSync(skeletonFile, JSON.stringify(sk, null, 2) + '\n');

const bodyFile = 'content/characters/body.json';
const body = JSON.parse(readFileSync(bodyFile, 'utf8'));
body.colors = { skin: SKIN, top: SHIRT, bottom: PANTS, hands: GLOVE, feet: BOOT };
body.model = { parts: parts.map(clean) };
body.detail = { parts: detail.map(clean) };
writeFileSync(bodyFile, JSON.stringify(body, null, 2) + '\n');
console.log(`${parts.length} parts, ${detail.length} detail`);
