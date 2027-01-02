import { Hono, type Context } from 'hono';
import {
  levelOf,
  underLevel,
  wornGear,
  SOCIAL,
  type Activity,
  type Device,
  type Friend,
  type FriendRequest,
  type FriendsResponse,
  type Party,
  type PartyInvite,
  type PartyLook,
  type PartyLooksResponse,
  type PartyMember,
  type PartyResponse,
} from '@mes/shared';
import type { AppEnv } from './auth';
import { raidDef } from './content';
import { body, fail, isObject } from './errors';
import { parseProfile, playedToday } from './profiles';
import { regionOf } from './raid-rooms';
import { closedRaids } from './raid-switches';

/*
 * Friends, presence and the party (docs/coop.md, C1–C3). Plain routes over D1: the menu
 * says it's there every SOCIAL.heartbeatMs and picks up the party and invites in the
 * reply, so nothing here needs a live connection.
 */

type Db = D1Database;

const DEVICES = new Set<string>(['phone', 'pc']);

/** Letters and digits without look-alikes, matching SOCIAL.code. */
const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

function newCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  return Array.from(bytes, (b) => CODE_CHARS[b % CODE_CHARS.length]).join('');
}

function device(v: unknown): Device | null {
  return typeof v === 'string' && DEVICES.has(v) ? (v as Device) : null;
}

// Friends

interface FriendRow {
  id: string;
  from_account: string;
  created_at: number;
  accepted_at: number | null;
  other: string;
  username: string;
  seen_at: number;
  device: string | null;
  in_party: number | null;
  /** Their open raid: its raid id, and its room once they're let into one. */
  raid: string | null;
  room: string | null;
  started_at: number | null;
}

/** A raid's result can come this long after its timer ends before it counts as lost. */
export const LATE_MS = 2 * 60_000;

/**
 * Whether an open raid is still being played: its own length, and LATE_MS for the result.
 * The friends list and the admin board both ask here, so they can't disagree.
 */
export function raidRunning(raid: string, startedAt: number, now: number): boolean {
  return now < startedAt + (raidDef(raid)?.duration ?? 0) * 1000 + LATE_MS;
}

/** What a friend is doing now: the friends list and the menu's counts both ask here. */
function activityOf(
  f: { seen_at: number; raid: string | null; started_at: number | null },
  now: number,
): Activity {
  if (f.raid !== null && raidRunning(f.raid, f.started_at!, now)) return 'raid';
  return now - f.seen_at <= SOCIAL.onlineMs ? 'menu' : 'offline';
}

export async function friendsResponse(db: Db, me: string): Promise<FriendsResponse> {
  const now = Date.now();
  const { results } = await db
    .prepare(
      `SELECT f.id, f.from_account, f.created_at, f.accepted_at, a.id AS other, a.username,
         a.seen_at, a.device,
         (SELECT 1 FROM party_members p WHERE p.account_id = a.id) AS in_party,
         r.raid, r.room, r.started_at
       FROM friends f
       JOIN accounts a ON a.id = CASE WHEN f.from_account = ? THEN f.to_account
         ELSE f.from_account END
       LEFT JOIN raids r ON r.account_id = a.id AND r.ended_at IS NULL AND r.started_at > ?
       WHERE f.from_account = ? OR f.to_account = ?
       ORDER BY a.username COLLATE NOCASE`,
    )
    .bind(me, now - SOCIAL.longestRaidMs - LATE_MS, me, me)
    .all<FriendRow>();
  const out: FriendsResponse = { friends: [], incoming: [], outgoing: [] };
  for (const r of results) {
    if (r.accepted_at === null) {
      const req: FriendRequest = {
        id: r.id,
        account: r.other,
        username: r.username,
        at: r.created_at,
      };
      (r.from_account === me ? out.outgoing : out.incoming).push(req);
      continue;
    }
    const activity = activityOf(r, now);
    const raid = activity === 'raid' ? r.raid : null;
    const friend: Friend = {
      id: r.other,
      username: r.username,
      activity,
      // The room's id stays here: watching goes through the server, which looks it up.
      raid: raid ? { raid, started: r.room !== null } : null,
      device: device(r.device),
      inParty: !!r.in_party,
    };
    out.friends.push(friend);
  }
  return out;
}

