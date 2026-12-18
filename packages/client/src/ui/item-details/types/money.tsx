import { sellParts } from '@mes/shared';
import { Money } from '../../kit';
import { dropButton, splitButton } from '../buttons';
import { StatLines } from '../pieces/stat-lines';
import type { PanelContext, Section } from '../section';

/*
 * Money (features/item-details.md → Small types): Split and Drop in a raid, no Sell or
 * Source; what the stack is worth, paid in full when you get out.
 */

export function moneySection(ctx: PanelContext): Section {
  return {
    buttons: [splitButton(ctx), dropButton(ctx.own)],
    rows: (
      <StatLines
        lines={[
          {
            label: 'Worth',
            value: (
              <Money amount={sellParts(ctx.items, ctx.item).reduce((n, p) => n + p.price, 0)} />
            ),
            tip: 'Goes into your money at its full value when you get out.',
          },
        ]}
      />
    ),
  };
}
