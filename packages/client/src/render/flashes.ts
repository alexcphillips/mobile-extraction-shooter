import type { CollisionWorld } from '@mes/shared';
import * as THREE from 'three';
import { FLASH_RING, FLASH_SLOTS, flashUniforms } from './material';

/*
 * Flashes that light the world for a moment (LT-4, docs/features/lighting.md): muzzle
 * flashes and explosions. Any number can be going at once; the FLASH_SLOTS that matter most
 * to the camera (strongest, nearest) light the world each frame through the materials'
 * shared uniforms. Nothing is allocated per frame or per flash.
 *
 * A flash doesn't light through walls: as it starts, one ray up and one down find its ceiling
 * and floor, and two rings of rays round it find how far its light gets each way: one at its
 * own height, one up under its ceiling (2 m up, outdoors). The shader lights only what's
 * inside them, taking the ring nearer each pixel's height, so a shelf shades the floor behind
 * it but not the ceiling. Glass lets it through. A ceiling with a hole in it is one height.
 */

/** Past the floor and ceiling, outdoors: as good as none. */
const OPEN = 1e4;

/** How many flashes can be going at once; the oldest is replaced past that. */
const MAX = 24;
/** A flash this close to a recent one, with the same reach, takes its rays (m, ms). */
const REUSE_NEAR = 0.3;
const REUSE_MS = 500;

export interface FlashKind {
  /** How far its light reaches, in meters. */
  reach: number;
  /** Its strength at its brightest: 1 roughly doubles a face's light right by it. */
  strength: number;
  /** How long it lasts, fading out, in milliseconds. */
  ms: number;
  /** Its color, linear. */
  color: readonly [number, number, number];
}

const WARM = [1, 0.72, 0.38] as const;

export const FLASH = {
  shot: { reach: 7, strength: 2.2, ms: 60, color: WARM },
  /** Through a suppressor: a little light, not none. */
  suppressed: { reach: 4, strength: 0.6, ms: 45, color: WARM },
  explosion: { reach: 14, strength: 4, ms: 320, color: [1, 0.6, 0.28] },
} satisfies Record<string, FlashKind>;

export class Flashes {
  private readonly x = new Float32Array(MAX);
  private readonly y = new Float32Array(MAX);
  private readonly z = new Float32Array(MAX);
  private readonly end = new Float64Array(MAX);
  private readonly kind: FlashKind[] = new Array<FlashKind>(MAX).fill(FLASH.shot);
  /** This frame's strength of each, and whether it's taken a slot yet. */
  private readonly now = new Float32Array(MAX);
  private readonly score = new Float32Array(MAX);
  /**
   * Each flash's two rings (a byte a direction, a share of its reach), its floor and ceiling,
   * and its rings' heights.
   */
  private readonly rings = new Uint8Array(MAX * FLASH_RING * 2);
  private readonly floor = new Float32Array(MAX);
  private readonly ceiling = new Float32Array(MAX);
  private readonly low = new Float32Array(MAX);
  private readonly high = new Float32Array(MAX);
  /** When each flash's rays were cast (its own or reused), for reuse by the next. */
  private readonly castAt = new Float64Array(MAX).fill(-Infinity);
  private next = 0;
  /** Flashes whose rays were cast, not reused: for tests and the perf page. */
  casts = 0;

  /** world: what blocks the light; none lights everything in reach. */
  constructor(private readonly world: CollisionWorld | null = null) {}

  /** A flash at (x, y, z) starting at `at` (ms, performance.now()). */
  add(at: number, x: number, y: number, z: number, kind: FlashKind): void {
    const i = this.next;
    this.next = (this.next + 1) % MAX;
    this.x[i] = x;
    this.y[i] = y;
    this.z[i] = z;
    this.end[i] = at + kind.ms;
    this.kind[i] = kind;
    this.castAt[i] = at;
    if (!this.reuse(i, at, x, y, z, kind.reach)) this.cast(i, x, y, z, kind.reach);
  }

  /**
   * Takes a recent flash's rays when it started close by with the same reach: automatic fire
   * flashes from the same spot many times a second, and its walls haven't moved. Only a
   * recent one, as a door may have swung or glass broken since.
   */
  private reuse(i: number, at: number, x: number, y: number, z: number, reach: number): boolean {
    for (let j = 0; j < MAX; j++) {
      if (j === i || at - this.castAt[j]! > REUSE_MS || this.kind[j]!.reach !== reach) continue;
      const dx = this.x[j]! - x;
      const dy = this.y[j]! - y;
      const dz = this.z[j]! - z;
      if (dx * dx + dy * dy + dz * dz > REUSE_NEAR * REUSE_NEAR) continue;
      this.rings.copyWithin(i * FLASH_RING * 2, j * FLASH_RING * 2, (j + 1) * FLASH_RING * 2);
      this.floor[i] = this.floor[j]!;
      this.ceiling[i] = this.ceiling[j]!;
      this.low[i] = this.low[j]!;
      this.high[i] = this.high[j]!;
      // keeps the rays' own age, so a held trigger can't stretch them on forever
      this.castAt[i] = this.castAt[j]!;
      return true;
    }
    return false;
  }

