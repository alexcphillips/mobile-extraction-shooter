import type { ItemDef } from '@mes/shared';
import { dropButton, sellButton } from '../buttons';
import { EffectRows } from '../pieces/effect-rows';
import type { PanelContext, Section } from '../section';
import { sourceAttached, sourceButton } from './plain';

/*
 * Headsets (features/item-details.md → Small types): Sell, Source, Drop in a raid; what it
 * does to hearing, as an effect row.
 */

type HeadsetDef = Extract<ItemDef, { type: 'headset' }>;

export function headsetSection(ctx: PanelContext): Section {
  const h = ctx.def as HeadsetDef;
  return {
    buttons: [sellButton(ctx), sourceButton(ctx), dropButton(ctx.own)],
    rows: (
      <EffectRows
        title="Effects"
        rows={[
          {
            label: 'Hears further and louder',
            value: `+${Math.round(h.hearing * 100)}%`,
            tone: 'gain',
          },
        ]}
      />
    ),
    attached: sourceAttached(ctx),
  };
}
