import {
  condition,
  grenadeEffect,
  isMoney,
  itemDef,
  sellParts,
  type Item,
  type ItemDb,
  type ArmorStats,
  type ItemDef,
} from '@mes/shared';
import type { ReactNode } from 'react';
import { levelColor } from '../levels';
import { Money } from '../kit';
import { tenths } from '../raid-screen';
import { dropButton, sellButton, splitButton } from './buttons';
import type { PanelContext, Section } from './section';
import { sourceLines, usageLines } from './sources';

/*
 * Today's rows, for the item types without their own section yet (features/item-details.md
 * → The shell): each type's session moves its rows into a types/ file built from pieces and
 * deletes them here; the last one deletes this file. The only file in the panel besides the
 * pieces allowed its own markup (item-details.test.ts).
 */

/** A label and its value; a sub row is indented under the one above (Handling's parts). */
type Row = [label: string, value: ReactNode, sub?: true];

/** Sell, Split and Drop, then today's rows, value, usage and source. */
export function legacySection(ctx: PanelContext): Section {
  return {
    buttons: [sellButton(ctx), splitButton(ctx), dropButton(ctx.own)],
    rows: <LegacyRows ctx={ctx} />,
  };
}

function LegacyRows({ ctx }: { ctx: PanelContext }): ReactNode {
  const { items, item, def, quests } = ctx;
  const usage = usageLines(items, quests, def.id);
  const source = sourceLines(def.id);
  return (
    <>
      <div className="item-details-info">
        <Value items={items} item={item} />
      </div>
      <dl className="item-details-stats">
        {rows(items, item, def).map(([label, value, sub]) => (
          <div key={label} className={sub ? 'sub' : undefined}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {(
        [
          [def.type === 'quest' ? 'Quest item for' : 'Usage', usage],
          ['Source', source],
        ] as const
      ).map(
        ([title, lines]) =>
          lines.length > 0 && (
            <section key={title} className="item-details-more">
              <h3>{title}</h3>
              <dl className="item-details-list">
                {lines.map(([label, text], i) => (
                  <div key={`${label}:${i}`}>
                    <dt>{label}</dt>
                    <dd>{text}</dd>
                  </div>
                ))}
              </dl>
            </section>
          ),
      )}
    </>
  );
}

/** What a vendor pays for it, part by part for a gun with attachments or rounds in it. */
function Value({ items, item }: { items: ItemDb; item: Item }): ReactNode {
  const def = itemDef(items, item.item);
  const parts = sellParts(items, item);
  const total = parts.reduce((n, p) => n + p.price, 0);
  const money = isMoney(items, def.id);
  const worn = condition(items, item) < 1;
  return (
    <div className="item-details-value">
      {total > 0 && (
        <div className="item-details-total">
          <span>{money ? 'Worth' : 'Vendors pay'}</span>
          <b>
            <Money amount={total} />
          </b>
        </div>
      )}
      {total > 0 && parts.length > 1 && (
        <ul className="item-details-parts">
          {parts.map((p) => (
            <li key={p.id}>
              <span>
                {itemDef(items, p.id).name}
                {p.count > 1 && ` × ${p.count}`}
              </span>
              <Money amount={p.price} />
            </li>
          ))}
        </ul>
      )}
      {total > 0 && worn && <p className="raid-note">Less than new: it's worn or part-used.</p>}
      {money && (
        <p className="raid-note">Goes into your money at its full value when you get out.</p>
      )}
    </div>
  );
}

/** A hearing share as a signed percentage: "+20% hearing range", "−15% hearing range" (GZ-2). */
const hearingText = (h: number): string =>
  `${h > 0 ? '+' : '−'}${Math.round(Math.abs(h) * 100)}% hearing range`;

function Level({ level }: { level: number }): ReactNode {
  return (
    <i className="level-tag" style={{ background: levelColor(level) }}>
      {level}
    </i>
  );
}

const seconds = (s: number): string => `${+s.toFixed(2)} s`;

const percent = (f: number): string => `${Math.round(f * 100)}%`;

/** The stats that matter for each kind of item. */
function rows(items: ItemDb, item: Item, def: ItemDef): Row[] {
  switch (def.type) {
    // Guns, ammo, armor, bags, rigs, attachments, meds and repair kits have their own sections (types/).
    case 'weapon':
    case 'attachment':
    case 'med':
    case 'repair':
    case 'ammo':
    case 'armor':
    case 'container':
      return [];
    case 'headset':
      return [['Hearing', hearingText(def.hearing)]];
    case 'visor':
      return [...armorRows(item, def), ['Covers', 'the face: head hits from the front']];
    case 'nightVision':
      return [
        ['Fits', 'helmets with a night vision mount'],
        ['Brightness', `${def.gain}×`],
        ['View', def.shape === 'dual' ? 'two tubes' : 'one tube'],
      ];
    case 'melee':
      return [
        [
          'Damage',
          <>
            <Level level={def.level} />
            {def.damage} · {def.armorDamage} to armor
          </>,
        ],
        ['Bleed chance', percent(def.bleedChance)],
        ['Swing time', seconds(def.swingTime)],
        ['Reach', `${def.reach} m`],
      ];
    case 'grenade': {
      const effect = grenadeEffect(def);
      const end: Row[] = [
        ['Fuse', seconds(def.fuse)],
        ['Heard from', `${def.loudness} m`],
      ];
      if (effect === 'smoke')
        return [
          ['Effect', 'A cloud enemies can’t see through'],
          ['Cloud', `${def.radius} m · ${seconds(def.smokeTime ?? 0)}`],
          ...end,
        ];
      return [
        [
          'Damage',
          <>
            <Level level={def.level} />
            {def.damage} at the center · {def.armorDamage} to armor
          </>,
        ],
        ['Radius', `${def.radius} m`],
        ['Bleed chance', percent(def.bleedChance)],
        ...end,
      ];
    }
    case 'key':
      return [
        [
          'Uses',
          def.uses === undefined ? 'Never wears out' : `${item.left ?? 0} / ${def.uses} left`,
        ],
      ];
    case 'loot':
      return def.stack ? [['Stack', `${item.count} / ${def.stack}`]] : [];
    case 'quest':
      return [];
  }
}

/** Armor's rows, or an armored rig's: level, durability, what repairs wore off. */
function armorRows(item: Item, a: ArmorStats): Row[] {
  return [
    ['Protection', <Level key="l" level={a.level} />],
    ['Durability', `${tenths(item.durability ?? 0)} / ${tenths(item.max ?? a.durability)}`],
    // Repairs wear the max down (sim/repair.ts).
    ...(item.max !== undefined
      ? [['Max durability', `${tenths(item.max)} of ${a.durability}`] as Row]
      : []),
  ];
}
