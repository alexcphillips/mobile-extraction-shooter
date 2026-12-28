import { describe, expect, it } from 'vitest';
import type { CompiledMap } from '../content/compile';
import { addItem, createGrid } from '../inventory/grid';
import { NavGrid } from '../nav/nav-grid';
import { TICK_RATE } from '../tick';
import { CollisionWorld, type BoxDef, type DoorDef } from '../world/collision-world';
import { useDoor } from './doors';
import {
  DEFAULT_SKILL,
  DOORS,
  PLACE,
  SQUAD,
  TRAVEL,
  joinSquad,
  spawnEnemy,
  squadLeader,
  updateAi,
} from './ai';
import { createItem } from './create-item';
import { equip } from './gear';
import { CHEST, shootCharacter } from './health';
import { ammoDef } from '../content/items';
import type { LootContainer } from './looting';
import { startRaid } from './raid';
import { ROUTES, TEMPER, newSquad, pickStop, squadState, startPois, type Temper } from './routes';
import type { WavesState } from './waves';
import { createState, spawnCharacter, type Character, type SimState } from './state';
import { step } from './step';
import { TEST_ITEMS as items } from './test-items';

function makeWorld(half = 80, boxes: BoxDef[] = [], doors: DoorDef[] = []): CollisionWorld {
  const n = Math.ceil(half / 4) * 2;
  return new CollisionWorld({
    terrain: {
      minX: -half,
      minZ: -half,
      cellSize: 4,
      cols: n,
      rows: n,
      heights: Array((n + 1) ** 2).fill(0),
    },
    boxes,
    ramps: [],
    ladders: [],
    doors,
  });
}

const poi = (id: string, kind: 'loot' | 'choke', x: number, z: number, radius?: number) => ({
  type: 'poi',
  id,
  kind,
  x,
  y: 0,
  z,
  yaw: 0,
  ...(radius !== undefined && { radius }),
});

/** A square extraction zone, side 6 m, around (x, z). */
const exit = (x: number, z: number) => ({
  id: 'exit',
  name: 'Exit',
  points: [
    [x - 3, z - 3],
    [x + 3, z - 3],
    [x + 3, z + 3],
    [x - 3, z + 3],
  ],
  extraction: { y: 0 },
});

const mapOf = (markers: object[], zones: object[] = []): CompiledMap =>
  ({ markers, zones, patrols: [] }) as unknown as CompiledMap;

/** A squad of n PMCs at (x, z), each with a rifle, a rig and a backpack. */
function squadAt(state: SimState, world: CollisionWorld, n: number, x = 0, z = 0): Character[] {
  const team: Character[] = [];
  for (let i = 0; i < n; i++) {
    const c = spawnEnemy(state, world, x + i * 2, 0, z + i * 2, 0, {
      faction: 'pmc',
      skill: DEFAULT_SKILL,
    });
    equip(c, items, 'primary1', createItem(items, 'rifle'));
    equip(c, items, 'rig', createItem(items, 'rig'));
    equip(c, items, 'backpack', createItem(items, 'backpack'));
    team.push(c);
  }
  team.forEach((c, i) => joinSquad(c, team[0]!.id, i));
  return team;
}

function crate(id: string, x: number, z: number, what: [string, number][]): LootContainer {
  const grid = createGrid(4, 4, true);
  for (const [item, count] of what) addItem(items, grid, createItem(items, item, count));
  return { id, def: 'crate', x, y: 0, z, grid };
}

function run(state: SimState, world: CollisionWorld, seconds: number, nav: NavGrid): void {
  for (let i = 0; i < seconds * TICK_RATE; i++) step(state, world, items, {}, nav);
}

const carried = (c: Character): number =>
  (c.gear.rig?.grid?.items.length ?? 0) + (c.gear.backpack?.grid?.items.length ?? 0);

