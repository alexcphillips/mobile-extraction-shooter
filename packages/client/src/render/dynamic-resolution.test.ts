import { describe, expect, it } from 'vitest';
import { DYNAMIC, DynamicResolution } from './dynamic-resolution';

/** Runs `ms` of frames `dt` apart, our own work `cpu` each; the scale at the end. */
function run(d: DynamicResolution, from: number, ms: number, dt: number, cpu: number): number {
  for (let t = from; t < from + ms; t += dt) d.frame(t, dt, cpu);
  return d.scale;
}

describe('dynamic resolution', () => {
  it('steps down while the GPU is behind, to its floor and no further', () => {
    const d = new DynamicResolution();
    expect(run(d, 0, 1500, 33, 6)).toBeLessThan(1);
    expect(run(d, 1500, 20_000, 33, 6)).toBe(DYNAMIC.min);
  });

  it('leaves it alone when our own work is what is slow', () => {
    const d = new DynamicResolution();
    expect(run(d, 0, 10_000, 33, 30)).toBe(1);
  });

  it('leaves it alone at full speed, and across a pause', () => {
    const d = new DynamicResolution();
    expect(run(d, 0, 10_000, 16.7, 8)).toBe(1);
    d.frame(10_000, 5000, 1); // the page was away
    expect(d.scale).toBe(1);
  });

  it('steps back up after a smooth spell, and waits longer after a step up that failed', () => {
    const d = new DynamicResolution();
    let t = 0;
    /** Frames for `ms` from where the last call stopped. */
    const go = (ms: number, dt: number): number => {
      run(d, t, ms, dt, 6);
      t += Math.ceil(ms / dt) * dt;
      return d.scale;
    };
    go(3000, 33);
    const low = go(1500, 16.7); // whatever the last slow window took
    expect(low).toBeLessThan(1);
    expect(go(DYNAMIC.raiseAfterMs - 1500, 16.7)).toBe(low);
    const up = go(2500, 16.7);
    expect(up).toBeGreaterThan(low);
    // that step up made it slow again straight away: down, and the next try waits longer
    go(1500, 33);
    const again = go(1100, 16.7);
    expect(again).toBeLessThan(up);
    expect(go(DYNAMIC.raiseAfterMs + 1500, 16.7)).toBe(again);
    expect(go(DYNAMIC.raiseAfterMs + 1500, 16.7)).toBeGreaterThan(again);
  });
});
