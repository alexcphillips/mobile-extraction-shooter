// Scripted players against the raid server (docs/coop.md C14), under `wrangler dev` (free)
// or deployed: each signs up, starts a raid, opens its two sockets, sends inputs at 30 Hz
// (each message carrying the last few, on the sockets in turn), applies its ticks to its
// copy, and reports what came: ticks, gaps, duplicates taken once, bytes.
// Usage: node scripts/raid-bench/server-bots.mjs [--base http://127.0.0.1:8797]
//          [--players 2] [--secs 60] [--raid port]
//          [--drop <s> --away <s>]: the first bot's connection is cut at --drop for --away
//          [--give-up <s>]: the first bot gives up (dies) then, for a 'killed' result
//          [--parties 2,3]: the first bots in parties of these sizes, the rest alone; all go
//          through the queue (C18), and each line says which room it was matched to
//          [--watch]: with --give-up and a party, the first bot, once dead, watches what's
//          left of its party (docs/coop.md Phase 7) and its line reports `watch`: whose view
//          it got, how many of its ticks were the very text that player got, and whether the
//          two copies ended equal. The last bot, if it's outside that party, asks to watch
//          the same room and reports how it was refused (`refused`).
// Bots keep their accounts and sessions between runs (in .bots.json here, by --base), as
// sign-ups are limited per IP (T2); new ones wait out the limit. Each is marked a tester
// (scripts/mark-tester.mjs), so it stays off the rankings and the admin board.
// Each bot raids alone (a solo room each). It dials again when both its sockets drop, as
// the client does, and reports every close, every whole new view, and any rollback.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { importTs, SHARED } from '../mapkit/import-ts.mjs';
import { markTesters } from '../mark-tester.mjs';

const { values: o } = parseArgs({
  options: {
    base: { type: 'string', default: 'http://127.0.0.1:8797' },
    players: { type: 'string', default: '2' },
    secs: { type: 'string', default: '60' },
    raid: { type: 'string', default: 'calder' },
    drop: { type: 'string' },
    away: { type: 'string', default: '5' },
    'give-up': { type: 'string' },
    watch: { type: 'boolean', default: false },
    parties: { type: 'string', default: '' },
  },
});
const lib = await importTs([SHARED]);
const base = o.base;
const secs = Number(o.secs);
const INPUTS_PER_MESSAGE = lib.INPUTS_PER_MESSAGE;

