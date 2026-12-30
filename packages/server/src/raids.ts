import { Hono } from 'hono';
import {
  limitPouch,
  raidObjectives,
  limitFoundTo,
  MAX_RECORDED_KILLS,
  type QuestRecord,
  checkGear,
  vaultShape,
  depositInto,
  keptGear,
  parseGear,
  raidProgress,
  raidXp,
  XP,
  restGear,
  settleBags,
  levelOf,
  settleFits,
  mailSpill,
  type Item,
  settleGuns,
  takeVisors,
  settlePockets,
  type EndRaidRequest,
  HEALTH,
  ZONE_COUNT,
  type RaidBody,
  type RaidDeath,
  type RaidPerf,
  type RaidNet,
  type NetMark,
  type NetMarkKind,
  NET_MARKS_KEPT,
  NET_MARK_KINDS,
  type RaidShots,
  type ShotMark,
  SHOT_MARKS_KEPT,
  type ProfileResponse,
  SOCIAL,
  type RaidKillXp,
  type ApiErrorCode,
  nameOwnRounds,
  nameVeinFinder,
  faultResult,
  unfitOwnMagazines,
} from '@mes/shared';
import type { AppEnv } from './auth';
import type { Env } from './env';
import { loadEnemies, loadItems, loadQuests, mapExits, raidDef } from './content';
import { body, fail, isObject } from './errors';
import { AT_VERSION, playedToday, profileResponse, writeProfile } from './profiles';
import { closedRaids } from './raid-switches';
import { gainedWorth, gearWorth } from './worth';

/*
 * Starting and ending raids (session 12). A raid in the browser reports its own result
 * (/end); one on the raid server gets its result from there (endFromServer, C16). While a raid is open the profile's gear is in it: the
 * profile can't be edited, and a result replaces the gear with what the outcome keeps.
 * See design.md → Raids and maps → Saving raids.
 */

export const RAIDS = {
  /** A result may report this many seconds over the raid's timer (late ticks, slow phones). */
  slackSeconds: 60,
  maxKills: 1000,
  maxDetail: 100,
  /** Quest markers investigated in one raid. */
  maxInvestigated: 50,
  /** Watched zones and used spots a record may list. */
  maxRecordList: 100,
};

const isStrings = (v: unknown, max: number): v is string[] =>
  Array.isArray(v) && v.length <= max && v.every((x) => typeof x === 'string' && x.length <= 100);

function isSnapshot(v: unknown): boolean {
  return isObject(v) && isStrings(v.worn, 60) && isStrings(v.status, 10);
}

/**
 * A result's quest record (sim/quest-record.ts), checked for shape and size only: it comes
 * from the raid server's own sim, never from a phone.
 */
function parseRecord(raw: unknown): QuestRecord | string {
  const bad = 'record is malformed';
  if (!isObject(raw)) return bad;
  const { zones, kills, used, exit } = raw;
  if (!Array.isArray(zones) || zones.length > RAIDS.maxRecordList) return bad;
  if (!zones.every((z) => isSnapshot(z) && typeof (z as { key: unknown }).key === 'string'))
    return bad;
  if (!Array.isArray(used) || used.length > RAIDS.maxRecordList) return bad;
  if (!used.every((u) => isSnapshot(u) && typeof (u as { marker: unknown }).marker === 'string'))
    return bad;
  if (!Array.isArray(kills) || kills.length > MAX_RECORDED_KILLS) return bad;
  for (const k of kills) {
    if (!isSnapshot(k) || !isStrings(k.attachments, 20) || !isStrings(k.zones, 50)) return bad;
    if (typeof k.distance !== 'number' || !(k.distance >= 0)) return bad;
    for (const f of ['enemy', 'weapon', 'hit'] as const)
      if (k[f] !== undefined && typeof k[f] !== 'string') return bad;
    if (k.player !== undefined && k.player !== true) return bad;
  }
  if (exit !== undefined && !(isSnapshot(exit) && typeof (exit as { at: unknown }).at === 'string'))
    return bad;
  return raw as unknown as QuestRecord;
}

