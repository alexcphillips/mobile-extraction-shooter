// Path search cost and AI behavior, measured (DS-4). Off by default: run with
//   PATH_BENCH=1 npx vitest run packages/client/src/path-bench.test.ts | grep PATHBENCH
// Prints one JSON line per measurement, tagged PATHBENCH. PATH_BENCH=off plans every
// search as before the coarse graph, for a before and after on the same code, for a before/after table.
import {
  CollisionWorld,
  createRng,
  nextFloat,
  createState,
  fillLootContainers,
  NavGrid,
  openExtractions,
  placeLootContainers,
  rollLootSpawns,
  spawnCharacter,
  squadLeader,
  startEnemies,
  startRaid,
  step,
  syncDoors,
  TICK_RATE,
} from '@mes/shared';
import { beforeAll, describe, it, vi } from 'vitest';
import * as pathModule from '../../shared/src/nav/path';
import { NavRegions, REGIONS } from '../../shared/src/nav/regions';
import { ROUTES } from '../../shared/src/sim/routes';
import {
  ensureMaps,
  loadEnemies,
  loadItems,
  loadLootBlends,
  loadLootContainers,
  loadLootTables,
  loadMap,
  loadRaid,
} from './content';

// Maps are fetched when first needed (content.ts → ensureMap): all of them, for these.
beforeAll(() => ensureMaps());

// Every findPath the AI makes is timed.
const timing = {
  on: false,
  ms: [] as number[],
  results: { found: 0, partial: 0, none: 0 },
  slow: [] as object[],
};
vi.mock('../../shared/src/nav/path', async (importOriginal) => {
  const real = await importOriginal<typeof pathModule>();
  return {
    ...real,
    findPath: (...args: Parameters<typeof real.findPath>) => {
      if (!timing.on) return real.findPath(...args);
      const t = performance.now();
      const r = real.findPath(...args);
      const ms = performance.now() - t;
      timing.ms.push(ms);
      timing.results[r]++;
      const [nav, from, to, , avoid, greed] = args;
      if (ms > 4 && from >= 0 && to >= 0) {
        // Again, to tell a slow search from a stall of the machine.
        const t2 = performance.now();
        real.findPath(nav, from, to, [], avoid, greed);
        const again = +(performance.now() - t2).toFixed(1);
        timing.slow.push({
          again,
          route: Math.round(
            nav.regions.route(from, to, nav.nodeX(to), nav.nodeY(to), nav.nodeZ(to), avoid),
          ),
          ms: +ms.toFixed(1),
          r,
          d: Math.round(
            Math.hypot(nav.nodeX(from) - nav.nodeX(to), nav.nodeZ(from) - nav.nodeZ(to)),
          ),
          dy: +(nav.nodeY(to) - nav.nodeY(from)).toFixed(1),
          same: nav.component[from] === nav.component[to],
          greed,
          avoid: !!avoid?.spots.length,
        });
      }
      return r;
    },
  };
});

const BENCH = !!import.meta.env.PATH_BENCH;
const log = (o: object): void => console.log('PATHBENCH ' + JSON.stringify(o));

function stats(ms: number[]): { n: number; median: number; p95: number; max: number } {
  const s = [...ms].sort((a, b) => a - b);
  const at = (f: number): number =>
    +(s[Math.min(s.length - 1, Math.floor(f * s.length))] ?? 0).toFixed(3);
  return { n: s.length, median: at(0.5), p95: at(0.95), max: +(s[s.length - 1] ?? 0).toFixed(3) };
}

