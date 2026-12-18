import { Hono } from 'hono';
import {
  RECORD_PAGE,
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
 * The profile page (features/profile-page.md): your totals and your raid history, read from
 * the raids the server recorded (their results, worth_in, worth_out and gained), never from
 * the client. Only your own: the routes take no account. Totals are worked out from your
 * raids as they're asked for, over the index on your raids; the rankings keep tables because
 * they rank everyone, which one player's page doesn't.
 *
 * Binds: ?1 you, ?2 the AI PMCs' enemy ids (JSON).
 */

/** Raids that were played: a wipe's close isn't, and an open raid hasn't ended. */
const PLAYED = `account_id = ?1 AND ended_at IS NOT NULL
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

/** A page of raids started before ?3, newest first; one more than a page, to tell if there's a next. */
const RAIDS = `SELECT id, raid, started_at, ended_at, outcome,
    json_extract(result, '$.detail') AS detail, json_extract(result, '$.seconds') AS seconds,
    ${PMC_KILLS} AS pmc, gained
  FROM raids WHERE ${PLAYED} AND started_at < ?3
  ORDER BY started_at DESC LIMIT ${RECORD_PAGE + 1}`;

const toRaid = (r: Row): RecordRaid => ({
  id: r.id,
  map: raidDef(r.raid)?.name ?? r.raid,
  endedAt: r.ended_at,
  outcome: r.outcome,
  ...(r.detail ? { detail: r.detail } : {}),
  ...(r.seconds !== null ? { seconds: r.seconds } : {}),
  pmcKills: r.pmc,
  ...(r.gained !== null ? { found: r.gained } : {}),
});

export const record = new Hono<AppEnv>();

/** Your totals over every raid you've played. */
record.get('/', async (c) => {
  const stats = await c.env.DB.prepare(STATS)
    .bind(c.var.account, JSON.stringify(pmcEnemies()))
    .first<RecordStats>();
  return c.json<RecordStats>(stats!);
});

/** Your raids, newest first, a page at a time: `before` is the last page's `next`. */
record.get('/raids', async (c) => {
  const q = c.req.query('before');
  const before = q === undefined ? Number.MAX_SAFE_INTEGER : Number(q);
  if (!Number.isSafeInteger(before)) return fail(c, 'bad-request', `bad before "${q}"`);
  const { results } = await c.env.DB.prepare(RAIDS)
    .bind(c.var.account, JSON.stringify(pmcEnemies()), before)
    .all<Row>();
  const page = results.slice(0, RECORD_PAGE);
  const more = results.length > RECORD_PAGE;
  return c.json<RecordRaidsResponse>({
    raids: page.map(toRaid),
    ...(more ? { next: page.at(-1)!.started_at } : {}),
  });
});
