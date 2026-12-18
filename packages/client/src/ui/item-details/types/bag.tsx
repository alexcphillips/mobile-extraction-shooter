import type { ContainerDef } from '@mes/shared';
import { dropButton, repairButton, sellButton } from '../buttons';
import { DurabilityValue, durabilityTip } from '../pieces/durability-bar';
import { EffectRows } from '../pieces/effect-rows';
import { LevelTag } from '../pieces/gun-details';
import { LayoutPreview, cellsOf } from '../pieces/layout-preview';
import { ProtectionTip } from '../pieces/level-tip';
import { StatLines, type StatLine } from '../pieces/stat-lines';
import { SourceList } from '../pieces/usage-source';
import type { PanelButton, PanelContext, Section } from '../section';
import { sourceOf } from '../sources';
import { asArmor, effects, protects } from './armor';

/*
 * Backpacks and rigs (features/item-details/bags-and-rigs.md): Equip or Swap (or Unequip),
 * Sell, Source and Drop in a raid; Slots with the layout tip, and the effects only when it
 * has a penalty. An armored rig is both: Slots first, then the armor's rows.
 */

export function bagSection(ctx: PanelContext): Section {
  const { items, item, inRaid, own, player } = ctx;
  const c = ctx.def as ContainerDef;
  const a = asArmor(c);
  const wear = own?.armor?.wear;

  const buttons: (PanelButton | null)[] = [
    wear
      ? {
          id: 'wear',
          label: wear.label,
          icon: 'equip',
          outOfRaid: true,
          why: wear.why,
          note: wear.off.length ? `Takes off ${wear.off.join(', ')}` : undefined,
          onPress: wear.run,
        }
      : null,
    sellButton(ctx),
    { id: 'source', label: 'Source', icon: 'source', onPress: () => ctx.open('source') },
    repairButton(own),
    dropButton(own),
  ];

  const lines: StatLine[] = [
    {
      label: 'Slots',
      value: String(cellsOf(c.grid, c.sections)),
      tip: <LayoutPreview grid={c.grid} sections={c.sections} />,
    },
  ];
  if (c.armor) {
    const now = item.durability ?? c.armor.durability;
    const max = item.max ?? c.armor.durability;
    lines.push(
      {
        label: 'Durability',
        value: <DurabilityValue now={now} max={max} start={c.armor.durability} />,
        tip: durabilityTip(max, c.armor.durability),
      },
      {
        label: 'Protection level',
        value: <LevelTag level={c.armor.level} />,
        tip: <ProtectionTip level={c.armor.level} />,
      },
      { label: 'Protects', value: protects(a, null) },
    );
  }
  const rows = effects(items, a, null);
  if (c.armor) rows.push({ label: 'No body armor with it', tone: 'danger' });

  return {
    buttons,
    rows: (
      <>
        <StatLines lines={lines} />
        {rows.length > 0 && <EffectRows title="Effects" rows={rows} />}
      </>
    ),
    attached: (view) =>
      view === 'source'
        ? {
            title: 'Source',
            body: (
              <SourceList
                id={c.id}
                source={sourceOf(items, c.id, false, player)}
                inRaid={inRaid}
                onMarket={player?.goMarket && (() => player.goMarket!(c.id))}
              />
            ),
          }
        : null,
  };
}
