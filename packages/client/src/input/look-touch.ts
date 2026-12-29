/**
 * How far a thumb on the fire button of a gun that fires once per press must slide, in CSS
 * pixels, before it turns the view: a tap's roll stays under it.
 */
export const FIRE_STEADY_SLOP = 18;

/** A touch that turns the view. */
export interface LookTouch {
  /** Where movement is measured from: its last place, or where it landed while steady. */
  x: number;
  y: number;
  /** Not turning the view yet: it hasn't slid past FIRE_STEADY_SLOP. */
  steady: boolean;
  /** What the last move turns the view by, in CSS pixels. */
  dx: number;
  dy: number;
}

export function lookTouch(x: number, y: number, steady = false): LookTouch {
  return { x, y, steady, dx: 0, dy: 0 };
}

/**
 * Moves the touch and sets its `dx` and `dy`. A steady touch gives none until it slides past
 * the slop, then turns from there, so the view never jumps by the slop.
 */
export function moveLookTouch(t: LookTouch, x: number, y: number): void {
  t.dx = t.dy = 0;
  if (t.steady) {
    if (Math.hypot(x - t.x, y - t.y) <= FIRE_STEADY_SLOP) return;
    t.steady = false;
  } else {
    t.dx = x - t.x;
    t.dy = y - t.y;
  }
  t.x = x;
  t.y = y;
}
