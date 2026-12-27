// Why was that tick slow? Replays the raid benchmark's raid to a tick (bench.mjs prints the
// worst ticks' numbers; runs repeat exactly) and profiles the sim step of the ticks from
// there, printing where their time went.
//
//   node scripts/raid-bench/tick-profile.mjs <map> <players> <tick> [count=3]
//
// Run bench.mjs first: it prepares the maps. The sync and the send aren't run, so a tick
// that was slow only there won't be. Profiles are sampled every 50 µs.
import { Session } from 'node:inspector/promises';
import { inputsAt, loadRaid } from './common.mjs';

const [map = 'calder', players = '10', at = '0', count = '3'] = process.argv.slice(2);
const { lib, r } = await loadRaid(map, Number(players));
const from = Number(at);
const cost = { step: 0, diff: 0, send: 0, bytes: 0 };
for (let i = 0; i < from; i++) lib.tick(r, inputsAt(lib, r, i), cost);

const session = new Session();
session.connect();
await session.post('Profiler.enable');
await session.post('Profiler.setSamplingInterval', { interval: 50 });
const times = [];
await session.post('Profiler.start');
for (let i = from; i < from + Number(count); i++) {
  const t = performance.now();
  lib.step(r.sim, r.world, r.items, inputsAt(lib, r, i), r.nav);
  times.push(performance.now() - t);
}
const { profile } = await session.post('Profiler.stop');
session.disconnect();

// Time per sample, then each function's own time and its time including what it called.
const nodes = new Map(profile.nodes.map((n) => [n.id, n]));
const parent = new Map();
for (const n of profile.nodes) for (const c of n.children ?? []) parent.set(c, n.id);
const self = new Map();
const total = new Map();
const name = (n) => {
  const f = n.callFrame;
  const file = f.url.split('/').pop()?.replace(/\?.*$/, '') ?? '';
  return `${f.functionName || '(anon)'} ${file}:${f.lineNumber + 1}`;
};
profile.samples.forEach((id, i) => {
  const us = profile.timeDeltas[i + 1] ?? 0;
  let n = nodes.get(id);
  self.set(name(n), (self.get(name(n)) ?? 0) + us);
  const seen = new Set();
  for (; n; n = nodes.get(parent.get(n.id))) {
    const k = name(n);
    if (seen.has(k)) continue;
    seen.add(k);
    total.set(k, (total.get(k) ?? 0) + us);
  }
});
const top = (m, k) =>
  [...m]
    .filter(([f]) => !/^\(|^(anon) :0/.test(f))
    .sort((a, b) => b[1] - a[1])
    .slice(0, k)
    .map(([f, us]) => `  ${(us / 1000).toFixed(1).padStart(6)} ms  ${f}`)
    .join('\n');
console.log(
  `${map}, ${players} players, ticks ${from}–${from + Number(count) - 1}: step ${times.map((t) => t.toFixed(1)).join(', ')} ms`,
);
console.log(`AI alive ${lib.aliveAi(r)}, entities ${r.sim.entities.length}`);
console.log(`own time:\n${top(self, 15)}`);
console.log(`with what it called:\n${top(total, 25)}`);