async function api(cookie, method, path, body) {
  const res = await fetch(`${base}/api${path}`, {
    method,
    headers: { 'content-type': 'application/json', ...(cookie ? { cookie } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const set = res.headers.get('set-cookie');
  const json = await res.json().catch(() => null);
  if (!res.ok) throw new Error(`${method} ${path}: ${res.status} ${JSON.stringify(json)}`);
  return { json, cookie: set ? set.split(';')[0] : cookie };
}

/** Waits in the queue for the open raid: the room it's matched to. */
function queue(cookie) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(`${base.replace(/^http/, 'ws')}/api/raid-queue`, {
      headers: { cookie },
    });
    ws.addEventListener('message', (ev) => {
      const m = JSON.parse(ev.data);
      if (m.t === 'match') resolve(m.room);
    });
    ws.addEventListener('close', () => reject(new Error('the queue closed with no match')));
  });
}

const KEPT = new URL('./.bots.json', import.meta.url);
const kept = existsSync(KEPT) ? JSON.parse(readFileSync(KEPT, 'utf8')) : {};

/**
 * Bot i: its name and cookie. A kept one whose session still works, its last raid let go
 * if it's still open; else a new one, waiting out the sign-up limit (T2) when it's hit.
 */
async function signUp(i) {
  const old = kept[base]?.[i];
  if (old) {
    try {
      const { json } = await api(old.cookie, 'GET', '/profile');
      if (json.raid) await api(old.cookie, 'POST', `/raids/${json.raid.id}/abandon`);
      // Out of last run's party, so --parties makes them afresh.
      await api(old.cookie, 'POST', '/party/leave').catch(() => {});
      return old;
    } catch {
      // Signed out, or a fresh database: a new one.
    }
  }
  const name = `bot${Date.now().toString(36).slice(-5)}${i}`;
  for (;;) {
    try {
      const { cookie } = await api(null, 'POST', '/register', {
        username: name,
        password: 'hunter22',
      });
      const bot = { name, cookie };
      // Off the rankings and the admin board: the live database unless it's a local server.
      markTesters([name], { remote: !/^https?:\/\/(127\.0\.0\.1|localhost)[:/]/.test(base) });
      (kept[base] ??= [])[i] = bot;
      writeFileSync(KEPT, JSON.stringify(kept, null, 2));
      return bot;
    } catch (err) {
      if (!String(err).includes('too-many')) throw err;
      console.log(`bot ${i}: sign-ups limited, waiting a minute`);
      await new Promise((r) => setTimeout(r, 61_000));
    }
  }
}

/** Puts bots in a party, picks the raid, readies them and starts it, as the menu does. */
async function party(members) {
  const [lead, ...rest] = members;
  const { json } = await api(lead.cookie, 'POST', '/party');
  for (const m of rest) await api(m.cookie, 'POST', '/party/join', { code: json.party.code });
  for (const m of members) await api(m.cookie, 'POST', '/presence', { device: 'pc' });
  await api(lead.cookie, 'POST', '/party/raid', { raid: o.raid });
  for (const m of rest) await api(m.cookie, 'POST', '/party/ready', { ready: true });
  await api(lead.cookie, 'POST', '/party/start');
}

/** Each bot's latest ticks as text by tick number, its character and its copy, for --watch. */
const seen = new Map();

/**
 * A watcher's socket (Phase 7) to a room: what it was told, the ticks it got, and how they
 * compare with what the watched bot itself got.
 */
function watch(room, cookie, untilMs) {
  return new Promise((resolve) => {
    const w = { who: [], can: null, ticks: 0, same: 0, differ: 0, over: null, copiesEqual: null };
    let copy = null;
    let you = 0;
    const ws = new WebSocket(`${base.replace(/^http/, 'ws')}/api/raid-room/${room}/watch`, {
      headers: { cookie },
    });
    // Its whole copy every 150th tick, to set beside the watched bot's at the same tick.
    const snaps = new Map();
    const end = () => {
      const them = [...seen.values()].find((b) => b.you === you);
      for (const [tick, mine] of snaps) {
        const theirs = them?.snaps.get(tick);
        if (theirs !== undefined) w.copiesEqual = (w.copiesEqual ?? true) && theirs === mine;
      }
      resolve(w);
    };
    ws.addEventListener('error', () => {});
    ws.addEventListener('close', (ev) => {
      w.closed = ev.code;
      end();
    });
    ws.addEventListener('message', (ev) => {
      const text = String(ev.data);
      const m = JSON.parse(text);
      if (m.t === 'watching') {
        w.who.push(m.who);
        w.can = m.can;
      } else if (m.t === 'welcome') {
        copy = m.state;
        you = m.you;
      } else if (m.t === 'tick') {
        w.ticks++;
        if (m.p) copy = lib.apply(copy, m.p);
        if (m.n % 150 === 0) snaps.set(m.n, JSON.stringify(copy));
        const theirs = [...seen.values()].find((b) => b.you === you)?.texts.get(m.n);
        // The watched bot may not have taken this tick yet: checked a little later.
        if (theirs === undefined)
          setTimeout(() => {
            const late = [...seen.values()].find((b) => b.you === you)?.texts.get(m.n);
            if (late === text) w.same++;
            else w.differ++;
          }, 500);
        else if (theirs === text) w.same++;
        else w.differ++;
      } else if (m.t === 'over') w.over = m.why;
    });
    setTimeout(() => ws.close(1000, 'done'), Math.max(0, untilMs - Date.now() - 1500));
  });
}

async function bot(i, { name, cookie }) {
  await api(cookie, 'POST', '/raids', { raid: o.raid });
  const q0 = Date.now();
  const room = await queue(cookie);
  const queuedS = (Date.now() - q0) / 1000;
  const url = `${base.replace(/^http/, 'ws')}/api/raid-room/${room}`;
  const r = {
    name,
    room: room.slice(6, 14),
    queuedS,
    ticks: 0,
    dupes: 0,
    skipped: 0,
    bytes: 0,
    maxGapMs: 0,
    welcomeMs: 0,
    over: null,
    used: 0,
    seq: 0,
    applyErrors: 0,
  };
  const t0 = Date.now();
  const at = () => +((Date.now() - t0) / 1000).toFixed(1);
  let copy = null;
  let you = 0;
  let last = 0;
  let lastAt = 0;
  const sent = [];
  let sockets = [];
  let timer = null;
  let finished = false;
  let lostAt = 0;
  // Every socket's close (code, seconds in), every welcome after the first, and any tick
  // count that went back (the raid resumed from a checkpoint after a reset).
  r.closes = [];
  r.rewelcomes = [];
  r.rolledBack = 0;
  let resolveDone;
  const done = new Promise((resolve) => (resolveDone = resolve));
  const finish = () => {
    if (finished) return;
    finished = true;
    clearInterval(timer);
    resolveDone();
  };
  const dial = () => {
    const pair = [0, 1].map(() => new WebSocket(url, { headers: { cookie } }));
    sockets = pair;
    for (const ws of pair) {
      ws.addEventListener('close', (ev) => {
        r.closes.push([ev.code, at()]);
        if (finished || !sockets.includes(ws)) return;
        if (sockets.some((o) => o !== ws && o.readyState <= 1)) return;
        // Dead, you're out: no dialing back in, as the client does.
        const dead = copy?.entities?.find((e) => e.id === you)?.health?.dead;
        if (r.over || dead || Date.now() - t0 > secs * 1000) return finish();
        // Lost both: dial again for up to a minute, as the client does.
        lostAt ||= Date.now();
        if (Date.now() - lostAt > 58_000) return finish();
        setTimeout(() => !finished && dial(), 500);
      });
      ws.addEventListener('open', () => (lostAt = 0));
      ws.addEventListener('message', (ev) => {
        const text = String(ev.data);
        const m = JSON.parse(text);
        if (m.t === 'welcome') {
          if (copy) r.rewelcomes.push(at());
          else r.welcomeMs = Date.now() - t0;
          if (copy && m.state.tick < last) r.rolledBack += last - m.state.tick;
          copy = m.state;
          you = m.you;
          seen.set(name, { you, texts: new Map(), snaps: new Map() });
          r.spawn = m.spawn;
          last = 0;
          lastAt = 0;
          ws.send(JSON.stringify({ t: 'ready' }));
          if (!timer) start();
        } else if (m.t === 'tick') {
          if (m.n <= last) return void r.dupes++;
          if (last && m.n !== last + 1) r.skipped += m.n - last - 1;
          const now = Date.now();
          if (lastAt) r.maxGapMs = Math.max(r.maxGapMs, now - lastAt);
          lastAt = now;
          last = m.n;
          r.ticks++;
          r.bytes += text.length;
          r.used = m.a;
          try {
            if (m.p) copy = lib.apply(copy, m.p);
          } catch {
            r.applyErrors++;
          }
          const mine = seen.get(name);
          if (m.n % 150 === 0) mine.snaps.set(m.n, JSON.stringify(copy));
          mine.texts.set(m.n, text);
          mine.texts.delete(m.n - 600);
        } else if (m.t === 'over') {
          r.over = m.why;
          // Dead, with --watch: on to what's left of the party, until the run ends.
          if (o.watch && i === 0 && !watching) watching = watch(room, cookie, t0 + secs * 1000);
        }
      });
    }
  };
  let watching = null;
  dial();
  // --watch: the last bot, still playing, asks to watch the first bot's room and is refused.
  let refused = null;
  if (o.watch && i === n - 1 && i > 0)
    setTimeout(
      () => (refused = watch(room, cookie, t0 + (Number(o['give-up'] ?? 0) + 4) * 1000)),
      (Number(o['give-up'] ?? 0) + 2) * 1000,
    );
  if (o['give-up'] && i === 0)
    setTimeout(
      () => sockets[0]?.send(JSON.stringify({ t: 'giveUp' })),
      Number(o['give-up']) * 1000,
    );
  // --drop: this bot's connection is cut at that second, for --away seconds.
  if (o.drop && i === 0)
    setTimeout(
      () => {
        const cut = sockets;
        sockets = [];
        for (const ws of cut) ws.close(4000, 'dropped');
        r.dropped = at();
        setTimeout(dial, Number(o.away) * 1000);
      },
      Number(o.drop) * 1000,
    );
  const start = () => {
    timer = setInterval(() => {
      const seed = ++r.seq;
      // Walks a slow circle, firing now and then.
      const input = {
        moveX: 0,
        moveY: 1,
        yaw: (seed / 200) % (2 * Math.PI),
        pitch: 0,
        sprint: false,
        crouch: false,
        jump: false,
        fire: seed % 90 < 3,
        aim: false,
        reload: false,
        seed,
        seen: last,
      };
      sent.push(input);
      if (sent.length > INPUTS_PER_MESSAGE) sent.shift();
      const ws = sockets[seed % 2];
      if (ws?.readyState === 1) ws.send(JSON.stringify({ t: 'input', i: sent }));
      if (Date.now() - t0 > secs * 1000) {
        clearInterval(timer);
        finished = true;
        for (const s of sockets) s.close(1000, 'done');
        resolveDone();
      }
    }, 1000 / 30);
  };
  await done;
  const me = copy?.entities?.find((e) => e.id === you);
  // A watcher outlives its own raid: it runs until the others are done.
  if (watching) r.watch = await watching;
  if (refused) {
    const w = await refused;
    r.refused = w.over ?? `closed ${w.closed}`;
  }
  return {
    ...r,
    kB: +(r.bytes / Math.max(1, r.ticks) / 1000).toFixed(2),
    moved: me ? `${me.x.toFixed(0)},${me.z.toFixed(0)}` : 'gone',
    dead: !!me?.health?.dead,
    wallS: (Date.now() - t0) / 1000,
  };
}

const n = Number(o.players);
const bots = [];
for (let i = 0; i < n; i++) bots.push(await signUp(i));
let k = 0;
for (const size of o.parties.split(',').filter(Boolean).map(Number)) {
  await party(bots.slice(k, k + size));
  k += size;
}
const results = await Promise.all(bots.map((b, i) => bot(i, b)));
for (const r of results) {
  delete r.bytes;
  console.log(JSON.stringify(r));
}
