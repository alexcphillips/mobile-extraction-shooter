// Who is calling. A task is a prompt an unattended agent on the owner's Mac will act on, so
// nobody else may ever write one. Two callers are let in, each by its own proof:
//
// - The owner's page, by a passkey (WebAuthn: Face ID or Touch ID on the owner's device).
//   A passkey can only be added with a setup code, which the Mac makes and hands to the
//   Worker over its sync channel; the code works once and soon runs out. Signing in gives a
//   session cookie the page's script cannot read.
// - The Mac's sync, by a key only the Mac and the Worker hold (the SYNC_KEY secret).
//
// Until a passkey is added and SYNC_KEY is set, the Worker lets nobody in.

export interface Store {
  get<T>(key: string): Promise<T | undefined>;
  put(key: string, value: unknown): Promise<void>;
}

interface Passkey {
  id: string;
  /** The public key, as the browser gives it (SPKI, base64url). */
  spki: string;
  added: number;
}

interface AuthState {
  passkeys: Passkey[];
  /** Session token hash → when it runs out. */
  sessions: Record<string, number>;
  /** Challenge → when it runs out. Each is used once. */
  challenges: Record<string, number>;
  setup: { hash: string; expires: number } | null;
}

export const SESSION_MS = 24 * 60 * 60 * 1000;
export const SETUP_MS = 15 * 60 * 1000;
const CHALLENGE_MS = 5 * 60 * 1000;
const MAX_CHALLENGES = 20;
const COOKIE = '__Host-tasks';
const ES256 = -7;

const enc = new TextEncoder();
const utf8 = (text: string): Uint8Array<ArrayBuffer> => Uint8Array.from(enc.encode(text));
const b64u = (bytes: Uint8Array): string =>
  btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
function unb64u(text: string): Uint8Array<ArrayBuffer> {
  const b64 = text.replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4));
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}
const random = (n: number): string => b64u(crypto.getRandomValues(new Uint8Array(n)));
const sha256 = async (data: Uint8Array<ArrayBuffer>): Promise<Uint8Array<ArrayBuffer>> =>
  new Uint8Array(await crypto.subtle.digest('SHA-256', data));
export const hashOf = async (text: string): Promise<string> => b64u(await sha256(utf8(text)));

/** Whether two secrets match, taking the same time whichever byte differs. */
async function same(a: string, b: string): Promise<boolean> {
  const [x, y] = await Promise.all([sha256(utf8(a)), sha256(utf8(b))]);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i]! ^ y[i]!;
  return diff === 0;
}

async function load(store: Store, now: number): Promise<AuthState> {
  const s = (await store.get<AuthState>('auth')) ?? { passkeys: [], sessions: {}, challenges: {}, setup: null };
  for (const [k, until] of Object.entries(s.sessions)) if (until <= now) delete s.sessions[k];
  for (const [k, until] of Object.entries(s.challenges)) if (until <= now) delete s.challenges[k];
  if (s.setup && s.setup.expires <= now) s.setup = null;
  return s;
}

/** The Mac's sync: the key it holds against the Worker's secret. */
export async function syncOk(req: Request, key: string | undefined): Promise<boolean> {
  const given = /^Bearer (.+)$/.exec(req.headers.get('authorization') ?? '')?.[1];
  return !!key && key.length >= 32 && !!given && (await same(given, key));
}

/** The Mac arms a setup code (it sends only the code's hash), or clears every passkey first. */
export async function armSetup(store: Store, body: { hash?: unknown; reset?: unknown }, now: number): Promise<string | null> {
  if (typeof body.hash !== 'string' || body.hash.length < 40) return 'no setup code';
  const s = await load(store, now);
  if (body.reset === true) {
    s.passkeys = [];
    s.sessions = {};
  }
  s.setup = { hash: body.hash, expires: now + SETUP_MS };
  await store.put('auth', s);
  return null;
}

export type Begin =
  | { mode: 'register' | 'login'; challenge: string; rpId: string; userId: string }
  | { error: string };

/** The start of a sign-in, or of adding a passkey when a good setup code comes with it. */
export async function begin(store: Store, setup: unknown, rpId: string, now: number): Promise<Begin> {
  const s = await load(store, now);
  let mode: 'register' | 'login' = 'login';
  if (typeof setup === 'string' && setup) {
    if (!s.setup || !(await same(await hashOf(setup), s.setup.hash))) return { error: 'this setup link has run out: make a new one on the Mac' };
    mode = 'register';
  } else if (!s.passkeys.length) return { error: 'no passkey yet: open the setup link made on the Mac' };
  const open = Object.keys(s.challenges);
  if (open.length >= MAX_CHALLENGES) delete s.challenges[open[0]!];
  const challenge = random(32);
  s.challenges[challenge] = now + CHALLENGE_MS;
  await store.put('auth', s);
  return { mode, challenge, rpId, userId: b64u(utf8('owner')) };
}

