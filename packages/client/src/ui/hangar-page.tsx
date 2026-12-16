import {
  POWER_GRID,
  cantUpgrade,
  itemDef,
  moduleLevel,
  powerNeeded,
  upgradeCost,
  type HangarModuleDef,
  type ItemDb,
  type Profile,
} from '@mes/shared';
import { useEffect, useState, type ReactNode } from 'react';
import { Button, ListRow, Money, TopBar, type PageBar } from './kit';
import { formatMoney } from './money';
import { ROMAN } from './vendors-page';

/*
 * The Hangar page between raids (session H3; design in docs/hangar.md): the modules down
 * the side with their levels, as the vendors page lists vendors, and the one picked beside
 * them. The picked one leads with what its next level still needs, the missing first, and
 * how many you have of each (with Turn in), then whether it can go ahead, then its levels.
 * Only the next level's costs show (the user's call, 2026-12-12). Upgrading takes what
 * isn't turned in from the stash and asks for a second tap.
 */

/** The modules' colors down the side, in their order (the vendors page's amber first). */
const COLORS = ['#e3a33a', '#c96a5a', '#6a9fc9', '#6cc98a', '#b08ad0', '#c9b25a', '#5ab8b0'];

export function HangarPage({
  modules,
  start,
  items,
  profile,
  notice,
  onBack,
  bar,
  onUpgrade,
  onTurnIn,
}: {
  modules: readonly HangarModuleDef[];
  /** The module to show first (its id), or null for the first one. */
  start?: string | null;
  items: ItemDb;
  profile: Profile;
  notice: string | null;
  onBack: () => void;
  bar: PageBar;
  /** Resolves when done or refused. */
  onUpgrade: (module: HangarModuleDef) => Promise<void>;
  /** Turns in one item towards the module's next level. Resolves when done or refused. */
  onTurnIn: (module: HangarModuleDef, item: string) => Promise<void>;
}): ReactNode {
  const [shown, setShown] = useState(() =>
    Math.max(
      0,
      modules.findIndex((m) => m.id === start),
    ),
  );
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.code === 'Escape') onBack();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onBack]);
  const module = modules[shown];
  if (!module) return null;
  const color = COLORS[shown % COLORS.length]!;
  return (
    <div className="raid stash vendors hangar" role="dialog" aria-label="Hangar">
      <TopBar title="Hangar" onBack={onBack} {...bar} />
      {notice && <p className="menu-notice">{notice}</p>}
      <div className="vendors-layout">
        <nav className="vendors-list" role="tablist" aria-label="Modules">
          {modules.map((m, i) => (
            <ModuleCard
              key={m.id}
              module={m}
              color={COLORS[i % COLORS.length]!}
              level={moduleLevel(profile, m.id)}
              ready={!cantUpgrade(profile, items, m)}
              active={i === shown}
              onClick={() => setShown(i)}
            />
          ))}
        </nav>
        <section className="vendors-main" style={{ ['--vendor' as string]: color }}>
          <ModuleHead
            key={module.id}
            module={module}
            items={items}
            profile={profile}
            onUpgrade={() => onUpgrade(module)}
            onTurnIn={(item) => onTurnIn(module, item)}
            onOpen={(id) => setShown(Math.max(0, modules.findIndex((m) => m.id === id)))}
          />
        </section>
      </div>
    </div>
  );
}

/** A module in the list down the side: its initial, name and level, and Ready when it can go up. */
function ModuleCard({
  module,
  color,
  level,
  ready,
  active,
  onClick,
}: {
  module: HangarModuleDef;
  color: string;
  level: number;
  ready: boolean;
  active: boolean;
  onClick: () => void;
}): ReactNode {
  return (
    <button
      className={`vendors-card${active ? ' active' : ''}${level ? '' : ' unbuilt'}`}
      style={{ ['--vendor' as string]: color }}
      role="tab"
      aria-selected={active}
      onClick={onClick}
    >
      <span className="vendors-portrait" aria-hidden>
        {module.name[0]}
      </span>
      <span className="vendors-card-text">
        <b>{module.name}</b>
        <span className="vendors-ll" aria-label={level ? `level ${level}` : 'not built'}>
          {level ? ROMAN[level] : 'Not built'}
          {ready && <span className="hangar-ready"> · Ready</span>}
        </span>
      </span>
    </button>
  );
}

/** One thing the next level takes: an item, the money or the Power grid's level. */
interface Need {
  key: string;
  name: string;
  /** Under the name, in muted: where it stands. */
  meta: string;
  /** How many you have towards it (stash and turned in), capped at `need`. */
  got: ReactNode;
  need: ReactNode;
  met: boolean;
  /** How many short, for the note; 0 when met or not countable. */
  short: number;
  /** Items in the stash it can turn in now. */
  give: number;
  item?: string;
  /** Tapping the row goes there (the Power grid's row). */
  open?: (() => void) | undefined;
}

/**
 * The module picked: its name, level and blurb; then what the next level still needs, the
 * missing first, with how many you have of each; whether it can go ahead and Build or
 * Upgrade (a second tap); and its levels and what each unlocks last.
 */
