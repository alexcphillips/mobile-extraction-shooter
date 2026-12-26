import { modelShapes, type ModelPart, type ModelShape, type SkeletonBone } from '@mes/shared';
import * as THREE from 'three';

/*
 * How a knife is held, by a body and in first person alike: a closed fist round the handle,
 * the back of the hand to the knife's right (+x), the knuckles on the edge's side (−y) and
 * the blade out past the thumb. A knife's frame is a gun's: the blade along −z, its edge
 * down. The body's own hand is one open piece, so while a knife is held the fist is drawn in
 * its place (render/body-model.ts → bodyGeometry).
 */

type Point = readonly [number, number, number];

/**
 * The blade leans this far (radians) from the thumb toward the knuckles, as a handle lies
 * slantwise across a palm. It's what keeps the wrist nearly straight with the point forward.
 */
const SLANT = 0.6;
const C = Math.cos(SLANT);
const S = Math.sin(SLANT);
/** The handle's middle in the hand's rest frame (fingers +x, palm down, thumb −z). */
const PALM = new THREE.Vector3(0.075, -0.03, 0);

/** The knife's axes in the hand's rest frame: x the back of the hand, −z the blade. */
const TURN = new THREE.Matrix4().makeBasis(
  new THREE.Vector3(0, 1, 0),
  new THREE.Vector3(-C, 0, -S),
  new THREE.Vector3(-S, 0, C),
);
/** The hand's turn in the knife's frame. */
export const HAND_ON_KNIFE = new THREE.Quaternion().setFromRotationMatrix(TURN).invert();

/** The knife's turn in the hand's frame. */
const KNIFE_IN_HAND = new THREE.Quaternion().setFromRotationMatrix(TURN);

const v = new THREE.Vector3();

/** A right arm in first person, relative to the camera. */
export interface ArmKey {
  wrist: THREE.Vector3;
  /** Where the sleeve runs toward, out of view. */
  elbow: THREE.Vector3;
  /** The hand's turn. */
  hand: THREE.Quaternion;
}

const UP = new THREE.Vector3(0, 1, 0);
const about = (x: number, y: number, z: number, angle: number): THREE.Quaternion =>
  new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(x, y, z), angle);

/**
 * An arm keyed as an arm, so a wrist can't be keyed broken: the hand lies along the forearm
 * (elbow to wrist), rolled about it (0 the palm down, a quarter turn the thumb up, a half
 * turn the palm up), then bent at the wrist toward the little finger (`ulnar`) and toward
 * the palm (`flex`), in radians. What's in the hand follows from that.
 */
export function armKey(wrist: Point, elbow: Point, roll: number, ulnar = 0, flex = 0): ArmKey {
  const w = new THREE.Vector3(...wrist);
  const e = new THREE.Vector3(...elbow);
  const x = w.clone().sub(e).normalize();
  const z = x.clone().cross(UP).normalize();
  const y = z.clone().cross(x);
  const hand = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
  hand
    .multiply(about(1, 0, 0, roll))
    .multiply(about(0, 1, 0, -ulnar))
    .multiply(about(0, 0, 1, -flex));
  return { wrist: w, elbow: e, hand };
}

/** The knife's turn in a hand turned `hand`. */
export function knifeTurnIn(hand: THREE.Quaternion, out: THREE.Quaternion): THREE.Quaternion {
  return out.copy(hand).multiply(KNIFE_IN_HAND);
}

/** Where the handle's middle is, in the fist of a hand turned `hand` at `wrist`. */
export function palmOf(
  wrist: THREE.Vector3,
  hand: THREE.Quaternion,
  out: THREE.Vector3,
): THREE.Vector3 {
  return out.copy(PALM).applyQuaternion(hand).add(wrist);
}

const FOREARM = new THREE.Vector3(-1, 0, 0);
const hq = new THREE.Quaternion();

/**
 * How far a wrist is bent (radians): between the forearm a knife's hand lies along and the
 * drawn one, from its wrist toward `toElbow` (a unit vector).
 */