async function friendCount(db: Db, account: string): Promise<number> {
  const row = await db
    .prepare(
      `SELECT count(*) AS n FROM friends
       WHERE accepted_at IS NOT NULL AND (from_account = ? OR to_account = ?)`,
    )
    .bind(account, account)
    .first<{ n: number }>();
  return row?.n ?? 0;
}

async function areFriends(db: Db, a: string, b: string): Promise<boolean> {
  const row = await db
    .prepare(
      `SELECT 1 FROM friends WHERE accepted_at IS NOT NULL
       AND ((from_account = ? AND to_account = ?) OR (from_account = ? AND to_account = ?))`,
    )
    .bind(a, b, b, a)
    .first();
  return !!row;
}

/** Accepts a request to me, if both still have room for a friend. Null, or why not. */
async function accept(db: Db, me: string, id: string, from: string): Promise<string | null> {
  if ((await friendCount(db, me)) >= SOCIAL.maxFriends)
    return `you have ${SOCIAL.maxFriends} friends already`;
  if ((await friendCount(db, from)) >= SOCIAL.maxFriends)
    return `they have ${SOCIAL.maxFriends} friends already`;
  await db
    .prepare('UPDATE friends SET accepted_at = ? WHERE id = ? AND to_account = ?')
    .bind(Date.now(), id, me)
    .run();
  return null;
}

export const friends = new Hono<AppEnv>();

friends.get('/', async (c) => c.json(await friendsResponse(c.env.DB, c.var.account)));

/** Asks someone by username; if they've already asked you, accepts theirs. */
friends.post('/requests', async (c) => {
  const raw = await body(c);
  if (!isObject(raw) || typeof raw.username !== 'string')
    return fail(c, 'bad-request', 'username is required');
  const db = c.env.DB;
  const me = c.var.account;
  const them = await db
    .prepare('SELECT id FROM accounts WHERE username = ?')
    .bind(raw.username)
    .first<{ id: string }>();
  if (!them) return fail(c, 'not-found', 'no one has that username');
  if (them.id === me) return fail(c, 'invalid', "you can't add yourself");
  const existing = await db
    .prepare(
      `SELECT id, from_account, accepted_at FROM friends
       WHERE (from_account = ? AND to_account = ?) OR (from_account = ? AND to_account = ?)`,
    )
    .bind(me, them.id, them.id, me)
    .first<{ id: string; from_account: string; accepted_at: number | null }>();
  if (existing?.accepted_at) return fail(c, 'invalid', "you're friends already");
  if (existing && existing.from_account === them.id) {
    const why = await accept(db, me, existing.id, them.id);
    if (why) return fail(c, 'invalid', why);
  } else if (!existing) {
    if ((await friendCount(db, me)) >= SOCIAL.maxFriends)
      return fail(c, 'invalid', `you have ${SOCIAL.maxFriends} friends already`);
    const out = await db
      .prepare('SELECT count(*) AS n FROM friends WHERE from_account = ? AND accepted_at IS NULL')
      .bind(me)
      .first<{ n: number }>();
    if ((out?.n ?? 0) >= SOCIAL.maxOutgoing)
      return fail(c, 'invalid', `you have ${SOCIAL.maxOutgoing} requests waiting already`);
    try {
      await db
        .prepare(
          'INSERT INTO friends (id, from_account, to_account, created_at) VALUES (?, ?, ?, ?)',
        )
        .bind(crypto.randomUUID(), me, them.id, Date.now())
        .run();
    } catch (err) {
      // Both asking each other at once: the second loses on the pair index.
      if (!String(err).includes('UNIQUE')) throw err;
    }
  }
  return c.json(await friendsResponse(db, me));
});

