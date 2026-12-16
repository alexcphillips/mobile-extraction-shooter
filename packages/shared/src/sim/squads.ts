import type { CompiledMap } from '../content/compile';
import type { EnemyDef, LoadoutDef } from '../content/enemies';
import type { ItemDb } from '../content/items';
import type { LootTableDef } from '../content/loot-tables';
import { TICK_RATE } from '../tick';
import { nextFloat, nextIntIn } from '../rng';
import type { CollisionWorld } from '../world/collision-world';
import { AI, SQUAD, clearLine, joinSquad, playerDistance, spawnEnemy } from './ai';
import { equipLoadout } from './loadout';
import { rollEnemyLoot, type LootTables } from './loot-roll';
import { MOVEMENT } from './movement';
import { RAID } from './raid';
import { inExtraction, nearBoss, newSquad, squadState, startPois, stopAreas } from './routes';
import type { Character, SimState } from './state';
import { TICK_SECONDS } from '../tick';
import type { EnemyContent } from './waves';
import { hypot } from '../math';

/*
 * PMC squads (AI rework session 3; design.md → AI → PMCs). A map's `pmcs` puts 3–6 (say)
 * PMCs in at raid start, in squads of 2–4, each squad at a player spawn nobody is using:
 * out of every player's sight and away from them, and away from the other squads. They
 * don't replenish. A squad's members are allies (factions.ts); the first leads and the
 * rest follow it in formation (ai.ts, follow).
 *
 * On a map with points of interest (`poi` markers), each squad walks a route of them,
 * searching loot spots, and leaves the raid at an extraction (AI-4, routes.ts). Without,
 * a squad's leader guards its spawn like a scav would.
 */

export const PMC_SQUADS = {
  /** Squads are this many, fewest and most. */
  size: [1, 3] as const,
  /**
   * How likely each size is, solo first (2026-11-08, the user's call: mostly solos and
   * duos, a rare trio; two squads turning on you together is hard enough).
   */
  sizeWeights: [0.45, 0.45, 0.1] as const,
  /** A squad never starts closer than this to a player, nor in a player's sight. */
  minDistance: 30,
  /** A spawn this far from every player is picked over a nearer one. */
  preferDistance: 60,
  /** Squads start at least this far apart, and out of each other's sight, if they can. */
  apart: 50,
  /**
   * A spawn this close to a boss's ground (its patrol, or its spawn) is used only when no
   * other will do (2026-11-08, the user's go-ahead).
   */
  bossClear: 35,
  /** Choosing a squad's area, each meter between floors counts as this many across. */
  areaFloor: 8,
  /**
   * A squad's area is picked at random among the free ones, a farther one less likely by
   * e^(−meters past the nearest / this) (2026-12-11, the user's call: always the nearest
   * meant the same places were held every raid on Calder, and its middle never was).
   */
  areaSpread: 60,
  /** A member with no clear place in formation starts within this of the spawn. */
  spread: 2.5,
  /** Late squads (map.pmcs.late) stop coming with this many seconds of the raid left. */
  lateCutoff: 300,
};

/**
 * Late PMC squads (the user's call: a raid shouldn't go dead after its first 10–15
 * minutes, with the PMCs dead to scavs or gone home). From `from` seconds, whenever fewer
 * PMCs than `floor` are alive, a squad comes in at a clear player spawn, at most one every
 * `every` seconds and `left` in all. What they're made from is copied in, so a saved raid
 * and the co-op host need no content.
 */
export interface PmcLateState {
  floor: number;
  every: number;
  /** The tick the next may come, and how many more may. */
  next: number;
  left: number;
  spawns: Spot[];
  kit: SquadKit;
}

/** What a squad's PMCs are made from: their type, loadout and loot tables. */
interface SquadKit {
  id: string;
  skill: EnemyDef['skill'];
  faction: EnemyDef['faction'];
  outfits: number;
  voiced: boolean;
  limbHealth: EnemyDef['limbHealth'];
  loot: EnemyDef['loot'] | null;
  loadout: LoadoutDef;
  tables: Record<string, LootTableDef>;
}

/**
 * n PMCs split into squads by PMC_SQUADS.sizeWeights, at random (a size no bigger than what's
 * left). With `squads`, exactly that many instead (fewer if n is smaller), the PMCs dealt out
 * one at a time to squads picked at random, none over the biggest size (so n may be cut).
 */
