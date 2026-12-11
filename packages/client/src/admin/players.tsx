import { levelOf } from '@mes/shared';
import { useState, type ReactNode } from 'react';
import type { PlayerRow } from '../../../server/src/board-types';
import { ago, cash, percent, shortCash, useBoard, when } from './api';
import { Doing } from './bits';

interface Column {
  name: string;
  by: (r: PlayerRow) => number | string;
  show: (r: PlayerRow) => ReactNode;
  title?: (r: PlayerRow) => string;
}

const rate = (n: number, of: number): number => (of ? n / of : -1);

const COLUMNS: readonly Column[] = [
  {
    name: 'Player',
    by: (r) => r.username.toLowerCase(),
    show: (r) => <a href={`#/player/${r.id}`}>{r.username}</a>,
  },
  {
    name: 'Now',
    by: (r) => ['offline', 'lost', 'menu', 'raid'].indexOf(r.doing),
    show: (r) => <Doing doing={r.doing} />,
  },
  {
    name: 'Last active',
    by: (r) => r.lastActive ?? 0,
    show: (r) => ago(r.lastActive),
    title: (r) => when(r.lastActive),
  },
  { name: 'Level', by: (r) => r.xp, show: (r) => levelOf(r.xp) },
  {
    name: 'Money',
    by: (r) => r.money ?? -1,
    show: (r) => (r.money === null ? 'unreadable' : shortCash(r.money)),
    title: (r) => r.broken ?? cash(r.money ?? 0),
  },
  {
    name: 'Stash',
    by: (r) => r.stashWorth,
    show: (r) => shortCash(r.stashWorth),
    title: (r) => cash(r.stashWorth),
  },
  {
    name: 'Wearing',
    by: (r) => r.gearWorth,
    show: (r) => shortCash(r.gearWorth),
    title: (r) => cash(r.gearWorth),
  },
  { name: 'Raids', by: (r) => r.stats.raids, show: (r) => r.stats.raids },
  {
    name: 'Survived',
    by: (r) => rate(r.stats.extracted, r.stats.raids),
    show: (r) => percent(r.stats.extracted, r.stats.raids),
  },
  {
    name: 'Kills a raid',
    by: (r) => rate(r.stats.kills, r.stats.raids),
    show: (r) => (r.stats.raids ? (r.stats.kills / r.stats.raids).toFixed(1) : '–'),
  },
  {
    name: 'Joined',
    by: (r) => r.createdAt,
    show: (r) => ago(r.createdAt),
    title: (r) => when(r.createdAt),
  },
];

const FILTERS: readonly { name: string; has: (r: PlayerRow) => boolean }[] = [
  { name: 'Everyone', has: () => true },
  { name: 'Active now', has: (r) => r.doing === 'menu' || r.doing === 'raid' },
  { name: 'In a raid', has: (r) => r.doing === 'raid' },
  { name: 'Raid never ended', has: (r) => r.doing === 'lost' },
];

export function PlayersPage(): ReactNode {
  const { players } = useBoard();
  const [find, setFind] = useState('');
  const [filter, setFilter] = useState(FILTERS[0]!);
  const [sort, setSort] = useState({ column: 2, down: true });
  if (!players.data) return <p className="empty">{players.error ?? 'Loading players…'}</p>;
  const by = COLUMNS[sort.column]!.by;
  const rows = players.data
    .filter((r) => filter.has(r) && r.username.toLowerCase().includes(find.trim().toLowerCase()))
    .sort((a, b) => {
      const x = by(a);
      const y = by(b);
      const n = x < y ? -1 : x > y ? 1 : a.username.localeCompare(b.username);
      return sort.down ? -n : n;
    });
  return (
    <div>
      <div className="toolbar">
        <input
          type="search"
          placeholder="Search players"
          value={find}
          onChange={(e) => setFind(e.target.value)}
        />
        <div className="chips">
          {FILTERS.map((f) => (
            <button key={f.name} className={f === filter ? 'on' : ''} onClick={() => setFilter(f)}>
              {f.name} <small>{players.data!.filter(f.has).length}</small>
            </button>
          ))}
        </div>
      </div>
      <div className="panel table">
        <table>
          <thead>
            <tr>
              {COLUMNS.map((c, i) => (
                <th
                  key={c.name}
                  aria-sort={sort.column !== i ? 'none' : sort.down ? 'descending' : 'ascending'}
                >
                  <button
                    onClick={() =>
                      setSort({ column: i, down: sort.column === i ? !sort.down : i > 0 })
                    }
                  >
                    {c.name}
                    {sort.column === i && (sort.down ? ' ↓' : ' ↑')}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} onClick={() => (location.hash = `#/player/${r.id}`)}>
                {COLUMNS.map((c) => (
                  <td key={c.name} title={c.title?.(r)}>
                    {c.show(r)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        {!rows.length && <p className="empty">No players match.</p>}
      </div>
    </div>
  );
}
