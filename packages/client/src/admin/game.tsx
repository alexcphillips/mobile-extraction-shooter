import { useState, type ReactNode } from 'react';
import type { DeployInfo, Health, Maps } from '../../../server/src/board-types';
import { ago, ask, plural, useBoard, usePoll, when, type Polled } from './api';

/** Maps on and off, what's deployed, and whether it's all right. */
export function GamePage({
  health,
  deploy,
}: {
  health: Polled<Health>;
  deploy: Polled<DeployInfo | null>;
}): ReactNode {
  const { place, canEdit, say } = useBoard();
  const maps = usePoll<Maps>(`${place}/maps`, 20_000);
  const [busy, setBusy] = useState<string | null>(null);
  const toggle = (id: string, name: string, open: boolean): void => {
    setBusy(id);
    ask<Maps>(`${place}/maps/${id}`, { open })
      .then(
        (m) => {
          maps.set(m);
          say(`${name} is ${open ? 'open' : 'closed'}. Menus pick it up within seconds.`);
        },
        (err: Error) => say(err.message, true),
      )
      .finally(() => setBusy(null));
  };
  const d = deploy.data;
  return (
    <div className="columns">
      <section className="panel">
        <h2>Maps</h2>
        {maps.error && <p className="muted">{maps.error}</p>}
        {maps.data && !maps.data.ready && (
          <p className="note">
            {place === 'live'
              ? 'Switching maps needs a game deploy first: npm run deploy.'
              : 'Switching maps needs: npm run db:migrate -w @mes/server.'}
          </p>
        )}
        <ul className="maps">
          {maps.data?.maps.map((m) => (
            <li key={m.id}>
              <span className="map-name">
                <b>{m.name}</b>
                <small>
                  {[
                    m.dev && 'Still being built',
                    m.playing > 0 && plural(m.playing, 'player') + ' in it now',
                    `${plural(m.week, 'raid')} this week`,
                  ]
                    .filter(Boolean)
                    .join(', ')}
                </small>
              </span>
              <span className={m.open ? 'map-open' : 'muted'}>{m.open ? 'Open' : 'Closed'}</span>
              <button
                role="switch"
                className="switch"
                aria-checked={m.open}
                aria-label={m.name}
                disabled={!canEdit || !maps.data!.ready || busy === m.id}
                onClick={() => toggle(m.id, m.name, !m.open)}
              />
            </li>
          ))}
        </ul>
        <p className="muted">
          Closing a map stops new raids there. Raids already under way carry on.
          {!canEdit && ' Turn on editing, at the top, to switch maps.'}
        </p>
      </section>
      <section className="panel">
        <header className="panel-head">
          <h2>Health</h2>
          <button onClick={health.reload}>Check now</button>
        </header>
        {health.error && <p className="muted">{health.error}</p>}
        {!health.data && !health.error && <p className="muted">Checking…</p>}
        <ul className="lines">
          {health.data?.checks.map((c) => (
            <li key={c.name}>
              <span className={`check-state check-${c.state}`}>{c.name}</span>
              <span>{c.says}</span>
            </li>
          ))}
        </ul>
        {health.data && <p className="muted">Checked {ago(health.data.at)}</p>}
      </section>
      <section className="panel">
        <h2>Deployed version</h2>
        {deploy.error && <p className="muted">Couldn’t ask Cloudflare: {deploy.error}</p>}
        {!d && !deploy.error && (
          <p className="muted">
            {place === 'live' ? 'Asking Cloudflare…' : 'Switch to Live to see it.'}
          </p>
        )}
        {d && (
          <>
            <p className="version">
              <strong>{d.commit?.hash ?? d.version.slice(0, 8)}</strong>
              {d.commit && <span>{d.commit.subject}</span>}
            </p>
            <dl className="facts">
              <dt>Deployed</dt>
              <dd title={when(d.at)}>{ago(d.at)}</dd>
              {d.behind !== null && (
                <>
                  <dt>Compared with here</dt>
                  <dd>
                    {d.behind ? `${plural(d.behind, 'commit')} not deployed yet` : 'up to date'}
                  </dd>
                </>
              )}
              <dt>Cloudflare version</dt>
              <dd className="mono">{d.version.slice(0, 8)}</dd>
            </dl>
            {d.commit?.guess && (
              <p className="muted">
                The commit is worked out from the time. The next deploy records it exactly.
              </p>
            )}
            {d.commit?.dirty && <p className="note">Deployed with uncommitted changes.</p>}
          </>
        )}
      </section>
    </div>
  );
}
