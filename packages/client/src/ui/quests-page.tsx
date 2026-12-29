import {
  pouchCount,
  buildCount,
  stepOpen,
  handOverCount,
  newStashItem,
  objectiveGoal,
  objectiveProgress,
  objectiveText,
  questStatus,
  type ItemDb,
  type ProfileResponse,
  type QuestDef,
  type QuestObjective,
  type VendorDef,
} from '@mes/shared';
import { useState, type ReactNode } from 'react';
import { ItemTile } from './item-tile';
import {
  Button,
  ConfirmButton,
  Empty,
  Icon,
  ListRow,
  Money,
  Page,
  ProgressBar,
  Tag,
  type PageBar,
} from './kit';
import { formatMoney } from './money';
import { nextQuestLevel, objectiveDone, openQuests, type QuestEntry } from './quest-groups';
import { Emblem, vendorColor } from './vendor-emblem';

/*
 * Quests between raids: the Quests page has every vendor's, and a vendor's Quests tab only
 * its own, both drawn by QuestBoard. Each open quest says where its next step is and they're
 * in that order; quests not open yet aren't shown, and finished ones are folded at the end. Hand-overs come from the stash (a second tap confirms,
 * as they're gone) and rewards are claimed into it. Progress in raids comes with the raid's
 * result.
 */

/** How many quests are ready to claim, active, and new (taken from the menu's Quests button). */
export function questCounts(
  quests: readonly QuestDef[],
  me: ProfileResponse,
): { ready: number; active: number; fresh: number } {
  const out = { ready: 0, active: 0, fresh: 0 };
  for (const q of quests) {
    const s = questStatus(me.profile, q);
    if (s === 'ready') out.ready++;
    else if (s === 'active') out.active++;
    else if (s === 'available') out.fresh++;
  }
  return out;
}

/** The Quests button's line: ready to claim, then active. New ones get a badge (UX-5). */
export function questsLine(quests: readonly QuestDef[], me: ProfileResponse): string {
  const { ready, active, fresh } = questCounts(quests, me);
  const parts = [ready && `${ready} ready`, active && `${active} active`].filter(Boolean);
  if (parts.length) return parts.join(' · ');
  return fresh ? 'New quests to take' : quests.length ? 'Nothing new' : 'None yet';
}

/** A quest's rewards: money and rep as chips, items as tiles. */
function Rewards({ items, q }: { items: ItemDb; q: QuestDef }): ReactNode {
  const { money, rep, xp } = q.rewards;
  const none = !money && !rep && !xp && !q.rewards.items.length;
  return (
    <div className="quests-rewards">
      <span className="quests-rewards-label">Rewards</span>
      {none && <span className="quests-chip">Nothing</span>}
      {money > 0 && (
        <span className="quests-chip">
          <Money amount={money} />
        </span>
      )}
      {rep > 0 && <span className="quests-chip rep">+{rep.toFixed(2)} rep</span>}
      {xp > 0 && <span className="quests-chip xp">+{xp.toLocaleString()} XP</span>}
      {q.rewards.repLoss?.map((l) => (
        <span key={l.vendor} className="quests-chip rep">
          −{l.rep.toFixed(2)} rep with {l.vendor.replace(/-/g, ' ')}
        </span>
      ))}
      {q.rewards.items.map((r, i) => (
        <ItemTile
          key={i}
          items={items}
          item={newStashItem(items, { item: r.item, count: r.count ?? 1, left: r.left })}
          count={r.count ?? 1}
          note={r.left !== undefined ? `${r.left} use${r.left === 1 ? '' : 's'}` : undefined}
        />
      ))}
    </div>
  );
}

/** A vendor's quests by how they stand: ready to hand in, new, active, done, all. */
export function vendorQuestCounts(
  quests: readonly QuestDef[],
  profile: ProfileResponse['profile'],
  vendor: string,
): { ready: number; fresh: number; active: number; done: number; all: number } {
  const out = { ready: 0, fresh: 0, active: 0, done: 0, all: 0 };
  for (const q of quests) {
    if (q.vendor !== vendor) continue;
    const s = questStatus(profile, q);
    out.all++;
    if (s === 'ready') out.ready++;
    else if (s === 'available') out.fresh++;
    else if (s === 'active') out.active++;
    else if (s === 'done') out.done++;
  }
  return out;
}

/** What can be done with a quest. Each resolves when done or refused. */
export interface QuestActions {
  accept: (q: QuestDef) => Promise<void>;
  handOver: (q: QuestDef, objective: string) => Promise<void>;
  complete: (q: QuestDef) => Promise<void>;
}

