import {
  aimMoveAt,
  caliberOf,
  createWeaponStats,
  drawTimeAt,
  firesRound,
  jumpAt,
  loadedAmmo,
  raiseTimeAt,
  roundOf,
  statAt,
  swayAt,
  weaponDef,
  weaponStats,
  type GunStat,
  type Item,
  type ItemDb,
  type RoundDef,
  type WeaponState,
  type WeaponStats,
} from '@mes/shared';
import { useState, type ReactNode } from 'react';
import { TabBar } from '../../kit';
import { levelColor } from '../../levels';
import { signedShare, STAT_NAMES, StatScore } from '../../stat-bars';

/*
 * A gun's Details overlay (guns.md → Buttons): its stats in four tabs, Damage, Control,
 * Handling and Accuracy, by their names in weapon-stats.md. Damage comes from the round, so
 * that tab names the one loaded and sets the gun's other rounds beside it.
 */

type Row = [label: string, value: ReactNode, sub?: true];
type TabId = 'damage' | 'control' | 'handling' | 'accuracy';

const TABS: readonly { id: TabId; label: string }[] = [
  { id: 'damage', label: 'Damage' },
  { id: 'control', label: 'Control' },
  { id: 'handling', label: 'Handling' },
  { id: 'accuracy', label: 'Accuracy' },
];

// Scratch for a gun's stats with its attachments.
const stats = createWeaponStats();

const seconds = (s: number): string => `${+s.toFixed(2)} s`;

/** A level tag in its level's color (ui.md → level). */
export function LevelTag({ level }: { level: number }): ReactNode {
  return (
    <i className="level-tag" style={{ background: levelColor(level) }}>
      {level}
    </i>
  );
}

/** What a gun stat's points come to, for its bar's title. */
function statTitle(s: WeaponStats, stat: GunStat): string {
  switch (stat) {
    case 'recoilUp':
      return `Kick ${+s.recoilUp.toFixed(2)}° up per shot`;
    case 'recoilSide':
      return `Kick up to ${+s.recoilSide.toFixed(2)}° sideways per shot`;
    case 'stability':
      return `View and gun jump ×${+jumpAt(s.points.stability).toFixed(2)} per shot`;
    case 'handling':
      return `Aim ${seconds(s.aimTime)} · draw ${seconds(drawTimeAt(s.points.handling))}`;
    case 'hipFire':
      return `Wanders ×${+(s.hipSpread / statAt('hipFire', 50)).toFixed(2)} from the hip`;
    case 'accuracy':
      return `Within ${+(Math.tan((s.aimSpread * Math.PI) / 180) * 1e4).toFixed(1)} cm at 100 m`;
    case 'range':
      return `Shots stop at ${Math.round(s.range)} m`;
    case 'loudness':
      return `Heard from ${Math.round(s.loudness)} m`;
  }
}

const score = (s: WeaponStats, stat: GunStat): Row => [
  STAT_NAMES[stat],
  <StatScore key={stat} value={s.points[stat]} title={statTitle(s, stat)} />,
];

/** Handling's parts for a gun as built (weapon-stats.md → Handling). */
function handlingRows(s: WeaponStats): Row[] {
  const sway = swayAt(s.points.handling);
  return [
    ['Aim', seconds(s.aimTime), true],
    ['Draw', seconds(drawTimeAt(s.points.handling)), true],
    ['Aimed sway', sway === 1 ? 'normal' : signedShare(sway), true],
    ['Reload', seconds(s.reloadTime), true],
    ['Sprint to fire', seconds(raiseTimeAt(s.points.handling)), true],
    ['Moving aimed', `${Math.round(aimMoveAt(s.points.handling) * 100)}% speed`, true],
  ];
}

const hits = (r: RoundDef): string => `${r.damage}${r.pellets ? ` × ${r.pellets}` : ''}`;

function rowsFor(items: ItemDb, gun: WeaponState, s: WeaponStats, tab: TabId): Row[] {
  const def = weaponDef(items, gun.item);
  switch (tab) {
    case 'damage': {
      // A gun never loaded names no round, so its damage is the rounds' (OtherRounds).
      const loaded = loadedAmmo(gun);
      const round = loaded === null ? null : roundOf(items, loaded);
      return [
        ...(round
          ? ([
              ['Round', <RoundName key="r" round={round} />],
              ['Damage', hits(round)],
              ['Armor damage', String(round.armorDamage)],
            ] as Row[])
          : ([['Round', 'None loaded']] as Row[])),
        ['Fire rate', `${def.rpm} rpm · ${def.fireMode === 'auto' ? 'auto' : 'semi'}`],
        score(s, 'range'),
        ['Shots stop at', `${Math.round(s.range)} m`, true],
        ...(round?.falloff
          ? ([
              ['Full damage to', `${Math.round(round.falloff.from * s.rangeScale)} m`, true],
            ] as Row[])
          : []),
      ];
    }
    case 'control':
      return [score(s, 'recoilUp'), score(s, 'recoilSide'), score(s, 'stability')];
    case 'handling':
      return [score(s, 'handling'), ...handlingRows(s)];
    case 'accuracy':
      return [
        score(s, 'hipFire'),
        score(s, 'accuracy'),
        score(s, 'loudness'),
        ['Heard from', `${Math.round(s.loudness)} m`, true],
      ];
  }
}

function RoundName({ round }: { round: RoundDef }): ReactNode {
  return (
    <>
      <LevelTag level={round.level} /> {round.name}
    </>
  );
}

function Rows({ rows }: { rows: Row[] }): ReactNode {
  return (
    <dl className="idp-stats">
      {rows.map(([label, value, sub]) => (
        <div key={label} className={sub ? 'sub' : undefined}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** The gun's other rounds against the one loaded (all, with none): level, damage and armor damage. */
function OtherRounds({ items, gun }: { items: ItemDb; gun: WeaponState }): ReactNode {
  const def = weaponDef(items, gun.item);
  const loaded = loadedAmmo(gun);
  const rounds = [...items.values()]
    .filter(
      (d): d is RoundDef => d.type === 'ammo' && d.id !== loaded && firesRound(items, def, d.id),
    )
    .sort((a, b) => a.level - b.level || a.damage - b.damage);
  if (!rounds.length) return null;
  return (
    <section className="idp-rounds">
      <h4>
        {loaded === null ? '' : 'Other '}
        {caliberOf(items, def)} rounds
      </h4>
      <table>
        <thead>
          <tr>
            <th>Round</th>
            <th>Damage</th>
            <th>Armor</th>
          </tr>
        </thead>
        <tbody>
          {rounds.map((r) => (
            <tr key={r.id}>
              <td>
                <RoundName round={r} />
              </td>
              <td>{hits(r)}</td>
              <td>{r.armorDamage}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

export function GunDetails({ items, item }: { items: ItemDb; item: Item }): ReactNode {
  const [tab, setTab] = useState<TabId>('damage');
  const gun = item as WeaponState;
  const s = weaponStats(items, gun, stats);
  return (
    <>
      <TabBar tabs={TABS} value={tab} onChange={(t) => setTab(t as TabId)} />
      <Rows rows={rowsFor(items, gun, s, tab)} />
      {tab === 'damage' && <OtherRounds items={items} gun={gun} />}
    </>
  );
}