/** A result's `killed`: up to as many as its kills, each an enemy id and maybe a headshot. */
function parseKilled(raw: unknown, kills: number): RaidKillXp[] | string {
  if (!Array.isArray(raw) || raw.length > kills) return 'killed must list at most the kills';
  const out: RaidKillXp[] = [];
  for (const k of raw) {
    if (!isObject(k) || typeof k.enemy !== 'string' || (k.head !== undefined && k.head !== true))
      return 'each killed is { enemy, head? }';
    out.push(k.head ? { enemy: k.enemy, head: true } : { enemy: k.enemy });
  }
  return out;
}

const OUTCOMES = new Set<string>(['extracted', 'killed', 'mia', 'fault']);

/** A result's `perf`, kept only if it's all there and in bounds: it's only for the board. */
function parsePerf(raw: unknown): RaidPerf | undefined {
  if (!isObject(raw)) return undefined;
  const { fps, low, frames, loadMs, device, graphics } = raw;
  const within = (n: unknown, max: number): n is number =>
    typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= max;
  if (
    !within(fps, 1000) ||
    !within(low, 1000) ||
    !within(frames, 1e8) ||
    !within(loadMs, 600_000) ||
    (device !== 'phone' && device !== 'pc') ||
    typeof graphics !== 'string' ||
    graphics.length > 20
  )
    return undefined;
  const round = (n: number): number => Math.round(n * 10) / 10;
  return {
    fps: round(fps),
    low: round(low),
    frames: Math.round(frames),
    loadMs: Math.round(loadMs),
    device,
    graphics,
  };
}

/** A result's `net`, kept only if well-formed: the raid server's counts, and maybe the phone's. */
function parseNet(raw: unknown): RaidNet | undefined {
  if (!isObject(raw)) return undefined;
  const count = (n: unknown): n is number =>
    Number.isInteger(n) && (n as number) >= 0 && (n as number) <= 1e7;
  const { dropped, held, merged, corrections, pulled, snaps } = raw;
  if (!count(dropped) || !count(held) || !count(merged)) return undefined;
  const net: RaidNet = { dropped, held, merged };
  // The phone's half is only there if it sent its perf; the board reads it alone.
  if (
    count(corrections) &&
    count(snaps) &&
    typeof pulled === 'number' &&
    Number.isFinite(pulled) &&
    pulled >= 0 &&
    pulled <= 1e6
  ) {
    net.corrections = corrections;
    net.snaps = snaps;
    net.pulled = Math.round(pulled * 10) / 10;
  }
  // Its own count of the shots it drew, from a build that sends one.
  const { shown, shownHits, lostHits } = raw;
  if (count(shown) && count(shownHits) && count(lostHits)) {
    net.shown = shown;
    net.shownHits = shownHits;
    net.lostHits = lostHits;
  }
  const marks = parseMarks(raw.marks);
  if (marks.length) net.marks = marks;
  return net;
}

/** A result's NetMarks: those well-formed, both sides' worth at most; never refused. */
function parseMarks(raw: unknown): NetMark[] {
  if (!Array.isArray(raw)) return [];
  const kinds = new Set<string>(NET_MARK_KINDS);
  const out: NetMark[] = [];
  for (const m of raw.slice(-2 * NET_MARKS_KEPT)) {
    if (!isObject(m)) continue;
    const { at, kind, ticks, amount } = m;
    const ok = (n: unknown): n is number =>
      typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= 1e7;
    if (!ok(at) || !ok(ticks) || !ok(amount) || typeof kind !== 'string' || !kinds.has(kind))
      continue;
    out.push({
      at: Math.round(at),
      kind: kind as NetMarkKind,
      ticks: Math.round(ticks),
      amount: Math.round(amount * 100) / 100,
    });
  }
  return out;
}

