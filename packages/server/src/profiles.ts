import { Hono } from 'hono';
import { withAdmin } from './admin-users';
import {
  PROFILE_FORMAT,
  checkProfile,
  itemGained,
  stateGained,
  loadContent,
  overRepaired,
  loadSettings,
  restGear,
  sameHangar,
  sameQuests,
  sameStanding,
  settleBags,
  settleFits,
  mailSpill,
  type Item,
  settleGuns,
  settleHangarSpace,
  settlePockets,
  type Profile,
  type ProfileResponse,
  shopperSeed,
} from '@mes/shared';
import type { AppEnv } from './auth';
import { loadItems } from './content';
import { profileWorth } from './worth';
import { body, fail, isObject } from './errors';

/**
 * A stored profile, loaded through its format's migrations, with any pistol moved out of
 * a primary slot, the vault and stash pages given their Hangar levels' sizes (H4), old 4×1 pockets split into slots, bags given their defs' shapes and items that
 * grew re-fitted (all need the items, so they aren't format migrations). What the stash has
 * no room for goes to Mail. That Mail, and the migrations', is dated `at`: pass the stored
 * row's updated_at, so every read until the next write builds the same messages (PUT
 * refuses a profile whose Mail differs from the stored one's).
 */
export function parseProfile(data: string, at = Date.now()): Profile {
  const p = loadContent(PROFILE_FORMAT, JSON.parse(data), 'profile', at);
  const items = loadItems();
  const spill: Item[] = [];
  settleGuns(items, p.gear, p.stash, spill);
  settleHangarSpace(items, p, spill);
  settlePockets(items, p.gear, p.stash, spill);
  settleBags(items, p.gear, p.stash, spill);
  settleFits(items, p.gear, p.stash, spill);
  mailSpill(p, spill, at);
  return p;
}

/** An account's profile, its version and its open raid, as the API sends them. */
export async function profileResponse(db: D1Database, account: string): Promise<ProfileResponse> {
  const [row, raid] = await Promise.all([
    db
      .prepare(
        'SELECT a.username, a.settings, a.settings_at, p.version, p.data, p.updated_at FROM profiles p JOIN accounts a ON a.id = p.account_id WHERE p.account_id = ?',
      )
      .bind(account)
      .first<{
        username: string;
        settings: string | null;
        settings_at: number;
        version: number;
        data: string;
        updated_at: number | null;
      }>(),
    db
      .prepare(
        'SELECT id, raid, started_at, room FROM raids WHERE account_id = ? AND ended_at IS NULL',
      )
      .bind(account)
      .first<{ id: string; raid: string; started_at: number; room: string | null }>(),
  ]);
  if (!row) throw new Error(`account ${account} has no profile`);
  return {
    username: row.username,
    version: row.version,
    profile: parseProfile(row.data, row.updated_at ?? Date.now()),
    raid: raid
      ? {
          id: raid.id,
          raid: raid.raid,
          startedAt: raid.started_at,
          ...(raid.room ? { room: raid.room } : {}),
        }
      : null,
    settings: row.settings
      ? { settings: loadSettings(JSON.parse(row.settings)), at: row.settings_at }
      : null,
    shopper: shopperSeed(account),
    now: Date.now(),
  };
}

/**
 * The statement that writes a profile if it's still at version, bumping it. Run it last
 * in a batch, and check meta.changes: 0 means someone else wrote first (stale).
 */
/**
 * Why a profile is written, stored with it so the database's triggers can say what a change
 * in money or XP came from (migrations/0008_insights.sql). Every UPDATE of profiles sets it.
 */
export type Why =
  | 'stash'
  | 'vendor-sell'
  | 'vendor-buy'
  | 'quest-accept'
  | 'quest-hand-over'
  | 'quest-complete'
  | 'hangar'
  | 'market-list'
  | 'market-buy'
  | 'market-collect'
  | 'market-order'
  | 'market-fill'
  | 'mail'
  | 'raid-start'
  | 'raid-abandon'
  | 'raid-end'
  | 'board'
  | 'cheat'
  | 'wipe';

export function writeProfile(
  db: D1Database,
  account: string,
  version: number,
  p: Profile,
  why: Why,
) {
  return (
    db
      .prepare(
        'UPDATE profiles SET version = version + 1, data = ?, updated_at = ?, why = ?, worth = ? WHERE account_id = ? AND version = ?',
      )
      // Its worth with it, for the money board (features/leaderboards.md).
      .bind(JSON.stringify(p), Date.now(), why, profileWorth(loadItems(), p), account, version)
  );
}

/** Notes that a player played today (UTC), for the board's return rates. */
export function playedToday(db: D1Database, account: string, now = Date.now()) {
  return db
    .prepare('INSERT OR IGNORE INTO active_days (account_id, day) VALUES (?, ?)')
    .bind(account, Math.floor(now / 86_400_000));
}

/** A SQL condition, true while the account's profile is still at a version (2 binds). */
export const AT_VERSION = '(SELECT version FROM profiles WHERE account_id = ?) = ?';

/**
 * Who writes each field of a profile. The stash save takes `stash` fields from the phone
 * and every other from the stored profile, so a field is the server's unless it's named
 * the stash's here: a new one fails the typecheck until it's given a side.
 */
