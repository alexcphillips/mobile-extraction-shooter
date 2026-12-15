import type { Context } from 'hono';
import type { Env } from './env';

/*
 * Limits on abuse (docs/coop.md T2). Cloudflare's rate limiting binding: nothing stored,
 * so a flood spends no D1 writes, counted per Cloudflare location and approximate, which
 * holds one flooder (one location) back. The numbers here must match wrangler.jsonc's
 * ratelimits (limits.test.ts checks), whose periods can only be 10 or 60 seconds. A flood
 * of requests is the edge rule's (docs/features/profile-and-server.md): the Worker's quota
 * counts every request that reaches it, refused or not.
 */
export const LIMITS = {
  /** Sign-ups per IP a minute: phones on cellular share IPs, so not one. */
  SIGNUPS: { limit: 5, period: 60 },
  /** Logins per IP a minute, wrong or right: wrong passwords also lock the account. */
  LOGINS: { limit: 20, period: 60 },
  /** Changes per account a minute: the stash saves at most about one a second. */
  WRITES: { limit: 120, period: 60 },
} as const satisfies Record<'SIGNUPS' | 'LOGINS' | 'WRITES', { limit: number; period: 10 | 60 }>;

export type LimitName = keyof typeof LIMITS;

/** The caller's IP as Cloudflare saw it; "local" off Cloudflare (dev, tests). */
export function ipOf(c: Context): string {
  return c.req.header('cf-connecting-ip') ?? 'local';
}

/** Whether one more under that limit is allowed, for that key. */
export async function allowed(env: Env, name: LimitName, key: string): Promise<boolean> {
  return (await env[name].limit({ key })).success;
}