/** A result's shots as the raid server judged them, for the board: kept only if well-formed. */
function parseShots(raw: unknown): RaidShots | undefined {
  if (!isObject(raw)) return undefined;
  const count = (n: unknown): n is number =>
    Number.isInteger(n) && (n as number) >= 0 && (n as number) <= 1e7;
  const { fired, hit, capped, stale } = raw;
  if (!count(fired) || !count(hit) || !count(capped) || !count(stale)) return undefined;
  const last: ShotMark[] = [];
  for (const m of Array.isArray(raw.last) ? raw.last.slice(-SHOT_MARKS_KEPT) : []) {
    if (!isObject(m)) continue;
    const { at, dist, back, asked, target } = m;
    if (!count(at) || !count(back) || !count(asked)) continue;
    if (typeof dist !== 'number' || !Number.isFinite(dist) || dist < 0 || dist > 100_000) continue;
    if (m.hit !== 'none' && m.hit !== 'world' && m.hit !== 'character') continue;
    last.push({
      at,
      hit: m.hit,
      ...(typeof target === 'string' && target.length <= 64 ? { target } : {}),
      dist: Math.round(dist * 10) / 10,
      back,
      asked,
      ...(m.stale === true ? { stale: true as const } : {}),
    });
  }
  return { fired, hit, capped, stale, last };
}

function parseEnd(raw: unknown): EndRaidRequest | string {
  if (!isObject(raw)) return 'a result is required';
  const { how, seconds, kills, detail, investigated, searched } = raw;
  if (typeof how !== 'string' || !OUTCOMES.has(how))
    return 'how is extracted, killed, mia or fault';
  if (typeof seconds !== 'number' || !(seconds >= 0)) return 'seconds must be 0 or more';
  if (!Number.isInteger(kills) || (kills as number) < 0) return 'kills must be a whole number';
  if (detail !== undefined && typeof detail !== 'string') return 'detail must be a string';
  const gear = parseGear(raw.gear);
  if (!gear) return 'gear is malformed';
  if (
    investigated !== undefined &&
    !(
      Array.isArray(investigated) &&
      investigated.length <= RAIDS.maxInvestigated &&
      investigated.every((m) => typeof m === 'string')
    )
  )
    return 'investigated must be a list of marker ids';
  const { players } = raw;
  if (
    players !== undefined &&
    (!Number.isInteger(players) ||
      (players as number) < 0 ||
      (players as number) > (kills as number))
  )
    return 'players must be a whole number up to the kills';
  const { playerHeads } = raw;
  if (
    playerHeads !== undefined &&
    (!Number.isInteger(playerHeads) ||
      (playerHeads as number) < 0 ||
      (playerHeads as number) > ((players as number | undefined) ?? 0))
  )
    return 'playerHeads must be a whole number up to the players';
  const killed = raw.killed === undefined ? undefined : parseKilled(raw.killed, kills as number);
  if (typeof killed === 'string') return killed;
  const record = raw.record === undefined ? undefined : parseRecord(raw.record);
  if (typeof record === 'string') return record;
  if (
    searched !== undefined &&
    (!Number.isInteger(searched) ||
      (searched as number) < 0 ||
      (searched as number) > XP.maxSearched)
  )
    return `searched must be a whole number up to ${XP.maxSearched}`;
  const perf = parsePerf(raw.perf);
  const net = parseNet(raw.net);
  // Where it began and ended, for the board: kept only if well-formed, never refused.
  const spawn = typeof raw.spawn === 'string' && raw.spawn.length <= 64 ? raw.spawn : undefined;
  const at =
    Array.isArray(raw.at) &&
    raw.at.length === 3 &&
    raw.at.every((n) => typeof n === 'number' && Number.isFinite(n) && Math.abs(n) < 100_000)
      ? (raw.at.map((n: number) => Math.round(n * 10) / 10) as [number, number, number])
      : undefined;
  const death = parseDeath(raw.death);
  const shots = parseShots(raw.shots);
  const hurt = parseBody(raw.body);
  return {
    how: how as EndRaidRequest['how'],
    gear,
    seconds,
    kills: kills as number,
    ...(detail !== undefined ? { detail } : {}),
    ...(investigated !== undefined ? { investigated: investigated as string[] } : {}),
    ...(killed !== undefined ? { killed } : {}),
    ...(players !== undefined ? { players: players as number } : {}),
    ...(playerHeads !== undefined ? { playerHeads: playerHeads as number } : {}),
    ...(record !== undefined ? { record } : {}),
    ...(searched !== undefined ? { searched: searched as number } : {}),
    ...(raw.keepGear === true ? { keepGear: true } : {}),
    ...(perf ? { perf } : {}),
    ...(net ? { net } : {}),
    ...(spawn ? { spawn } : {}),
    ...(at ? { at } : {}),
    ...(death ? { death } : {}),
    ...(shots ? { shots } : {}),
    ...(hurt ? { body: hurt } : {}),
  };
}

