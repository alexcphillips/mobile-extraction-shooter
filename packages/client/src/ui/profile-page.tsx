import {
  NO_KILLER,
  levelProgress,
  type RecordOutcome,
  type RecordRaid,
  type RecordRaidsResponse,
  type RecordStats,
} from '@mes/shared';
import { useEffect, useState, type ReactNode } from 'react';
import { Button, Empty, ListRow, Money, Panel, TopBar, type PageBar } from './kit';

/*
 * The profile page (features/profile-page.md), opened from your name and level on the main
 * menu. Two panels: your stats on the left, from every raid you've played; your raids on the
 * right, newest first, a page at a time. Everything is what the server recorded. Built from
 * the kit only (docs/ui.md); also shown on made-up raids at /uikit.html?page=profile.
 */

/** The results screen's titles for the three ways a raid ends. */
const TITLES: Record<RecordOutcome, string> = {
  extracted: 'Extracted',
  killed: 'Extraction failed',
  mia: 'Missing in action',
};

const count = (n: number): string => n.toLocaleString('en-US');
const plural = (n: number, one: string, many = `${one}s`): string =>
  `${count(n)} ${n === 1 ? one : many}`;
const percent = (part: number, whole: number): string =>
  whole > 0 ? `${Math.round((100 * part) / whole)}%` : '—';

