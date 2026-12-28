import { describe, expect, it } from 'vitest';
import { datan, datan2, dcos, dexp, dlog, dpow, dsin } from './math';
import { createRng, nextFloat } from './rng';

/*
 * The sim's own math (docs/features/replays.md) against the engine's: they may differ in
 * the last bits, never by more. The engine's isn't the truth to the last bit either, so the
 * bound is a few units in the last place.
 */

const rng = createRng(11);
const spread = (n: number, lo: number, hi: number): number[] =>
  Array.from({ length: n }, () => lo + (hi - lo) * nextFloat(rng));

/** The largest error of `ours` against `theirs` over xs, in units of the last place of the result. */
function worst(xs: number[], ours: (x: number) => number, theirs: (x: number) => number): number {
  let most = 0;
  for (const x of xs) {
    const a = ours(x);
    const b = theirs(x);
    const ulp = Math.max(Math.abs(b) * Number.EPSILON, Number.MIN_VALUE);
    most = Math.max(most, Math.abs(a - b) / ulp);
  }
  return most;
}

describe("the sim's own math", () => {
  it('sine and cosine', () => {
    for (const xs of [spread(20000, -7, 7), spread(20000, -1000, 1000), spread(5000, -9e5, 9e5)]) {
      // Near a zero crossing the result is tiny and the error is the angle's own rounding:
      // measured against 1, as what uses them does.
      for (const x of xs) {
        expect(Math.abs(dsin(x) - Math.sin(x))).toBeLessThan(4e-16);
        expect(Math.abs(dcos(x) - Math.cos(x))).toBeLessThan(4e-16);
      }
    }
    expect(dsin(0)).toBe(0);
    expect(Object.is(dsin(-0), -0)).toBe(true);
    expect(dcos(0)).toBe(1);
    expect(dsin(NaN)).toBeNaN();
    expect(dcos(Infinity)).toBeNaN();
    // Far out: still a sine, if a less exact one.
    expect(Math.abs(dsin(1e9) - Math.sin(1e9))).toBeLessThan(1e-6);
  });

  it('arctangent', () => {
    expect(worst(spread(20000, -3, 3), datan, Math.atan)).toBeLessThan(2);
    expect(worst(spread(20000, -1e6, 1e6), datan, Math.atan)).toBeLessThan(2);
    expect(datan(Infinity)).toBe(Math.PI / 2);
    expect(datan(-Infinity)).toBe(-Math.PI / 2);
    expect(Object.is(datan(-0), -0)).toBe(true);
  });

  it('the angle of a point, in every quarter and on every axis', () => {
    const xs = spread(20000, -50, 50);
    const ys = spread(20000, -50, 50);
    for (let i = 0; i < xs.length; i++)
      expect(Math.abs(datan2(ys[i]!, xs[i]!) - Math.atan2(ys[i]!, xs[i]!))).toBeLessThan(1e-15);
    const edge = [0, -0, 1, -1, 3.5, -3.5, Infinity, -Infinity, 1e-300, -1e-300, 1e300];
    for (const y of edge)
      for (const x of edge) {
        const a = datan2(y, x);
        const b = Math.atan2(y, x);
        expect(Object.is(a, b) || Math.abs(a - b) < 1e-15, `atan2(${y}, ${x})`).toBe(true);
      }
    expect(datan2(NaN, 1)).toBeNaN();
  });

  it('exponential', () => {
    expect(worst(spread(20000, -5, 5), dexp, Math.exp)).toBeLessThan(2);
    expect(worst(spread(20000, -700, 700), dexp, Math.exp)).toBeLessThan(2);
    expect(dexp(0)).toBe(1);
    expect(dexp(1000)).toBe(Infinity);
    expect(dexp(-1000)).toBe(0);
    expect(worst([-720, -740, -744], dexp, Math.exp)).toBeLessThan(2);
  });

  it('logarithm', () => {
    expect(worst(spread(20000, 1e-3, 10), dlog, Math.log)).toBeLessThan(2);
    expect(worst(spread(20000, 1, 1e12), dlog, Math.log)).toBeLessThan(2);
    expect(worst([5e-324, 1e-310, 1e-300, 1e300], dlog, Math.log)).toBeLessThan(2);
    expect(dlog(1)).toBe(0);
    expect(dlog(0)).toBe(-Infinity);
    expect(dlog(-1)).toBeNaN();
  });

  it('power', () => {
    const xs = spread(5000, 0.01, 30);
    const ys = spread(5000, -4, 4);
    for (let i = 0; i < xs.length; i++) {
      const b = Math.pow(xs[i]!, ys[i]!);
      expect(Math.abs(dpow(xs[i]!, ys[i]!) - b) / b).toBeLessThan(4e-15);
    }
    expect(dpow(3, 2)).toBe(9);
    expect(dpow(-1.5, 3)).toBe(-1.5 * -1.5 * -1.5);
    expect(dpow(7, 0)).toBe(1);
    expect(dpow(0, 2.5)).toBe(0);
  });
});
