import { describe, expect, it } from 'vitest';
import type { CompiledMap } from '../content/compile';
import type { EnemyDef, EnemySkill, LoadoutDef } from '../content/enemies';
import { hypot } from '../math';
import { NavGrid } from '../nav/nav-grid';
import { TICK_RATE } from '../tick';
import { CollisionWorld, type BoxDef } from '../world/collision-world';
import { DEFAULT_SKILL, DRAWN, LOOKOUT, joinSquad, spawnEnemy } from './ai';
import { startRaid } from './raid';
import { createState, spawnCharacter, type Character, type SimState } from './state';
import { step } from './step';
import { TEST_ITEMS as items } from './test-items';
import { startEnemies, type EnemyContent } from './waves';
import { giveWeapon } from './weapons';

/*
 * The Marshal's men (HB-4; features/bosses/marshal.md): a boss with guards of unlike kinds,
 * drawn to any gunfire they hear (skill.drawn) and stopping short of it, with a marksman
 * who shoots from where the fight found her while the rest close in.
 */

function makeWorld(boxes: BoxDef[] = [], half = 100): CollisionWorld {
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
  });
}

/** A wall 3 m tall from (x0, z0) to (x1, z1), 0.4 m thick, along x or z. */
function wall(x0: number, z0: number, x1: number, z1: number): BoxDef {
  return {
    x: (x0 + x1) / 2,
    y: 1.5,
    z: (z0 + z1) / 2,
    hx: Math.max(0.2, Math.abs(x1 - x0) / 2),
    hy: 1.5,
    hz: Math.max(0.2, Math.abs(z1 - z0) / 2),
    yaw: 0,
  };
}

const MARSHAL: EnemySkill = {
  ...DEFAULT_SKILL,
  reaction: 0.35,
  holdChance: 0,
  pushChance: 1,
  sprints: true,
  drawn: true,
};
const WREN: EnemySkill = { ...DEFAULT_SKILL, holdChance: 1, lookout: true, drawn: true };

function armed(
  state: SimState,
  world: CollisionWorld,
  x: number,
  z: number,
  faction: 'boss' | 'scav' | 'pmc',
  skill: EnemySkill,
  yaw = 0,
): Character {
  const c = spawnEnemy(state, world, x, 0, z, yaw, { faction, skill });
  giveWeapon(c, items, 'rifle', [], 'round');
  return c;
}

function run(
  state: SimState,
  world: CollisionWorld,
  nav: NavGrid,
  seconds: number,
  each?: (t: number) => boolean | void,
): void {
  for (let i = 0; i < seconds * TICK_RATE; i++) {
    step(state, world, items, {}, nav);
    if (each?.((i + 1) / TICK_RATE)) return;
  }
}

