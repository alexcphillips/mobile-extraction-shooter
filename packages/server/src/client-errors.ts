import { Hono } from 'hono';
import type { ClientErrorReport } from '@mes/shared';
import type { AppEnv } from './auth';
import { body, fail, isObject } from './errors';

/*
 * Errors caught on players' devices (client errors.ts), kept for the admin board's
 * Engagement page. Signed in only, so each is a player's and a flood is one player's. Never
 * an error back to the game for a report it can't keep: reporting must not break anything.
 */

export const CLIENT_ERRORS = {
  /** Reports kept from one player in an hour; more are dropped. */
  perHour: 30,
  message: 500,
  stack: 4000,
  /** Reports older than this go, when a new one comes. */
  keepDays: 60,
} as const;

/**
 * What groups the same error: its message without numbers, and the first line of its stack
 * that names a place, without the build's hash or line numbers.
 */
export function errorKey(message: string, stack?: string): string {
  const where =
    stack
      ?.split('\n')
      .map((l) => l.trim())
      .find((l) => /\.(js|ts|tsx)\b/.test(l) || /^at /.test(l)) ?? '';
  const plain = (s: string): string =>
    s
      .replace(/https?:\/\/[^\s)]+\/([^/\s)]+?)(-[A-Za-z0-9_]{6,})?\.(js|ts|tsx)/g, '$1.$3')
      .replace(/:\d+(:\d+)?/g, '')
      .replace(/\d+/g, '#');
  return `${plain(message).slice(0, 200)} @ ${plain(where).slice(0, 200)}`;
}

function parseReport(raw: unknown): ClientErrorReport | null {
  if (!isObject(raw)) return null;
  const { message, stack, device, version, screen } = raw;
  if (typeof message !== 'string' || !message) return null;
  if (stack !== undefined && typeof stack !== 'string') return null;
  if (device !== 'phone' && device !== 'pc') return null;
  if (typeof version !== 'string' || typeof screen !== 'string') return null;
  return {
    message: message.slice(0, CLIENT_ERRORS.message),
    ...(stack ? { stack: stack.slice(0, CLIENT_ERRORS.stack) } : {}),
    device,
    version: version.slice(0, 40),
    screen: screen.slice(0, 40),
  };
}

export const clientErrors = new Hono<AppEnv>();

clientErrors.post('/', async (c) => {
  const report = parseReport(await body(c));
  if (!report) return fail(c, 'bad-request', 'message, device, version and screen are required');
  const db = c.env.DB;
  const account = c.var.account;
  const now = Date.now();
  await db.batch([
    db
      .prepare(
        `INSERT INTO client_errors (id, account_id, at, key, message, stack, device, version, screen)
         SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?
         WHERE (SELECT count(*) FROM client_errors WHERE account_id = ? AND at > ?) < ?`,
      )
      .bind(
        crypto.randomUUID(),
        account,
        now,
        errorKey(report.message, report.stack),
        report.message,
        report.stack ?? null,
        report.device,
        report.version,
        report.screen,
        account,
        now - 3_600_000,
        CLIENT_ERRORS.perHour,
      ),
    db
      .prepare('DELETE FROM client_errors WHERE at < ?')
      .bind(now - CLIENT_ERRORS.keepDays * 86_400_000),
  ]);
  return c.body(null, 204);
});
