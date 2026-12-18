import type { ItemDef } from '@mes/shared';
import { dropButton, sellButton } from '../buttons';
import { DurabilityValue } from '../pieces/durability-bar';
import { EffectRows, type EffectRow } from '../pieces/effect-rows';
import { StatLines, type StatLine } from '../pieces/stat-lines';
import { SourceList } from '../pieces/usage-source';
import type { PanelContext, Section } from '../section';
import { sourceOf } from '../sources';

/*
 * Repair kits (features/item-details/repair-kits.md): Sell and Source (market and vendors, no
 * hotspots), Drop in a raid; Repair points over the bar, the effect rows as on meds, then what
 * it repairs and how well.
 */

type RepairDef = Extract<ItemDef, { type: 'repair' }>;

const secs = (s: number): string => `${+s.toFixed(1)}s`;
const pct = (f: number): string => `${Math.round(f * 100)}%`;

/** What a kit does, as sim/repair.ts does it. */
export function repairEffects(k: RepairDef): EffectRow[] {
  return [
    { label: 'Activation time', value: secs(k.useTime), tone: 'plain', icon: 'clock' },
    { label: 'Recovers durability', tone: 'gain' },
  ];
}

/** The Repair parts line: what the kit's kind mends. */
export function repairParts(k: RepairDef): StatLine {
  return k.repairs === 'body'
    ? {
        label: 'Repair parts',
        value: 'Chest armor',
        tip: 'Body armor and armored rigs. Helmets and visors need a helmet kit.',
      }
    : {
        label: 'Repair parts',
        value: 'Helmets and visors',
        tip: 'Helmets, and visors fitted to them or carried apart. Chest armor needs a vest kit.',
      };
}

/** The efficiency tip: what stays of a repair, and what comes off the max for good. */
export function efficiencyTip(e: number): string {
  if (e >= 1) return 'All of each repair stays: nothing comes off the max.';
  return `${pct(e)} of each repair stays; the other ${pct(1 - e)} of what it mends comes off the piece's max durability for good. The kit spends a point for each point that stays.`;
}

export function repairSection(ctx: PanelContext): Section {
  const { items, item, player } = ctx;
  const k = ctx.def as RepairDef;
  const lines: StatLine[] = [
    {
      label: 'Repair points',
      value: <DurabilityValue now={item.left ?? 0} max={k.points} start={k.points} wholeNumbers />,
    },
  ];
  const after: StatLine[] = [
    repairParts(k),
    { label: 'Repair efficiency', value: pct(k.efficiency), tip: efficiencyTip(k.efficiency) },
  ];
  return {
    buttons: [
      sellButton(ctx),
      { id: 'source', label: 'Source', icon: 'source', onPress: () => ctx.open('source') },
      dropButton(ctx.own),
    ],
    rows: (
      <>
        <StatLines lines={lines} />
        <EffectRows title="Effects" rows={repairEffects(k)} />
        <StatLines lines={after} />
      </>
    ),
    attached: (view) =>
      view === 'source'
        ? {
            title: 'Source',
            body: (
              <SourceList
                id={k.id}
                source={sourceOf(items, k.id, false, player)}
                inRaid={ctx.inRaid}
                onMarket={player?.goMarket && (() => player.goMarket!(k.id))}
              />
            ),
          }
        : null,
  };
}