friends.post('/requests/:id/accept', async (c) => {
  const db = c.env.DB;
  const me = c.var.account;
  const req = await db
    .prepare(
      'SELECT from_account FROM friends WHERE id = ? AND to_account = ? AND accepted_at IS NULL',
    )
    .bind(c.req.param('id'), me)
    .first<{ from_account: string }>();
  if (!req) return fail(c, 'not-found', 'that request has gone');
  const why = await accept(db, me, c.req.param('id'), req.from_account);
  if (why) return fail(c, 'invalid', why);
  return c.json(await friendsResponse(db, me));
});

/** Declines a request to you, or takes back one you sent. */
friends.post('/requests/:id/decline', async (c) => {
  const db = c.env.DB;
  const me = c.var.account;
  await db
    .prepare(
      `DELETE FROM friends WHERE id = ? AND accepted_at IS NULL
       AND (from_account = ? OR to_account = ?)`,
    )
    .bind(c.req.param('id'), me, me)
    .run();
  return c.json(await friendsResponse(db, me));
});

friends.delete('/:account', async (c) => {
  const db = c.env.DB;
  const me = c.var.account;
  const them = c.req.param('account');
  await db
    .prepare(
      `DELETE FROM friends WHERE accepted_at IS NOT NULL
       AND ((from_account = ? AND to_account = ?) OR (from_account = ? AND to_account = ?))`,
    )
    .bind(me, them, them, me)
    .run();
  return c.json(await friendsResponse(db, me));
});

// The party

interface PartyRow {
  id: string;
  code: string;
  leader: string;
  raid: string | null;
  started_at: number | null;
  session: string | null;
  /** When I joined it. */
  joined_at: number;
}

async function partyOf(db: Db, me: string): Promise<PartyRow | null> {
  return db
    .prepare(
      `SELECT p.id, p.code, p.leader, p.raid, p.started_at, p.session, m.joined_at
       FROM party_members m
       JOIN parties p ON p.id = m.party_id WHERE m.account_id = ?`,
    )
    .bind(me)
    .first<PartyRow>();
}

/**
 * A short tag that changes with a member's stored gear (FNV-1a over its JSON), so the lobby
 * refetches their look only when it changes. Packed items count too: a refetch then is
 * cheap and rare.
 */
export function lookRev(gear: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < gear.length; i++) {
    h ^= gear.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36);
}

async function memberCount(db: Db, party: string): Promise<number> {
  const row = await db
    .prepare('SELECT count(*) AS n FROM party_members WHERE party_id = ?')
    .bind(party)
    .first<{ n: number }>();
  return row?.n ?? 0;
}