export function squadSizes(rng: SimState['rng'], n: number, squads?: number): number[] {
  const [min, max] = PMC_SQUADS.size;
  if (squads !== undefined) {
    const k = Math.min(squads, n);
    const out: number[] = Array(k).fill(min);
    let left = Math.min(n, k * max) - k * min;
    while (left > 0) {
      const i = nextIntIn(rng, 0, k - 1);
      if (out[i]! >= max) continue;
      out[i]!++;
      left--;
    }
    return out;
  }
  const out: number[] = [];
  let left = n;
  while (left > 0) {
    let total = 0;
    for (let s = min; s <= Math.min(max, left); s++) total += PMC_SQUADS.sizeWeights[s - min]!;
    let r = nextFloat(rng) * total;
    let s = min;
    for (; s < Math.min(max, left); s++) {
      r -= PMC_SQUADS.sizeWeights[s - min]!;
      if (r < 0) break;
    }
    out.push(s);
    left -= s;
  }
  return out;
}

export interface Spot {
  x: number;
  y: number;
  z: number;
  yaw: number;
  eye: number;
}

/**
 * Puts the map's PMC squads in (map.pmcs), each at its own unused player spawn. Call after
 * placing the players. Fewer squads if there aren't spawns enough. Returns the PMCs.
 */
export function startSquads(
  state: SimState,
  world: CollisionWorld,
  map: CompiledMap,
  items: ItemDb,
  content: EnemyContent,
): Character[] {
  const pmcs = map.pmcs;
  if (!pmcs || pmcs.count[1] <= 0) return [];
  const id = pmcs.enemy ?? 'pmc';
  const type = content.types.get(id);
  if (!type) throw new Error(`the map's pmcs: no enemy type "${id}"`);
  const loadout = content.loadouts.get(type.loadout);
  if (!loadout) throw new Error(`enemy type "${id}": no loadout "${type.loadout}"`);
  const rng = state.rng;
  const sizes = squadSizes(rng, nextIntIn(rng, pmcs.count[0], pmcs.count[1]), pmcs.squads);
  startPois(state, map);
  const routes = (state.pois?.length ?? 0) > 0;

  const eye = MOVEMENT.standHeight - MOVEMENT.eyeBelowTop;
  const spawns: Spot[] = [];
  // Player spawns, and the map's PMC-only spawns (2026-11-08); only the latter if the map
  // says so (MT-9).
  for (const m of map.markers) {
    if (m.type !== 'pmcSpawn' && (m.type !== 'playerSpawn' || pmcs.pmcSpawnsOnly)) continue;
    const y = world.groundAt(m.x, m.z, MOVEMENT.radius, m.y + 0.5);
    spawns.push({ x: m.x, y, z: m.z, yaw: m.yaw, eye: y + eye });
  }
  // Each squad its own area of the map to start in (2026-11-08): the nearest one to its
  // spawn not yet given out (a floor apart counts as far), else the nearest.
  const areas = routes ? stopAreas(state) : [];
  const given = new Set<string>();
  const areaFor = (spot: Spot) => {
    const best = pickArea(state, areas, spot, given);
    if (best) given.add(best.id);
    return best;
  };
  const tables: Record<string, LootTableDef> = {};
  for (const t of Object.keys(type.loot?.tables ?? {})) {
    const def = content.tables.get(t);
    if (def) tables[t] = copy(def);
  }
  const kit: SquadKit = {
    id,
    skill: copy(type.skill),
    faction: type.faction,
    outfits: type.outfits?.length ?? 1,
    voiced: !!(type.voice?.breathe || type.voice?.mutter),
    limbHealth: type.limbHealth ? copy(type.limbHealth) : type.limbHealth,
    loot: type.loot ? copy(type.loot) : null,
    loadout: copy(loadout),
    tables,
  };
  const used: Spot[] = [];
  const out: Character[] = [];
  for (const size of sizes) {
    const spot = pickSpawn(state, world, spawns, used);
    if (!spot) break;
    const area = areaFor(spot);
    used.push(spot);
    out.push(...spawnSquad(state, world, items, kit, spot, size, routes, area?.id ?? null));
  }
  const late = pmcs.late;
  if (late && late.squads > 0)
    state.pmcLate = {
      floor: late.floor,
      every: late.every,
      next: state.tick + Math.round(late.from * TICK_RATE),
      left: late.squads,
      spawns,
      kit,
    };
  return out;
}

/** A deep copy of plain data. */
function copy<T>(v: T): T {
  return JSON.parse(JSON.stringify(v)) as T;
}

