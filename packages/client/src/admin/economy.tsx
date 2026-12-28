import { useState, type ReactNode } from 'react';
import type { VendorOffer } from '@mes/shared';
import type { Economy, ItemStat, OfferStat } from '../../../server/src/board-types';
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
  'market-collect': 'Market sales and refunds collected',
  'market-order': 'Market buy orders placed',
  'market-fill': 'Market buy orders filled',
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
      <h2 className="section-title">Vendors, last {e.days.length} days</h2>
      <Vendors e={e} />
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

/**
 * Each vendor's offers by how often they were bought, the never-bought flagged, and what
 * players sell to vendors most. An offer is matched by its place in the list and its item,
 * else by its item, since a list can be reordered.
 */
function Vendors({ e }: { e: Economy }): ReactNode {
  const { content, items } = useBoard();
  const name = (id: string): string => items.get(id)?.name ?? id;
  return (
    <div className="columns">
      {content.vendors.map((v) => {
        const used = e.offers.filter((o) => o.vendor === v.id);
        // Each record counts once: its own place first, then an offer of its item left over.
        const claimed = new Set<OfferStat>();
        const exact = v.sells.map((offer, index) => {
          const stat = used.find((o) => o.index === index && o.item === offer.item);
          if (stat) claimed.add(stat);
          return stat;
        });
        const all = v.sells.map((offer, index) => {
          let stat = exact[index];
          if (!stat) {
            stat = used.find((o) => !claimed.has(o) && o.item === offer.item);
            if (stat) claimed.add(stat);
          }
          return { offer, index, stat };
        });
        // A pool vendor offers every item, a few at a time: only what's been bought says anything.
        const rows = v.pool ? all.filter((r) => r.stat) : all;
        rows.sort((a, b) => (b.stat?.bought ?? 0) - (a.stat?.bought ?? 0));
        const never = rows.filter((r) => !r.stat).length;
        return <VendorCard key={v.id} name={v.name} rows={rows} never={never} />;
      })}
      <section className="panel">
        <h2>Sold to vendors most</h2>
        {e.sold.length === 0 ? (
          <p className="muted">Nothing yet.</p>
        ) : (
          <ul className="lines">
            {e.sold.slice(0, 20).map((x) => (
              <li key={x.item}>
                <span>{name(x.item)}</span>
                <span className="num">
                  {x.count.toLocaleString('en')} <small className="muted">by {x.players}</small>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

/** How many of a vendor's offers show before "show all". */
const OFFERS_SHOWN = 8;

function VendorCard({
  name,
  rows,
  never,
}: {
  name: string;
  rows: { offer: VendorOffer; index: number; stat: OfferStat | undefined }[];
  never: number;
}): ReactNode {
  const { items } = useBoard();
  const [all, setAll] = useState(false);
  const shown = all ? rows : rows.filter((r) => r.stat).slice(0, OFFERS_SHOWN);
  return (
    <section className="panel">
      <div className="panel-head">
        <h2>{name}</h2>
        <span className="muted">
          {never ? `${never} of ${rows.length} never bought` : 'every offer bought'}
        </span>
      </div>
      {shown.length === 0 && <p className="muted">Nothing bought yet.</p>}
      <ul className="lines">
        {shown.map(({ offer, index, stat }) => (
          <li key={index} className={stat ? '' : 'muted'}>
            <span>
              {items.get(offer.item)?.name ?? offer.item}
              {offer.count && offer.count > 1 ? ` × ${offer.count}` : ''}
              {offer.barter && <small className="muted"> barter</small>}
              {offer.level && offer.level > 1 && (
                <small className="muted"> level {offer.level}</small>
              )}
            </span>
            <span className="num">
              {stat ? (
                <>
                  {stat.bought.toLocaleString('en')}{' '}
                  <small className="muted">by {stat.players}</small>
                </>
              ) : (
                'never'
              )}
            </span>
          </li>
        ))}
      </ul>
      {rows.length > shown.length || all ? (
        <button className="quiet" onClick={() => setAll(!all)}>
          {all ? 'Show the most bought' : `Show all ${rows.length} offers`}
        </button>
      ) : null}
    </section>
  );
}