export async function partyResponse(
  db: Db,
  me: string,
): Promise<Omit<PartyResponse, 'closedRaids'>> {
  const now = Date.now();
  const row = await partyOf(db, me);
  let party: Party | null = null;
  if (row) {
    const { results } = await db
      .prepare(
        `SELECT a.id, a.username, a.seen_at, a.device, m.ready,
           json_extract(p.data, '$.xp') AS xp, json_extract(p.data, '$.gear') AS gear
         FROM party_members m
         JOIN accounts a ON a.id = m.account_id
         LEFT JOIN profiles p ON p.account_id = a.id
         WHERE m.party_id = ? ORDER BY m.joined_at`,
      )
      .bind(row.id)
      .all<{
        id: string;
        username: string;
        seen_at: number;
        device: string | null;
        ready: number;
        xp: number | null;
        gear: string | null;
      }>();
    const members: PartyMember[] = results.map((m) => ({
      id: m.id,
      username: m.username,
      ready: !!m.ready,
      device: device(m.device),
      online: m.id === me || now - m.seen_at <= SOCIAL.onlineMs,
      level: levelOf(m.xp ?? 0),
      look: m.gear ? lookRev(m.gear) : '',
    }));
    // The leader first; the rest in the order they joined.
    members.sort((a, b) => Number(b.id === row.leader) - Number(a.id === row.leader));
    // Not for a member who has played it already (C21): back from dying, a reload mustn't
    // send them in again.
    const played =
      row.started_at &&
      (await db
        .prepare(
          `SELECT 1 FROM raids WHERE account_id = ? AND started_at >= ?
             AND (ended_at IS NOT NULL OR room IS NOT NULL)`,
        )
        .bind(me, row.started_at)
        .first());
    // Nor for one who joined after it started: they never said they were ready for it.
    const start =
      row.started_at &&
      row.session &&
      row.raid &&
      row.joined_at <= row.started_at &&
      now - row.started_at < SOCIAL.startMs &&
      !played
        ? { session: row.session, raid: row.raid, at: row.started_at }
        : null;
    party = { id: row.id, code: row.code, leader: row.leader, raid: row.raid, members, start };
  }
  const { results } = await db
    .prepare(
      `SELECT i.id, i.from_account, a.username, i.created_at,
         (SELECT count(*) FROM party_members m WHERE m.party_id = i.party_id) AS size
       FROM party_invites i JOIN accounts a ON a.id = i.from_account
       WHERE i.to_account = ? AND i.created_at > ? AND i.party_id IS NOT ?
       ORDER BY i.created_at DESC`,
    )
    .bind(me, now - SOCIAL.inviteMs, row?.id ?? null)
    .all<{
      id: string;
      from_account: string;
      username: string;
      created_at: number;
      size: number;
    }>();
  const invites: PartyInvite[] = results.map((i) => ({
    id: i.id,
    from: i.from_account,
    username: i.username,
    size: i.size,
    at: i.created_at,
  }));
  const { results: friends } = await db
    .prepare(
      `SELECT f.accepted_at, f.to_account, a.seen_at, r.raid, r.started_at,
         (SELECT party_id FROM party_members m WHERE m.account_id = a.id) AS party
       FROM friends f
       JOIN accounts a ON a.id = CASE WHEN f.from_account = ? THEN f.to_account
         ELSE f.from_account END
       LEFT JOIN raids r ON r.account_id = a.id AND r.ended_at IS NULL AND r.started_at > ?
       WHERE f.from_account = ? OR f.to_account = ?`,
    )
    .bind(me, now - SOCIAL.longestRaidMs - LATE_MS, me, me)
    .all<{
      accepted_at: number | null;
      to_account: string;
      seen_at: number;
      raid: string | null;
      started_at: number | null;
      party: string | null;
    }>();
  const mine = friends.filter((f) => f.accepted_at !== null);
  return {
    party,
    invites,
    friendCount: mine.length,
    friendsOnline: mine.filter((f) => activityOf(f, now) !== 'offline').length,
    friendsFree: mine.filter((f) => activityOf(f, now) === 'menu' && (!row || f.party !== row.id))
      .length,
    friendRequests: friends.filter((f) => f.accepted_at === null && f.to_account === me).length,
  };
}

/** Makes a party with me leading, if I'm not in one. Its id. */
async function ensureParty(db: Db, me: string): Promise<string> {
  const row = await partyOf(db, me);
  if (row) return row.id;
  const id = crypto.randomUUID();
  const now = Date.now();
  for (;;) {
    try {
      await db.batch([
        db
          .prepare('INSERT INTO parties (id, code, leader, created_at) VALUES (?, ?, ?, ?)')
          .bind(id, newCode(), me, now),
        db
          .prepare('INSERT INTO party_members (account_id, party_id, joined_at) VALUES (?, ?, ?)')
          .bind(me, id, now),
      ]);
      return id;
    } catch (err) {
      // A code already taken (one in 31^8): try another.
      if (!String(err).includes('parties.code')) throw err;
    }
  }
}

/**
 * Takes me out of my party, if any. The earliest to join after me leads if I did; a party
 * left empty is deleted (with its invites).
 */
async function leaveParty(db: Db, me: string): Promise<void> {
  const row = await partyOf(db, me);
  if (!row) return;
  await db.prepare('DELETE FROM party_members WHERE account_id = ?').bind(me).run();
  await settleLeft(db, me, row);
}

/** After I've left a party: passes on its lead if I had it, or deletes it if it's empty. */
async function settleLeft(db: Db, me: string, row: PartyRow): Promise<void> {
  const next = await db
    .prepare('SELECT account_id FROM party_members WHERE party_id = ? ORDER BY joined_at LIMIT 1')
    .bind(row.id)
    .first<{ account_id: string }>();
  if (!next) await db.prepare('DELETE FROM parties WHERE id = ?').bind(row.id).run();
  else if (row.leader === me)
    await db
      .prepare('UPDATE parties SET leader = ? WHERE id = ?')
      .bind(next.account_id, row.id)
      .run();
}

