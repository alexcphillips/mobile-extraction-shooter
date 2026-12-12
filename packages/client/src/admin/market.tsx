import type { MyListingStatus } from '@mes/shared';
import { useState, type ReactNode } from 'react';
import type {
  MarketDay,
  MarketOverview,
  MarketTradeRow,
  PlayerMarket,
} from '../../../server/src/board-types';
import { ago, cash, percent, plural, shortCash, useBoard, usePoll, when } from './api';
import { Stat } from './bits';
import { ItemPicture } from './inventory';

/*
 * The player page's Market tab: what they've listed, sold and bought on the player market,
 * and their listings, up now first. Read only.
 */

const STATUS: Record<MyListingStatus, string> = {
  open: 'Up',
  sold: 'Sold out',
  cancelled: 'Cancelled',
  expired: 'Expired',
};

/** How long until a time, or how long ago it was. */
function until(at: number, now: number): string {
  const s = (at - now) / 1000;
  if (s <= 0) return ago(at, now);
  if (s < 3600) return `in ${Math.ceil(s / 60)} min`;
  if (s < 86400) return `in ${Math.floor(s / 3600)} h ${Math.floor((s % 3600) / 60)} m`;
  return `in ${plural(Math.floor(s / 86400), 'day')}`;
}

export function MarketTab({ id }: { id: string }): ReactNode {
  const { place, items } = useBoard();
  const polled = usePoll<PlayerMarket>(`${place}/players/${id}/market`, 15_000);
  const m = polled.data;
  if (!m)
    return (
      <p className="empty">{polled.error ? `Couldn’t load it: ${polled.error}` : 'Loading…'}</p>
    );
  if (!m.ready)
    return <p className="empty">This database hasn’t the market yet: a deploy brings it.</p>;
  const s = m.stats;
  const name = (item: string): string => items.get(item)?.name ?? item;

  return (
    <div className="market">
      <div className="columns">
        <section className="panel">
          <h2>Selling</h2>
          <div className="stats">
            <Stat name="Listings made" value={s.listings.toLocaleString('en')} />
            <Stat name="Up now" value={s.up} />
            <Stat
              name="Items sold"
              value={`${s.itemsSold.toLocaleString('en')} of ${s.itemsListed.toLocaleString('en')}`}
              title={`${percent(s.itemsSold, s.itemsListed)} of what they listed`}
            />
            <Stat name="Earned" value={cash(s.earned)} />
            <Stat name="Waiting to collect" value={cash(s.waiting)} />
            <Stat name="Fees paid" value={cash(s.fees)} />
          </div>
          <p className="muted market-line">
            {plural(s.soldOut, 'listing')} sold out, {s.cancelled} cancelled, {s.expired} expired.
            Sold to {plural(s.buyers, 'player')}.
            {s.toReturn > 0 && ` ${plural(s.toReturn, 'item')} still to go back to their stash.`}
          </p>
        </section>
        <section className="panel">
          <h2>Buying</h2>
          <div className="stats">
            <Stat name="Purchases" value={s.purchases.toLocaleString('en')} />
            <Stat name="Items bought" value={s.itemsBought.toLocaleString('en')} />
            <Stat name="Spent" value={cash(s.spent)} />
            <Stat
              name="Net"
              value={`${s.earned - s.fees - s.spent < 0 ? '−' : ''}${cash(Math.abs(s.earned - s.fees - s.spent))}`}
              title="Earned, less fees and what they spent"
            />
          </div>
          <p className="muted market-line">Bought from {plural(s.sellers, 'player')}.</p>
        </section>
      </div>

      <section className="panel">
        <h2>Listings</h2>
        {m.listings.length === 0 ? (
          <p className="muted">None yet.</p>
        ) : (
          <div className="table">
            <table className="market-table">
              <thead>
                <tr>
                  <th>Item</th>
                  <th>Status</th>
                  <th>Listed</th>
                  <th>Sold</th>
                  <th>Each</th>
                  <th>Fee</th>
                  <th>Earned</th>
                  <th>Ends</th>
                </tr>
              </thead>
              <tbody>
                {m.listings.map((l) => (
                  <tr key={l.id}>
                    <td>
                      <span className="market-item">
                        <ItemPicture item={l.item} />
                        {name(l.item.item)} × {l.count}
                      </span>
                    </td>
                    <td>
                      <span className={`listing listing-${l.status}`}>{STATUS[l.status]}</span>
                      {l.toReturn > 0 && <small className="muted"> · {l.toReturn} to return</small>}
                    </td>
                    <td className="muted" title={when(l.createdAt)}>
                      {ago(l.createdAt, m.now)}
                    </td>
                    <td>
                      {l.sold}/{l.count}
                    </td>
                    <td>{cash(l.price)}</td>
                    <td>{cash(l.fee)}</td>
                    <td>{l.earned ? cash(l.earned) : '–'}</td>
                    <td className="muted" title={when(l.expiresAt)}>
                      {l.status === 'open' || l.status === 'expired'
                        ? until(l.expiresAt, m.now)
                        : '–'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <div className="columns">
        <Trades title="Sold" rows={m.sold} who="To" now={m.now} name={name} />
        <Trades title="Bought" rows={m.bought} who="From" now={m.now} name={name} />
      </div>
    </div>
  );
}

function Trades({
  title,
  rows,
  who,
  now,
  name,
}: {
  title: string;
  rows: readonly MarketTradeRow[];
  who: string;
  now: number;
  name: (item: string) => string;
}): ReactNode {
  return (
    <section className="panel">
      <h2>{title}</h2>
      {rows.length === 0 ? (
        <p className="muted">None yet.</p>
      ) : (
        <div className="table">
          <table className="market-table">
            <thead>
              <tr>
                <th>Item</th>
                <th>{who}</th>
                <th>When</th>
                <th>Total</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((t) => (
                <tr key={t.id}>
                  <td>
                    {name(t.item)} × {t.count}
                  </td>
                  <td>
                    {t.other ? (
                      <a href={`#/player/${t.other.id}`}>{t.other.username}</a>
                    ) : (
                      <span className="muted">Account gone</span>
                    )}
                  </td>
                  <td className="muted" title={when(t.at)}>
                    {ago(t.at, now)}
                  </td>
                  <td>
                    {cash(t.total)}
                    {who === 'To' && !t.collected && <small className="note"> waiting</small>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

// ---------------------------------------------------------------------------------------

/** The overview page's market: what's up now, trading over the recent days, who and what. */
export function MarketOverviewSection(): ReactNode {
  const { place, items } = useBoard();
  const { data: m, error } = usePoll<MarketOverview>(`${place}/market`, 60_000);
  const name = (item: string): string => items.get(item)?.name ?? item;
  const days = m?.days.length ?? 0;
  return (
    <section className="market-overview">
      <h2 className="section-title">Market</h2>
      {error && <p className="empty">{error}</p>}
      {m && !m.ready && (
        <p className="empty">This database hasn’t the market yet: a deploy brings it.</p>
      )}
      {m?.ready && (
        <>
          <div className="stats stats-big">
            <Stat
              name="Up for sale"
              value={shortCash(m.up.worth)}
              title={`${plural(m.up.items, 'item')} in ${plural(m.up.listings, 'listing')}, from ${plural(m.up.sellers, 'seller')}`}
            />
            <Stat name="Listings up" value={m.up.listings.toLocaleString('en')} />
            <Stat
              name={`Traded, ${days} days`}
              value={shortCash(m.recent.traded)}
              title={`${plural(m.recent.items, 'item')} in ${plural(m.recent.sales, 'sale')}`}
            />
            <Stat name={`Fees taken, ${days} days`} value={shortCash(m.recent.fees)} />
            <Stat name="Waiting to collect" value={shortCash(m.waiting)} />
            <Stat
              name="Traded ever"
              value={shortCash(m.ever.traded)}
              title={`${plural(m.ever.sales, 'sale')}; ${cash(m.ever.fees)} in fees from ${plural(m.ever.listings, 'listing')}`}
            />
          </div>
          <div className="overview-grid">
            <div className="stack">
              <section className="panel">
                <h2>Money traded each day</h2>
                <MoneyChart days={m.days} />
                <p className="muted market-line">
                  {days} days: {plural(m.recent.listings, 'listing')} made,{' '}
                  {plural(m.recent.sales, 'sale')}, {plural(m.recent.sellers, 'seller')} and{' '}
                  {plural(m.recent.buyers, 'buyer')}. {plural(m.up.items, 'item')} up now from{' '}
                  {plural(m.up.sellers, 'seller')}.
                </p>
              </section>
              <section className="panel">
                <h2>Latest sales</h2>
                {m.feed.length === 0 ? (
                  <p className="muted">None yet.</p>
                ) : (
                  <div className="table">
                    <table className="market-table">
                      <thead>
                        <tr>
                          <th>Item</th>
                          <th>Seller</th>
                          <th>Buyer</th>
                          <th>Total</th>
                          <th>When</th>
                        </tr>
                      </thead>
                      <tbody>
                        {m.feed.map((s) => (
                          <tr key={s.id}>
                            <td>
                              {name(s.item)} × {s.count}
                            </td>
                            <td>
                              <Who p={s.seller} />
                            </td>
                            <td>
                              <Who p={s.buyer} />
                            </td>
                            <td>{cash(s.total)}</td>
                            <td className="muted" title={when(s.at)}>
                              {ago(s.at)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </div>
            <div className="stack">
              <TopList
                title={`Most traded, ${days} days`}
                rows={m.items.map((x) => ({
                  key: x.item,
                  name: `${name(x.item)} × ${x.count.toLocaleString('en')}`,
                  value: shortCash(x.traded),
                }))}
              />
              <TopList
                title={`Top sellers, ${days} days`}
                rows={m.sellers.map((x) => ({
                  key: x.id,
                  name: <a href={`#/player/${x.id}`}>{x.username}</a>,
                  value: shortCash(x.traded),
                }))}
              />
              <TopList
                title={`Top buyers, ${days} days`}
                rows={m.buyers.map((x) => ({
                  key: x.id,
                  name: <a href={`#/player/${x.id}`}>{x.username}</a>,
                  value: shortCash(x.traded),
                }))}
              />
              <TopList
                title="Most listed now"
                rows={m.listed.map((x) => ({
                  key: x.item,
                  name: `${name(x.item)} × ${x.count.toLocaleString('en')}`,
                  value: `from ${shortCash(x.cheapest)}`,
                }))}
              />
            </div>
          </div>
        </>
      )}
    </section>
  );
}

function Who({ p }: { p: { id: string; username: string } | null }): ReactNode {
  return p ? <a href={`#/player/${p.id}`}>{p.username}</a> : <span className="muted">Gone</span>;
}

function TopList({
  title,
  rows,
}: {
  title: string;
  rows: { key: string; name: ReactNode; value: string }[];
}): ReactNode {
  return (
    <section className="panel">
      <h2>{title}</h2>
      {rows.length === 0 ? (
        <p className="muted">Nothing yet.</p>
      ) : (
        <ul className="lines">
          {rows.map((r) => (
            <li key={r.key}>
              <span>{r.name}</span>
              <span className="num">{r.value}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

const HEIGHT = 150;

function MoneyChart({ days }: { days: readonly MarketDay[] }): ReactNode {
  const [over, setOver] = useState<number | null>(null);
  const most = Math.max(1000, ...days.map((d) => d.traded));
  // A round top: 1, 2 or 5 times a power of ten.
  const step = 10 ** Math.floor(Math.log10(most));
  const top = [1, 2, 5, 10].map((k) => k * step).find((v) => v >= most)!;
  const date = (at: number): string =>
    new Date(at).toLocaleDateString('en', { month: 'short', day: 'numeric' });
  const tip = over === null ? null : days[over]!;
  const says = (d: MarketDay): string =>
    `${date(d.at)}: ${cash(d.traded)} in ${plural(d.sales, 'sale')}, ${cash(d.fees)} fees`;
  return (
    <figure className="chart">
      <div className="legend">
        <span className="key key-market">Money traded</span>
        <span className="chart-tip" aria-live="polite">
          {tip && says(tip)}
        </span>
      </div>
      <div
        className="plot plot-money"
        style={{ height: HEIGHT }}
        onPointerLeave={() => setOver(null)}
      >
        {[0, top / 2, top].map((n) => (
          <span key={n} className="rule" style={{ bottom: (n / top) * HEIGHT }}>
            {shortCash(n)}
          </span>
        ))}
        {days.map((d, i) => (
          <button
            key={d.at}
            className={`day${over === i ? ' over' : ''}`}
            aria-label={says(d)}
            onPointerEnter={() => setOver(i)}
            onFocus={() => setOver(i)}
          >
            {d.traded > 0 && (
              <i
                className="bar bar-market"
                style={{ height: Math.max(2, (d.traded / top) * HEIGHT - 2) }}
              />
            )}
          </button>
        ))}
      </div>
      <div className="days days-money">
        {days.map((d, i) => (
          <span key={d.at}>{i % 2 === days.length % 2 ? '' : date(d.at)}</span>
        ))}
      </div>
    </figure>
  );
}
