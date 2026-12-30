import type { ItemDef } from '@mes/shared';
import { dropButton, sellButton } from '../buttons';
import { StatLines } from '../pieces/stat-lines';
import type { PanelContext, Section } from '../section';
import { sourceAttached, sourceButton } from './plain';

/*
 * Night vision carried loose (features/item-details/armor.md: it's fitted to a helmet's
 * mount). Sell, Source, Drop in a raid; the goggles' brightness and tubes.
 */

type NightVisionDef = Extract<ItemDef, { type: 'nightVision' }>;

export function nightVisionSection(ctx: PanelContext): Section {
  const n = ctx.def as NightVisionDef;
  return {
    buttons: [sellButton(ctx), sourceButton(ctx), dropButton(ctx.own)],
    rows: (
      <StatLines
        lines={[
          { label: 'Fits', value: 'Helmets with a night vision mount' },
          { label: 'Brightness', value: `${n.gain}×` },
          { label: 'View', value: n.shape === 'dual' ? 'Two tubes' : 'One tube' },
        ]}
      />
    ),
    attached: sourceAttached(ctx),
  };
}