function ModuleHead({
  module,
  items,
  profile,
  onUpgrade,
  onTurnIn,
  onOpen,
}: {
  module: HangarModuleDef;
  items: ItemDb;
  profile: Profile;
  onUpgrade: () => Promise<void>;
  onTurnIn: (item: string) => Promise<void>;
  /** Shows another module (the Power grid, from its row). */
  onOpen: (id: string) => void;
}): ReactNode {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const level = moduleLevel(profile, module.id);
  const cost = upgradeCost(profile, module);
  const bad = cantUpgrade(profile, items, module);
  const upgrade = (): void => {
    if (busy) return;
    if (!confirming) return setConfirming(true);
    setConfirming(false);
    setBusy(true);
    void onUpgrade().finally(() => setBusy(false));
  };
  const needs = cost ? nextNeeds(module, items, profile, cost, level, onOpen) : [];
  const missing = needs.filter((n) => !n.met).length;
  return (
    <>
      <header className="vendors-head">
        <div className="vendors-title">
          <h2>{module.name}</h2>
          <span className="vendors-ll big">{level ? `Level ${ROMAN[level]}` : 'Not built'}</span>
        </div>
        <p className="vendors-blurb">{module.blurb}</p>
      </header>
      {cost ? (
        <section className="hangar-next" aria-label="Next level">
          <h3 className="hangar-section">
            {level ? `To level ${ROMAN[level + 1]}` : 'To build it'}
            <span className="hangar-section-meta">
              <b>{needs.length - missing}</b> of {needs.length} ready
            </span>
          </h3>
          <div className="hangar-needs">
            {needs.map((n) => (
              <ListRow
                key={n.key}
                name={n.name}
                meta={n.meta}
                {...(n.open ? { onClick: n.open } : {})}
                value={
                  <span className={`hangar-count${n.met ? ' met' : ''}`}>
                    {n.give > 0 && n.item && (
                      <Button
                        disabled={busy}
                        onClick={() => {
                          setBusy(true);
                          void onTurnIn(n.item!).finally(() => setBusy(false));
                        }}
                      >
                        Turn in {n.give}
                      </Button>
                    )}
                    <span>
                      {n.got}
                      <span className="hangar-of"> / {n.need}</span>
                    </span>
                    {n.met ? (
                      <span className="hangar-tick" aria-label="ready">
                        ✓
                      </span>
                    ) : (
                      <span className="hangar-short">
                        {n.short ? `${n.short} short` : 'short'}
                      </span>
                    )}
                  </span>
                }
              />
            ))}
          </div>
          <div className="hangar-act">
            <span className={`hangar-state${bad ? '' : ' ready'}`}>
              {bad
                ? `${missing} of ${needs.length} still missing`
                : level
                  ? 'Everything is here: ready to upgrade.'
                  : 'Everything is here: ready to build.'}
            </span>
            <Button kind="main" busy={busy} disabled={!!bad} onClick={upgrade}>
              {confirming ? 'Use these?' : level ? `Upgrade to ${ROMAN[level + 1]}` : 'Build'}
            </Button>
          </div>
          <p className="hangar-fine">
            Taken from your stash and the rigs and bags in it, never your worn gear. Turned-in items
            stay towards this level.
          </p>
        </section>
      ) : (
        <p className="vendors-progress">Top level: everything it has is yours.</p>
      )}
      <section aria-label="Levels">
        <h3 className="hangar-section">Levels</h3>
        <ol className="hangar-levels">
          {module.levels.map((l, i) => (
            <li key={i} className={i < level ? 'done' : i === level ? 'next' : undefined}>
              <b>{ROMAN[i + 1]}</b>
              <span>{l.unlocks}</span>
              {i < level && (
                <span className="hangar-tick" aria-label="built">
                  ✓
                </span>
              )}
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}

/**
 * The next level's needs as rows, the missing first (the Power grid's level, then items
 * and money short), then the ones that are ready. Order within each keeps the content's.
 */
function nextNeeds(
  module: HangarModuleDef,
  items: ItemDb,
  profile: Profile,
  cost: { item: string; have: number; turned: number; need: number }[],
  level: number,
  onOpen: (id: string) => void,
): Need[] {
  const out: Need[] = [];
  const power = powerNeeded(module, level + 1);
  if (power > 0) {
    const grid = moduleLevel(profile, POWER_GRID);
    out.push({
      key: 'power',
      name: 'Power grid',
      meta: grid >= power ? 'Powered' : 'Build up the Power grid first',
      got: grid ? ROMAN[Math.min(grid, power)] : '0',
      need: ROMAN[power],
      met: grid >= power,
      short: 0,
      give: 0,
      open: grid >= power ? undefined : () => onOpen(POWER_GRID),
    });
  }
  for (const c of cost) {
    const left = c.need - c.turned;
    const got = Math.min(c.need, c.turned + c.have);
    const parts =
      c.turned >= c.need
        ? ['All turned in']
        : [
            c.have ? `${Math.min(c.have, 9999)} in stash` : 'None in stash',
            c.turned && `${c.turned} turned in`,
          ].filter(Boolean);
    out.push({
      key: c.item,
      item: c.item,
      name: itemDef(items, c.item).name,
      meta: parts.join(' · '),
      got,
      need: c.need,
      met: got >= c.need,
      short: c.need - got,
      give: Math.min(left, c.have),
    });
  }
  const money = module.levels[level]?.money ?? 0;
  if (money) {
    const enough = profile.money >= money;
    out.push({
      key: 'money',
      name: 'Money',
      meta: `You have ${formatMoney(profile.money)}`,
      got: <Money amount={Math.min(profile.money, money)} />,
      need: <Money amount={money} />,
      met: enough,
      short: 0,
      give: 0,
    });
  }
  return [...out.filter((n) => !n.met), ...out.filter((n) => n.met)];
}
