// Writes the clips that aren't upright cycles (CH-5a): content/animations/<id>.json (the
// legs layer, with the hips' move) and <id>-upper.json (the upper body), for prone-idle and
// crawl (lying face down, built in code: the torso set on the floor, the hands and the
// pushing feet by IK, a pushing foot planted on the ground as gen-gait's are), and air (the
// jump's loop), vault and death (a few key poses eased between; death settles its body on
// the floor). Check the result with `node scripts/anim-check.mjs --clips` and look at it with
// `node scripts/anim-shot.mjs <id>` or the item editor's clips tab.
//
//   node scripts/gen-poses.mjs [--dry] [--only crawl]
import {
  armIK,
  ARMS,
  ARMS_BASE,
  bone,
  DEG,
  degrees,
  index,
  legIK,
  lerp,
  LOWER,
  lowest,
  r3,
  skeleton,
  smooth,
  THREE,
  ts,
  UPPER,
  writeClips,
  X,
  Y,
} from './mapkit/clip-kit.mjs';

const args = process.argv.slice(2);
const dry = args.includes('--dry');
const only = args.includes('--only') ? args[args.indexOf('--only') + 1] : null;

const Z = new THREE.Vector3(0, 0, 1);
/** A hip joint lying face down: out from the hips' origin, and back toward the feet. */
const HIP_OUT = bone('thighR').offset[0];
const HIP_BACK = -bone('thighR').offset[1];
/** How high off the floor a body lying down rests its lowest point (m). */
const REST = 0.002;
const pose = new ts.Pose(skeleton);
const euler = new THREE.Euler(0, 0, 0, 'YXZ');
const q = new THREE.Quaternion();
const qa = new THREE.Quaternion();
const qb = new THREE.Quaternion();
const v = new THREE.Vector3();
const to = new THREE.Vector3();
const pole = new THREE.Vector3();
const rot = new THREE.Quaternion();

/** A bone's local rotation from Euler degrees [x, y, z] (as clips are written). */
const set = (b, d) =>
  q
    .setFromEuler(euler.set(d[0] * DEG, d[1] * DEG, d[2] * DEG, 'YXZ'))
    .toArray(pose.local, index[b] * 4);
/** The arms hanging, then turned: forward (about x), out from the side, the elbow bent. */
function arms(spec = {}) {
  for (const b of ARMS)
    pose.local.set(ARMS_BASE.local.subarray(index[b] * 4, index[b] * 4 + 4), index[b] * 4);
  for (const [s, side] of [
    ['L', -1],
    ['R', 1],
  ]) {
    const a = spec[s] ?? spec.both ?? [0, 0, 0];
    pose.turnLocal(index[`upperArm${s}`], X, a[0] * DEG);
    pose.turnLocal(index[`upperArm${s}`], Z, side * a[1] * DEG);
    pose.turnLocal(index[`forearm${s}`], Y, ARMS_BASE.hinge[s] * a[2] * DEG);
  }
}
/** The hips' move set so the body's lowest point (or only these bones') rests on the floor. */
function toFloor(only = null) {
  pose.update();
  pose.move[1] += REST - lowest(pose, only);
  pose.update();
}

/** Samples place(t) into a legs clip and its upper clip. */
function sample(id, length, loop, place, { speed, rate = 30 } = {}) {
  const n = loop ? Math.round(length * rate) : Math.round(length * rate) + 1;
  const lower = Object.fromEntries(LOWER.map((b) => [b, []]));
  const upper = Object.fromEntries(UPPER.map((b) => [b, []]));
  const move = [];
  for (let i = 0; i < n; i++) {
    const t = loop ? (i * length) / n : (i * length) / (n - 1);
    place(t);
    for (const b of LOWER) lower[b].push([r3(t), ...degrees(pose, b)]);
    for (const b of UPPER) upper[b].push([r3(t), ...degrees(pose, b)]);
    move.push([r3(t), r3(pose.move[0]), r3(pose.move[1]), r3(pose.move[2])]);
  }
  for (const b of UPPER)
    if (upper[b].every((k) => k[1] === 0 && k[2] === 0 && k[3] === 0)) delete upper[b];
  const head = { formatVersion: 1, layer: 'lower', length: r3(length), loop };
  return [
    { ...head, id, ...(speed ? { speed } : {}), keys: lower, move },
    { formatVersion: 1, id: `${id}-upper`, layer: 'upper', length: r3(length), loop, keys: upper },
  ];
}

// ---- Lying face down ----