/**
 * Takes out of my party everyone in it, me too, who has been away longer than SOCIAL.awayMs:
 * not on the menu, not joined since, no raid ended since and none open that could still be
 * running. Run before the heartbeat marks me seen, so coming back after hours leaves me on my own.
 */
async function dropAway(db: Db, me: string): Promise<void> {
  const row = await partyOf(db, me);
  if (!row) return;
  const now = Date.now();
  const since = now - SOCIAL.awayMs;
  const { results } = await db
    .prepare(
      `SELECT m.account_id FROM party_members m JOIN accounts a ON a.id = m.account_id
       WHERE m.party_id = ? AND a.seen_at < ? AND m.joined_at < ? AND NOT EXISTS (
         SELECT 1 FROM raids r WHERE r.account_id = m.account_id
           AND (r.ended_at > ? OR (r.ended_at IS NULL AND r.started_at > ?)))`,
    )
    .bind(row.id, since, since, since, since - SOCIAL.longestRaidMs)
    .all<{ account_id: string }>();
  for (const r of results) await leaveParty(db, r.account_id);
}

/** Puts me in a party (leaving mine), if it has room. Null, or why not. */
async function joinParty(db: Db, me: string, party: string): Promise<string | null> {
  const mine = await partyOf(db, me);
  if (mine?.id === party) return null;
  if ((await memberCount(db, party)) >= SOCIAL.maxParty)
    return `that party is full (${SOCIAL.maxParty})`;
  // Only while it still has room: two joining at once both read a party one short of full,
  // and a party over its size is an unfair side in a raid. Replacing my row leaves my old
  // party in the same step, so losing the race for the last place leaves me where I was.
  const [joined] = await db.batch([
    db
      .prepare(
        `INSERT OR REPLACE INTO party_members (account_id, party_id, joined_at)
         SELECT ?, ?, ? WHERE (SELECT count(*) FROM party_members WHERE party_id = ?) < ?`,
      )
      .bind(me, party, Date.now(), party, SOCIAL.maxParty),
    db.prepare('DELETE FROM party_invites WHERE party_id = ? AND to_account = ?').bind(party, me),
  ]);
  if (!joined?.meta.changes) return `that party is full (${SOCIAL.maxParty})`;
  if (mine) await settleLeft(db, me, mine);
  return null;
}

const reply = async (c: Context<AppEnv>) => {
  const [party, closed] = await Promise.all([
    partyResponse(c.env.DB, c.var.account),
    closedRaids(c.env),
  ]);
  return c.json<PartyResponse>({ ...party, closedRaids: closed });
};

export const party = new Hono<AppEnv>();

party.get('/', async (c) => {
  await dropAway(c.env.DB, c.var.account);
  return reply(c);
});

/** How your party's members look: their gear with nothing packed (wornGear). */
party.get('/looks', async (c) => {
  const db = c.env.DB;
  const row = await partyOf(db, c.var.account);
  if (!row) return c.json<PartyLooksResponse>({ looks: [] });
  const { results } = await db
    .prepare(
      `SELECT m.account_id AS id, p.data, json_extract(p.data, '$.gear') AS raw
       FROM party_members m
       JOIN profiles p ON p.account_id = m.account_id WHERE m.party_id = ?`,
    )
    .bind(row.id)
    .all<{ id: string; data: string; raw: string | null }>();
  const looks: PartyLook[] = [];
  for (const r of results) {
    if (!r.raw) continue;
    let gear;
    try {
      gear = wornGear(parseProfile(r.data).gear);
    } catch {
      continue; // A profile that won't load: they show as the stand-in.
    }
    // Tagged from the same text as the heartbeat's, so the two agree.
    looks.push({ id: r.id, look: lookRev(r.raw), gear });
  }
  return c.json<PartyLooksResponse>({ looks });
});

/** Makes a party with you leading (for its invite link), or replies with yours. */
party.post('/', async (c) => {
  await ensureParty(c.env.DB, c.var.account);
  return reply(c);
});

