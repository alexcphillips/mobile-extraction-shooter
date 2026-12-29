import type { ApiError, Profile, ProfileResponse } from '@mes/shared';
import { questDef } from '../content';
import type { Env } from '../env';
import { STATUS } from '../errors';
import { app } from '../index';
import { profileResponse } from '../profiles';
import { endChecked } from '../raids';

let nextIp = 1;

/** A signed-in (or not) client for tests: requests to the app with a cookie jar of one. */
export class TestClient {
  cookie = '';
  /** Its own IP, as each player has (the sign-up and login limits count by IP, T2). */
  ip = `10.0.${(nextIp >> 8) & 255}.${nextIp++ & 255}`;

  constructor(
    readonly env: Env,
    readonly origin = 'http://localhost',
  ) {}

  async request(method: string, path: string, json?: unknown) {
    // A raid's result comes from the raid server (C16, C17): sent as it sends it.
    const end = method === 'POST' && /^\/raids\/([^/]+)\/end$/.exec(path);
    if (end) return this.endFromServer(decodeURIComponent(end[1]!), json);
    const headers: Record<string, string> = {};
    headers['cf-connecting-ip'] = this.ip;
    if (this.cookie) headers.cookie = this.cookie;
    if (json !== undefined) headers['content-type'] = 'application/json';
    const res = await app.request(
      `${this.origin}/api${path}`,
      { method, headers, ...(json !== undefined ? { body: JSON.stringify(json) } : {}) },
      this.env,
    );
    const set = res.headers.get('set-cookie');
    if (set) {
      const pair = set.split(';')[0]!;
      this.cookie = /Max-Age=0\b/i.test(set) || pair.endsWith('=') ? '' : pair;
    }
    return res;
  }

  /** A request that should succeed: the profile it replies with. */
  async ok(method: string, path: string, json?: unknown): Promise<ProfileResponse> {
    const res = await this.request(method, path, json);
    if (!res.ok) throw new Error(`${method} ${path}: ${res.status} ${await res.text()}`);
    return res.json<ProfileResponse>();
  }

  /**
   * A raid's result as the raid server sends it, held to the checks and answered as a route
   * would (endChecked): a refusal comes back as one, for the tests of the checks. What a
   * refusal then leads to (endFromServer: kept for the board, the raid settled as our
   * fault) is tested by calling that.
   */
  private async endFromServer(raid: string, json: unknown): Promise<Response> {
    const row = await this.env.DB.prepare('SELECT account_id FROM raids WHERE id = ?')
      .bind(raid)
      .first<{ account_id: string }>();
    if (!row) return Response.json({ error: 'not-found' }, { status: STATUS['not-found'] });
    const refused = await endChecked(this.env, row.account_id, raid, json);
    if (refused)
      return Response.json(
        refused[1] ? { error: refused[0], message: refused[1] } : { error: refused[0] },
        { status: STATUS[refused[0]] },
      );
    return Response.json(await profileResponse(this.env.DB, row.account_id));
  }

  /** A request that should fail: its status and error. */
  async fails(method: string, path: string, json?: unknown) {
    const res = await this.request(method, path, json);
    if (res.ok) throw new Error(`${method} ${path} succeeded`);
    return { status: res.status, ...(await res.json<ApiError>()) };
  }

  /** Sets the (only) account's money, straight in the database. */
  setMoney(money: number) {
    return this.editProfile((p) => (p.money = money));
  }

  /** Changes the (only) account's stored profile, straight in the database. */
  async editProfile(fn: (p: Profile) => void) {
    const db = this.env.DB;
    const row = await db.prepare('SELECT data FROM profiles').first<{ data: string }>();
    const p = JSON.parse(row!.data) as Profile;
    fn(p);
    await db.prepare('UPDATE profiles SET data = ?').bind(JSON.stringify(p)).run();
  }

  /**
   * Marks every quest that comes before this one done, straight in the database, so a test
   * can accept it whatever the quests' order is in content.
   */
  finishQuestsBefore(id: string) {
    const before = new Set<string>();
    const add = (q: string): void => {
      for (const r of questDef(q)?.requires ?? []) {
        if (before.has(r)) continue;
        before.add(r);
        add(r);
      }
    };
    add(id);
    return this.editProfile((p) => {
      for (const q of before) p.quests[q] = { status: 'done' };
    });
  }

  register(username = 'ana', password = 'hunter22') {
    return this.ok('POST', '/register', { username, password });
  }
}
