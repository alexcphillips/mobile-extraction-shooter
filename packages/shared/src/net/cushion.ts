/*
 * Evening out a bursty connection (docs/coop.md, C6). Things sent once a tick arrive early,
 * late and in bunches; a Cushion says how many of those waiting to use this tick, so that
 * it's nearly always one. It keeps a few in hand: more each time it runs out, and fewer
 * again once the connection has behaved for a while.
 */

/** Ticks between checks on how long the line needs to be. */
const WINDOW = 30;
/** Checks in a row that didn't run out before it keeps one fewer. */
const CALM = 15;
/** The fewest and most it keeps waiting after taking one. */
const KEEP = 1;
const KEEP_MOST = 5;
/** This many more than it keeps is a burst after a stall: taken two at a time. */
const BURST = 4;
/** More than this waiting (a hidden page came back): straight to the latest. */
const MOST = 20;

/**
 * How a Cushion catches up. The raid server's ticks, on the phone, jump to the latest after
 * a long gap (the defaults): what's past is past. A player's inputs, on the raid server,
 * are each a step their phone already showed: never jumped over, only taken faster.
 */
export interface CushionOptions {
  /** More than this waiting: straight to the latest (Infinity: never). */
  most?: number;
  /** How many it takes a tick in a burst after a stall. */
  burst?: number;
}

export class Cushion {
  private readonly most: number;
  private readonly burst: number;
  private keep = KEEP;
  private low = Infinity;
  private age = 0;
  private calm = 0;
  private dry = false;
  private started = false;

  constructor(options: CushionOptions = {}) {
    this.most = options.most ?? MOST;
    this.burst = options.burst ?? 2;
  }

  /** How many of the `waiting` to use this tick. */
  take(waiting: number): number {
    if (!waiting) {
      if (this.started) this.dry = true;
      this.low = 0;
      this.tick();
      return 0;
    }
    this.started = true;
    if (waiting > this.most) {
      this.low = this.keep;
      return waiting - this.keep;
    }
    let n = waiting > this.keep + BURST ? Math.min(this.burst, waiting) : 1;
    this.low = Math.min(this.low, waiting - n);
    // The whole window it had more in hand than it needs: one tick shorter.
    if (this.age + 1 >= WINDOW && n === 1 && this.low > this.keep) n = 2;
    this.tick();
    return n;
  }

  private tick(): void {
    if (++this.age < WINDOW) return;
    if (this.dry) {
      this.keep = Math.min(KEEP_MOST, this.keep + 1);
      this.calm = 0;
    } else if (++this.calm >= CALM) {
      this.keep = Math.max(KEEP, this.keep - 1);
      this.calm = 0;
    }
    this.dry = false;
    this.low = Infinity;
    this.age = 0;
  }
}
