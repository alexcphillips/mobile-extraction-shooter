import { useState, type ReactNode } from 'react';
import type { Day, Overview } from '../../../server/src/board-types';
import { ago, clock, percent, plural, shortCash, useBoard, usePoll } from './api';
import { Doing, Outcome, Stat } from './bits';
import { MarketOverviewSection } from './market';

const HOW = [
  { key: 'extracted', name: 'Extracted' },
  { key: 'killed', name: 'Killed' },
  { key: 'mia', name: 'Missing' },
] as const;

export function OverviewPage(): ReactNode {
  const { place, players, content } = useBoard();
  const { data, error } = usePoll<Overview>(`${place}/overview`, 20_000);
  const rows = players.data ?? [];
  const active = rows.filter((r) => r.doing === 'menu' || r.doing === 'raid');
  const DAY = 86_400_000;
  // eslint-disable-next-line react-hooks/purity -- as of this refresh
  const today = rows.filter((r) => r.lastActive && Date.now() - r.lastActive < DAY).length;
  const sum = (f: (r: (typeof rows)[number]) => number): number =>
    rows.reduce((n, r) => n + f(r), 0);
  const total = (k: (typeof HOW)[number]['key']): number =>
    data?.days.reduce((n, d) => n + d[k], 0) ?? 0;
  const ended = total('extracted') + total('killed') + total('mia');
  const richest = [...rows]
    .map((r) => ({ r, n: (r.money ?? 0) + r.stashWorth + r.gearWorth }))
    .sort((a, b) => b.n - a.n)
    .slice(0, 6);
  const mapName = (id: string): string => content.raids.find((r) => r.id === id)?.name ?? id;
  return (
    <div className="overview">
      <div className="stats stats-big">
        <Stat name="Active now" value={active.length} />
        <Stat name="In a raid" value={active.filter((r) => r.doing === 'raid').length} />
        <Stat name="Active in the last day" value={today} />
        <Stat name="Players" value={rows.length} />
        <Stat name="Money held" value={shortCash(sum((r) => r.money ?? 0))} />
        <Stat name="Survived, 14 days" value={percent(total('extracted'), ended)} />
      </div>
      {error && <p className="empty">{error}</p>}
      <div className="overview-grid">
        <div className="stack">
          <section className="panel">
            <h2>Raids ended each day</h2>
            {data && <DaysChart days={data.days} />}
          </section>
          <section className="panel">
            <h2>Latest raids</h2>
            <ul className="raid-list">
              {data?.feed.slice(0, 20).map((r) => (
                <li key={r.id}>
                  <a className="raid-row" href={`#/player/${r.account}`}>
                    <Outcome raid={r} />
                    <b>{r.username}</b>
                    <span>
                      {mapName(r.raid)}
                      {r.detail ? `, ${r.detail}` : ''}
                    </span>
                    <span className="num">{r.seconds === null ? '–' : clock(r.seconds)}</span>
                    <span className="num">{r.kills === null ? '–' : plural(r.kills, 'kill')}</span>
                    <span className="muted num">{ago(r.endedAt ?? r.startedAt)}</span>
                  </a>
                </li>
              ))}
            </ul>
          </section>
        </div>
        <div className="stack">
          <section className="panel">
            <h2>Active now</h2>
            {active.length ? (
              <ul className="lines">
                {active.map((r) => (
                  <li key={r.id}>
                    <a href={`#/player/${r.id}`}>{r.username}</a>
                    <Doing doing={r.doing} />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted">No one’s playing right now.</p>
            )}
          </section>
          <section className="panel">
            <h2>Richest players</h2>
            <ul className="lines">
              {richest.map(({ r, n }) => (
                <li key={r.id}>
                  <a href={`#/player/${r.id}`}>{r.username}</a>
                  <span className="num">{shortCash(n)}</span>
                </li>
              ))}
            </ul>
          </section>
          <section className="panel">
            <h2>What ends raids, 14 days</h2>
            {data && !data.deaths.length && <p className="muted">Nothing yet.</p>}
            <ul className="lines">
              {data?.deaths.map((d) => (
                <li key={d.detail}>
                  <span>{d.detail}</span>
                  <span className="num">{d.n}</span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
      <MarketOverviewSection />
    </div>
  );
}

const HEIGHT = 150;

function DaysChart({ days }: { days: readonly Day[] }): ReactNode {
  const [over, setOver] = useState<number | null>(null);
  const most = Math.max(4, ...days.map((d) => d.extracted + d.killed + d.mia));
  const top = Math.ceil(most / 4) * 4;
  const date = (at: number): string =>
    new Date(at).toLocaleDateString('en', { month: 'short', day: 'numeric' });
  const tip = over === null ? null : days[over]!;
  return (
    <figure className="chart">
      <div className="legend">
        {HOW.map((h) => (
          <span key={h.key} className={`key key-${h.key}`}>
            {h.name}
          </span>
        ))}
        <span className="chart-tip" aria-live="polite">
          {tip &&
            `${date(tip.at)}: ${HOW.map((h) => `${tip[h.key]} ${h.name.toLowerCase()}`).join(', ')}`}
        </span>
      </div>
      <div className="plot" style={{ height: HEIGHT }} onPointerLeave={() => setOver(null)}>
        {[0, top / 2, top].map((n) => (
          <span key={n} className="rule" style={{ bottom: (n / top) * HEIGHT }}>
            {n}
          </span>
        ))}
        {days.map((d, i) => (
          <button
            key={d.at}
            className={`day${over === i ? ' over' : ''}`}
            aria-label={`${date(d.at)}: ${HOW.map((h) => `${d[h.key]} ${h.name}`).join(', ')}`}
            onPointerEnter={() => setOver(i)}
            onFocus={() => setOver(i)}
          >
            {[...HOW]
              .reverse()
              .map(
                (h) =>
                  d[h.key] > 0 && (
                    <i
                      key={h.key}
                      className={`bar bar-${h.key}`}
                      style={{ height: (d[h.key] / top) * HEIGHT - 2 }}
                    />
                  ),
              )}
          </button>
        ))}
      </div>
      <div className="days">
        {days.map((d, i) => (
          <span key={d.at}>{i % 2 === days.length % 2 ? '' : date(d.at)}</span>
        ))}
      </div>
    </figure>
  );
}