party.post('/invites', async (c) => {
  const raw = await body(c);
  if (!isObject(raw) || typeof raw.friend !== 'string')
    return fail(c, 'bad-request', 'friend is required');
  const db = c.env.DB;
  const me = c.var.account;
  const friend = raw.friend;
  if (!(await areFriends(db, me, friend))) return fail(c, 'invalid', 'you can only invite friends');
  const id = await ensureParty(db, me);
  const theirs = await partyOf(db, friend);
  if (theirs?.id === id) return fail(c, 'invalid', "they're in your party already");
  if ((await memberCount(db, id)) >= SOCIAL.maxParty)
    return fail(c, 'invalid', `your party is full (${SOCIAL.maxParty})`);
  // Asking again starts its 5 minutes over.
  await db
    .prepare(
      `INSERT INTO party_invites (id, party_id, from_account, to_account, created_at)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT (party_id, to_account) DO UPDATE SET
         from_account = excluded.from_account, created_at = excluded.created_at`,
    )
    .bind(crypto.randomUUID(), id, me, friend, Date.now())
    .run();
  return reply(c);
});

party.post('/invites/:id/accept', async (c) => {
  const db = c.env.DB;
  const me = c.var.account;
  const invite = await db
    .prepare(
      'SELECT party_id FROM party_invites WHERE id = ? AND to_account = ? AND created_at > ?',
    )
    .bind(c.req.param('id'), me, Date.now() - SOCIAL.inviteMs)
    .first<{ party_id: string }>();
  if (!invite) return fail(c, 'not-found', 'that invite has run out');
  const why = await joinParty(db, me, invite.party_id);
  if (why) return fail(c, 'invalid', why);
  return reply(c);
});

party.post('/invites/:id/decline', async (c) => {
  await c.env.DB.prepare('DELETE FROM party_invites WHERE id = ? AND to_account = ?')
    .bind(c.req.param('id'), c.var.account)
    .run();
  return reply(c);
});

/** Joins by the invite link's code: anyone with the link, friend or not. */
party.post('/join', async (c) => {
  const raw = await body(c);
  if (!isObject(raw) || typeof raw.code !== 'string' || !SOCIAL.code.test(raw.code.toUpperCase()))
    return fail(c, 'bad-request', 'a party code is 8 letters and digits');
  const db = c.env.DB;
  const row = await db
    .prepare('SELECT id FROM parties WHERE code = ?')
    .bind(raw.code.toUpperCase())
    .first<{ id: string }>();
  if (!row) return fail(c, 'not-found', 'that party has broken up');
  const why = await joinParty(db, c.var.account, row.id);
  if (why) return fail(c, 'invalid', why);
  return reply(c);
});

party.post('/leave', async (c) => {
  await leaveParty(c.env.DB, c.var.account);
  return reply(c);
});

party.post('/kick', async (c) => {
  const raw = await body(c);
  if (!isObject(raw) || typeof raw.account !== 'string')
    return fail(c, 'bad-request', 'account is required');
  const db = c.env.DB;
  const me = c.var.account;
  const row = await partyOf(db, me);
  if (!row || row.leader !== me) return fail(c, 'invalid', 'only the leader can remove someone');
  if (raw.account === me) return fail(c, 'invalid', 'leave the party instead');
  await db
    .prepare('DELETE FROM party_members WHERE account_id = ? AND party_id = ?')
    .bind(raw.account, row.id)
    .run();
  return reply(c);
});

party.post('/ready', async (c) => {
  const raw = await body(c);
  if (!isObject(raw) || typeof raw.ready !== 'boolean')
    return fail(c, 'bad-request', 'ready is true or false');
  if (raw.ready && (await inRaid(c.env.DB, [c.var.account])).length)
    return fail(c, 'invalid', "you're in a raid");
  await c.env.DB.prepare('UPDATE party_members SET ready = ? WHERE account_id = ?')
    .bind(raw.ready ? 1 : 0, c.var.account)
    .run();
  return reply(c);
});

