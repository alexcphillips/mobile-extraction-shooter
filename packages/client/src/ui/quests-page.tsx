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
  questUnderLevel,
  type ItemDb,
  type ProfileResponse,
  type QuestDef,
  type QuestStatus,
  type VendorDef,
} from '@mes/shared';
import { useState, type ReactNode } from 'react';
import { ItemTile } from './item-tile';
import { Button, ChipRow, ConfirmButton, Empty, Icon, Money, ProgressBar, Tag } from './kit';
import { formatMoney } from './money';

/*
 * Quests between raids (session 14): each vendor's quests, in a chain. Accept
 * one, hand items over from the stash (a second tap confirms, as they're gone), and claim
 * the rewards into the stash once every objective is done. Progress in raids comes with
 * the raid's result (14b). Reworked 2026-11-06 after Tarkov's tasks: the vendors who give
 * quests down the side with a count ready to hand in, tabs for active, available, done or
 * all, and each quest a card with its objectives' progress bars and its rewards as tiles.
 * Since 2026-11-10 there's no page of its own: it's the Quests tab of a vendor's page.
 */

/** The order quests are listed in: what needs doing first, done ones last. */
const ORDER: Record<QuestStatus, number> = {
  ready: 0,
  active: 1,
  available: 2,
  locked: 3,
  done: 4,
};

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

/** Which quests the page shows (2026-11-06, as Tarkov's task tabs). */
type Show = 'open' | 'available' | 'done' | 'all';
const SHOWS: readonly [Show, string][] = [
  ['open', 'Active'],
  ['available', 'Available'],
  ['done', 'Done'],
  ['all', 'All'],
];
const SHOWN: Record<Show, (s: QuestStatus) => boolean> = {
  open: (s) => s === 'active' || s === 'ready',
  available: (s) => s === 'available' || s === 'locked',
  done: (s) => s === 'done',
  all: () => true,
};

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

/**
 * A vendor's quests, as the Quests tab of its page (2026-11-10, the user's call: quests
 * live inside the vendors, as Tarkov's trader screen has them). A chip row for active,
 * available, done or all; each quest a card. A quest under way leads with its objectives
 * and what each still needs (how many you have, what to hand over); a new one leads with
 * its pitch; a locked one shows dimmed with a lock tag naming what opens it.
 */
