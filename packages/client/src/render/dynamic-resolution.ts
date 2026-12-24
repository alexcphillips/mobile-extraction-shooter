/**
 * Lowers the raid's resolution when the GPU can't keep up, and raises it again once it can.
 * A phone runs out of pixels it can fill before anything else, and fewer pixels is the one
 * cut that helps every map at once. Pure logic: the raid multiplies its pixel ratio by
 * `scale` and resizes when `frame` says it changed.
 *
 * Phones have no GPU timers in Safari, so the GPU is judged by elimination: frames that come
 * slowly while our own work (the sim, the scene, submitting the draws) takes well under the
 * frame are waiting on the GPU. Frames slow because our own work is slow aren't helped by
 * fewer pixels, so they're left alone.
 *
 * A phone saving power caps the page at 30 frames a second, which looks the same as a GPU
 * that's behind, and no timing tells them apart. What does: fewer pixels don't help. So when
 * the floor is reached and the frames still come at the cap's rate, it's taken as a cap and
 * the full resolution comes back, to stay while the rate holds. If full resolution then runs
 * slower than the cap, it was the GPU after all: down again, and no second guess until the
 * frames have come smoothly.
 */
export const DYNAMIC = {
  /** The lowest share of the chosen resolution. */
  min: 0.6,
  step: 0.1,
  /** A window's mean frame over this is slow (ms): under 50 frames a second. */
  slowMs: 20,
  /**
   * Over this (ms) it's far behind, and steps down two steps at once: each step allocates
   * the drawing buffer again, a hitch of its own, so the way down is as few as it can be.
   */
  farMs: 28,
  /** Frames are judged a window at a time (ms). */
  windowMs: 1000,
  /** Our own work under this share of the frame means the frame waited on the GPU. */
  gpuBound: 0.6,
  /** Smooth this long before trying a step up (ms), doubled each time a step up didn't hold. */
  raiseAfterMs: 5000,
  raiseMaxMs: 60_000,
  /** A step down this soon after a step up means the step up didn't hold (ms). */
  failedRaiseMs: 4000,
  /**
   * A window's mean frame between these (ms) is 30 frames a second: where a phone saving
   * power caps the page (iOS Low Power Mode), and where a GPU just missing every other
   * refresh lands too.
   */
  capFrom: 30,
  capTo: 37,
  /** Gaps longer than this are the page away or paused, not slow frames (ms). */
  awayMs: 250,
} as const;

export class DynamicResolution {
  /** The share of the chosen resolution to draw at, DYNAMIC.min to 1. */
  scale = 1;
  private sumDt = 0;
  private sumCpu = 0;
  private frames = 0;
  private windowStart = -1;
  private smoothSince = -1;
  private raisedAt = -Infinity;
  private raiseAfter: number = DYNAMIC.raiseAfterMs;
  /** The page is taken as capped at 30 frames a second: held at full resolution. */
  private capped = false;
  /** Full resolution under a supposed cap ran slower than it: not a cap. */
  private notCapped = false;

  /** `start`: the share a raid on this device last settled at, to begin there. */
  constructor(start = 1) {
    if (start >= DYNAMIC.min && start <= 1) this.scale = Math.round(start * 100) / 100;
  }

  /**
   * Each frame: its time (ms), the time since the last one, and how long our own work took.
   * True when `scale` changed and the drawing buffer wants resizing. No allocation.
   */
  frame(time: number, dtMs: number, cpuMs: number): boolean {
    if (dtMs <= 0 || dtMs > DYNAMIC.awayMs) {
      this.windowStart = -1;
      this.smoothSince = -1;
      return false;
    }
    if (this.windowStart < 0) {
      this.windowStart = time;
      this.sumDt = this.sumCpu = this.frames = 0;
    }
    this.sumDt += dtMs;
    this.sumCpu += cpuMs;
    this.frames++;
    if (time - this.windowStart < DYNAMIC.windowMs) return false;
    const dt = this.sumDt / this.frames;
    const cpu = this.sumCpu / this.frames;
    this.windowStart = -1;
    if (dt > DYNAMIC.slowMs) {
      this.smoothSince = -1;
      if (this.capped) {
        if (dt <= DYNAMIC.capTo) return false;
        this.capped = false;
        this.notCapped = true;
      }
      if (cpu > dt * DYNAMIC.gpuBound) return false;
      if (this.scale <= DYNAMIC.min) {
        if (this.notCapped || dt < DYNAMIC.capFrom || dt > DYNAMIC.capTo) return false;
        this.capped = true;
        this.scale = 1;
        return true;
      }
      // A step up that didn't hold goes back the one step it came.
      const failed = time - this.raisedAt < DYNAMIC.failedRaiseMs;
      if (failed) {
        this.raiseAfter = Math.min(DYNAMIC.raiseMaxMs, this.raiseAfter * 2);
        this.raisedAt = -Infinity; // once per failed step up
      }
      const step = !failed && dt > DYNAMIC.farMs ? DYNAMIC.step * 2 : DYNAMIC.step;
      this.scale = Math.max(DYNAMIC.min, Math.round((this.scale - step) * 100) / 100);
      return true;
    }
    this.capped = this.notCapped = false;
    if (this.smoothSince < 0) this.smoothSince = time;
    if (this.scale >= 1 || time - this.smoothSince < this.raiseAfter) return false;
    this.scale = Math.min(1, Math.round((this.scale + DYNAMIC.step) * 100) / 100);
    this.raisedAt = time;
    this.smoothSince = time;
    return true;
  }
}
