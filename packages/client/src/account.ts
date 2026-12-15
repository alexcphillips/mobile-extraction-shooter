import type {
  ApiError,
  ApiErrorCode,
  LoginRequest,
  ProfileResponse,
  SaveSettingsRequest,
} from '@mes/shared';
import { settings } from './settings';

/*
 * The account on the server (session 12): who's signed in, signing in and out. The
 * session is an HttpOnly cookie, so the client never sees it; it only asks the server.
 * A home-screen app has its own cookies, separate from Safari's, so it signs in on its own.
 */

/** Why a request to the server failed, with a message to show. */
export class AccountError extends Error {
  constructor(
    readonly code: ApiErrorCode | 'offline',
    message: string,
  ) {
    super(message);
    this.name = 'AccountError';
  }
}

const MESSAGES: Partial<Record<ApiErrorCode | 'offline', string>> = {
  'wrong-login': 'Wrong username or password.',
  'username-taken': 'That username is taken.',
  locked: 'Too many wrong passwords. Try again in a few minutes.',
  'too-many': 'Too many tries in a short time. Wait a minute and try again.',
  'signed-out': 'You were signed out. Sign in again.',
  offline: "Can't reach the server. Check your connection.",
};

/** The username signed in, once known; null if signed out or the server couldn't be reached. */
export let username: string | null = null;

/**
 * Whether the signed-in account is an admin (the server's ADMIN_USERS, or any account on
 * the dev server), which shows the stats overlay and its setting. False until known.
 */
export let isAdmin = false;
const adminListeners = new Set<() => void>();

/** Calls back whenever isAdmin changes. */
export function onAdminChange(listener: () => void): void {
  adminListeners.add(listener);
}

function setAdmin(on: boolean): void {
  if (on === isAdmin) return;
  isAdmin = on;
  for (const l of adminListeners) l();
}

export async function call(method: string, path: string, body?: unknown): Promise<Response> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method,
      credentials: 'same-origin',
      ...(body !== undefined
        ? { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }
        : {}),
    });
  } catch {
    throw new AccountError('offline', MESSAGES.offline!);
  }
  if (res.ok) return res;
  // A proxy or a Worker that isn't running answers with something that isn't an ApiError.
  const err = (await res.json().catch(() => null)) as ApiError | null;
  if (!err?.error) throw new AccountError('offline', MESSAGES.offline!);
  const message = MESSAGES[err.error] ?? sentence(err.message ?? 'Something went wrong.');
  throw new AccountError(err.error, message);
}

/** The server's messages are lower-case fragments ("passwords are 8 to 200 characters"). */
function sentence(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1) + (/[.!?]$/.test(s) ? '' : '.');
}

/**
 * Who's signed in: their profile, or null if no one is. Throws an AccountError (offline)
 * if the server can't be reached.
 */
export async function fetchProfile(): Promise<ProfileResponse | null> {
  try {
    const me = (await (await call('GET', '/profile')).json()) as ProfileResponse;
    username = me.username;
    setAdmin(me.admin === true);
    return me;
  } catch (err) {
    if (err instanceof AccountError && err.code === 'signed-out') return null;
    throw err;
  }
}

/** Signs in, or makes an account and signs in. Throws an AccountError to show. */
export async function signIn(
  mode: 'login' | 'register',
  login: LoginRequest,
): Promise<ProfileResponse> {
  const me = (await (await call('POST', `/${mode}`, login)).json()) as ProfileResponse;
  username = me.username;
  setAdmin(me.admin === true);
  return me;
}

export async function signOut(): Promise<void> {
  await call('POST', '/logout');
  username = null;
  setAdmin(false);
}

/** How long settings wait after a change before they're sent, so a slider drag is one save. */
const SETTINGS_DELAY_MS = 2000;
let settingsTimer = 0;
let syncing = false;

function pushSettings(): void {
  const body: SaveSettingsRequest = { settings: settings.current, at: settings.changedAt };
  // A failure (offline) is fine: the next startup sends them, as they're newer.
  call('PUT', '/settings', body).catch(() => {});
}

/**
 * Brings this device's settings and the account's in line, newest wins, then sends every
 * later change here. Call once, signed in.
 */
export function syncSettings(me: ProfileResponse): void {
  const saved = me.settings;
  if (saved && saved.at > settings.changedAt) settings.replace(saved.settings, saved.at);
  else if (settings.changedAt > (saved?.at ?? 0)) pushSettings();
  if (syncing) return;
  syncing = true;
  settings.subscribe(() => {
    clearTimeout(settingsTimer);
    settingsTimer = window.setTimeout(pushSettings, SETTINGS_DELAY_MS);
  });
}
