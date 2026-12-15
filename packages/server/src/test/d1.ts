import { readFileSync, readdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import type { Env } from '../env';
import { LIMITS } from '../limits';

/*
 * A stand-in for D1 over node:sqlite (D1 is SQLite too), covering what the server uses:
 * prepare, bind, first, all, run and batch (in one transaction, like D1's). The schema
 * comes from migrations/, as `wrangler d1 migrations apply` would build it.
 */

type Value = null | number | string;

class Statement {
  constructor(
    private readonly db: DatabaseSync,
    readonly sql: string,
    private readonly params: Value[] = [],
  ) {}

  bind(...params: Value[]) {
    return new Statement(this.db, this.sql, params);
  }

  async first<T>(): Promise<T | null> {
    return (this.db.prepare(this.sql).get(...this.params) as T | undefined) ?? null;
  }

  async all<T>() {
    return { success: true, results: this.rows() as T[], meta: { changes: 0 } };
  }

  async run() {
    return this.exec();
  }

  rows() {
    return this.db.prepare(this.sql).all(...this.params);
  }

  exec() {
    if (/^\s*(SELECT|WITH)\b|\bRETURNING\b/i.test(this.sql))
      return { success: true, results: this.rows(), meta: { changes: 0 } };
    const r = this.db.prepare(this.sql).run(...this.params);
    return { success: true, results: [], meta: { changes: Number(r.changes) } };
  }
}

const MIGRATIONS = new URL('../../migrations/', import.meta.url);

export function createTestDb(): D1Database {
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON');
  for (const name of readdirSync(MIGRATIONS).sort()) {
    db.exec(readFileSync(new URL(name, MIGRATIONS), 'utf8'));
  }
  const d1 = {
    prepare: (sql: string) => new Statement(db, sql),
    batch: async (stmts: Statement[]) => {
      db.exec('BEGIN');
      try {
        const out = stmts.map((s) => s.exec());
        db.exec('COMMIT');
        return out;
      } catch (err) {
        db.exec('ROLLBACK');
        throw err;
      }
    },
  };
  return d1 as unknown as D1Database;
}

/** A raid namespace for tests that never reach the raid server: any use of it fails. */
const noRaids = new Proxy({} as DurableObjectNamespace, {
  get: () => {
    throw new Error('this test reached the raid server');
  },
});

export function testEnv(
  raids: DurableObjectNamespace = noRaids,
  queues: DurableObjectNamespace = noRaids,
): Env {
  return {
    DB: createTestDb(),
    RAIDS: raids,
    QUEUES: queues,
    SIGNUPS: fakeLimit(LIMITS.SIGNUPS),
    LOGINS: fakeLimit(LIMITS.LOGINS),
    WRITES: fakeLimit(LIMITS.WRITES),
  };
}

/** Cloudflare's rate limiting, as one location counts it: a fixed window per key. */
export function fakeLimit({ limit, period }: { limit: number; period: number }): RateLimit {
  const windows = new Map<string, { start: number; n: number }>();
  return {
    limit: ({ key }) => {
      const now = Date.now();
      let w = windows.get(key);
      if (!w || now - w.start >= period * 1000) windows.set(key, (w = { start: now, n: 0 }));
      w.n++;
      return Promise.resolve({ success: w.n <= limit });
    },
  };
}
