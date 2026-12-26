import type { ReactNode } from 'react';
import { ProgressBar } from '../../kit';

/*
 * The durability bar (armor.md → Durability): the bar's whole width is the durability the
 * piece started with, filled to what it has now; the part of its max that repairs have
 * worn away is a dark end. At zero the frame turns to the danger color.
 */

const tenths = (n: number): string => n.toFixed(1);
const whole = (n: number): string => String(Math.floor(n));

/** "80.0/112.4" over the bar: what it has now, out of its max today. */
export function DurabilityValue({
  now,
  max,
  start,
  wholeNumbers = false,
}: {
  now: number;
  /** Today's max, after repairs wore it down. */
  max: number;
  /** The max it started at. */
  start: number;
  /** "200/220" rather than tenths: a med's HP. */
  wholeNumbers?: boolean;
}): ReactNode {
  const n = wholeNumbers ? whole : tenths;
  return (
    <span className={`idp-dur${now <= 0 ? ' is-broken' : ''}`}>
      <span>
        {n(now)}/{n(max)}
      </span>
      <ProgressBar
        className="idp-dur-bar"
        value={now}
        max={start}
        tone="soft"
        worn={(start - max) / start}
      />
    </span>
  );
}

/** The durability line's tip: the max it started at, and what repairs do to it. */
export function durabilityTip(max: number, start: number): string {
  const worn = start - max;
  return worn > 0
    ? `It started at ${tenths(start)}; repairs have worn ${tenths(worn)} off its max. Each repair takes a share of what it mends off the max.`
    : `Its max is ${tenths(start)}. Each repair takes a share of what it mends off the max.`;
}
