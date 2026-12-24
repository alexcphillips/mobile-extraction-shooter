import { describe, expect, it } from 'vitest';
import { createRng, keyedHash, nextFloat, nextInt, pick } from './rng';

describe('keyedHash', () => {
  it('gives the same for the same, and another for any other key or number', () => {
    const h = keyedHash(1, 2, 3, 4);
    expect(keyedHash(1, 2, 3, 4)).toBe(h);
    expect(Number.isInteger(h) && h >= 0 && h <= 0xffffffff).toBe(true);
    const others = [
      keyedHash(0, 2, 3, 4),
      keyedHash(1, 3, 3, 4),
      keyedHash(1, 2, 2, 4),
      keyedHash(1, 2, 3, 5),
      keyedHash(2, 1, 4, 3),
    ];
    expect(new Set([h, ...others]).size).toBe(6);
  });

  it('spreads its results evenly enough to roll with', () => {
    let sum = 0;
    for (let n = 0; n < 4000; n++) sum += keyedHash(77, 99, n, 5) / 4294967296;
    expect(sum / 4000).toBeGreaterThan(0.47);
    expect(sum / 4000).toBeLessThan(0.53);
  });
});

describe('rng', () => {
  it('repeats for the same seed and differs for another', () => {
    const a = createRng(42);
    const b = createRng(42);
    const c = createRng(43);
    const seqA = Array.from({ length: 5 }, () => nextFloat(a));
    expect(Array.from({ length: 5 }, () => nextFloat(b))).toEqual(seqA);
    expect(Array.from({ length: 5 }, () => nextFloat(c))).not.toEqual(seqA);
  });

  it('continues the same sequence after a JSON round trip', () => {
    const a = createRng(7);
    nextFloat(a);
    const b = JSON.parse(JSON.stringify(a)) as typeof a;
    expect(nextFloat(b)).toBe(nextFloat(a));
  });

  it('stays in range and covers every integer', () => {
    const rng = createRng(1);
    const seen = new Set<number>();
    for (let i = 0; i < 1000; i++) {
      const f = nextFloat(rng);
      expect(f).toBeGreaterThanOrEqual(0);
      expect(f).toBeLessThan(1);
      seen.add(nextInt(rng, 6));
    }
    expect([...seen].sort()).toEqual([0, 1, 2, 3, 4, 5]);
  });

  it('refuses to pick from an empty list', () => {
    expect(() => pick(createRng(1), [])).toThrow();
  });
});
