import {
  POWER_GRID,
  cantUpgrade,
  handOverCount,
  levelOf,
  moduleLevel,
  objectiveGoal,
  objectiveProgress,
  objectiveText,
  powerNeeded,
  questStatus,
  questUnderLevel,
  stepOpen,
  upgradeCost,
  type HangarModuleDef,
  type Profile,
  type QuestDef,
  type QuestStatus,
} from '@mes/shared';
import { useMemo, useState, type ReactNode } from 'react';
import { cash, useBoard } from './api';
import { Stat } from './bits';

/*
 * The player page's Quests and Hangar tabs: where each quest stands and why, objective by
 * objective, and each Hangar module level by level with what the next one still needs.
 * Read from the profile with the game's own rules (quests.ts, hangar.ts).
 */

const STATUS: Record<QuestStatus, string> = {
  ready: 'Ready to hand in',
  active: 'Active',
  available: 'Available',
  locked: 'Locked',
  done: 'Done',
};
const ORDER: QuestStatus[] = ['ready', 'active', 'available', 'locked', 'done'];

type Show = 'all' | 'open' | QuestStatus;

export function QuestsTab({ profile }: { profile: Profile }): ReactNode {
  const { content } = useBoard();
  const [show, setShow] = useState<Show>('open');
  const [vendor, setVendor] = useState('');
  const [open, setOpen] = useState<string | null>(null);

  const rows = useMemo(
    () =>
      content.quests
        .map((q) => ({ q, status: questStatus(profile, q) }))
        .sort((a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status)),
    [content.quests, profile],
  );
  const count = (s: QuestStatus): number => rows.filter((r) => r.status === s).length;
  const shown = rows.filter(
    (r) =>
      (!vendor || r.q.vendor === vendor) &&
      (show === 'all' ||
        (show === 'open' ? r.status === 'active' || r.status === 'ready' : r.status === show)),
  );
  const chips: [Show, string, number][] = [
    ['open', 'Under way', count('active') + count('ready')],
    ...ORDER.map((s): [Show, string, number] => [s, STATUS[s], count(s)]),
    ['all', 'All', rows.length],
  ];

  return (
    <section className="panel">
      <div className="stats quest-stats">
        <Stat name="Done" value={`${count('done')} of ${rows.length}`} />
        <Stat name="Under way" value={count('active') + count('ready')} />
        <Stat name="Ready to hand in" value={count('ready')} />
        <Stat name="Available" value={count('available')} />
        <Stat name="Level" value={levelOf(profile.xp)} />
      </div>
      <div className="panel-head">
        <div className="chips">
          {chips.map(([k, name, n]) => (
            <button key={k} className={show === k ? 'on' : ''} onClick={() => setShow(k)}>
              {name} <small>{n}</small>
            </button>
          ))}
        </div>
        <select aria-label="Vendor" value={vendor} onChange={(e) => setVendor(e.target.value)}>
          <option value="">Every vendor</option>
          {content.vendors.map((v) => (
            <option key={v.id} value={v.id}>
              {v.name}
            </option>
          ))}
        </select>
      </div>
      {shown.length === 0 ? (
        <p className="empty">No quests here.</p>
      ) : (
        <ul className="quest-list">
          {shown.map(({ q, status }) => (
            <QuestRow
              key={q.id}
              q={q}
              status={status}
              profile={profile}
              open={open === q.id}
              onToggle={() => setOpen(open === q.id ? null : q.id)}
            />
          ))}
        </ul>
      )}
    </section>
  );
}

function QuestRow({
  q,
  status,
  profile,
  open,
  onToggle,
}: {
  q: QuestDef;
  status: QuestStatus;
  profile: Profile;
  open: boolean;
  onToggle: () => void;
}): ReactNode {
  const { content, items } = useBoard();
  const vendorName = (id: string): string => content.vendors.find((v) => v.id === id)?.name ?? id;
  const itemName = (id: string): string => items.get(id)?.name ?? id;
  const questName = (id: string): string => content.quests.find((x) => x.id === id)?.name ?? id;
  const doneSteps = q.objectives.filter(
    (o) => objectiveProgress(profile, q, o) >= objectiveGoal(o),
  ).length;
  const r = q.rewards;

  return (
    <li className={`quest${open ? ' open' : ''}`}>
      <button className="quest-line" onClick={onToggle} aria-expanded={open}>
        <span className={`quest-status quest-${status}`}>{STATUS[status]}</span>
        <b>{q.name}</b>
        <span className="muted">{vendorName(q.vendor)}</span>
        <span className="num muted">
          {status === 'active' || status === 'ready'
            ? `${doneSteps} of ${q.objectives.length}`
            : ''}
        </span>
      </button>
      {open && (
        <div className="quest-more">
          <p className="muted">{q.description}</p>
          <h4>Objectives</h4>
          <ul className="objectives">
            {q.objectives.map((o) => {
              const goal = objectiveGoal(o);
              const got = objectiveProgress(profile, q, o);
              const shut = status === 'active' && !stepOpen(profile, q, o);
              return (
                <li key={o.id} className={got >= goal ? 'met' : shut ? 'shut' : ''}>
                  <span>
                    {o.step && o.step > 1 && <small>Step {o.step} · </small>}
                    {objectiveText(items, o)}
                    {shut && <small> · not open yet</small>}
                    {o.type === 'handOver' && status === 'active' && got < goal && (
                      <small> · stash has {handOverCount(profile, o)}</small>
                    )}
                  </span>
                  <span className="meter" title={`${got} of ${goal}`}>
                    <i style={{ width: `${(got / goal) * 100}%` }} />
                  </span>
                  <span className="num">
                    {got}/{goal}
                  </span>
                </li>
              );
            })}
          </ul>
          {(q.requires.length > 0 || q.minLevel) && (
            <>
              <h4>Needs</h4>
              <ul className="lines">
                {q.requires.map((id) => {
                  const done = profile.quests[id]?.status === 'done';
                  return (
                    <li key={id}>
                      <span>{questName(id)}</span>
                      <span className={done ? 'good' : 'bad'}>{done ? 'Done' : 'Not done'}</span>
                    </li>
                  );
                })}
                {q.minLevel && (
                  <li>
                    <span>Level {q.minLevel}</span>
                    <span className={questUnderLevel(profile, q) ? 'bad' : 'good'}>
                      They’re level {levelOf(profile.xp)}
                    </span>
                  </li>
                )}
              </ul>
            </>
          )}
          {q.gives && (
            <>
              <h4>Hands over on accepting</h4>
              <p>{q.gives.map((g) => `${itemName(g.item)} × ${g.count}`).join(', ')}</p>
            </>
          )}
          <h4>Rewards</h4>
          <p>
            {[
              r.money > 0 && cash(r.money),
              r.xp > 0 && `${r.xp.toLocaleString('en')} XP`,
              r.rep > 0 && `${r.rep} rep with ${vendorName(q.vendor)}`,
              ...r.items.map((g) => `${itemName(g.item)} × ${g.count}`),
              ...(r.repLoss ?? []).map((l) => `−${l.rep} rep with ${vendorName(l.vendor)}`),
            ]
              .filter(Boolean)
              .join(', ') || 'None'}
          </p>
        </div>
      )}
    </li>
  );
}