const WRITTEN_BY: Record<keyof Profile, 'stash' | 'server'> = {
  formatVersion: 'server',
  money: 'server',
  xp: 'server',
  stash: 'stash',
  gear: 'stash',
  quests: 'server',
  vendors: 'server',
  hangar: 'server',
  turnedIn: 'server',
  mail: 'server',
};

/**
 * The profile a stash save writes: the stored one, with only the stash's fields taken from
 * what the phone sent. The checks before it refuse a save that tried to change more, so
 * the phone hears of it; this is what makes sure it can't, whatever they miss.
 */
export function stashSaved(stored: Profile, sent: Profile): Profile {
  const out = { ...stored } as Record<string, unknown>;
  for (const [k, by] of Object.entries(WRITTEN_BY)) {
    if (by !== 'stash') continue;
    const v = (sent as unknown as Record<string, unknown>)[k];
    if (v === undefined) delete out[k];
    else out[k] = v;
  }
  return out as unknown as Profile;
}

export const profiles = new Hono<AppEnv>();

profiles.get('/', async (c) =>
  c.json(withAdmin(c.env, await profileResponse(c.env.DB, c.var.account))),
);

/**
 * Saves a profile edited between raids (session 13's stash). Sanity limits: well-formed,
 * the same money (only vendors change it, on the server), no item there's more of than
 * before, none found in raid or with uses left that it didn't have (T1), no armor mended
 * by more than repair kits spent (13b), and the same quests (14). Refused while the gear is in a raid. On the dev server, freeRepairs (the infinite
 * consumables cheat) lets armor mend without kits spending points.
 */
profiles.put('/', async (c) => {
  const raw = await body(c);
  if (!isObject(raw) || typeof raw.version !== 'number')
    return fail(c, 'bad-request', 'version and profile are required');
  let next: Profile;
  try {
    next = loadContent(PROFILE_FORMAT, raw.profile, 'profile');
  } catch (err) {
    return fail(c, 'bad-request', String(err));
  }
  const db = c.env.DB;
  const account = c.var.account;
  const current = await profileResponse(db, account);
  if (current.raid) return fail(c, 'in-raid');
  if (current.version !== raw.version) return fail(c, 'stale');
  const items = loadItems();
  const bad = checkProfile(items, next);
  if (bad) return fail(c, 'invalid', bad);
  if (next.money !== current.profile.money)
    return fail(c, 'invalid', 'money only changes through vendors');
  if (next.stash.length !== current.profile.stash.length)
    return fail(c, 'invalid', 'stash pages only come with Stash module levels');
  if (!sameQuests(current.profile, next))
    return fail(c, 'invalid', 'quests only change through the quest routes');
  if (JSON.stringify(next.gear.quest ?? []) !== JSON.stringify(current.profile.gear.quest ?? []))
    return fail(c, 'invalid', 'quest items only change through raids and quests');
  if (next.xp !== current.profile.xp)
    return fail(c, 'invalid', 'XP only changes through raids and quests');
  if (!sameStanding(current.profile, next))
    return fail(c, 'invalid', 'standing with vendors only changes through buying and quests');
  if (!sameHangar(current.profile, next))
    return fail(c, 'invalid', 'the Hangar only changes through its upgrade and turn-in routes');
  if (JSON.stringify(next.mail ?? []) !== JSON.stringify(current.profile.mail ?? []))
    return fail(c, 'invalid', 'mail only changes through the mail routes');
  const gained = itemGained(items, current.profile, next);
  if (gained) return fail(c, 'invalid', `more "${gained}" than before`);
  const better = stateGained(items, current.profile, next);
  if (better) return fail(c, 'invalid', better);
  // Free repairs are an admin cheat: only on the dev server (see admin.ts).
  const freeRepairs = raw.freeRepairs === true && c.env.ADMIN === '1';
  if (!freeRepairs && overRepaired(items, current.profile, next))
    return fail(c, 'invalid', 'armor mended by more than repair kits spent');

  restGear(next.gear);
  const saved = stashSaved(current.profile, next);
  const res = await writeProfile(db, account, raw.version, saved, 'stash').run();
  if (!res.meta.changes) return fail(c, 'stale');
  return c.json(await profileResponse(db, account));
});

/** The most a settings document may be, as JSON. */
const MAX_SETTINGS = 16_000;

export const settingsRoute = new Hono<AppEnv>();

/**
 * Saves the settings if they're newer than the stored ones (by when they were changed),
 * so an old device coming online doesn't undo a newer change. Unknown or bad fields fall
 * back to their defaults, as on the client.
 */
settingsRoute.put('/', async (c) => {
  const raw = await body(c);
  if (!isObject(raw) || typeof raw.at !== 'number' || !Number.isFinite(raw.at))
    return fail(c, 'bad-request', 'settings and at are required');
  const json = JSON.stringify(loadSettings(raw.settings));
  if (json.length > MAX_SETTINGS) return fail(c, 'invalid', 'settings are too big');
  await c.env.DB.prepare(
    'UPDATE accounts SET settings = ?, settings_at = ? WHERE id = ? AND settings_at < ?',
  )
    .bind(json, raw.at, c.var.account, raw.at)
    .run();
  return c.body(null, 204);
});
