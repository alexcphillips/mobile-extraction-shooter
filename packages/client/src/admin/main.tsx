import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import type {
  BoardContent,
  DeployInfo,
  Edit,
  Health,
  LogEntry,
  Place,
  PlayerDetail,
  PlayerRow,
} from '../../../server/src/board-types';
import { BoardContext, ago, ask, plural, useBoard, usePoll, when, type Board } from './api';
import { Doing } from './bits';
import { ContentPage } from './content-stats';
import { EconomyPage } from './economy';
import { EngagementPage } from './engagement';
import { GamePage } from './game';
import { OverviewPage } from './overview';
import { PlayerPage } from './player';
import { PlayersPage } from './players';
import { PlayPage } from './play';
import { RecordingsPage } from './recordings';
import './admin.css';

/*
 * The admin board's page, served only by scripts/admin.mjs (npm run admin). The game's own
 * build doesn't include it.
 */

const PAGES = [
  { id: 'overview', name: 'Overview' },
  { id: 'players', name: 'Players' },
  { id: 'engagement', name: 'Engagement' },
  { id: 'content', name: 'Content' },
  { id: 'economy', name: 'Economy' },
  { id: 'game', name: 'Game' },
  { id: 'play', name: 'Play' },
  { id: 'recordings', name: 'Recordings' },
  { id: 'log', name: 'Changes' },
] as const;

const onHash = (fn: () => void): (() => void) => {
  window.addEventListener('hashchange', fn);
  return () => window.removeEventListener('hashchange', fn);
};

interface Toast {
  id: number;
  text: string;
  bad: boolean;
  entry?: LogEntry;
}

function App(): ReactNode {
  const hash = useSyncExternalStore(onHash, () => location.hash);
  const [, page = 'overview', id] = hash.split('/');
  const [place, setPlace] = useState<Place>(() =>
    localStorage.getItem('board.place') === 'local' ? 'local' : 'live',
  );
  const [unlocked, setUnlocked] = useState(false);
  const [toast, setToast] = useState<Toast | null>(null);
  const content = usePoll<BoardContent>(`${place}/content`, 86_400_000);
  const players = usePoll<PlayerRow[]>(`${place}/players`, 15_000);
  const health = usePoll<Health>(`${place}/health`, 60_000);
  const deploy = usePoll<DeployInfo | null>(place === 'live' ? 'deploy' : null, 120_000);
  const items = useMemo(
    () => new Map((content.data?.items ?? []).map((d) => [d.id, d])),
    [content.data],
  );
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), toast.entry?.undoable ? 12_000 : 6_000);
    return () => clearTimeout(t);
  }, [toast]);

  const say = (text: string, bad = false, entry?: LogEntry): void =>
    setToast({ id: Math.random(), text, bad, ...(entry && { entry }) });
  const canEdit = place === 'local' || unlocked;

  const edit = async (row: PlayerRow, e: Edit): Promise<PlayerDetail | null> => {
    try {
      const { entry, player } = await ask<{ entry: LogEntry; player: PlayerDetail }>(
        `${place}/players/${row.id}/edit`,
        { version: row.version, edit: e },
      );
      say(`${entry.username}: ${entry.says}`, false, entry);
      players.reload();
      return player;
    } catch (err) {
      say(err instanceof Error ? err.message : String(err), true);
      return null;
    }
  };
  const undo = async (entry: LogEntry): Promise<void> => {
    try {
      const done = await ask<{ entry: LogEntry }>(`${place}/undo/${entry.id}`, {});
      say(`${done.entry.username}: ${done.entry.says}`);
      players.reload();
      // Whatever page is showing reads it again.
      setUndone((n) => n + 1);
    } catch (err) {
      say(err instanceof Error ? err.message : String(err), true);
    }
  };
  const [undone, setUndone] = useState(0);

  const choose = (p: Place): void => {
    localStorage.setItem('board.place', p);
    setPlace(p);
    setUnlocked(false);
    // A player's id means nothing in the other database.
    if (page === 'player') location.assign('#/players');
  };

  const board: Board | null = content.data
    ? { place, content: content.data, items, players, canEdit, edit, say }
    : null;

  return (
    <div className={`app app-${place}`}>
      <header className="top">
        <a className="brand" href="#/overview">
          Admin board
        </a>
        <nav className="pages">
          {PAGES.map((p) => (
            <a
              key={p.id}
              href={`#/${p.id}`}
              className={p.id === page || (p.id === 'players' && page === 'player') ? 'on' : ''}
            >
              {p.name}
            </a>
          ))}
        </nav>
        <Find rows={players.data ?? []} />
        <div className="seg" role="radiogroup" aria-label="Database">
          {(['live', 'local'] as const).map((p) => (
            <button
              key={p}
              role="radio"
              aria-checked={p === place}
              className={`seg-${p}${p === place ? ' on' : ''}`}
              onClick={() => choose(p)}
            >
              {p === 'live' ? 'Live' : 'Local'}
            </button>
          ))}
        </div>
        {place === 'live' && (
          <label className={`lock${unlocked ? ' on' : ''}`}>
            <input
              type="checkbox"
              checked={unlocked}
              onChange={(e) => setUnlocked(e.target.checked)}
            />
            Edit live players
          </label>
        )}
      </header>
      <StatusBar place={place} players={players.data} health={health.data} deploy={deploy.data} />
      <main>
        {!board ? (
          <p className="empty">
            {content.error
              ? `Couldn’t open the ${place} database: ${content.error}`
              : `Opening the ${place} database…`}
          </p>
        ) : (
          <BoardContext value={board}>
            {page === 'player' && id ? (
              <PlayerPage key={`${place}/${id}/${undone}`} id={id} />
            ) : page === 'players' ? (
              <PlayersPage />
            ) : page === 'engagement' ? (
              <EngagementPage />
            ) : page === 'content' ? (
              <ContentPage />
            ) : page === 'economy' ? (
              <EconomyPage />
            ) : page === 'game' ? (
              <GamePage health={health} deploy={deploy} />
            ) : page === 'play' ? (
              <PlayPage />
            ) : page === 'recordings' ? (
              <RecordingsPage />
            ) : page === 'log' ? (
              <LogPage key={undone} onUndo={(e) => void undo(e)} />
            ) : (
              <OverviewPage />
            )}
          </BoardContext>
        )}
      </main>
      {toast && (
        <div key={toast.id} className={`toast${toast.bad ? ' bad' : ''}`} role="status">
          {toast.text}
          {toast.entry?.undoable && <button onClick={() => void undo(toast.entry!)}>Undo</button>}
        </div>
      )}
    </div>
  );
}