describe("the Marshal's men (HB-4)", () => {
  const type = (id: string, extra: Partial<EnemyDef> = {}): EnemyDef => ({
    formatVersion: 3,
    id,
    name: id,
    faction: 'boss',
    loadout: 'kit',
    skill: MARSHAL,
    ...extra,
  });
  const kit: LoadoutDef = {
    formatVersion: 2,
    id: 'kit',
    weapons: [{ weight: 1, item: 'rifle', ammo: [{ weight: 1, item: 'round' }] }],
    spares: {
      auto: [30, 30],
      sniper: [30, 30],
      semi: [30, 30],
      autoPistol: [30, 30],
      byLevel: [1, 1, 1, 1, 1, 1],
    },
  };
  const content: EnemyContent = {
    types: new Map([
      [
        'marshal',
        type('marshal', {
          guards: [
            { enemy: 'anvil', count: 1 },
            { enemy: 'wren', count: 1 },
          ],
        }),
      ],
      ['anvil', type('anvil')],
      ['wren', type('wren', { skill: WREN })],
    ]),
    loadouts: new Map([['kit', kit]]),
    tables: new Map(),
    patrols: new Map(),
  };
  const mapWith = (chance?: number) =>
    ({
      markers: [
        {
          type: 'enemySpawn',
          id: 'b',
          enemy: 'marshal',
          x: 8,
          y: 0,
          z: 8,
          yaw: 0,
          ...(chance !== undefined && { chance }),
        },
      ],
      zones: [],
      patrols: [],
    }) as unknown as CompiledMap;

  it('spawns as three of unlike kinds, one of each guard, in his squad', () => {
    const state = createState(4);
    const world = makeWorld();
    spawnCharacter(state, world, 90, 90, 0, 1);
    startRaid(state, mapWith(), 1200);
    const out = startEnemies(state, world, mapWith(), items, content);
    expect(out.map((c) => c.look?.type)).toEqual(['marshal', 'anvil', 'wren']);
    for (const c of out) expect(c.ai!.squad).toBe(out[0]!.id);
    expect(out[2]!.ai!.skill.lookout).toBe(true);
  });

  it('is in some raids and not others', () => {
    let raids = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const state = createState(seed);
      const world = makeWorld();
      spawnCharacter(state, world, 90, 90, 0, 1);
      startRaid(state, mapWith(0.4), 1200);
      const out = startEnemies(state, world, mapWith(0.4), items, content);
      expect([0, 3]).toContain(out.length);
      if (out.length) raids++;
    }
    expect(raids).toBeGreaterThan(8);
    expect(raids).toBeLessThan(26);
  });

  /**
   * A scav and a PMC fight at x 60, behind a wall from the squad at x 0. The squad's nearest
   * approach to the fight, and whether it ever saw either of them.
   */
  function drawnTo(skill: EnemySkill, seed: number, after = 0): { nearest: number; start: number } {
    const was = DRAWN.after;
    DRAWN.after = after;
    const world = makeWorld([wall(30, -40, 30, 40)]);
    const nav = new NavGrid(world);
    const state = createState(seed);
    const boss = armed(state, world, 0, 0, 'boss', skill);
    const mate = armed(state, world, -2, 2, 'boss', skill);
    joinSquad(boss, boss.id, 0);
    joinSquad(mate, boss.id, 1);
    const scav = armed(state, world, 60, -6, 'scav', DEFAULT_SKILL, Math.PI);
    const pmc = armed(state, world, 60, 6, 'pmc', DEFAULT_SKILL);
    for (const c of [scav, pmc]) c.health.hp.fill(1e6);
    const at = () => hypot(boss.x - 60, boss.z);
    const start = at();
    let nearest = start;
    run(state, world, nav, 45, () => {
      nearest = Math.min(nearest, at());
    });
    DRAWN.after = was;
    return { nearest, start };
  }

  it('comes to a fight between others that it hears, and stops short of it', () => {
    const { nearest, start } = drawnTo(MARSHAL, 7);
    expect(nearest).toBeLessThan(start - 15);
  });

  it("leaves a raid's first fights alone", () => {
    const { nearest, start } = drawnTo(MARSHAL, 7, 600);
    expect(nearest).toBeGreaterThan(start - 3);
  });

  it("leaves the AI's fights alone without the skill", () => {
    const { drawn: _, ...plain } = MARSHAL;
    const { nearest, start } = drawnTo(plain, 7);
    expect(nearest).toBeGreaterThan(start - 3);
  });

  it('has its marksman fire slow shots from where she stands while the Marshal fights his way', () => {
    const world = makeWorld();
    const nav = new NavGrid(world);
    const state = createState(9);
    const boss = armed(state, world, 0, 0, 'boss', MARSHAL, Math.PI);
    const wren = armed(state, world, -3, 0, 'boss', WREN, Math.PI);
    joinSquad(boss, boss.id, 0);
    joinSquad(wren, boss.id, 1);
    const me = spawnCharacter(state, world, 0, 45);
    me.health.hp.fill(1e6);
    const from = { x: wren.x, z: wren.z };
    let shots = 0;
    let his = 0;
    let fought = false;
    run(state, world, nav, 20, () => {
      if (wren.ai!.awareness === 'alert' && wren.ai!.seesTarget) fought = true;
      if (state.events.some((e) => e.type === 'shot' && e.by === wren.id)) shots++;
      if (state.events.some((e) => e.type === 'shot' && e.by === boss.id)) his++;
    });
    expect(fought).toBe(true);
    // slow aimed shots against his bursts
    expect(his).toBeGreaterThan(shots * 2);
    expect(shots).toBeGreaterThan(0);
    // she fired from her spot or ducked there: she never ran in with him
    expect(hypot(wren.x - me.x, wren.z - me.z)).toBeGreaterThan(LOOKOUT.near);
    expect(hypot(wren.x - from.x, wren.z - from.z)).toBeLessThan(8);
  });
});
