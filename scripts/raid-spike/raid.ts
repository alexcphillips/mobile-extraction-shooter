// The spike's raid: set up as the client's host does (play/index.ts), without drawing.
// Shared by the local Node baseline (bench.mjs) and the Durable Object (worker.ts).
import {
  CollisionWorld,
  NavGrid,
  apply,
  createRng,
  createState,
  diff,
  equipLoadout,
  fillLootContainers,
  markBrought,
  openExtractions,
  placeLootContainers,
  readNavBake,
  rollLootSpawns,
  spawnCharacter,
  startEnemies,
  startRaid,
  step,
  strip,
  type Character,
  type PlayerInput,
  type SimState,
} from '../../packages/shared/src/index';
import { playerKit } from '../bot-raids/player-kit';

const OMIT: ReadonlySet<string> = new Set(['rng', 'events', 'ai', 'waves']);

export interface Content {
  items: [string, any][];
  enemies: [string, any][];
  loadouts: [string, any][];
  lootTables: [string, any][];
  lootContainers: [string, any][];
  lootBlends?: [string, any][];
}

export interface Raid {
  sim: SimState;
  world: CollisionWorld;
  nav: NavGrid;
  items: Map<string, any>;
  players: Character[];
  mirrors: unknown[];
  enemies: number;
}

/** A raid of `map` with `players` players (each at its own spawn, as in PvP), all enemies in. */
export function setupRaid(content: Content, map: any, navBytes: Uint8Array, players = 2): Raid {
  const items = new Map(content.items);
  const types = new Map(content.enemies);
  const loadouts = new Map(content.loadouts);
  const tables = new Map(content.lootTables);
  const kinds = new Map(content.lootContainers);
  const blends = new Map(content.lootBlends ?? []);
  const patrols = new Map((map.patrols ?? []).map((p: any) => [p.id, p]));
  const world = new CollisionWorld(map.world);
  const bake = readNavBake(navBytes);
  if (!bake) throw new Error('nav bake unreadable');
  const nav = new NavGrid(world, bake);
  const sim = createState(12345);
  sim.hearingScale = map.hearingScale ?? 1;
  const spawns = map.markers.filter((m: any) => m.type === 'playerSpawn');
  const out: Character[] = [];
  for (let i = 0; i < players; i++) {
    const s = spawns[(i * 3) % spawns.length];
    const c = spawnCharacter(sim, world, s.x, s.z, s.yaw, s.y + 0.5);
    equipLoadout(c, items as any, playerKit(items as any) as any, sim.rng);
    markBrought(c);
    // Can't die and never runs dry, so the fighting goes on for the whole raid.
    c.admin = {
      infiniteHealth: true,
      infiniteAmmo: true,
      peaceful: false,
      infiniteConsumables: true,
    };
    out.push(c);
  }
  placeLootContainers(sim, map, kinds as any);
  fillLootContainers(sim, map, items as any, tables as any, kinds as any, blends as any);
  rollLootSpawns(sim, map, items as any, tables as any, blends as any);
  startRaid(sim, map, 60 * 60);
  for (let i = 0; i < out.length; i++)
    openExtractions(sim, out[i], spawns[(i * 3) % spawns.length]);
  const enemies = startEnemies(sim, world, map, items as any, {
    types: types as any,
    loadouts: loadouts as any,
    tables: tables as any,
    patrols: patrols as any,
  }).length;
  const mirrors = out.map(() => strip(sim, OMIT));
  return { sim, world, nav, items, players: out, mirrors, enemies };
}

const idle = (): PlayerInput => ({
  moveX: 0,
  moveY: 0,
  yaw: 0,
  pitch: 0,
  sprint: false,
  crouch: false,
  jump: false,
  fire: false,
  aim: false,
  reload: false,
});

/**
 * A bot's input: runs at the nearest live enemy, and fires once within 50 m. With `hunt`
 * off it walks a slow circle and never fires (roaming load only).
 */
export function botInput(r: Raid, c: Character, hunt: boolean): PlayerInput {
  const inp = idle();
  if (!hunt) {
    inp.moveY = 1;
    inp.yaw = (r.sim.tick / 300) % (2 * Math.PI);
    return inp;
  }
  let best: Character | null = null;
  let bd = Infinity;
  for (const e of r.sim.entities) {
    if (!e.ai || e.health.dead) continue;
    const d = Math.hypot(e.x - c.x, e.z - c.z);
    if (d < bd) {
      bd = d;
      best = e;
    }
  }
  if (!best) return inp;
  const dx = best.x - c.x;
  const dz = best.z - c.z;
  inp.yaw = Math.atan2(-dx, -dz);
  inp.pitch = Math.atan2(best.y - c.y, bd);
  inp.moveY = bd > 20 ? 1 : 0;
  inp.moveX = bd > 20 ? 0 : Math.sin(r.sim.tick / 20);
  inp.sprint = bd > 60;
  inp.fire = bd < 50 && r.sim.tick % 10 < 5;
  inp.aim = bd < 50;
  return inp;
}

/** One tick: step with these inputs, then each player's patch (as the host sends it). */
export function tick(r: Raid, inputs: Record<number, PlayerInput>): number[] {
  const t0 = performance.now();
  step(r.sim, r.world, r.items as any, inputs, r.nav);
  stepMs = performance.now() - t0;
  const sizes: number[] = [];
  if (MODE.shared) {
    // One mirror for everyone, diffed every `every` ticks; events kept between sends.
    pending.push(...r.sim.events);
    if (r.sim.tick % MODE.every) return r.players.map(() => 0);
    const p = diff(r.mirrors[0], r.sim, OMIT);
    const text = p ? JSON.stringify({ p, e: pending }) : '';
    if (p) r.mirrors[0] = apply(r.mirrors[0], p);
    pending.length = 0;
    return r.players.map(() => text.length);
  }
  for (let i = 0; i < r.players.length; i++) {
    const p = diff(r.mirrors[i], r.sim, OMIT);
    const text = p ? JSON.stringify({ p, e: r.sim.events }) : '';
    if (p) r.mirrors[i] = apply(r.mirrors[i], p);
    sizes.push(text.length);
  }
  return sizes;
}

export let stepMs = 0;
export const MODE = { shared: false, every: 1 };
const pending: unknown[] = [];

export function fighting(r: Raid): number {
  let n = 0;
  for (const e of r.sim.entities) if (e.ai && !e.health.dead && e.ai.seesTarget) n++;
  return n;
}

export { createRng };