/** Random pairs in the biggest component, sorted into short, long and long between floors. */
function searches(id: string): void {
  const map = loadMap(id);
  const world = new CollisionWorld(map.world);
  const t0 = performance.now();
  const nav = new NavGrid(world);
  const buildMs = performance.now() - t0;
  const sizes = nav.componentSizes;
  const main = sizes.indexOf(Math.max(...sizes));
  const nodes: number[] = [];
  for (let n = 0; n < nav.nodeCount; n++) if (nav.component[n] === main) nodes.push(n);
  const r0 = performance.now();
  const doorLinks = (nav as unknown as { doorLinks: Int32Array[] }).doorLinks;
  const again = new NavRegions(nav, doorLinks, []);
  const regionsMs = performance.now() - r0;
  log({
    map: id,
    nodes: nav.nodeCount,
    main: nodes.length,
    buildMs: +buildMs.toFixed(1),
    regions: again.count,
    regionsMs: +regionsMs.toFixed(1),
    regionsKB: Math.round(nav.regions.bytes / 1024),
  });
  const rng = createRng(1234);
  const want = 150;
  const kinds = {
    short: [] as [number, number][],
    long: [] as [number, number][],
    floors: [] as [number, number][],
  };
  for (let tries = 0; tries < 2e6; tries++) {
    const a = nodes[Math.floor(nextFloat(rng) * nodes.length)]!;
    const b = nodes[Math.floor(nextFloat(rng) * nodes.length)]!;
    const d = Math.hypot(nav.nodeX(a) - nav.nodeX(b), nav.nodeZ(a) - nav.nodeZ(b));
    const dy = Math.abs(nav.nodeY(a) - nav.nodeY(b));
    const k = d < 30 && d > 5 ? 'short' : d >= 50 && dy > 2.5 ? 'floors' : d >= 50 ? 'long' : null;
    if (k && kinds[k].length < want) kinds[k].push([a, b]);
    if (Object.values(kinds).every((l) => l.length >= want)) break;
  }
  const out: number[] = [];
  for (const greed of [1, 2]) {
    for (const [kind, pairs] of Object.entries(kinds)) {
      const ms: number[] = [];
      const res = { found: 0, partial: 0, none: 0 };
      let len = 0;
      let straightLen = 0;
      for (const [a, b] of pairs) {
        const t = performance.now();
        const r = pathModule.findPath(nav, a, b, out, undefined, greed);
        ms.push(performance.now() - t);
        res[r]++;
        for (let i = 3; i < out.length; i += 3)
          len += Math.hypot(out[i]! - out[i - 3]!, out[i + 2]! - out[i - 1]!);
        straightLen += Math.hypot(nav.nodeX(a) - nav.nodeX(b), nav.nodeZ(a) - nav.nodeZ(b));
      }
      log({ map: id, greed, kind, ...stats(ms), ...res, stretch: +(len / straightLen).toFixed(3) });
    }
  }
}

