// Heavy-work slots: a machine-wide limit on how many heavy jobs (a headless browser, bot
// raids, check.mjs, a map generator) run at once, shared by every session on this Mac. Many
// sessions each sizing work for the whole machine filled the 8 GB of memory and swapped.
//
//   import { heavySlot } from './heavy-slot.mjs';
//   await heavySlot('map-shot');   // waits for a free slot; freed when the process exits
//
//   node scripts/heavy-slot.mjs    // who holds the slots now, and the machine's load
//
// A slot is a lock file in /tmp/mes-heavy-slots (one fixed path so every session shares it)
// holding the owner's pid; a dead owner's slot is taken over. Child processes inherit
// HEAVY_SLOT_HELD, so check.mjs's gates and a script a slot holder spawns never wait on their
// parent. HEAVY_SLOTS=n changes the count (default 2); HEAVY_SLOTS=off skips the limit.
import { mkdirSync, openSync, readFileSync, readdirSync, unlinkSync, writeSync, closeSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { loadavg, cpus, totalmem } from 'node:os';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const DIR = process.env.HEAVY_SLOT_DIR ?? '/tmp/mes-heavy-slots'; // the env for tests
const POLL_MS = 2000;

function count() {
  const v = process.env.HEAVY_SLOTS;
  if (v === 'off') return 0;
  const n = Number(v);
  return Number.isInteger(n) && n > 0 ? n : 2;
}

function alive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    return e.code === 'EPERM';
  }
}

/** The slots' holders now, a dead holder's file removed on the way. */
export function holders() {
  let files = [];
  try {
    files = readdirSync(DIR).filter((f) => /^slot-\d+$/.test(f));
  } catch {
    return [];
  }
  const out = [];
  for (const f of files) {
    const path = resolve(DIR, f);
    let h;
    try {
      h = JSON.parse(readFileSync(path, 'utf8'));
    } catch {
      continue; // being written, or gone
    }
    if (!alive(h.pid)) {
      try {
        unlinkSync(path);
      } catch {}
      continue;
    }
    out.push({ slot: f, ...h });
  }
  return out;
}

function tryTake(i, what) {
  const path = resolve(DIR, `slot-${i}`);
  let fd;
  try {
    fd = openSync(path, 'wx');
  } catch {
    return null;
  }
  writeSync(fd, JSON.stringify({ pid: process.pid, what, cwd: process.cwd(), since: Date.now() }));
  closeSync(fd);
  return path;
}

/** Waits for a free heavy-work slot and holds it until the process exits. */
export async function heavySlot(what) {
  const n = count();
  if (!n || process.env.HEAVY_SLOT_HELD) return;
  try {
    mkdirSync(DIR, { recursive: true });
  } catch {
    console.error(`heavy-slot: can't use ${DIR}, running without a slot`);
    return;
  }
  let said = '';
  const t0 = Date.now();
  for (;;) {
    holders(); // clears dead holders' files
    for (let i = 0; i < n; i++) {
      const path = tryTake(i, what);
      if (!path) continue;
      process.env.HEAVY_SLOT_HELD = '1';
      const free = () => {
        try {
          unlinkSync(path);
        } catch {}
      };
      process.on('exit', free);
      for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP'])
        process.once(sig, () => {
          free();
          process.exit(128 + ({ SIGINT: 2, SIGTERM: 15, SIGHUP: 1 })[sig]);
        });
      if (said) console.error(`heavy-slot: got a slot after ${Math.round((Date.now() - t0) / 1000)}s`);
      return;
    }
    const busy = holders()
      .map((h) => h.what)
      .join(', ');
    const line = `heavy-slot: waiting for a slot (${n} busy: ${busy})`;
    if (line !== said) console.error(line);
    said = line;
    await new Promise((r) => setTimeout(r, POLL_MS));
  }
}

/**
 * A slot for a one-off `vitest run`, called from every vitest config. Watch mode and the
 * editor's test extension are skipped: they stay open and would hold a slot for good.
 */
export async function vitestSlot() {
  const a = process.argv;
  const once = a.includes('run') || a.includes('--run') || a.includes('--watch=false');
  if (once && !a.includes('--watch') && !a.includes('watch')) await heavySlot('vitest');
}

// ---- Run directly: the slots and the machine's load.
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const n = count();
  const hs = holders();
  console.log(`slots: ${hs.length} of ${n || 'unlimited'} held`);
  for (const h of hs)
    console.log(`  ${h.slot}  pid ${h.pid}  ${h.what}  ${Math.round((Date.now() - h.since) / 1000)}s`);
  const [l1] = loadavg();
  console.log(`load: ${l1.toFixed(1)} on ${cpus().length} cores, ${(totalmem() / 2 ** 30).toFixed(0)} GB`);
  try {
    const swap = execFileSync('sysctl', ['-n', 'vm.swapusage'], { encoding: 'utf8' }).trim();
    console.log(`swap: ${swap}`);
  } catch {}
}
