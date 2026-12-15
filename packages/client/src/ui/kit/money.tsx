import type { ReactNode } from 'react';
import { moneyParts } from './parts';

/**
 * An amount of money as the house style writes it (ui.md, Money): formatMoney's text, its
 * `$` in muted, tabular figures. `short`: a price the player can't afford, dimmed with a
 * "short" note (never danger red).
 */
export function Money({
  amount,
  compact = false,
  short = false,
}: {
  amount: number;
  compact?: boolean;
  short?: boolean;
}): ReactNode {
  const { sign, digits } = moneyParts(amount, compact);
  return (
    <span className={`ui-money${short ? ' is-short' : ''}`}>
      {sign}
      <span className="ui-money-sign">$</span>
      {digits}
      {short && <span className="ui-money-short">short</span>}
    </span>
  );
}