/** A squad of `size` at a spot, in formation, its route started if the map has routes. */
function spawnSquad(
  state: SimState,
  world: CollisionWorld,
  items: ItemDb,
  kit: SquadKit,
  spot: Spot,
  size: number,
  routes: boolean,
  area: string | null,
): Character[] {
  const out: Character[] = [];
  const tables: LootTables = new Map(Object.entries(kit.tables));
  let squad = 0;
  for (let slot = 0; slot < size; slot++) {
    const [x, z, radius] = place(world, spot, slot);
    const c = spawnEnemy(state, world, x, spot.y, z, spot.yaw, {
      radius,
      skill: kit.skill,
      faction: kit.faction,
      outfits: kit.outfits,
      type: kit.id,
      voiced: kit.voiced,
      limbHealth: kit.limbHealth,
    });
    equipLoadout(c, items, kit.loadout, state.rng);
    rollEnemyLoot(c, items, tables, kit.loot ?? undefined, undefined, state.rng);
    // A squad is known by its first leader's id.
    if (slot === 0) squad = c.id;
    joinSquad(c, squad, slot);
    out.push(c);
  }
  if (routes) newSquad(state, world, squad).area = area;
  return out;
}

/**
 * The area for a late squad: the nearest to its spawn that no living squad holds (a floor
 * apart counts as far), else the nearest. Null on a map without areas.
 */
function freeArea(state: SimState, spot: Spot): string | null {
  const held = new Set<string>();
  for (const e of state.entities) {
    if (!e.ai || e.health.dead || e.ai.squad === undefined) continue;
    const a = squadState(state, e.ai.squad)?.area;
    if (a) held.add(a);
  }
  return pickArea(state, stopAreas(state), spot, held)?.id ?? null;
}

/**
 * A squad's area: one not in `taken` (all of them if every one is), at random, the
 * nearer to its spawn the likelier (PMC_SQUADS.areaSpread; a floor apart counts as far).
 */
function pickArea<A extends { id: string; x: number; y: number; z: number }>(
  state: SimState,
  areas: readonly A[],
  spot: Spot,
  taken: ReadonlySet<string>,
): A | null {
  const free = areas.filter((a) => !taken.has(a.id));
  const from = free.length ? free : areas;
  if (!from.length) return null;
  const d = from.map(
    (a) => hypot(a.x - spot.x, a.z - spot.z) + Math.abs(a.y - spot.y) * PMC_SQUADS.areaFloor,
  );
  const near = Math.min(...d);
  const w = d.map((x) => Math.exp(-(x - near) / PMC_SQUADS.areaSpread));
  let r = nextFloat(state.rng) * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < from.length; i++) {
    r -= w[i]!;
    if (r < 0) return from[i]!;
  }
  return from[from.length - 1]!;
}

/**
 * Once a second in a raid with late squads: one comes in when too few PMCs are alive
 * (PmcLateState), at a player spawn clear of the players and apart from the living squads.
 */
export function updateLateSquads(state: SimState, world: CollisionWorld, items: ItemDb): void {
  const late = state.pmcLate;
  const raid = state.raid;
  if (!late || !raid || late.left <= 0 || state.tick < late.next) return;
  if (state.tick % TICK_RATE !== 0) return;
  if (raid.endTick - state.tick < PMC_SQUADS.lateCutoff * TICK_RATE) {
    late.left = 0;
    return;
  }
  let alive = 0;
  const used: Spot[] = [];
  for (const e of state.entities) {
    if (!e.ai || e.health.dead || e.look?.type !== late.kit.id) continue;
    alive++;
    if ((e.ai.squadSlot ?? 0) === 0) used.push({ x: e.x, y: e.y, z: e.z, yaw: 0, eye: e.y + 1.6 });
  }
  if (alive >= late.floor) return;
  const spot = pickSpawn(state, world, late.spawns, used, true);
  if (!spot) return;
  const [size] = squadSizes(state.rng, PMC_SQUADS.size[1]);
  const routes = (state.pois?.length ?? 0) > 0;
  spawnSquad(
    state,
    world,
    items,
    late.kit,
    spot,
    size!,
    routes,
    routes ? freeArea(state, spot) : null,
  );
  late.left--;
  late.next = state.tick + Math.round(late.every * TICK_RATE);
}

/**
 * Once a tick, after the AI: squad members standing in their extraction zone count up, and
 * leave the raid with what they carry after RAID.extractTime, as a player would (AI-4).
 * They're taken out of state.entities, with a leave event; not into state.left, which is
 * players'.
 */
