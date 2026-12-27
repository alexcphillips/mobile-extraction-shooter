// Where does the sim make garbage? Plays the raid benchmark's raid (runs repeat exactly, so
// two runs compare) for some seconds under V8's sampling heap profiler and prints how much
// the sim step allocated a tick and the functions that allocated it, with their callers.
// Garbage in the sim becomes collector pauses on the phone and on the raid server alike.
//
//   node scripts/raid-bench/alloc-profile.mjs [map=port] [players=2] [secs=60] [from=0]
//
// Run bench.mjs first: it prepares the maps. Only the sim step is measured (not the sync or
// the send). V8 boxes a fraction passed to or returned from a call it didn't inline, so a
// function at the top with no allocation in sight is often passing numbers to one.
import { Session } from 'node:inspector/promises';
import { inputsAt, loadRaid } from './common.mjs';

const [map = 'calder', players = '2', secs = '60', at = '0'] = process.argv.slice(2);
const { lib, r } = await loadRaid(map, Number(players));
const TICKS = Math.round(Number(secs) * 30);
const from = Number(at);
const cost = { step: 0, diff: 0, send: 0, bytes: 0 };
for (let i = 0; i < from; i++) lib.tick(r, inputsAt(lib, r, i), cost);

const session = new Session();
session.connect();
await session.post('HeapProfiler.enable');
await session.post('HeapProfiler.startSampling', {
  samplingInterval: 1024,
  includeObjectsCollectedByMinorGC: true,
  includeObjectsCollectedByMajorGC: true,
});
for (let i = from; i < from + TICKS; i++)
  lib.step(r.sim, r.world, r.items, inputsAt(lib, r, i), r.nav);
const { profile } = await session.post('HeapProfiler.stopSampling');
session.disconnect();

const name = (f) => `${f.functionName || '(anon)'} ${f.url.split('/').pop()?.replace(/\?.*$/, '')}:${f.lineNumber + 1}`;
const sites = new Map();
let total = 0;
const walk = (n, stack) => {
  const own = /node:|^$/.test(n.callFrame.url) ? stack : [name(n.callFrame), ...stack].slice(0, 3);
  if (n.selfSize) {
    const key = (own === stack ? `${n.callFrame.functionName || '(native)'} in ` : '') + own.join(' <- ');
    sites.set(key, (sites.get(key) ?? 0) + n.selfSize);
    total += n.selfSize;
  }
  for (const c of n.children) walk(c, own);
};
walk(profile.head, []);
console.log(
  `${map}, ${players} players, ticks ${from}–${from + TICKS - 1}: ${(total / 1048576).toFixed(1)} MB, ${(total / 1024 / TICKS).toFixed(1)} KB a tick (sampled); AI alive ${lib.aliveAi(r)}`,
);
for (const [k, b] of [...sites].sort((a, b) => b[1] - a[1]).slice(0, 20))
  console.log(`${(b / 1048576).toFixed(1).padStart(7)} MB  ${k}`);