/** The line under the header, on every page: is it all right, who's on, what's deployed. */
function StatusBar({
  place,
  players,
  health,
  deploy,
}: {
  place: Place;
  players: PlayerRow[] | undefined;
  health: Health | undefined;
  deploy: DeployInfo | null | undefined;
}): ReactNode {
  const worst =
    health?.checks.find((c) => c.state === 'bad') ?? health?.checks.find((c) => c.state === 'warn');
  const raid = players?.filter((r) => r.doing === 'raid').length ?? 0;
  const active = raid + (players?.filter((r) => r.doing === 'menu').length ?? 0);
  const name = place === 'live' ? 'Live game' : 'Local database';
  return (
    <a className="status" href="#/game">
      <span className={`check-state check-${!health ? 'wait' : (worst?.state ?? 'good')}`}>
        {!health
          ? `${name}: checking`
          : worst
            ? `${name}: ${worst.name.toLowerCase()} ${worst.says}`
            : `${name} is healthy`}
      </span>
      {players && (
        <span>
          <b>{plural(active, 'player')}</b> active{raid > 0 && `, ${raid} in a raid`}
        </span>
      )}
      {deploy && (
        <span>
          Version <b>{deploy.commit?.hash ?? deploy.version.slice(0, 8)}</b>, deployed{' '}
          {ago(deploy.at)}
          {!!deploy.behind && `, ${plural(deploy.behind, 'commit')} behind`}
        </span>
      )}
    </a>
  );
}

/** Finding a player from anywhere: / focuses it, Enter opens the first. */
function Find({ rows }: { rows: readonly PlayerRow[] }): ReactNode {
  const [text, setText] = useState('');
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      const typing = e.target instanceof Element && e.target.matches('input, select, textarea');
      if (e.key !== '/' || typing) return;
      e.preventDefault();
      input.current?.focus();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  const q = text.trim().toLowerCase();
  const found = q
    ? rows
        .filter((r) => r.username.toLowerCase().includes(q))
        .sort(
          (a, b) =>
            Number(b.username.toLowerCase().startsWith(q)) -
              Number(a.username.toLowerCase().startsWith(q)) ||
            (b.lastActive ?? 0) - (a.lastActive ?? 0),
        )
        .slice(0, 8)
    : [];
  const go = (id: string): void => {
    location.hash = `#/player/${id}`;
    setText('');
    input.current?.blur();
  };
  return (
    <div className="find">
      <input
        ref={input}
        type="search"
        placeholder="Find a player (press /)"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && found[0]) go(found[0].id);
          if (e.key === 'Escape') setText('');
        }}
      />
      {q && (
        <ul>
          {found.map((r) => (
            <li key={r.id}>
              <button onClick={() => go(r.id)}>
                {r.username}
                <Doing doing={r.doing} />
              </button>
            </li>
          ))}
          {!found.length && <li className="muted">No player by that name.</li>}
        </ul>
      )}
    </div>
  );
}

function LogPage({ onUndo }: { onUndo: (e: LogEntry) => void }): ReactNode {
  const { place, canEdit } = useBoard();
  const { data, error } = usePoll<LogEntry[]>(`${place}/log`, 15_000);
  if (!data) return <p className="empty">{error ?? 'Loading…'}</p>;
  if (!data.length)
    return (
      <p className="empty">Nothing’s been changed from here yet. Every change shows up here.</p>
    );
  return (
    <section className="panel">
      <h2>Changes made from this board</h2>
      <ul className="lines">
        {data.map((e) => (
          <li key={e.id}>
            <span className="muted log-when" title={when(e.at)}>
              {ago(e.at)}
            </span>
            {e.account ? <a href={`#/player/${e.account}`}>{e.username}</a> : <span>Game</span>}
            <span className="log-says">{e.says}</span>
            {canEdit && e.undoable && <button onClick={() => onUndo(e)}>Undo</button>}
          </li>
        ))}
      </ul>
      <p className="muted">A change can be undone until the player’s save next changes.</p>
    </section>
  );
}

createRoot(document.getElementById('admin')!).render(<App />);
