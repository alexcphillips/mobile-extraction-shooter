import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { SESSION_MS, SETUP_MS, armSetup, begin, hashOf, login, logout, register, signedIn, syncOk, type Store } from './auth';

const ORIGIN = 'https://tasks.example.workers.dev';
const RP = 'tasks.example.workers.dev';
const NOW = 1_800_000_000_000;
const b64u = (data: ArrayBuffer | Uint8Array | string): string =>
  Buffer.from(typeof data === 'string' ? data : new Uint8Array(data as ArrayBuffer)).toString('base64url');

function memory(): Store {
  const kept = new Map<string, unknown>();
  return {
    get: async <T>(key: string) => structuredClone(kept.get(key)) as T | undefined,
    put: async (key, value) => void kept.set(key, structuredClone(value)),
  };
}

/** A stand-in for the phone's authenticator: a P-256 key that signs as WebAuthn does. */
interface Device {
  id: string;
  keys: CryptoKeyPair;
  spki: string;
}
async function device(id: string): Promise<Device> {
  const keys = (await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])) as CryptoKeyPair;
  return { id, keys, spki: b64u((await crypto.subtle.exportKey('spki', keys.publicKey)) as ArrayBuffer) };
}

const clientData = (type: string, challenge: string, origin = ORIGIN): string => b64u(JSON.stringify({ type, challenge, origin }));

/** r and s as the ASN.1 DER a real authenticator returns. */
function der(raw: Uint8Array): Uint8Array {
  const int = (n: Uint8Array): number[] => {
    let i = 0;
    while (i < n.length - 1 && n[i] === 0) i++;
    const body = [...n.subarray(i)];
    if (body[0]! & 0x80) body.unshift(0);
    return [0x02, body.length, ...body];
  };
  const seq = [...int(raw.subarray(0, 32)), ...int(raw.subarray(32))];
  return Uint8Array.from([0x30, seq.length, ...seq]);
}

async function assertion(d: Device, challenge: string, opts: { flags?: number; rp?: string; origin?: string } = {}): Promise<Record<string, unknown>> {
  const rpHash = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(opts.rp ?? RP)));
  const authData = Uint8Array.from([...rpHash, opts.flags ?? 0x05, 0, 0, 0, 0]);
  const cd = clientData('webauthn.get', challenge, opts.origin);
  const cdHash = new Uint8Array(await crypto.subtle.digest('SHA-256', Buffer.from(cd, 'base64url')));
  const raw = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, d.keys.privateKey, Uint8Array.from([...authData, ...cdHash]));
  return { id: d.id, clientDataJSON: cd, authenticatorData: b64u(authData), signature: b64u(der(new Uint8Array(raw))) };
}

const withCookie = (cookie: string): Request => new Request(`${ORIGIN}/api/state`, { headers: { cookie: cookie.split(';')[0]! } });

let phone: Device;
let thief: Device;
let store: Store;

/** The store with the phone's passkey added through a setup code. */
async function setUp(): Promise<string> {
  await armSetup(store, { hash: await hashOf('setup-code') }, NOW);
  const opt = await begin(store, 'setup-code', RP, NOW);
  if ('error' in opt) throw new Error(opt.error);
  const done = await register(store, { code: 'setup-code', id: phone.id, alg: -7, publicKey: phone.spki, clientDataJSON: clientData('webauthn.create', opt.challenge) }, ORIGIN, NOW);
  if ('error' in done) throw new Error(done.error);
  return done.cookie;
}

async function challenge(): Promise<string> {
  const opt = await begin(store, undefined, RP, NOW);
  if ('error' in opt) throw new Error(opt.error);
  return opt.challenge;
}

beforeAll(async () => {
  [phone, thief] = await Promise.all([device('phone'), device('thief')]);
});
beforeEach(() => {
  store = memory();
});