export function TraderQuests({
  vendor,
  vendors,
  quests,
  items,
  me,
  onAccept,
  onHandOver,
  onComplete,
}: {
  vendor: VendorDef;
  /** Every vendor, to name whose quest a locked one waits on. */
  vendors: readonly VendorDef[];
  quests: readonly QuestDef[];
  items: ItemDb;
  me: ProfileResponse;
  /** Each resolves when done or refused. */
  onAccept: (q: QuestDef) => Promise<void>;
  onHandOver: (q: QuestDef, objective: string) => Promise<void>;
  onComplete: (q: QuestDef) => Promise<void>;
}): ReactNode {
  const p = me.profile;
  const all = quests
    .filter((q) => q.vendor === vendor.id)
    .map((q) => ({ q, status: questStatus(p, q) }))
    .sort((a, b) => ORDER[a.status] - ORDER[b.status]);
  // Opens on what's under way when there is some, else on everything.
  const [show, setShow] = useState<Show>(() =>
    all.some((x) => SHOWN.open(x.status)) ? 'open' : 'all',
  );
  // One action at a time: `${quest}/${objective}` of the one running.
  const [busy, setBusy] = useState<string | null>(null);
  const run = (key: string, fn: () => Promise<void>): Promise<void> => {
    if (busy) return Promise.resolve();
    setBusy(key);
    return fn().finally(() => setBusy(null));
  };
  const list = all.filter((x) => SHOWN[show](x.status));
  if (!all.length) return <Empty>{vendor.name} has no work for you yet.</Empty>;
  return (
    <>
      <div className="ui-tools">
        <ChipRow
          label="Show"
          chips={SHOWS.map(([id, label]) => ({
            id,
            label: `${label} ${all.filter((x) => SHOWN[id](x.status)).length}`,
          }))}
          on={show}
          onPick={(id) => setShow(id as Show)}
        />
      </div>
      <ul className="quests-list">
        {list.map(({ q, status }) => {
          const locked = status === 'locked';
          const before = q.requires
            .filter((r) => p.quests[r]?.status !== 'done')
            .map((r) => {
              const need = quests.find((x) => x.id === r);
              if (!need) return r;
              const giver =
                need.vendor !== vendor.id && vendors.find((v) => v.id === need.vendor)?.name;
              return giver ? `${need.name} (${giver})` : need.name;
            });
          const pitch = <p className="quests-text">{q.description}</p>;
          const under = status === 'active' || status === 'ready' || status === 'done';
          return (
            <li key={q.id} className={`quests-quest ${status}`}>
              <div className="quests-head">
                <span className="quests-name">{q.name}</span>
                <QuestState
                  status={status}
                  requirement={[
                    questUnderLevel(p, q) && `Level ${q.minLevel}`,
                    before.length > 0 && `after ${before.join(' and ')}`,
                  ]
                    .filter(Boolean)
                    .join(', ')}
                />
              </div>
              {!locked && (
                <>
                  {!under && pitch}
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
                  <ul className="quests-objectives">
                    {q.objectives.map((o) => {
                      const goal = objectiveGoal(o);
                      const got = Math.min(goal, objectiveProgress(p, q, o));
                      const key = `${q.id}/${o.id}`;
                      const have =
                        o.type === 'handOver'
                          ? handOverCount(p, o)
                          : o.type === 'pay'
                            ? p.money >= o.amount
                              ? 1
                              : 0
                            : o.type === 'build'
                              ? buildCount(p, items, o)
                              : 0;
                      const give = Math.min(have, goal - got);
                      const giving =
                        (o.type === 'handOver' || o.type === 'pay' || o.type === 'build') &&
                        status === 'active' &&
                        got < goal &&
                        stepOpen(p, q, o);
                      const later = status === 'active' && got < goal && !stepOpen(p, q, o);
                      return [
                        o.type === 'extract' && o.find && (
                          <li key={`${o.id}/find`} className={got >= goal ? 'done' : ''}>
                            <span className="quests-tick">{got >= goal ? '✓' : '○'}</span>
                            <span className="quests-objective">{o.find}</span>
                          </li>
                        ),
                        <li key={o.id} className={got >= goal ? 'done' : ''}>
                          <span className="quests-tick">{got >= goal ? '✓' : '○'}</span>
                          <span className="quests-objective">
                            {objectiveText(items, o)}
                            {status !== 'available' && (
                              <span className="quests-progress">
                                <ProgressBar
                                  className="vendors-bar-track"
                                  value={got}
                                  max={goal}
                                  tone={got >= goal ? 'gain' : 'vendor'}
                                />
                                {got} / {goal}
                                {giving && o.type === 'handOver' && (
                                  <span className="quests-have">
                                    {have ? `${have} in stash` : 'None in stash'}
                                  </span>
                                )}
                                {giving && o.type === 'build' && (
                                  <span className="quests-have">
                                    {have ? `${have} built in stash` : 'None built like that'}
                                  </span>
                                )}
                                {giving && o.type === 'pay' && !have && (
                                  <span className="quests-have">Not enough money</span>
                                )}
                                {later && <span className="quests-have">Later step</span>}
                                {(o.type === 'extract' || o.type === 'use') &&
                                  o.item &&
                                  got < goal &&
                                  pouchCount(p.gear, o.item) > 0 && (
                                    <span className="quests-have">In your quest items</span>
                                  )}
                              </span>
                            )}
                          </span>
                          {giving && give > 0 && (
                            <ConfirmButton
                              disabled={busy !== null}
                              label={
                                o.type === 'pay'
                                  ? 'Pay'
                                  : o.type === 'build'
                                    ? 'Hand over'
                                    : `Hand over ${give}`
                              }
                              confirm={
                                o.type === 'pay'
                                  ? `Pay ${formatMoney(o.amount)}?`
                                  : o.type === 'build'
                                    ? 'Hand over the gun?'
                                    : `Hand over ${give}?`
                              }
                              onConfirm={() => run(key, () => onHandOver(q, o.id))}
                            />
                          )}
                        </li>,
                      ];
                    })}
                  </ul>
                  {under && pitch}
                </>
              )}
              <div className="quests-foot">
                <Rewards items={items} q={q} />
                {status === 'available' && (
                  <Button
                    busy={busy === q.id}
                    disabled={busy !== null}
                    onClick={() => run(q.id, () => onAccept(q))}
                  >
                    Accept
                  </Button>
                )}
                {status === 'ready' && (
                  <Button
                    busy={busy === q.id}
                    disabled={busy !== null}
                    onClick={() => run(q.id, () => onComplete(q))}
                  >
                    Hand in
                  </Button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      {!list.length && <Empty>{EMPTY[show]}</Empty>}
    </>
  );
}

/** What an empty filter says will fill it. */
const EMPTY: Record<Show, string> = {
  open: 'Nothing under way: accept a quest from Available.',
  available: 'Nothing new to take.',
  done: 'Quests you hand in show here.',
  all: 'Nothing here.',
};

/**
 * Where a quest stands, by its name: ready to hand in (gain), NEW (the new tag), done, or
 * a lock tag naming what opens it. Under way says nothing: its objectives say it.
 */
function QuestState({
  status,
  requirement,
}: {
  status: QuestStatus;
  requirement: string;
}): ReactNode {
  if (status === 'ready') return <span className="quests-state ready">Ready to hand in</span>;
  if (status === 'available') return <Tag kind="new">New</Tag>;
  if (status === 'done') return <span className="quests-state">Done</span>;
  if (status === 'locked')
    return (
      <Tag kind="lock">
        <Icon name="lock" size={10} /> {requirement || 'Locked'}
      </Tag>
    );
  return null;
}
