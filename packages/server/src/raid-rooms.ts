import { Hono } from 'hono';
import { SOCIAL, raidObjectives, type RaidJoiner } from '@mes/shared';
import type { AppEnv } from './auth';
import { loadQuests, raidDef } from './content';
import { fail } from './errors';
import { profileResponse } from './profiles';

/*
 * The way into a raid on the raid server (docs/coop.md C14). The player's sockets come
 * here, signed in; this checks they belong in the room, reads what they bring from the
 * database (never from the client), admits them to the room's Durable Object in the raid
 * Worker, and forwards the socket there with their account.
 *
 * A room is a party's raid (party:<session>, from its start) or a lone player's
 * (solo:<raid id>, from POST /raids). Matchmaking replaces both (C18).
 */

/** The raid Worker's room, as the API calls it (packages/raid's RaidRoom). */
interface RaidRoomStub {
  admit(
    joiner: RaidJoiner,
    setup: { raid: string; map: string; seconds: number; expected: number },
  ): Promise<string | null>;
  fetch(req: Request): Promise<Response>;
}

/** Where a raid's object is made, from the first player's continent, until queues place it (C18). */
const HINTS: Record<string, DurableObjectLocationHint> = {
  NA: 'enam',
  SA: 'sam',
  EU: 'weur',
  AF: 'afr',
  AS: 'apac',
  OC: 'oc',
};

export const raidRooms = new Hono<AppEnv>();

raidRooms.get('/:room', async (c) => {
  if (c.req.header('Upgrade') !== 'websocket') return fail(c, 'bad-request', 'websocket only');
  const db = c.env.DB;
  const account = c.var.account;
  const room = c.req.param('room');
  const current = await profileResponse(db, account);
  // Their gear went in with POST /raids: no open raid, nothing to bring.
  if (!current.raid) return fail(c, 'invalid', 'start the raid first');
  const def = raidDef(current.raid.raid);
  if (!def || def.offline) return fail(c, 'invalid', 'that raid runs on the phone');
  let expected = 1;
  const [kind, id] = room.split(':');
  if (kind === 'solo') {
    if (id !== current.raid.id) return fail(c, 'not-found');
  } else if (kind === 'party' && id) {
    const party = await db
      .prepare(
        `SELECT p.raid, p.started_at,
           (SELECT COUNT(*) FROM party_members WHERE party_id = p.id) AS n
         FROM parties p JOIN party_members m ON m.party_id = p.id
         WHERE p.session = ? AND m.account_id = ?`,
      )
      .bind(id, account)
      .first<{ raid: string; started_at: number; n: number }>();
    if (!party || party.raid !== current.raid.raid) return fail(c, 'not-found');
    if (Date.now() - party.started_at > SOCIAL.startMs) return fail(c, 'raid-over');
    expected = party.n;
  } else return fail(c, 'not-found');

  const { profile, username } = current;
  const joiner: RaidJoiner = {
    account,
    name: username,
    gear: profile.gear,
    objectives: {
      ...raidObjectives(profile, loadQuests().values(), def.map),
      balance: profile.money,
    },
    group: room,
  };
  const continent = (c.req.raw.cf as { continent?: string } | undefined)?.continent;
  const hint = continent ? HINTS[continent] : undefined;
  const ns = c.env.RAIDS;
  const stub = ns.get(
    ns.idFromName(room),
    hint ? { locationHint: hint } : {},
  ) as unknown as RaidRoomStub;
  const refused = await stub.admit(joiner, {
    raid: def.id,
    map: def.map,
    seconds: def.duration,
    expected,
  });
  if (refused) return fail(c, 'raid-over', refused);
  const headers = new Headers(c.req.raw.headers);
  headers.set('X-Mes-Account', account);
  return stub.fetch(new Request(c.req.raw, { headers }));
});