/** How hurt they were at the end (RaidBody): kept only if well-formed, never refused. */
function parseBody(raw: unknown): RaidBody | undefined {
  if (!isObject(raw)) return undefined;
  const { hp, bleeding } = raw;
  if (
    !Array.isArray(hp) ||
    hp.length !== ZONE_COUNT ||
    !hp.every((n, zone) => typeof n === 'number' && n >= 0 && n <= HEALTH.maxHp[zone]!) ||
    !Array.isArray(bleeding) ||
    bleeding.length !== ZONE_COUNT ||
    !bleeding.every((b) => typeof b === 'boolean')
  )
    return undefined;
  return { hp: hp as number[], bleeding: bleeding as boolean[] };
}

/** A death's killing blow, for the board: kept only if well-formed, never refused. */
function parseDeath(raw: unknown): RaidDeath | undefined {
  if (typeof raw !== 'object' || raw === null) return undefined;
  const d = raw as Record<string, unknown>;
  const point = (p: unknown): [number, number, number] | undefined =>
    Array.isArray(p) &&
    p.length === 3 &&
    p.every((n) => typeof n === 'number' && Number.isFinite(n) && Math.abs(n) < 100_000)
      ? (p.map((n: number) => Math.round(n * 100) / 100) as [number, number, number])
      : undefined;
  const from = point(d.from);
  if (typeof d.by !== 'string' || d.by.length > 64 || !from) return undefined;
  const to = point(d.to);
  return { by: d.by, from, ...(to ? { to } : {}) };
}

/**
 * Counts a profile's open raid as missing in action: its gear becomes the
 * vault as it went in, and money in the vault goes into the balance (changed in place, for
 * the caller to write in the same batch).
 */
export function endAsMissing(
  db: D1Database,
  account: string,
  current: ProfileResponse,
  now: number,
) {
  current.profile.gear = keptGear(current.profile.gear, false);
  const items = loadItems();
  const out = gearWorth(items, current.profile.gear);
  const found = gearWorth(items, current.profile.gear, true);
  depositInto(current.profile, items);
  return db
    .prepare(
      `UPDATE raids SET ended_at = ?, outcome = 'mia', worth_out = ?, found_out = ?, gained = 0
       WHERE id = ? AND ended_at IS NULL AND ${AT_VERSION}`,
    )
    .bind(now, out, found, current.raid!.id, account, current.version);
}

export const raids = new Hono<AppEnv>();

/**
 * Starts a raid with the profile's gear. A raid still open that no raid server runs (its
 * result never came) is counted as missing in action first: the gear it took in is lost but
 * for the vault as it went in. One a raid server runs is not this route's
 * to end (openRaidState): refused while it may still be on, settled as our fault once lost.
 */