/**
 * The body lying face down at time t of a crawl cycle (or still, with no speed): the torso
 * on the floor, the head up to look ahead, each foot on its inner edge and each hand by IK.
 * Each leg and the other side's arm push together: planted, then brought forward clear of
 * the floor. A planted foot or hand stays put on the ground while the body goes on.
 */
function prone(t, c) {
  pose.reset();
  const phase = (side) => (((t / c.T + (side > 0 ? 0.5 : 0)) % 1) + 1) % 1;
  // The torso: face down, rolling a little toward the leg drawn up.
  const roll = c.roll * Math.sin((2 * Math.PI * t) / c.T);
  const breath = c.breath * Math.sin((2 * Math.PI * t) / c.T);
  set('hips', [-90, roll * 0.5, roll]);
  set('spine', [c.arch / 2, -roll * 0.5, 0]);
  set('chest', [c.arch / 2 + breath, 0, 0]);
  set('neck', [c.look / 2 - breath, 0, 0]);
  set('head', [c.look / 2, 0, 0]);
  arms();
  pose.move[2] = 0;
  // The pelvis and chest on the floor, then the limbs; and the body raised as far as any of
  // it (a thigh, a knee, an elbow) still went into the floor, and the limbs placed again
  // (their targets are on the floor, so a planted foot stays put).
  toFloor(['hips', 'spine', 'chest']);
  for (let pass = 0; pass < 4; pass++) {
    for (const side of [-1, 1]) {
      const s = side > 0 ? 'R' : 'L';
      // A leg: the foot out to the side, the knee out over it; the foot on its inner edge.
      const leg = stroke(c, phase(side), c.leg);
      const f = footAt(c, s, side);
      // From the hips' own point, not the rolling thigh: a planted foot stays put.
      pose.position(index.hips, v);
      to.set(side * (HIP_OUT + leg.out), f.ankle + leg.lift, v.z + HIP_BACK + leg.back);
      pole.set(side, -c.kneeDown, 0).normalize();
      legIK(pose, s, to, f.rot, 0, pole);
      // An arm (the other side's phase): the hand on the floor ahead, the elbow down and out.
      const arm = stroke(c, phase(-side), c.arm);
      pose.position(index[`upperArm${s}`], v);
      to.set(v.x + side * arm.out, REST + c.wrist + arm.lift, v.z - arm.back);
      pole.set(side * 0.6, -1, 0.2).normalize();
      pose.rotation(index.chest, rot);
      rot.multiply(qa.setFromEuler(euler.set(-90 * DEG, 0, 0, 'YXZ')));
      // Reached, the hand relaxed on the end of the forearm, then raised as far as the arm
      // went into the floor and reached again.
      const h = index[`hand${s}`] * 4;
      for (let k = 0; k < 3; k++) {
        armIK(pose, s, to, pole, rot);
        pose.local.set(ARMS_BASE.local.subarray(h, h + 4), h);
        pose.update();
        to.y += Math.max(0, REST - lowest(pose, [`upperArm${s}`, `forearm${s}`, `hand${s}`]));
      }
    }
    pose.update();
    const low = lowest(pose);
    if (low >= REST - 1e-4) break;
    pose.move[1] += REST - low;
    pose.update();
  }
  pose.update();
}

/**
 * A lying foot's world rotation (relaxed: pointed back as far as the ankle goes, from a leg
 * at the middle of its stroke), held while it's planted so it can't skid; and how high its
 * ankle rides so the foot rests on the floor.
 */
const feet = new Map();
function footAt(c, s, side) {
  const key = `${c.id}${s}`;
  if (feet.has(key)) return feet.get(key);
  const keep = Float32Array.from(pose.local);
  const move = [...pose.move];
  pose.position(index.hips, v);
  to.set(side * (HIP_OUT + c.leg.out), 0.1, v.z + HIP_BACK + (c.leg.from + c.leg.to) / 2);
  pole.set(side, -c.kneeDown, 0).normalize();
  pose.rotation(index[`foot${s}`], rot);
  legIK(pose, s, to, rot, 0, pole);
  set(`foot${s}`, c.foot);
  pose.update();
  const f = { rot: pose.rotation(index[`foot${s}`], new THREE.Quaternion()), ankle: 0 };
  f.ankle = REST + pose.position(index[`foot${s}`], v).y - lowest(pose, [`foot${s}`]);
  feet.set(key, f);
  pose.local.set(keep);
  pose.move.set(move);
  pose.update();
  return f;
}

