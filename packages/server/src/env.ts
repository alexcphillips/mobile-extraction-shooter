/** The Worker's bindings (wrangler.jsonc) and secrets. */
export interface Env {
  DB: D1Database;
  /** The raid server's rooms (packages/raid, docs/coop.md C14): its own Worker. */
  RAIDS: DurableObjectNamespace;
  /** The matchmaking queues (C18), one per region and raid, in the same Worker. */
  QUEUES: DurableObjectNamespace;
  /** "1" on the dev server only (`wrangler dev --var`): turns on the admin routes. */
  ADMIN?: string;
  /**
   * Comma-separated usernames that are admins in the live game (2026-11-09, a secret:
   * `wrangler secret put ADMIN_USERS`). It only shows them admin UI (the stats overlay);
   * the admin routes and cheats still need ADMIN. On the dev server everyone is an admin.
   */
  ADMIN_USERS?: string;
  /** Sign-ups per IP (T2, limits.ts): Cloudflare's rate limiting, counted per location. */
  SIGNUPS: RateLimit;
  /** Logins per IP (T2). */
  LOGINS: RateLimit;
  /** Requests that change something, per account (T2). */
  WRITES: RateLimit;
}
