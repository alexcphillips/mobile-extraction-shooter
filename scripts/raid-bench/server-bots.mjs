// Scripted players against the raid server (docs/coop.md C14), under `wrangler dev` (free)
// or deployed: each signs up, starts a raid, opens its two sockets, sends inputs at 30 Hz
// (each message carrying the last few, on the sockets in turn), applies its ticks to its
// copy, and reports what came: ticks, gaps, duplicates taken once, bytes.
// Usage: node scripts/raid-bench/server-bots.mjs [--base http://127.0.0.1:8797]
//          [--players 2] [--secs 60] [--raid port]
// Each bot raids alone (a solo room each) unless --together, which needs a party (later, C18).
import { parseArgs } from 'node:util';
import { importTs, SHARED } from '../mapkit/import-ts.mjs';

const { values: o } = parseArgs({
  options: {
    base: { type: 'string', default: 'http://127.0.0.1:8797' },
    players: { type: 'string', default: '2' },
    secs: { type: 'string', default: '60' },
    raid: { type: 'string', default: 'port' },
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

async function bot(i) {
  const name = `bot${Date.now().toString(36).slice(-5)}${i}`;
  let { cookie } = await api(null, 'POST', '/register', { username: name, password: 'hunter22' });
  const { json: started } = await api(cookie, 'POST', '/raids', { raid: o.raid });
  const room = `solo:${started.raid.id}`;
  const url = `${base.replace(/^http/, 'ws')}/api/raid-room/${room}`;
  const r = {
    name,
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
  let copy = null;
  let you = 0;
  let last = 0;
  let lastAt = 0;
  const sent = [];
  const sockets = [0, 1].map(() => new WebSocket(url, { headers: { cookie } }));
  let timer = null;
  const done = new Promise((resolve) => {
    let closed = 0;
    for (const ws of sockets) {
      ws.addEventListener('close', () => {
        if (++closed === 2) {
          clearInterval(timer);
          resolve();
        }
      });
      ws.addEventListener('message', (ev) => {
        const text = String(ev.data);
        const m = JSON.parse(text);
        if (m.t === 'welcome') {
          r.welcomeMs = Date.now() - t0;
          copy = m.state;
          you = m.you;
          ws.send(JSON.stringify({ t: 'ready' }));
          start();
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
        } else if (m.t === 'over') r.over = m.why;
      });
    }
  });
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
      if (ws.readyState === 1) ws.send(JSON.stringify({ t: 'input', i: sent }));
      if (Date.now() - t0 > secs * 1000) {
        clearInterval(timer);
        for (const s of sockets) s.close(1000, 'done');
      }
    }, 1000 / 30);
  };
  await done;
  const me = copy?.entities?.find((e) => e.id === you);
  return {
    ...r,
    kB: +(r.bytes / Math.max(1, r.ticks) / 1000).toFixed(2),
    moved: me ? `${me.x.toFixed(0)},${me.z.toFixed(0)}` : 'gone',
    wallS: (Date.now() - t0) / 1000,
  };
}

const n = Number(o.players);
const results = await Promise.all(Array.from({ length: n }, (_, i) => bot(i)));
for (const r of results) {
  delete r.bytes;
  console.log(JSON.stringify(r));
}
