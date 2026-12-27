import { hypot } from '@mes/shared';
/** A second tap ending sooner than this after the last one counts as a double tap. */
const DOUBLE_TAP_MS = 350;
/** Safari only reads two taps as a double tap when they land about this close (px). */
const DOUBLE_TAP_REACH = 48;
/** A finger that moved further than this between down and up was a drag, not a tap (px). */
const TAP_SLOP = 10;

/** Whether the page is at its normal size, not zoomed in. */
function unzoomed(): boolean {
  return (window.visualViewport?.scale ?? 1) <= 1.01;
}

/** A finger going down or coming up: when and where. */
export interface TapPoint {
  t: number;
  x: number;
  y: number;
}

/**
 * What to do with a touch that just ended, given the tap before it:
 * - `leave`: not a double tap Safari would zoom on; the browser handles it.
 * - `cancel`: a double tap, but not a tap on anything (a drag's end); cancel it only.
 * - `click`: a double tap that was a tap; cancel it and click its target ourselves,
 *   since canceling a touchend also cancels its click.
 */
export function secondTap(
  last: TapPoint | null,
  down: TapPoint | null,
  up: TapPoint,
): 'leave' | 'cancel' | 'click' {
  if (!last || up.t - last.t >= DOUBLE_TAP_MS) return 'leave';
  if (hypot(up.x - last.x, up.y - last.y) > DOUBLE_TAP_REACH) return 'leave';
  if (!down || hypot(up.x - down.x, up.y - down.y) > TAP_SLOP) return 'cancel';
  return 'click';
}

/** Whether the element takes typing or opens a native picker, which a made-up click can't do. */
function nativeControl(el: Element): boolean {
  return el.closest('input, textarea, select, [contenteditable]') !== null;
}

/**
 * Stops Safari zooming the game. iOS ignores the viewport's user-scalable=no, and the
 * page's touch-action doesn't catch every double tap, and canceling pointer events (as
 * the controls do) doesn't stop it: only touch and gesture events do. Canceling them
 * leaves the touches themselves alone, so two thumbs and fast taps on the buttons still
 * work. If the page is zoomed in anyway, nothing is blocked, so you can pinch back out.
 */
export function preventZoom(): void {
  // Pinch: Safari's own gesture events.
  for (const type of ['gesturestart', 'gesturechange']) {
    document.addEventListener(
      type,
      (e) => {
        if (unzoomed()) e.preventDefault();
      },
      { passive: false },
    );
  }
  // Double tap: canceling the second touchend stops the zoom, and with it the tap's
  // click. So only a second tap near the first is canceled (a fast tap elsewhere, as
  // from one tab to the next, is no double tap), and its click is sent by hand.
  let last: TapPoint | null = null;
  let down: TapPoint | null = null;
  let downEvent: TouchEvent | null = null;
  document.addEventListener(
    'touchstart',
    (e) => {
      const touch = e.touches.length === 1 ? e.touches[0] : undefined;
      down = touch ? { t: e.timeStamp, x: touch.clientX, y: touch.clientY } : null;
      downEvent = touch ? e : null;
    },
    { passive: true, capture: true },
  );
  document.addEventListener(
    'touchend',
    (e) => {
      const touch = e.changedTouches[0];
      if (!touch) return;
      const up: TapPoint = { t: e.timeStamp, x: touch.clientX, y: touch.clientY };
      // A finger still down means this wasn't a tap of its own (two thumbs in a raid).
      const start = e.touches.length === 0 ? down : null;
      const target = e.target;
      const verdict = unzoomed() ? secondTap(last, start, up) : 'leave';
      if (verdict !== 'leave' && !(target instanceof Element && nativeControl(target))) {
        e.preventDefault();
        // The browser sends no click for a touch whose start was canceled, so neither do we.
        if (
          verdict === 'click' &&
          target instanceof HTMLElement &&
          target.isConnected &&
          !downEvent?.defaultPrevented
        ) {
          target.click();
        }
      }
      last = up;
      down = null;
      downEvent = null;
    },
    { passive: false },
  );
  document.addEventListener('dblclick', (e) => e.preventDefault(), { passive: false });
}
