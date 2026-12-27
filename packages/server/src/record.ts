import { Hono, type Context } from 'hono';
import {
  RECORD_PAGE,
  RECORD_PUBLIC_AFTER,
  type RecordOutcome,
  type RecordRaid,
  type RecordRaidsResponse,
  type RecordStats,
} from '@mes/shared';
import type { AppEnv } from './auth';
import { raidDef } from './content';
import { fail } from './errors';
import { pmcEnemies } from './leaderboards';

/*
 * The profile page (features/profile-page.md): a player's totals and raid history, read from
 * the raids the server recorded (their results, worth_in, worth_out and gained), never from
 * the client. Yours by default; anyone's with `?account=` (the rankings open it), which
 * leaves out the last RECORD_PUBLIC_AFTER of raids and gives each raid's day, not its time,
 * so a record can't be watched to tell when someone plays. Totals are worked out from the
 * raids as they're asked for, over the index on a player's raids; the rankings keep tables
 * because they rank everyone, which one player's page doesn't.
 *
 * Binds: ?1 the player, ?2 the AI PMCs' enemy ids (JSON), ?3 raids ended before it count,
 * ?4 the history's `before` (a raid id).
 */

/** Raids that were played: a wipe's close isn't, an open raid hasn't ended. */
const PLAYED = `account_id = ?1 AND ended_at IS NOT NULL AND ended_at < ?3
  AND outcome IN ('extracted', 'killed', 'mia')`;

/** A raid's AI kills, as rows of json_each. */
const KILLED = `json_each(coalesce(result, '{}'), '$.killed')`;

/** A raid's PMC kills: players outside the party, plus AI PMCs (as the PMC kills board). */
const PMC_KILLS = `coalesce(json_extract(result, '$.players'), 0) + (
  SELECT count(*) FROM ${KILLED} k
  WHERE json_extract(k.value, '$.enemy') IN (SELECT value FROM json_each(?2)))`;

/** Raids whose value was recorded (gained came in last), the only ones found and lost count. */
const VALUED = 'gained IS NOT NULL AND worth_in IS NOT NULL AND worth_out IS NOT NULL';

const STATS = `SELECT
    count(*) AS raids,
    coalesce(sum(outcome = 'extracted'), 0) AS extracted,
    coalesce(sum(outcome = 'killed'), 0) AS killed,
    coalesce(sum(outcome = 'mia'), 0) AS mia,
    coalesce(sum(json_extract(result, '$.seconds')), 0) AS seconds,
    coalesce(sum(${PMC_KILLS}), 0) AS pmcKills,
    coalesce(sum(
      (SELECT count(*) FROM ${KILLED})
      + CASE WHEN json_type(result, '$.playerHeads') IS NOT NULL
          THEN coalesce(json_extract(result, '$.players'), 0) ELSE 0 END
    ), 0) AS shotKills,
    coalesce(sum(
      (SELECT count(*) FROM ${KILLED} k WHERE json_extract(k.value, '$.head'))
      + coalesce(json_extract(result, '$.playerHeads'), 0)
    ), 0) AS headshots,
    coalesce(sum(CASE WHEN ${VALUED} THEN gained END), 0) AS found,
    coalesce(sum(CASE WHEN ${VALUED} THEN max(0, worth_in - (worth_out - gained)) END), 0) AS lost,
    coalesce(sum(NOT (${VALUED})), 0) AS unvalued
  FROM raids WHERE ${PLAYED}`;

interface Row {
  id: string;
  raid: string;
  started_at: number;
  ended_at: number;
  outcome: RecordOutcome;
  detail: string | null;
  seconds: number | null;
  pmc: number;
  gained: number | null;
}

/**
 * A page of raids started before raid ?4 (or the newest, with ?4 null), newest first; one
 * more than a page, to tell if there's a next. One open raid at a time: start order is end order.
 */
const RAIDS = `SELECT id, raid, started_at, ended_at, outcome,
    json_extract(result, '$.detail') AS detail, json_extract(result, '$.seconds') AS seconds,
    ${PMC_KILLS} AS pmc, gained
  FROM raids WHERE ${PLAYED}
    AND (?4 IS NULL OR started_at < (SELECT started_at FROM raids WHERE id = ?4 AND account_id = ?1))
  ORDER BY started_at DESC LIMIT ${RECORD_PAGE + 1}`;

const DAY = 86_400_000;

/** Noon UTC of a time's day: the day alone, the same date in nearly every time zone. */
export const dayOf = (ms: number): number => Math.floor(ms / DAY) * DAY + DAY / 2;

/** The names of raids whose maps are gone, for the records played on them. */
const RETIRED_RAIDS: Record<string, string> = { port: 'Port Sterling' };

const toRaid = (r: Row, dayOnly: boolean): RecordRaid => ({
  id: r.id,
  map: raidDef(r.raid)?.name ?? RETIRED_RAIDS[r.raid] ?? r.raid,
  endedAt: dayOnly ? dayOf(r.ended_at) : r.ended_at,
  outcome: r.outcome,
  ...(r.detail ? { detail: r.detail } : {}),
  ...(r.seconds !== null ? { seconds: r.seconds } : {}),
  pmcKills: r.pmc,
  ...(r.gained !== null ? { found: r.gained } : {}),
});

export const record = new Hono<AppEnv>();

/** Whose record (`?account=`, or yours), whether it's yours, and the raids it counts. */
async function whose(c: Context<AppEnv>) {
  const me = c.var.account;
  const asked = c.req.query('account');
  const account = asked ?? me;
  const own = account === me;
  const who = await c.env.DB.prepare(
    `SELECT a.username, coalesce(json_extract(p.data, '$.xp'), 0) AS xp
     FROM accounts a LEFT JOIN profiles p ON p.account_id = a.id WHERE a.id = ?`,
  )
    .bind(account)
    .first<{ username: string; xp: number }>();
  if (!who) return null;
  // Yours: everything. Anyone else's: only raids ended a while ago.
  const cutoff = own ? Number.MAX_SAFE_INTEGER : Date.now() - RECORD_PUBLIC_AFTER;
  return { account, own, cutoff, ...who };
}

/** A player's totals over every raid they've played: yours, or `?account=`'s. */
record.get('/', async (c) => {
  const w = await whose(c);
  if (!w) return fail(c, 'not-found', 'no such player');
  const stats = await c.env.DB.prepare(STATS)
    .bind(w.account, JSON.stringify(pmcEnemies()), w.cutoff)
    .first<Omit<RecordStats, 'username' | 'xp'>>();
  return c.json<RecordStats>({ username: w.username, xp: w.xp, ...stats! });
});

/** A player's raids, newest first, a page at a time: `before` is the last page's `next`. */
record.get('/raids', async (c) => {
  const w = await whose(c);
  if (!w) return fail(c, 'not-found', 'no such player');
  const before = c.req.query('before') ?? null;
  const { results } = await c.env.DB.prepare(RAIDS)
    .bind(w.account, JSON.stringify(pmcEnemies()), w.cutoff, before)
    .all<Row>();
  const page = results.slice(0, RECORD_PAGE);
  const more = results.length > RECORD_PAGE;
  return c.json<RecordRaidsResponse>({
    raids: page.map((r) => toRaid(r, !w.own)),
    ...(more ? { next: page.at(-1)!.id } : {}),
    ...(w.own ? {} : { dayOnly: true }),
  });
});