describe('PMC routes', () => {
  it('walks from one point of interest to the next, its squad following', () => {
    const state = createState(4);
    const world = makeWorld();
    const nav = new NavGrid(world);
    const team = squadAt(state, world, 3);
    startPois(
      state,
      mapOf([
        poi('a', 'choke', 0, -35),
        poi('b', 'choke', 35, 0),
        poi('c', 'choke', 0, 35),
        poi('d', 'choke', -35, 0),
      ]),
    );
    const sq = newSquad(state, world, team[0]!.id);
    let worst = 0;
    for (let t = 0; t < 120 * TICK_RATE; t++) {
      run(state, world, 1 / TICK_RATE, nav);
      if (t < 5 * TICK_RATE) continue;
      for (const m of team.slice(1))
        worst = Math.max(worst, Math.hypot(m.x - team[0]!.x, m.z - team[0]!.z));
    }
    // Several stops, never the same one twice running.
    expect(sq.visited.length).toBeGreaterThanOrEqual(3);
    for (let i = 1; i < sq.visited.length; i++) expect(sq.visited[i]).not.toBe(sq.visited[i - 1]);
    // Loose (AI-24): the third trails two ranks back, and drifts before closing up.
    expect(worst).toBeLessThan(2 * SQUAD.looseBack[1] + SQUAD.looseSlack + 4);
    expect(sq.leaving).toBe(false);
  });

  it('searches the containers at a loot spot, shared out, and takes one thing from each', () => {
    const state = createState(2);
    const world = makeWorld();
    const nav = new NavGrid(world);
    // Three: the leader and the next search, the last keeps watch (AI-25).
    const team = squadAt(state, world, 3);
    state.loot.push(
      crate('left', 18, -3, [
        ['bandage', 1],
        ['round', 20],
      ]),
      crate('right', 22, 3, [['bandage', 1]]),
    );
    startPois(state, mapOf([poi('shop', 'loot', 20, 0)]));
    newSquad(state, world, team[0]!.id);
    const searched = new Map<string, number>();
    for (let t = 0; t < 40 * TICK_RATE; t++) {
      run(state, world, 1 / TICK_RATE, nav);
      for (const e of state.events) if (e.type === 'search') searched.set(e.container, e.by);
    }
    for (const l of state.loot) expect(l.searched).toBe(true);
    // One item from each container (ROUTES.lootPerSearch): the left crate keeps one.
    expect(state.loot.map((l) => l.grid.items.length).sort()).toEqual([0, 1]);
    // One each: the first follower helped, and the watch searched nothing.
    expect(new Set(searched.values()).size).toBe(2);
    expect([...searched.values()]).not.toContain(team[2]!.id);
    expect(carried(team[0]!) + carried(team[1]!)).toBe(2);
    expect(carried(team[2]!)).toBe(0);
  });

  it('takes nothing more once its raid’s share is taken', () => {
    const state = createState(2);
    const world = makeWorld();
    const nav = new NavGrid(world);
    const team = squadAt(state, world, 1);
    state.loot.push(crate('left', 18, -3, [['bandage', 1]]));
    startPois(state, mapOf([poi('shop', 'loot', 20, 0)]));
    newSquad(state, world, team[0]!.id);
    team[0]!.ai!.lootLeft = 0;
    run(state, world, 40, nav);
    expect(state.loot[0]!.searched).toBe(true);
    expect(state.loot[0]!.grid.items).toHaveLength(1);
    expect(carried(team[0]!)).toBe(0);
  });

  it('heads for its extraction when its time comes, and the squad leaves the raid', () => {
    const state = createState(5);
    const world = makeWorld();
    const nav = new NavGrid(world);
    const team = squadAt(state, world, 3);
    const map = mapOf([poi('a', 'choke', -30, 0)], [exit(40, 0)]);
    startRaid(state, map, 1200);
    startPois(state, map);
    const sq = newSquad(state, world, team[0]!.id);
    expect(sq.extract).toBe('exit');
    expect(sq.leaveTick).toBeGreaterThan(state.tick + 1200 * TICK_RATE * 0.3);
    // Its time to leave is now.
    sq.leaveTick = state.tick;
    const left: number[] = [];
    for (let t = 0; t < 60 * TICK_RATE; t++) {
      run(state, world, 1 / TICK_RATE, nav);
      for (const e of state.events) if (e.type === 'leave') left.push(e.by);
    }
    expect(left.sort()).toEqual(team.map((c) => c.id).sort());
    for (const c of team) expect(state.entities.includes(c)).toBe(false);
    // Not counted among the players who left.
    expect(state.left).toHaveLength(0);
  });

  it('picks its time to leave late in the raid, between 75% and 90% of it, varied', () => {
    const state = createState(9);
    const world = makeWorld();
    startRaid(state, mapOf([], [exit(30, 0)]), 1500);
    const shares: number[] = [];
    for (let i = 0; i < 200; i++)
      shares.push(newSquad(state, world, 1000 + i).leaveTick / (1500 * TICK_RATE));
    expect(Math.min(...shares)).toBeGreaterThanOrEqual(0.75);
    expect(Math.max(...shares)).toBeLessThanOrEqual(0.9);
    // Spread over that, not bunched.
    expect(shares.filter((x) => x < 0.8).length).toBeGreaterThan(40);
    expect(shares.filter((x) => x > 0.85).length).toBeGreaterThan(40);
  });

  it('heads straight out with little raid time left', () => {
    const state = createState(6);
    const world = makeWorld();
    const nav = new NavGrid(world);
    const team = squadAt(state, world, 2);
    const map = mapOf([poi('a', 'choke', -30, 0)], [exit(30, 0)]);
    startRaid(state, map, ROUTES.leaveBy - 10);
    startPois(state, map);
    const sq = newSquad(state, world, team[0]!.id);
    run(state, world, 1, nav);
    expect(sq.leaving).toBe(true);
    expect(sq.visited).toHaveLength(0);
  });

  it('leaving, it sprints across open ground, and down a corridor only while far off', () => {
    const sprintShare = (corridor: boolean): number => {
      const state = createState(6);
      // A corridor 3 m wide along the way out, or open ground.
      const boxes = corridor
        ? [
            { x: 0, y: 1.5, z: -1.7, hx: 25, hy: 1.5, hz: 0.2, yaw: 0 },
            { x: 0, y: 1.5, z: 1.7, hx: 25, hy: 1.5, hz: 0.2, yaw: 0 },
          ]
        : [];
      const world = makeWorld(80, boxes);
      const nav = new NavGrid(world);
      const team = squadAt(state, world, 1, -20, 0);
      team[0]!.ai!.skill = { ...team[0]!.ai!.skill, sprints: true };
      const map = mapOf([poi('a', 'choke', -30, 0)], [exit(30, 0)]);
      startRaid(state, map, ROUTES.leaveBy - 10);
      startPois(state, map);
      newSquad(state, world, team[0]!.id);
      let moving = 0;
      let sprinting = 0;
      for (let i = 0; i < 6 * TICK_RATE; i++) {
        step(state, world, items, {}, nav);
        if (Math.hypot(team[0]!.vx, team[0]!.vz) > 1) moving++;
        if (team[0]!.ai!.input.sprint) sprinting++;
      }
      return sprinting / Math.max(1, moving);
    };
    const open = sprintShare(false);
    const corridor = sprintShare(true);
    expect(open).toBeGreaterThan(0.6);
    // A long way to go (AI.travelSprint): sprinted, then walked the last of it.
    expect(corridor).toBeGreaterThan(0);
    expect(corridor).toBeLessThan(open);
  });

  it('walks to a body it killed and takes one thing it carried', () => {
    const state = createState(7);
    const world = makeWorld();
    const nav = new NavGrid(world);
    const team = squadAt(state, world, 2);
    startPois(state, mapOf([poi('a', 'choke', -40, -40)]));
    const sq = newSquad(state, world, team[0]!.id);
    const you = spawnCharacter(state, world, 20, 10, 0, 1);
    addItem(items, you.gear.pockets, createItem(items, 'bandage'));
    addItem(items, you.gear.pockets, createItem(items, 'round', 30));
    you.health.dead = true;
    // The follower killed you: the squad remembers.
    state.events.push({ type: 'death', target: you.id, by: team[1]!.id });
    updateAi(state, world, items, nav);
    expect(sq.kills).toEqual([you.id]);
    run(state, world, 20, nav);
    expect(you.gear.pockets.items).toHaveLength(1);
    expect(carried(team[0]!)).toBe(1);
    expect(sq.kills).toHaveLength(0);
  });

  it('turns its route towards far gunfire, and advances on nearer gunfire past the scavs’ cap', () => {
    const state = createState(8);
    const world = makeWorld(150);
    const nav = new NavGrid(world);
    const team = squadAt(state, world, 2);
    startPois(
      state,
      mapOf([
        poi('west', 'choke', -40, 0),
        poi('east', 'choke', 40, 0),
        poi('north', 'choke', 0, -40),
      ]),
    );
    const sq = newSquad(state, world, team[0]!.id);
    run(state, world, 0.5, nav);
    const leader = team[0]!;
    const shooter = spawnCharacter(state, world, 140, 0, 0, 1);
    const shot = (x: number, loudness: number) => {
      state.events.length = 0;
      state.events.push({
        type: 'shot',
        by: shooter.id,
        fromX: x,
        fromY: 1.5,
        fromZ: 0,
        toX: x + 1,
        toY: 1.5,
        toZ: 0,
        hit: 'none',
        target: 0,
        loudness,
        pellet: 0,
        grenade: 0,
      } as never);
      updateAi(state, world, items, nav);
    };
    // Far off (90% of its loudness), east: on to the east stop, without stopping.
    shot(leader.x + 135, 150);
    expect(state.pois![sq.stop]!.id).toBe('east');
    expect(leader.ai!.awareness).toBe('unaware');
    expect(leader.ai!.activity).toBe('route');
    // Nearer (50%): it goes to check, with care, though nobody else counts against it.
    shot(leader.x + 75, 150);
    expect(leader.ai!.awareness).toBe('suspicious');
    expect(leader.ai!.investigate).toBe(true);
    expect(leader.ai!.cautious).toBe(true);
    // Within 20%: alert to the shooter.
    shot(leader.x + 25, 150);
    expect(leader.ai!.awareness).toBe('alert');
    expect(leader.ai!.target).toBe(shooter.id);
  });

  it('gives up a hunt 15–20 s after losing its target, and goes back to its route', () => {
    const state = createState(9);
    const world = makeWorld(150);
    const nav = new NavGrid(world);
    const team = squadAt(state, world, 2);
    startPois(state, mapOf([poi('a', 'choke', -40, 0), poi('b', 'choke', 0, -40)]));
    newSquad(state, world, team[0]!.id);
    run(state, world, 0.5, nav);
    const leader = team[0]!;
    const you = spawnCharacter(state, world, leader.x + 12, leader.z, 0, 1);
    you.health.hp.fill(1e6);
    leader.health.hp.fill(1e6);
    shootCharacter(state, items, leader, CHEST, ammoDef(items, 'round'), you.id);
    updateAi(state, world, items, nav);
    expect(leader.ai!.awareness).toBe('alert');
    // You vanish far away, out of sight and earshot.
    you.x = 140;
    you.z = 140;
    let calm = -1;
    for (let t = 0; t < 40 * TICK_RATE; t++) {
      run(state, world, 1 / TICK_RATE, nav);
      if (leader.ai!.awareness === 'unaware') {
        calm = t / TICK_RATE;
        break;
      }
    }
    expect(calm).toBeGreaterThanOrEqual(ROUTES.huntTime[0] - 1);
    expect(calm).toBeLessThanOrEqual(ROUTES.huntTime[1] + 2);
    run(state, world, 0.5, nav);
    expect(['route', 'wait', 'loot']).toContain(leader.ai!.activity);
    expect(squadLeader(state, team[1]!)).toBe(leader);
  });

  it('keeps its route in a saved raid, and carries on the same', () => {
    const state = createState(10);
    const world = makeWorld();
    const nav = new NavGrid(world);
    const team = squadAt(state, world, 2);
    const map = mapOf([poi('a', 'choke', -30, 0), poi('b', 'choke', 30, 0)], [exit(0, 40)]);
    startRaid(state, map, 1200);
    startPois(state, map);
    newSquad(state, world, team[0]!.id);
    run(state, world, 10, nav);
    const saved = JSON.parse(JSON.stringify(state)) as SimState;
    expect(squadState(saved, team[0]!.id)).toEqual(squadState(state, team[0]!.id));
    run(state, world, 10, nav);
    run(saved, world, 10, nav);
    const a = state.entities.find((e) => e.id === team[0]!.id)!;
    const b = saved.entities.find((e) => e.id === team[0]!.id)!;
    expect([b.x, b.z]).toEqual([a.x, a.z]);
  });

  it('keeps apart from rival squads early in the raid, not later', () => {
    // Two loot spots 80 m apart; squad A heads for the east one; squad B's leader is 50 m
    // from each.
    const world = makeWorld();
    const nav = new NavGrid(world);
    const state = createState(3);
    startPois(state, mapOf([poi('west', 'loot', -40, 0), poi('east', 'loot', 40, 0)]));
    const a = squadAt(state, world, 2, 60, 10);
    const b = squadAt(state, world, 2, 0, -30);
    const sa = newSquad(state, world, a[0]!.ai!.squad!);
    const sb = newSquad(state, world, b[0]!.ai!.squad!);
    state.squads = [sa, sb];
    sa.stop = 1;
    const east = (sinceStart: number): number => {
      state.waves = { start: state.tick - Math.round(sinceStart * TICK_RATE) } as WavesState;
      let n = 0;
      for (let i = 0; i < 400; i++) if (pickStop(state, sb, b[0]!, nav) === 1) n++;
      return n / 400;
    };
    expect(east(10)).toBeLessThan(0.1);
    expect(east(ROUTES.apartFor + 10)).toBeGreaterThan(0.35);
  });

  it('keeps to its own area early in the raid, not later', () => {
    // Two loot spots 80 m apart in different areas; the squad 50 m from each, given the east.
    const world = makeWorld();
    const nav = new NavGrid(world);
    const state = createState(3);
    startPois(
      state,
      mapOf([
        { ...poi('west', 'loot', -40, 0), area: 'w' },
        { ...poi('east', 'loot', 40, 0), area: 'e' },
      ]),
    );
    const b = squadAt(state, world, 1, 0, -30);
    const sb = newSquad(state, world, b[0]!.ai!.squad!);
    sb.area = 'e';
    state.squads = [sb];
    const east = (sinceStart: number): number => {
      state.waves = { start: state.tick - Math.round(sinceStart * TICK_RATE) } as WavesState;
      let n = 0;
      for (let i = 0; i < 400; i++) if (pickStop(state, sb, b[0]!, nav) === 1) n++;
      return n / 400;
    };
    expect(east(10)).toBeGreaterThan(0.9);
    expect(east(ROUTES.areaFor + 10)).toBeLessThan(0.65);
  });

  it('works the minor places first and pushes to the major ones later in the raid', () => {
    // A minor spot and a major one, each 50 m from the squad, in a 1200 s raid.
    const world = makeWorld();
    const nav = new NavGrid(world);
    const state = createState(3);
    startPois(
      state,
      mapOf([poi('minor', 'loot', -40, 0), { ...poi('major', 'loot', 40, 0), major: true }]),
    );
    expect(state.pois![1]!.major).toBe(true);
    startRaid(state, mapOf([]), 1200);
    const b = squadAt(state, world, 1, 0, -30);
    const sb = newSquad(state, world, b[0]!.ai!.squad!);
    sb.majorAt = 0.5;
    state.squads = [sb];
    const major = (share: number): number => {
      state.waves = { start: state.tick - Math.round(share * 1200 * TICK_RATE) } as WavesState;
      state.raid!.endTick = state.waves.start + 1200 * TICK_RATE;
      let n = 0;
      for (let i = 0; i < 400; i++) if (pickStop(state, sb, b[0]!, nav) === 1) n++;
      return n / 400;
    };
    expect(major(0.05)).toBeLessThan(0.35);
    expect(major(0.5 + ROUTES.majorRamp + 0.05)).toBeGreaterThan(0.7);
  });

  it('late in the raid, crosses the map to a major place rather than the minor one by it', () => {
    // A minor spot 20 m away and a major one 140 m away.
    const world = makeWorld(160);
    const nav = new NavGrid(world);
    const state = createState(5);
    startPois(
      state,
      mapOf([poi('near', 'loot', 0, -20), { ...poi('far', 'loot', 0, 140), major: true }]),
    );
    startRaid(state, mapOf([]), 1200);
    const b = squadAt(state, world, 1, 0, 0);
    const sb = newSquad(state, world, b[0]!.ai!.squad!);
    sb.majorAt = 0.4;
    state.squads = [sb];
    state.waves = { start: state.tick - Math.round(0.7 * 1200 * TICK_RATE) } as WavesState;
    state.raid!.endTick = state.waves.start + 1200 * TICK_RATE;
    let n = 0;
    for (let i = 0; i < 400; i++) if (pickStop(state, sb, b[0]!, nav) === 1) n++;
    expect(n / 400).toBeGreaterThan(0.5);
  });

  it('pushes for a major place another squad is not already heading for', () => {
    // Two major spots, each 50 m away; a rival squad is heading for the east one.
    const world = makeWorld();
    const nav = new NavGrid(world);
    const state = createState(4);
    startPois(
      state,
      mapOf([
        { ...poi('west', 'loot', -40, 0), major: true },
        { ...poi('east', 'loot', 40, 0), major: true },
      ]),
    );
    startRaid(state, mapOf([]), 1200);
    const a = squadAt(state, world, 1, 60, 60);
    const b = squadAt(state, world, 1, 0, -30);
    const sa = newSquad(state, world, a[0]!.ai!.squad!);
    const sb = newSquad(state, world, b[0]!.ai!.squad!);
    sb.majorAt = 0.4;
    state.squads = [sa, sb];
    sa.stop = 1;
    state.waves = { start: state.tick - Math.round(0.8 * 1200 * TICK_RATE) } as WavesState;
    state.raid!.endTick = state.waves.start + 1200 * TICK_RATE;
    let n = 0;
    for (let i = 0; i < 400; i++) if (pickStop(state, sb, b[0]!, nav) === 1) n++;
    expect(n / 400).toBeLessThan(0.35);
  });

  it("keeps off a boss's ground early in the raid, not later", () => {
    // Two loot spots 80 m apart, a boss guarding the east one; the squad 50 m from each.
    const world = makeWorld();
    const nav = new NavGrid(world);
    const state = createState(3);
    startPois(state, mapOf([poi('west', 'loot', -40, 0), poi('east', 'loot', 40, 0)]));
    spawnEnemy(state, world, 45, 0, 5, 0, { faction: 'boss' });
    const b = squadAt(state, world, 1, 0, -30);
    const sb = newSquad(state, world, b[0]!.ai!.squad!);
    state.squads = [sb];
    const east = (sinceStart: number): number => {
      state.waves = { start: state.tick - Math.round(sinceStart * TICK_RATE) } as WavesState;
      let n = 0;
      for (let i = 0; i < 400; i++) if (pickStop(state, sb, b[0]!, nav) === 1) n++;
      return n / 400;
    };
    expect(east(10)).toBeLessThan(0.1);
    expect(east(ROUTES.bossFor + 10)).toBeGreaterThan(0.35);
  });

  it("early on, a leader's way between stops goes round a boss's ground", () => {
    const closest = (sinceStart: number): number => {
      // Stops west and east; a boss guarding the middle of the straight line between.
      const world = makeWorld();
      const nav = new NavGrid(world);
      const state = createState(4);
      startPois(state, mapOf([poi('east', 'choke', 30, 0)]));
      const boss = spawnEnemy(state, world, 0, 0, 0, 0, { faction: 'boss' });
      const b = squadAt(state, world, 1, -30, 0);
      const sq = newSquad(state, world, b[0]!.ai!.squad!);
      state.squads = [sq];
      state.waves = { start: state.tick - Math.round(sinceStart * TICK_RATE) } as WavesState;
      // Only its ground matters here: peaceful, nobody fights it.
      boss.admin = {
        infiniteHealth: false,
        infiniteAmmo: false,
        peaceful: true,
        infiniteConsumables: false,
      };
      let near = Infinity;
      for (let i = 0; i < 40 * TICK_RATE; i++) {
        step(state, world, items, {}, nav);
        boss.x = 0;
        boss.z = 0;
        near = Math.min(near, Math.hypot(b[0]!.x, b[0]!.z));
      }
      expect(sq.visited).toContain(0);
      return near;
    };
    expect(closest(10)).toBeGreaterThan(ROUTES.bossPathRadius - 4);
    expect(closest(ROUTES.bossPathFor + 10)).toBeLessThan(5);
  });

  it('a map without points of interest leaves squads guarding, as before', () => {
    const state = createState(11);
    const world = makeWorld();
    const team = squadAt(state, world, 2);
    startPois(state, mapOf([]));
    expect(state.pois).toEqual([]);
    expect(squadState(state, team[0]!.id)).toBeUndefined();
  });
});

