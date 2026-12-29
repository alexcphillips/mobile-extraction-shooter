import type { ReactNode } from 'react';
import type { RecordedRaid } from '../../../server/src/board-types';
import { ago, plural, usePoll, useBoard, when } from './api';
import { Outcome } from './bits';

/*
 * Recorded raids (docs/features/replays.md): each raid the raid server recorded, who was in
 * it and how it ended for them, and a way to watch it again (the viewer, /replay, on this
 * same server). Testers' raids are listed too: a recording is for finding a bug.
 */
export function RecordingsPage(): ReactNode {
  const { place } = useBoard();
  const { data, error } = usePoll<RecordedRaid[]>(`${place}/recordings`, 30_000);
  if (!data) return <p className="empty">{error ?? 'Loading…'}</p>;
  if (!data.length)
    return (
      <p className="empty">
        No raid has been recorded here yet. The raid server records every raid it runs.
      </p>
    );
  return (
    <section className="panel">
      <h2>Recorded raids</h2>
      <ul className="lines">
        {data.map((r) => (
          <li key={r.room}>
            <span className="muted log-when" title={when(r.at)}>
              {ago(r.at)}
            </span>
            <span>{r.raid ?? 'Raid unknown'}</span>
            <span className="log-says">
              {r.players.length
                ? r.players.map((p, i) => (
                    <span key={p.name} title={p.detail ?? undefined}>
                      {i > 0 && ', '}
                      {p.name}
                      {p.tester && <span className="muted"> (tester)</span>} <Outcome raid={p} />
                    </span>
                  ))
                : 'Its players’ raids are gone'}
            </span>
            <span className="muted">
              {r.recordings > 1 && `${plural(r.recordings - 1, 'reset')}, `}
              {Math.max(1, Math.round(r.bytes / 1024))} KB
            </span>
            <a href={`/replay?room=${encodeURIComponent(r.room)}&place=${place}`}>Watch</a>
          </li>
        ))}
      </ul>
      <p className="muted">
        A raid replays exactly only on the build that recorded it, kept on this machine at each
        deploy: the viewer says when it has to run on another.
      </p>
    </section>
  );
}