export function updateSquads(state: SimState): void {
  if (!state.squads?.length) return;
  let gone = false;
  for (const c of state.entities) {
    const ai = c.ai;
    if (!ai || ai.squad === undefined || c.health.dead) continue;
    const sq = squadState(state, ai.squad);
    const inside = !!sq && sq.leaving && ai.activity === 'extract' && inExtraction(state, c, sq);
    c.extracting = inside ? c.extracting + TICK_SECONDS : 0;
    if (c.extracting >= RAID.extractTime - 1e-9) {
      state.events.push({ type: 'leave', by: c.id, how: 'extracted', at: sq!.extract });
      gone = true;
    }
  }
  if (!gone) return;
  for (let i = state.entities.length - 1; i >= 0; i--) {
    const c = state.entities[i]!;
    if (c.ai?.squad !== undefined && !c.health.dead && c.extracting >= RAID.extractTime - 1e-9)
      state.entities.splice(i, 1);
  }
}

/**
 * An unused player spawn for a squad, at random: clear of every player, preferring those
 * far from them, then those apart from the squads already placed. Null if none is clear.
 */
function pickSpawn(
  state: SimState,
  world: CollisionWorld,
  spawns: Spot[],
  used: Spot[],
  /** Late in a raid: only spawns out of every player's sight and preferDistance away. */
  late = false,
): Spot | null {
  // Tiers: far and apart, apart, any clear one, and last one by a boss's ground.
  const tiers: Spot[][] = [[], [], [], []];
  for (const s of spawns) {
    if (used.includes(s)) continue;
    const d = playerDistance(state, world, s.x, s.eye, s.z);
    if (d < (late ? PMC_SQUADS.preferDistance : PMC_SQUADS.minDistance)) continue;
    const apart = used.every((u) => {
      const gap = hypot(u.x - s.x, u.z - s.z);
      return (
        gap >= PMC_SQUADS.apart &&
        !(gap <= AI.sightRange && clearLine(world, u.x, u.eye, u.z, s.x, s.eye, s.z))
      );
    });
    const byBoss = nearBoss(state, s.x, s.z, PMC_SQUADS.bossClear);
    tiers[byBoss ? 3 : apart ? (d >= PMC_SQUADS.preferDistance ? 0 : 1) : 2]!.push(s);
  }
  // Within the best tier, the spot furthest from the squads already placed (2026-11-08,
  // the user's call: with the spawns by a boss's ground left out, squads started close and
  // killed each other early); the first squad's at random.
  for (const t of tiers) {
    if (!t.length) continue;
    if (!used.length) return t[nextIntIn(state.rng, 0, t.length - 1)]!;
    let best = t[0]!;
    let bestGap = -1;
    for (const s of t) {
      let gap = Infinity;
      for (const u of used) gap = Math.min(gap, hypot(u.x - s.x, u.z - s.z));
      if (gap > bestGap) {
        bestGap = gap;
        best = s;
      }
    }
    return best;
  }
  return null;
}

/**
 * Where a squad member starts: the leader on the spawn, the rest in their places in
 * formation behind it, facing the spawn's way, where that's clear; else near the spawn.
 * As [x, z, radius to spawn within]. Also a boss's guards round him (waves.ts, MT-12).
 */
export function place(
  world: CollisionWorld,
  spot: Pick<Spot, 'x' | 'y' | 'z' | 'yaw'>,
  slot: number,
): [number, number, number] {
  if (slot === 0) return [spot.x, spot.z, 0];
  const n = SQUAD.formation.length;
  const [back0, side] = SQUAD.formation[Math.min(slot, n) - 1]!;
  const back = back0 + 3 * Math.max(0, slot - n);
  const fx = -Math.sin(spot.yaw);
  const fz = -Math.cos(spot.yaw);
  const x = spot.x - fx * back + fz * side;
  const z = spot.z - fz * back - fx * side;
  const ground = world.groundAt(x, z, MOVEMENT.radius, spot.y + 0.5);
  const clear =
    Math.abs(ground - spot.y) <= SQUAD.rise &&
    !world.overlaps(
      x,
      z,
      MOVEMENT.radius,
      ground + MOVEMENT.stepUp,
      ground + MOVEMENT.standHeight,
    ) &&
    clearLine(world, spot.x, spot.y + 1, spot.z, x, ground + 1, z);
  return clear ? [x, z, 0] : [spot.x, spot.z, PMC_SQUADS.spread];
}
