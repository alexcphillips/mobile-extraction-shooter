import { objectiveText } from '@mes/shared';
import { useState, type ReactNode } from 'react';
import type { ContentStats, HangarStat, MapStat, QuestStat } from '../../../server/src/board-types';
import { clock, percent, plural, shortCash, useBoard, usePoll } from './api';
import { Stat } from './bits';
import { MapHeat } from './map-heat';
import { ShareBars } from './charts';

/*
 * The Content page: how the game's content plays across every player. Where quests stall,
 * how each map's raids go, and what holds up the Hangar.
 */

type QuestSort = 'order' | 'stuck' | 'done';

export function ContentPage(): ReactNode {
  const { place } = useBoard();
  const { data: s, error } = usePoll<ContentStats>(`${place}/content-stats`, 120_000);
  if (!s) return <p className="empty">{error ?? 'Loading…'}</p>;
  return (
    <div className="insights">
      <h2 className="section-title">Quests</h2>
      <Quests s={s} />
      <h2 className="section-title">Maps, last {s.days} days</h2>
      {s.maps.length === 0 ? (
        <p className="empty">No raids in that time.</p>
      ) : (
        <div className="stack">
          {s.maps.map((m) => (
            <MapCard key={m.raid} m={m} />
          ))}
        </div>
      )}
      <h2 className="section-title">Hangar</h2>
      <div className="columns">
        {s.hangar.map((h) => (
          <HangarCard key={h.module} h={h} players={s.players} />
        ))}
      </div>
    </div>
  );
}

