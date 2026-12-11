import {
  GEAR_SLOTS,
  levelProgress,
  openStash,
  xpForLevel,
  standingOf,
  vendorLevel,
  type Item,
  type Profile,
} from '@mes/shared';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type {
  Edit,
  PlayerDetail,
  PlayerRow,
  RaidDetail,
  RaidRow,
} from '../../../server/src/board-types';
import { LobbyCharacter } from '../render/lobby-character';
import { colorOf, tileName } from '../ui/levels';
import {
  ago,
  cash,
  clock,
  hours,
  percent,
  plural,
  shortCash,
  useBoard,
  usePoll,
  when,
} from './api';
import {
  GiveItems,
  GridView,
  ItemPicture,
  PickedItem,
  Worn,
  itemIn,
  type Picked,
} from './inventory';
import { Doing, Outcome, Stat } from './bits';

const TABS = ['Inventory', 'Raids', 'Progress', 'Account'] as const;
type Tab = (typeof TABS)[number];

export function PlayerPage({ id }: { id: string }): ReactNode {
  const board = useBoard();
  const polled = usePoll<PlayerDetail>(`${board.place}/players/${id}`, 15_000);
  const [tab, setTab] = useState<Tab>('Inventory');
  const p = polled.data;
  if (!p)
    return (
      <p className="empty">{polled.error ? `Couldn’t load them: ${polled.error}` : 'Loading…'}</p>
    );

  const edit = (e: Edit): void => {
    void board.edit(p.row, e).then((next) => {
      if (next) polled.set(next);
      polled.reload();
    });
  };
  return (
    <div className="player">
      <PlayerHead p={p} onEdit={edit} />
      <nav className="tabs">
        {TABS.map((t) => (
          <button key={t} className={t === tab ? 'on' : ''} onClick={() => setTab(t)}>
            {t}
            {t === 'Raids' && <small>{p.row.stats.raids}</small>}
          </button>
        ))}
      </nav>
      {tab === 'Raids' ? (
        <Raids raids={p.raids} />
      ) : tab === 'Account' ? (
        <Account p={p} onEdit={edit} />
      ) : !p.profile ? (
        <p className="empty">Their save can’t be read: {p.row.broken}</p>
      ) : tab === 'Inventory' ? (
        <InventoryTab profile={p.profile} onEdit={edit} />
      ) : (
        <Progress profile={p.profile} onEdit={edit} />
      )}
    </div>
  );
}

/** The player's operator in what they're wearing, to turn round. */
function Operator({ profile }: { profile: Profile }): ReactNode {
  const { items } = useBoard();
  const canvas = useRef<HTMLCanvasElement>(null);
  const view = useRef<LobbyCharacter | null>(null);
  // A new character only when what's worn changes, not with each refresh.
  const worn = JSON.stringify(GEAR_SLOTS.map((s) => profile.gear[s]));
  const character = useMemo(
    () => openStash(profile).player,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [worn],
  );
  useEffect(() => {
    const v = new LobbyCharacter(canvas.current!, items, 0xe3a33a);
    view.current = v;
    return () => v.dispose();
  }, [items]);
  useEffect(() => view.current?.show(character), [character, items]);
  return <canvas ref={canvas} className="operator" aria-label="Their character" />;
}

function PlayerHead({ p, onEdit }: { p: PlayerDetail; onEdit: (e: Edit) => void }): ReactNode {
  const { content } = useBoard();
  const { row } = p;
  const level = levelProgress(row.xp);
  const s = row.stats;
  const map =
    row.raid && (content.raids.find((r) => r.id === row.raid!.raid)?.name ?? row.raid.raid);
  return (
    <header className="player-head">
      <div className="operator-box">
        {p.profile && <Operator key={row.id} profile={p.profile} />}
      </div>
      <div className="player-who">
        <a className="back" href="#/players">
          All players
        </a>
        <h1>{row.username}</h1>
        <p className="player-line">
          <Doing doing={row.doing} />
          {map && (
            <span>
              {map}, started {ago(row.raid!.startedAt)}
            </span>
          )}
          <span>Last active {ago(row.lastActive)}</span>
          {row.device && <span>{row.device === 'pc' ? 'On a PC' : 'On a phone'}</span>}
          <span>Joined {ago(row.createdAt)}</span>
        </p>
        <div className="level">
          <b>Level {level.level}</b>
          <progress value={level.into} max={level.need ?? 1} />
          <span className="muted">
            {level.need === null
              ? 'top level'
              : `${level.into.toLocaleString('en')} of ${level.need.toLocaleString('en')} XP`}
          </span>
        </div>
        <div className="stats">
          <Stat
            name="Net worth"
            value={shortCash((row.money ?? 0) + row.stashWorth + row.gearWorth)}
            title={cash((row.money ?? 0) + row.stashWorth + row.gearWorth)}
          />
          <Stat name="Stash" value={shortCash(row.stashWorth)} title={cash(row.stashWorth)} />
          <Stat name="Wearing" value={shortCash(row.gearWorth)} title={cash(row.gearWorth)} />
          <Stat
            name="Survived"
            value={percent(s.extracted, s.raids)}
            title={`${s.extracted} of ${plural(s.raids, 'raid')}`}
          />
          <Stat
            name="Kills a raid"
            value={s.raids ? (s.kills / s.raids).toFixed(1) : '–'}
            title={plural(s.kills, 'kill')}
          />
          <Stat name="In raids" value={hours(s.seconds)} />
        </div>
      </div>
      <Money row={row} onEdit={onEdit} />
    </header>
  );
}

