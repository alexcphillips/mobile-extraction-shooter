// Two scripted players for the spike: node drive.mjs <wss base> <room> <secs> [map]
const [base, room, secs = '60', map = 'calder', every = '0'] = process.argv.slice(2);
const t0 = Date.now();
const log = (...a) => console.log(`[${((Date.now() - t0) / 1000).toFixed(1)}s]`, ...a);
const rtts = [];
const gaps = [];
let first = null, drift = 0;
function player(p) {
  return new Promise((resolve) => {
    const ws = new WebSocket(`${base}/raid/${room}?p=${p}&secs=${secs}&map=${map}&every=${every}${process.env.IDLE ? '&idle=1' : ''}`);
    let ticks = 0, bytes = 0, last = 0, timer;
    ws.onopen = () => {
      log(`p${p} open`);
      // Inputs at 15 Hz (two ticks a message), a ping a second.
      let n = 0;
      timer = setInterval(() => {
        n++;
        ws.send(JSON.stringify(n % 15 === 0 ? { t: 'ping', at: Date.now() } : { t: 'in', n, moveX: 0, moveY: 1, yaw: 0.1, pitch: 0, fire: n % 4 < 2 }));
      }, 1000 / 15);
    };
    ws.onmessage = (ev) => {
      const s = String(ev.data);
      if (s.startsWith('{"t":"tick"')) {
        const now = performance.now();
        if (last) gaps.push(now - last);
        const n = Number(/"n":(\d+)/.exec(s)[1]) / (process.env.IDLE ? 1 : 1);
        if (p === 0) { if (!first) first = { now, n }; else drift = Math.max(drift, (now - first.now) - (n - first.n) * (1000 / 30)); }
        last = now; ticks++; bytes += s.length;
        return;
      }
      const m = JSON.parse(s);
      if (m.t === 'pong') rtts.push(Date.now() - m.at);
      else if (p === 0 || m.t !== 'stats') log(`p${p}`, s.slice(0, 600));
    };
    ws.onclose = (ev) => { clearInterval(timer); log(`p${p} closed ${ev.code} ${ev.reason} after ${ticks} ticks, ${(bytes / 1e6).toFixed(1)} MB`); resolve(); };
    ws.onerror = (ev) => log(`p${p} error`, ev.message ?? '');
  });
}
await Promise.all([player(0), new Promise((r) => setTimeout(r, 500)).then(() => player(1))]);
const q = (a, p) => { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * s.length))]?.toFixed(0); };
log(`rtt ms p50 ${q(rtts, 0.5)} p95 ${q(rtts, 0.95)} max ${q(rtts, 1)}; worst lag behind 30 Hz ${drift.toFixed(0)} ms; tick gaps ms p50 ${q(gaps, 0.5)} p99 ${q(gaps, 0.99)} max ${q(gaps, 1)}`);
