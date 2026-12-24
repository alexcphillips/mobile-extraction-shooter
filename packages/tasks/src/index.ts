// The task board's Worker. Everything is kept and decided by one Durable Object, so page
// requests and the Mac's syncs never interleave. Who may do what is in auth.ts: the page
// itself is served to anyone (it holds nothing), the owner's requests (/api/*) need a
// passkey session, and the Mac's (/sync*) need its key.
import { DurableObject } from 'cloudflare:workers';
import page from './board.html';
import { armSetup, begin, login, logout, register, signedIn, syncOk, type Store } from './auth';
import { EMPTY, cleanOp, labelOf, withOps, type Op, type Snapshot } from './queue';

export interface Env {
  QUEUE: DurableObjectNamespace<TaskQueue>;
  /** The key the Mac syncs with (`wrangler secret put SYNC_KEY`). */
  SYNC_KEY?: string;
}

const MAX_OPS = 200;
const MAX_BODY = 1_500_000;

const json = (body: unknown, status = 200, cookie?: string): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      ...(cookie ? { 'set-cookie': cookie } : {}),
    },
  });

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    if (req.method !== 'GET' && req.method !== 'POST') return json({ error: 'not found' }, 404);
    if (Number(req.headers.get('content-length') ?? 0) > MAX_BODY) return json({ error: 'too large' }, 413);
    if (req.method === 'GET' && new URL(req.url).pathname === '/')
      return new Response(page, {
        headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' },
      });
    return env.QUEUE.get(env.QUEUE.idFromName('queue')).fetch(req);
  },
} satisfies ExportedHandler<Env>;

interface Notice {
  at: number;
  text: string;
}

export class TaskQueue extends DurableObject<Env> {
  /** What the page draws: the Mac's last picture with the waiting requests over it. */
  private async view(): Promise<unknown> {
    const [snapshot, ops, seen, notices] = await Promise.all([
      this.ctx.storage.get<Snapshot>('snapshot'),
      this.ctx.storage.get<Op[]>('ops'),
      this.ctx.storage.get<number>('seen'),
      this.ctx.storage.get<Notice[]>('notices'),
    ]);
    const waiting = ops ?? [];
    return {
      ...withOps(snapshot ?? EMPTY, waiting),
      mac: {
        seen: seen ?? null,
        now: Date.now(),
        waiting: waiting.map((op) => ({ id: op.id, at: op.at, label: labelOf(op) })),
        notices: notices ?? [],
      },
    };
  }

  override async fetch(req: Request): Promise<Response> {
    const url = new URL(req.url);
    const path = url.pathname;
    const now = Date.now();
    const store: Store = {
      get: (key) => this.ctx.storage.get(key),
      put: (key, value) => this.ctx.storage.put(key, value),
    };
    const mac = path.startsWith('/sync');
    if (mac && !(await syncOk(req, this.env.SYNC_KEY))) return json({ error: 'not allowed' }, 403);

    let body: Record<string, unknown> = {};
    if (req.method === 'POST') {
      // A change from a browser must come from the page itself, as on the Mac's own board.
      if (
        !mac &&
        (req.headers.get('origin') !== url.origin ||
          !(req.headers.get('content-type') ?? '').startsWith('application/json'))
      )
        return json({ error: 'only the board itself may change tasks' }, 403);
      try {
        body = (await req.json()) as Record<string, unknown>;
      } catch {
        return json({ error: 'not JSON' }, 400);
      }
    }

    if (req.method === 'POST' && path.startsWith('/auth/')) {
      if (path === '/auth/options') {
        const options = await begin(store, body.setup, url.hostname, now);
        return json(options, 'error' in options ? 403 : 200);
      }
      if (path === '/auth/logout') return json({}, 200, await logout(store, req, now));
      const done =
        path === '/auth/register'
          ? await register(store, body, url.origin, now)
          : path === '/auth/login'
            ? await login(store, body, url.origin, url.hostname, now)
            : { error: 'not found' };
      return 'error' in done ? json(done, 403) : json({}, 200, done.cookie);
    }
    if (!mac && !(await signedIn(store, req, now))) return json({ error: 'signed out' }, 401);

    if (req.method === 'GET') return path === '/api/state' ? json(await this.view()) : json({ error: 'not found' }, 404);
    if (path === '/sync/setup') {
      const error = await armSetup(store, body, now);
      return error ? json({ error }, 400) : json({});
    }
    const ops = (await this.ctx.storage.get<Op[]>('ops')) ?? [];

    if (path === '/sync') {
      // The Mac reports the requests it has applied (with what went wrong, if anything)
      // and its new picture, and takes the requests made since.
      const applied = Array.isArray(body.applied) ? (body.applied as { id: string; error?: string | null }[]) : [];
      const done = new Set(applied.map((a) => a.id));
      const left = ops.filter((op) => !done.has(op.id));
      const failed = applied.filter((a) => a.error);
      if (failed.length) {
        const notices = (await this.ctx.storage.get<Notice[]>('notices')) ?? [];
        for (const f of failed) {
          const op = ops.find((o) => o.id === f.id);
          notices.push({ at: Date.now(), text: `${op ? labelOf(op) : 'a request'}: ${String(f.error)}` });
        }
        await this.ctx.storage.put('notices', notices.slice(-5));
      }
      if (left.length !== ops.length) await this.ctx.storage.put('ops', left);
      if (body.snapshot) await this.ctx.storage.put('snapshot', body.snapshot as Snapshot);
      await this.ctx.storage.put('seen', Date.now());
      return json({ ops: left });
    }

    const type = path.replace('/api/', '');
    if (type === 'cancel') {
      await this.ctx.storage.put('ops', ops.filter((op) => op.id !== body.id));
      return json(await this.view());
    }
    if (type === 'dismiss') {
      await this.ctx.storage.put('notices', []);
      return json(await this.view());
    }
    const clean = cleanOp(type, body);
    if ('error' in clean) return json({ error: clean.error }, clean.error === 'not found' ? 404 : 400);
    if (ops.length >= MAX_OPS) return json({ error: 'too much is waiting for the Mac already' }, 429);
    // One run request at a time, and one of the awake switch: a second press replaces the first.
    const replaces = type === 'run' || type === 'stop' ? ['run', 'stop'] : type === 'awake' ? ['awake'] : [];
    const kept = ops.filter((op) => !replaces.includes(op.type));
    kept.push({ id: crypto.randomUUID(), at: Date.now(), type: type as Op['type'], args: clean.args });
    await this.ctx.storage.put('ops', kept);
    return json(await this.view());
  }
}
