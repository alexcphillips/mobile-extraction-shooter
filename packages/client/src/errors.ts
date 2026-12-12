import type { ClientErrorReport } from '@mes/shared';
import { deviceKind } from './social';

/*
 * Reports uncaught errors and rejected promises to the server, for the admin board's
 * Engagement page (server client-errors.ts). Each error once a session, a few in all, and
 * never anything back: a report that can't be sent (signed out, offline) is dropped.
 */

const MAX_A_SESSION = 10;
const sent = new Set<string>();

/** Where in the game the player is, said with each report: set as screens change. */
export const errorScreen = { current: 'menu' };

/** The build: the hash in the main script's file name once built, else "dev". */
function build(): string {
  const src = document.querySelector<HTMLScriptElement>(
    'script[type="module"][src*="/assets/"]',
  )?.src;
  return /\/assets\/([^/]+?)\.js/.exec(src ?? '')?.[1] ?? 'dev';
}

export function reportError(err: unknown): void {
  if (sent.size >= MAX_A_SESSION) return;
  const e = err instanceof Error ? err : null;
  const message = (e ? `${e.name}: ${e.message}` : String(err)).slice(0, 500);
  if (!message || sent.has(message)) return;
  sent.add(message);
  const report: ClientErrorReport = {
    message,
    ...(e?.stack ? { stack: e.stack.slice(0, 4000) } : {}),
    device: deviceKind(),
    version: build(),
    screen: errorScreen.current,
  };
  void fetch('/api/errors', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(report),
    keepalive: true,
  }).catch(() => {});
}

/** Listens for errors nothing caught. Once, at start. */
export function watchErrors(): void {
  window.addEventListener('error', (e) => {
    // A resource that failed to load has no error: those aren't the game's.
    if (e.error) reportError(e.error);
  });
  window.addEventListener('unhandledrejection', (e) => reportError(e.reason));
}