raids.post('/', async (c) => {
  const raw = await body(c);
  if (!isObject(raw) || typeof raw.raid !== 'string')
    return fail(c, 'bad-request', 'raid is required');
  // An offline raid (the tutorial's, TU-2) is never played on the server.
  if (!raidDef(raw.raid) || raidDef(raw.raid)!.offline)
    return fail(c, 'invalid', `no raid "${raw.raid}"`);
  if ((await closedRaids(c.env)).includes(raw.raid))
    return fail(c, 'raid-closed', 'that map is closed for now');
  const db = c.env.DB;
  const account = c.var.account;
  const current = await profileResponse(db, account);
  const { version, profile } = current;
  const now = Date.now();

  const stmts: D1PreparedStatement[] = [];
  const open = current.raid ? openRaidState(current.raid, now) : null;
  // A raid the raid server still runs is not ended by starting another (C26).
  if (open === 'on') return fail(c, 'in-raid', 'your raid is still on');
  // The menu grays a locked map out, but the client isn't trusted to.
  const minLevel = raidDef(raw.raid)!.minLevel ?? 1;
  if (levelOf(profile.xp) < minLevel)
    return fail(c, 'invalid', `that map opens at level ${minLevel}`);
  if (open === 'lost') stmts.push(endAsLost(db, account, current, now));
  if (open === 'phone') stmts.push(endAsMissing(db, account, current, now));
  stmts.push(
    playedToday(db, account, now),
    db
      .prepare(
        `INSERT INTO raids (id, account_id, raid, started_at, worth_in) SELECT ?, ?, ?, ?, ? WHERE ${AT_VERSION}`,
      )
      .bind(
        crypto.randomUUID(),
        account,
        raw.raid,
        now,
        gearWorth(loadItems(), profile.gear),
        account,
        version,
      ),
    writeProfile(db, account, version, profile, 'raid-start'),
  );
  const results = await db.batch(stmts);
  if (!results.at(-1)?.meta.changes) return fail(c, 'stale');
  return c.json(await profileResponse(db, account), 201);
});

/**
 * Calls off a raid that never got going (C18): left in the queue, or matched but never let
 * into its room. Nothing was risked, so it's as if it never started: the row goes, and the
 * gear stays. Once let into a room it can't be: that raid is on, and ends as it ends.
 */
raids.post('/:id/cancel', async (c) => {
  const db = c.env.DB;
  const account = c.var.account;
  const gone = await db
    .prepare(
      'DELETE FROM raids WHERE id = ? AND account_id = ? AND ended_at IS NULL AND room IS NULL',
    )
    .bind(c.req.param('id'), account)
    .run();
  if (!gone.meta.changes) return fail(c, 'invalid', 'that raid has started, or ended');
  return c.json(await profileResponse(db, account));
});

/**
 * Counts a raid that never reported as missing in action now, rather than when the next
 * raid starts, so the stash can be edited (session 13: the game opens on the main menu).
 * A raid already ended gets the profile as it is. Never a raid the raid server runs (C26,
 * openRaidState): that is refused as `in-raid` while it may still be on, and settled as our
 * fault, gear as it went in, once the raid server has lost it.
 */
raids.post('/:id/abandon', async (c) => {
  const db = c.env.DB;
  const account = c.var.account;
  const current = await profileResponse(db, account);
  if (current.raid?.id !== c.req.param('id')) {
    const row = await db
      .prepare('SELECT 1 FROM raids WHERE id = ? AND account_id = ?')
      .bind(c.req.param('id'), account)
      .first();
    return row ? c.json(current) : fail(c, 'not-found');
  }
  const now = Date.now();
  const open = openRaidState(current.raid, now);
  // The raid server runs it and says how it ends (C26): a page that couldn't get back in
  // doesn't. The client says the raid is still on and tries again.
  if (open === 'on') return fail(c, 'in-raid', 'your raid is still on');
  const results = await db.batch([
    open === 'lost'
      ? endAsLost(db, account, current, now)
      : endAsMissing(db, account, current, now),
    writeProfile(db, account, current.version, current.profile, 'raid-abandon'),
  ]);
  if (!results.at(-1)?.meta.changes) return fail(c, 'stale');
  return c.json(await profileResponse(db, account));
});

/** Why a result was refused: the error code and its message. */
type Refusal = [ApiErrorCode, string?];

/**
 * A result from the raid server (docs/coop.md C16): worked out from its own sim, so it's
 * trusted for what happened, and still checked as a phone's is. One that fails a check is
 * kept for the board and the raid settled as our fault, so a bug here or in the sim never
 * costs a player their gear. Called over the raid
 * Worker's service binding (index.ts RaidResults), never from outside. Null once saved
 * (or already saved, for a retry), or why not.
 */
