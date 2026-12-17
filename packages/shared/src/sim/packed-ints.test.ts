import { describe, expect, it } from 'vitest';
import { packInts, unpackInts } from './packed-ints';

describe('packInts', () => {
  it('gives back the same whole numbers, of every length and size', () => {
    const big = 2 ** 30 - 1;
    const cases: number[][] = [
      [],
      [0],
      [1],
      [-1],
      [63, -64, 64, -65],
      [0, 0, 0, 0, 0],
      [big, -big, 1911, -133, 8191, -8192, 8192],
      Array.from({ length: 1000 }, (_, i) => ((i * 7919) % 4001) - 2000),
    ];
    for (const nums of cases) expect([...unpackInts(packInts(nums))]).toEqual(nums);
  });

  it('takes a byte for anything within ±63, so small steps pack small', () => {
    const nums = Array.from({ length: 300 }, (_, i) => (i % 127) - 63);
    expect(packInts(nums).length).toBe(400);
  });

  it('refuses what it would lose', () => {
    expect(() => packInts([0.5])).toThrow();
    expect(() => packInts([2 ** 30])).toThrow();
  });
});