function Quests({ s }: { s: ContentStats }): ReactNode {
  const { content, items } = useBoard();
  const [sort, setSort] = useState<QuestSort>('stuck');
  const [vendor, setVendor] = useState('');
  const def = (id: string) => content.quests.find((q) => q.id === id);
  const order = new Map(content.quests.map((q, i) => [q.id, i]));
  const rows = s.quests
    .filter((q) => !vendor || def(q.id)?.vendor === vendor)
    .sort((a, b) =>
      sort === 'stuck'
        ? b.active - a.active || b.ready - a.ready
        : sort === 'done'
          ? b.done - a.done
          : (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0),
    );
  const stuckText = (q: QuestStat): string => {
    const top = q.stuck[0];
    const o = top && def(q.id)?.objectives.find((x) => x.id === top.objective);
    return o ? `${objectiveText(items, o)} (${top.players})` : '';
  };
  return (
    <section className="panel">
      <div className="panel-head">
        <p className="muted">
          Across {plural(s.players, 'player')}. Hover a bar for the numbers; “on” is the objective
          most of those with it active are on.
        </p>
        <select aria-label="Vendor" value={vendor} onChange={(e) => setVendor(e.target.value)}>
          <option value="">Every vendor</option>
          {content.vendors.map((v) => (
            <option key={v.id} value={v.id}>
              {v.name}
            </option>
          ))}
        </select>
        <div className="chips">
          {(
            [
              ['stuck', 'Most active'],
              ['done', 'Most done'],
              ['order', 'Content order'],
            ] as const
          ).map(([k, name]) => (
            <button key={k} className={sort === k ? 'on' : ''} onClick={() => setSort(k)}>
              {name}
            </button>
          ))}
        </div>
      </div>
      <div className="table">
        <table className="market-table quest-table">
          <thead>
            <tr>
              <th>Quest</th>
              <th>Vendor</th>
              <th>Where players are</th>
              <th title="Accepted and not done (ready to hand in in brackets)">Active</th>
              <th>Done</th>
              <th title="Accepting to done, halfway">Takes</th>
              <th>On</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((q) => {
              const d = def(q.id);
              return (
                <tr key={q.id}>
                  <td>{d?.name ?? q.id}</td>
                  <td className="muted">
                    {content.vendors.find((v) => v.id === d?.vendor)?.name ?? ''}
                  </td>
                  <td>
                    <QuestBar q={q} />
                  </td>
                  <td>
                    {q.active + q.ready}
                    {q.ready > 0 && <small className="muted"> ({q.ready})</small>}
                  </td>
                  <td>{q.done}</td>
                  <td>{q.hours === null ? '–' : hoursText(q.hours)}</td>
                  <td className="quest-on">{stuckText(q)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

const PARTS = [
  ['locked', 'Locked'],
  ['available', 'Available'],
  ['active', 'Active'],
  ['ready', 'Ready'],
  ['done', 'Done'],
] as const;

function QuestBar({ q }: { q: QuestStat }): ReactNode {
  const all = PARTS.reduce((n, [k]) => n + q[k], 0);
  return (
    <span
      className="quest-bar"
      title={PARTS.map(([k, name]) => `${name} ${q[k]}`).join(', ')}
      aria-label={PARTS.map(([k, name]) => `${name} ${q[k]}`).join(', ')}
    >
      {PARTS.map(
        ([k]) =>
          q[k] > 0 && (
            <i key={k} className={`qb-${k}`} style={{ width: `${(q[k] / all) * 100}%` }} />
          ),
      )}
    </span>
  );
}

function hoursText(h: number): string {
  return h < 1 ? `${Math.round(h * 60)} min` : h < 48 ? `${h} h` : `${Math.round(h / 24)} days`;
}

function MapCard({ m }: { m: MapStat }): ReactNode {
  const { content } = useBoard();
  const raid = content.raids.find((r) => r.id === m.raid);
  const v = m.value;
  const signed = (n: number | null): string =>
    n === null ? '–' : `${n < 0 ? '−' : '+'}${shortCash(Math.abs(n))}`;
  return (
    <section className="panel map-card">
      <div className="map-card-facts">
        <div className="panel-head">
          <h2>{raid?.name ?? m.raid}</h2>
          <span className="muted">
            {plural(m.raids, 'raid')}, {plural(m.players, 'player')}
          </span>
        </div>
        <div className="stats">
          <Stat name="Survived" value={percent(m.extracted, m.raids)} />
          <Stat name="Killed" value={percent(m.killed, m.raids)} />
          <Stat name="Missing" value={percent(m.mia, m.raids)} />
          <Stat name="Average raid" value={clock(m.seconds)} />
          <Stat name="Kills a raid" value={m.kills} />
        </div>
        <h4 className="card-sub">
          What a raid is worth{' '}
          <small className="muted">
            {v.raids ? `average of ${plural(v.raids, 'raid')}, at vendor prices` : ''}
          </small>
        </h4>
        {v.raids === 0 ? (
          <p className="muted">Recorded for raids from this build on.</p>
        ) : (
          <div className="stats">
            <Stat name="Taken in" value={shortCash(v.in)} />
            <Stat name="Brought out" value={shortCash(v.out)} />
            <Stat name="Of it found in raid" value={shortCash(v.found)} />
            <Stat
              name="Got out: gain"
              value={signed(v.extracted)}
              title="Brought out less taken in, for raids they got out of"
            />
            <Stat
              name="Died: loss"
              value={signed(v.died)}
              title="Brought out less taken in, for raids they died in or went missing"
            />
          </div>
        )}
        <h4 className="card-sub">Ways out used</h4>
        {m.exits.length ? (
          <ShareBars
            rows={m.exits.map((x) => ({ name: x.id.replace(/-/g, ' '), n: x.n }))}
            of={m.extracted}
          />
        ) : (
          <p className="muted">None yet.</p>
        )}
        <h4 className="card-sub">What ended raids</h4>
        {m.deaths.length ? (
          <ShareBars
            rows={m.deaths.map((x) => ({ name: x.detail, n: x.n }))}
            of={m.killed + m.mia}
          />
        ) : (
          <p className="muted">Nothing yet.</p>
        )}
        {m.spawns.some((x) => x.early > 0) && (
          <>
            <h4 className="card-sub">Spawns with early deaths</h4>
            <ul className="lines">
              {m.spawns
                .filter((x) => x.early > 0)
                .slice(0, 6)
                .map((x) => (
                  <li key={x.spawn}>
                    <span>{x.spawn}</span>
                    <span className="num">
                      {x.early} of {plural(x.raids, 'raid')}{' '}
                      <small className="muted">{percent(x.early, x.raids)}</small>
                    </span>
                  </li>
                ))}
            </ul>
          </>
        )}
      </div>
      <MapHeat m={m} />
    </section>
  );
}

function HangarCard({ h, players }: { h: HangarStat; players: number }): ReactNode {
  const { content, items } = useBoard();
  const m = content.hangar.find((x) => x.id === h.module);
  const waiting = h.levels.slice(0, -1).reduce((n, x) => n + x, 0);
  return (
    <section className="panel">
      <h2>{m?.name ?? h.module}</h2>
      <h4 className="card-sub">Players at each level</h4>
      <ShareBars rows={h.levels.map((n, i) => ({ name: `Level ${i}`, n }))} of={players} />
      <h4 className="card-sub">Next level waits on</h4>
      {waiting === 0 ? (
        <p className="muted">Everyone has it at its top level.</p>
      ) : (
        <>
          <ul className="lines">
            <li>
              <span>The Power grid</span>
              <span className="num">{h.power}</span>
            </li>
            <li>
              <span>Items</span>
              <span className="num">{waiting - h.power - h.money - h.ready}</span>
            </li>
            <li>
              <span>Money</span>
              <span className="num">{h.money}</span>
            </li>
            <li>
              <span>Nothing: could upgrade now</span>
              <span className="num good">{h.ready}</span>
            </li>
          </ul>
          {h.short.length > 0 && (
            <>
              <h4 className="card-sub">Items players are short of</h4>
              <ShareBars
                rows={h.short.slice(0, 6).map((x) => ({
                  name: items.get(x.item)?.name ?? x.item,
                  n: x.players,
                }))}
                of={waiting - h.power}
              />
            </>
          )}
        </>
      )}
    </section>
  );
}