// ---------------------------------------------------------------------------------------

export function HangarTab({ profile }: { profile: Profile }): ReactNode {
  const { content, items } = useBoard();
  const modules = [...content.hangar].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  const levels = modules.reduce((n, m) => n + m.levels.length, 0);
  const reached = modules.reduce((n, m) => n + moduleLevel(profile, m.id), 0);
  const built = modules.filter((m) => moduleLevel(profile, m.id) > 0).length;
  const ready = modules.filter(
    (m) => moduleLevel(profile, m.id) < m.levels.length && !cantUpgrade(profile, items, m),
  ).length;

  return (
    <>
      <section className="panel">
        <div className="stats">
          <Stat name="Built" value={`${built} of ${modules.length}`} />
          <Stat name="Levels" value={`${reached} of ${levels}`} />
          <Stat name="Power grid" value={moduleLevel(profile, POWER_GRID)} />
          <Stat name="Could upgrade now" value={ready} />
          <Stat name="Money" value={cash(profile.money)} />
        </div>
      </section>
      <div className="columns hangar-cards">
        {modules.map((m) => (
          <ModuleCard key={m.id} m={m} profile={profile} />
        ))}
      </div>
    </>
  );
}

function ModuleCard({ m, profile }: { m: HangarModuleDef; profile: Profile }): ReactNode {
  const { items } = useBoard();
  const at = moduleLevel(profile, m.id);
  const grid = moduleLevel(profile, POWER_GRID);
  const have = upgradeCost(profile, m);
  const why = cantUpgrade(profile, items, m);
  const itemName = (id: string): string => items.get(id)?.name ?? id;

  return (
    <section className="panel module">
      <div className="panel-head">
        <h2>{m.name}</h2>
        <span className="num">
          Level {at} of {m.levels.length}
        </span>
      </div>
      <p className="muted">{m.blurb}</p>
      <ol className="module-levels">
        {m.levels.map((l, i) => {
          const n = i + 1;
          const isNext = n === at + 1;
          const power = powerNeeded(m, n);
          return (
            <li key={n} className={n <= at ? 'met' : isNext ? 'next' : ''}>
              <div className="module-level-head">
                <b>Level {n}</b>
                <span>{l.unlocks}</span>
              </div>
              {n > at && (
                <div className="module-cost">
                  {l.cost.map((c) => {
                    // In the stash or turned in already.
                    const h = isNext ? have?.find((x) => x.item === c.item) : undefined;
                    const got = h && h.have + h.turned;
                    return (
                      <span
                        key={c.item}
                        className={got === undefined ? '' : got >= c.count ? 'good' : 'bad'}
                      >
                        {itemName(c.item)}{' '}
                        <span className="num">
                          {got === undefined ? `× ${c.count}` : `${got}/${c.count}`}
                        </span>
                      </span>
                    );
                  })}
                  {l.money && (
                    <span className={isNext ? (profile.money >= l.money ? 'good' : 'bad') : ''}>
                      {cash(l.money)}
                    </span>
                  )}
                  {power > 0 && (
                    <span className={isNext ? (grid >= power ? 'good' : 'bad') : ''}>
                      Power {power}
                    </span>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ol>
      {at < m.levels.length && (
        <p className={why ? 'muted' : 'good'}>
          {why ? `Can’t upgrade: ${why}.` : 'They could upgrade this now.'}
        </p>
      )}
      {at >= m.levels.length && <p className="good">At its top level.</p>}
      {at === 0 && <p className="muted">Not built.</p>}
    </section>
  );
}