export async function endFromServer(
  env: Env,
  account: string,
  id: string,
  raw: unknown,
): Promise<Refusal | null> {
  const end = parseEnd(raw);
  const refused = await endChecked(env, account, id, raw);
  // Taken, or a clash with another write: the raid server sends it again.
  if (!refused || refused[0] === 'stale') return refused;
  await recordRefused(env.DB, account, id, refused, raw);
  // A result found wrong is a bug of ours, not the player's doing: their raid ends as our
  // fault, gear as it went in (the user's call). One for a raid that's over or isn't there
  // has nothing left to settle.
  if (refused[0] !== 'invalid' && refused[0] !== 'bad-request') return refused;
  console.error(
    `raid ${id}: result refused (${refused[0]} ${refused[1] ?? ''}); settled as our fault`,
  );
  const seconds = typeof end === 'string' ? 0 : end.seconds;
  const fault = faultResult(account, id, seconds, `Result refused: ${refused[0]}`).end;
  return endRaid(env, account, id, fault);
}

/**
 * Ends a raid for a fault of ours (docs/coop.md C27: the raid server couldn't go on, or
 * sent a result this API found wrong). The gear stays as it went in (the profile's own,
 * untouched since the raid started) and the raid gives nothing: no finds, XP or quest
 * progress. The result's own gear is never read. Its outcome is none of those the stats
 * count, so it's no one's loss or survival.
 */
async function endAsFault(
  db: D1Database,
  account: string,
  id: string,
  raid: string,
  end: EndRaidRequest,
  result: string,
): Promise<Refusal | null> {
  console.error(`raid ${id} (${raid}) ended as our fault: ${end.detail ?? ''}`);
  const current = await profileResponse(db, account);
  const results = await db.batch([
    faultStatement(db, account, id, current, result, Date.now()),
    writeProfile(db, account, current.version, current.profile, 'raid-end'),
  ]);
  if (!results.at(-1)?.meta.changes) return ['stale'];
  return null;
}

/** The statement that ends an open raid as our fault, the profile's gear left as it is. */
function faultStatement(
  db: D1Database,
  account: string,
  id: string,
  current: Pick<ProfileResponse, 'version' | 'profile'>,
  result: string,
  now: number,
) {
  const items = loadItems();
  return db
    .prepare(
      `UPDATE raids SET ended_at = ?, outcome = 'fault', result = ?, worth_out = ?, found_out = ?, gained = 0
       WHERE id = ? AND ended_at IS NULL AND ${AT_VERSION}`,
    )
    .bind(
      now,
      result,
      gearWorth(items, current.profile.gear),
      gearWorth(items, current.profile.gear, true),
      id,
      account,
      current.version,
    );
}

/**
 * How long after it started a raid in a room may still be on (ms): its length, and this
 * much for the queue before it, the wait to start, the grace at its end and the result's
 * way here. Past that the raid server has lost it.
 */
const LOST_SLACK_MS = 10 * 60_000;

/**
 * Where an open raid stands (docs/coop.md C26). `on`: the raid server runs it and says how
 * it ends, so nothing here may end it: not an abandon, not the next raid's start. A player
 * alive in their grace, or one whose extraction is on its way, must not go missing in
 * action because a page couldn't get back in. `lost`: in a room, and long past when it
 * could still be on, with no result: our fault, settled as one. `phone`: never let into a
 * room, so no raid server will report on it.
 */
function openRaidState(
  raid: NonNullable<ProfileResponse['raid']>,
  now: number,
): 'on' | 'lost' | 'phone' {
  if (!raid.room) return 'phone';
  const length = (raidDef(raid.raid)?.duration ?? SOCIAL.longestRaidMs / 1000) * 1000;
  return now - raid.startedAt < length + LOST_SLACK_MS ? 'on' : 'lost';
}

/** The statement that settles a lost raid (openRaidState) as our fault. */
function endAsLost(db: D1Database, account: string, current: ProfileResponse, now: number) {
  const id = current.raid!.id;
  console.error(
    `raid ${id} (${current.raid!.raid}): no result from the raid server; ended as our fault`,
  );
  const result = JSON.stringify(faultResult(account, id, 0, 'Raid server never reported').end);
  return faultStatement(db, account, id, current, result, now);
}

/**
 * Keeps a result this API refused, for the admin board's errors (with the devices' own, as
 * `raid-server`): what was wrong, and the result as it came. Once a raid, however often it's
 * sent. Never throws: recording must not stand in the way of settling.
 */