export function wristBend(knifeTurn: THREE.Quaternion, toElbow: THREE.Vector3): number {
  hq.copy(knifeTurn).multiply(HAND_ON_KNIFE);
  return v.copy(FOREARM).applyQuaternion(hq).angleTo(toElbow);
}

/** The knife relative to the right hand, its grip (in its own frame) in the fist. */
export function knifeInHand(grip: Point, out: THREE.Matrix4): THREE.Matrix4 {
  out.copy(TURN);
  v.fromArray(grip).applyMatrix4(TURN).negate().add(PALM);
  return out.setPosition(v);
}

/** The wrist from the grip, in the knife's frame. */
const WRIST = PALM.clone().negate().applyQuaternion(HAND_ON_KNIFE);

/** Rings about the line from a to b, each at a share of it: [share, width, depth]. */
export function tube(
  name: string,
  a: THREE.Vector3,
  b: THREE.Vector3,
  rings: readonly Point[],
  color: string,
  sides = 6,
): ModelPart {
  const d = b.clone().sub(a);
  const len = d.length();
  d.divideScalar(len);
  const deg = THREE.MathUtils.RAD2DEG;
  return {
    type: 'loft',
    name,
    pos: [a.x, a.y, a.z],
    yaw: Math.atan2(d.x, d.z) * deg,
    pitch: Math.acos(d.y) * deg,
    roll: 0,
    sides,
    rings: rings.map(([t, w, h]) => [t * len, w, h]),
    color,
  };
}

/** Each finger's place along the handle, its width, and how far its tip reaches back up. */
const FINGERS: readonly Point[] = [
  [-0.034, 0.021, 0.006],
  [-0.0115, 0.022, 0.009],
  [0.0115, 0.0215, 0.007],
  [0.033, 0.019, 0.002],
];

/** The gloved right fist round a handle, in the knife's frame. */
function fistParts(grip: Point, glove: string, dark: string): ModelPart[] {
  const g = new THREE.Vector3(...grip);
  const at = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z).add(g);
  const wrist = WRIST.clone().add(g);
  // Along the back of the hand from the wrist, and across it toward the thumb.
  const out = new THREE.Vector3(1, 0, 0).applyQuaternion(HAND_ON_KNIFE);
  const thumb = new THREE.Vector3(0, 0, -1).applyQuaternion(HAND_ON_KNIFE);
  const back: [number, number, number][] = [];
  for (const side of [-1, 1])
    for (const x of [-0.02, 0.02]) {
      const p = wrist.clone().addScaledVector(thumb, side * 0.032);
      back.push([p.x + x, p.y, p.z]);
    }
  for (const z of [-0.044, 0.042])
    back.push(
      [g.x + 0.013, g.y + 0.014, g.z + z],
      [g.x + 0.036, g.y + 0.004, g.z + z],
      [g.x + 0.031, g.y - 0.02, g.z + z],
      [g.x + 0.013, g.y - 0.02, g.z + z],
    );
  const parts: ModelPart[] = [
    {
      type: 'hull',
      name: 'back of the hand',
      pos: [0, 0, 0],
      yaw: 0,
      pitch: 0,
      roll: 0,
      points: back,
      color: glove,
    },
    tube(
      'wrist strap',
      wrist.clone().addScaledVector(out, -0.014),
      wrist.clone().addScaledVector(out, 0.008),
      [
        [0, 0.05, 0.068],
        [1, 0.048, 0.068],
      ],
      dark,
      8,
    ),
  ];
  for (const [z, wide, tip] of FINGERS) {
    // From the knuckle under the handle, then up its far side: the fingertip.
    parts.push({
      type: 'hull',
      name: 'finger',
      pos: [g.x, g.y, g.z + z],
      yaw: 0,
      pitch: 0,
      roll: 0,
      points: [-wide / 2, wide / 2].flatMap((w): [number, number, number][] => [
        [0.032, -0.012, w],
        [0.024, -0.034, w],
        [-0.02, -0.034, w],
        [-0.03, -0.022, w],
        [-0.012, -0.012, w],
      ]),
      color: glove,
    });
    parts.push({
      type: 'hull',
      name: 'fingertip',
      pos: [g.x, g.y, g.z + z],
      yaw: 0,
      pitch: 0,
      roll: 0,
      points: [-wide / 2 + 0.001, wide / 2 - 0.001].flatMap((w): [number, number, number][] => [
        [-0.0125, -0.02, w],
        [-0.0285, -0.021, w],
        [-0.028, tip, w],
        [-0.0135, tip + 0.003, w],
      ]),
      color: glove,
    });
  }
  // The thumb: over the handle's back and down onto the first finger.
  const joint = at(-0.016, 0.022, -0.046);
  parts.push(
    tube(
      'thumb',
      at(0.02, 0.034, -0.012),
      joint,
      [
        [0, 0.03, 0.03],
        [1.08, 0.021, 0.021],
      ],
      glove,
    ),
    tube(
      'thumb tip',
      joint,
      at(-0.03, 0.002, -0.05),
      [
        [-0.1, 0.02, 0.02],
        [1, 0.015, 0.015],
      ],
      glove,
    ),
  );
  return parts;
}

