import type { ItemDef } from '@mes/shared';
import { dropButton, sellButton } from '../buttons';
import { DurabilityValue } from '../pieces/durability-bar';
import { StatLines } from '../pieces/stat-lines';
import type { PanelContext, Section } from '../section';
import { sourceAttached, sourceButton } from './plain';

/*
 * Keys (features/item-details.md → Small types): Sell, Source with its hotspot maps, as a
 * material's, Drop in a raid; the uses left over the bar, or that it never wears out. No
 * Usage: a key isn't a material.
 */

type KeyDef = Extract<ItemDef, { type: 'key' }>;

export function keySection(ctx: PanelContext): Section {
  const k = ctx.def as KeyDef;
  return {
    buttons: [sellButton(ctx), sourceButton(ctx), dropButton(ctx.own)],
    rows: (
      <StatLines
        lines={[
          {
            label: 'Uses',
            value:
              k.uses === undefined ? (
                'Never wears out'
              ) : (
                <DurabilityValue
                  now={ctx.item.left ?? 0}
                  max={k.uses}
                  start={k.uses}
                  wholeNumbers
                />
              ),
          },
        ]}
      />
    ),
    attached: sourceAttached(ctx, true),
  };
}
