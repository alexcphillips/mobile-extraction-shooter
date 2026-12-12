/*
 * How a raid runs on this device, sent with its result for the admin board (RaidPerf):
 * frames a second on average and at the slowest 5% of frames, and how long it took to load.
 * Frame times go into 1 ms buckets, so nothing is allocated per frame.
 */

/** The first seconds are skipped: shaders compile and the map streams in. */
const WARM_MS = 3000;
/** A gap longer than this is time away (a lock screen, a hidden tab), not a frame. */
const AWAY_MS = 1000;
const BUCKETS = 250;

export class FrameRecord {
  private readonly buckets = new Uint32Array(BUCKETS + 1);
  private frames = 0;
  private totalMs = 0;
  private first = -1;

  constructor(private readonly startedAt: number) {}

  /** Called each frame with the frame's time and how long since the last one. */
  frame(time: number, dtMs: number): void {
    if (this.first < 0) this.first = time;
    if (time - this.first < WARM_MS || dtMs <= 0 || dtMs > AWAY_MS) return;
    this.frames++;
    this.totalMs += dtMs;
    this.buckets[Math.min(BUCKETS, Math.floor(dtMs))]!++;
  }

  /** What to send, or null when too little was counted to say. */
  result(): { fps: number; low: number; frames: number; loadMs: number } | null {
    if (this.frames < 60) return null;
    // The frame time that the slowest 5% of frames are at or over.
    let left = Math.ceil(this.frames * 0.05);
    let slow = BUCKETS;
    for (let ms = BUCKETS; ms >= 0; ms--) {
      left -= this.buckets[ms]!;
      if (left <= 0) {
        slow = ms + 0.5;
        break;
      }
    }
    return {
      fps: (1000 * this.frames) / this.totalMs,
      low: 1000 / slow,
      frames: this.frames,
      loadMs: Math.max(0, this.first - this.startedAt),
    };
  }
}