/**
 * Which of these accounts are in a raid that could still be running (C21). A party never
 * starts round one: a leader back from dying mustn't pull a member out of theirs.
 */
async function inRaid(db: Db, accounts: string[]): Promise<string[]> {
  if (!accounts.length) return [];
  const { results } = await db
    .prepare(
      `SELECT DISTINCT account_id FROM raids WHERE ended_at IS NULL AND started_at > ?
         AND account_id IN (${accounts.map(() => '?').join(', ')})`,
    )
    .bind(Date.now() - SOCIAL.longestRaidMs, ...accounts)
    .all<{ account_id: string }>();
  return results.map((r) => r.account_id);
}

/** The leader picks the raid. Everyone's ready stands through a change of pick (the user's call). */
party.post('/raid', async (c) => {
  const raw = await body(c);
  if (!isObject(raw) || typeof raw.raid !== 'string')
    return fail(c, 'bad-request', 'raid is required');
  if (!raidDef(raw.raid)) return fail(c, 'not-found', 'no such raid');
  const db = c.env.DB;
  const me = c.var.account;
  const row = await partyOf(db, me);
  if (!row || row.leader !== me) return fail(c, 'invalid', 'only the leader picks the raid');
  if (row.raid !== raw.raid) {
    await db.prepare('UPDATE parties SET raid = ? WHERE id = ?').bind(raw.raid, row.id).run();
  }
  return reply(c);
});

/** The menu is showing: you're online, on this device. Replies with the party and invites. */
export const presence = new Hono<AppEnv>();

presence.post('/', async (c) => {
  const raw = await body(c);
  const d = isObject(raw) ? device(raw.device) : null;
  if (!d) return fail(c, 'bad-request', 'device is phone or pc');
  await dropAway(c.env.DB, c.var.account);
  const now = Date.now();
  await c.env.DB.batch([
    c.env.DB.prepare('UPDATE accounts SET seen_at = ?, device = ? WHERE id = ?').bind(
      now,
      d,
      c.var.account,
    ),
    playedToday(c.env.DB, c.var.account, now),
  ]);
  return reply(c);
});

/**
 * The leader starts the party's raid (C5): everyone online and ready, the raid picked.
 * Everyone's ready is cleared for next time, and each member's menu sees `start` on its
 * next heartbeat and joins the party's room on the raid server.
 */
party.post('/start', async (c) => {
  const db = c.env.DB;
  const me = c.var.account;
  const { party: p } = await partyResponse(db, me);
  if (!p || p.leader !== me) return fail(c, 'invalid', 'only the leader starts the raid');
  if (p.members.length < 2) return fail(c, 'invalid', 'a party raid needs two or more');
  if (!p.raid) return fail(c, 'invalid', 'pick a raid first');
  if ((await closedRaids(c.env)).includes(p.raid))
    return fail(c, 'raid-closed', 'that map is closed for now');
  const busy = new Set(
    await inRaid(
      db,
      p.members.map((m) => m.id),
    ),
  );
  if (busy.size) {
    const who = p.members.filter((m) => busy.has(m.id)).map((m) => m.username);
    return fail(c, 'invalid', `${who.join(', ')} ${who.length > 1 ? 'are' : 'is'} still in a raid`);
  }
  const waiting = p.members.filter((m) => m.id !== me && (!m.online || !m.ready));
  if (waiting.length)
    return fail(c, 'invalid', `waiting for ${waiting.map((m) => m.username).join(', ')}`);
  // A locked map (minLevel, 2026-11-11) needs every member at its level, not just the leader.
  const minLevel = raidDef(p.raid)?.minLevel ?? 1;
  const low = underLevel(p.members, minLevel);
  if (low) return fail(c, 'invalid', low);
  await db.batch([
    db
      // Its region is the leader's: every member queues there (C18).
      .prepare('UPDATE parties SET started_at = ?, session = ?, region = ? WHERE id = ?')
      .bind(Date.now(), crypto.randomUUID(), regionOf(c.req.raw), p.id),
    db.prepare('UPDATE party_members SET ready = 0 WHERE party_id = ?').bind(p.id),
  ]);
  return reply(c);
});
