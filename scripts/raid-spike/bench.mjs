// Local baseline: the spike's raid in Node, as fast as it goes. node bench.mjs [map] [seconds]
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { build } from 'esbuild';
const dir = import.meta.dirname;
const map = process.argv[2] ?? 'calder';
const secs = Number(process.argv[3] ?? 180);
const res = await build({ entryPoints: [`${dir}/raid.ts`], bundle: true, write: false, format: 'esm', platform: 'node', logLevel: 'silent', nodePaths: [new URL('../../node_modules', import.meta.url).pathname] });
(await import('node:fs')).writeFileSync(`${dir}/.raid.bundle.mjs`, res.outputFiles[0].text);
const lib = await import(`${dir}/.raid.bundle.mjs`);
const gz = (f) => gunzipSync(readFileSync(`${dir}/public/${f}`));
let t = performance.now();
const content = JSON.parse(gz('content.dat'));
const m = JSON.parse(gz(`${map}-map.dat`));
const navBytes = new Uint8Array(gz(`${map}-nav.dat`));
const tParse = performance.now() - t; t = performance.now();
if (process.env.SHARED) { lib.MODE.shared = true; lib.MODE.every = Number(process.env.SHARED); }
const r = lib.setupRaid(content, m, navBytes, 2);
const tSetup = performance.now() - t;
global.gc?.();
console.log(`parse ${tParse.toFixed(0)} ms, setup ${tSetup.toFixed(0)} ms, enemies ${r.enemies}, heap ${(process.memoryUsage().heapUsed / 1e6).toFixed(0)} MB, rss ${(process.memoryUsage().rss / 1e6).toFixed(0)} MB`);
const ticks = [], sizes = [], steps = [];
let fightMax = 0, fightSum = 0;
for (let i = 0; i < secs * 30; i++) {
  const hunt = i > 30 * 10; // roam the first 10 s
  const inputs = {};
  for (const c of r.players) inputs[c.id] = lib.botInput(r, c, hunt);
  const a = performance.now();
  const s = lib.tick(r, inputs);
  ticks.push(performance.now() - a);
  steps.push(lib.stepMs);
  sizes.push(...s);
  if (i % 1800 === 0) { global.gc?.(); console.log(`t ${i / 30}s heap ${(process.memoryUsage().heapUsed / 1e6).toFixed(0)} MB ents ${r.sim.entities.length} ground ${r.sim.ground?.length ?? '-'} loot ${r.sim.loot?.length ?? '-'}`); }
  const f = lib.fighting(r); fightMax = Math.max(fightMax, f); fightSum += f;
}
const q = (arr, p) => { const s = [...arr].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
console.log(`ticks ${ticks.length}: mean ${mean(ticks).toFixed(2)} p99 ${q(ticks, 0.99).toFixed(2)} max ${q(ticks, 1).toFixed(2)} ms; >10ms ${ticks.filter((x) => x > 10).length}, >33ms ${ticks.filter((x) => x > 33).length}`);
console.log(`patch per player: mean ${(mean(sizes) / 1e3).toFixed(1)} kB p99 ${(q(sizes, 0.99) / 1e3).toFixed(1)} kB; seeing a target: mean ${(fightSum / ticks.length).toFixed(1)} max ${fightMax}; alive enemies ${r.sim.entities.filter((e) => e.ai && !e.health.dead).length}`);
console.log(`step only: mean ${mean(steps).toFixed(2)} p99 ${q(steps, 0.99).toFixed(2)} max ${q(steps, 1).toFixed(2)} ms; worst ticks at ${ticks.map((x, i) => [x, i]).sort((a, b) => b[0] - a[0]).slice(0, 5).map(([x, i]) => `${i}:${x.toFixed(0)}`).join(' ')}`);
console.log(`heap after ${(process.memoryUsage().heapUsed / 1e6).toFixed(0)} MB`);