/**
 * One limb's stroke at phase p: planted (duty), going back under the body at its speed from
 * `from` to `to` (m behind or ahead of the joint), then brought forward, lifted `lift` and
 * swung `out` a little wider. Still (no speed): held at `from`.
 */
function stroke(c, p, l) {
  if (!c.speed) return { back: l.from, out: l.out, lift: 0 };
  if (p < c.duty) {
    const s = p / c.duty;
    return { back: lerp(l.from, l.to, s), out: l.out, lift: 0 };
  }
  const s = (p - c.duty) / (1 - c.duty);
  return {
    back: lerp(l.to, l.from, smooth(s)),
    out: l.out + l.wide * Math.sin(Math.PI * s),
    lift: l.lift * Math.sin(Math.PI * s),
  };
}

/** The low crawl: a leg pushing as the other side's arm pulls. */
const CRAWL = {
  id: 'crawl',
  speed: 0.8,
  duty: 0.5,
  roll: 6,
  breath: 0,
  arch: 10,
  look: 70,
  wrist: 0.04,
  // The knees out to the side; the feet pointed back (local degrees to the shin).
  kneeDown: -0.1,
  foot: [15, 0, 0],
  // Behind the hip: drawn up, then pushed out straight.
  leg: { from: 0.42, to: 0.68, out: 0.22, lift: 0.08, wide: 0.06 },
  // Ahead of the shoulder, propped on the forearms: a short shuffle, not a pull (the legs
  // push), so the hands skim the floor.
  arm: { from: 0.38, to: 0.26, out: 0.14, lift: 0.03, wide: 0.01 },
};
CRAWL.T = (CRAWL.leg.to - CRAWL.leg.from) / (CRAWL.speed * CRAWL.duty);

/** Lying still, propped on the forearms, breathing. */
const PRONE = {
  ...CRAWL,
  id: 'prone-idle',
  speed: 0,
  T: 3,
  roll: 0,
  breath: 1.2,
  leg: { ...CRAWL.leg, from: 0.72, out: 0.18 },
  arm: { ...CRAWL.arm, from: 0.32, out: 0.15 },
};

// ---- Key poses ----

/**
 * A one-shot or loop from key poses: { t, hips: [x, y, z] (degrees), move: [x, y, z] (m off
 * the hips' rest), bones: { name: [x, y, z] }, arms: { L, R, both: [forward, out, elbow] },
 * floor: true (rest the body on the floor) }. Between keys each bone eases (smoothstep).
 */
function keyed(keys, loop, length) {
  const at = (k) => {
    pose.reset();
    set('hips', k.hips ?? [0, 0, 0]);
    for (const [b, d] of Object.entries(k.bones ?? {})) set(b, d);
    arms(k.arms);
    pose.move[0] = k.move?.[0] ?? 0;
    pose.move[1] = k.move?.[1] ?? 0;
    pose.move[2] = k.move?.[2] ?? 0;
    pose.update();
    if (k.floor) toFloor();
    return { local: Float32Array.from(pose.local), move: [...pose.move] };
  };
  const posed = keys.map(at);
  return (t) => {
    const list = loop ? [...keys, { ...keys[0], t: length }] : keys;
    const ps = loop ? [...posed, posed[0]] : posed;
    let i = 0;
    while (i < list.length - 2 && t > list[i + 1].t) i++;
    const s = smooth(Math.min(1, Math.max(0, (t - list[i].t) / (list[i + 1].t - list[i].t))));
    pose.reset();
    for (let b = 0; b < skeleton.count; b++) {
      qa.fromArray(ps[i].local, b * 4);
      qb.fromArray(ps[i + 1].local, b * 4);
      qa.slerp(qb, s).toArray(pose.local, b * 4);
    }
    for (let k = 0; k < 3; k++) pose.move[k] = lerp(ps[i].move[k], ps[i + 1].move[k], s);
    pose.update();
    // Nothing goes through the floor on the way down.
    const low = lowest(pose);
    if (low < REST) {
      pose.move[1] += REST - low;
      pose.update();
    }
  };
}

const legs = (l, r) => ({
  thighL: l[0],
  shinL: l[1],
  footL: l[2],
  thighR: r[0],
  shinR: r[1],
  footR: r[2],
});

