import { useState, type ReactNode } from 'react';
import type { Engagement, ErrorGroup, PerfRow } from '../../../server/src/board-types';
import { ago, percent, plural, useBoard, usePoll, when } from './api';
import { Stat } from './bits';
import { DayBars, ShareBars } from './charts';

/*
 * The Engagement page: how players get on with the game. Who plays and comes back, how far
 * new players get, how raids run on their devices, and the errors they hit. Days are UTC.
 */

const rate = (r: { back: number; of: number }): string => (r.of ? percent(r.back, r.of) : '–');

export function EngagementPage(): ReactNode {
  const { place } = useBoard();
  const { data: e, error } = usePoll<Engagement>(`${place}/engagement`, 60_000);
  const mapName = useMapName();
  if (!e) return <p className="empty">{error ?? 'Loading…'}</p>;
  return (
    <div className="insights">
      <div className="stats stats-big">
        <Stat name="Played today" value={e.active.day} />
        <Stat name="This week" value={e.active.week} />
        <Stat name="This month" value={e.active.month} />
        <Stat
          name="Back the next day"
          value={rate(e.retention.nextDay)}
          title={`${e.retention.nextDay.back} of ${plural(e.retention.nextDay.of, 'player')} who joined a day or more ago`}
        />
        <Stat
          name="Playing a week on"
          value={rate(e.retention.week)}
          title={`${e.retention.week.back} of ${plural(e.retention.week.of, 'player')} who joined a week or more ago`}
        />
        <Stat
          name="Playing a month on"
          value={rate(e.retention.month)}
          title={`${e.retention.month.back} of ${plural(e.retention.month.of, 'player')} who joined a month or more ago`}
        />
      </div>
      <div className="overview-grid">
        <div className="stack">
          <section className="panel">
            <h2>Players each day</h2>
            <DayBars
              days={e.days.map((d) => ({ at: d.at, values: [d.players - d.joined, d.joined] }))}
              series={[
                { name: 'Returning', cls: 'a' },
                { name: 'New', cls: 'b' },
              ]}
            />
          </section>
          <section className="panel">
            <h2>Raids each day</h2>
            <DayBars
              days={e.days.map((d) => ({ at: d.at, values: [d.raids] }))}
              series={[{ name: 'Raids', cls: 'a' }]}
            />
            <p className="muted market-line">
              {plural(
                e.days.reduce((n, d) => n + d.minutes, 0),
                'minute',
              )}{' '}
              in raids over {e.days.length} days.
            </p>
          </section>
          <section className="panel">
            <h2>Coming back, by the week they joined</h2>
            <div className="table">
              <table className="market-table">
                <thead>
                  <tr>
                    <th>Week of</th>
                    <th>Joined</th>
                    <th>Back next day</th>
                    <th>A week on</th>
                    <th>A month on</th>
                  </tr>
                </thead>
                <tbody>
                  {[...e.cohorts].reverse().map((c) => (
                    <tr key={c.at}>
                      <td>
                        {new Date(c.at).toLocaleDateString('en', {
                          month: 'short',
                          day: 'numeric',
                          timeZone: 'UTC',
                        })}
                      </td>
                      <td>{c.joined}</td>
                      <Back n={c.nextDay} of={c.joined} />
                      <Back n={c.week} of={c.joined} />
                      <Back n={c.month} of={c.joined} />
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="muted market-line">
              A recent week can’t have come back a week or a month on yet.
            </p>
          </section>
        </div>
        <div className="stack">
          <section className="panel">
            <h2>What players have done</h2>
            <ShareBars rows={e.funnel.map((f) => ({ name: f.step, n: f.players }))} />
          </section>
          <section className="panel">
            <h2>Time to each level</h2>
            {e.levels.length === 0 ? (
              <p className="muted">
                Nothing yet: counted for players who join from now on, from joining to reaching it.
              </p>
            ) : (
              <ul className="lines">
                {e.levels.map((l) => (
                  <li key={l.level}>
                    <span>Level {l.level}</span>
                    <span className="muted">{plural(l.players, 'player')}</span>
                    <span className="num">{hoursText(l.hours)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>

      <h2 className="section-title">How raids run on devices</h2>
      {e.perf.raids === 0 ? (
        <p className="empty">
          No raids have reported yet: raids played on this build onwards send it with their result.
        </p>
      ) : (
        <div className="columns">
          <PerfTable title="By map" rows={e.perf.maps} name={mapName} />
          <PerfTable title="By graphics setting" rows={e.perf.graphics} name={(k) => k} />
        </div>
      )}

      <h2 className="section-title">Errors on players’ devices</h2>
      <Errors e={e.errors} />
    </div>
  );
}

function Back({ n, of }: { n: number; of: number }): ReactNode {
  return (
    <td>
      {of ? percent(n, of) : '–'} <small className="muted">{of ? n : ''}</small>
    </td>
  );
}

function hoursText(h: number): string {
  return h < 1 ? `${Math.round(h * 60)} min` : h < 48 ? `${h} h` : `${Math.round(h / 24)} days`;
}

function useMapName(): (id: string) => string {
  const { content } = useBoard();
  return (id) => content.raids.find((r) => r.id === id)?.name ?? id;
}

function PerfTable({
  title,
  rows,
  name,
}: {
  title: string;
  rows: readonly PerfRow[];
  name: (key: string) => string;
}): ReactNode {
  return (
    <section className="panel">
      <h2>{title}</h2>
      <div className="table">
        <table className="market-table">
          <thead>
            <tr>
              <th>{title.replace('By ', '').replace(/^./, (c) => c.toUpperCase())}</th>
              <th>Device</th>
              <th title="How many raids">Raids</th>
              <th title="Frames a second, halfway raid">FPS</th>
              <th title="The slowest 5% of frames, halfway raid">Low</th>
              <th title="Raids whose slowest 5% of frames were under 30 a second">Choppy</th>
              <th title="From choosing the raid to its first frame, halfway raid">Load</th>
              <th title="Rubber-banding: meters your own character was put right by the raid server, a minute">
                Pulled
              </th>
              <th title="Raids with a correction too far to ease in, which jumped">Jumps</th>
              <th title="Seconds a minute the raid server held a player waiting for an input (a stall on the line or the server)">
                Stalled
              </th>
              <th title="Inputs a minute the raid server never used (lost in a stall, or too many at once): each one is a pull back">
                Dropped
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={`${r.key}|${r.device}`}>
                <td>{name(r.key)}</td>
                <td className="muted">{r.device === 'phone' ? 'Phone' : 'PC'}</td>
                <td>{r.raids}</td>
                <td className={r.fps < 30 ? 'bad' : r.fps < 50 ? 'note' : 'good'}>{r.fps}</td>
                <td className={r.low < 20 ? 'bad' : r.low < 30 ? 'note' : ''}>{r.low}</td>
                <td className={r.choppy > 0.25 ? 'bad' : ''}>{Math.round(r.choppy * 100)}%</td>
                <td>{(r.loadMs / 1000).toFixed(1)} s</td>
                <td
                  className={
                    r.pulled === null
                      ? 'muted'
                      : r.pulled > 1
                        ? 'bad'
                        : r.pulled > 0.2
                          ? 'note'
                          : ''
                  }
                >
                  {r.pulled === null ? '–' : `${r.pulled} m`}
                </td>
                <td className={r.snapped === null ? 'muted' : r.snapped > 0.1 ? 'bad' : ''}>
                  {r.snapped === null ? '–' : `${Math.round(r.snapped * 100)}%`}
                </td>
                <td
                  className={
                    r.stalled === null
                      ? 'muted'
                      : r.stalled > 1
                        ? 'bad'
                        : r.stalled > 0.2
                          ? 'note'
                          : ''
                  }
                >
                  {r.stalled === null ? '–' : `${r.stalled} s`}
                </td>
                <td className={r.dropped === null ? 'muted' : r.dropped > 0 ? 'bad' : ''}>
                  {r.dropped ?? '–'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function Errors({ e }: { e: Engagement['errors'] }): ReactNode {
  const [open, setOpen] = useState<string | null>(null);
  if (!e.groups.length) return <p className="empty">No errors reported in the last two weeks.</p>;
  return (
    <section className="panel">
      <p className="muted market-line error-sum">
        {plural(e.reports, 'report')} from {plural(e.players, 'player')} in the last two weeks, each
        error once a session.
      </p>
      <ul className="quest-list">
        {e.groups.map((g) => (
          <ErrorRow
            key={g.key}
            g={g}
            open={open === g.key}
            onToggle={() => setOpen(open === g.key ? null : g.key)}
          />
        ))}
      </ul>
    </section>
  );
}

function ErrorRow({
  g,
  open,
  onToggle,
}: {
  g: ErrorGroup;
  open: boolean;
  onToggle: () => void;
}): ReactNode {
  return (
    <li className={`quest${open ? ' open' : ''}`}>
      <button className="quest-line error-line" onClick={onToggle} aria-expanded={open}>
        <span className="mono error-message">{g.message}</span>
        <span className="num">{plural(g.players, 'player')}</span>
        <span className="num muted">{g.count}×</span>
        <span className="muted num" title={when(g.last)}>
          {ago(g.last)}
        </span>
      </button>
      {open && (
        <div className="quest-more">
          <dl className="facts">
            <dt>Devices</dt>
            <dd>
              {g.phone} phone, {g.pc} PC
            </dd>
            <dt>Where</dt>
            <dd>{g.screens.join(', ') || '–'}</dd>
            <dt>Builds</dt>
            <dd className="mono">{g.versions.join(', ') || '–'}</dd>
            <dt>First seen</dt>
            <dd>{when(g.first)}</dd>
          </dl>
          {g.stack && <pre className="stack-trace">{g.stack}</pre>}
        </div>
      )}
    </li>
  );
}
