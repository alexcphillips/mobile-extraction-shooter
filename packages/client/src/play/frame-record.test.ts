import { describe, expect, it } from 'vitest';
import { FrameRecord } from './frame-record';

describe('FrameRecord', () => {
  it('skips the warm-up and time away, and finds the slowest 5%', () => {
    const r = new FrameRecord(0);
    // Loading took 500 ms; the first 3 s of frames don't count.
    let t = 500;
    for (; t < 3500; t += 50) r.frame(t, 50);
    // 950 frames at 16 ms and 50 at 40 ms.
    for (let i = 0; i < 950; i++) r.frame((t += 16), 16);
    for (let i = 0; i < 50; i++) r.frame((t += 40), 40);
    r.frame(t + 30_000, 30_000);
    const got = r.result()!;
    expect(got.loadMs).toBe(500);
    expect(got.frames).toBe(1000);
    expect(got.low).toBeCloseTo(1000 / 40.5, 1);
    expect(got.fps).toBeGreaterThan(50);
    expect(got.fps).toBeLessThan(60);
  });

  it('says nothing about a raid too short to measure', () => {
    const r = new FrameRecord(0);
    for (let t = 0; t < 3500; t += 16) r.frame(t, 16);
    expect(r.result()).toBeNull();
  });
});
