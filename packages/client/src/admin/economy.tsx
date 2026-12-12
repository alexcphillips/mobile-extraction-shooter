import { useState, type ReactNode } from 'react';
import type { Economy, ItemStat } from '../../../server/src/board-types';
import { cash, shortCash, useBoard, usePoll } from './api';
import { Stat } from './bits';
import { DayBars } from './charts';
import { ItemPicture } from './inventory';

/*
 * The Economy page: where money comes from and goes, and what items players hold against
 * what they fetch. Money is counted from when the game began recording it.
 */

/** What each `why` (server profiles.ts Why) means, for people. */
const WHY: Record<string, string> = {
  start: 'New players’ starting money',
  'vendor-sell': 'Selling to vendors',
  'vendor-buy': 'Buying from vendors',
  'quest-accept': 'Accepting quests',
  'quest-hand-over': 'Paying for quests',
  'quest-complete': 'Quest rewards',
  hangar: 'Hangar upgrades',
  'market-list': 'Market listing fees',
  'market-buy': 'Market purchases',
  'market-collect': 'Market sales collected',
  'raid-start': 'Starting raids (cash from a lost raid)',
  'raid-abandon': 'Abandoned raids',
  'raid-end': 'Raids: cash brought out, paid exits',
  stash: 'Stash',
  board: 'Admin board changes',
  cheat: 'Admin cheats',
  wipe: 'Resets',
  other: 'Other',
};
/** Not play: shown apart, and left out of the totals. */
const NOT_PLAY = new Set(['board', 'cheat', 'wipe', 'other']);

type ItemSort = 'worth' | 'held' | 'players' | 'gap';

export function EconomyPage(): ReactNode {
  const { place } = useBoard();
  const { data: e, error } = usePoll<Economy>(`${place}/economy`, 120_000);
  if (!e) return <p className="empty">{error ?? 'Loading…'}</p>;
  if (!e.ready)
    return <p className="empty">This database isn’t recording money yet: a deploy brings it.</p>;
  const play = e.reasons.filter((r) => !NOT_PLAY.has(r.why));
  const into = play.reduce((n, r) => n + r.in, 0);
  const out = play.reduce((n, r) => n + r.out, 0);
  return (
    <div className="insights">
      <div className="stats stats-big">
        <Stat name="Money held now" value={shortCash(e.held)} />
        <Stat name={`Came in, ${e.days.length} days`} value={shortCash(into)} />
        <Stat name={`Went out, ${e.days.length} days`} value={shortCash(out)} />
        <Stat
          name="Net"
          value={`${into - out < 0 ? '−' : '+'}${shortCash(Math.abs(into - out))}`}
          title="More in than out means money is piling up"
        />
      </div>
      <div className="overview-grid">
        <section className="panel">
          <h2>Money in and out each day</h2>
          <DayBars
            days={e.days.map((d) => ({ at: d.at, values: [d.in, d.out] }))}
            series={[
              { name: 'In', cls: 'a' },
              { name: 'Out', cls: 'c' },
            ]}
            side
            format={shortCash}
          />
          <p className="muted market-line">Every change, admin changes and resets included.</p>
        </section>
        <section className="panel">
          <h2>Where it comes from and goes</h2>
          <ul className="lines">
            {e.reasons.map((r) => (
              <li key={r.why} className={NOT_PLAY.has(r.why) ? 'muted' : ''}>
                <span>{WHY[r.why] ?? r.why}</span>
                <span className="num">
                  {r.in > 0 && <span className="good">+{shortCash(r.in)}</span>}{' '}
                  {r.out > 0 && <span className="bad">−{shortCash(r.out)}</span>}
                </span>
              </li>
            ))}
          </ul>
          {e.reasons.length === 0 && <p className="muted">Nothing recorded yet.</p>}
        </section>
      </div>
      <h2 className="section-title">Items</h2>
      <Items items={e.items} />
    </div>
  );
}

function Items({ items: list }: { items: readonly ItemStat[] }): ReactNode {
  const { items } = useBoard();
  const [q, setQ] = useState('');
  const [sort, setSort] = useState<ItemSort>('worth');
  const name = (id: string): string => items.get(id)?.name ?? id;
  const gap = (s: ItemStat): number => (s.market && s.vendor ? s.market.each / s.vendor : 0);
  const rows = list
    .filter((s) => !q || name(s.item).toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) =>
      sort === 'held'
        ? b.held - a.held
        : sort === 'players'
          ? b.players - a.players
          : sort === 'gap'
            ? gap(b) - gap(a)
            : b.held * b.vendor - a.held * a.vendor,
    )
    .slice(0, 150);
  return (
    <section className="panel">
      <div className="panel-head toolbar">
        <input
          placeholder="Find an item"
          aria-label="Find an item"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <div className="chips">
          {(
            [
              ['worth', 'Most worth held'],
              ['held', 'Most held'],
              ['players', 'Most players'],
              ['gap', 'Market over vendor'],
            ] as const
          ).map(([k, n]) => (
            <button key={k} className={sort === k ? 'on' : ''} onClick={() => setSort(k)}>
              {n}
            </button>
          ))}
        </div>
      </div>
      <div className="table">
        <table className="market-table">
          <thead>
            <tr>
              <th>Item</th>
              <th title="In every stash and on every player">Held</th>
              <th>Players</th>
              <th title="Of those held, found in raid">Found</th>
              <th title="What a vendor pays for one">Vendor</th>
              <th title="Average sale on the market, and how many sold, recently">Market</th>
              <th title="Market price over what a vendor pays">Ratio</th>
              <th title="Held, at what a vendor pays">Worth held</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((s) => (
              <tr key={s.item}>
                <td>
                  <span className="market-item">
                    <ItemPicture item={{ item: s.item, count: 1 }} />
                    {name(s.item)}
                  </span>
                </td>
                <td>{s.held.toLocaleString('en')}</td>
                <td>{s.players}</td>
                <td>{s.held ? `${Math.round((s.found / s.held) * 100)}%` : '–'}</td>
                <td>{cash(s.vendor)}</td>
                <td>
                  {s.market ? (
                    <>
                      {cash(s.market.each)} <small className="muted">×{s.market.sold}</small>
                    </>
                  ) : (
                    '–'
                  )}
                </td>
                <td className={gap(s) > 3 ? 'note' : ''}>
                  {gap(s) ? `${gap(s).toFixed(1)}×` : '–'}
                </td>
                <td>{shortCash(s.held * s.vendor)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