/** In the air: knees drawn up a little, one more than the other; arms out for balance. */
const AIR = [
  {
    t: 0,
    bones: {
      ...legs(
        [
          [30, 0, 0],
          [-55, 0, 0],
          [-20, 0, 0],
        ],
        [
          [12, 0, 0],
          [-35, 0, 0],
          [-25, 0, 0],
        ],
      ),
      spine: [6, 0, 0],
    },
    arms: { both: [5, 25, 15] },
  },
  {
    t: 0.4,
    bones: {
      ...legs(
        [
          [24, 0, 0],
          [-48, 0, 0],
          [-22, 0, 0],
        ],
        [
          [16, 0, 0],
          [-40, 0, 0],
          [-22, 0, 0],
        ],
      ),
      spine: [4, 0, 0],
    },
    arms: { both: [3, 30, 12] },
  },
];

/** Over a waist-high wall in the sim's vault time: knees tucked high, a hand down on it. */
const VAULT = [
  {
    t: 0,
    bones: legs(
      [
        [25, 0, 0],
        [-40, 0, 0],
        [0, 0, 0],
      ],
      [
        [-10, 0, 0],
        [-20, 0, 0],
        [-10, 0, 0],
      ],
    ),
    arms: { both: [20, 5, 30] },
  },
  {
    t: 0.22,
    hips: [-15, 0, 0],
    bones: {
      ...legs(
        [
          [105, 0, 10],
          [-125, 0, 0],
          [-20, 0, 0],
        ],
        [
          [95, 0, -5],
          [-120, 0, 0],
          [-20, 0, 0],
        ],
      ),
      spine: [-10, 0, 0],
      neck: [12, 0, 0],
      head: [10, 0, 0],
    },
    arms: { L: [55, 10, 15], R: [30, 35, 40] },
  },
  {
    t: 0.5,
    bones: legs(
      [
        [20, 0, 0],
        [-35, 0, 0],
        [10, 0, 0],
      ],
      [
        [5, 0, 0],
        [-25, 0, 0],
        [5, 0, 0],
      ],
    ),
    arms: { both: [15, 15, 30] },
  },
];

/** Shot dead: the knees go, the body tips back and lands on its back, limp. */
const DEATH = [
  {
    t: 0,
    bones: legs(
      [
        [0, 0, 0],
        [0, 0, 0],
        [0, 0, 0],
      ],
      [
        [0, 0, 0],
        [0, 0, 0],
        [0, 0, 0],
      ],
    ),
  },
  {
    t: 0.3,
    hips: [8, 0, 0],
    move: [0, -0.22, 0.05],
    bones: {
      ...legs(
        [
          [45, 0, -5],
          [-85, 0, 0],
          [25, 0, 0],
        ],
        [
          [35, 0, 5],
          [-70, 0, 0],
          [22, 0, 0],
        ],
      ),
      spine: [-12, 0, 0],
      neck: [-10, 0, 0],
    },
    arms: { both: [20, 20, 25] },
  },
  {
    t: 0.65,
    hips: [55, 0, 0],
    move: [0, -0.6, 0.3],
    bones: {
      ...legs(
        [
          [60, 0, -8],
          [-70, 0, 0],
          [10, 0, 0],
        ],
        [
          [50, 0, 8],
          [-60, 0, 0],
          [10, 0, 0],
        ],
      ),
      spine: [-5, 0, 0],
      neck: [-15, 0, 0],
      head: [-10, 0, 0],
    },
    arms: { L: [-15, 50, 25], R: [-10, 55, 20] },
  },
  {
    t: 1.1,
    hips: [88, 0, 0],
    move: [0, -0.8, 0.5],
    floor: true,
    bones: {
      ...legs(
        [
          [12, 30, -10],
          [-18, 0, 0],
          [-30, 0, 0],
        ],
        [
          [6, -35, 12],
          [-10, 0, 0],
          [-30, 0, 0],
        ],
      ),
      spine: [4, 0, 0],
      neck: [0, 25, 0],
      head: [-8, 20, 10],
    },
    arms: { L: [10, 70, 25], R: [-5, 80, 15] },
  },
];

const CLIPS = {
  'prone-idle': () => sample('prone-idle', PRONE.T, true, (t) => prone(t, PRONE)),
  crawl: () => sample('crawl', CRAWL.T, true, (t) => prone(t, CRAWL), { speed: CRAWL.speed }),
  air: () => sample('air', 0.8, true, keyed(AIR, true, 0.8)),
  vault: () => sample('vault', 0.5, false, keyed(VAULT, false, 0.5)),
  death: () => sample('death', 1.1, false, keyed(DEATH, false, 1.1)),
};

writeClips(
  Object.entries(CLIPS)
    .filter(([id]) => !only || only === id)
    .flatMap(([, make]) => make()),
  dry,
);
