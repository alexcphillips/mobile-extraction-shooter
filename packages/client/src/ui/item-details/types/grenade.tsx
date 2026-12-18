import { grenadeEffect, type ItemDef } from '@mes/shared';
import { dropButton, sellButton, splitButton } from '../buttons';
import { EffectRows } from '../pieces/effect-rows';
import { LevelTag } from '../pieces/gun-details';
import { PenetrationTip } from '../pieces/level-tip';
import { StatLines, type StatLine } from '../pieces/stat-lines';
import type { PanelContext, Section } from '../section';
import { sourceAttached, sourceButton } from './plain';

/*
 * Grenades (features/item-details.md → Small types): Sell, Source, Split when it stacks,
 * Drop in a raid; a frag's damage with its penetration tip, or a smoke's cloud, then the
 * fuse and how far it's heard.
 */

type GrenadeDef = Extract<ItemDef, { type: 'grenade' }>;

const secs = (s: number): string => `${+s.toFixed(1)}s`;
const pct = (f: number): string => `${Math.round(f * 100)}%`;

/** The stat lines, as sim/grenades.ts uses them. */
export function grenadeLines(g: GrenadeDef): StatLine[] {
  const end: StatLine[] = [
    { label: 'Fuse', value: secs(g.fuse) },
    { label: 'Heard from', value: `${g.loudness} m` },
  ];
  if (grenadeEffect(g) === 'smoke')
    return [
      { label: 'Cloud radius', value: `${g.radius} m` },
      { label: 'Cloud lasts', value: secs(g.smokeTime ?? 0) },
      ...end,
    ];
  return [
    {
      label: 'Damage',
      value: (
        <>
          <LevelTag level={g.level} /> {g.damage}
        </>
      ),
      tip: <PenetrationTip level={g.level} />,
    },
    { label: 'Armor damage', value: String(g.armorDamage) },
    {
      label: 'Blast radius',
      value: `${g.radius} m`,
      tip: 'The damage is at the center; it falls off out to here.',
    },
    { label: 'Bleed chance', value: pct(g.bleedChance) },
    ...end,
  ];
}

export function grenadeSection(ctx: PanelContext): Section {
  const g = ctx.def as GrenadeDef;
  const smoke = grenadeEffect(g) === 'smoke';
  return {
    buttons: [sellButton(ctx), sourceButton(ctx), splitButton(ctx), dropButton(ctx.own)],
    rows: (
      <>
        <StatLines lines={grenadeLines(g)} />
        {smoke && (
          <EffectRows
            title="Effects"
            rows={[{ label: 'A cloud enemies can’t see through', tone: 'gain' }]}
          />
        )}
      </>
    ),
    attached: sourceAttached(ctx),
  };
}
