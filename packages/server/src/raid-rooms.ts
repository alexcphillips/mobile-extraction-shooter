import { Hono, type Context } from 'hono';
import { SOCIAL, raidObjectives, type RaidCheats, type RaidJoiner } from '@mes/shared';
import type { AppEnv } from './auth';
import { loadQuests, mapSpawns, raidDef } from './content';
import { fail } from './errors';
import { profileResponse } from './profiles';

/*
 * The ways into a raid on the raid server: the queue (C18), then the room it matched the
 * player to (C14). Both take the player's sockets here, signed in. The queue route works out
 * their group (their party, if it started this raid; otherwise just them) and region, and
 * forwards the socket to the queue for that region and raid. The room route reads what they
 * bring from the database (never from the client), admits them to the room, which checks
 * they were matched to it, and forwards the socket with their account.
 */

/** The raid Worker's room, as the API calls it (packages/raid's RaidRoom). */
interface RaidRoomStub {
  admit(joiner: RaidJoiner, raid: string): Promise<string | null>;
  fetch(req: Request): Promise<Response>;
}

/** What a queue is told of the raid its players wait for (packages/raid queue.ts QueueSetup). */
interface QueueSetup {
  raid: string;
  map: string;
  seconds: number;
  /** The queue's wait (ms), set on the dev server only so local raids start at once. */
  waitMs?: number;
  spawns: number;
  hint: DurableObjectLocationHint | null;
}

/** The queue's wait on the dev server (ADMIN): long enough for a second local tab to join. */
const DEV_QUEUE_MS = 1_000;

/** Where a queue's raids are made, from a player's continent; none (anywhere) if unknown. */
const HINTS: Record<string, DurableObjectLocationHint> = {
  NA: 'enam',
  SA: 'sam',
  EU: 'weur',
  AF: 'afr',
  AS: 'apac',
  OC: 'oc',
};

/** The region a request comes from, as a location hint, or null. */
export function regionOf(req: Request): DurableObjectLocationHint | null {
  const continent = (req.cf as { continent?: string } | undefined)?.continent;
  return (continent && HINTS[continent]) || null;
}

/** The cheats a room socket's `?cheats=` names (the dev build's admin page), else none. */
const CHEAT_KEYS = [
  'infiniteHealth',
  'infiniteAmmo',
  'peaceful',
  'infiniteConsumables',
  'fast',
  'keepGear',
  'noEnemies',
  'atExtract',
  'lootAtFeet',
  'shortRaid',
] as const satisfies readonly (keyof RaidCheats)[];

/**
 * The admin cheats a player asked for, read only on the dev server (ADMIN): a deployed
 * Worker never has it, so there they're ignored. Null if none is on.
 */
export function readCheats(
  adminEnv: string | undefined,
  raw: string | undefined,
): RaidCheats | null {
  if (adminEnv !== '1' || !raw) return null;
  const on = new Set(raw.split(','));
  const cheats = Object.fromEntries(CHEAT_KEYS.map((k) => [k, on.has(k)])) as unknown as RaidCheats;
  return Object.values(cheats).some(Boolean) ? cheats : null;
}

/**
 * The request as the raid Worker gets it. Every X-Mes header is the API's own: any the
 * client sent is dropped first, so no one can name their own account, group or watch.
 */
/**
 * The client's fingerprint of the shared code, for the room to hold against its own (C30).
 * Always sent on a deployed Worker, empty if the client named none, so an old client that
 * sends nothing is refused too. Left out on the dev server, where client and raid server
 * are rebuilt as the code changes and would rarely agree.
 */
const buildOf = (c: Context<AppEnv>): Record<string, string> =>
  c.env.ADMIN === '1' ? {} : { 'X-Mes-Build': (c.req.query('build') ?? '').slice(0, 40) };

const forward = (req: Request, headers: Record<string, string>): Request => {
  const h = new Headers(req.headers);
  for (const k of [...h.keys()]) if (k.toLowerCase().startsWith('x-mes-')) h.delete(k);
  for (const [k, v] of Object.entries(headers)) h.set(k, v);
  return new Request(req, { headers: h });
};

export const raidQueue = new Hono<AppEnv>();

raidQueue.get('/', async (c) => {
  if (c.req.header('Upgrade') !== 'websocket') return fail(c, 'bad-request', 'websocket only');
  const db = c.env.DB;
  const account = c.var.account;
  const current = await profileResponse(db, account);
  if (!current.raid) return fail(c, 'invalid', 'start the raid first');
  // Matched and let into a room already: back to that, not the queue.
  if (current.raid.room) return fail(c, 'invalid', 'that raid has started');
  const def = raidDef(current.raid.raid);
  if (!def || def.offline) return fail(c, 'invalid', 'that raid runs on the phone');
  // Their party's raid, started by its leader: those in it then queue together. One who
  // joined since isn't part of it, nor waited for.
  const party = await db
    .prepare(
      `SELECT p.session, p.raid, p.started_at, p.region, m.joined_at,
         (SELECT COUNT(*) FROM party_members
          WHERE party_id = p.id AND joined_at <= p.started_at) AS n
       FROM parties p JOIN party_members m ON m.party_id = p.id WHERE m.account_id = ?`,
    )
    .bind(account)
    .first<{
      session: string | null;
      raid: string | null;
      started_at: number | null;
      region: string | null;
      joined_at: number;
      n: number;
    }>();
  // A member back from the party's raid (dead, say) who queues again goes alone (C21):
  // the start is for each member's first raid after it.
  const since =
    party?.started_at &&
    (await db
      .prepare('SELECT 1 FROM raids WHERE account_id = ? AND id != ? AND started_at >= ?')
      .bind(account, current.raid.id, party.started_at)
      .first());
  const together =
    party?.session &&
    party.raid === def.id &&
    party.started_at &&
    party.joined_at <= party.started_at &&
    Date.now() - party.started_at < SOCIAL.startMs &&
    party.n > 1 &&
    !since;
  const group = together ? `party:${party.session}` : `solo:${current.raid.id}`;
  const size = together ? party.n : 1;
  const hint = together
    ? ((party.region as DurableObjectLocationHint | null) ?? null)
    : regionOf(c.req.raw);
  const setup: QueueSetup = {
    raid: def.id,
    map: def.map,
    seconds: def.duration,
    spawns: mapSpawns(def.map),
    hint,
    ...(c.env.ADMIN ? { waitMs: DEV_QUEUE_MS } : {}),
  };
  const ns = c.env.QUEUES;
  const stub = ns.get(ns.idFromName(`${hint ?? 'any'}:${def.id}`));
  return stub.fetch(
    forward(c.req.raw, {
      'X-Mes-Account': account,
      'X-Mes-Group': group,
      'X-Mes-Size': String(size),
      'X-Mes-Queue': JSON.stringify(setup),
    }),
  );
});

