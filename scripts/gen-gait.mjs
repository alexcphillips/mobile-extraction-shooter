// Writes the upright cycles (CH-4a; the stances CH-5a): content/animations/<id>.json, the
// legs layer, and <id>-upper.json, the upper layer that goes with it (the spine and head
// leaning back against the hips' lean and breathing, and the arms' swing for empty hands),
// from a few numbers per gait (GAITS below): idle, walk, run, sprint, crouch idle and walk. Each foot follows a path planted on the ground (heel strike, flat,
// heel rise about the toe), moving back at the gait's speed, and the legs reach it by the
// body's own IK (Pose.reach), so a planted foot doesn't slide; the hips ride as high as the
// stance legs reach, with the bounce on top. Left and right are the same path half a cycle
// apart. Check the result with `node scripts/anim-check.mjs --clips` and look at it with
// `node scripts/anim-shot.mjs <id>`.
//
// A crouch is set by how high its head comes (`top`): the hips drop until it does.
//
//   node scripts/gen-gait.mjs [--dry] [--only walk]
import {
  ARMS,
  ARMS_BASE,
  bone,
  DEG,
  degrees,
  euler,
  headTop,
  index,
  legIK,
  lerp,
  LOWER,
  q,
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

/**
 * Per gait: reach (the most of the leg's length a leg is stretched to: a knee
 * kept a little bent doesn't pop straight), ground speed (m/s), cadence (steps a minute), duty (the part of a cycle a foot
 * is down: under a half is a run, with both feet off between steps), front (the part of
 * the stance the foot is ahead of the hip), bounce (m, up and down twice a cycle), lean
 * (degrees forward), lift (m, the swinging ankle over its straight line), strike and rise
 * (degrees: toe up at heel strike, heel up at toe off), riseFrom (the last part of the stance
 * the heel rises over), twist (degrees: the hips turn with
 * the leg going forward, the chest against it), arm swing (degrees each way), elbow
 * (degrees bent, more as the arm comes forward). Optional: width (m, an ankle out from the
 * middle; else under the hip), stagger (m, the left foot ahead of the right), sway (m, the
 * hips over the planted foot, once a cycle), top (m, the head's top: the hips drop to it,
 * a crouch), back (m, the feet ahead of the hips, which sit back over the heels), heel and
 * heelRear (degrees the heels stay up through the stance; the rear foot's, else heel's),
 * toeOut (degrees each foot turns out, the knee over it), chest
 * (degrees the spine leans back against the hips' lean, or on forward under zero; the head
 * is kept level over the rest), breath (degrees the chest rises and falls, once a cycle).
 * Standing still is a gait too: no speed, a foot always down.
 */
const STILL = {
  speed: 0,
  duty: 1,
  front: 0,
  lift: 0,
  strike: 0,
  rise: 0,
  riseFrom: 0.01,
  twist: 0,
  armSwing: 0,
  elbow: 0,
};
const GAITS = {
  idle: {
    ...STILL,
    reach: 0.99,
    cadence: 40,
    width: 0.13,
    stagger: 0.08,
    bounce: 0.004,
    sway: 0.012,
    lean: 2,
    chest: 1,
    breath: 1.5,
  },
  walk: {
    reach: 0.995,
    speed: 1.3,
    cadence: 116,
    duty: 0.6,
    front: 0.42,
    bounce: 0.035,
    lean: 3,
    lift: 0.09,
    strike: 14,
    rise: 28,
    riseFrom: 0.4,
    twist: 5,
    sway: 0.015,
    armSwing: 16,
    elbow: 4,
  },
  run: {
    reach: 0.985,
    speed: 3.5,
    cadence: 172,
    duty: 0.28,
    front: 0.42,
    bounce: 0.02,
    lean: 9,
    chest: 3,
    lift: 0.16,
    strike: 8,
    rise: 34,
    riseFrom: 0.66,
    twist: 7,
    armSwing: 30,
    elbow: 45,
  },
  sprint: {
    reach: 0.985,
    speed: 6,
    cadence: 190,
    duty: 0.2,
    front: 0.4,
    bounce: 0.02,
    lean: 15,
    chest: 5,
    lift: 0.2,
    strike: 0,
    heel: 24,
    rise: 45,
    riseFrom: 0.8,
    twist: 9,
    armSwing: 42,
    elbow: 55,
  },
  'crouch-idle': {
    ...STILL,
    reach: 0.99,
    cadence: 40,
    top: 1.2,
    width: 0.16,
    stagger: 0.28,
    back: -0.04,
    heel: 10,
    heelRear: 55,
    toeOut: 12,
    bounce: 0.002,
    sway: 0.006,
    lean: 27,
    chest: -25,
    breath: 1.2,
  },
  'crouch-walk': {
    reach: 0.99,
    top: 1.2,
    speed: 1.8,
    cadence: 188,
    duty: 0.62,
    front: 0.6,
    back: 0,
    bounce: 0.008,
    lean: 24,
    chest: -40,
    lift: 0.13,
    strike: 0,
    heel: 5,
    rise: 62,
    riseFrom: 0.62,
    twist: 3,
    sway: 0.01,
    width: 0.14,
    armSwing: 10,
    elbow: 10,
  },
};
/** Keys a cycle (the player slerps between them). */
const KEYS = 36;

/** The hip joint below the hips' origin, the knee and the ankle. */
const THIGH = bone('thighR').offset;
const LEG = -bone('shinR').offset[1] - bone('footR').offset[1];
const ANKLE_Y = bone('hips').offset[1] + THIGH[1] - LEG;
/** The sole's heel and toe from the ankle (forward +, up +), from the body's foot. */
const HEEL = [-0.07, -ANKLE_Y];
const TOE = [0.188, -ANKLE_Y];

/** (forward, up) turned toe-up by a (radians). */
const turn = ([f, y], a) => [f * Math.cos(a) - y * Math.sin(a), f * Math.sin(a) + y * Math.cos(a)];

/**
 * A foot at phase p (0: heel strike): its ankle (forward, up, in the hips' ground frame)
 * and its pitch (radians, toe up +).
 */
function foot(g, p, side = 1) {
  const T = 120 / g.cadence;
  const S = g.speed * g.duty * T;
  const front = S * g.front;
  // Flat on the ground, the ankle over its sole, at a point of the stance (0–1).
  const flat = (s) => [front - S * s, ANKLE_Y];
  // On the heel (pitch > 0) or toe (< 0), that point of the sole kept where it is.
  const pivoted = (s, pitch) => {
    const [f, y] = flat(s);
    const pivot = pitch > 0 ? HEEL : TOE;
    const [df, dy] = turn([-pivot[0], -pivot[1]], pitch);
    return [f + pivot[0] + df, y + pivot[1] + dy];
  };
  const STRIKE = 0.15;
  const RISE = g.riseFrom;
  const stance = (s) => {
    const pitch =
      s < STRIKE
        ? g.strike * DEG * (1 - smooth(s / STRIKE))
        : s > 1 - RISE
          ? -g.rise * DEG * smooth((s - (1 - RISE)) / RISE)
          : 0;
    // Heels up through the stance: the rear foot (the right, with a stagger) its own way.
    const heel = side > 0 && g.heelRear !== undefined ? g.heelRear : (g.heel ?? 0);
    const up = Math.min(pitch, -heel * DEG);
    return { at: pivoted(s, pitch > 0 ? pitch : up), pitch: pitch > 0 ? pitch : up };
  };
  if (p < g.duty) return stance(p / g.duty);
  // The swing: from toe off back to the next heel strike, lifted on the way. It leaves and
  // lands at the ground's speed (moving back under the body), so the foot doesn't scuff
  // forward over the ground as it comes up or goes down. Its pitch follows the shin (legs).
  const s = (p - g.duty) / (1 - g.duty);
  const off = stance(1);
  const on = stance(0);
  const v = -g.speed * (1 - g.duty) * T;
  const h = [
    2 * s ** 3 - 3 * s ** 2 + 1,
    s ** 3 - 2 * s ** 2 + s,
    -2 * s ** 3 + 3 * s ** 2,
    s ** 3 - s ** 2,
  ];
  return {
    at: [
      h[0] * off.at[0] + h[1] * v + h[2] * on.at[0] + h[3] * v,
      lerp(off.at[1], on.at[1], smooth(s)) + g.lift * Math.sin(Math.PI * s),
    ],
    pitch: null,
    swing: s,
  };
}

const pitchQ = new THREE.Quaternion();

/** A gait's two clips: the legs (with the hips' move) and the upper body over them. */
function clips(id, g) {
  const T = 120 / g.cadence;
  const times = Array.from({ length: KEYS }, (_, i) => (i * T) / KEYS);
  const phase = (t, side) => (((t / T + (side > 0 ? 0.5 : 0)) % 1) + 1) % 1;
  // The bounce: twice a cycle moving (highest over a planted foot when walking, lowest when
  // running), once standing still (breathing).
  const bounceAt = (t) => {
    if (!g.speed) return g.bounce * Math.cos((2 * Math.PI * t) / T);
    const mid = (g.duty / 2) * T;
    const wave = Math.cos((4 * Math.PI * (t - mid)) / T);
    return g.bounce * (g.duty >= 0.5 ? wave : -wave);
  };
  const hipsY = bone('hips').offset[1] + THIGH[1];
  const width = g.width ?? THIGH[0];
  const ahead = (side) => (g.back ?? 0) + (g.stagger ?? 0) * (side < 0 ? 0.5 : -0.5);
  // Per sample, how high the hips may ride: every foot's leg reaching it at most `reach`
  // of its length.
  const N = 240;
  const raw = Array.from({ length: N }, (_, i) => {
    const t = (i * T) / N;
    let most = Infinity;
    for (const side of [-1, 1]) {
      const { at } = foot(g, phase(t, side), side);
      const dx = width - THIGH[0];
      const up = Math.sqrt((g.reach * LEG) ** 2 - (at[0] + ahead(side)) ** 2 - dx * dx);
      most = Math.min(most, at[1] + up - hipsY);
    }
    return most;
  });
  // The hips ride as high as the legs reach, less the bounce; a crouch lower, where its
  // head comes to `top`.
  let base = Math.min(...raw.map((h, i) => h - bounceAt((i * T) / N)));
  const pose = new ts.Pose(skeleton);
  const target = new THREE.Vector3();
  const rot = new THREE.Quaternion();
  const bend = {};
  if (g.top !== undefined) {
    let lo = base - 0.8;
    let hi = base;
    for (let k = 0; k < 30; k++) {
      const mid = (lo + hi) / 2;
      place(0, mid);
      if (headTop(pose) > g.top) hi = mid;
      else lo = mid;
    }
    base = (lo + hi) / 2;
  }
  const hipsAt = (t) => base + bounceAt(t);
  // The foot's bend at toe off and heel strike (local to the shin), which a swinging foot
  // blends between. (The right foot's phase is half a cycle on from the clip's time.)
  const rightAt = (p) => ((((p - 0.5) % 1) + 1) % 1) * T;
  if (g.speed)
    for (const [k, t] of Object.entries({ off: rightAt(g.duty - 1e-6), on: rightAt(0) })) {
      place(t, hipsAt(t));
      bend[k] = new THREE.Quaternion().fromArray(pose.local, index.footR * 4);
    }
  const lower = Object.fromEntries(LOWER.map((b) => [b, []]));
  const upper = Object.fromEntries(UPPER.map((b) => [b, []]));
  const move = [];
  let sideways = 0;
  for (const t of times) {
    place(t, hipsAt(t));
    for (const b of LOWER) lower[b].push([r3(t), ...degrees(pose, b)]);
    for (const b of UPPER) upper[b].push([r3(t), ...degrees(pose, b)]);
    move.push([r3(t), r3(pose.move[0]), r3(pose.move[1]), 0]);
    sideways = Math.max(sideways, Math.abs(pose.move[0]));
  }
  // Every bone keyed in a clip is keyed the whole way: drop an upper bone that never moves
  // off its rest (no swing, no lean), so the clip is no bigger than it needs.
  for (const b of UPPER)
    if (upper[b].every((k) => k[1] === 0 && k[2] === 0 && k[3] === 0)) delete upper[b];

  /** The whole body at time t, the hips at height y off their rest. */
  function place(t, y) {
    pose.reset();
    // The hips over the planted foot: left (−x) in the left foot's stance.
    const sway = (g.sway ?? 0) * -Math.cos(2 * Math.PI * (t / T - (g.duty < 1 ? g.duty / 2 : 0)));
    pose.move[0] = r3(sway);
    pose.move[1] = y;
    // Lean forward (−x tips the top forward); turn with the right leg coming forward.
    const pR = phase(t, 1);
    const yaw = g.twist * DEG * Math.cos(2 * Math.PI * pR);
    q.setFromEuler(euler.set(-g.lean * DEG, yaw, 0, 'YXZ')).toArray(pose.local, index.hips * 4);
    pose.update();
    for (const side of [-1, 1]) {
      const { at, pitch, swing } = foot(g, phase(t, side), side);
      const s = side > 0 ? 'R' : 'L';
      target.set(width * side, at[1], -(at[0] + ahead(side)));
      // Toes turned out (a wide stance), the knee over them.
      const out = -side * (g.toeOut ?? 0) * DEG;
      rot.setFromAxisAngle(Y, out).multiply(pitchQ.setFromAxisAngle(X, pitch ?? 0));
      legIK(pose, s, target, rot, out);
      if (swing !== undefined && bend.off && bend.on) {
        // Mirrored for the left foot: its y and z turns the other way.
        const from = bend.off.clone();
        const to = bend.on.clone();
        if (side < 0) for (const qq of [from, to]) qq.set(qq.x, -qq.y, -qq.z, qq.w);
        // The toe comes up early in the swing, to clear the ground.
        from.slerp(to, smooth(Math.min(1, swing * 2))).toArray(pose.local, index[`foot${s}`] * 4);
        pose.update();
      }
    }
    // The upper body: the spine back against the lean, the head level over the rest, the
    // chest breathing, the spine turning against the hips; the arms hang and swing.
    for (const b of ARMS)
      pose.local.set(ARMS_BASE.local.subarray(index[b] * 4, index[b] * 4 + 4), index[b] * 4);
    const chest = (g.chest ?? 0) * DEG;
    const level = (g.lean - (g.chest ?? 0)) * DEG;
    const breath = (g.breath ?? 0) * DEG * Math.sin((2 * Math.PI * t) / T);
    pose.turnLocal(index.spine, X, chest / 2);
    pose.turnLocal(index.chest, X, chest / 2 + breath);
    pose.turnLocal(index.neck, X, level * 0.5 - breath);
    pose.turnLocal(index.head, X, level * 0.5);
    // The arms hang toward the ground, not along a torso tipped forward.
    const tip = (g.lean - Math.min(0, g.chest ?? 0)) * DEG;
    for (const s of ['L', 'R']) pose.turnLocal(index[`upperArm${s}`], X, tip * 0.7);
    pose.turnLocal(index.spine, Y, -yaw);
    if (g.armSwing || g.elbow) {
      // The right arm forward as the left leg is (the right foot's phase half a cycle on).
      const w = Math.sin(2 * Math.PI * (t / T) - Math.PI / 2);
      for (const [s, side] of [
        ['R', w],
        ['L', -w],
      ]) {
        pose.turnLocal(index[`upperArm${s}`], X, g.armSwing * DEG * side);
        const bend = g.elbow * (1 + 0.4 * side);
        pose.turnLocal(index[`forearm${s}`], Y, ARMS_BASE.hinge[s] * bend * DEG);
      }
    }
    pose.update();
  }
  const legsClip = {
    formatVersion: 1,
    id,
    layer: 'lower',
    length: r3(T),
    loop: true,
    ...(g.speed ? { speed: g.speed } : {}),
    keys: lower,
    move,
  };
  const upperClip = {
    formatVersion: 1,
    id: `${id}-upper`,
    layer: 'upper',
    length: r3(T),
    loop: true,
    keys: upper,
  };
  return [legsClip, upperClip];
}

writeClips(
  Object.entries(GAITS)
    .filter(([id]) => !only || only === id)
    .flatMap(([id, g]) => clips(id, g)),
  dry,
);
