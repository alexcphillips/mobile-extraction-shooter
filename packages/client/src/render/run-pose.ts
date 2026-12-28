import * as THREE from 'three';
import { armKey, knifeTurnIn, palmOf } from './knife-hold';

/*
 * How the hands carry what they hold in first person while sprinting: a long gun across the
 * chest, a pistol in close, a knife in a pumping fist. Each is a pose and how it moves with
 * the steps. `steps` counts footfalls (SoundCues.steps, so what you see lands with what you
 * hear), and two steps, left and right, make one swing.
 */

export type RunHold = 'rifle' | 'pistol' | 'knife';

/** A place for the hand and a turn of what's in it, relative to the camera. */
export interface HandPose {
  at: THREE.Vector3;
  turn: THREE.Quaternion;
}

export const handPose = (): HandPose => ({
  at: new THREE.Vector3(),
  turn: new THREE.Quaternion(),
});

type Triple = readonly [number, number, number];

/**
 * A two-handed carry: where the grip is and how the gun is turned (yaw, pitch, roll), and how
 * far each step moves it. `side` goes once left and right over two steps, as the shoulders
 * turn; `bounce` goes down and up with every step.
 */
interface Carry {
  at: Triple;
  turn: Triple;
  side: { at: Triple; turn: Triple };
  bounce: { at: Triple; turn: Triple };
  /** Where each sleeve runs toward, out of view: the elbows, relative to the camera. */
  elbows: { right: THREE.Vector3; left: THREE.Vector3 };
}

const CARRY: Record<'rifle' | 'pistol', Carry> = {
  // Muzzle up to the left, the stock by the right elbow, low enough to see over.
  rifle: {
    at: [0.13, -0.275, -0.43],
    turn: [0.95, 0.2, 0.25],
    side: { at: [0.022, 0.002, 0.012], turn: [0.07, 0.01, 0.08] },
    bounce: { at: [0, 0.013, 0.004], turn: [0, 0.035, 0.015] },
    elbows: {
      right: new THREE.Vector3(0.36, -0.49, 0),
      left: new THREE.Vector3(-0.3, -0.57, -0.12),
    },
  },
  // Drawn in to the chest, muzzle down to the left.
  pistol: {
    at: [0.1, -0.155, -0.36],
    turn: [0.32, -0.3, 0.12],
    side: { at: [0.03, 0.006, 0.02], turn: [0.1, 0.05, 0.12] },
    bounce: { at: [0, 0.014, 0.005], turn: [0, 0.05, 0.02] },
    elbows: {
      right: new THREE.Vector3(0.32, -0.45, 0),
      left: new THREE.Vector3(-0.26, -0.49, -0.08),
    },
  },
};

/** How far after a footfall the hands are lowest, in turns of the bounce (radians). */
const BOUNCE_LAG = 0.6;

const euler = new THREE.Euler(0, 0, 0, 'YXZ');

/** Where a gun's grip is and how the gun is turned, `steps` into a run. */
export function runCarry(hold: 'rifle' | 'pistol', steps: number, out: HandPose): HandPose {
  const { at, turn, side, bounce } = CARRY[hold];
  const s = Math.sin(Math.PI * steps);
  const b = -Math.cos(2 * Math.PI * steps - BOUNCE_LAG);
  out.at.set(
    at[0] + s * side.at[0] + b * bounce.at[0],
    at[1] + s * side.at[1] + b * bounce.at[1],
    at[2] + s * side.at[2] + b * bounce.at[2],
  );
  euler.set(
    turn[1] + s * side.turn[1] + b * bounce.turn[1],
    turn[0] + s * side.turn[0] + b * bounce.turn[0],
    turn[2] + s * side.turn[2] + b * bounce.turn[2],
  );
  out.turn.setFromEuler(euler);
  return out;
}

/** The elbows a carried gun's sleeves run toward. */
export function runElbows(hold: 'rifle' | 'pistol'): Carry['elbows'] {
  return CARRY[hold].elbows;
}

/**
 * The right arm at the two ends of its pump, keyed as an arm (knife-hold.ts → armKey): the
 * fist up ahead of the chest, the blade leaning in and kept under the middle of the view,
 * then down by the hip.
 */
const key = (wrist: Triple, elbow: Triple, roll: number, ulnar: number) => {
  const arm = armKey(wrist, elbow, roll, ulnar);
  return {
    at: palmOf(arm.wrist, arm.hand, new THREE.Vector3()),
    turn: knifeTurnIn(arm.hand, new THREE.Quaternion()),
    elbow: arm.elbow,
  };
};
const PUMP = {
  front: key([0.16, -0.2, -0.43], [0.32, -0.4, -0.14], 0.7, 0.4),
  rear: key([0.27, -0.36, -0.15], [0.31, -0.24, 0.1], 1.0, 0.4),
} as const;
/** How far the fist bows outward midway, so it swings past the hip and not along a line. */
const PUMP_BOW = 0.025;

/**
 * The knife's grip and turn `steps` into a run, and the arm's elbow: forward on one step, back on the next. The
 * left arm is the same a step later, mirrored.
 */
export function runPump(steps: number, out: HandPose, elbow: THREE.Vector3): HandPose {
  const t = 0.5 + 0.5 * Math.sin(Math.PI * steps);
  out.at.lerpVectors(PUMP.rear.at, PUMP.front.at, t);
  out.at.x += PUMP_BOW * 4 * t * (1 - t);
  out.at.y -= 0.01 * Math.cos(2 * Math.PI * steps - BOUNCE_LAG);
  out.turn.slerpQuaternions(PUMP.rear.turn, PUMP.front.turn, t);
  elbow.lerpVectors(PUMP.rear.elbow, PUMP.front.elbow, t);
  return out;
}
