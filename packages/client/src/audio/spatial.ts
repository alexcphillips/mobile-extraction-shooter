/*
 * Where a sound seems to come from (session 19): loudness by distance, left and right by
 * direction, and muffling by distance, from behind and through walls. Worked out here,
 * once per sound as it starts, rather than by Web Audio's PannerNode, whose HRTF mode is
 * too dear for the phone and whose equal-power mode does no more than this.
 */
import { hypot, hypot3 } from '@mes/shared';

export const SPATIAL = {
  /** The highest a filter goes: as good as none. */
  open: 20_000,
  /** Muffled to this at the edge of its range. */
  far: 700,
  /** Behind a wall: muffled to at most this, and quieter. */
  occludedCutoff: 600,
  occludedGain: 0.45,
  /** From behind: a little muffled and quieter, so front and back differ. */
  behindCutoff: 0.6,
  behindGain: 0.85,
  /** How far left or right it goes at most (1 is one ear only). */
  pan: 0.8,
  /** Beyond this, loudness falls off for distance as well as for range. */
  near: 40,
} as const;

/** Where and which way the player hears from. yaw 0 faces −z, as for characters. */
export interface Listener {
  x: number;
  y: number;
  z: number;
  yaw: number;
}

/** How to play a sound: written into, so placing one allocates nothing. */
export interface Placement {
  gain: number;
  /** −1 left to 1 right. */
  pan: number;
  /** A lowpass filter's frequency. */
  cutoff: number;
}

/**
 * Places a sound at (x, y, z) heard as far as `range`: false when it's out of range.
 * Loudness falls to nothing at the range (squared, so most of it is near), and also
 * with distance beyond SPATIAL.near, so a loud far shot is still a far one.
 */
export function place(
  out: Placement,
  l: Listener,
  x: number,
  y: number,
  z: number,
  range: number,
  occluded: boolean,
): boolean {
  const dx = x - l.x;
  const dy = y - l.y;
  const dz = z - l.z;
  const d = hypot3(dx, dy, dz);
  if (d >= range) return false;
  const left = 1 - d / range;
  out.gain = left * left * (SPATIAL.near / (SPATIAL.near + d));
  out.cutoff = SPATIAL.open * Math.pow(SPATIAL.far / SPATIAL.open, d / range);
  const flat = hypot(dx, dz);
  if (flat > 1e-3) {
    const sy = Math.sin(l.yaw);
    const cy = Math.cos(l.yaw);
    const right = (dx * cy - dz * sy) / flat;
    const ahead = (-dx * sy - dz * cy) / flat;
    out.pan = right * SPATIAL.pan;
    if (ahead < 0) {
      // Fades in from the side to straight behind.
      out.cutoff *= 1 + (SPATIAL.behindCutoff - 1) * -ahead;
      out.gain *= 1 + (SPATIAL.behindGain - 1) * -ahead;
    }
  } else out.pan = 0;
  if (occluded) {
    out.cutoff = Math.min(out.cutoff, SPATIAL.occludedCutoff);
    out.gain *= SPATIAL.occludedGain;
  }
  return true;
}

/**
 * Gunfire's long tail (the user's call: fights between the AI heard from a distance, but not
 * from the whole map at once).
 * A shot's own falloff (place) is all but silent past half its loudness; past that, a
 * muffled report carries on to `reach` times its loudness (some 200 m for a rifle), fading
 * in over from–to of its loudness so the two meet without a bump.
 */
export const DISTANT_SHOT = {
  reach: 2.5,
  from: 0.2,
  to: 0.6,
  gain: 0.15,
  /** Loudness falls as (1 − d / reach) to this power. */
  falloff: 1.2,
  /** Its lowpass where it fades in, and at the end of its reach. */
  cutoffNear: 2500,
  cutoffFar: 300,
} as const;

/**
 * Places a shot heard as far as `range` (its loudness) up close and, muffled, out to
 * DISTANT_SHOT.reach times that: whichever is louder. Walls muffle only the near report.
 */
export function placeShot(
  out: Placement,
  l: Listener,
  x: number,
  y: number,
  z: number,
  range: number,
  occluded: boolean,
): boolean {
  const D = DISTANT_SHOT;
  const reach = range * D.reach;
  const d = hypot3(x - l.x, y - l.y, z - l.z);
  if (d >= reach) return false;
  const near = place(out, l, x, y, z, Math.max(range, d + 1e-3), occluded);
  const nearGain = d < range && near ? out.gain : 0;
  const t = Math.min(1, Math.max(0, (d - range * D.from) / (range * (D.to - D.from))));
  const farGain = D.gain * t * t * (3 - 2 * t) * Math.pow(1 - d / reach, D.falloff);
  if (farGain > nearGain) {
    out.gain = farGain;
    out.cutoff = D.cutoffNear * Math.pow(D.cutoffFar / D.cutoffNear, d / reach);
  }
  return true;
}

/**
 * A wall between you and a footstep muffles it less than other sounds (the user's call: the
 * AI's steps are to be heard coming). The usual wall leaves nothing a phone's speaker plays.
 */
export const STEP_WALL = { cutoff: 1800, gain: 0.65 } as const;

/** Places a footstep: as any sound, but through walls by STEP_WALL. */
export function placeStep(
  out: Placement,
  l: Listener,
  x: number,
  y: number,
  z: number,
  range: number,
  occluded: boolean,
): boolean {
  if (!place(out, l, x, y, z, range, false)) return false;
  if (occluded) {
    out.cutoff = Math.min(out.cutoff, STEP_WALL.cutoff);
    out.gain *= STEP_WALL.gain;
  }
  return true;
}