interface BoardProps {
  vendors: readonly VendorDef[];
  quests: readonly QuestDef[];
  items: ItemDb;
  me: ProfileResponse;
  /** The maps by id and name, in their order. */
  maps: ReadonlyMap<string, string>;
  actions: QuestActions;
}

/** The Quests page: every vendor's quests in one place. */
export function QuestsPage({
  notice,
  onBack,
  bar,
  ...board
}: BoardProps & { notice: string | null; onBack: () => void; bar: PageBar }): ReactNode {
  return (
    <Page title="Quests" onBack={onBack} current="quests" bar={bar} notice={notice}>
      <div className="quests-body">
        <QuestBoard {...board} />
      </div>
    </Page>
  );
}

/**
 * The open quests as cards, then the finished ones folded behind a line: every vendor's, or
 * one vendor's on its Quests tab.
 */
export function QuestBoard({
  vendor,
  vendors,
  quests: all,
  items,
  me,
  maps,
  actions,
}: BoardProps & { vendor?: VendorDef }): ReactNode {
  const p = me.profile;
  const quests = vendor ? all.filter((q) => q.vendor === vendor.id) : all;
  const [showDone, setShowDone] = useState(false);
  // One action at a time, by the key of the one running.
  const [busy, setBusy] = useState<string | null>(null);
  const run = (key: string, fn: () => Promise<void>): Promise<void> => {
    if (busy) return Promise.resolve();
    setBusy(key);
    return fn().finally(() => setBusy(null));
  };
  const open = openQuests(quests, p, maps);
  const done: QuestEntry[] = quests
    .filter((q) => questStatus(p, q) === 'done')
    .map((q) => ({ q, status: 'done' }));
  const cards = (list: readonly QuestEntry[]): ReactNode => (
    <ul className="quests-list">
      {list.map((e) => (
        <QuestCard
          key={e.q.id}
          entry={e}
          giver={vendor ? undefined : vendors.find((v) => v.id === e.q.vendor)}
          items={items}
          me={me}
          busy={busy}
          run={run}
          actions={actions}
        />
      ))}
    </ul>
  );
  const nextLevel = nextQuestLevel(quests, p);
  return (
    <>
      {open.length ? (
        cards(open)
      ) : (
        <Empty>
          {nextLevel !== null
            ? `Nothing right now. The next quest opens at PMC level ${nextLevel}.`
            : vendor
              ? `${vendor.name} has nothing for you right now. Quests for other vendors may open more.`
              : 'No quests right now.'}
        </Empty>
      )}
      {done.length > 0 && (
        <>
          <ListRow
            name="Finished"
            value={done.length}
            open={showDone}
            onClick={() => setShowDone(!showDone)}
          />
          {showDone && <div className="quests-finished">{cards(done)}</div>}
        </>
      )}
    </>
  );
}

/**
 * A quest: its name, where to go and what's left to do, always in view. A tap on its head opens what it's
 * about and its rewards; a new one starts open, as that's what taking it is decided on.
 */