/*
 * How a squad's leader travels its route (AI-23): open ground run after a look over it,
 * a walk under a roof and near its stop, and looks off its path.
 */
describe('PMC travel (AI-23)', () => {
  /** One PMC that can sprint, leading its own squad from (0, z). */
  function runner(state: SimState, world: CollisionWorld, z: number): Character {
    const c = spawnEnemy(state, world, 0, 0, z, 0, {
      faction: 'pmc',
      skill: { ...DEFAULT_SKILL, sprints: true },
    });
    equip(c, items, 'primary1', createItem(items, 'rifle'));
    joinSquad(c, c.id, 0);
    return c;
  }

  /** A wall across x at z, 3 m tall. */
  const wall = (z: number): BoxDef => ({ x: 0, y: 1.5, z, hx: 6, hy: 1.5, hz: 0.2, yaw: 0 });
  /** A roof 4 m up over the whole way from z = 10 to z = −75. */
  const roof: BoxDef = { x: 0, y: 4, z: -32.5, hx: 12, hy: 0.2, hz: 42.5, yaw: 0 };

  it('looks over open ground from its edge, runs it, and walks the last of the way', () => {
    const state = createState(3);
    const world = makeWorld(80, [wall(2)]);
    const nav = new NavGrid(world);
    const c = runner(state, world, 1);
    startPois(state, mapOf([poi('far', 'choke', 0, -60)]));
    const sq = newSquad(state, world, c.id);
    let stoodFirst = 0;
    let ran = 0;
    let ranNear = 0;
    for (let t = 0; t < 60 * TICK_RATE && sq.visited.length === 0; t++) {
      run(state, world, 1 / TICK_RATE, nav);
      if (c.sprinting) {
        ran++;
        if (Math.hypot(c.x, c.z + 60) < TRAVEL.nearStop - 3) ranNear++;
      } else if (!ran && Math.hypot(c.vx, c.vz) < 0.2) stoodFirst++;
    }
    expect(sq.visited.length).toBe(1);
    // At the wall's end of the open: a look first, at least the shortest halt.
    expect(stoodFirst / TICK_RATE).toBeGreaterThanOrEqual(TRAVEL.edgeHalt[0] - 0.2);
    expect(ran / TICK_RATE).toBeGreaterThan(3);
    expect(ranNear).toBe(0);
  });

  it('walks under a roof, and looks off its path now and then', () => {
    const state = createState(3);
    const world = makeWorld(80, [roof]);
    const nav = new NavGrid(world);
    const c = runner(state, world, 0);
    startPois(state, mapOf([poi('far', 'choke', 0, -60)]));
    const sq = newSquad(state, world, c.id);
    let ran = 0;
    let lookedOff = 0;
    for (let t = 0; t < 90 * TICK_RATE && sq.visited.length === 0; t++) {
      run(state, world, 1 / TICK_RATE, nav);
      if (c.sprinting) ran++;
      const speed = Math.hypot(c.vx, c.vz);
      if (speed < 1) continue;
      // Its way is −z: yaw 0. Walking, how far off that it looks.
      const off = Math.abs(Math.atan2(Math.sin(c.yaw), Math.cos(c.yaw)));
      if (off > 20 * (Math.PI / 180)) lookedOff++;
    }
    expect(sq.visited.length).toBe(1);
    expect(ran).toBe(0);
    expect(lookedOff / TICK_RATE).toBeGreaterThan(1);
  });

  it('a raid saved mid-crossing carries on the same', () => {
    const state = createState(3);
    const world = makeWorld(80, [wall(2)]);
    const nav = new NavGrid(world);
    const c = runner(state, world, 1);
    startPois(state, mapOf([poi('far', 'choke', 0, -60)]));
    newSquad(state, world, c.id);
    run(state, world, 6, nav);
    expect(c.sprinting).toBe(true);
    const saved = JSON.parse(JSON.stringify(state)) as SimState;
    run(state, world, 12, nav);
    run(saved, world, 12, nav);
    const twin = saved.entities.find((e) => e.id === c.id)!;
    expect([twin.x, twin.z, twin.yaw]).toEqual([c.x, c.z, c.yaw]);
  });

  /** A second PMC behind the first, in its squad. */
  function mate(state: SimState, world: CollisionWorld, lead: Character, x: number): Character {
    const c = spawnEnemy(state, world, x, 0, lead.z, 0, {
      faction: 'pmc',
      skill: { ...DEFAULT_SKILL, sprints: true },
    });
    equip(c, items, 'primary1', createItem(items, 'rifle'));
    joinSquad(c, lead.id, 1);
    return c;
  }

  it('a squad crosses by turns: one watches while the leader runs, then runs to it (AI-24)', () => {
    const state = createState(3);
    // Open ground between two walls, 22 m apart, the stop well past the second.
    const world = makeWorld(80, [wall(2), wall(-20)]);
    const nav = new NavGrid(world);
    const lead = runner(state, world, 1);
    const other = mate(state, world, lead, 3);
    startPois(state, mapOf([poi('far', 'choke', 0, -60)]));
    newSquad(state, world, lead.id);
    let movedWhileRun = 0;
    let crossed = false;
    let otherRan = 0;
    let gapOnResume = -1;
    for (let t = 0; t < 40 * TICK_RATE && gapOnResume < 0; t++) {
      run(state, world, 1 / TICK_RATE, nav);
      const gap = Math.hypot(other.x - lead.x, other.z - lead.z);
      if (!crossed) {
        if (lead.sprinting && Math.hypot(other.vx, other.vz) > 1) movedWhileRun++;
        // Across: its run over, standing by the far wall.
        if (lead.z < -10 && !lead.ai!.dash) crossed = true;
        continue;
      }
      if (other.sprinting) otherRan++;
      if (Math.hypot(lead.vx, lead.vz) > 1) gapOnResume = gap;
    }
    expect(crossed).toBe(true);
    expect(movedWhileRun / TICK_RATE).toBeLessThan(0.5);
    expect(otherRan / TICK_RATE).toBeGreaterThan(1);
    // The leader waited for it before going on.
    expect(gapOnResume).toBeGreaterThanOrEqual(0);
    expect(gapOnResume).toBeLessThan(SQUAD.regroup + 2);
  });

  it('a follower walks watching its side, not the leader’s back (AI-24)', () => {
    const state = createState(3);
    const world = makeWorld(80, [roof]);
    const nav = new NavGrid(world);
    const lead = runner(state, world, 0);
    const other = mate(state, world, lead, 3);
    startPois(state, mapOf([poi('far', 'choke', 0, -60)]));
    const sq = newSquad(state, world, lead.id);
    let lookedOff = 0;
    for (let t = 0; t < 90 * TICK_RATE && sq.visited.length === 0; t++) {
      run(state, world, 1 / TICK_RATE, nav);
      if (Math.hypot(other.vx, other.vz) < 1) continue;
      const way = Math.atan2(-other.vx, -other.vz);
      const off = Math.abs(Math.atan2(Math.sin(other.yaw - way), Math.cos(other.yaw - way)));
      if (off > 20 * (Math.PI / 180)) lookedOff++;
    }
    expect(sq.visited.length).toBe(1);
    expect(lookedOff / TICK_RATE).toBeGreaterThan(1);
  });
});