  /** Flash i's rings, floor and ceiling. */
  private cast(i: number, x: number, y: number, z: number, reach: number): void {
    const w = this.world;
    const o = i * FLASH_RING * 2;
    this.casts++;
    if (!w) {
      this.rings.fill(255, o, o + FLASH_RING * 2);
      this.floor[i] = this.low[i] = -OPEN;
      this.ceiling[i] = this.high[i] = OPEN;
      return;
    }
    // Started inside something (a grenade in the floor's box, a muzzle in a wall): up out of
    // it first, or every ray stops where it starts and nothing is lit.
    for (let t = 0; t < 8 && w.raycast(x, y, z, 0, 1, 0, 0.001, undefined, true) === 0; t++)
      y += 0.1;
    const down = w.raycast(x, y, z, 0, -1, 0, OPEN, undefined, true);
    const up = w.raycast(x, y, z, 0, 1, 0, OPEN, undefined, true);
    // a little past each, so the floor and ceiling themselves are lit
    this.floor[i] = down === Infinity ? -OPEN : y - down - 0.1;
    this.ceiling[i] = up === Infinity ? OPEN : y + up + 0.1;
    const high = up === Infinity ? y + 2 : Math.max(y, y + up - 0.3);
    this.low[i] = y;
    this.high[i] = high;
    this.ring(o, x, y, z, reach);
    this.ring(o + FLASH_RING, x, high, z, reach);
  }

  private ring(o: number, x: number, y: number, z: number, reach: number): void {
    const w = this.world!;
    for (let k = 0; k < FLASH_RING; k++) {
      const a = (k / FLASH_RING) * Math.PI * 2;
      const d = w.raycast(x, y, z, Math.cos(a), 0, Math.sin(a), reach, undefined, true);
      // down, never up: rounded up, it would reach through a thin wall
      this.rings[o + k] = Math.floor((Math.min(d, reach) / reach) * 255);
    }
  }

  /** Each frame, before drawing: the flashes that light the world now, seen from `eye`. */
  update(at: number, eye: THREE.Vector3): void {
    for (let i = 0; i < MAX; i++) {
      const left = this.end[i]! - at;
      const k = this.kind[i]!;
      if (left <= 0) {
        this.score[i] = 0;
        continue;
      }
      const t = left / k.ms; // 1 as it starts, down to 0
      this.now[i] = k.strength * t * t;
      // what it does for this view: strong ones and near ones first
      const d2 = (this.x[i]! - eye.x) ** 2 + (this.y[i]! - eye.y) ** 2 + (this.z[i]! - eye.z) ** 2;
      this.score[i] = (this.now[i]! * k.reach * k.reach) / (k.reach * k.reach + d2);
    }
    const u = flashUniforms;
    const ringRows = u.uFlashRing.value.image.data as Uint8Array;
    let changed = false;
    let n = 0;
    for (; n < FLASH_SLOTS; n++) {
      let best = -1;
      for (let i = 0; i < MAX; i++)
        if (this.score[i]! > 0 && (best < 0 || this.score[i]! > this.score[best]!)) best = i;
      if (best < 0) break;
      this.score[best] = 0;
      const k = this.kind[best]!;
      u.uFlash.value[n]!.set(this.x[best]!, this.y[best]!, this.z[best]!, k.reach);
      u.uFlashSpan.value[n]!.set(
        this.floor[best]!,
        this.ceiling[best]!,
        this.low[best]!,
        this.high[best]!,
      );
      // a loop, not set(subarray): no view object made each frame
      for (let k = 0; k < FLASH_RING * 2; k++)
        ringRows[n * FLASH_RING * 2 + k] = this.rings[best * FLASH_RING * 2 + k]!;
      changed = true;
      const s = this.now[best]!;
      u.uFlashColor.value[n]!.setRGB(k.color[0] * s, k.color[1] * s, k.color[2] * s);
    }
    u.uFlashCount.value = n;
    if (changed) u.uFlashRing.value.needsUpdate = true;
  }

  /** None lighting the world (out of the raid). */
  clear(): void {
    this.end.fill(0);
    this.castAt.fill(-Infinity);
    flashUniforms.uFlashCount.value = 0;
  }
}