function QuestCard({
  entry: { q, status, place },
  giver,
  items,
  me,
  busy,
  run,
  actions,
}: {
  entry: QuestEntry;
  /** The vendor who gives it, where the page isn't that vendor's own. */
  giver: VendorDef | undefined;
  items: ItemDb;
  me: ProfileResponse;
  busy: string | null;
  run: (key: string, fn: () => Promise<void>) => Promise<void>;
  actions: QuestActions;
}): ReactNode {
  // Till tapped, a card is open or not by how the quest stands.
  const [picked, setPicked] = useState<boolean | null>(null);
  const open = picked ?? status === 'available';
  const doneSteps = q.objectives.filter((o) => objectiveDone(me.profile, q, o)).length;
  return (
    <li
      className={`quests-quest ${status}`}
      style={giver && { ['--vendor' as string]: vendorColor(giver) }}
    >
      <button
        type="button"
        className="quests-head"
        aria-expanded={open}
        onClick={() => setPicked(!open)}
      >
        {giver && <Emblem vendor={giver} small />}
        <span className="quests-title">
          <span className="quests-name">{q.name}</span>
          <span className="quests-meta">
            {giver?.name}
            {giver && status !== 'done' && ' · '}
            {status === 'ready' ? (
              <span className="quests-ready">Ready to hand in</span>
            ) : (
              status !== 'done' && <span className="quests-place">{place}</span>
            )}
          </span>
        </span>
        {status === 'available' && <Tag kind="new">New</Tag>}
        {status === 'active' && q.objectives.length > 1 && (
          <span className="quests-state">
            {doneSteps} of {q.objectives.length} done
          </span>
        )}
        <Icon name="chevron" size={14} />
      </button>
      {(open || (status !== 'done' && status !== 'ready')) && (
        <ul className="quests-objectives">
          {q.objectives.map((o) => (
            <Objective
              key={o.id}
              q={q}
              o={o}
              // A finished quest's progress isn't kept: all of it is done.
              status={status}
              items={items}
              me={me}
              busy={busy !== null}
              onGive={() => run(`${q.id}/${o.id}`, () => actions.handOver(q, o.id))}
            />
          ))}
        </ul>
      )}
      {open && (
        <>
          <p className="quests-text">{q.description}</p>
          {q.gives && (
            <p className="quests-gives">
              {status === 'available' ? 'Hands you' : 'Handed you'}:{' '}
              {q.gives
                .map(
                  (g) =>
                    `${items.get(g.item)?.name ?? g.item}${(g.count ?? 1) > 1 ? ` ×${g.count}` : ''}`,
                )
                .join(', ')}{' '}
              (kept in your quest items till used)
            </p>
          )}
        </>
      )}
      {(open || status === 'ready') && (
        <div className="quests-foot">
          <Rewards items={items} q={q} />
          {status === 'available' && (
            <Button
              busy={busy === q.id}
              disabled={busy !== null}
              onClick={() => run(q.id, () => actions.accept(q))}
            >
              Accept
            </Button>
          )}
          {status === 'ready' && (
            <Button
              busy={busy === q.id}
              disabled={busy !== null}
              onClick={() => run(q.id, () => actions.complete(q))}
            >
              Hand in
            </Button>
          )}
        </div>
      )}
    </li>
  );
}

/** One thing a quest asks: a tick, what it is, how far along, and the button to give it. */
function Objective({
  q,
  o,
  status,
  items,
  me,
  busy,
  onGive,
}: {
  q: QuestDef;
  o: QuestObjective;
  status: QuestEntry['status'];
  items: ItemDb;
  me: ProfileResponse;
  busy: boolean;
  onGive: () => Promise<void>;
}): ReactNode {
  const p = me.profile;
  const goal = objectiveGoal(o);
  const got = status === 'done' ? goal : Math.min(goal, objectiveProgress(p, q, o));
  const done = got >= goal;
  const now = status === 'active' && !done && stepOpen(p, q, o);
  const later = status === 'active' && !done && !now;
  const have = !now
    ? 0
    : o.type === 'handOver'
      ? handOverCount(p, o)
      : o.type === 'pay'
        ? Number(p.money >= o.amount)
        : o.type === 'build'
          ? buildCount(p, items, o)
          : 0;
  const give = Math.min(have, goal - got);
  const note = later
    ? 'After the steps above'
    : !now
      ? null
      : o.type === 'handOver'
        ? have
          ? `${have} in stash`
          : 'None in stash'
        : o.type === 'build'
          ? have
            ? `${have} built in stash`
            : 'None built like that'
          : o.type === 'pay'
            ? have
              ? null
              : 'Not enough money'
            : (o.type === 'extract' || o.type === 'use') && o.item && pouchCount(p.gear, o.item) > 0
              ? 'In your quest items'
              : null;
  // A count is worth a bar; a single thing to do is said by its tick.
  const counted = goal > 1 && now;
  const tick = <span className="quests-tick">{done ? '✓' : '○'}</span>;
  const cls = done ? 'done' : later ? 'later' : '';
  return (
    <>
      {o.type === 'extract' && o.find && (
        <li className={cls}>
          {tick}
          <span className="quests-objective">{o.find}</span>
        </li>
      )}
      <li className={cls}>
        {tick}
        <span className="quests-objective">
          {objectiveText(items, o)}
          {(counted || note) && (
            <span className="quests-progress">
              {counted && (
                <>
                  <ProgressBar className="vendors-bar-track" value={got} max={goal} tone="vendor" />
                  {got} / {goal}
                </>
              )}
              {note && <span className="quests-have">{note}</span>}
            </span>
          )}
        </span>
        {give > 0 && (
          <ConfirmButton
            disabled={busy}
            label={
              o.type === 'pay' ? 'Pay' : o.type === 'build' ? 'Hand over' : `Hand over ${give}`
            }
            confirm={
              o.type === 'pay'
                ? `Pay ${formatMoney(o.amount)}?`
                : o.type === 'build'
                  ? 'Hand over the gun?'
                  : `Hand over ${give}?`
            }
            onConfirm={onGive}
          />
        )}
      </li>
    </>
  );
}
