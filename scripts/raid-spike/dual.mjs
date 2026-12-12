// Two-socket test: each player holds two WebSockets to the raid, sends every input on both,
// and takes each tick from whichever brings it first. Freezes are counted for socket A alone,
// B alone, and the merged stream, both ways (server to player, and player to server).
// node dual.mjs <secs>
import { spawn } from 'node:child_process';
import { lookup } from 'node:dns/promises';
const HOST = 'mes-do-spike.alexphillipsdev.workers.dev';
const secs = Number(process.argv[2] ?? 600);
const ROOM = `dual${Date.now()}`;
const t0 = performance.now();
const at = () => ((performance.now() - t0) / 1000).toFixed(1);
const log = (s) => console.log(`${at()}s ${s}`);
const TICK = 1000 / 30;

// ICMP to the edge, for context.
const ip = (await lookup(HOST, { family: 4 })).address;
const ping = spawn('ping', ['-i', '0.2', ip]);
let lastSeq = -1, lost = 0, sent = 0;
ping.stdout.on('data', (d) => {
  for (const m of String(d).matchAll(/icmp_seq=(\d+)/g)) {
    const seq = +m[1];
    if (lastSeq >= 0 && seq > lastSeq + 1) lost += seq - lastSeq - 1;
    sent += seq - Math.max(lastSeq, seq - 1);
    lastSeq = seq;
  }
});

/** Freeze stats for one stream of ticks. */
function stream(name) {
  return { name, last: 0, first: null, lag: 0, maxGap: 0, over1: 0, over3: 0, lastN: -1 };
}
function seen(st, n, now) {
  if (n <= st.lastN) return false;
  if (st.last) {
    const gap = now - st.last;
    st.maxGap = Math.max(st.maxGap, gap);
    if (gap > 1000) st.over1++;
    if (gap > 3000) st.over3++;
    if (gap > 1000) log(`${st.name}: gap ${gap.toFixed(0)} ms`);
  }
  if (!st.first) st.first = { now, n };
  st.lag = Math.max(st.lag, now - st.first.now - (n - st.first.n) * TICK);
  st.last = now;
  st.lastN = n;
  return true;
}

let finalMsg = null;
function player(p) {
  const streams = { a: stream(`p${p}a`), b: stream(`p${p}b`), merged: stream(`p${p} merged`) };
  let q = 0;
  const open = {};
  let over = false;
  const connect = (k) =>
    new Promise((resolve) => {
      const ws = new WebSocket(`wss://${HOST}/raid/${ROOM}?p=${p}&secs=${secs}&idle=1`);
      ws.onopen = () => (open[k] = ws);
      ws.onmessage = (e) => {
        const s = String(e.data);
        if (s.startsWith('{"t":"tick"')) {
          const n = Number(/"n":(\d+)/.exec(s)[1]);
          const now = performance.now();
          seen(streams[k], n, now);
          seen(streams.merged, n, now);
        } else if (s.startsWith('{"t":"final"')) finalMsg ??= s;
      };
      ws.onclose = (e) => {
        delete open[k];
        if (e.code === 1000) over = true;
        else log(`p${p}${k}: closed ${e.code}`);
        resolve(e.code);
      };
    });
  // Inputs at 15 Hz, the same seq on every open socket.
  const timer = setInterval(() => {
    const msg = JSON.stringify({ t: 'in', q: q++ });
    for (const ws of Object.values(open)) ws.send(msg);
  }, 1000 / 15);
  const keep = async (k) => {
    while (!over && performance.now() - t0 < secs * 1000 + 20000) {
      await connect(k);
      if (!over) log(`p${p}${k}: reconnecting`);
    }
  };
  return Promise.all([keep('a'), new Promise((r) => setTimeout(r, 300)).then(() => keep('b'))]).then(() => {
    clearInterval(timer);
    return streams;
  });
}

const results = await Promise.all([player(0), player(1)]);
ping.kill();
console.log('\nserver to player (ticks):');
for (const st of results.flatMap((r) => [r.a, r.b, r.merged]))
  console.log(`  ${st.name.padEnd(10)} max gap ${st.maxGap.toFixed(0).padStart(5)} ms, gaps >1 s ${st.over1}, >3 s ${st.over3}, worst lag ${st.lag.toFixed(0)} ms`);
if (finalMsg) {
  const f = JSON.parse(finalMsg);
  console.log('player to server (inputs, measured by the server):');
  f.inbound.forEach((ib, p) =>
    console.log(`  p${p} merged max gap ${ib.maxGap} ms, gaps >1 s ${ib.over1s}; per socket max gaps ${ib.sock.map((s) => s.maxGap).join(', ')} ms; duplicates dropped ${ib.dupes}`),
  );
  console.log(`requests: ${f.totalIn} incoming messages = ${Math.ceil(f.totalIn / 20)} billed requests`);
}
console.log(`icmp: lost ${lost} of ${sent} (${((lost / Math.max(1, sent)) * 100).toFixed(1)}%)`);
