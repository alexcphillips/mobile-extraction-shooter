import { describe, expect, it } from 'vitest';
import { Cushion } from './cushion';

/** Feeds a cushion `arrivals` a tick; how many it used each tick, and what's left. */
function run(arrivals: number[]): { used: number[]; left: number } {
  const c = new Cushion();
  let left = 0;
  const used = arrivals.map((n) => {
    left += n;
    const k = c.take(left);
    left -= k;
    return k;
  });
  return { used, left };
}

describe('Cushion', () => {
  it('turns pairs every other tick into one a tick', () => {
    const { used } = run(Array.from({ length: 200 }, (_, i) => (i % 2 ? 2 : 0)));
    expect(used.slice(60).every((n) => n === 1)).toBe(true);
  });

  it('catches up after a stall, losing nothing', () => {
    const arrivals = [...Array<number>(60).fill(1), ...Array<number>(9).fill(0), 10];
    const { used, left } = run([...arrivals, ...Array<number>(900).fill(1)]);
    expect(used.reduce((a, b) => a + b) + left).toBe(60 + 10 + 900);
    expect(left).toBeLessThanOrEqual(6);
  });

  it('goes straight to the latest after a long gap', () => {
    expect(run([1, 0, 300]).left).toBeLessThanOrEqual(5);
  });

  it('never jumps when told not to, only takes a burst faster', () => {
    const c = new Cushion({ most: Infinity, burst: 3 });
    let waiting = 1;
    const took: number[] = [];
    for (const came of [0, 0, 30, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]) {
      waiting += came;
      const n = c.take(waiting);
      took.push(n);
      waiting -= n;
    }
    expect(Math.max(...took)).toBe(3);
    expect(waiting).toBeLessThanOrEqual(6);
  });
});
