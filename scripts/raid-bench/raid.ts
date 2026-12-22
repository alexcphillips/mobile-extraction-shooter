// The raid benchmark's raid (docs/coop.md C10): a map's sim with its AI and scripted
// players, set up as a raid is in play/index.ts without drawing, and each tick timed in
// three parts: the sim step, finding the tick's changes once for every player (StateSync,
// C11), and turning each player's message into text.
import { isDeepStrictEqual } from 'node:util';
import {
  CollisionWorld,
  NavGrid,
  createState,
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
  RaidSync,
  apply,
  type Character,
  type CompiledMap,
  type CompiledMarker,
  type EnemyDef,
  type ItemDb,
  type LoadoutDef,
  type LootBlends,
  type LootKinds,
  type LootTables,
  type PatrolDef,
  type PlayerInput,
  type SimState,
  type TickInputs,
} from '../../packages/shared/src/index';
import { playerKit } from '../bot-raids/player-kit';

export { prepMap } from '../../packages/shared/src/index';

export interface Content {
  items: ItemDb;
  enemies: ReadonlyMap<string, EnemyDef>;
  loadouts: ReadonlyMap<string, LoadoutDef>;
  lootTables: LootTables;
  lootContainers: LootKinds;
  lootBlends: LootBlends;
}

export interface Raid {
  sim: SimState;
  world: CollisionWorld;
  nav: NavGrid;
  items: ItemDb;
  players: Character[];
  /** Each player's view of the raid, kept in step (C13). */
  sync: RaidSync;
  /** The first player's copy, as their client would hold it: checked at the end. */
  copy: unknown;
  /** AI in the raid at the start; the rest are queued in waves. */
  enemies: number;
  /** Wave slots made due early. */
  slots: number;
}

/**
 * A raid of `map` with `players` scripted players spread over its spawns, as in PvP. With
 * `fullAt` set, every queued wave slot is due at that tick, so a short run reaches the load
 * of a full map late in a raid.
 */
export function setupRaid(
  content: Content,
  map: CompiledMap,
  navBytes: Uint8Array,
  players: number,
  fullAt?: number,
): Raid {
  const {
    items,
    enemies: types,
    loadouts,
    lootTables: tables,
    lootContainers: kinds,
    lootBlends: blends,
  } = content;
  const patrols = new Map<string, PatrolDef>((map.patrols ?? []).map((p) => [p.id, p]));
  const world = new CollisionWorld(map.world);
  const bake = readNavBake(navBytes);
  if (!bake) throw new Error('nav bake unreadable');
  const nav = new NavGrid(world, bake);
  const sim = createState(12345);
  sim.hearingScale = map.hearingScale ?? 1;
  const spawns = map.markers.filter(
    (m): m is Extract<CompiledMarker, { type: 'playerSpawn' }> => m.type === 'playerSpawn',
  );
  if (!spawns.length) throw new Error(`${map.id} has no player spawns`);
  const at = (i: number) => spawns[Math.floor((i * spawns.length) / players) % spawns.length]!;
  const out: Character[] = [];
  for (let i = 0; i < players; i++) {
    const s = at(i);
    const c = spawnCharacter(sim, world, s.x, s.z, s.yaw, s.y + 0.5);
    equipLoadout(c, items, playerKit(items), sim.rng);
    markBrought(c);
    // Can't die and never runs dry, so the fighting goes on for the whole run.
    c.admin = {
      infiniteHealth: true,
      infiniteAmmo: true,
      peaceful: false,
      infiniteConsumables: true,
    };
    out.push(c);
  }
  placeLootContainers(sim, map, kinds);
  fillLootContainers(sim, map, items, tables, kinds, blends);
  rollLootSpawns(sim, map, items, tables, blends);
  startRaid(sim, map, 60 * 60);
  for (let i = 0; i < out.length; i++) openExtractions(sim, out[i]!, at(i));
  const enemies = startEnemies(sim, world, map, items, { types, loadouts, tables, patrols }).length;
  let slots = 0;
  if (fullAt !== undefined && sim.waves)
    for (const slot of sim.waves.slots)
      if (slot.due >= 0 && !slot.entities.length) {
        slot.due = Math.min(slot.due, fullAt);
        slots++;
      }
  const sync = new RaidSync(sim, world, map.environment?.fogFar ?? 150, items);
  let copy: unknown = null;
  for (const c of out) {
    const first = sync.join(sim, c.id);
    copy ??= JSON.parse(JSON.stringify(first));
  }
  return { sim, world, nav, items, players: out, sync, copy, enemies, slots };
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
 * A scripted player's input: runs at the nearest live AI and fires within 50 m. With
 * `hunt` off it walks a slow circle and never fires (the roaming load only).
 */
export function botInput(r: Raid, c: Character, hunt: boolean): PlayerInput {
  const inp = idle();
  if (!hunt) {
    inp.moveY = 1;
    inp.yaw = ((r.sim.tick + c.id * 97) / 300) % (2 * Math.PI);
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

/** One tick's cost in ms, and the bytes sent to each player on average. */
export interface TickCost {
  step: number;
  diff: number;
  send: number;
  bytes: number;
}

/** One tick: step, each player's view of what changed, then each player's message. */
export function tick(r: Raid, inputs: TickInputs, out: TickCost): void {
  const t0 = performance.now();
  step(r.sim, r.world, r.items, inputs, r.nav);
  const t1 = performance.now();
  const msgs = r.sync.next(r.sim);
  const t2 = performance.now();
  let bytes = 0;
  let first = '';
  for (const [id, m] of msgs) {
    const text = JSON.stringify({ t: 'tick', a: id, p: m.p, e: m.e });
    bytes += text.length;
    first ||= text;
  }
  out.step = t1 - t0;
  out.diff = t2 - t1;
  out.send = performance.now() - t2;
  out.bytes = bytes / r.players.length;
  // The first player's client, outside the timing.
  const p = (JSON.parse(first) as { p: unknown }).p;
  if (p) r.copy = apply(r.copy, p as never);
}

/** Whether the first player's copy is exactly their view of the raid: the sync's own check. */
export function syncExact(r: Raid): boolean {
  // By value: a patched copy can hold its keys in another order than a fresh view.
  const fresh: unknown = JSON.parse(JSON.stringify(r.sync.expected(r.sim, r.players[0]!.id)));
  return isDeepStrictEqual(JSON.parse(JSON.stringify(r.copy)), fresh);
}

/** AI alive now. */
export function aliveAi(r: Raid): number {
  let n = 0;
  for (const e of r.sim.entities) if (e.ai && !e.health.dead) n++;
  return n;
}