/** Time in raids: "14h 32m", "32m", "0m". */
export function playtime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`;
}

/** Kills per death; with no deaths yet, the kills themselves. */
export const killDeath = (kills: number, deaths: number): string =>
  (deaths > 0 ? kills / deaths : kills).toFixed(2);

/**
 * When a raid ended: "Dec 18, 2:14 PM", with the year when it isn't this one. Another
 * player's raids come as their day alone (noon UTC): "Dec 18", read in UTC so the date holds.
 */
function when(ms: number, dayOnly: boolean): string {
  const d = new Date(ms);
  const thisYear = d.getFullYear() === new Date().getFullYear();
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    ...(thisYear ? {} : { year: 'numeric' }),
    ...(dayOnly ? { timeZone: 'UTC' } : { hour: 'numeric', minute: '2-digit' }),
  });
}

/** How it ended, in words: where you got out, what killed you, or why you went missing. */
function how(r: RecordRaid): string | undefined {
  if (!r.detail) return undefined;
  if (r.outcome === 'extracted') return `At ${r.detail}`;
  if (r.outcome === 'killed' && r.detail !== NO_KILLER) return `Killed by ${r.detail}`;
  return r.detail;
}

function RaidRow({ r, dayOnly }: { r: RecordRaid; dayOnly: boolean }): ReactNode {
  const meta = [
    how(r),
    r.map,
    when(r.endedAt, dayOnly),
    r.seconds !== undefined ? playtime(r.seconds) : undefined,
    // A raid without kills says nothing, so more of the line fits on a phone.
    r.pmcKills > 0 ? plural(r.pmcKills, 'PMC kill') : undefined,
  ].filter(Boolean);
  return (
    <ListRow
      name={<span className={`profile-outcome is-${r.outcome}`}>{TITLES[r.outcome]}</span>}
      meta={meta.join(' · ')}
      value={
        r.found !== undefined && r.outcome === 'extracted' ? (
          <Money amount={r.found} />
        ) : (
          <span className="profile-none">—</span>
        )
      }
    />
  );
}

function Stats({ s }: { s: RecordStats }): ReactNode {
  const { level } = levelProgress(s.xp);
  const deaths = s.killed;
  // No raid with its value kept: a dash, never a zero that isn't one.
  const valued = s.unvalued < s.raids;
  const money = (n: number): ReactNode =>
    valued ? <Money amount={n} /> : <span className="profile-none">—</span>;
  return (
    <ul>
      <li>
        <ListRow name={s.username} meta={`PMC level ${level}`} />
      </li>
      <li>
        <ListRow name="Raids" value={count(s.raids)} />
      </li>
      <li>
        <ListRow
          name="Extracted"
          meta={`${count(s.extracted)} extracted · ${count(s.killed)} killed · ${count(s.mia)} missing`}
          value={percent(s.extracted, s.raids)}
        />
      </li>
      <li>
        <ListRow name="Time in raid" value={playtime(s.seconds)} />
      </li>
      <li>
        <ListRow name="PMC kills" meta="Players and AI" value={count(s.pmcKills)} />
      </li>
      <li>
        <ListRow
          name="K/D"
          meta={`${plural(s.pmcKills, 'PMC kill')} · ${plural(deaths, 'death')}`}
          value={killDeath(s.pmcKills, deaths)}
        />
      </li>
      <li>
        <ListRow
          name="Headshots"
          meta={`Of ${plural(s.shotKills, 'kill')}`}
          value={percent(s.headshots, s.shotKills)}
        />
      </li>
      <li>
        <ListRow name="Found in raid" meta="New finds brought out" value={money(s.found)} />
      </li>
      <li>
        <ListRow name="Gear lost" meta="Taken in and not brought out" value={money(s.lost)} />
      </li>
      {s.unvalued > 0 && (
        <li className="profile-note">
          {plural(s.unvalued, 'earlier raid')} {s.unvalued === 1 ? "isn't" : "aren't"} in found and
          lost: their value wasn't kept.
        </li>
      )}
    </ul>
  );
}

export function ProfilePage({
  account,
  load,
  loadRaids,
  onBack,
  bar,
}: {
  /** Another player's record (opened from the rankings); left out, your own. */
  account?: string | undefined;
  load: (account?: string) => Promise<RecordStats>;
  loadRaids: (account?: string, before?: string) => Promise<RecordRaidsResponse>;
  onBack: () => void;
  bar: PageBar;
}): ReactNode {
  const [stats, setStats] = useState<RecordStats | null>(null);
  const [raids, setRaids] = useState<RecordRaid[] | null>(null);
  const [dayOnly, setDayOnly] = useState(false);
  const [next, setNext] = useState<string | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let live = true;
    void load(account)
      .then((s) => live && setStats(s))
      .catch(() => live && setFailed(true));
    void loadRaids(account)
      .then((r) => {
        if (!live) return;
        setRaids(r.raids);
        setDayOnly(!!r.dayOnly);
        setNext(r.next);
      })
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [account, load, loadRaids]);

  const more = (): void => {
    if (next === undefined) return;
    setBusy(true);
    void loadRaids(account, next)
      .then((r) => {
        setRaids((old) => [...(old ?? []), ...r.raids]);
        setNext(r.next);
      })
      .catch(() => setFailed(true))
      .finally(() => setBusy(false));
  };

  const loading = (
    <Empty>{failed ? "Couldn't load this record. Try again later." : 'Loading…'}</Empty>
  );

  return (
    <div className="raid stash profile" role="dialog" aria-label="Profile">
      <TopBar title="Profile" onBack={onBack} {...bar} />
      <div className="profile-layout">
        <Panel title="Stats" className="profile-stats">
          {stats ? <Stats s={stats} /> : loading}
        </Panel>
        <Panel
          title="Raid history"
          meta={
            stats && stats.raids > 0 ? (
              <>
                <b>{count(stats.raids)}</b> played
              </>
            ) : undefined
          }
          className="profile-raids"
        >
          {!raids ? (
            loading
          ) : raids.length === 0 ? (
            <Empty>
              {account
                ? 'No raids to show yet.'
                : 'No raids yet. Each raid shows here when it ends.'}
            </Empty>
          ) : (
            <ol>
              {raids.map((r) => (
                <li key={r.id}>
                  <RaidRow r={r} dayOnly={dayOnly} />
                </li>
              ))}
              {/* At the end of the list, not in a foot: a phone keeps the height for rows. */}
              {next !== undefined && (
                <li className="profile-more">
                  <Button busy={busy} onClick={more}>
                    Show more
                  </Button>
                </li>
              )}
            </ol>
          )}
        </Panel>
      </div>
    </div>
  );
}