/** What the browser signed over: checked for its kind, its origin, and a challenge of ours, used once. */
function clientData(s: AuthState, encoded: unknown, type: string, origin: string): boolean {
  if (typeof encoded !== 'string') return false;
  const data = JSON.parse(new TextDecoder().decode(unb64u(encoded))) as Record<string, unknown>;
  if (data.type !== type || data.origin !== origin || typeof data.challenge !== 'string') return false;
  if (!(data.challenge in s.challenges)) return false;
  delete s.challenges[data.challenge];
  return true;
}

const importKey = (spki: string): Promise<CryptoKey> =>
  crypto.subtle.importKey('spki', unb64u(spki), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);

async function session(s: AuthState, now: number): Promise<string> {
  const token = random(32);
  s.sessions[await hashOf(token)] = now + SESSION_MS;
  return `${COOKIE}=${token}; Path=/; Max-Age=${SESSION_MS / 1000}; HttpOnly; Secure; SameSite=Strict`;
}

type Done = { cookie: string } | { error: string };

/** Adds a passkey. The setup code is the proof here, and it is spent. */
export async function register(store: Store, body: Record<string, unknown>, origin: string, now: number): Promise<Done> {
  const s = await load(store, now);
  try {
    if (!s.setup || typeof body.code !== 'string' || !(await same(await hashOf(body.code), s.setup.hash)))
      return { error: 'this setup link has run out: make a new one on the Mac' };
    if (!clientData(s, body.clientDataJSON, 'webauthn.create', origin)) return { error: 'that did not come from this page' };
    if (body.alg !== ES256 || typeof body.publicKey !== 'string' || typeof body.id !== 'string' || body.id.length > 1400)
      return { error: 'this kind of passkey is not supported' };
    await importKey(body.publicKey);
    s.setup = null;
    s.passkeys = [...s.passkeys.filter((p) => p.id !== body.id), { id: body.id, spki: body.publicKey, added: now }];
    const cookie = await session(s, now);
    await store.put('auth', s);
    return { cookie };
  } catch {
    return { error: 'that passkey could not be read' };
  }
}

/** A WebAuthn signature (ASN.1 DER) as the r and s that WebCrypto checks. */
function rawSignature(der: Uint8Array<ArrayBuffer>): Uint8Array<ArrayBuffer> {
  let at = der[1]! & 0x80 ? 2 + (der[1]! & 0x7f) : 2;
  const out = new Uint8Array(64);
  for (const offset of [0, 32]) {
    if (der[at] !== 0x02) throw new Error('bad signature');
    const len = der[at + 1]!;
    let n = der.subarray(at + 2, at + 2 + len);
    at += 2 + len;
    while (n.length > 32 && n[0] === 0) n = n.subarray(1);
    if (n.length > 32) throw new Error('bad signature');
    out.set(n, offset + 32 - n.length);
  }
  return out;
}

/** Signs in: a known passkey signed our challenge, on this site, with the user checked (Face ID). */
export async function login(store: Store, body: Record<string, unknown>, origin: string, rpId: string, now: number): Promise<Done> {
  const refused = { error: 'not signed in: that passkey was not accepted' };
  const s = await load(store, now);
  try {
    const passkey = s.passkeys.find((p) => p.id === body.id);
    if (!passkey || typeof body.authenticatorData !== 'string' || typeof body.signature !== 'string') return refused;
    const ok = clientData(s, body.clientDataJSON, 'webauthn.get', origin);
    await store.put('auth', s); // the challenge is spent whatever follows
    if (!ok) return refused;
    const authData = unb64u(body.authenticatorData);
    const site = await sha256(utf8(rpId));
    if (authData.length < 37 || !site.every((b, i) => authData[i] === b)) return refused;
    // Flags: the user was present (0x01) and verified (0x04).
    if ((authData[32]! & 0x05) !== 0x05) return refused;
    const signed = new Uint8Array(authData.length + 32);
    signed.set(authData);
    signed.set(await sha256(unb64u(body.clientDataJSON as string)), authData.length);
    const good = await crypto.subtle.verify(
      { name: 'ECDSA', hash: 'SHA-256' },
      await importKey(passkey.spki),
      rawSignature(unb64u(body.signature)),
      signed,
    );
    if (!good) return refused;
    const cookie = await session(s, now);
    await store.put('auth', s);
    return { cookie };
  } catch {
    return refused;
  }
}

function tokenOf(req: Request): string | null {
  for (const part of (req.headers.get('cookie') ?? '').split(';')) {
    const [name, value] = part.trim().split('=');
    if (name === COOKIE && value) return value;
  }
  return null;
}

export async function signedIn(store: Store, req: Request, now: number): Promise<boolean> {
  const token = tokenOf(req);
  if (!token) return false;
  const s = await load(store, now);
  return (s.sessions[await hashOf(token)] ?? 0) > now;
}

/** Ends the session; the cookie it returns clears the browser's. */
export async function logout(store: Store, req: Request, now: number): Promise<string> {
  const token = tokenOf(req);
  if (token) {
    const s = await load(store, now);
    delete s.sessions[await hashOf(token)];
    await store.put('auth', s);
  }
  return `${COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Strict`;
}