describe('adding a passkey', () => {
  it('lets nobody in before there is one', async () => {
    expect(await begin(store, undefined, RP, NOW)).toHaveProperty('error');
    expect(await signedIn(store, new Request(ORIGIN), NOW)).toBe(false);
  });

  it('needs the setup code the Mac armed, and signs the phone in', async () => {
    const cookie = await setUp();
    expect(cookie).toMatch(/^__Host-tasks=.+; Path=\/; Max-Age=\d+; HttpOnly; Secure; SameSite=Strict$/);
    expect(await signedIn(store, withCookie(cookie), NOW)).toBe(true);
  });

  it('refuses a wrong code, a spent one and one that has run out', async () => {
    await armSetup(store, { hash: await hashOf('setup-code') }, NOW);
    expect(await begin(store, 'guess', RP, NOW)).toHaveProperty('error');
    expect(await begin(store, 'setup-code', RP, NOW + SETUP_MS)).toHaveProperty('error');
    await setUp();
    expect(await begin(store, 'setup-code', RP, NOW)).toHaveProperty('error');
    const opt = await challenge();
    const again = await register(store, { code: 'setup-code', id: 'thief', alg: -7, publicKey: thief.spki, clientDataJSON: clientData('webauthn.create', opt) }, ORIGIN, NOW);
    expect(again).toHaveProperty('error');
  });

  it('can clear every passkey and session when the Mac says so', async () => {
    const cookie = await setUp();
    await armSetup(store, { hash: await hashOf('new-code'), reset: true }, NOW);
    expect(await signedIn(store, withCookie(cookie), NOW)).toBe(false);
    expect(await login(store, await assertion(phone, 'x'), ORIGIN, RP, NOW)).toHaveProperty('error');
  });
});

describe('signing in', () => {
  it('accepts the passkey, and the session runs out', async () => {
    await setUp();
    const done = await login(store, await assertion(phone, await challenge()), ORIGIN, RP, NOW);
    if ('error' in done) throw new Error(done.error);
    expect(await signedIn(store, withCookie(done.cookie), NOW + SESSION_MS - 1)).toBe(true);
    expect(await signedIn(store, withCookie(done.cookie), NOW + SESSION_MS)).toBe(false);
  });

  it('refuses another key under the same passkey id', async () => {
    await setUp();
    const forged = await assertion({ ...thief, id: phone.id }, await challenge());
    expect(await login(store, forged, ORIGIN, RP, NOW)).toHaveProperty('error');
  });

  it('refuses a challenge used twice, an unknown one and an old one', async () => {
    await setUp();
    const c = await challenge();
    const a = await assertion(phone, c);
    expect(await login(store, a, ORIGIN, RP, NOW)).toHaveProperty('cookie');
    expect(await login(store, a, ORIGIN, RP, NOW)).toHaveProperty('error');
    expect(await login(store, await assertion(phone, 'made-up'), ORIGIN, RP, NOW)).toHaveProperty('error');
    const old = await challenge();
    expect(await login(store, await assertion(phone, old), ORIGIN, RP, NOW + 10 * 60 * 1000)).toHaveProperty('error');
  });

  it('refuses a signature made for another site, and one without Face ID', async () => {
    await setUp();
    expect(await login(store, await assertion(phone, await challenge(), { origin: 'https://evil.example' }), ORIGIN, RP, NOW)).toHaveProperty('error');
    expect(await login(store, await assertion(phone, await challenge(), { rp: 'evil.example' }), ORIGIN, RP, NOW)).toHaveProperty('error');
    expect(await login(store, await assertion(phone, await challenge(), { flags: 0x01 }), ORIGIN, RP, NOW)).toHaveProperty('error');
  });

  it('refuses a made-up cookie, and signing out ends the session', async () => {
    const cookie = await setUp();
    expect(await signedIn(store, withCookie('__Host-tasks=guess'), NOW)).toBe(false);
    await logout(store, withCookie(cookie), NOW);
    expect(await signedIn(store, withCookie(cookie), NOW)).toBe(false);
  });
});

describe('the Mac', () => {
  const key = 'k'.repeat(43);
  const req = (auth?: string): Request => new Request(`${ORIGIN}/sync`, auth ? { headers: { authorization: auth } } : {});

  it('is known by its key, and nobody is when the key is unset or short', async () => {
    expect(await syncOk(req(`Bearer ${key}`), key)).toBe(true);
    expect(await syncOk(req(`Bearer ${key}x`), key)).toBe(false);
    expect(await syncOk(req(), key)).toBe(false);
    expect(await syncOk(req('Bearer '), undefined)).toBe(false);
    expect(await syncOk(req('Bearer short'), 'short')).toBe(false);
  });
});