/** A darker shade of a glove's color, for its strap. */
export function darker(hex: string): string {
  return `#${new THREE.Color(hex).multiplyScalar(0.6).getHexString()}`;
}

/** The fist as shapes, in the knife's frame. */
export function fistShapes(grip: Point, glove: string): ModelShape[] {
  return modelShapes({ parts: fistParts(grip, glove, darker(glove)) });
}

/** Where the wrist is, in the knife's frame. */
export function wristOnKnife(grip: Point, out: THREE.Vector3): THREE.Vector3 {
  return out.fromArray(grip).add(WRIST);
}

/** The sleeve in first person: from the wrist (the origin) back along +z, `length` long. */
export function sleeveShapes(length: number, color: string): ModelShape[] {
  const rings: Point[] = [
    [0.03, 0.064, 0.072],
    [0.13, 0.074, 0.082],
    [0.17, 0.067, 0.074],
    [1, 0.098, 0.104],
  ];
  const back = new THREE.Vector3(0, 0, length);
  return modelShapes({ parts: [tube('sleeve', new THREE.Vector3(), back, rings, color, 8)] });
}

/** A held knife's fist as a body draws it: in the rest pose's frame, on the right hand. */
export function fistInRest(
  grip: Point,
  glove: string,
  rest: ArrayLike<number>,
  handR: number,
): { shapes: ModelShape[]; bone: SkeletonBone } {
  const to = knifeInHand(grip, new THREE.Matrix4());
  to.premultiply(
    new THREE.Matrix4().makeTranslation(
      rest[handR * 3]!,
      rest[handR * 3 + 1]!,
      rest[handR * 3 + 2]!,
    ),
  );
  return {
    shapes: placeShapes(fistShapes(grip, glove), to),
    bone: 'handR',
  };
}

const m = new THREE.Matrix4();
const own = new THREE.Matrix4();
const q = new THREE.Quaternion();
const e = new THREE.Euler();
const scale = new THREE.Vector3();

/** The shapes moved by a matrix (rotation and translation only). */
export function placeShapes(shapes: readonly ModelShape[], at: THREE.Matrix4): ModelShape[] {
  return shapes.map((shape) => {
    e.set(shape.pitch, shape.yaw, shape.roll, 'YXZ');
    own.makeRotationFromEuler(e).setPosition(shape.x, shape.y, shape.z);
    m.multiplyMatrices(at, own).decompose(v, q, scale);
    e.setFromQuaternion(q, 'YXZ');
    return { ...shape, x: v.x, y: v.y, z: v.z, pitch: e.x, yaw: e.y, roll: e.z };
  });
}