/*
 * How a squad works a place (AI-25): a look at it from outside, one on watch while the
 * rest search, a look up between containers alone, and a hold over the way in.
 */
describe('PMC places (AI-25)', () => {
  const lone = (state: SimState, world: CollisionWorld, x: number, z: number): Character => {
    const c = spawnEnemy(state, world, x, 0, z, 0, { faction: 'pmc', skill: DEFAULT_SKILL });
    equip(c, items, 'primary1', createItem(items, 'rifle'));
    equip(c, items, 'rig', createItem(items, 'rig'));
    joinSquad(c, c.id, 0);
    return c;
  };
  it('stops short of a loot stop to watch it, longer with a body lying there', () => {
    const watched = (body: boolean): number => {
      const state = createState(6);
      // Under a roof all the way, so it walks: no runs or halts for open ground.
      const world = makeWorld(80, [{ x: 0, y: 4, z: -30, hx: 12, hy: 0.2, hz: 45, yaw: 0 }]);
      const nav = new NavGrid(world);
      const c = lone(state, world, 0, 0);
      state.loot.push(crate('box', 2, -50, [['bandage', 1]]));
      if (body) {
        const dead = spawnCharacter(state, world, -2, -50);
        dead.health.dead = true;
        // Under the roof, not up on it.
        dead.y = 0;
      }
      startPois(state, mapOf([poi('shop', 'loot', 0, -50)]));
      const sq = newSquad(state, world, c.id);
      let stood = 0;
      for (let t = 0; t < 80 * TICK_RATE && sq.visited.length === 0; t++) {
        run(state, world, 1 / TICK_RATE, nav);
        const d = Math.hypot(c.x, c.z + 50);
        // Its distance is to its own spot at the stop, a little off the stop's middle.
        if (d <= PLACE.viewRange + 3 && d >= PLACE.viewMin - 3 && Math.hypot(c.vx, c.vz) < 0.2) {
          // Standing, it faces the place.
          const to = Math.atan2(-(0 - c.x), -(-50 - c.z));
          const off = Math.abs(Math.atan2(Math.sin(c.yaw - to), Math.cos(c.yaw - to)));
          if (off < 0.6) stood++;
        }
      }
      expect(sq.visited.length).toBe(1);
      return stood / TICK_RATE;
    };
    const plain = watched(false);
    const signs = watched(true);
    expect(plain).toBeGreaterThanOrEqual(PLACE.viewHalt[0] - 0.5);
    expect(signs).toBeGreaterThan(plain + 1);
  });

  it('alone, it looks up between containers', () => {
    const state = createState(2);
    const world = makeWorld();
    const nav = new NavGrid(world);
    const c = lone(state, world, 0, 0);
    state.loot.push(
      crate('left', 18, -3, [['bandage', 1]]),
      crate('right', 22, 3, [['bandage', 1]]),
    );
    startPois(state, mapOf([poi('shop', 'loot', 20, 0)]));
    newSquad(state, world, c.id);
    let first = -1;
    let second = -1;
    for (let t = 0; t < 60 * TICK_RATE && second < 0; t++) {
      run(state, world, 1 / TICK_RATE, nav);
      for (const e of state.events)
        if (e.type === 'search') {
          if (first < 0) first = t;
          else second = t;
        }
    }
    expect(second).toBeGreaterThan(first);
    // The walk between them is a few meters; the rest of the gap is the look up.
    expect((second - first) / TICK_RATE).toBeGreaterThan(PLACE.between[0] + 2);
  });

  it('done searching, it can hold a spot by cover that sees the way it came in', () => {
    let held = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const state = createState(seed);
      // A waist-high crate beside the stop: something to hold behind and see over.
      const world = makeWorld(80, [{ x: 5, y: 0.55, z: -22, hx: 1, hy: 0.55, hz: 0.5, yaw: 0 }]);
      const nav = new NavGrid(world);
      const c = lone(state, world, 0, 20);
      state.loot.push(crate('box', 1, -24, [['bandage', 1]]));
      startPois(state, mapOf([poi('shop', 'loot', 0, -24), poi('next', 'choke', 60, 60)]));
      const sq = newSquad(state, world, c.id);
      sq.stop = 0;
      let saw = false;
      for (let t = 0; t < 90 * TICK_RATE && sq.visited.length < 2 && !saw; t++) {
        run(state, world, 1 / TICK_RATE, nav);
        const a = c.ai!;
        if (!a.overlook || Math.hypot(c.x - a.coverX, c.z - a.coverZ) > 1) continue;
        // In place: behind the crate, with the way it came in in sight.
        expect(Math.hypot(c.x - 5, c.z + 22)).toBeLessThan(4);
        saw = true;
      }
      if (saw) held++;
    }
    // About PLACE.holdChance of the time: some, not all.
    expect(held).toBeGreaterThan(0);
    expect(held).toBeLessThan(12);
  });
});