async function recordRefused(
  db: D1Database,
  account: string,
  id: string,
  refused: Refusal,
  raw: unknown,
): Promise<void> {
  const why = refused[1] ?? '';
  try {
    await db
      .prepare(
        `INSERT OR IGNORE INTO client_errors (id, account_id, at, key, message, stack, screen)
         VALUES (?, (SELECT id FROM accounts WHERE id = ?), ?, ?, ?, ?, 'raid-server')`,
      )
      .bind(
        `refused:${id}`,
        account,
        Date.now(),
        `raid result refused: ${refused[0]} ${why.replace(/\d+/g, '#').slice(0, 200)}`,
        `Raid result refused (${refused[0]}): ${why}`.slice(0, 500),
        `raid ${id}\n${JSON.stringify(raw)}`.slice(0, REFUSED_KEPT),
      )
      .run();
  } catch (err) {
    console.error(`couldn't record the refused result of raid ${id}: ${String(err)}`);
  }
}

/**
 * A result held to the checks, and saved if it passes: null, or why it was refused, with
 * nothing settled or recorded. endFromServer is this and then what a refusal leads to; the
 * tests of the checks themselves call this.
 */
export async function endChecked(
  env: Env,
  account: string,
  id: string,
  raw: unknown,
): Promise<Refusal | null> {
  const end = parseEnd(raw);
  if (typeof end === 'string') return ['bad-request', end];
  return endRaid(env, account, id, end);
}

/** The most of a refused result that's kept (characters): the gear of a full kit and bag. */
const REFUSED_KEPT = 60_000;

/**
 * Ends a raid with the raid server's result: the profile's gear becomes what the player kept (everything if they
 * extracted; otherwise the vault), and the money (cash) in it goes into
 * the balance (session 13b). Quests (session 14b): markers investigated on the raid's map
 * count whatever the outcome, and quest items in the kept gear are taken, counting for an
 * active quest that wanted them. PMC XP from the kills and searches reported. Sanity limits: the kept gear is
 * well-formed and the time and kills are plausible. The same result sent again (a retry
 * whose reply was lost) gets the profile; a different one for an ended raid is raid-over.
 */
