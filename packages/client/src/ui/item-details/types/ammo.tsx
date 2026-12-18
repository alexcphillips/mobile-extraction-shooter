import { firesRound, roundCaliber, type ItemDb, type RoundDef, type WeaponDef } from '@mes/shared';
import { dropButton, sellButton, splitButton } from '../buttons';
import { GunList } from '../pieces/gun-list';
import { LevelTag } from '../pieces/gun-details';
import { PenetrationTip } from '../pieces/level-tip';
import { StatLines, type StatLine } from '../pieces/stat-lines';
import { SourceList } from '../pieces/usage-source';
import type { PanelContext, Section } from '../section';
import { sourceOf } from '../sources';

/*
 * Ammo (features/item-details/ammo.md): Sell, Split and Source, Drop in a raid; the stat
 * lines with their help tips: penetration, damage, armor damage, bleed chance when it
 * stands out for its caliber, and the guns that fire it.
 */

const pct = (f: number): string => `${Math.round(f * 100)}%`;

/** The usual bleed chance for a caliber: the median of its rounds'. */
function usualBleed(items: ItemDb, caliber: string): number {
  const all = [...items.values()]
    .filter((d): d is RoundDef => d.type === 'ammo' && roundCaliber(d) === caliber)
    .map((d) => d.bleedChance)
    .sort((a, b) => a - b);
  if (!all.length) return 0;
  const mid = all.length >> 1;
  return all.length % 2 ? all[mid]! : (all[mid - 1]! + all[mid]!) / 2;
}

function damageTip(r: RoundDef): string {
  const per = r.pellets ? ` per pellet, ${r.pellets} pellets a shot` : '';
  if (!r.falloff) return `${r.damage}${per}, at any range it reaches.`;
  const f = r.falloff;
  return `${r.damage}${per} up to ${f.from} m, falling to ${pct(f.floor)} of it by ${f.to} m.`;
}

export function ammoSection(ctx: PanelContext): Section {
  const { items, def, player } = ctx;
  const round = def as RoundDef;
  const caliber = roundCaliber(round);
  const guns = [...items.values()].filter(
    (g): g is WeaponDef => g.type === 'weapon' && !g.spawns && firesRound(items, g, round.id),
  );
  const lines: StatLine[] = [
    {
      label: 'Penetration level',
      value: <LevelTag level={round.level} />,
      tip: <PenetrationTip level={round.level} />,
    },
    {
      label: 'Damage',
      value: `${round.damage}${round.pellets ? ` × ${round.pellets}` : ''}`,
      tip: damageTip(round),
    },
    {
      label: 'Armor damage',
      value: String(round.armorDamage),
      tip: 'How much armor durability a hit takes, before the armor’s level weighs on it.',
    },
  ];
  if (round.bleedChance > usualBleed(items, caliber))
    lines.push({ label: 'Bleed chance', value: pct(round.bleedChance) });
  lines.push({
    label: 'Firearms',
    value: caliber,
    tip: <GunList guns={guns.map((g) => ({ id: g.id, name: g.name }))} onOpen={ctx.show} />,
  });
  return {
    buttons: [
      sellButton(ctx),
      splitButton(ctx),
      { id: 'source', label: 'Source', icon: 'source', onPress: () => ctx.open('source') },
      dropButton(ctx.own),
    ],
    rows: <StatLines lines={lines} />,
    attached: (view) =>
      view === 'source'
        ? {
            title: 'Source',
            body: (
              <SourceList
                id={def.id}
                source={sourceOf(items, def.id, false, player)}
                inRaid={ctx.inRaid}
                onMarket={player?.goMarket && (() => player.goMarket!(def.id))}
              />
            ),
          }
        : null,
  };
}