export const raidRooms = new Hono<AppEnv>();

/**
 * A watcher's socket to a room (docs/coop.md, Phase 7). The API says who is asking, their
 * party now and whom they asked for; the room, which knows who was matched to it on which
 * side, decides (shared net/watch.ts) and tells the socket why not.
 */
async function watch(c: Context<AppEnv>, room: string, target: string | null): Promise<Response> {
  const account = c.var.account;
  const { results } = await c.env.DB.prepare(
    `SELECT account_id FROM party_members WHERE party_id =
       (SELECT party_id FROM party_members WHERE account_id = ?)`,
  )
    .bind(account)
    .all<{ account_id: string }>();
  const ns = c.env.RAIDS;
  const stub = ns.get(ns.idFromName(room)) as unknown as RaidRoomStub;
  return stub.fetch(
    forward(c.req.raw, {
      'X-Mes-Account': account,
      'X-Mes-Watch': JSON.stringify({ target, party: results.map((r) => r.account_id) }),
      ...buildOf(c),
    }),
  );
}

/** Watch a friend from the menu: an accepted friend, in a raid that has a room. */
raidRooms.get('/friend/:friend/watch', async (c) => {
  if (c.req.header('Upgrade') !== 'websocket') return fail(c, 'bad-request', 'websocket only');
  const db = c.env.DB;
  const me = c.var.account;
  const friend = c.req.param('friend');
  const friends = await db
    .prepare(
      `SELECT 1 FROM friends WHERE accepted_at IS NOT NULL
         AND ((from_account = ? AND to_account = ?) OR (from_account = ? AND to_account = ?))`,
    )
    .bind(me, friend, friend, me)
    .first();
  if (!friends) return fail(c, 'not-found');
  const raid = await db
    .prepare(
      `SELECT room FROM raids WHERE account_id = ? AND ended_at IS NULL AND room IS NOT NULL
         AND started_at > ?`,
    )
    .bind(friend, Date.now() - SOCIAL.longestRaidMs)
    .first<{ room: string }>();
  if (!raid) return fail(c, 'invalid', "they aren't in a raid");
  return watch(c, raid.room, friend);
});

/** Watch what's left of your own party, from the raid you're out of: only a room you were let into. */
raidRooms.get('/:room/watch', async (c) => {
  if (c.req.header('Upgrade') !== 'websocket') return fail(c, 'bad-request', 'websocket only');
  const room = c.req.param('room');
  const mine = await c.env.DB.prepare('SELECT 1 FROM raids WHERE account_id = ? AND room = ?')
    .bind(c.var.account, room)
    .first();
  if (!mine) return fail(c, 'not-found');
  return watch(c, room, null);
});

raidRooms.get('/:room', async (c) => {
  if (c.req.header('Upgrade') !== 'websocket') return fail(c, 'bad-request', 'websocket only');
  const db = c.env.DB;
  const account = c.var.account;
  const room = c.req.param('room');
  if (!room.startsWith('match:')) return fail(c, 'not-found');
  const current = await profileResponse(db, account);
  // Their gear went in with POST /raids: no open raid, nothing to bring.
  if (!current.raid) return fail(c, 'invalid', 'start the raid first');
  const def = raidDef(current.raid.raid);
  if (!def || def.offline) return fail(c, 'invalid', 'that raid runs on the phone');
  // Back after a reload: only to the room it was let into.
  if (current.raid.room && current.raid.room !== room) return fail(c, 'not-found');
  const { profile, username } = current;
  const joiner: RaidJoiner = {
    account,
    raid: current.raid.id,
    name: username,
    gear: profile.gear,
    objectives: {
      ...raidObjectives(profile, loadQuests().values(), def.map),
      balance: profile.money,
    },
    // The room sets it from its match: each group at its own spawn.
    group: '',
  };
  const cheats = readCheats(c.env.ADMIN, c.req.query('cheats'));
  if (cheats) joiner.cheats = cheats;
  const ns = c.env.RAIDS;
  const stub = ns.get(ns.idFromName(room)) as unknown as RaidRoomStub;
  // The room says whether they were matched to it.
  const refused = await stub.admit(joiner, def.id);
  if (refused) return fail(c, refused === 'not-yours' ? 'not-found' : 'raid-over', refused);
  // Its room, for a reload to go back to; its result comes from the raid server (C16).
  await db
    .prepare(
      'UPDATE raids SET on_server = 1, room = ? WHERE id = ? AND account_id = ? AND ended_at IS NULL',
    )
    .bind(room, current.raid.id, account)
    .run();
  return stub.fetch(forward(c.req.raw, { 'X-Mes-Account': account, ...buildOf(c) }));
});
