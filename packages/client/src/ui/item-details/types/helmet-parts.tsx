import type { ItemDef } from '@mes/shared';
import { dropButton, repairButton, sellButton } from '../buttons';
import { DurabilityValue, durabilityTip } from '../pieces/durability-bar';
import { EffectRows, type EffectRow } from '../pieces/effect-rows';
import { LevelTag } from '../pieces/gun-details';
import { ProtectionTip } from '../pieces/level-tip';
import { StatLines, type StatLine } from '../pieces/stat-lines';
import type { PanelContext, Section } from '../section';
import { sourceAttached, sourceButton } from './plain';

/*
 * Visors and night vision carried loose (features/item-details/armor.md: they're fitted to a
 * helmet's mount). Sell, Source, Repair on a visor, Drop in a raid; a visor's durability,
 * protection and view, the goggles' brightness and tubes.
 */

type VisorDef = Extract<ItemDef, { type: 'visor' }>;
type NightVisionDef = Extract<ItemDef, { type: 'nightVision' }>;

const pct = (f: number): string => `${Math.round(f * 100)}%`;

/** What a visor does to the view. */
export function visorEffects(v: VisorDef): EffectRow[] {
  if (v.vision.shape)
    return [
      {
        label: v.vision.shape === 'slit' ? 'A narrow visor slit' : 'Cheek guards in view',
        tone: 'danger',
      },
    ];
  return v.vision.vignette
    ? [{ label: 'Darker at the edges', value: pct(v.vision.vignette), tone: 'danger' }]
    : [];
}

export function visorSection(ctx: PanelContext): Section {
  const { item, own } = ctx;
  const v = ctx.def as VisorDef;
  const now = item.durability ?? v.durability;
  const max = item.max ?? v.durability;
  const lines: StatLine[] = [
    {
      label: 'Durability',
      value: <DurabilityValue now={now} max={max} start={v.durability} />,
      tip: durabilityTip(max, v.durability),
    },
    {
      label: 'Protection level',
      value: <LevelTag level={v.level} />,
      tip: <ProtectionTip level={v.level} />,
    },
    { label: 'Protects', value: 'Face' },
    { label: 'Fits', value: 'Helmets with a visor mount' },
  ];
  return {
    buttons: [sellButton(ctx), sourceButton(ctx), repairButton(own), dropButton(own)],
    rows: (
      <>
        <StatLines lines={lines} />
        <EffectRows title="Effects" rows={visorEffects(v)} />
      </>
    ),
    attached: sourceAttached(ctx),
  };
}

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
