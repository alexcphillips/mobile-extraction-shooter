import type { CollisionWorld } from '@mes/shared';
import * as THREE from 'three';

/*
 * A blast's drawn shapes, cut off where walls stop them, so an explosion in one room never
 * shows in the next: rays from its middle find how far it gets each way as it goes off, and
 * each frame its corners grow out to there and no further. Solid as the damage sees it
 * (blastShare in the sim). Nothing is allocated after the shapes are made.
 */

/** Rays round the shockwave: about 0.4 m apart at the edge of an 8 m blast. */
const SECTORS = 128;
/** Neighboring rays further apart than this (m) have a wall's end between them. */
const EDGE = 0.6;
/** Kept this far off what stopped it (m). */
const GAP = 0.02;
/** The shockwave's rays run this far above the floor: over a curb, into anything bigger. */
const WAVE_HEIGHT = 0.2;

/** Up out of whatever (x, y, z) is inside, or every ray would stop where it starts. */
function outOf(world: CollisionWorld, x: number, y: number, z: number): number {
  for (let t = 0; t < 8 && world.raycast(x, y, z, 0, 1, 0, 0.001) === 0; t++) y += 0.1;
  return y;
}

/** The shockwave: a flat disc on the floor, its texture's rim at the radius it has reached. */
export class WaveShape {
  readonly geometry = new THREE.BufferGeometry();
  private readonly cos = new Float32Array(SECTORS);
  private readonly sin = new Float32Array(SECTORS);
  private readonly reach = new Float32Array(SECTORS);
  private readonly position = new THREE.BufferAttribute(new Float32Array(SECTORS * 9), 3);
  private readonly uv = new THREE.BufferAttribute(new Float32Array(SECTORS * 6), 2);

  constructor() {
    for (let k = 0; k < SECTORS; k++) {
      const a = (k / SECTORS) * Math.PI * 2;
      this.cos[k] = Math.cos(a);
      this.sin[k] = Math.sin(a);
    }
    this.position.setUsage(THREE.DynamicDrawUsage);
    this.uv.setUsage(THREE.DynamicDrawUsage);
    this.geometry.setAttribute('position', this.position);
    this.geometry.setAttribute('uv', this.uv);
    this.geometry.boundingSphere = new THREE.Sphere();
  }

  /** Finds the walls round a blast on the floor at (x, floor, z). */
  cast(world: CollisionWorld, x: number, floor: number, z: number, radius: number): void {
    const y = outOf(world, x, floor + WAVE_HEIGHT, z);
    for (let k = 0; k < SECTORS; k++) {
      const d = world.raycast(x, y, z, this.cos[k]!, 0, this.sin[k]!, radius);
      this.reach[k] = d === Infinity ? radius : Math.max(0, d - GAP);
    }
    this.geometry.boundingSphere!.radius = radius;
  }

  /** Grown to r meters. */
  grow(r: number): void {
    const p = this.position.array;
    const uv = this.uv.array;
    for (let k = 0; k < SECTORS; k++) {
      const next = (k + 1) % SECTORS;
      let a = this.reach[k]!;
      let b = this.reach[next]!;
      // Past a wall's end the slice between would cut through the wall: the shorter for both.
      if (Math.abs(a - b) > EDGE) a = b = Math.min(a, b);
      a = Math.min(a, r);
      b = Math.min(b, r);
      const o = k * 9;
      const u = k * 6;
      // The first corner stays in the middle.
      uv[u] = uv[u + 1] = 0.5;
      p[o + 3] = this.cos[next]! * b;
      p[o + 5] = this.sin[next]! * b;
      uv[u + 2] = 0.5 + p[o + 3]! / (2 * r);
      uv[u + 3] = 0.5 + p[o + 5]! / (2 * r);
      p[o + 6] = this.cos[k]! * a;
      p[o + 8] = this.sin[k]! * a;
      uv[u + 4] = 0.5 + p[o + 6]! / (2 * r);
      uv[u + 5] = 0.5 + p[o + 8]! / (2 * r);
    }
    this.position.needsUpdate = true;
    this.uv.needsUpdate = true;
  }
}

/** The fireball: a low-poly ball that flattens against walls, floor and ceiling. */
export class FireShape {
  readonly geometry: THREE.BufferGeometry = new THREE.IcosahedronGeometry(1, 1);
  /** The ball's own corners, as directions; each of its triangles has its own three. */
  private readonly dirs: Float32Array;
  /** The first corner in the same direction, whose ray it shares. */
  private readonly same: number[] = [];
  private readonly reach: Float32Array;

  constructor() {
    const position = this.geometry.getAttribute('position') as THREE.BufferAttribute;
    position.setUsage(THREE.DynamicDrawUsage);
    this.dirs = Float32Array.from(position.array);
    this.reach = new Float32Array(position.count);
    const seen = new Map<string, number>();
    for (let i = 0; i < position.count; i++) {
      const key = [0, 1, 2].map((j) => Math.round(this.dirs[i * 3 + j]! * 1e3)).join();
      if (!seen.has(key)) seen.set(key, i);
      this.same.push(seen.get(key)!);
    }
    this.geometry.boundingSphere = new THREE.Sphere();
  }

  /** Finds what's round a blast at (x, y, z); gives the height its middle is drawn at. */
  cast(
    world: CollisionWorld,
    x: number,
    y: number,
    z: number,
    lift: number,
    radius: number,
  ): number {
    y = outOf(world, x, y, z);
    // Lifted off the floor, but not into a low ceiling.
    const up = world.raycast(x, y, z, 0, 1, 0, lift * 2);
    y += Math.min(lift, up / 2);
    const d = this.dirs;
    for (let i = 0; i < this.reach.length; i++) {
      const first = this.same[i]!;
      if (first < i) {
        this.reach[i] = this.reach[first]!;
        continue;
      }
      const hit = world.raycast(x, y, z, d[i * 3]!, d[i * 3 + 1]!, d[i * 3 + 2]!, radius);
      this.reach[i] = hit === Infinity ? radius : Math.max(0, hit - GAP);
    }
    this.geometry.boundingSphere!.radius = radius;
    return y;
  }

  /** Grown to r meters. */
  grow(r: number): void {
    const position = this.geometry.getAttribute('position') as THREE.BufferAttribute;
    const p = position.array;
    for (let i = 0; i < this.reach.length; i++) {
      const at = Math.min(r, this.reach[i]!);
      for (let j = 0; j < 3; j++) p[i * 3 + j] = this.dirs[i * 3 + j]! * at;
    }
    position.needsUpdate = true;
  }
}
