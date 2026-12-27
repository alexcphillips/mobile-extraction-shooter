// Two browsers in one party raid on the raid server (docs/coop.md C14's test): two fresh
// accounts make a party, the leader starts it, both pages go in, one walks,
// and each is screenshotted. Prints the page errors.
// Usage: node scripts/raid-bench/party-browsers.mjs [--base http://localhost:5190]
//          [--raid port] [--secs 20] [--out dir]
// Local dev servers only, unless --live (it makes two accounts wherever it points).
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright';

const { values: o } = parseArgs({
  options: {
    base: { type: 'string', default: 'http://localhost:5190' },
    raid: { type: 'string', default: 'calder' },
    secs: { type: 'string', default: '20' },
    out: { type: 'string', default: '.' },
    live: { type: 'boolean', default: false },
  },
});
const host = new URL(o.base).hostname;
if (!o.live && !/^(localhost|127\.|192\.168\.|10\.)/.test(host))
  throw new Error(`refusing ${host} without --live: it makes accounts there`);
mkdirSync(o.out, { recursive: true });

await (await import("../heavy-slot.mjs")).heavySlot("party-browsers");
const browser = await chromium.launch();
const players = [];
for (const role of ['leader', 'member']) {
  const context = await browser.newContext({ viewport: { width: 960, height: 540 } });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  const username = `p${Date.now().toString(36).slice(-6)}${role[0]}`;
  const res = await page.request.post(`${o.base}/api/register`, {
    data: { username, password: 'hunter22' },
  });
  if (!res.ok()) throw new Error(`register: ${res.status()} ${await res.text()}`);
  players.push({ role, page, errors, username });
}
const [leader, member] = players;
const api = async (p, path, data) => {
  const res = await p.page.request.post(`${o.base}/api${path}`, { data: data ?? {} });
  const json = await res.json().catch(() => null);
  if (!res.ok()) throw new Error(`${p.role} ${path}: ${res.status()} ${JSON.stringify(json)}`);
  return json;
};

const made = await api(leader, '/party');
await api(member, '/party/join', { code: made.party.code });
for (const p of players) await p.page.goto(`${o.base}/`);
await leader.page.waitForTimeout(5000);
// After the menus load: the leader's menu picks its own raid, which clears everyone's ready.
await api(leader, '/party/raid', { raid: o.raid });
await api(member, '/party/ready', { ready: true });
// Online once each menu's heartbeat has gone: try the start until it takes.
for (let i = 0; ; i++) {
  await leader.page.waitForTimeout(2000);
  try {
    await api(leader, '/party/start');
    break;
  } catch (err) {
    const seen = await leader.page.request.get(`${o.base}/api/party`).then((r) => r.json());
    console.log(JSON.stringify(seen.party?.members?.map((m) => [m.username, m.online, m.ready])));
    if (i > 15) throw err;
  }
}
console.log(`party of ${leader.username} and ${member.username} started`);
await leader.page.waitForTimeout(Number(o.secs) * 1000);
// The leader walks forward for 3 s; the member should see them move.
await leader.page.mouse.click(480, 270);
await leader.page.keyboard.down('w');
await leader.page.waitForTimeout(3000);
await leader.page.keyboard.up('w');
await leader.page.waitForTimeout(1000);
for (const p of players) {
  const file = resolve(o.out, `party-${p.role}.png`);
  await p.page.screenshot({ path: file });
  const text = (await p.page.locator('body').innerText()).slice(0, 300);
  console.log(`${p.role}: ${file}\n  text: ${text.replace(/\s+/g, ' ')}`);
  if (p.errors.length) console.log(`  errors:\n    ${p.errors.slice(0, 8).join('\n    ')}`);
}
await browser.close();
