import { HEALTH, type ItemDef } from '@mes/shared';
import { dropButton, sellButton } from '../buttons';
import { DurabilityValue } from '../pieces/durability-bar';
import { EffectRows, type EffectRow } from '../pieces/effect-rows';
import { StatLines, type StatLine } from '../pieces/stat-lines';
import { SourceList } from '../pieces/usage-source';
import type { PanelContext, Section } from '../section';
import { sourceOf } from '../sources';

/*
 * Meds (features/item-details/meds.md): Sell and Source (market and vendors, no hotspots),
 * Drop in a raid; HP over the bar for a medkit, or Uses; then the effect rows, named for what
 * the game does (sim/meds.ts), never more: activation time, then each thing it does, a cost
 * on the right.
 */

type MedDef = Extract<ItemDef, { type: 'med' }>;

const secs = (s: number): string => `${+s.toFixed(1)}s`;

/** What a med does, as sim/meds.ts does it. */
export function medEffects(m: MedDef): EffectRow[] {
  const out: EffectRow[] = [
    { label: 'Activation time', value: secs(m.useTime), tone: 'plain', icon: 'clock' },
  ];
  switch (m.effect) {
    case 'bandage':
      out.push({ label: 'Stops bleeding', value: 'one limb a use', tone: 'gain' });
      break;
    case 'surgery':
      out.push({
        label: 'Restores a destroyed limb or stomach',
        value: `to ${HEALTH.surgeryHp} HP`,
        tone: 'gain',
      });
      break;
    case 'heal':
      // A heal that stops bleeding does that first, from its HP.
      if (m.bleedCost !== undefined)
        out.push({ label: 'Stops bleeding', value: `${m.bleedCost} HP a limb`, tone: 'gain' });
      out.push({ label: 'Restores HP', value: 'skips destroyed parts', tone: 'gain' });
      break;
  }
  return out;
}

export function medSection(ctx: PanelContext): Section {
  const { items, item, player } = ctx;
  const m = ctx.def as MedDef;
  const lines: StatLine[] =
    m.effect === 'heal'
      ? [
          {
            label: 'HP',
            value: <DurabilityValue now={item.left ?? 0} max={m.hp!} start={m.hp!} wholeNumbers />,
          },
        ]
      : [{ label: 'Uses', value: `${item.left ?? 1}/${m.uses ?? 1}` }];
  return {
    buttons: [
      sellButton(ctx),
      { id: 'source', label: 'Source', icon: 'source', onPress: () => ctx.open('source') },
      dropButton(ctx.own),
    ],
    rows: (
      <>
        <StatLines lines={lines} />
        <EffectRows title="Effects" rows={medEffects(m)} />
      </>
    ),
    attached: (view) =>
      view === 'source'
        ? {
            title: 'Source',
            body: (
              <SourceList
                id={m.id}
                source={sourceOf(items, m.id, false, player)}
                inRaid={ctx.inRaid}
                onMarket={player?.goMarket && (() => player.goMarket!(m.id))}
              />
            ),
          }
        : null,
  };
}
