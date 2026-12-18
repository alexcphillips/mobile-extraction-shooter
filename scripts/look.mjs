// Opens the game in a headless browser, signed in as the local test account, does a few
// clicks and saves a screenshot, so Claude can see a UI change (2026-11-09, the user's
// request). Needs `npm run dev` (Vite on 5180 and the Worker on 8787).
//
//   node scripts/look.mjs [--phone] [--size 1440x900] [--click <selector>]... \
//     [--drag <selector>@<dx>,<dy>]... [--wait <ms>] [--out <file.png>] [--base <url>]
//     [--path <p>] [--query <q>] [--fresh]
//
// --click takes a Playwright selector ("text=Stash", "[aria-label='Loadout: open stash']")
// and can be given several times, run in order. --phone is an iPhone 15 held sideways, as
// the game wants (touch, no hover), which the inventory lays out differently from a PC.
// --drag presses the mouse on a selector's element, moves it by dx,dy px and lets go, run
// after the clicks in order (a window's title bar: "[role=dialog] h2@600,0"). Ending it
// with ! holds the mouse down for the shot, to see what lights up mid-drag.
// --fresh signs in with a new account (a new character's starting kit) instead of the
// shared test one.
// --path opens another page of the dev server, e.g. /uikit.html (the UI kit's proving page).
// --query adds a query string to the page (not the API), e.g. "victory" for the dev victory screen.
// --eval runs a JS expression in the page after the clicks, before the shot, and prints its
// result as JSON: to measure a layout (sizes, overflow) rather than read it off the picture,
// or to set up the shot (scroll a panel).
import { chromium, devices } from 'playwright';

/** The test account: on the local dev database only, so its password needn't be secret. */
const TEST_USER = 'claude-test';
const TEST_PASSWORD = 'claude-test-local';

const args = process.argv.slice(2);
const opt = { base: 'http://localhost:5180', size: '1440x900', clicks: [], wait: 600 };
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a === '--phone') opt.phone = true;
  else if (a === '--fresh') opt.fresh = true;
  else if (a === '--size') opt.size = args[++i];
  else if (a === '--click') opt.clicks.push(args[++i]);
  else if (a === '--drag') (opt.drags ??= []).push(args[++i]);
  else if (a === '--wait') opt.wait = Number(args[++i]);
  else if (a === '--out') opt.out = args[++i];
  else if (a === '--base') opt.base = args[++i];
  else if (a === '--path') opt.path = args[++i];
  else if (a === '--query') opt.query = args[++i];
  else if (a === '--eval') opt.eval = args[++i];
  else throw new Error(`unknown option ${a}`);
}
opt.out ??= `look-${Date.now()}.png`;

// Never sign in anywhere but a dev server on this machine or the LAN.
const host = new URL(opt.base).hostname;
if (!/^(localhost|127\.|192\.168\.|10\.)/.test(host))
  throw new Error(`refusing to sign in to ${host}: local dev servers only`);

const [w, h] = opt.size.split('x').map(Number);
await (await import("./heavy-slot.mjs")).heavySlot("look");
const browser = await chromium.launch();
const context = await browser.newContext(
  opt.phone ? devices['iPhone 15 landscape'] : { viewport: { width: w, height: h } },
);
const page = await context.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));

const login = opt.fresh
  ? { username: `t${Date.now().toString(36)}`, password: TEST_PASSWORD }
  : { username: TEST_USER, password: TEST_PASSWORD };
let res = await page.request.post(`${opt.base}/api/login`, { data: login });
// The first time on this database (or with --fresh), the account isn't there yet.
if (!res.ok() && (await res.json().catch(() => null))?.error === 'wrong-login')
  res = await page.request.post(`${opt.base}/api/register`, { data: login });
if (!res.ok()) throw new Error(`sign-in failed: ${res.status()} ${await res.text()}`);

await page.goto(`${opt.base}${opt.path ?? '/'}${opt.query ? `?${opt.query}` : ''}`);
await page.waitForLoadState('networkidle');
for (const sel of opt.clicks) {
  // A phone taps: a click is a mouse pointer, which puts the game in desktop mode.
  if (opt.phone) await page.locator(sel).first().tap();
  else await page.locator(sel).first().click();
  // Past the inventory's double-tap window (350 ms), so a tap's open isn't canceled by the next.
  await page.waitForTimeout(450);
}
for (const drag of opt.drags ?? []) {
  const hold = drag.endsWith('!');
  const d = hold ? drag.slice(0, -1) : drag;
  const at = d.lastIndexOf('@');
  const [dx, dy] = d.slice(at + 1).split(',').map(Number);
  const box = await page.locator(d.slice(0, at)).first().boundingBox();
  if (!box) throw new Error(`nothing to drag at ${d}`);
  const x = box.x + Math.min(20, box.width / 2);
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx, y + dy, { steps: 8 });
  if (!hold) await page.mouse.up();
}
await page.waitForTimeout(opt.wait);
const evaluated = opt.eval ? await page.evaluate(opt.eval) : undefined;
if (opt.eval) await page.waitForTimeout(150);
await page.screenshot({ path: opt.out });
console.log(`signed in as ${login.username}; saved ${opt.out}`);
if (opt.eval) console.log(JSON.stringify(evaluated, null, 1));
if (errors.length) console.log(`page errors:\n  ${errors.join('\n  ')}`);
await browser.close();
