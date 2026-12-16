import { HOLD_FORMAT, loadContent, type HoldKeysDef } from '@mes/shared';
import * as THREE from 'three';
import pistolFile from '../../../../content/holds/pistol.json';
import rifleFile from '../../../../content/holds/rifle.json';

/*
 * The gun holds' keys over the look (CH-6c, content/holds; shared content/skeleton.ts →
 * holdKeysSchema): how the low ready and the aimed hold shape the code hold
 * (skeleton-pose.ts → holdGun) as the look turns up or down. Imported as JSON, not through
 * content.ts's globs, so the scripts that bundle the hold (anim-check) get them too.
 */

/** The hold's keys by kind of hold. */
export const HOLD_KEYS: Readonly<Record<'rifle' | 'pistol', HoldKeysDef>> = {
  rifle: loadContent(HOLD_FORMAT, rifleFile, 'content/holds/rifle.json'),
  pistol: loadContent(HOLD_FORMAT, pistolFile, 'content/holds/pistol.json'),
};

/** A hold's shape at one look and aim (sampleHold). */
export interface HoldShape {
  /** The gun's move, in its own frame (m). */
  readonly move: THREE.Vector3;
  /** Its turn about the grip, in its own frame. */
  readonly turn: THREE.Quaternion;
  /** Which way each elbow points (character's frame). */
  readonly elbowL: THREE.Vector3;
  readonly elbowR: THREE.Vector3;
  /** The upper body's bend over the gun (radians, forward +). */
  bend: number;
}

export function createHoldShape(): HoldShape {
  return {
    move: new THREE.Vector3(),
    turn: new THREE.Quaternion(),
    elbowL: new THREE.Vector3(),
    elbowR: new THREE.Vector3(),
    bend: 0,
  };
}

/** A track's values at pitch, straight between keys, held past the ends: into out. */
function at(keys: readonly (readonly number[])[], pitch: number, out: number[]): void {
  let i = 0;
  while (i + 1 < keys.length && keys[i + 1]![0]! <= pitch) i++;
  const a = keys[i]!;
  const b = keys[Math.min(i + 1, keys.length - 1)]!;
  const t =
    b === a || b[0]! <= a[0]! ? 0 : Math.min(1, Math.max(0, (pitch - a[0]!) / (b[0]! - a[0]!)));
  for (let k = 1; k < a.length; k++) out[k - 1] = a[k]! + (b[k]! - a[k]!) * t;
}

const lo = [0, 0, 0, 0, 0, 0];
const hi = [0, 0, 0, 0, 0, 0];
const e = new THREE.Euler(0, 0, 0, 'YXZ');
const deg = Math.PI / 180;

/** A track blended from the low ready to aimed, into lo (its first n values). */
function mix(
  keys: HoldKeysDef,
  track: 'gun' | 'elbowL' | 'elbowR' | 'bend',
  aim: number,
  pitch: number,
  n: number,
): void {
  at(keys.low[track], pitch, lo);
  at(keys.aim[track], pitch, hi);
  for (let k = 0; k < n; k++) lo[k] = lo[k]! + (hi[k]! - lo[k]!) * aim;
}

/** The hold's shape at a look's pitch and how far aimed (0–1): into out. Allocates nothing. */
export function sampleHold(
  kind: 'rifle' | 'pistol',
  aim: number,
  pitch: number,
  out: HoldShape,
): HoldShape {
  const keys = HOLD_KEYS[kind];
  mix(keys, 'gun', aim, pitch, 6);
  out.move.set(lo[0]!, lo[1]!, lo[2]!);
  out.turn.setFromEuler(e.set(lo[3]! * deg, lo[4]! * deg, lo[5]! * deg));
  mix(keys, 'elbowL', aim, pitch, 3);
  out.elbowL.set(lo[0]!, lo[1]!, lo[2]!);
  mix(keys, 'elbowR', aim, pitch, 3);
  out.elbowR.set(lo[0]!, lo[1]!, lo[2]!);
  mix(keys, 'bend', aim, pitch, 1);
  out.bend = lo[0]! * deg;
  return out;
}