/* AI-33: a squad's temperament, rolled with it, leans how it works a place. */
describe('squad temperaments (AI-33)', () => {
  it('gives each new squad one of the few, with no draw of its own', () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 40; seed++) {
      const world = makeWorld(80);
      const on = createState(seed);
      const sq = newSquad(on, world, 1);
      seen.add(sq.temper!);
      // The dice left where they'd be without it.
      TEMPER.share = [['careful', 1]];
      try {
        const same = createState(seed);
        newSquad(same, world, 1);
        expect(same.rng).toEqual(on.rng);
      } finally {
        TEMPER.share = SHARE;
      }
    }
    expect([...seen].sort()).toEqual(['aggressive', 'careful', 'patient']);
  });
  const SHARE = TEMPER.share;

  const lone = (state: SimState, world: CollisionWorld, x: number, z: number): Character => {
    const c = spawnEnemy(state, world, x, 0, z, 0, { faction: 'pmc', skill: DEFAULT_SKILL });
    equip(c, items, 'primary1', createItem(items, 'rifle'));
    equip(c, items, 'rig', createItem(items, 'rig'));
    joinSquad(c, c.id, 0);
    return c;
  };

  it('the patient hold a place they worked more often than the aggressive', () => {
    const holds = (temper: Temper) => {
      let held = 0;
      for (let seed = 1; seed <= 12; seed++) {
        const state = createState(seed);
        const world = makeWorld(80, [{ x: 5, y: 0.55, z: -22, hx: 1, hy: 0.55, hz: 0.5, yaw: 0 }]);
        const nav = new NavGrid(world);
        const c = lone(state, world, 0, 20);
        state.loot.push(crate('box', 1, -24, [['bandage', 1]]));
        startPois(state, mapOf([poi('shop', 'loot', 0, -24), poi('next', 'choke', 60, 60)]));
        const sq = newSquad(state, world, c.id);
        sq.temper = temper;
        sq.stop = 0;
        let saw = false;
        for (let t = 0; t < 90 * TICK_RATE && sq.visited.length < 2 && !saw; t++) {
          run(state, world, 1 / TICK_RATE, nav);
          saw = !!c.ai!.overlook;
        }
        if (saw) held++;
      }
      return held;
    };
    expect(holds('patient')).toBeGreaterThan(holds('aggressive'));
  });
});

