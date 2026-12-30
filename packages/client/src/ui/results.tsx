import {
  HEAD,
  isMoney,
  KNIFE_ID,
  itemDef,
  levelProgress,
  raidGains,
  sellPrice,
  newCount,
  TICK_RATE,
  type Item,
  type ItemDb,
  type LeaveReason,
  type RaidXp,
  ZONE_NAMES,
} from '@mes/shared';
import { useState, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { clock } from '../hud/raid-hud';
import type { FightHit } from '../play/damage-log';
import { ItemTile, tallied } from './item-tile';
import { Button, Empty, IconButton, Modal, Money, ProgressBar, TabBar, type Tab } from './kit';

/** Someone you killed, and the tick they died on. */
export interface RaidKill {
  name: string;
  tick: number;
}

/** How the raid ended for you, and what you came out with. */
export interface RaidResult {
  /** `fault`: the raid server couldn't go on (docs/coop.md C27); your gear is as it went in. */
  how: LeaveReason | 'killed' | 'fault';
  /** Where you extracted ("at North gate"), what killed you, or why you went missing. */
  detail: string;
  /** Time in the raid. */
  seconds: number;
  kills: number;
  /** Who you killed, the latest first (2026-11-11). Missing in the tutorial. */
  killList?: RaidKill[];
  /** The raid's name, for the victory screen. */
  map?: string;
  /**
   * Where to go to watch what's left of your party in the raid you just left (watchUrl);
   * missing when you went in alone or it didn't run on the raid server.
   */
  spectate?: string;
  /** The extraction point you left by, if you did. */
  place?: string;
  /** Without quest items, which the server takes (session 14b). */
  kept: Item[];
  lost: Item[];
  /** Quest objectives the raid finished, as the server will count them. */
  quests: { quest: string; text: string }[];
  /**
   * After a death (2026-11-11): the latest fight, everyone in it both ways, newest hit
   * first, each with the other's name; and what killed you ("Scav", "Bled out").
   */
  combat?: (FightHit & { name: string })[];
  killedBy?: string;
  /** Everything kept: extracted, or the keep-gear admin cheat. */
  keptAll: boolean;
  /** The tutorial (TU-3): nothing is kept or lost in it. */
  tutorial?: true;
  /** PMC XP the raid gave, line by line, and the XP before it (2026-11-11). Not in the tutorial. */
  xp?: RaidXp & { before: number };
}

const TITLES: Record<RaidResult['how'], string> = {
  extracted: 'Extracted',
  killed: 'Extraction failed',
  mia: 'Missing in action',
  fault: 'Raid ended: server error',
};

/** Items as tiles, a tile per kind with its count, dearest first; or a line if there are none. */
function Tiles({
  items,
  list,
  empty,
  lost = false,
}: {
  items: ItemDb;
  list: readonly Item[];
  empty: string;
  lost?: boolean;
}) {
  const rows = tallied(list, (i) => sellPrice(items, i));
  if (!rows.length) return <Empty>{empty}</Empty>;
  return (
    <div className="results-tiles">
      {rows.map((r) => (
        <ItemTile key={r.item.item} items={items} item={r.item} count={r.count} lost={lost} />
      ))}
    </div>
  );
}

/** A list behind a stat: a modal with its rows, closed by its button, the scrim or Escape. */
function Sheet({
  title,
  onClose,
  children,
}: {
  title: ReactNode;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <Modal
      title={title}
      onCancel={onClose}
      actions={
        <Button kind="secondary" onClick={onClose}>
          Close
        </Button>
      }
    >
      <div className="results-sheet">{children}</div>
    </Modal>
  );
}

/** The value sheet: found-in-raid items you kept, dearest first. */
function ValueSheet({
  title,
  items,
  gains,
  total,
  onClose,
}: {
  title: string;
  items: ItemDb;
  gains: ReturnType<typeof raidGains>;
  total: number;
  onClose: () => void;
}) {
  return (
    <Sheet
      title={
        <>
          {title} · <Money amount={total} />
        </>
      }
      onClose={onClose}
    >
      <ul className="results-list">
        {gains.map((g) => (
          <li key={g.id}>
            <span>
              {itemDef(items, g.id).name}
              {g.count > 1 && !isMoney(items, g.id) && (
                <span className="results-muted"> ×{g.count}</span>
              )}
            </span>
            <Money amount={g.price} />
          </li>
        ))}
      </ul>
      <p className="results-note">Found in raid, at vendor prices (cash at its full value).</p>
    </Sheet>
  );
}

/** The XP sheet: each line, the multiplier, and the level before and after. */
function XpSheet({ xp, onClose }: { xp: NonNullable<RaidResult['xp']>; onClose: () => void }) {
  const lines: [string, number][] = [
    ['Kills', xp.kills],
    ['Headshot bonus', xp.headshots],
    ['Searching', xp.searching],
  ];
  const mult = xp.runThrough ? 'Run-through' : xp.multiplier > 1 ? 'Survived' : 'Did not survive';
  return (
    <Sheet title={`PMC XP · +${xp.total.toLocaleString()}`} onClose={onClose}>
      <ul className="results-list">
        {lines.map(([label, n]) => (
          <li key={label}>
            <span>{label}</span>
            <span>{n.toLocaleString()}</span>
          </li>
        ))}
        <li>
          <span>{mult}</span>
          <span className="results-muted">×{xp.multiplier}</span>
        </li>
      </ul>
      <LevelLine xp={xp} />
      {xp.runThrough && (
        <p className="results-note">
          Run-through: out too soon with too little done, so XP is halved and nothing new is found
          in raid.
        </p>
      )}
    </Sheet>
  );
}

/** The PMC level after the raid, with a bar, and a level-up if there was one. */
function LevelLine({ xp }: { xp: NonNullable<RaidResult['xp']> }) {
  const was = levelProgress(xp.before).level;
  const now = levelProgress(xp.before + xp.total);
  return (
    <div className="results-level">
      <span>
        PMC level {now.level}
        {now.level > was && <b className="results-gain"> · level up</b>}
      </span>
      {now.need !== null && (
        <>
          <ProgressBar className="level-bar" value={now.into} max={now.need} />
          <span className="results-muted">
            {now.into.toLocaleString()} / {now.need.toLocaleString()} XP
          </span>
        </>
      )}
    </div>
  );
}

/** The kills sheet: who, and when in the raid. */
function KillsSheet({ kills, onClose }: { kills: RaidKill[]; onClose: () => void }) {
  return (
    <Sheet title={`Kills · ${kills.length}`} onClose={onClose}>
      <ol className="results-list">
        {kills.map((k, i) => (
          <li key={i}>
            <span>{k.name}</span>
            <span className="results-muted">{clock(k.tick / TICK_RATE)}</span>
          </li>
        ))}
      </ol>
    </Sheet>
  );
}

/** A number with its label, and the button for the list behind it (none: disabled). */
function Stat({
  label,
  value,
  big = false,
  more,
  onMore,
}: {
  label: string;
  value: ReactNode;
  big?: boolean;
  /** What the list button opens, for its label. */
  more: string;
  onMore: (() => void) | null;
}) {
  return (
    <div className={`results-stat${big ? ' big' : ''}`}>
      <span className="results-label">{label}</span>
      <div className="results-stat-row">
        <b className="results-value">{value}</b>
        <IconButton
          icon="list"
          label={more}
          disabled={!onMore}
          {...(onMore ? { onClick: onMore } : {})}
        />
      </div>
    </div>
  );
}

/**
 * The tutorial's end (TU-3): what extracting means, then on to the account (or the menu,
 * played again). Killed, it offers another go.
 */
function TutorialResults({ result, onNext }: { result: RaidResult; onNext: () => void }) {
  const out = result.how === 'extracted';
  return (
    <div className={`results ${result.how}`}>
      <Bar title={out ? 'Extracted' : TITLES[result.how]}>
        <Fact term="Map">Tutorial</Fact>
        <Fact term="Kills">{result.kills}</Fact>
        <Fact term="Duration">{clock(result.seconds)}</Fact>
      </Bar>
      <p className="results-tutorial">
        {out
          ? "That's a raid: go in with your gear, take what you find, and get out alive. Die in a real raid and you lose everything you carried in."
          : 'Die in a real raid and you lose everything you carried in. Nothing was at stake here.'}
      </p>
      <footer className="results-foot">
        {!out && <Button onClick={() => location.reload()}>Try again</Button>}
        <Button kind="main" onClick={onNext}>
          Continue
        </Button>
      </footer>
    </div>
  );
}

/** The bar across the top: how it ended, in its color, then the facts. */
function Bar({ title, children }: { title: string; children: ReactNode }) {
  return (
    <header className="results-bar">
      <h1>{title}</h1>
      <dl className="results-facts">{children}</dl>
    </header>
  );
}

function Fact({ term, children }: { term: string; children: ReactNode }) {
  return (
    <div>
      <dt>{term}</dt>
      <dd>{children}</dd>
    </div>
  );
}

type TabId = 'fight' | 'out' | 'lost';

/**
 * The results when a raid ends for you (UI-9): a bar with how it ended, where and how long;
 * on the left what you came out with that's new (the one big number), kills and XP, each
 * with its list behind a button; on the right the loot you brought out (not what you took in) and what you lost, and
 * after a death the last fight first, as tabs, so it all fits a phone held sideways.
 */
function Results({
  result,
  items,
  onNext,
}: {
  result: RaidResult;
  items: ItemDb;
  onNext: () => void;
}) {
  const survived = result.how === 'extracted';
  const combat = result.combat;
  const [tab, setTab] = useState<TabId>(combat ? 'fight' : 'out');
  const [sheet, setSheet] = useState<'value' | 'kills' | 'xp' | null>(null);
  const [gains] = useState(() => raidGains(items, result.kept).sort((a, b) => b.price - a.price));
  if (result.tutorial) return <TutorialResults result={result} onNext={onNext} />;
  const total = gains.reduce((n, g) => n + g.price, 0);
  const kills = result.killList ?? [];
  const close = (): void => setSheet(null);
  // Only what the raid gave you is shown, as the value counts it (raidGains): not what you
  // took in, found in an earlier raid or not (the user's call, 2026-12-23).
  // Of a stack mixed in the raid, only the new ones.
  const earned = result.kept.flatMap((i) => {
    const count = newCount(i);
    return count ? [{ ...i, count }] : [];
  });
  // Cash you found goes into your money when the server has the result (session 13b).
  const cash = earned.reduce((n, i) => n + (isMoney(items, i.item) ? sellPrice(items, i) : 0), 0);
  const lostWorth = result.lost.reduce((n, i) => n + sellPrice(items, i), 0);
  const count = (list: readonly Item[]): number => tallied(list, () => 0).length;
  const valueLabel = survived ? 'Extracted value' : 'Kept value';
  const tabs: Tab[] = [
    ...(combat ? [{ id: 'fight', label: 'Last fight' }] : []),
    {
      id: 'out',
      label: `${survived ? 'Loot brought out' : 'Loot kept'} · ${count(earned)}`,
    },
    ...(result.keptAll ? [] : [{ id: 'lost', label: `Lost · ${count(result.lost)}` }]),
  ];
  return (
    <div className={`results ${result.how}`}>
      <Bar title={TITLES[result.how]}>
        <Fact term="Map">{result.map ?? '—'}</Fact>
        {survived ? (
          <Fact term="Extraction">{result.place ?? result.detail}</Fact>
        ) : (
          <Fact term={result.how === 'killed' ? 'Killed by' : 'Why'}>
            {result.killedBy ?? result.detail}
          </Fact>
        )}
        <Fact term="Duration">{clock(result.seconds)}</Fact>
      </Bar>
      <div className="results-main">
        <div className="results-stats">
          <Stat
            big
            label={valueLabel}
            value={<Money amount={total} />}
            more={gains.length ? 'What it was' : 'Nothing found in raid'}
            onMore={gains.length ? () => setSheet('value') : null}
          />
          <div className="results-stat-pair">
            <Stat
              label="Kills"
              value={result.kills}
              more={kills.length ? 'Who you killed' : 'No kills'}
              onMore={kills.length ? () => setSheet('kills') : null}
            />
            {result.xp && (
              <Stat
                label={result.xp.runThrough ? 'PMC XP · run-through' : 'PMC XP'}
                value={`+${result.xp.total.toLocaleString()}`}
                more="Where it came from"
                onMore={() => setSheet('xp')}
              />
            )}
          </div>
          {result.quests.length > 0 && (
            <ul className="results-quests" aria-label="Quests">
              {result.quests.map((q, i) => (
                <li key={i}>
                  <span className="results-gain">✓</span> {q.text}{' '}
                  <span className="results-muted">· {q.quest}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <section className="ui-panel results-items">
          <TabBar tabs={tabs} value={tab} onChange={(id) => setTab(id as TabId)} />
          <div className="ui-panel-body">
            {tab === 'fight' &&
              combat &&
              (combat.length ? (
                <ol className="results-combat" aria-label="Last fight">
                  {combat.map((h, i) => (
                    <CombatRow key={i} hit={h} items={items} />
                  ))}
                </ol>
              ) : (
                <Empty>No one hit you, and you hit no one.</Empty>
              ))}
            {tab === 'out' && (
              <>
                {!survived && (
                  <p className="results-note">
                    {result.keptAll
                      ? 'You kept everything (admin cheat).'
                      : 'What a death leaves you: your vault. New loot in it is listed here.'}
                  </p>
                )}
                <Tiles items={items} list={earned} empty="Nothing new" />
                {cash > 0 && (
                  <p className="results-note">
                    <Money amount={cash} /> in found cash goes into your money.
                  </p>
                )}
              </>
            )}
            {tab === 'lost' && (
              <>
                {lostWorth > 0 && (
                  <p className="results-note">
                    <span className="results-loss">
                      <Money amount={lostWorth} />
                    </span>{' '}
                    at vendor prices
                  </p>
                )}
                <Tiles items={items} list={result.lost} empty="Nothing" lost />
              </>
            )}
          </div>
        </section>
      </div>
      <footer className="results-foot">
        {result.spectate && (
          <Button onClick={() => location.assign(result.spectate!)}>Spectate party</Button>
        )}
        <Button kind="main" onClick={onNext}>
          Continue
        </Button>
      </footer>
      {sheet === 'value' && (
        <ValueSheet title={valueLabel} items={items} gains={gains} total={total} onClose={close} />
      )}
      {sheet === 'kills' && <KillsSheet kills={kills} onClose={close} />}
      {sheet === 'xp' && result.xp && <XpSheet xp={result.xp} onClose={close} />}
    </div>
  );
}

/**
 * The results screen over the game when the raid ends for you: how it ended, time and
 * kills, and what you keep. Loaded lazily, like the raid
 * screen. The button goes back to the main menu (by reloading the page).
 */
export function showResults(
  container: HTMLElement,
  result: RaidResult,
  items: ItemDb,
  onNext: () => void,
): void {
  container.hidden = false;
  createRoot(container).render(<Results result={result} items={items} onNext={onNext} />);
}
const HELMET_PATH = 'M3 15a9 9 0 0 1 18 0v2H3z M2 17h20v2H2z';
const VEST_PATH = 'M7 2h3l2 3 2-3h3l2 4v15H5V6z';

/**
 * A front-on body, one shape per zone in Health's order, facing you (its left on your
 * right), as the HUD's: the zones a hit landed on lit. A face hit (GZ-3) lights the head and
 * a face on it.
 */
function Ghost({ zones }: { zones: readonly string[] }) {
  const on = (z: number): string => (zones.includes(ZONE_NAMES[z]!) ? 'on' : '');
  const face = zones.includes('face');
  return (
    <svg className="combat-ghost" viewBox="16 0 32 60" aria-hidden="true">
      <circle className={face ? 'on' : on(0)} cx="32" cy="6" r="5" />
      {face && <rect className="face" x="29.5" y="5.5" width="5" height="4" rx="1" />}
      <rect className={on(1)} x="26" y="13" width="12" height="11.5" rx="1.5" />
      <rect className={on(6)} x="26" y="25" width="12" height="7" rx="1.5" />
      <rect className={on(2)} x="39.5" y="13" width="4.5" height="19" rx="1.5" />
      <rect className={on(3)} x="20" y="13" width="4.5" height="19" rx="1.5" />
      <rect className={on(4)} x="32.5" y="33.5" width="5.5" height="26" rx="1.5" />
      <rect className={on(5)} x="26" y="33.5" width="5.5" height="26" rx="1.5" />
    </svg>
  );
}

/**
 * One hit of the last fight (2026-11-11). Taken (red): the body you were hit on, the HP and
 * the armor's durability lost on the left; who, from how far (and, the fatal one, with what) on the
 * right, with a line for a fatal hit to a limb or the stomach that killed by spilling over.
 * Bleeding, a fall or your own grenade is a row only when it killed you, with no distance.
 * Dealt (gray): mirrored, with who you hit and from how far on the left.
 */
function CombatRow({ hit, items }: { hit: FightHit & { name: string }; items: ItemDb }) {
  const meters = hit.distance === undefined ? '—' : `${Math.round(hit.distance)}m`;
  // A face hit's armor is the helmet or its visor: helmet armor all the same.
  const helmet =
    hit.zones.length > 0 && hit.zones.every((z) => z === ZONE_NAMES[HEAD] || z === 'face');
  const name = (id: string | undefined): string | null =>
    id === KNIFE_ID ? 'Knife' : id && items.has(id) ? itemDef(items, id).name : null;
  // The armor's durability lost, not the HP it stopped (2026-12-22, the user's call): read as
  // wear anyway, and only what it lost, never what it has left (party members tell).
  const wear = hit.wear ?? 0;
  const gun = hit.killing ? name(hit.weapon) : null;
  const round = hit.killing ? name(hit.ammo) : null;
  return (
    <li className={`combat-row ${hit.dealt ? 'dealt' : 'taken'}${hit.killing ? ' killing' : ''}`}>
      <div className="combat-body">
        <Ghost zones={hit.zones} />
        <div className="combat-damage">
          <b>
            −{Math.round(hit.damage)}
            {hit.hits > 1 && <small> ×{hit.hits}</small>}
          </b>
          {wear >= 0.1 && (
            <span className="combat-armor" title={`${helmet ? 'Helmet' : 'Armor'} durability lost`}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path fill="currentColor" d={helmet ? HELMET_PATH : VEST_PATH} />
              </svg>
              −{wear < 10 ? wear.toFixed(1) : Math.round(wear)}
            </span>
          )}
        </div>
      </div>
      <div className="combat-who">
        <b className="combat-name">
          {hit.name}
          {hit.killing && <span className="combat-fatal"> · fatal</span>}
        </b>
        {gun && (
          <span className="combat-with">
            With: {gun}
            {round && ` | ${round}`}
          </span>
        )}
        {hit.spill && (
          <span className="combat-spill">
            {hit.spill.from} {hit.cause === 'bleed' ? 'bleed' : 'hit'}, spilled to {hit.spill.to}
          </span>
        )}
        {hit.other !== 0 && (
          <span className="combat-from">
            {hit.dealt ? 'Hits' : 'From'}: {meters}
          </span>
        )}
      </div>
    </li>
  );
}
