import type { ItemDef } from '@mes/shared';
import { dropButton, sellButton } from '../buttons';
import { LevelTag } from '../pieces/gun-details';
import { PenetrationTip } from '../pieces/level-tip';
import { StatLines, type StatLine } from '../pieces/stat-lines';
import type { PanelContext, Section } from '../section';
import { sourceAttached, sourceButton } from './plain';

/*
 * Melee weapons (features/item-details.md → Small types): Sell, Source, Drop in a raid;
 * damage with its penetration tip, then armor damage, bleeding, swing time and reach.
 */

type MeleeDef = Extract<ItemDef, { type: 'melee' }>;

const secs = (s: number): string => `${+s.toFixed(2)}s`;
const pct = (f: number): string => `${Math.round(f * 100)}%`;

export function meleeLines(m: MeleeDef): StatLine[] {
  return [
    {
      label: 'Damage',
      value: (
        <>
          <LevelTag level={m.level} /> {m.damage}
        </>
      ),
      tip: <PenetrationTip level={m.level} />,
    },
    { label: 'Armor damage', value: String(m.armorDamage) },
    { label: 'Bleed chance', value: pct(m.bleedChance) },
    { label: 'Swing time', value: secs(m.swingTime) },
    { label: 'Reach', value: `${m.reach} m` },
  ];
}

export function meleeSection(ctx: PanelContext): Section {
  return {
    buttons: [sellButton(ctx), sourceButton(ctx), dropButton(ctx.own)],
    rows: <StatLines lines={meleeLines(ctx.def as MeleeDef)} />,
    attached: sourceAttached(ctx),
  };
}