/*
 * AI-39: a PMC shuts the door of a place it works, reads one found open again, and comes
 * through a door it expects someone behind from the side of the frame.
 */
describe('PMC doors (AI-39)', () => {
  // A wall across the map at z = −10 with one door in it, at x = 0.
  const room = (): CollisionWorld =>
    makeWorld(
      40,
      [
        { x: -20.3, y: 1.5, z: -10, hx: 19.7, hy: 1.5, hz: 0.2, yaw: 0 },
        { x: 20.3, y: 1.5, z: -10, hx: 19.7, hy: 1.5, hz: 0.2, yaw: 0 },
      ],
      [
        {
          x: 0,
          y: 0,
          z: -10,
          yaw: 0,
          width: 1.2,
          height: 2.1,
          thickness: 0.05,
          hinge: 'left',
          key: undefined,
          open: false,
        },
      ],
    );
  const pmc = (state: SimState, world: CollisionWorld, x: number, z: number): Character => {
    const c = spawnEnemy(state, world, x, 0, z, 0, {
      faction: 'pmc',
      skill: { ...DEFAULT_SKILL, contact: true },
    });
    equip(c, items, 'primary1', createItem(items, 'rifle'));
    equip(c, items, 'rig', createItem(items, 'rig'));
    joinSquad(c, c.id, 0);
    return c;
  };
  /** Runs until the squad has shut the door behind it, or the time is up. */
  const untilShut = (on: boolean) => {
    DOORS.on = on;
    try {
      const state = createState(3);
      const world = room();
      const nav = new NavGrid(world);
      const c = pmc(state, world, 0, 2);
      state.loot.push(
        crate('box', 1, -18, [['bandage', 1]]),
        crate('far', 14, -22, [['bandage', 1]]),
      );
      startPois(state, mapOf([poi('shop', 'loot', 0, -18), poi('back', 'loot', 14, -22)]));
      const sq = newSquad(state, world, c.id);
      sq.stop = 0;
      let opened = false;
      for (let t = 0; t < 70 * TICK_RATE && !sq.shut?.length; t++) {
        run(state, world, 1 / TICK_RATE, nav);
        opened ||= state.doors[0]!.open;
        if (sq.visited.length > 1) break;
      }
      return { state, world, nav, c, sq, opened };
    } finally {
      DOORS.on = true;
    }
  };

  it('alone, it shuts the door it came in by before it searches', () => {
    const r = untilShut(true);
    expect(r.opened).toBe(true);
    expect(r.sq.shut).toEqual([0]);
    expect(r.state.doors[0]!.open).toBe(false);
    // From inside.
    expect(r.c.z).toBeLessThan(-10);
  });

  it('without the door rules it leaves it open, as before', () => {
    const r = untilShut(false);
    expect(r.opened).toBe(true);
    expect(r.state.doors[0]!.open).toBe(true);
    expect(r.sq.shut).toBeUndefined();
  });

  it('hears a door it shut being opened by someone else', () => {
    const r = untilShut(true);
    expect(r.sq.shut).toEqual([0]);
    const you = spawnCharacter(r.state, r.world, 0, -8.8);
    useDoor(r.state, r.world, items, you, 0);
    expect(r.state.doors[0]!.open).toBe(true);
    updateAi(r.state, r.world, items, r.nav);
    expect(r.c.ai!.awareness).not.toBe('unaware');
  });

  it('a door it shut, found open at its next stop, is a sign of someone', () => {
    const r = untilShut(true);
    expect(r.sq.shut).toEqual([0]);
    let signs = false;
    for (let t = 0; t < 90 * TICK_RATE && r.sq.visited.length < 2; t++) {
      // Opened behind its back once it's on its way to the next stop.
      if (r.sq.stop === 1) r.state.doors[0]!.open = true;
      run(r.state, r.world, 1 / TICK_RATE, r.nav);
      signs ||= r.c.ai!.signs === 1;
    }
    expect(r.sq.visited.length).toBe(2);
    expect(signs).toBe(true);
    expect(r.sq.shut).toEqual([]);
  });

  /** How far along the frame from the door's middle it stood as the door opened. */
  const openedFrom = (wary: boolean): number => {
    const state = createState(5);
    const world = room();
    const nav = new NavGrid(world);
    const c = pmc(state, world, 0, 2);
    state.loot.push(crate('box', 1, -18, [['bandage', 1]]));
    startPois(state, mapOf([poi('shop', 'loot', 0, -18)]));
    const sq = newSquad(state, world, c.id);
    sq.stop = 0;
    for (let t = 0; t < 40 * TICK_RATE; t++) {
      if (wary) {
        // Wary of something heard in the room.
        const a = c.ai!;
        a.waryTill = state.tick + 60 * TICK_RATE;
        a.heardX = 0;
        a.heardZ = -16;
        a.heardTick = state.tick;
      }
      run(state, world, 1 / TICK_RATE, nav);
      if (state.doors[0]!.open) return Math.abs(c.x);
    }
    return -1;
  };

  it('expecting someone, it opens a door from beside the frame, not the middle', () => {
    const calm = openedFrom(false);
    const wary = openedFrom(true);
    expect(calm).toBeGreaterThanOrEqual(0);
    expect(calm).toBeLessThan(0.6);
    // Past the frame's edge: out of the line through the doorway.
    expect(wary).toBeGreaterThan(0.6 + 0.2);
  });
});