/** Headless raids, you peaceful at a spawn: the AI's path searches and what it did. */
function raids(id: string, seeds: number[], minutes: number): void {
  const raid = loadRaid(id);
  const map = loadMap(raid.map);
  const items = loadItems();
  const tables = loadLootTables();
  const { types, loadouts } = loadEnemies();
  const kinds = loadLootContainers();
  const world = new CollisionWorld(map.world);
  const nav = new NavGrid(world);
  const patrols = new Map(map.patrols.map((p) => [p.id, p]));
  const spawns = map.markers.filter((m) => m.type === 'playerSpawn');
  const all: number[] = [];
  const steps: number[] = [];
  for (const seed of seeds) {
    const sim = createState(seed);
    const spawn = spawns[seed % spawns.length]!;
    const player = spawnCharacter(sim, world, spawn.x, spawn.z, spawn.yaw, spawn.y + 0.5);
    player.admin = {
      infiniteHealth: true,
      infiniteAmmo: false,
      peaceful: true,
      infiniteConsumables: false,
    };
    placeLootContainers(sim, map, kinds);
    fillLootContainers(sim, map, items, tables, kinds, loadLootBlends());
    rollLootSpawns(sim, map, items, tables, loadLootBlends());
    startRaid(sim, map, minutes * 60 + 10);
    openExtractions(sim, player, spawn);
    syncDoors(sim, world, nav);
    startEnemies(sim, world, map, items, { types, loadouts, tables, patrols });
    timing.ms = [];
    timing.results = { found: 0, partial: 0, none: 0 };
    timing.slow = [];
    const slowTicks: number[] = [];
    timing.on = true;
    let shots = 0;
    const deaths: Record<string, number> = {};
    let leaves = 0;
    let walked = 0;
    const last = new Map<number, [number, number]>();
    const alive: number[] = [];
    const ground = { leaderSecs: 0, inside: 0, closest: Infinity, entered: new Set<number>() };
    for (let t = 0; t < minutes * 60 * TICK_RATE; t++) {
      const s0 = performance.now();
      step(sim, world, items, {}, nav);
      const sms = performance.now() - s0;
      steps.push(sms);
      if (sms > 4) slowTicks.push(Math.round(sms));
      for (const e of sim.events) {
        if (e.type === 'shot') shots++;
        else if (e.type === 'death') {
          const c = sim.entities.find((x) => x.id === e.target);
          const f = c?.ai?.faction ?? 'scav';
          deaths[f] = (deaths[f] ?? 0) + 1;
        } else if (e.type === 'leave') leaves++;
      }
      if (t % TICK_RATE === 0) {
        bossGround(sim, ground);
        for (const c of sim.entities) {
          if (!c.ai || c.health.dead) continue;
          const p = last.get(c.id);
          if (p) walked += Math.hypot(c.x - p[0], c.z - p[1]);
          last.set(c.id, [c.x, c.z]);
        }
      }
      if (t > 0 && t % (5 * 60 * TICK_RATE) === 0)
        alive.push(sim.entities.filter((c) => c.ai && !c.health.dead).length);
    }
    timing.on = false;
    all.push(...timing.ms);
    log({
      map: id,
      seed,
      searches: stats(timing.ms),
      ...timing.results,
      shots,
      deaths,
      leaves,
      walkedKm: +(walked / 1000).toFixed(2),
      aliveEvery5min: alive,
      bossGround: {
        leaderSecs: ground.leaderSecs,
        inside: ground.inside,
        leadersIn: ground.entered.size,
        closest: Math.round(ground.closest),
      },
      slowSearches: timing.slow,
      ticksOver4ms: slowTicks.length,
      worstTicks: slowTicks.sort((a, b) => b - a).slice(0, 5),
    });
  }
  const st = stats(steps);
  log({
    map: id,
    raids: seeds.length,
    searches: stats(all),
    stepMean: +(steps.reduce((a, b) => a + b, 0) / steps.length).toFixed(3),
    stepP95: st.p95,
    stepMax: st.max,
  });
}

/**
 * DS-4's open question: do PMC squad leaders keep out of ROUTES.bossPathRadius of a living
 * boss's patrol while bossPathFor runs? Called once a second: leader-seconds counted, those
 * inside, the leaders who went in, and the closest any came.
 */
function bossGround(
  sim: ReturnType<typeof createState>,
  g: { leaderSecs: number; inside: number; closest: number; entered: Set<number> },
): void {
  const start = sim.waves?.start;
  if (start === undefined || (sim.tick - start) / TICK_RATE > ROUTES.bossPathFor) return;
  const spots: [number, number][] = [];
  for (const e of sim.entities) {
    const a = e.ai;
    if (!a || e.health.dead || a.faction !== 'boss') continue;
    if (a.patrol.length === 0) spots.push([a.homeX, a.homeZ]);
    for (let i = 0; i < a.patrol.length; i += 3) spots.push([a.patrol[i]!, a.patrol[i + 2]!]);
  }
  if (!spots.length) return;
  for (const c of sim.entities) {
    if (c.ai?.faction !== 'pmc' || c.health.dead || squadLeader(sim, c) !== c) continue;
    let d = Infinity;
    for (const [x, z] of spots) d = Math.min(d, Math.hypot(c.x - x, c.z - z));
    g.leaderSecs++;
    g.closest = Math.min(g.closest, d);
    if (d < ROUTES.bossPathRadius) {
      g.inside++;
      g.entered.add(c.id);
    }
  }
}

describe.skipIf(!BENCH)('path bench', () => {
  if (import.meta.env.PATH_BENCH === 'off') REGIONS.longPath = Infinity;
  if (import.meta.env.PATH_TILE) REGIONS.tile = +import.meta.env.PATH_TILE;
  if (import.meta.env.PATH_GREED) REGIONS.greed = +import.meta.env.PATH_GREED;
  it.skipIf(import.meta.env.PATH_ONLY === 'raids')(
    'searches on Port',
    () => searches('calder'),
    600_000,
  );
  it(
    'raids on Port',
    () => raids('calder', (import.meta.env.PATH_SEEDS ?? '1,2,3,4,5,6').split(',').map(Number), 20),
    3_600_000,
  );
});
