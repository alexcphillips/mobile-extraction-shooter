/**
 * Seeded RNG (mulberry32). The state is a plain object so it serializes with the rest of
 * the simulation state, and a restored state continues the same sequence.
 */
export interface Rng {
  s: number;
}

export function createRng(seed: number): Rng {
  return { s: seed >>> 0 };
}

/**
 * A keyed hash of two numbers (32 bits each of k0, k1, a and b), in the pattern of
 * HalfSipHash-2-4: for rolls nobody without the key may foresee (weapons.ts, a player's
 * spread). Unlike the RNG above, seeing any number of its results doesn't give the next:
 * finding the key means trying all 2^64 of them.
 */
export function keyedHash(k0: number, k1: number, a: number, b: number): number {
  let v0 = k0 | 0;
  let v1 = k1 | 0;
  let v2 = v0 ^ 0x6c796765;
  let v3 = v1 ^ 0x74656462;
  // a, b and the length word in, two rounds each; then four rounds to finish.
  for (let i = 0; i < 4; i++) {
    const m = i === 0 ? a | 0 : i === 1 ? b | 0 : 8 << 24;
    if (i < 3) v3 ^= m;
    else v2 ^= 0xff;
    for (let r = i < 3 ? 2 : 4; r > 0; r--) {
      v0 = (v0 + v1) | 0;
      v1 = ((v1 << 5) | (v1 >>> 27)) ^ v0;
      v0 = (v0 << 16) | (v0 >>> 16);
      v2 = (v2 + v3) | 0;
      v3 = ((v3 << 8) | (v3 >>> 24)) ^ v2;
      v0 = (v0 + v3) | 0;
      v3 = ((v3 << 7) | (v3 >>> 25)) ^ v0;
      v2 = (v2 + v1) | 0;
      v1 = ((v1 << 13) | (v1 >>> 19)) ^ v2;
      v2 = (v2 << 16) | (v2 >>> 16);
    }
    if (i < 3) v0 ^= m;
  }
  return (v1 ^ v3) >>> 0;
}

/** A float in [0, 1). */
export function nextFloat(rng: Rng): number {
  rng.s = (rng.s + 0x6d2b79f5) >>> 0;
  let t = rng.s;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** A float in [min, max). */
export function nextRange(rng: Rng, min: number, max: number): number {
  return min + nextFloat(rng) * (max - min);
}

/** An integer in [0, n). */
export function nextInt(rng: Rng, n: number): number {
  return Math.floor(nextFloat(rng) * n);
}

/** True with probability p. */
export function chance(rng: Rng, p: number): boolean {
  return nextFloat(rng) < p;
}

export function pick<T>(rng: Rng, items: readonly T[]): T {
  if (items.length === 0) throw new Error('pick from an empty list');
  return items[nextInt(rng, items.length)]!;
}

/** Picks one option by weight. A weight of 0 is never picked unless all are 0. */
export function byWeight<T extends { weight: number }>(rng: Rng, options: readonly T[]): T {
  if (options.length === 0) throw new Error('pick from an empty list');
  let total = 0;
  for (const o of options) total += o.weight;
  let roll = nextFloat(rng) * total;
  for (const o of options) {
    roll -= o.weight;
    if (roll < 0) return o;
  }
  return options[options.length - 1]!;
}

/** An integer in [min, max], inclusive. */
export function nextIntIn(rng: Rng, min: number, max: number): number {
  return min + nextInt(rng, max - min + 1);
}
