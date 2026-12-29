/**
 * How far a thumb on the fire button must slide, in CSS pixels, before it turns the view: a
 * tap's roll stays under it.
 */
export const FIRE_STEADY_SLOP = 18;
/**
 * With an automatic, a press longer than this is a spray, not a tap: the thumb turns the view
 * from then on however little it slid, so pulling against recoil isn't held up.
 */
export const AUTO_STEADY_MS = 200;

/** A touch that turns the view. */
export interface LookTouch {
  /** Where movement is measured from: its last place, or where it landed while steady. */
  x: number;
  y: number;
  /** Until this time (an event's timeStamp) it turns nothing, unless it slides past FIRE_STEADY_SLOP. */
  steadyUntil: number;
  /** What the last move turns the view by, in CSS pixels. */
  dx: number;
  dy: number;
}

export function lookTouch(x: number, y: number, steadyUntil = 0): LookTouch {
  return { x, y, steadyUntil, dx: 0, dy: 0 };
}

/**
 * Moves the touch at `time` and sets its `dx` and `dy`. A steady touch gives none until it
 * slides past the slop or its time is up, then turns from there, so the view never jumps.
 */
export function moveLookTouch(t: LookTouch, x: number, y: number, time: number): void {
  t.dx = t.dy = 0;
  if (t.steadyUntil > 0) {
    if (time < t.steadyUntil && Math.hypot(x - t.x, y - t.y) <= FIRE_STEADY_SLOP) return;
    t.steadyUntil = 0;
  } else {
    t.dx = x - t.x;
    t.dy = y - t.y;
  }
  t.x = x;
  t.y = y;
}
