// Where do the freezes come from? node diag.mjs <secs>
// One timeline, each channel on its own: the two DO sockets (idle control: 15 Hz, 2 kB),
// a plain Worker echo socket (10 Hz pings), ICMP ping to the edge, and a heartbeat on this Mac.
import { spawn, execSync } from 'node:child_process';
import { lookup } from 'node:dns/promises';
const HOST = 'mes-do-spike.alexphillipsdev.workers.dev';
const secs = Number(process.argv[2] ?? 600);
const t0 = performance.now();
const at = () => ((performance.now() - t0) / 1000).toFixed(1);
const events = [];
const ev = (ch, what) => { events.push(`${at()}s ${ch}: ${what}`); console.log(`${at()}s ${ch}: ${what}`); };
const retrans = () => Number(/(\d+) data packets? \(\d+ bytes?\) retransmitted/.exec(execSync('netstat -s -p tcp').toString())?.[1] ?? NaN);
const r0 = retrans();

// Mac heartbeat.
let hb = performance.now();
const hbTimer = setInterval(() => { const n = performance.now(); if (n - hb > 300) ev('mac', `event loop stalled ${(n - hb).toFixed(0)} ms`); hb = n; }, 50);

// ICMP ping to the edge.
const ip = (await lookup(HOST, { family: 4 })).address;
const ping = spawn('ping', ['-i', '0.2', ip]);
let lastSeq = -1, pingRtts = [];
ping.stdout.on('data', (d) => {
  for (const line of String(d).split('\n')) {
    const m = /icmp_seq=(\d+).*time=([\d.]+)/.exec(line);
    if (!m) continue;
    const seq = +m[1], rtt = +m[2];
    pingRtts.push(rtt);
    if (lastSeq >= 0 && seq > lastSeq + 1) ev('icmp', `lost ${seq - lastSeq - 1} pings (${((seq - lastSeq - 1) * 0.2).toFixed(1)} s)`);
    if (rtt > 500) ev('icmp', `rtt ${rtt} ms`);
    lastSeq = seq;
  }
});

// Echo socket through a plain Worker.
const echo = new WebSocket(`wss://${HOST}/echo`);
let echoSeq = 0, echoLast = 0, echoRtts = [];
echo.onopen = () => setInterval(() => echo.send(JSON.stringify({ at: performance.now(), q: echoSeq++ })), 100);
echo.onmessage = (e) => {
  const now = performance.now(), m = JSON.parse(String(e.data));
  echoRtts.push(now - m.at);
  if (echoLast && now - echoLast > 1000) ev('echo', `gap ${(now - echoLast).toFixed(0)} ms`);
  if (now - m.at > 1000) ev('echo', `rtt ${(now - m.at).toFixed(0)} ms`);
  echoLast = now;
};
echo.onclose = (e) => ev('echo', `closed ${e.code}`);

// The two DO sockets.
const ROOM = `diag${Date.now()}`;
const tEnd = performance.now() + secs * 1000 + 15000;
async function player(p) {
  for (;;) {
    const code = await connect(p);
    if (code === 1000 || performance.now() > tEnd) return;
    ev(`do-p${p}`, 'reconnecting');
  }
}
function connect(p) {
  return new Promise((resolve) => {
    const ws = new WebSocket(`wss://${HOST}/raid/${ROOM}?p=${p}&secs=${secs}&idle=1`);
    let last = 0, first = null, lag = 0, timer;
    ws.onopen = () => { timer = setInterval(() => ws.send(JSON.stringify({ t: 'in' })), 1000 / 15); };
    ws.onmessage = (e) => {
      const s = String(e.data);
      if (s.startsWith('{"t":"ready"')) ev(`do-p${p}`, s);
      if (!s.startsWith('{"t":"tick"')) return;
      const now = performance.now(), n = Number(/"n":(\d+)/.exec(s)[1]);
      if (last && now - last > 1000) {
        const behind = first ? (now - first.now) - (n - first.n) * (1000 / 30) : 0;
        ev(`do-p${p}`, `gap ${(now - last).toFixed(0)} ms, then tick ${n} arrived ${behind.toFixed(0)} ms behind schedule`);
      }
      if (!first) first = { now, n };
      lag = Math.max(lag, (now - first.now) - (n - first.n) * (1000 / 30));
      last = now;
    };
    ws.onclose = (e) => { clearInterval(timer); ev(`do-p${p}`, `closed ${e.code}, worst lag ${lag.toFixed(0)} ms`); resolve(e.code); };
  });
}
await Promise.all([player(0), player(1)]);
clearInterval(hbTimer); ping.kill(); echo.close();
const q = (a, p) => { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * s.length))]?.toFixed(0); };
console.log(`\nicmp rtt p50 ${q(pingRtts, .5)} p99 ${q(pingRtts, .99)}; echo rtt p50 ${q(echoRtts, .5)} p99 ${q(echoRtts, .99)} max ${q(echoRtts, 1)}; TCP retransmits on this Mac during the run: ${retrans() - r0}`);
console.log(`network: ${execSync("networksetup -getairportnetwork en0 2>/dev/null || true").toString().trim()} | ${execSync("route -n get default 2>/dev/null | grep interface || true").toString().trim()}`);