function Money({ row, onEdit }: { row: PlayerRow; onEdit: (e: Edit) => void }): ReactNode {
  const { canEdit } = useBoard();
  const [text, setText] = useState('10000');
  const n = Number(text);
  const ok = text.trim() !== '' && Number.isSafeInteger(n) && n >= 0;
  return (
    <div className="money">
      <span className="muted">Money</span>
      <strong>{row.money === null ? '–' : cash(row.money)}</strong>
      {canEdit && row.money !== null && (
        <>
          <input
            inputMode="numeric"
            aria-label="Amount"
            value={text}
            onChange={(e) => setText(e.target.value.replace(/[^\d]/g, ''))}
          />
          <div className="row">
            <button disabled={!ok || !n} onClick={() => onEdit({ type: 'money', add: n })}>
              Give
            </button>
            <button disabled={!ok || !n} onClick={() => onEdit({ type: 'money', add: -n })}>
              Take
            </button>
            <button disabled={!ok} onClick={() => onEdit({ type: 'money', set: n })}>
              Set
            </button>
          </div>
        </>
      )}
    </div>
  );
}

function InventoryTab({
  profile,
  onEdit,
}: {
  profile: Profile;
  onEdit: (e: Edit) => void;
}): ReactNode {
  const { canEdit } = useBoard();
  const [page, setPage] = useState(0);
  const [find, setFind] = useState('');
  const [picked, setPicked] = useState<Picked | null>(null);
  const [giving, setGiving] = useState(false);
  const shown = Math.min(page, profile.stash.length - 1);
  // What's there now: it may have moved or gone since it was picked.
  const now = picked && itemIn(profile, picked.at);
  const still =
    picked && now && now.item === picked.item.item ? { at: picked.at, item: now } : null;
  const pick = (p: Picked): void => {
    setPicked(p);
    setGiving(false);
  };
  const count = (n: number): string => {
    const only = profile.stash[n]!.only;
    return only ? only[0]!.toUpperCase() + only.slice(1) : `Page ${n + 1}`;
  };
  return (
    <div className="inventory">
      <section className="panel">
        <header className="panel-head">
          <h2>Wearing</h2>
        </header>
        <Worn profile={profile} picked={still} onPick={pick} find={find} />
      </section>
      <section className="panel">
        <header className="panel-head">
          <h2>Stash</h2>
          <input
            type="search"
            placeholder="Find in their things"
            value={find}
            onChange={(e) => setFind(e.target.value)}
          />
          {canEdit && (
            <button
              className="primary"
              onClick={() => {
                setGiving(true);
                setPicked(null);
              }}
            >
              Give items
            </button>
          )}
        </header>
        <div className="chips">
          {profile.stash.map((g, i) => (
            <button key={i} className={i === shown ? 'on' : ''} onClick={() => setPage(i)}>
              {count(i)} <small>{g.items.length}</small>
            </button>
          ))}
        </div>
        <GridView
          grid={profile.stash[shown]!}
          at={{ in: `stash:${shown}`, path: [] }}
          picked={still}
          onPick={pick}
          find={find}
        />
      </section>
      {giving && canEdit ? (
        <GiveItems onEdit={onEdit} onClose={() => setGiving(false)} />
      ) : still ? (
        <PickedItem
          key={`${still.at.in}/${still.at.path.join('/')}/${still.item.item}/${still.item.count}`}
          picked={still}
          onPick={pick}
          onEdit={onEdit}
          onClose={() => setPicked(null)}
        />
      ) : (
        <aside className="side side-hint">
          <p className="muted">
            {canEdit
              ? 'Pick an item to see it or take it.'
              : 'Pick an item to see it. Turn on editing, at the top, to give or take things.'}
          </p>
        </aside>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------------------

function Raids({ raids }: { raids: readonly RaidRow[] }): ReactNode {
  const [open, setOpen] = useState<string | null>(null);
  const { content } = useBoard();
  if (!raids.length) return <p className="empty">No raids yet.</p>;
  return (
    <ul className="raid-list panel">
      {raids.map((r) => (
        <li key={r.id}>
          <button
            className="raid-row"
            aria-expanded={open === r.id}
            onClick={() => setOpen(open === r.id ? null : r.id)}
          >
            <Outcome raid={r} />
            <b>{content.raids.find((x) => x.id === r.raid)?.name ?? r.raid}</b>
            <span>{r.detail ?? ''}</span>
            <span className="num">{r.seconds === null ? '–' : clock(r.seconds)}</span>
            <span className="num">{r.kills === null ? '–' : plural(r.kills, 'kill')}</span>
            <span className="muted num" title={when(r.startedAt)}>
              {ago(r.startedAt)}
            </span>
          </button>
          {open === r.id && <RaidMore id={r.id} outcome={r.outcome} />}
        </li>
      ))}
    </ul>
  );
}

/** Every item in a raid's gear, bags' contents too. */
function carried(gear: NonNullable<RaidDetail['gear']>): Item[] {
  const out: Item[] = [];
  const add = (i: Item | null): void => {
    if (!i) return;
    out.push(i);
    for (const g of i.grid?.items ?? []) add(g.item);
  };
  for (const s of GEAR_SLOTS) add(gear[s]);
  for (const g of [gear.pockets, gear.vault]) for (const i of g?.items ?? []) add(i.item);
  return out;
}

function RaidMore({ id, outcome }: { id: string; outcome: string | null }): ReactNode {
  const { place, content, items } = useBoard();
  const { data, error } = usePoll<RaidDetail>(`${place}/raids/${id}`, 3_600_000);
  if (error) return <p className="raid-more muted">{error}</p>;
  if (!data) return <p className="raid-more muted">Loading…</p>;
  const kills = new Map<string, { n: number; heads: number }>();
  for (const k of data.killed) {
    const t = kills.get(k.enemy) ?? { n: 0, heads: 0 };
    kills.set(k.enemy, { n: t.n + 1, heads: t.heads + (k.head ? 1 : 0) });
  }
  return (
    <div className="raid-more">
      <p>
        {when(data.startedAt)}
        {data.endedAt !== null &&
          ` to ${new Date(data.endedAt).toLocaleTimeString('en', { timeStyle: 'short' })}`}
        {data.searched > 0 && `, searched ${plural(data.searched, 'container')}`}
      </p>
      {kills.size > 0 && (
        <p>
          Killed{' '}
          {[...kills]
            .map(([e, t]) => {
              const name = content.enemies.find((x) => x.id === e)?.name ?? e;
              return `${t.n} × ${name}${t.heads ? ` (${plural(t.heads, 'headshot')})` : ''}`;
            })
            .join(', ')}
        </p>
      )}
      {data.gear ? (
        <>
          <p>
            {outcome === 'extracted' ? 'Came out with' : 'Had on them'} {cash(data.worth)} of gear
          </p>
          <div className="cards">
            {carried(data.gear).map((i, n) => {
              const def = items.get(i.item);
              return (
                <span
                  key={n}
                  className="card"
                  style={{ ['--rarity' as string]: def ? colorOf(def) : '#555' }}
                >
                  <span className="card-art">
                    <ItemPicture item={i} />
                  </span>
                  {def ? tileName(def) : i.item}
                  {i.count > 1 && ` ×${i.count}`}
                </span>
              );
            })}
          </div>
        </>
      ) : (
        <p className="muted">
          {outcome === null ? 'It hasn’t ended yet.' : 'Its result never reached the server.'}
        </p>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------------------

function Progress({ profile, onEdit }: { profile: Profile; onEdit: (e: Edit) => void }): ReactNode {
  const { content, canEdit } = useBoard();
  const level = levelProgress(profile.xp).level;
  return (
    <div className="columns">
      <section className="panel">
        <h2>Level</h2>
        <NumberRow
          name={`Level ${level}`}
          unit="XP"
          value={profile.xp}
          onSet={(set) => onEdit({ type: 'xp', set })}
        />
        {canEdit && (
          <button onClick={() => onEdit({ type: 'xp', set: xpForLevel(level + 1) })}>
            Raise to level {level + 1}
          </button>
        )}
        <h2>Hangar</h2>
        <ul className="lines">
          {content.hangar.map((m) => {
            const at = profile.hangar[m.id] ?? 0;
            return (
              <li key={m.id}>
                <span>{m.name}</span>
                <span className="num">
                  {at} of {m.levels.length}
                </span>
                {canEdit && at < m.levels.length && (
                  <button onClick={() => onEdit({ type: 'hangar', module: m.id, level: at + 1 })}>
                    Upgrade
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      </section>
      <section className="panel">
        <h2>Quests</h2>
        <ul className="lines">
          {content.quests.map((q) => {
            const state = profile.quests[q.id]?.status ?? 'none';
            return (
              <li key={q.id}>
                <span>{q.name}</span>
                <select
                  aria-label={q.name}
                  disabled={!canEdit}
                  value={state}
                  onChange={(e) =>
                    onEdit({
                      type: 'quest',
                      quest: q.id,
                      state: e.target.value as 'active' | 'done' | 'none',
                    })
                  }
                >
                  <option value="none">Not started</option>
                  <option value="active">Active</option>
                  <option value="done">Done</option>
                </select>
              </li>
            );
          })}
        </ul>
        {canEdit && <p className="muted">Marking a quest done doesn’t pay its rewards.</p>}
      </section>
      <section className="panel">
        <h2>Vendors</h2>
        {content.vendors.map((v) => {
          const s = standingOf(profile, v.id);
          return (
            <NumberRow
              key={v.id}
              name={`${v.name}, level ${vendorLevel(v, s)}`}
              unit="rep"
              value={s.rep}
              onSet={(rep) => onEdit({ type: 'rep', vendor: v.id, rep })}
              hint={`${cash(s.spent)} spent`}
            />
          );
        })}
      </section>
    </div>
  );
}

function NumberRow({
  name,
  unit,
  value,
  hint,
  onSet,
}: {
  name: string;
  unit: string;
  value: number;
  hint?: string;
  onSet: (n: number) => void;
}): ReactNode {
  const { canEdit } = useBoard();
  const [text, setText] = useState<string | null>(null);
  const n = Number(text);
  return (
    <div className="number-row">
      <span>
        {name}
        {hint && <small>{hint}</small>}
      </span>
      {canEdit ? (
        <input
          aria-label={`${name}: ${unit}`}
          inputMode="decimal"
          value={text ?? String(value)}
          onChange={(e) => setText(e.target.value)}
        />
      ) : (
        <b className="num">{value.toLocaleString('en')}</b>
      )}
      <span className="muted">{unit}</span>
      {text !== null && text !== String(value) && (
        <button
          disabled={text.trim() === '' || !Number.isFinite(n) || n < 0}
          onClick={() => {
            onSet(n);
            setText(null);
          }}
        >
          Set
        </button>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------------------

function Account({ p, onEdit }: { p: PlayerDetail; onEdit: (e: Edit) => void }): ReactNode {
  const { canEdit } = useBoard();
  const { row } = p;
  const [typed, setTyped] = useState('');
  return (
    <div className="columns">
      <section className="panel">
        <h2>Account</h2>
        <dl className="facts">
          <dt>Joined</dt>
          <dd>{when(row.createdAt)}</dd>
          <dt>Last active</dt>
          <dd>{when(row.lastActive)}</dd>
          <dt>Signed in on</dt>
          <dd>{plural(p.sessions, 'device')}</dd>
          <dt>Save version</dt>
          <dd>{row.version}</dd>
          {p.lockedUntil > row.createdAt && (
            <>
              <dt>Last locked out until</dt>
              <dd>{when(p.lockedUntil)}</dd>
            </>
          )}
        </dl>
        <h2>Friends</h2>
        {p.friends.length ? (
          <ul className="lines">
            {p.friends.map((f) => (
              <li key={f.id}>
                <a href={`#/player/${f.id}`}>{f.username}</a>
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted">No friends added yet.</p>
        )}
      </section>
      <section className="panel">
        <h2>Actions</h2>
        {!canEdit && <p className="muted">Turn on editing, at the top, to use these.</p>}
        {canEdit && row.raid && (
          <div className="action">
            <p>
              <b>Close their raid.</b> Counts it as missing in action: they lose what they took in,
              but for the knife and vault. For a raid that got stuck.
            </p>
            <button className="danger" onClick={() => onEdit({ type: 'closeRaid' })}>
              Close raid
            </button>
          </div>
        )}
        {canEdit && (
          <>
            <div className="action">
              <p>
                <b>Sign out everywhere.</b> They’ll need their password again. This can’t be undone.
              </p>
              <button disabled={!p.sessions} onClick={() => onEdit({ type: 'signOut' })}>
                Sign out
              </button>
            </div>
            <div className="action">
              <p>
                <b>Reset to a new player.</b> Everything goes back to the starting kit: money,
                items, quests and level. Type <b>{row.username}</b> to allow it.
              </p>
              <div className="row">
                <input
                  aria-label="Their username, to confirm"
                  value={typed}
                  onChange={(e) => setTyped(e.target.value)}
                />
                <button
                  className="danger"
                  disabled={typed !== row.username}
                  onClick={() => {
                    onEdit({ type: 'wipe' });
                    setTyped('');
                  }}
                >
                  Reset player
                </button>
              </div>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
