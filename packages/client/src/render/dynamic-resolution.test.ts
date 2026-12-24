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
    expect(run(d, 0, 1500, 40, 6)).toBeLessThan(1);
    expect(run(d, 1500, 20_000, 40, 6)).toBe(DYNAMIC.min);
  });

  it('takes 30 frames a second that fewer pixels do not help as a cap: full resolution', () => {
    // iOS Low Power Mode: every frame 33 ms whatever is drawn.
    const d = new DynamicResolution();
    expect(run(d, 0, 20_000, 33.3, 6)).toBe(1);
    // and it stays there, not walking down again
    expect(run(d, 20_000, 20_000, 33.3, 6)).toBe(1);
    // the cap lifted, then a GPU really behind: it steps down as ever
    run(d, 40_000, 3000, 16.7, 6);
    expect(run(d, 43_000, 3000, 40, 6)).toBeLessThan(1);
  });

  it('goes back down when full resolution under a supposed cap runs slower than the cap', () => {
    const d = new DynamicResolution();
    let t = 0;
    // A GPU that just makes 30 at the floor, and is slower at anything more.
    for (let i = 0; i < 2000; i++) {
      const dt = d.scale <= DYNAMIC.min ? 33.3 : 50;
      d.frame(t, dt, 6);
      t += dt;
    }
    expect(d.scale).toBe(DYNAMIC.min);
  });

  it('steps down twice as far when far behind, and one step when just behind', () => {
    const far = new DynamicResolution();
    run(far, 0, 1100, 40, 6);
    expect(far.scale).toBe(1 - DYNAMIC.step * 2);
    const near = new DynamicResolution();
    run(near, 0, 1100, 24, 6);
    expect(near.scale).toBe(1 - DYNAMIC.step);
  });

  it('starts where the last raid settled, if that is a share it could have reached', () => {
    expect(new DynamicResolution(0.7).scale).toBe(0.7);
    expect(new DynamicResolution(0.2).scale).toBe(1);
    expect(new DynamicResolution(Number.NaN).scale).toBe(1);
    // and comes back up from there once frames are smooth
    const d = new DynamicResolution(0.7);
    expect(run(d, 0, DYNAMIC.raiseAfterMs + 2500, 16.7, 6)).toBeGreaterThan(0.7);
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