async function endRaid(
  env: Env,
  account: string,
  id: string,
  end: EndRaidRequest,
): Promise<Refusal | null> {
  const db = env.DB;
  const row = await db
    .prepare(
      'SELECT raid, started_at, ended_at, outcome, result FROM raids WHERE id = ? AND account_id = ?',
    )
    .bind(id, account)
    .first<{
      raid: string;
      started_at: number;
      ended_at: number | null;
      outcome: string;
      result: string | null;
    }>();
  if (!row) return ['not-found'];
  const result = JSON.stringify(end);
  if (row.ended_at !== null) {
    if (row.result === result) return null;
    return ['raid-over', `that raid already ended (${row.outcome})`];
  }
  // Before the checks below: a fault is never refused for what else its result says.
  if (end.how === 'fault') return endAsFault(db, account, id, row.raid, end, result);

  const duration = raidDef(row.raid)?.duration;
  if (duration !== undefined && end.seconds > duration + RAIDS.slackSeconds)
    return ['invalid', `${end.seconds} s is longer than the raid`];
  if (end.kills > RAIDS.maxKills) return ['invalid', `${end.kills} kills is too many`];
  if ((end.detail?.length ?? 0) > RAIDS.maxDetail) return ['invalid', 'detail is too long'];

  const current = await profileResponse(db, account);
  const { version, profile } = current;
  // Leaving by an extraction with needs (features/extraction.md): the phone's sim won't
  // count down without them, so a result that breaks them is refused. A paid one comes out
  // of the balance, which can't have changed since the raid started.
  const exitId = end.how === 'extracted' ? end.record?.exit?.at : undefined;
  const exitMap = raidDef(row.raid)?.map;
  const exit = exitId && exitMap ? mapExits(exitMap).find((x) => x.id === exitId) : undefined;
  if (exit?.noBackpack && end.gear.backpack)
    return ['invalid', `${exit.id} can't be left by with a backpack`];
  if (exit?.pay && profile.money < exit.pay)
    return ['invalid', `${exit.id} costs ${exit.pay}, more than the balance`];
  if (exit?.pay) profile.money -= exit.pay;
  // Keeping your gear after a death is an admin cheat: only on the dev server (see admin.ts).
  const keepAll = end.how === 'extracted' || (end.keepGear === true && env.ADMIN === '1');
  const gear = keptGear(end.gear, keepAll);
  // A lost raid brings nothing new out found in raid, the vault included: no more found
  // items of a kind than went in (profile.gear is the gear as it went in).
  if (end.how !== 'extracted') limitFoundTo(gear, profile.gear);
  // The quest pouch: no more than went in, plus what the raid put out for them if they
  // got out (quest-pouch.ts). The raid's map decides what it could have put out.
  const onMap = raidDef(row.raid)?.map;
  const spawned = onMap
    ? raidObjectives(profile, loadQuests().values(), onMap).extract.map((x) => x.item)
    : [];
  limitPouch(gear, profile.gear, spawned, end.how === 'extracted');
  restGear(gear);
  const items = loadItems();
  // A raid started before pistols left the primary slots, pockets were five slots or bags
  // had sections. The vault must come back the size it went in (no settling: that would
  // move a forged bigger vault's extra into the stash).
  // A raid started while a gun's own magazine was an item in its slot (ID-10).
  unfitOwnMagazines(gear);
  // A raid started while a gun holding its own round didn't name it.
  nameOwnRounds(gear);
  // A raid started while the vein finder's id was `ledx`.
  nameVeinFinder(gear);
  // A raid started while visors were items: the profile's migration paid for those brought.
  takeVisors(gear);
  // What the stash has no room for goes to Mail (features/mail.md).
  const spill: Item[] = [];
  settleGuns(items, gear, profile.stash, spill);
  settlePockets(items, gear, profile.stash, spill);
  settleBags(items, gear, profile.stash, spill);
  // Items that grew since; only when everything's kept anyway (see settleFits).
  if (keepAll) settleFits(items, gear, profile.stash, spill);
  // Expected only when the raid Worker ran older item content than this one; a run of
  // them with no deploy between points at a sim bug that misplaced items.
  if (spill.length)
    console.warn(
      `raid ${id} (${row.raid}): ${spill.length} item(s) had no place and went to Mail: ${spill.map((i) => i.item).join(', ')}`,
    );
  mailSpill(profile, spill, Date.now());
  const bad = checkGear(items, gear, vaultShape(profile));
  if (bad) return ['invalid', bad];
  const map = raidDef(row.raid)?.map;
  if (map)
    raidProgress(
      profile,
      loadQuests().values(),
      items,
      map,
      {
        how: end.how,
        investigated: end.investigated ?? [],
        ...(end.record ? { record: end.record } : {}),
      },
      gear,
      loadEnemies(),
    );
  // What's new and found in raid, by kind against the gear as it went in (profile.gear).
  const gained = gainedWorth(items, gear, profile.gear);
  profile.gear = gear;
  // What came out, before cash in it goes into the balance; a paid exit's fee comes off.
  const worthOut = gearWorth(items, gear) - (exit?.pay ?? 0);
  const foundOut = gearWorth(items, gear, true);
  depositInto(profile, items);
  // PMC XP (2026-11-11): from the kills and searches reported, by the shared rules.
  profile.xp += raidXp(end.how, end.seconds, end.killed ?? [], end.searched ?? 0, loadEnemies(), {
    count: end.players ?? 0,
    heads: end.playerHeads ?? 0,
  }).total;

  const results = await db.batch([
    db
      .prepare(
        `UPDATE raids SET ended_at = ?, outcome = ?, result = ?, worth_out = ?, found_out = ?, gained = ?
         WHERE id = ? AND ended_at IS NULL AND ${AT_VERSION}`,
      )
      .bind(Date.now(), end.how, result, worthOut, foundOut, gained, id, account, version),
    writeProfile(db, account, version, profile, 'raid-end'),
  ]);
  if (!results.at(-1)?.meta.changes) return ['stale'];
  return null;
}
