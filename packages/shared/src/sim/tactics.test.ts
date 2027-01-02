import { describe, expect, it } from 'vitest';
import type { EnemySkill } from '../content/enemies';
import { NavGrid, SPOT_HOLD } from '../nav/nav-grid';
import { TICK_RATE } from '../tick';
import { CollisionWorld, type BoxDef, type SpotDef } from '../world/collision-world';
import {
  AI,
  AIM,
  CONTACT,
  DEFAULT_SKILL,
  HOLD,
  LEAN,
  LOOKOUT,
  OTHER_GUN,
  NERVE,
  NOWHERE,
  SPOTS,
  READ,
  SCAVENGE,
  TALK,
  TACTICS,
  clearLine,
  joinSquad,
  spawnEnemy,
  updateAi,
} from './ai';
import { createItem } from './create-item';
import { equip, heldWeapon, stow } from './gear';
import { CHEST, LEFT_ARM, LEFT_LEG, shootCharacter } from './health';
import { launchGrenade } from './grenades';
import { ammoDef, grenadeDef } from '../content/items';
import type { MedUse } from './meds';
import {
  createState,
  spawnCharacter,
  type Character,
  type PlayerInput,
  type SimState,
} from './state';
import { newSquad, TEMPER, type Temper } from './routes';
import { step } from './step';
import { TEST_ITEMS as items } from './test-items';
import { giveWeapon } from './weapons';

/*
 * How PMCs fight (AI rework session 5): the callout, sprinting to cover and leaving it
 * sooner, pushing on a reload or heal they hear, and a squad splitting into holders firing
 * at your cover and flankers. AI-6: frag grenades.
 */

function makeWorld(boxes: BoxDef[] = [], half = 60, spots: SpotDef[] = []): CollisionWorld {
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
    spots,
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

const PMC_SKILL: EnemySkill = {
  ...DEFAULT_SKILL,
  coverTime: [0.6, 1.4],
  sprintToCover: true,
  listen: 10,
};

function pmc(
  state: SimState,
  world: CollisionWorld,
  x: number,
  z: number,
  yaw: number,
  skill: EnemySkill = PMC_SKILL,
): Character {
  const c = spawnEnemy(state, world, x, 0, z, yaw, { faction: 'pmc', skill });
  giveWeapon(c, items, 'rifle', [], 'round');
  return c;
}

function squad(team: Character[]): void {
  team.forEach((c, i) => joinSquad(c, team[0]!.id, i));
}

/** You, at (x, z), too tough to die. */
function you(state: SimState, world: CollisionWorld, x: number, z: number): Character {
  const c = spawnCharacter(state, world, x, z);
  c.health.hp.fill(1e6);
  return c;
}

/** Runs ticks, calling each after every one. */
function run(
  state: SimState,
  world: CollisionWorld,
  nav: NavGrid,
  seconds: number,
  each?: () => void,
): void {
  for (let i = 0; i < seconds * TICK_RATE; i++) {
    step(state, world, items, {}, nav);
    each?.();
  }
}

describe('PMC fighting', () => {
  it('calls out once when the squad spots you', () => {
    const state = createState(1);
    const world = makeWorld();
    const nav = new NavGrid(world);
    const team = [0, 1, 2].map((i) => pmc(state, world, i * 3, 0, 0));
    squad(team);
    const me = you(state, world, 3, -15);
    const callers: number[] = [];
    run(state, world, nav, 3, () => {
      for (const e of state.events)
        if (e.type === 'callout') {
          expect(e.target).toBe(me.id);
          callers.push(e.by);
        }
    });
    expect(team.every((m) => m.ai!.awareness === 'alert')).toBe(true);
    expect(callers).toHaveLength(1);

    // Lone enemies don't call out.
    const lone = createState(1);
    pmc(lone, world, 0, 0, 0);
    you(lone, world, 0, -15);
    let any = false;
    run(lone, world, nav, 3, () => {
      any ||= lone.events.some((e) => e.type === 'callout');
    });
    expect(any).toBe(false);
  });

  it('goes to cover and stays there less long than its default', () => {
    // A long wall east of it, between you and the ground beyond.
    const world = makeWorld([wall(4, -4, 14, -4)]);
    const nav = new NavGrid(world);
    const stays = (skill: EnemySkill): { sprinted: boolean; longest: number } => {
      const state = createState(5);
      const c = pmc(state, world, 0, 0, 0, skill);
      you(state, world, 0, -20);
      run(state, world, nav, 5);
      expect(c.ai!.awareness).toBe('alert');
      let sprinted = false;
      let inCover = 0;
      let longest = 0;
      for (let k = 0; k < 4; k++) {
        c.ai!.hurt = true;
        run(state, world, nav, 4, () => {
          // Kept full: its reloads never run dry now (ID-10), and one in cover would hold it
          // there for the reload, which isn't what this measures.
          heldWeapon(c)!.mag = 30;
          if (c.ai!.activity === 'takeCover' && c.ai!.input.sprint) sprinted = true;
          inCover = c.ai!.activity === 'cover' ? inCover + 1 / TICK_RATE : 0;
          longest = Math.max(longest, inCover);
        });
      }
      return { sprinted, longest };
    };
    const pmcStays = stays(PMC_SKILL);
    const scavStays = stays(DEFAULT_SKILL);
    // Since AI-10 a PMC that sees you walks to cover firing ('walks there firing' below);
    // it sprints only out of your sight. Scavs never sprint to it.
    expect(scavStays.sprinted).toBe(false);
    expect(pmcStays.longest).toBeGreaterThan(0);
    expect(pmcStays.longest).toBeLessThanOrEqual(1.4 + 2 / TICK_RATE);
    expect(scavStays.longest).toBeGreaterThanOrEqual(AI.coverTime[0]);
  });

  it('finds the one piece of cover about, whatever the dice (AI-32)', () => {
    // A 2 m stub of wall off to its side, the only thing on open ground.
    const world = makeWorld([wall(5, -3, 7, -3)]);
    const nav = new NavGrid(world);
    let hid = 0;
    for (let seed = 1; seed <= 8; seed++) {
      const state = createState(seed);
      const c = pmc(state, world, 0, 0, 0);
      const me = you(state, world, 0, -20);
      run(state, world, nav, 3);
      c.ai!.hurt = true;
      let behind = false;
      run(state, world, nav, 5, () => {
        heldWeapon(c)!.mag = 30;
        if (c.ai!.activity !== 'cover') return;
        // In cover: out of your sight, by the wall.
        if (
          !clearLine(world, me.x, 1.6, me.z, c.x, c.y + 1, c.z) &&
          Math.hypot(c.x - 6, c.z + 2.3) < 2
        )
          behind = true;
      });
      if (behind) hid++;
    }
    expect(hid).toBe(8);
  });

  it('going to cover while it sees you, it walks there firing; up close it just fights', () => {
    const go = (dist: number) => {
      // A low wall 6 m to its side to take cover behind.
      const world = makeWorld([{ x: 6, y: 0.75, z: -dist, hx: 3, hy: 0.75, hz: 0.2, yaw: 0 }]);
      const nav = new NavGrid(world);
      const state = createState(9);
      const c = pmc(state, world, 0, -dist, Math.PI);
      stow(c, items, createItem(items, 'round', 200));
      you(state, world, 0, 0);
      let toCover = 0;
      let shotsOnWay = 0;
      let sprintedSeeing = false;
      run(state, world, nav, 8, () => {
        // Hit now and then: it wants cover.
        if (state.tick % TICK_RATE === 0) c.ai!.hurt = true;
        if (c.ai!.activity !== 'takeCover') return;
        toCover++;
        if (c.ai!.seesTarget && c.ai!.input.sprint) sprintedSeeing = true;
        shotsOnWay += state.events.filter((e) => e.type === 'shot' && e.by === c.id).length;
      });
      return { toCover, shotsOnWay, sprintedSeeing };
    };
    const far = go(18);
    expect(far.toCover).toBeGreaterThan(0);
    expect(far.shotsOnWay).toBeGreaterThan(0);
    expect(far.sprintedSeeing).toBe(false);
    // Within TACTICS.closeFight it never turns its back to go for cover.
    expect(go(TACTICS.closeFight - 3).toCover).toBe(0);
  });

  it('hearing you reload round a corner, it comes round it at you', () => {
    // You behind the end of a wall, 9 m off; it had lost you and was searching elsewhere.
    const world = makeWorld([wall(2, -14, 2, -2)]);
    const nav = new NavGrid(world);
    const trial = (skill: EnemySkill, at: number): { sees: number; c: Character } => {
      const state = createState(3);
      const c = pmc(state, world, 0, 0, 0, skill);
      const me = you(state, world, 4, at);
      giveWeapon(me, items, 'rifle', [], 'round');
      const ai = c.ai!;
      ai.awareness = 'searching';
      ai.activity = 'searchScan';
      ai.target = me.id;
      ai.focusX = -30;
      ai.focusY = 0;
      ai.focusZ = 30;
      ai.timer = 10;
      heldWeapon(me)!.reloading = 3;
      let sees = -1;
      let t = 0;
      run(state, world, nav, 5, () => {
        t += 1 / TICK_RATE;
        if (sees < 0 && ai.seesTarget) sees = t;
      });
      return { sees, c };
    };
    const heard = trial(PMC_SKILL, -8);
    expect(heard.sees).toBeGreaterThan(0);
    expect(heard.sees).toBeLessThan(4);
    // Deaf to it, or too far to hear it: it searches on, the other way.
    expect(trial(DEFAULT_SKILL, -8).sees).toBe(-1);
    expect(trial(PMC_SKILL, -13).sees).toBe(-1);
  });

  it('hearing you heal while it fights you out of sight, it pushes, not hiding', () => {
    const world = makeWorld([wall(2, -14, 2, -2)]);
    const nav = new NavGrid(world);
    const state = createState(3);
    const c = pmc(state, world, 0, 0, 0);
    const me = you(state, world, 4, -8);
    const ai = c.ai!;
    ai.awareness = 'alert';
    ai.activity = 'cover';
    ai.target = me.id;
    ai.timer = 10;
    me.using = { left: 3 } as MedUse;
    // On its perception tick.
    while ((state.tick + c.id) % AI.perceiveEvery !== 0) state.tick++;
    updateAi(state, world, items, nav);
    expect(ai.activity).toBe('engage');
    expect(ai.rush).toBeGreaterThan(TACTICS.rushTime - 0.1);
    expect(Math.hypot(ai.focusX - me.x, ai.focusZ - me.z)).toBeLessThan(0.01);
  });

  it('losing you behind cover, the squad splits: the leader fires at it, the other flanks', () => {
    // A wall between you and the squad, 2 m in front of you.
    const world = makeWorld([wall(-4, -2, 4, -2)]);
    const nav = new NavGrid(world);
    const state = createState(4);
    const team = [-1.5, 1.5].map((x) => pmc(state, world, x, -20, Math.PI));
    squad(team);
    const [leader, flanker] = team as [Character, Character];
    // Seen out in the open first...
    const me = you(state, world, 7, 0);
    run(state, world, nav, 5);
    expect(team.every((m) => m.ai!.awareness === 'alert')).toBe(true);
    // ...then behind the wall.
    me.x = 0;
    me.z = 0;
    let suppressed = false;
    let flanked = false;
    let onCover = 0;
    let seenAt = -1;
    let angle = 0;
    let t = 0;
    run(state, world, nav, 15, () => {
      t += 1 / TICK_RATE;
      if (leader.ai!.activity === 'suppress') suppressed = true;
      if (flanker.ai!.activity === 'flank') flanked = true;
      for (const e of state.events)
        if (e.type === 'shot' && e.by === leader.id && Math.abs(e.toZ + 2.2) < 0.3) onCover++;
      // Seen again once it's on its way round (not still, from before you moved).
      if (seenAt < 0 && flanked && flanker.ai!.seesTarget) {
        seenAt = t;
        const a = Math.atan2(flanker.z - me.z, flanker.x - me.x);
        const b = Math.atan2(leader.z - me.z, leader.x - me.x);
        angle = Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))) / (Math.PI / 180);
      }
    });
    expect(suppressed).toBe(true);
    expect(flanked).toBe(true);
    // The leader's rounds hit the wall in front of you.
    expect(onCover).toBeGreaterThan(3);
    // The flanker came round and saw you from well off the leader's line.
    expect(seenAt).toBeGreaterThan(0);
    expect(angle).toBeGreaterThanOrEqual(TACTICS.flankAngle - 5);
  });

  it('a squad of four splits two and two', () => {
    const world = makeWorld([wall(-4, -2, 4, -2)]);
    const nav = new NavGrid(world);
    const state = createState(6);
    const team = [-3, -1, 1, 3].map((x) => pmc(state, world, x, -20, Math.PI));
    squad(team);
    const me = you(state, world, 7, 0);
    run(state, world, nav, 5);
    me.x = 0;
    me.z = 0;
    const parts = new Map<number, string>();
    run(state, world, nav, 3, () => {
      for (const m of team) {
        const a = m.ai!.activity;
        if ((a === 'suppress' || a === 'flank') && !parts.has(m.id)) parts.set(m.id, a);
      }
    });
    expect([...parts.values()].filter((a) => a === 'suppress')).toHaveLength(2);
    expect([...parts.values()].filter((a) => a === 'flank')).toHaveLength(2);
    // By place: the leader and the first follower hold.
    expect(parts.get(team[0]!.id)).toBe('suppress');
    expect(parts.get(team[1]!.id)).toBe('suppress');
  });

  it('a holder that cannot put rounds on your cover moves to where it can', () => {
    // A second wall in front of the leader blocks its line to where you hide. It sees you
    // out east first, then stands behind that wall, so every seed starts it blocked (where
    // the first seconds leave it varies, and from some spots its rounds already land).
    for (let seed = 1; seed <= 8; seed++) {
      const world = makeWorld([wall(-4, -2, 4, -2), wall(-3.5, -14, 0, -14)]);
      const nav = new NavGrid(world);
      const state = createState(seed);
      const team = [-1.5, 1.5].map((x) => pmc(state, world, x, -20, Math.PI));
      squad(team);
      const leader = team[0]!;
      const me = you(state, world, 7, 0);
      run(state, world, nav, 5);
      expect(leader.ai!.awareness, `seed ${seed}`).toBe('alert');
      leader.x = -1.5;
      leader.z = -17;
      leader.ai!.hasGoal = false;
      me.x = 0;
      me.z = 0;
      let moved = false;
      let onCover = 0;
      run(state, world, nav, 10, () => {
        if (leader.ai!.activity === 'suppress' && leader.ai!.vantage) moved = true;
        for (const e of state.events)
          if (e.type === 'shot' && e.by === leader.id && Math.abs(e.toZ + 2.2) < 0.3) onCover++;
      });
      expect(moved, `seed ${seed}`).toBe(true);
      expect(onCover, `seed ${seed}`).toBeGreaterThan(3);
    }
  });

  it('never fires at your cover through a wall at its own muzzle', () => {
    const world = makeWorld([wall(-3, -0.8, 3, -0.8)]);
    const nav = new NavGrid(world);
    const state = createState(3);
    const c = pmc(state, world, 0, 0, 0);
    const me = you(state, world, 0, -3);
    const ai = c.ai!;
    let shots = 0;
    for (let t = 0; t < 2 * TICK_RATE; t++) {
      c.x = c.z = 0;
      ai.awareness = 'alert';
      ai.activity = 'suppress';
      ai.target = me.id;
      ai.seesTarget = false;
      ai.timer = 5;
      ai.focusX = me.x;
      ai.focusY = me.y;
      ai.focusZ = me.z;
      step(state, world, items, {}, nav);
      shots += state.events.filter((e) => e.type === 'shot').length;
    }
    expect(shots).toBe(0);
  });

  it('watching a way up, it stands a while at each spot it moves to', () => {
    const world = makeWorld([{ x: 0, y: 2.25, z: -12, hx: 4, hy: 2.25, hz: 4, yaw: 0 }]);
    const nav = new NavGrid(world);
    const state = createState(3);
    const c = pmc(state, world, 0, 0, 0);
    const me = you(state, world, 0, -14);
    const ai = c.ai!;
    ai.awareness = 'alert';
    ai.activity = 'loiter';
    ai.target = me.id;
    ai.reachable = false;
    ai.timer = -1;
    ai.coverX = ai.wayX = c.x;
    ai.coverY = ai.wayY = c.y;
    ai.coverZ = ai.wayZ = c.z;
    updateAi(state, world, items, nav);
    expect(ai.activity).toBe('hold');
    expect(ai.timer).toBeGreaterThan(AI.holdTime - 0.1);
  });

  it('fires its own longer bursts', () => {
    const bursts = (skill: EnemySkill): number[] => {
      const world = makeWorld();
      const nav = new NavGrid(world);
      const state = createState(5);
      const c = pmc(state, world, 0, -25, Math.PI, skill);
      stow(c, items, createItem(items, 'round', 300));
      you(state, world, 0, 0);
      const sizes: number[] = [];
      let last = -Infinity;
      run(state, world, nav, 8, () => {
        for (const e of state.events) {
          if (e.type !== 'shot' || e.by !== c.id) continue;
          if (state.tick - last > 0.2 * TICK_RATE) sizes.push(0);
          sizes[sizes.length - 1]!++;
          last = state.tick;
        }
      });
      return sizes.slice(0, -1);
    };
    const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
    const long = bursts({ ...PMC_SKILL, burst: [6, 6], burstPause: [0.15, 0.15] });
    expect(long.length).toBeGreaterThan(3);
    expect(mean(long)).toBeGreaterThan(5);
    // Beyond 15 m an enemy without its own fires 2–3 at a time.
    expect(mean(bursts(PMC_SKILL))).toBeLessThan(3.5);
  });

  it("a squad doesn't go to other AI's gunfire, but does to yours", () => {
    const heard = (byScav: boolean): string => {
      const world = makeWorld();
      const nav = new NavGrid(world);
      const state = createState(8);
      const team = [-1.5, 1.5].map((x) => pmc(state, world, x, 0, 0));
      squad(team);
      // Behind them, 30 m off, firing into the air.
      const shooter = byScav
        ? spawnEnemy(state, world, 0, 0, 30, 0, {})
        : spawnCharacter(state, world, 0, 30);
      state.events.length = 0;
      state.events.push({
        type: 'shot',
        by: shooter.id,
        fromX: 0,
        fromY: 1.6,
        fromZ: 30,
        toX: 0,
        toY: 100,
        toZ: 30,
        hit: 'none',
        target: 0,
        loudness: 150,
        pellet: 0,
      });
      updateAi(state, world, items, nav);
      return team[0]!.ai!.awareness;
    };
    expect(heard(true)).toBe('unaware');
    expect(heard(false)).not.toBe('unaware');
  });

  it('a raid saved mid-flank carries on the same', () => {
    const world = makeWorld([wall(-4, -2, 4, -2)]);
    const nav = new NavGrid(world);
    const state = createState(4);
    const team = [-1.5, 1.5].map((x) => pmc(state, world, x, -20, Math.PI));
    squad(team);
    const me = you(state, world, 7, 0);
    run(state, world, nav, 5);
    me.x = 0;
    me.z = 0;
    run(state, world, nav, 2);
    expect(team[1]!.ai!.activity).toBe('flank');
    const copy = JSON.parse(JSON.stringify(state)) as SimState;
    run(state, world, nav, 3);
    run(copy, world, nav, 3);
    expect(copy.entities.map((e) => [e.x, e.z])).toEqual(state.entities.map((e) => [e.x, e.z]));
  });
});

describe('PMC grenades', () => {
  /** A seed whose squad throws behind the wall within the test's time (re-pick if moves change). */
  const THROWS = 1;
  /** A squad of n carrying `kit` each, standing `dist` m north of a 3 m wall you hide 2 m behind. */
  function behindWall(
    seed: number,
    dist: number,
    n = 2,
    kit: string[] = ['grenade'],
  ): { state: SimState; world: CollisionWorld; nav: NavGrid; team: Character[]; me: Character } {
    const world = makeWorld([wall(-4, -2, 4, -2)]);
    const nav = new NavGrid(world);
    const state = createState(seed);
    const team = Array.from({ length: n }, (_, i) =>
      pmc(state, world, (i - (n - 1) / 2) * 3, -dist, Math.PI),
    );
    for (const m of team) for (const id of kit) stow(m, items, createItem(items, id));
    squad(team);
    // Seen out in the open first, then behind the wall.
    const me = you(state, world, 7, 0);
    run(state, world, nav, 5);
    expect(team.every((m) => m.ai!.awareness === 'alert')).toBe(true);
    me.x = 0;
    me.z = 0;
    return { state, world, nav, team, me };
  }

  it('lobs a frag over your cover that lands by you; its mates take nothing', () => {
    // A seed where a throw comes in time: most don't, the squad pushes in shooting instead.
    const { state, world, nav, team, me } = behindWall(THROWS, 17);
    const ids = new Set(team.map((m) => m.id));
    let thrown = 0;
    let off = Infinity;
    let hurt = 0;
    run(state, world, nav, 20, () => {
      for (const e of state.events) {
        if (e.type === 'throw' && ids.has(e.by)) thrown++;
        if (e.type === 'explosion' && ids.has(e.by))
          off = Math.min(off, Math.hypot(e.x - me.x, e.z - me.z));
        if (e.type === 'damage' && e.cause === 'explosion') {
          expect(ids.has(e.target)).toBe(false);
          if (e.target === me.id) hurt += e.amount;
        }
      }
    });
    expect(thrown).toBeGreaterThanOrEqual(1);
    expect(off).toBeLessThan(TACTICS.throwSlack);
    expect(hurt).toBeGreaterThan(200);
  });

  it('throws onto a roof it cannot get up to', () => {
    // A 14 m square block 4.5 m tall, with no way up; you on it, out of sight over 10 m in.
    const world = makeWorld([{ x: 0, y: 2.25, z: 0, hx: 7, hy: 2.25, hz: 7, yaw: 0 }]);
    const nav = new NavGrid(world);
    const state = createState(2);
    const c = pmc(state, world, 0, -20, Math.PI);
    stow(c, items, createItem(items, 'grenade'));
    const me = you(state, world, 0, -6);
    expect(me.y).toBeCloseTo(4.5, 1);
    run(state, world, nav, 4);
    expect(c.ai!.awareness).toBe('alert');
    me.z = 4;
    let landed: { x: number; y: number; z: number } | null = null;
    let threwFrom = '';
    run(state, world, nav, 25, () => {
      for (const e of state.events) {
        if (e.type === 'throw') threwFrom = c.ai!.activity;
        if (e.type === 'explosion' && !landed) landed = { x: e.x, y: e.y, z: e.z };
      }
    });
    expect(c.ai!.reachable).toBe(false);
    expect(threwFrom).not.toBe('');
    expect(landed!.y).toBeGreaterThan(4.5);
    expect(Math.hypot(landed!.x - me.x, landed!.z - me.z)).toBeLessThan(TACTICS.throwSlack);
  });

  it('still throws up at you after hearing you reload up there', () => {
    // A push it can't make mustn't count as one for the rest of the fight.
    const world = makeWorld([{ x: 0, y: 2.25, z: 0, hx: 7, hy: 2.25, hz: 7, yaw: 0 }]);
    const nav = new NavGrid(world);
    let thrown = 0;
    for (const seed of [1, 2, 3]) {
      const state = createState(seed);
      const c = pmc(state, world, 0, -12, Math.PI, { ...PMC_SKILL, listen: 14 });
      stow(c, items, createItem(items, 'grenade'));
      const me = you(state, world, 0, -6);
      giveWeapon(me, items, 'rifle', [], 'round');
      run(state, world, nav, 4);
      me.z = -1;
      heldWeapon(me)!.reloading = 1;
      run(state, world, nav, 1);
      expect(c.ai!.rush).toBeGreaterThan(0);
      run(state, world, nav, 11, () => {
        thrown += state.events.filter((e) => e.type === 'throw').length;
      });
      expect(c.ai!.reachable).toBe(false);
      expect(c.ai!.rush).toBe(0);
    }
    expect(thrown).toBeGreaterThan(0);
  });

  it('never throws from close up, while pushing, or without a frag', () => {
    // Throws, or (within) only those made from closer than that to you, at the origin.
    const throws = (
      s: SimState,
      seconds: number,
      world: CollisionWorld,
      nav: NavGrid,
      within = Infinity,
    ): number => {
      let n = 0;
      run(s, world, nav, seconds, () => {
        for (const e of s.events) {
          if (e.type !== 'throw') continue;
          const by = s.entities.find((c) => c.id === e.by)!;
          if (Math.hypot(by.x, by.z) < within) n++;
        }
      });
      return n;
    };
    // Closer than throwMin (it may still back off and throw from further).
    for (const seed of [1, 2, 3]) {
      const { state, world, nav } = behindWall(seed, 7);
      expect(throws(state, 12, world, nav, TACTICS.throwMin)).toBe(0);
    }
    // Only a smoke.
    for (const seed of [1, 2, 3]) {
      const { state, world, nav } = behindWall(seed, 14, 2, ['smoke']);
      expect(throws(state, 12, world, nav)).toBe(0);
    }
    // On its own, always pushing in when it loses you.
    for (const seed of [1, 2, 3]) {
      const world = makeWorld([wall(-4, -2, 4, -2)]);
      const nav = new NavGrid(world);
      const state = createState(seed);
      const c = pmc(state, world, 0, -14, Math.PI, { ...PMC_SKILL, holdChance: 0 });
      stow(c, items, createItem(items, 'grenade'));
      const me = you(state, world, 7, 0);
      run(state, world, nav, 5);
      me.x = 0;
      me.z = 0;
      expect(throws(state, 12, world, nav)).toBe(0);
    }
  });

  it('one AI grenade at a time near a spot: the area token', () => {
    let thrown = 0;
    for (const seed of [1, 2, 3, 4]) {
      const { state, world, nav, team } = behindWall(seed, 14, 4, ['grenade', 'grenade']);
      run(state, world, nav, 25, () => {
        thrown += state.events.filter((e) => e.type === 'throw').length;
        let live = state.grenades.length;
        for (const m of team) if (m.ai!.toss) live++;
        expect(live).toBeLessThanOrEqual(1);
      });
    }
    expect(thrown).toBeGreaterThanOrEqual(2);
  });

  it('a raid saved while it turns to throw carries on the same', () => {
    const { state, world, nav, team } = behindWall(THROWS, 17);
    let saved: SimState | null = null;
    for (let i = 0; i < 15 * TICK_RATE && !saved; i++) {
      step(state, world, items, {}, nav);
      if (team.some((m) => m.ai!.toss)) saved = JSON.parse(JSON.stringify(state)) as SimState;
    }
    expect(saved).not.toBeNull();
    run(state, world, nav, 5);
    run(saved!, world, nav, 5);
    expect(saved!.entities.map((e) => [e.x, e.z, e.health.hp])).toEqual(
      state.entities.map((e) => [e.x, e.z, e.health.hp]),
    );
  });
});

describe('PMC healing (2026-11-08)', () => {
  const HEALER: EnemySkill = { ...PMC_SKILL, heals: true };
  const hurt = (c: Character): void => {
    c.health.bleeding[LEFT_LEG] = true;
    c.health.hp[CHEST] = 30;
  };
  const kit = (c: Character, ...ids: string[]): void => {
    // A rig, as every PMC's kit has: a medkit (1×2) doesn't go in the pockets' 1×1 slots.
    equip(c, items, 'rig', createItem(items, 'rig'));
    for (const id of ids) stow(c, items, createItem(items, id));
  };
  const usedOf = (
    state: SimState,
    c: Character,
    seconds: number,
    world: CollisionWorld,
    nav: NavGrid,
  ) => {
    const used = new Set<string>();
    run(state, world, nav, seconds, () => {
      if (c.using) used.add(c.using.item);
    });
    return used;
  };

  it('calm, it bandages its bleeding and uses a medkit, never a surgery kit', () => {
    const go = (skill: EnemySkill) => {
      const world = makeWorld();
      const nav = new NavGrid(world);
      const state = createState(1);
      const c = pmc(state, world, 0, 0, 0, skill);
      kit(c, 'bandage', 'medkit', 'surgery');
      hurt(c);
      // A broken arm a surgery kit would mend.
      c.health.hp[LEFT_ARM] = 0;
      const used = usedOf(state, c, 10, world, nav);
      return { used, c };
    };
    const healer = go(HEALER);
    expect(healer.used.has('bandage')).toBe(true);
    expect(healer.used.has('medkit')).toBe(true);
    expect(healer.used.has('surgery')).toBe(false);
    expect(healer.c.health.bleeding[LEFT_LEG]).toBe(false);
    expect(healer.c.health.hp[CHEST]).toBeGreaterThan(60);
    expect(healer.c.health.hp[LEFT_ARM]).toBe(0);
    // Without the skill (scavs), nothing.
    expect(go(PMC_SKILL).used.size).toBe(0);
  });

  it('never treats itself while it can see you: it fights', () => {
    const world = makeWorld();
    const nav = new NavGrid(world);
    const state = createState(2);
    const c = pmc(state, world, 0, -15, Math.PI, HEALER);
    kit(c, 'bandage', 'medkit');
    stow(c, items, createItem(items, 'round', 200));
    you(state, world, 0, 0);
    // Hurt once it's fighting you (calm, it would treat itself at once).
    run(state, world, nav, 2);
    expect(c.ai!.seesTarget).toBe(true);
    hurt(c);
    let shots = 0;
    const used = new Set<string>();
    run(state, world, nav, 6, () => {
      if (c.using) used.add(c.using.item);
      shots += state.events.filter((e) => e.type === 'shot' && e.by === c.id).length;
    });
    expect(c.ai!.seesTarget).toBe(true);
    expect(used.size).toBe(0);
    expect(shots).toBeGreaterThan(10);
  });

  /**
   * It sees you in the open, then smoke hides you (sight, not cover: from where you are it's
   * still in the open); a low wall 6 m long stands off to its side.
   */
  const lost = (withCover: boolean) => {
    const boxes = withCover ? [{ x: 6, y: 0.75, z: -14, hx: 3, hy: 0.75, hz: 0.2, yaw: 0 }] : [];
    const world = makeWorld(boxes);
    const nav = new NavGrid(world);
    const state = createState(3);
    const c = pmc(state, world, 0, -15, Math.PI, HEALER);
    kit(c, 'bandage', 'medkit');
    you(state, world, 0, 0);
    run(state, world, nav, 3);
    expect(c.ai!.awareness).toBe('alert');
    hurt(c);
    state.smokes.push({ id: 999, x: 0, y: 1, z: -8, radius: 5, age: 5, time: 60 });
    const x0 = c.x;
    const z0 = c.z;
    let farthest = 0;
    let coverAct = false;
    let usedAt: [number, number] | null = null;
    run(state, world, nav, 12, () => {
      farthest = Math.max(farthest, Math.hypot(c.x - x0, c.z - z0));
      if (c.ai!.activity === 'takeCover' || c.ai!.activity === 'cover') coverAct = true;
      if (c.using && !usedAt) usedAt = [c.x, c.z];
    });
    return { c, farthest, coverAct, usedAt: usedAt as [number, number] | null, x0, z0 };
  };

  it('losing you, it treats itself in cover nearby, not far off', () => {
    const r = lost(true);
    expect(r.coverAct).toBe(true);
    expect(r.usedAt).not.toBeNull();
    // Behind the wall from you (south of it).
    expect(r.usedAt![0]).toBeGreaterThan(2.5);
    expect(r.usedAt![1]).toBeLessThan(-14);
    expect(r.farthest).toBeLessThan(AI.coverRadius + 1);
    expect(r.c.health.bleeding[LEFT_LEG]).toBe(false);
  });

  it('with no cover nearby, it treats itself where it stands', () => {
    const r = lost(false);
    expect(r.usedAt).not.toBeNull();
    expect(r.c.health.bleeding[LEFT_LEG]).toBe(false);
  });
});

describe('PMCs against scavs, and their fire (2026-11-08)', () => {
  const SPRAYER: EnemySkill = {
    ...PMC_SKILL,
    burst: [5, 6],
    burstPause: [0.25, 0.45],
    spray: { range: 10, burst: [15, 30], pause: [0.05, 0.15] },
  };

  it('sprays full auto up close, and fires 5–6 round bursts further off', () => {
    const bursts = (dist: number): number[] => {
      const world = makeWorld();
      const nav = new NavGrid(world);
      const state = createState(5);
      const c = pmc(state, world, 0, -dist, Math.PI, SPRAYER);
      stow(c, items, createItem(items, 'round', 600));
      you(state, world, 0, 0);
      const sizes: number[] = [];
      let last = -Infinity;
      run(state, world, nav, 10, () => {
        for (const e of state.events) {
          if (e.type !== 'shot' || e.by !== c.id) continue;
          if (state.tick - last > 0.2 * TICK_RATE) sizes.push(0);
          sizes[sizes.length - 1]!++;
          last = state.tick;
        }
      });
      // The last may be cut off by the end, or by a reload.
      return sizes.slice(0, -1).filter((n) => n > 1);
    };
    const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
    const close = bursts(6);
    const far = bursts(25);
    expect(mean(close)).toBeGreaterThan(12);
    expect(mean(far)).toBeGreaterThan(4.5);
    expect(mean(far)).toBeLessThan(6.5);
  });

  it('a PMC is slower to notice a boss, and to fire at one, than at you', () => {
    const go = (atBoss: boolean) => {
      const world = makeWorld();
      const nav = new NavGrid(world);
      const state = createState(6);
      const c = pmc(state, world, 0, 0, 0);
      stow(c, items, createItem(items, 'round', 200));
      // 20 m in front of it: a boss facing away (it doesn't start the fight), or you.
      const other = atBoss
        ? spawnEnemy(state, world, 0, 0, -20, 0, {
            faction: 'boss',
            skill: { ...DEFAULT_SKILL, fov: 30 },
          })
        : you(state, world, 0, -20);
      let alertAt = -1;
      let firedAt = -1;
      run(state, world, nav, 8, () => {
        if (alertAt < 0 && c.ai!.awareness === 'alert' && c.ai!.target === other.id)
          alertAt = state.tick;
        if (firedAt < 0 && state.events.some((e) => e.type === 'shot' && e.by === c.id))
          firedAt = state.tick;
      });
      return { alertAt, firedAt };
    };
    const atYou = go(false);
    const atBoss = go(true);
    expect(atYou.alertAt).toBeGreaterThan(0);
    expect(atBoss.alertAt).toBeGreaterThan(atYou.alertAt * 1.3);
    expect(atBoss.firedAt - atBoss.alertAt).toBeGreaterThan(
      atYou.firedAt - atYou.alertAt + TACTICS.pmcReactsBoss * TICK_RATE * 0.8,
    );
  });

  it('a scav is slower to notice a PMC, and to fire at one, than at you', () => {
    const alertAfter = (pmcTarget: boolean) => {
      const world = makeWorld();
      const nav = new NavGrid(world);
      const state = createState(6);
      const scav = spawnEnemy(state, world, 0, 0, 0, 0, {});
      giveWeapon(scav, items, 'rifle', [], 'round');
      // Standing 20 m in front of it: a peaceful player in the PMC's case (so only the
      // PMC counts), or a player.
      const other = pmcTarget ? pmc(state, world, 0, -20, 0) : you(state, world, 0, -20);
      if (pmcTarget) {
        // A PMC that doesn't see it (facing away) and doesn't fire first.
        other.ai!.skill = { ...PMC_SKILL, fov: 30 };
      }
      let alertAt = -1;
      let firedAt = -1;
      run(state, world, nav, 8, () => {
        if (alertAt < 0 && scav.ai!.awareness === 'alert') alertAt = state.tick;
        if (firedAt < 0 && state.events.some((e) => e.type === 'shot' && e.by === scav.id))
          firedAt = state.tick;
      });
      return { alertAt, firedAt };
    };
    const atYou = alertAfter(false);
    const atPmc = alertAfter(true);
    expect(atYou.alertAt).toBeGreaterThan(0);
    expect(atPmc.alertAt).toBeGreaterThan(atYou.alertAt * 1.3);
    expect(atPmc.firedAt - atPmc.alertAt).toBeGreaterThan(atYou.firedAt - atYou.alertAt);
  });

  it('runs from a grenade to a spot out of the thrower’s sight when there is one nearly as near', () => {
    // You 14 m north; a frag just east of it; a wall 1.5 m north of the escape spot south of
    // it hides that spot from you. Open ground west of it is a little nearer.
    const flee = (hidden: boolean) => {
      const world = makeWorld([wall(-3, 7.5, 3, 7.5)]);
      const nav = new NavGrid(world);
      const state = createState(7);
      const c = pmc(state, world, 0, 0, 0);
      const me = you(state, world, 0, -14);
      const g = launchGrenade(state, me, world, grenadeDef(items, 'grenade'), 0, 0, 0);
      g.x = 0.5;
      g.y = 0.1;
      g.z = 0;
      g.vx = g.vy = g.vz = 0;
      g.resting = true;
      if (!hidden) (AI as { fleeHidden: number }).fleeHidden = 0;
      try {
        run(state, world, nav, 0.2);
        return c.ai!.flee ? { x: c.ai!.flee.x, z: c.ai!.flee.z } : null;
      } finally {
        (AI as { fleeHidden: number }).fleeHidden = 4;
      }
    };
    const covered = flee(true)!;
    const open = flee(false)!;
    // Behind the wall from you (south of it); else the open ground west.
    expect(covered.z).toBeGreaterThan(7.5);
    expect(open.x).toBeLessThan(-5);
  });
});

describe('players first (2026-11-08)', () => {
  const armed = (c: Character): Character => {
    stow(c, items, createItem(items, 'round', 300));
    c.health.hp.fill(1e6);
    return c;
  };

  it('fighting an AI, it turns on you when you show up nearer, not when you are much further', () => {
    const switchAfter = (watcherIsPmc: boolean, youAt: [number, number]): number => {
      const world = makeWorld();
      const nav = new NavGrid(world);
      const state = createState(4);
      const p = armed(pmc(state, world, 0, 0, 0));
      const scav = armed(spawnEnemy(state, world, 0, 0, -15, Math.PI, {}));
      giveWeapon(scav, items, 'rifle', [], 'round');
      run(state, world, nav, 3);
      const watcher = watcherIsPmc ? p : scav;
      const foe = watcherIsPmc ? scav : p;
      expect(watcher.ai!.target).toBe(foe.id);
      const me = you(state, world, youAt[0], youAt[1]);
      let at = -1;
      let t = 0;
      run(state, world, nav, 4, () => {
        t += 1 / TICK_RATE;
        if (at < 0 && watcher.ai!.target === me.id) at = t;
      });
      return at;
    };
    // 10 m off the PMC, in front of it (its foe 15 m off).
    const pmcTurns = switchAfter(true, [5, -9]);
    expect(pmcTurns).toBeGreaterThan(0);
    expect(pmcTurns).toBeLessThan(1);
    // The scav (facing the PMC 15 m off), with you 6 m in front of it.
    const scavTurns = switchAfter(false, [4, -10]);
    expect(scavTurns).toBeGreaterThan(0);
    expect(scavTurns).toBeLessThan(1);
    // Much further than its foe (40 m off, the foe 15): it keeps on the foe.
    expect(switchAfter(true, [10, -39])).toBe(-1);
  });

  it('calm, it picks you over a scav at a similar distance, but a much nearer scav first', () => {
    const picked = (scavAt: [number, number]): string[] => {
      const out: string[] = [];
      for (let seed = 1; seed <= 6; seed++) {
        const world = makeWorld();
        const nav = new NavGrid(world);
        const state = createState(seed);
        const p = pmc(state, world, 0, 0, 0);
        // A scav facing away (it doesn't start the fight), and you, both in front of it.
        const sc = spawnEnemy(state, world, scavAt[0], 0, scavAt[1], 0, {});
        sc.ai!.skill = { ...DEFAULT_SKILL, fov: 30 };
        const me = you(state, world, 6, -12);
        for (let i = 0; i < 4 * TICK_RATE && p.ai!.awareness !== 'alert'; i++)
          step(state, world, items, {}, nav);
        out.push(p.ai!.target === me.id ? 'you' : p.ai!.target === sc.id ? 'scav' : 'none');
      }
      return out;
    };
    expect(picked([-6, -12])).toEqual(Array(6).fill('you'));
    expect(picked([-2, -4])).toEqual(Array(6).fill('scav'));
  });
});

describe('aim and sprinting (2026-11-08)', () => {
  /** Where its hits land on you, standing still dist m off, behind boxes if any. */
  const hitsOn = (dist: number, boxes: BoxDef[] = []) => {
    const zones = [0, 0, 0, 0, 0, 0];
    const world = makeWorld(boxes);
    const nav = new NavGrid(world);
    for (let seed = 1; seed <= 6; seed++) {
      const state = createState(seed);
      const c = pmc(state, world, 0, -dist, Math.PI, {
        ...PMC_SKILL,
        aimError: 4,
        aimSettled: 0.3,
      });
      stow(c, items, createItem(items, 'round', 600));
      const me = you(state, world, 0, 0);
      run(state, world, nav, 8, () => {
        // Held where it is, so the distance stays.
        c.x = 0;
        c.z = -dist;
        for (const e of state.events)
          if (e.type === 'damage' && e.target === me.id) zones[e.zone]!++;
      });
    }
    const all = zones.reduce((a, b) => a + b, 0);
    return {
      all,
      head: zones[0]! / all,
      chest: zones[1]! / all,
      arms: (zones[2]! + zones[3]!) / all,
      legs: (zones[4]! + zones[5]!) / all,
    };
  };

  it('aims for the chest, and hits legs hardly ever within 15 m', () => {
    for (const d of [10, 15]) {
      const r = hitsOn(d);
      expect(r.all).toBeGreaterThan(40);
      // Since CH-1's zones the gun arms cross the chest at the aim point and take a share.
      expect(r.chest + r.arms).toBeGreaterThan(0.9);
      expect(r.chest).toBeGreaterThan(0.25);
      expect(r.legs).toBeLessThan(0.03);
    }
  });

  it('with only your head over a wall, it aims for your head', () => {
    const r = hitsOn(10, [{ x: 0, y: 0.7, z: -1, hx: 3, hy: 0.7, hz: 0.15, yaw: 0 }]);
    // Fewer than in the open: a head alone is a small mark (AI.headOnlyError).
    expect(r.all).toBeGreaterThan(10);
    // Most on the head; its wider wander puts the rest in the shoulders over the wall top.
    expect(r.head).toBeGreaterThan(0.5);
    expect(r.legs).toBe(0);
  });

  it('losing you, it walks in, unless it decides to rush your position at a sprint', () => {
    const go = (pushChance: number) => {
      // It sees you 15 m off, then you're gone behind a wall: it pushes to where you were.
      const world = makeWorld([wall(-6, -3, 6, -3)]);
      const nav = new NavGrid(world);
      const state = createState(3);
      const c = pmc(state, world, 0, -25, Math.PI, {
        ...PMC_SKILL,
        holdChance: 0,
        sprints: true,
        pushChance,
      });
      const me = you(state, world, 8, -12);
      run(state, world, nav, 4);
      expect(c.ai!.seesTarget).toBe(true);
      me.x = 0;
      me.z = 3;
      let sprinted = 0;
      run(state, world, nav, 4, () => {
        if (!c.ai!.seesTarget && c.ai!.input.sprint) sprinted++;
      });
      return sprinted;
    };
    expect(go(0)).toBe(0);
    expect(go(1)).toBeGreaterThan(TICK_RATE / 2);
  });

  it('alerted without seeing you, it sprints to close the gap (before AI-38 gave it cover)', () => {
    const go = (sprints: boolean) => {
      NOWHERE.on = false;
      try {
        return gap(sprints);
      } finally {
        NOWHERE.on = true;
      }
    };
    const gap = (sprints: boolean) => {
      // You hit it from behind a wall 25 m off: it knows, but can't see you.
      const world = makeWorld([wall(-6, -3, 6, -3)]);
      const nav = new NavGrid(world);
      const state = createState(4);
      const c = pmc(state, world, 0, -25, 0, { ...PMC_SKILL, holdChance: 0, sprints });
      const me = you(state, world, 0, 2);
      state.events.length = 0;
      shootCharacter(state, items, c, LEFT_LEG, { ...ammoDef(items, 'round'), damage: 1 }, me.id);
      updateAi(state, world, items, nav);
      expect(c.ai!.awareness).toBe('alert');
      let sprinted = 0;
      run(state, world, nav, 3, () => {
        if (!c.ai!.seesTarget && c.ai!.input.sprint) sprinted++;
      });
      return sprinted;
    };
    expect(go(true)).toBeGreaterThan(TICK_RATE);
    expect(go(false)).toBe(0);
  });
});

/*
 * AI-26, skill.contact: the threat judged on contact. To cover at once from a gun turned on
 * it, standing to shoot a target that isn't; peeks out beside its cover, and not from cover
 * it was hit peeking from; a corner at a time to where its target went; an angle held from
 * behind something.
 */
describe('PMC contact (AI-26)', () => {
  const SKILL: EnemySkill = { ...PMC_SKILL, contact: true, holdChance: 0 };
  /** You with a rifle, facing the way yaw says (0 is −z). */
  const armed = (state: SimState, world: CollisionWorld, x: number, z: number, yaw: number) => {
    const me = you(state, world, x, z);
    giveWeapon(me, items, 'rifle', [], 'round');
    me.yaw = yaw;
    return me;
  };

  it('goes to cover at once from a gun turned on it, and stands to shoot a back', () => {
    const go = (yaw: number) => {
      // A stub of wall off to its side; you 12 m off, past where it fights up close.
      const world = makeWorld([wall(5, -3, 7, -3)]);
      const nav = new NavGrid(world);
      const state = createState(4);
      const c = pmc(state, world, 0, 0, 0, SKILL);
      armed(state, world, 0, -12, yaw);
      let alertAt = -1;
      let coverAt = -1;
      let moved = 0;
      let shots = 0;
      let x = 0;
      let z = 0;
      run(state, world, nav, 6, () => {
        heldWeapon(c)!.mag = 30;
        if (c.ai!.awareness !== 'alert') return;
        if (alertAt < 0) {
          alertAt = state.tick;
          x = c.x;
          z = c.z;
        }
        if (coverAt < 0 && c.ai!.activity === 'takeCover') coverAt = state.tick;
        moved = Math.max(moved, Math.hypot(c.x - x, c.z - z));
        shots += state.events.filter((e) => e.type === 'shot' && e.by === c.id).length;
      });
      return { wait: coverAt < 0 ? Infinity : (coverAt - alertAt) / TICK_RATE, moved, shots };
    };
    // Facing it (yaw π looks along +z, at it): never hit, yet off to cover within a moment.
    expect(go(Math.PI).wait).toBeLessThan(0.5);
    // Your back to it: no cover, no sidestep, and it shoots.
    const back = go(0);
    expect(back.wait).toBe(Infinity);
    expect(back.moved).toBeLessThan(0.3);
    expect(back.shots).toBeGreaterThan(0);
  });

  it('peeks out beside its cover, and takes other cover once hit on a peek', () => {
    // Two stubs of wall, one either side of it.
    const world = makeWorld([wall(5, -3, 7, -3), wall(-3, -3, -1, -3)]);
    const nav = new NavGrid(world);
    const state = createState(4);
    const c = pmc(state, world, 0, 0, 0, SKILL);
    armed(state, world, 0, -20, Math.PI);
    const ai = c.ai!;
    const covers: { x: number; z: number }[] = [];
    let peekOff = -1;
    let hit = false;
    let was = ai.activity;
    run(state, world, nav, 25, () => {
      heldWeapon(c)!.mag = 30;
      if (ai.activity === 'cover' && was !== 'cover') covers.push({ x: ai.coverX, z: ai.coverZ });
      if (ai.activity === 'peek' && was !== 'peek' && peekOff < 0)
        peekOff = Math.hypot(ai.peekX - ai.coverX, ai.peekZ - ai.coverZ);
      // Hit the first time it's out on a peek.
      if (!hit && ai.activity === 'engage' && ai.peeked && ai.seesTarget) {
        ai.hurt = true;
        hit = true;
      }
      was = ai.activity;
    });
    expect(peekOff).toBeGreaterThan(0);
    expect(peekOff).toBeLessThanOrEqual(CONTACT.peekReach[2] + 0.5);
    expect(hit).toBe(true);
    expect(covers.length).toBeGreaterThanOrEqual(2);
    // The cover after the hit: away from the one it was hit at.
    const [a, b] = covers;
    expect(Math.hypot(b!.x - a!.x, b!.z - a!.z)).toBeGreaterThan(CONTACT.burnRadius);
  });

  it('hit on its way to cover, it still fires from its first peek and keeps that cover', () => {
    const world = makeWorld([wall(5, -3, 7, -3), wall(-3, -3, -1, -3)]);
    const nav = new NavGrid(world);
    const state = createState(4);
    const c = pmc(state, world, 0, 0, 0, SKILL);
    armed(state, world, 0, -20, Math.PI);
    const ai = c.ai!;
    let hit = false;
    let peeked = false;
    let done = false;
    let shots = 0;
    run(state, world, nav, 20, () => {
      heldWeapon(c)!.mag = 30;
      if (!hit && ai.activity === 'takeCover') ai.hurt = hit = true;
      if (ai.activity === 'peek') peeked = true;
      else if (peeked && ai.activity !== 'engage') done = true;
      if (!peeked || done) return;
      shots += state.events.filter((e) => e.type === 'shot' && e.by === c.id).length;
      expect(ai.burnTill).toBeUndefined();
    });
    expect(hit && peeked).toBe(true);
    expect(shots).toBeGreaterThan(0);
  });

  it('works toward where you went a bound at a time rather than walking at it', () => {
    const go = (skill: EnemySkill) => {
      // A wall you step behind, well past its end: a corner to come up to, not one you're
      // just round (that it walks in on, aimed).
      const world = makeWorld([wall(4, -18, 14, -18)]);
      const nav = new NavGrid(world);
      const state = createState(4);
      const c = pmc(state, world, 0, 0, 0, skill);
      const me = armed(state, world, 0, -20, 0);
      run(state, world, nav, 4);
      me.x = 10;
      me.z = -26;
      let bounded = false;
      run(state, world, nav, 6, () => {
        heldWeapon(c)!.mag = 30;
        bounded ||= c.ai!.activity === 'advance';
      });
      return bounded;
    };
    expect(go(SKILL)).toBe(true);
    expect(go({ ...PMC_SKILL, holdChance: 0 })).toBe(false);
  });

  it('holds an angle from behind something it can see over', () => {
    // A crate between it and where you were; a wall you step behind.
    const world = makeWorld([
      { x: 3, y: 0.6, z: -4, hx: 1, hy: 0.6, hz: 0.2, yaw: 0 },
      wall(8, -18, 12, -18),
    ]);
    const nav = new NavGrid(world);
    const state = createState(4);
    const c = pmc(state, world, 0, 0, 0, SKILL);
    const me = armed(state, world, 0, -20, 0);
    run(state, world, nav, 4);
    // A little hurt, and you'd turned on it: a fight to hold in, not press (AI-27).
    for (let z = 0; z < c.health.hp.length; z++) c.health.hp[z]! *= 0.8;
    c.ai!.first = false;
    me.x = 10;
    let held = 0;
    let crouched = false;
    run(state, world, nav, 6, () => {
      heldWeapon(c)!.mag = 30;
      if (c.ai!.activity !== 'cover' || !c.ai!.angle) return;
      held++;
      crouched ||= !!c.ai!.input.crouch;
      expect(Math.hypot(c.x - 3, c.z + 3.4)).toBeLessThan(1.6);
    });
    expect(held).toBeGreaterThan(TICK_RATE);
    expect(crouched).toBe(false);
  });
});

/*
 * AI-27: the fight read when its target goes out of sight, in place of the hold and push
 * rolls; one read for a squad; worn, breaking off to cover until it has treated itself; a
 * fight given up, and wary after.
 */
describe('PMC reads the fight (AI-27)', () => {
  const SKILL: EnemySkill = { ...PMC_SKILL, contact: true, heals: true };
  const armed = (state: SimState, world: CollisionWorld, x: number, z: number, yaw: number) => {
    const me = you(state, world, x, z);
    giveWeapon(me, items, 'rifle', [], 'round');
    me.yaw = yaw;
    return me;
  };
  const hpTo = (c: Character, share: number): void => {
    for (let z = 0; z < c.health.hp.length; z++) c.health.hp[z]! *= share;
  };
  /** The read without its dice, for the length of fn. */
  const noDice = <T>(fn: () => T): T => {
    const dice = READ.dice;
    READ.dice = 0;
    try {
      return fn();
    } finally {
      READ.dice = dice;
    }
  };
  // A long wall you (and anyone with you) step behind.
  const WALL = wall(4, -18, 16, -18);

  it('presses a fight it is winning, holds an even one, gives up a losing one', () =>
    noDice(() => {
      const go = (share: number, others: number, back: boolean) => {
        const world = makeWorld([WALL]);
        const nav = new NavGrid(world);
        const state = createState(4);
        const c = pmc(state, world, 0, 0, 0, SKILL);
        // Facing it or not: who saw whom first.
        const us = [armed(state, world, 0, -20, back ? 0 : Math.PI)];
        for (let i = 0; i < others; i++) us.push(armed(state, world, 2 + i * 2, -20, Math.PI));
        run(state, world, nav, 4);
        hpTo(c, share);
        us.forEach((u, i) => {
          u.x = 10 + i * 2;
          u.z = -26;
        });
        let gaveUp = false;
        let stance = c.ai!.stance;
        run(state, world, nav, 6, () => {
          heldWeapon(c)!.mag = 30;
          stance ??= c.ai!.stance;
          gaveUp ||= c.ai!.awareness === 'unaware';
        });
        return { stance, gaveUp, wary: (c.ai!.waryTill ?? 0) > state.tick, ai: c.ai! };
      };
      // Whole, and it saw your back: after you.
      expect(go(1, 0, true).stance).toBe('press');
      // A little hurt, and you'd turned on it: it holds.
      const even = go(0.8, 0, false);
      expect(even.stance).toBe('hold');
      expect(even.gaveUp).toBe(false);
      // Hurt, and three of you: it leaves you to it, wary, knowing where you were.
      const losing = go(0.6, 2, false);
      expect(losing.stance).toBe('back');
      expect(losing.gaveUp).toBe(true);
      expect(losing.wary).toBe(true);
      expect(Math.hypot(losing.ai.heardX! - 10, losing.ai.heardZ! + 26)).toBeLessThan(25);
    }));

  it('a squad makes one read between them', () =>
    noDice(() => {
      const world = makeWorld([WALL]);
      const nav = new NavGrid(world);
      const state = createState(4);
      const team = [pmc(state, world, 0, 0, 0, SKILL), pmc(state, world, 3, 0, 0, SKILL)];
      squad(team);
      const me = armed(state, world, 0, -20, Math.PI);
      run(state, world, nav, 4);
      me.x = 10;
      me.z = -26;
      const seen: { stance: string | undefined; tick: number | undefined }[] = [{}, {}] as never;
      run(state, world, nav, 2, () => {
        team.forEach((m, i) => {
          heldWeapon(m)!.mag = 30;
          if (m.ai!.stance && !seen[i]!.stance)
            seen[i] = { stance: m.ai!.stance, tick: m.ai!.stanceTick };
        });
      });
      expect(seen[0]!.stance).toBeDefined();
      expect(seen[1]!.stance).toBe(seen[0]!.stance);
      expect(seen[1]!.tick).toBe(seen[0]!.tick);
    }));

  it('worn, it breaks off to cover further from you and stays there to treat itself', () => {
    // A stub of wall beside it and one behind it.
    const world = makeWorld([wall(3, -2, 5, -2), wall(-1, 7, 1, 7)]);
    const nav = new NavGrid(world);
    const state = createState(4);
    const c = pmc(state, world, 0, 0, 0, SKILL);
    equip(c, items, 'rig', createItem(items, 'rig'));
    stow(c, items, createItem(items, 'medkit'));
    // Your back to it at first, so it's standing in the open when you turn and hit it.
    const me = armed(state, world, 0, -20, 0);
    run(state, world, nav, 4);
    expect(c.ai!.activity).toBe('engage');
    me.yaw = Math.PI;
    hpTo(c, 0.4);
    c.ai!.hurt = true;
    let broke = false;
    let peeked = false;
    let treated = false;
    let furthest = 0;
    run(state, world, nav, 10, () => {
      heldWeapon(c)!.mag = 30;
      broke ||= !!c.ai!.breaking;
      if (c.ai!.breaking && c.ai!.activity === 'peek') peeked = true;
      treated ||= !!c.using;
      if (c.ai!.activity === 'cover') furthest = Math.max(furthest, c.z);
    });
    expect(broke).toBe(true);
    expect(peeked).toBe(false);
    expect(treated).toBe(true);
    // Behind the wall at its back, not the nearer one beside it.
    expect(furthest).toBeGreaterThan(5);
  });

  it("a mate's death leaves the rest wary of where it fell", () => {
    const world = makeWorld();
    const nav = new NavGrid(world);
    const state = createState(4);
    const team = [pmc(state, world, 0, 0, 0, SKILL), pmc(state, world, 30, 0, 0, SKILL)];
    squad(team);
    run(state, world, nav, 1);
    expect(team[1]!.ai!.waryTill).toBeUndefined();
    const round = ammoDef(items, 'round');
    for (let i = 0; i < 40 && !team[0]!.health.dead; i++)
      shootCharacter(state, items, team[0]!, CHEST, round, 0);
    expect(team[0]!.health.dead).toBe(true);
    updateAi(state, world, items, nav);
    const ai = team[1]!.ai!;
    expect(ai.waryTill).toBeGreaterThan(state.tick);
    expect(Math.hypot(ai.heardX! - team[0]!.x, ai.heardZ! - team[0]!.z)).toBeLessThan(1);
  });
});

/*
 * AI-28: the hand on the gun. Its aim sits at a spot inside its error and goes for another
 * every so often, rather than swinging; a target that changes its pace is trailed until the
 * change is read.
 */
describe('PMC aim (AI-28)', () => {
  const input = (moveX: number): PlayerInput => ({
    moveX,
    moveY: 0,
    yaw: 0,
    pitch: 0,
    sprint: false,
    crouch: false,
    prone: false,
    jump: false,
    fire: false,
    aim: false,
    reload: false,
  });
  /** How far off the bearing to you its aim is, in meters at your range, toward +x. */
  const offAt = (c: Character, me: Character): number => {
    const bearing = Math.atan2(-(me.x - c.x), -(me.z - c.z));
    let d = c.yaw - bearing;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    // Yaw grows turning left (toward −x from facing −z).
    return -d * Math.hypot(me.x - c.x, me.z - c.z);
  };

  it('holds a spot inside its error and corrects to another, never past its edge', () => {
    const world = makeWorld();
    const nav = new NavGrid(world);
    const state = createState(3);
    // Slow to fire, so it only aims; an error that doesn't settle.
    const c = pmc(state, world, 0, 0, 0, { ...PMC_SKILL, reaction: 100, aimSettle: 1e6 });
    you(state, world, 0, -20);
    run(state, world, nav, 3);
    const ai = c.ai!;
    expect(ai.seesTarget).toBe(true);
    const corrections = new Set<number>();
    run(state, world, nav, 6, () => {
      corrections.add(ai.aimNext!);
      expect(Math.abs(ai.aimOx!)).toBeLessThanOrEqual(1);
      expect(Math.abs(ai.aimOy!)).toBeLessThanOrEqual(1);
    });
    // One every AIM.correct or so.
    expect(corrections.size).toBeGreaterThanOrEqual(Math.floor(6 / AIM.correct[1]));
    expect(corrections.size).toBeLessThanOrEqual(Math.ceil(6 / AIM.correct[0]) + 1);
  });

  it('finds someone crossing its view harder to track close than far, and one coming at it no harder', () => {
    const world = makeWorld();
    const nav = new NavGrid(world);
    /** Its settled aim error, in degrees, on someone at a range pushing the stick (x, y). */
    const error = (range: number, moveX: number, moveY: number): number => {
      const state = createState(3);
      // Never fires; its own feet still, so all the error is from its target.
      const c = pmc(state, world, 0, 0, 0, { ...PMC_SKILL, reaction: 100, contact: true });
      const me = you(state, world, 0, -range);
      for (let i = 0; i < 25 * TICK_RATE; i++) {
        step(state, world, items, { [me.id]: { ...input(moveX), moveY } }, nav);
        me.x = 0;
        me.z = -range;
      }
      expect(c.ai!.seesTarget).toBe(true);
      return (c.ai!.aimError * 180) / Math.PI;
    };
    const still = error(15, 0, 0);
    const near = error(15, 1, 0);
    const far = error(40, 1, 0);
    expect(near).toBeGreaterThan(far + 0.2);
    expect(far).toBeGreaterThan(still + 0.1);
    expect(error(15, 0, 1)).toBeCloseTo(still, 1);
  });

  it('plants its feet to shoot at someone far off, and moves between bursts', () => {
    const world = makeWorld();
    const nav = new NavGrid(world);
    const paces = (range: number): { firing: number; most: number; shots: number } => {
      const state = createState(5);
      const c = pmc(state, world, 0, 0, 0, { ...PMC_SKILL, holdChance: 0 });
      you(state, world, 0, -range);
      let firing = 0;
      let most = 0;
      let shots = 0;
      run(state, world, nav, 12, () => {
        const pace = Math.hypot(c.vx, c.vz);
        most = Math.max(most, pace);
        for (const e of state.events)
          if (e.type === 'shot' && e.by === c.id) {
            shots++;
            firing = Math.max(firing, pace);
          }
      });
      return { firing, most, shots };
    };
    const far = paces(30);
    expect(far.shots).toBeGreaterThan(5);
    expect(far.most).toBeGreaterThan(0.8);
    expect(far.firing).toBeLessThan(0.3);
    // Close in it shoots on the move.
    expect(paces(12).firing).toBeGreaterThan(0.8);
  });

  it('trails a target that sets off, and catches up while it keeps its pace', () => {
    const moveError = AI.targetMoveError;
    (AI as { targetMoveError: number }).targetMoveError = 0;
    try {
      const world = makeWorld();
      const nav = new NavGrid(world);
      const state = createState(3);
      // No error of its own: what's left is the trail.
      const c = pmc(state, world, 0, 0, 0, {
        ...PMC_SKILL,
        reaction: 100,
        aimError: 0,
        aimSettled: 0,
        // Standing to aim at your back, not sidestepping (its own moving adds error).
        contact: true,
      });
      const me = you(state, world, 0, -20);
      const go = (seconds: number, moveX: number, each?: () => void) => {
        for (let i = 0; i < seconds * TICK_RATE; i++) {
          step(state, world, items, { [me.id]: input(moveX) }, nav);
          each?.();
        }
      };
      go(4, 0);
      expect(c.ai!.seesTarget).toBe(true);
      expect(Math.abs(offAt(c, me))).toBeLessThan(0.05);
      // You set off sideways: for a moment its aim is behind you.
      const dir = (() => {
        const x = me.x;
        go(0.1, 1);
        return Math.sign(me.x - x);
      })();
      let behind = 0;
      go(0.3, 1, () => {
        behind = Math.max(behind, -offAt(c, me) * dir);
      });
      expect(behind).toBeGreaterThan(0.2);
      // Still going the same way: caught up, but for the little its body's turn lags by.
      go(1.5, 1);
      expect(Math.abs(offAt(c, me))).toBeLessThan(0.12);
    } finally {
      (AI as { targetMoveError: number }).targetMoveError = moveError;
    }
  });
});

/*
 * AI-29: steps heard close and out of sight are held for, not walked up to. One of a group
 * holds, aimed at the opening they'd come through; it says it has heard someone; and whoever
 * walks in still gets its whole reaction time.
 */
describe('holding for footsteps (AI-29)', () => {
  // A wall across in front of it with a doorway in the middle; you walk about beyond it,
  // off to one side of the doorway, out of its sight.
  const ROOM = [wall(-12, -5, -1, -5), wall(1, -5, 12, -5)];
  const walking: PlayerInput = {
    moveX: 1,
    moveY: 0,
    yaw: 0,
    pitch: 0,
    sprint: false,
    crouch: false,
    prone: false,
    jump: false,
    fire: false,
    aim: false,
    reload: false,
  };
  const scav = (state: SimState, world: CollisionWorld, x: number, z: number): Character => {
    const c = spawnEnemy(state, world, x, 0, z, Math.PI, { skill: DEFAULT_SKILL });
    giveWeapon(c, items, 'rifle', [], 'round');
    return c;
  };
  /** Runs with you walking on the spot at (x, z): heard, going nowhere. */
  const walkAt = (
    state: SimState,
    world: CollisionWorld,
    nav: NavGrid,
    me: Character,
    x: number,
    z: number,
    seconds: number,
    each?: () => void,
  ): void => {
    for (let i = 0; i < seconds * TICK_RATE; i++) {
      step(state, world, items, { [me.id]: walking }, nav);
      me.x = x;
      me.z = z;
      each?.();
    }
  };

  it('waits aimed at the doorway, and says it has heard someone', () => {
    const go = (on: boolean) => {
      HOLD.on = on;
      try {
        const world = makeWorld(ROOM);
        const nav = new NavGrid(world);
        const state = createState(2);
        const c = scav(state, world, 0, 0);
        const me = you(state, world, 2.5, -6.5);
        let held = 0;
        let said = 0;
        let strayed = 0;
        let offDoor = 0;
        walkAt(state, world, nav, me, 2.5, -6.5, 5, () => {
          said += state.events.filter((e) => e.type === 'voice' && e.line === 'heard').length;
          strayed = Math.max(strayed, Math.hypot(c.x, c.z));
          if (c.ai!.activity !== 'await') return;
          held++;
          // Facing the doorway (straight ahead of it, toward −z: yaw π from its spawn's).
          const want = Math.atan2(-(0 - c.x), -(-5 - c.z));
          const d = Math.atan2(Math.sin(c.yaw - want), Math.cos(c.yaw - want));
          if (held > TICK_RATE) offDoor = Math.max(offDoor, Math.abs(d));
        });
        return { held, said, strayed, offDoor, seen: c.ai!.awareness === 'alert' };
      } finally {
        HOLD.on = true;
      }
    };
    const holds = go(true);
    expect(holds.seen).toBe(false);
    expect(holds.held).toBeGreaterThan(2 * TICK_RATE);
    expect(holds.said).toBe(1);
    expect(holds.strayed).toBeLessThanOrEqual(HOLD.radius + 0.5);
    expect(holds.offDoor).toBeLessThan(0.5);
    // Before: no hold, and nothing said.
    const old = go(false);
    expect(old.held).toBe(0);
    expect(old.said).toBe(0);
  });

  it('one of a group holds; the rest go and look', () => {
    const world = makeWorld(ROOM);
    const nav = new NavGrid(world);
    const state = createState(2);
    const team = [scav(state, world, -1.5, 0), scav(state, world, 1.5, 0)];
    squad(team);
    const me = you(state, world, 2.5, -6.5);
    let most = 0;
    let ever = 0;
    walkAt(state, world, nav, me, 2.5, -6.5, 4, () => {
      const n = team.filter((m) => m.ai!.activity === 'await').length;
      most = Math.max(most, n);
      ever += n;
    });
    expect(most).toBe(1);
    expect(ever).toBeGreaterThan(TICK_RATE);
  });

  it('gives whoever walks in its whole reaction time, and creeps in if nobody does', () => {
    const world = makeWorld(ROOM);
    const nav = new NavGrid(world);
    const state = createState(2);
    const c = scav(state, world, 0, 0);
    const me = you(state, world, 2.5, -6.5);
    walkAt(state, world, nav, me, 2.5, -6.5, 3);
    expect(c.ai!.activity).toBe('await');
    // You step into the doorway.
    let reaction = -1;
    walkAt(state, world, nav, me, 0, -6, 3, () => {
      if (reaction < 0 && c.ai!.awareness === 'alert') reaction = c.ai!.reaction;
    });
    expect(reaction).toBeGreaterThan(DEFAULT_SKILL.reaction * 0.8);

    // Nobody comes: after its wait it goes in after the noise, aimed.
    const quiet = createState(2);
    const d = scav(quiet, world, 0, 0);
    const other = you(quiet, world, 2.5, -6.5);
    walkAt(quiet, world, nav, other, 2.5, -6.5, 3);
    expect(d.ai!.activity).toBe('await');
    let crept = false;
    run(quiet, world, nav, HOLD.wait[1] + 2, () => {
      crept ||= d.ai!.activity === 'creep';
    });
    expect(crept).toBe(true);
  });
});

/*
 * AI-30, skill.nerve: a scav badly hurt, or the last of its group, breaks contact to cover
 * further off, bandages, hides a while and goes back to its ground wary; never two of a
 * group at once. With a gun turned on it, it goes for cover sooner than its usual while.
 */
describe('scav nerve (AI-30)', () => {
  const SCAV: EnemySkill = { ...DEFAULT_SKILL, sprintToCover: true, nerve: true };
  const scav = (state: SimState, world: CollisionWorld, x: number, z: number): Character => {
    const c = spawnEnemy(state, world, x, 0, z, 0, { skill: SCAV });
    giveWeapon(c, items, 'rifle', [], 'round');
    return c;
  };
  const armed = (state: SimState, world: CollisionWorld, x: number, z: number, yaw: number) => {
    const me = you(state, world, x, z);
    giveWeapon(me, items, 'rifle', [], 'round');
    me.yaw = yaw;
    return me;
  };
  const hpTo = (c: Character, share: number): void => {
    for (let z = 0; z < c.health.hp.length; z++) c.health.hp[z]! *= share;
  };
  // A stub of wall beside it and one behind it.
  const STUBS = [wall(3, -2, 5, -2), wall(-1, 7, 1, 7)];

  it('badly hurt, it breaks off to cover behind it, bandages, hides and goes back wary', () => {
    const world = makeWorld(STUBS);
    const nav = new NavGrid(world);
    const state = createState(4);
    const c = scav(state, world, 0, 0);
    equip(c, items, 'rig', createItem(items, 'rig'));
    stow(c, items, createItem(items, 'bandage'));
    stow(c, items, createItem(items, 'medkit'));
    you(state, world, 0, -20);
    run(state, world, nav, 4);
    expect(c.ai!.awareness).toBe('alert');
    hpTo(c, 0.4);
    c.health.bleeding[LEFT_LEG] = true;
    const used = new Set<string>();
    let broke = false;
    let furthest = 0;
    let calmAt = -1;
    const from = state.tick;
    run(state, world, nav, 30, () => {
      heldWeapon(c)!.mag = 30;
      broke ||= !!c.ai!.breaking;
      if (c.using) used.add(c.using.item);
      if (c.ai!.activity === 'cover') furthest = Math.max(furthest, c.z);
      if (calmAt < 0 && broke && c.ai!.awareness === 'unaware') calmAt = state.tick;
    });
    expect(broke).toBe(true);
    // Behind the wall at its back, not the nearer one beside it.
    expect(furthest).toBeGreaterThan(5);
    // A bandage, never the medkit.
    expect([...used]).toEqual(['bandage']);
    // Out of the fight after its while in hiding, and wary.
    expect(calmAt).toBeGreaterThan(from + NERVE.hide[0] * TICK_RATE);
    expect(c.ai!.waryTill).toBeGreaterThan(state.tick);
  });

  it('the last of its group breaks; with a mate left, unhurt, it fights on', () => {
    const go = (mateDies: boolean) => {
      const world = makeWorld(STUBS);
      const nav = new NavGrid(world);
      const state = createState(4);
      const team = [scav(state, world, 0, 0), scav(state, world, -6, 2)];
      squad(team);
      you(state, world, 0, -20);
      run(state, world, nav, 4);
      if (mateDies) {
        const round = ammoDef(items, 'round');
        for (let i = 0; i < 40 && !team[1]!.health.dead; i++)
          shootCharacter(state, items, team[1]!, CHEST, round, 0);
      }
      let broke = false;
      run(state, world, nav, 6, () => {
        for (const m of team) if (!m.health.dead) heldWeapon(m)!.mag = 30;
        broke ||= !!team[0]!.ai!.breaking;
      });
      return broke;
    };
    expect(go(true)).toBe(true);
    expect(go(false)).toBe(false);
  });

  it('never two of a group at once', () => {
    const world = makeWorld([...STUBS, wall(-7, 9, -5, 9)]);
    const nav = new NavGrid(world);
    const state = createState(4);
    const team = [scav(state, world, 0, 0), scav(state, world, -6, 2)];
    squad(team);
    you(state, world, 0, -20);
    run(state, world, nav, 4);
    for (const m of team) hpTo(m, 0.4);
    let most = 0;
    let any = false;
    run(state, world, nav, 8, () => {
      for (const m of team) heldWeapon(m)!.mag = 30;
      const n = team.filter((m) => m.ai!.breaking).length;
      most = Math.max(most, n);
      any ||= n > 0;
    });
    expect(any).toBe(true);
    expect(most).toBe(1);
  });

  it('with a gun turned on it, it goes for cover sooner', () => {
    const go = (yaw: number) => {
      const world = makeWorld([wall(3, -2, 5, -2)]);
      const nav = new NavGrid(world);
      const state = createState(4);
      const c = scav(state, world, 0, 0);
      armed(state, world, 0, -14, yaw);
      let alertAt = -1;
      let coverAt = -1;
      run(state, world, nav, 10, () => {
        heldWeapon(c)!.mag = 30;
        if (alertAt < 0 && c.ai!.awareness === 'alert') alertAt = state.tick;
        if (coverAt < 0 && c.ai!.activity === 'takeCover') coverAt = state.tick;
      });
      return (coverAt - alertAt) / TICK_RATE;
    };
    const mid = (AI.expose[0] + AI.expose[1]) / 2;
    // Facing it armed: in a share of its usual while. Your back to it: the whole of it.
    expect(go(Math.PI)).toBeLessThan(mid * NERVE.threat + 1.5);
    expect(go(0)).toBeGreaterThan(mid - 0.5);
  });
});

/*
 * AI-31: body language. A peek leans out round a wall's edge where that sees, so only its
 * head shows, and it sees and shoots from where the lean puts its eye; an angle is held
 * leaning at a wall's corner; holding a spot, it crouches while what it watches stays in
 * sight.
 */
describe('leaning and crouching (AI-31)', () => {
  const SKILL: EnemySkill = { ...PMC_SKILL, contact: true };
  const armed = (state: SimState, world: CollisionWorld, x: number, z: number, yaw: number) => {
    const me = you(state, world, x, z);
    giveWeapon(me, items, 'rifle', [], 'round');
    me.yaw = yaw;
    return me;
  };

  it('peeks leaning round the end of a wall, its middle still behind it, and hits from there', () => {
    const go = (on: boolean) => {
      LEAN.on = on;
      try {
        // A stub of wall off to its side; you face it, armed, so it takes that cover.
        const world = makeWorld([wall(5, -3, 7, -3)]);
        const nav = new NavGrid(world);
        const state = createState(4);
        const c = pmc(state, world, 0, 0, 0, SKILL);
        stow(c, items, createItem(items, 'round', 300));
        const me = armed(state, world, 0, -20, Math.PI);
        let leaned = 0;
        let hidden = 0;
        let hits = 0;
        run(state, world, nav, 25, () => {
          if (Math.abs(c.lean ?? 0) < 0.9 || !c.ai!.seesTarget) return;
          leaned++;
          // Its middle (chest height, on its center line) out of your sight.
          if (!clearLine(world, me.x, 1.6, me.z, c.x, c.y + 1, c.z)) hidden++;
          hits += state.events.filter((e) => e.type === 'damage' && e.target === me.id).length;
        });
        return { leaned, hidden, hits };
      } finally {
        LEAN.on = true;
      }
    };
    const lean = go(true);
    expect(lean.leaned).toBeGreaterThan(TICK_RATE);
    expect(lean.hidden).toBeGreaterThan(lean.leaned * 0.8);
    expect(lean.hits).toBeGreaterThan(0);
    expect(go(false).leaned).toBe(0);
  });

  it('holds an angle leaning at a wall corner, with nothing low about to see over', () => {
    // A stub of wall beside it; a wall you step behind.
    const world = makeWorld([wall(2, -4, 4, -4), wall(8, -18, 12, -18)]);
    const nav = new NavGrid(world);
    const state = createState(4);
    const c = pmc(state, world, 0, 0, 0, SKILL);
    const me = armed(state, world, 0, -20, 0);
    run(state, world, nav, 4);
    // A little hurt, and you'd turned on it: a fight to hold in (AI-27).
    for (let z = 0; z < c.health.hp.length; z++) c.health.hp[z]! *= 0.8;
    c.ai!.first = false;
    me.x = 10;
    let held = 0;
    let hidden = 0;
    run(state, world, nav, 6, () => {
      heldWeapon(c)!.mag = 30;
      if (c.ai!.activity !== 'cover' || !c.ai!.angle || Math.abs(c.lean ?? 0) < 0.9) return;
      held++;
      // Its middle behind the wall from where you were; its leaned eye sees there.
      if (!clearLine(world, 0, 1.6, -20, c.x, c.y + 1, c.z)) hidden++;
    });
    expect(held).toBeGreaterThan(TICK_RATE);
    expect(hidden).toBeGreaterThan(held * 0.9);
  });

  it('crouches while it holds a doorway it can still see from down there', () => {
    const world = makeWorld([wall(-12, -5, -1, -5), wall(1, -5, 12, -5)]);
    const nav = new NavGrid(world);
    // No spot to hold from marked hereabouts (AI-32b): it waits where it stands.
    nav.markSpots([{ x: 0, y: 0, z: 0, kind: 'forbid', radius: 12 }]);
    const state = createState(2);
    const c = spawnEnemy(state, world, 0, 0, 0, Math.PI, { skill: DEFAULT_SKILL });
    giveWeapon(c, items, 'rifle', [], 'round');
    const me = you(state, world, 2.5, -6.5);
    const walking: PlayerInput = {
      moveX: 1,
      moveY: 0,
      yaw: 0,
      pitch: 0,
      sprint: false,
      crouch: false,
      prone: false,
      jump: false,
      fire: false,
      aim: false,
      reload: false,
    };
    let down = 0;
    for (let i = 0; i < 5 * TICK_RATE; i++) {
      step(state, world, items, { [me.id]: walking }, nav);
      me.x = 2.5;
      me.z = -6.5;
      if (c.ai!.activity === 'await' && c.height < 1.5) down++;
    }
    expect(down).toBeGreaterThan(TICK_RATE);
  });
});

/*
 * AI-32b: spots to hold and spots by hand. The grid marks cover that's seen over and the
 * open ends of cover, where a hold looks first; a map forbids a spot or puts one first.
 */
describe('spots to hold, and spots by hand (AI-32b)', () => {
  const walking: PlayerInput = {
    moveX: 1,
    moveY: 0,
    yaw: 0,
    pitch: 0,
    sprint: false,
    crouch: false,
    prone: false,
    jump: false,
    fire: false,
    aim: false,
    reload: false,
  };

  it('holds a doorway from beside it, leaning round the frame, its middle out of the opening', () => {
    const go = (on: boolean) => {
      SPOTS.on = on;
      try {
        const world = makeWorld([wall(-12, -5, -1, -5), wall(1, -5, 12, -5)]);
        const nav = new NavGrid(world);
        const state = createState(2);
        const c = spawnEnemy(state, world, 0, 0, 0, Math.PI, { skill: DEFAULT_SKILL });
        giveWeapon(c, items, 'rifle', [], 'round');
        const me = you(state, world, 2.5, -6.5);
        let leaning = 0;
        let hidden = 0;
        for (let i = 0; i < 5 * TICK_RATE; i++) {
          step(state, world, items, { [me.id]: walking }, nav);
          me.x = 2.5;
          me.z = -6.5;
          if (c.ai!.activity !== 'await' || Math.abs(c.lean ?? 0) < 0.9) continue;
          leaning++;
          // Off the doorway's line: its middle unseen from the opening it watches.
          const ai = c.ai!;
          if (!clearLine(world, ai.wayX, ai.wayY + 1, ai.wayZ, c.x, c.y + 1, c.z)) hidden++;
        }
        return { leaning, hidden };
      } finally {
        SPOTS.on = true;
      }
    };
    const held = go(true);
    expect(held.leaning).toBeGreaterThan(TICK_RATE);
    expect(held.hidden).toBeGreaterThan(held.leaning * 0.9);
    expect(go(false).leaning).toBe(0);
  });

  // Two stubs of wall to its side, the nearer at x = 3, the further at x = −6.
  const twoWalls = () => makeWorld([wall(3, -3, 5, -3), wall(-8, -3, -6, -3)]);
  const coverAt = (nav: NavGrid, seed: number) => {
    const world = twoWalls();
    const state = createState(seed);
    const c = pmc(state, world, 0, 0, 0);
    you(state, world, 0, -20);
    run(state, world, nav, 3);
    c.ai!.hurt = true;
    let x = NaN;
    run(state, world, nav, 6, () => {
      heldWeapon(c)!.mag = 30;
      if (c.ai!.activity === 'cover' && Number.isNaN(x)) x = c.x;
    });
    return x;
  };

  it('takes the nearer cover; never cover the map forbids; cover the map marks comes first', () => {
    for (let seed = 1; seed <= 4; seed++) {
      const plain = new NavGrid(twoWalls());
      expect(coverAt(plain, seed)).toBeGreaterThan(2);
      const forbidden = new NavGrid(twoWalls());
      forbidden.markSpots([{ x: 4, y: 0, z: -2.5, kind: 'forbid', radius: 3 }]);
      expect(coverAt(forbidden, seed)).toBeLessThan(-5);
      const marked = new NavGrid(twoWalls());
      marked.markSpots([{ x: -7, y: 0, z: -2.25, kind: 'cover', radius: 0.6 }]);
      expect(coverAt(marked, seed)).toBeLessThan(-5);
    }
  });

  it("carries a world's hand-marked spots onto its grid", () => {
    const world = new CollisionWorld({
      terrain: {
        minX: -20,
        minZ: -20,
        cellSize: 4,
        cols: 10,
        rows: 10,
        heights: Array(121).fill(0),
      },
      boxes: [],
      ramps: [],
      ladders: [],
      spots: [{ x: 3, y: 0, z: 3, kind: 'hold', radius: 0 }],
    });
    const nav = new NavGrid(world);
    expect(nav.spots[nav.nearest(3, 0, 3)]).toBe(SPOT_HOLD);
    expect(nav.spots.reduce((a, b) => a + b, 0)).toBe(SPOT_HOLD);
  });
});

/*
 * AI-33: PMC squads differ. A squad's temperament leans the read every PMC makes the same
 * way otherwise, and cover counts in it: its own side of some, or the target's.
 */
describe('PMC temperaments (AI-33)', () => {
  const SKILL: EnemySkill = { ...PMC_SKILL, contact: true, heals: true };
  /** The stance a lone PMC of that temperament reads, you having stepped behind a wall. */
  const read = (temper: Temper | undefined, share: number, back: boolean, boxes: BoxDef[] = []) => {
    const dice = READ.dice;
    READ.dice = 0;
    try {
      const world = makeWorld([wall(4, -18, 16, -18), ...boxes]);
      const nav = new NavGrid(world);
      const state = createState(4);
      const c = pmc(state, world, 0, 0, 0, SKILL);
      squad([c]);
      const sq = newSquad(state, world, c.id);
      if (temper) sq.temper = temper;
      else delete sq.temper;
      const me = you(state, world, 0, -20);
      giveWeapon(me, items, 'rifle', [], 'round');
      me.yaw = back ? 0 : Math.PI;
      run(state, world, nav, 4);
      for (let z = 0; z < c.health.hp.length; z++) c.health.hp[z]! *= share;
      me.x = 10;
      me.z = -26;
      let stance = c.ai!.stance;
      run(state, world, nav, 3, () => {
        heldWeapon(c)!.mag = 30;
        stance ??= c.ai!.stance;
      });
      return stance;
    } finally {
      READ.dice = dice;
    }
  };

  it('leans the same fight three ways', () => {
    // Whole, having seen your back: after you, unless it's one to wait.
    expect(read(undefined, 1, true)).toBe('press');
    expect(read('aggressive', 1, true)).toBe('press');
    expect(read('careful', 1, true)).toBe('hold');
    expect(read('patient', 1, true)).toBe('hold');
    // A little hurt: only the aggressive go after you.
    expect(read(undefined, 0.9, true)).toBe('hold');
    expect(read('aggressive', 0.9, true)).toBe('press');
    // You'd turned on it: all of them hold.
    for (const t of ['careful', 'aggressive', 'patient', undefined] as const)
      expect(read(t, 0.8, false)).toBe('hold');
  });

  it('counts cover on its own side in the read', () => {
    // A low crate it stands behind, between it and where you went.
    const crate: BoxDef = { x: 0.4, y: 0.5, z: -1, hx: 0.6, hy: 0.5, hz: 0.2, yaw: 0 };
    expect(read(undefined, 0.9, true)).toBe('hold');
    expect(read(undefined, 0.9, true, [crate])).toBe('press');
    const off = TEMPER.on;
    TEMPER.on = false;
    try {
      expect(read('aggressive', 0.9, true)).toBe('hold');
    } finally {
      TEMPER.on = off;
    }
  });
});

/*
 * AI-34: the lookout. From its perch it fires slow aimed shots at a target a long way
 * off, the first a miss; after a few it moves to another perch; one it loses it leaves.
 */
describe('the lookout (AI-34)', () => {
  const SKILL: EnemySkill = { ...DEFAULT_SKILL, lookout: true, anchored: true, roam: 0 };
  const post = (state: SimState, world: CollisionWorld, skill = SKILL) => {
    const c = spawnEnemy(state, world, 0, 0, 0, 0, { skill });
    giveWeapon(c, items, 'rifle', [], 'round');
    stow(c, items, createItem(items, 'round', 300));
    return c;
  };
  /** Its shots' ticks, and the ticks you were hit, over `seconds`. */
  const watch = (
    state: SimState,
    world: CollisionWorld,
    c: Character,
    me: Character,
    seconds: number,
    each?: () => void,
  ) => {
    const nav = new NavGrid(world);
    const shots: number[] = [];
    const hits: number[] = [];
    run(state, world, nav, seconds, () => {
      heldWeapon(c)!.mag = 30;
      for (const z of me.health.hp.keys()) me.health.hp[z] = 100;
      me.health.dead = false;
      for (const e of state.events) {
        if (e.type === 'shot' && e.by === c.id) shots.push(state.tick);
        if (e.type === 'damage' && e.target === me.id) hits.push(state.tick);
      }
      each?.();
    });
    return { shots, hits };
  };

  it('fires slow shots from where it stands, the first of them wide', () => {
    const world = makeWorld();
    const state = createState(3);
    const c = post(state, world);
    const me = you(state, world, 0, -40);
    const { shots, hits } = watch(state, world, c, me, 14);
    expect(shots.length).toBeGreaterThan(2);
    // Never two within the shortest gap.
    for (let i = 1; i < shots.length; i++)
      expect(shots[i]! - shots[i - 1]!).toBeGreaterThanOrEqual(LOOKOUT.gap[0] * TICK_RATE - 1);
    // Its first missed; it never left its post for you.
    expect(hits.every((t) => t > shots[0]!)).toBe(true);
    expect(Math.hypot(c.x, c.z)).toBeLessThan(1.5);
  });

  it("moves to another of the map's perches after a few shots", () => {
    const world = makeWorld([], 60, [{ x: 12, y: 0, z: 0, kind: 'overwatch', radius: 0 }]);
    const state = createState(3);
    const c = post(state, world);
    const me = you(state, world, 0, -40);
    let moved = false;
    watch(state, world, c, me, 30, () => {
      moved ||= Math.hypot(c.x - 12, c.z) < 1;
    });
    expect(moved).toBe(true);
  });

  it('leaves a target it has lost: no search, back to watching', () => {
    const world = makeWorld([wall(10, -38, 30, -38)]);
    const state = createState(3);
    const c = post(state, world);
    const me = you(state, world, 0, -40);
    // In the fight first: it has fired at you.
    expect(watch(state, world, c, me, 12).shots.length).toBeGreaterThan(0);
    me.x = 20;
    me.z = -42;
    let far = 0;
    watch(state, world, c, me, LOOKOUT.watch + 12, () => {
      far = Math.max(far, Math.hypot(c.x, c.z));
    });
    expect(far).toBeLessThan(1.5);
    expect(c.ai!.awareness).toBe('unaware');
  });

  it('up close, or with the role off, it fights as any scav', () => {
    const count = (z: number, on: boolean) => {
      LOOKOUT.on = on;
      try {
        const world = makeWorld();
        const state = createState(3);
        const c = post(state, world);
        const me = you(state, world, 0, z);
        return watch(state, world, c, me, 10).shots.length;
      } finally {
        LOOKOUT.on = true;
      }
    };
    const slow = count(-40, true);
    expect(count(-10, true)).toBeGreaterThan(slow * 2);
    expect(count(-40, false)).toBeGreaterThan(slow);
  });
});

/*
 * AI-35: the other gun. Its long gun empty with its target in sight up close, an enemy
 * draws its sidearm rather than reload in the open, and takes the long gun back out to
 * reload once the target is out of sight.
 */
describe('the other gun (AI-35)', () => {
  const armedPmc = (state: SimState, world: CollisionWorld) => {
    const c = pmc(state, world, 0, 0, 0);
    stow(c, items, createItem(items, 'round', 300));
    giveWeapon(c, items, 'pistol', [], 'round');
    c.gear.hand = 'primary1';
    return c;
  };
  /** Runs dry at `dist`: its shots with the sidearm, and whether it ever drew it. */
  const dry = (dist: number, on = true) => {
    OTHER_GUN.on = on;
    try {
      const world = makeWorld([wall(10, -dist + 2, 30, -dist + 2)]);
      const nav = new NavGrid(world);
      const state = createState(5);
      const c = armedPmc(state, world);
      const me = you(state, world, 0, -dist);
      let emptied = false;
      let drew = false;
      let pistolShots = 0;
      run(state, world, nav, 8, () => {
        for (const z of me.health.hp.keys()) me.health.hp[z] = 100;
        me.x = 0;
        me.z = -dist;
        // Its rifle runs dry the moment it's fighting you.
        if (!emptied && c.ai!.awareness === 'alert' && c.ai!.seesTarget) {
          c.gear.primary1!.mag = 0;
          emptied = true;
        }
        if (c.gear.hand !== 'sidearm') return;
        drew = true;
        pistolShots += state.events.filter((e) => e.type === 'shot' && e.by === c.id).length;
      });
      expect(emptied).toBe(true);
      // You step out of sight: the long gun comes back out and is reloaded.
      me.x = 20;
      me.z = -dist;
      run(state, world, nav, 8, () => {
        for (const z of me.health.hp.keys()) me.health.hp[z] = 100;
      });
      return { drew, pistolShots, hand: c.gear.hand, mag: c.gear.primary1!.mag };
    } finally {
      OTHER_GUN.on = true;
    }
  };

  it('draws its sidearm up close with the long gun empty, and fires it', () => {
    const close = dry(7);
    expect(close.drew).toBe(true);
    expect(close.pistolShots).toBeGreaterThan(0);
    expect(close.hand).toBe('primary1');
    expect(close.mag).toBeGreaterThan(0);
  });

  it('reloads where it is at range, or with the swap off', () => {
    expect(dry(25).drew).toBe(false);
    expect(dry(7, false).drew).toBe(false);
  });
});

/*
 * AI-36: scavs take from the dead. A calm scav with a body in sight that nobody is
 * fighting over goes through it: a thing or two, and a gun better than its own.
 */
describe('scavs take from the dead (AI-36)', () => {
  const SKILL: EnemySkill = { ...DEFAULT_SKILL, scavenges: true };
  const scav = (state: SimState, world: CollisionWorld, x: number, z: number) => {
    const c = spawnEnemy(state, world, x, 0, z, 0, { skill: SKILL });
    giveWeapon(c, items, 'pistol', [], 'round');
    return c;
  };
  /** A body with a rifle and five stacks of rounds in its pockets, 6 m to the side. */
  const body = (state: SimState, world: CollisionWorld) => {
    const b = spawnEnemy(state, world, 6, 0, 0, 0, { faction: 'pmc', skill: PMC_SKILL });
    giveWeapon(b, items, 'rifle', [], 'round');
    for (let i = 0; i < 5; i++)
      b.gear.pockets.items.push({
        item: createItem(items, 'round', 10 + i),
        x: i,
        y: 0,
        rotated: false,
      });
    b.health.dead = true;
    return b;
  };
  const stacks = (c: Character) => c.gear.pockets.items.length;

  it('goes through a body it can see: takes a little, and the better gun, once', () => {
    const world = makeWorld();
    const nav = new NavGrid(world);
    const state = createState(6);
    const c = scav(state, world, 0, 0);
    const b = body(state, world);
    const had = stacks(b);
    let knelt = false;
    run(state, world, nav, 25, () => {
      knelt ||=
        c.ai!.activity === 'scavenge' &&
        Math.hypot(c.x - b.x, c.z - b.z) < 2.5 &&
        !!c.ai!.input.crouch;
    });
    expect(knelt).toBe(true);
    const took = had - stacks(b);
    expect(took).toBeGreaterThanOrEqual(SCAVENGE.take[0]);
    expect(took).toBeLessThanOrEqual(SCAVENGE.take[1]);
    // In its own pockets now (stacks of one round merge).
    expect(stacks(c)).toBeGreaterThan(0);
    // The rifle is its own now, in its hands; it kept its pistol.
    expect(c.gear.primary1?.item).toBe('rifle');
    expect(c.gear.hand).toBe('primary1');
    expect(c.gear.sidearm?.item).toBe('pistol');
    expect(b.gear.primary1).toBeNull();
    expect(state.picked).toEqual([b.id]);
    expect(c.ai!.activity).not.toBe('scavenge');
    // Nobody goes through it a second time.
    const second = scav(state, world, 0, 4);
    run(state, world, nav, 20);
    expect(stacks(b)).toBe(had - took);
    expect(stacks(second)).toBe(0);
  });

  it('leaves a body with a fight still on round it, or with the skill off', () => {
    const left = (fight: boolean, on: boolean) => {
      SCAVENGE.on = on;
      try {
        const world = makeWorld();
        const nav = new NavGrid(world);
        const state = createState(6);
        scav(state, world, 0, 0);
        const b = body(state, world);
        if (fight) {
          // Someone still looking for whoever did it, out of the scav's sight.
          const other = spawnEnemy(state, world, 6, 0, 20, 0, { skill: DEFAULT_SKILL });
          other.ai!.passive = true;
          other.ai!.awareness = 'searching';
          other.ai!.activity = 'scan';
          other.ai!.timer = 1e9;
        }
        run(state, world, nav, 20);
        return stacks(b);
      } finally {
        SCAVENGE.on = true;
      }
    };
    expect(left(true, true)).toBe(5);
    expect(left(false, false)).toBe(5);
    expect(left(false, true)).toBeLessThan(5);
  });
});

/*
 * AI-37: talk you can act on. A squad member tells its mates what is true of it now: an
 * empty gun going back in, a mate down, going after its target, breaking off, the target
 * lost. One line at a time, and only with a mate in earshot to tell.
 */
describe('squad talk (AI-37)', () => {
  const SKILL: EnemySkill = { ...PMC_SKILL, contact: true, heals: true };
  /** Voice lines said over `seconds`, in order, with who said each. */
  const lines = (
    state: SimState,
    world: CollisionWorld,
    seconds: number,
    each?: () => void,
  ): { by: number; line: string }[] => {
    const nav = new NavGrid(world);
    const said: { by: number; line: string }[] = [];
    run(state, world, nav, seconds, () => {
      for (const e of state.events) if (e.type === 'voice') said.push({ by: e.by, line: e.line });
      each?.();
    });
    return said;
  };
  const pair = (state: SimState, world: CollisionWorld) => {
    const team = [pmc(state, world, -1, 0, 0, SKILL), pmc(state, world, 1, 1, 0, SKILL)];
    squad(team);
    for (const c of team) stow(c, items, createItem(items, 'round', 300));
    return team;
  };
  const target = (state: SimState, world: CollisionWorld) => {
    const me = you(state, world, 0, -20);
    giveWeapon(me, items, 'rifle', [], 'round');
    me.yaw = Math.PI;
    return me;
  };
  const immortal = (me: Character) => {
    for (const z of me.health.hp.keys()) me.health.hp[z] = 100;
  };

  it('says it is reloading as an empty gun goes back in, to a mate only', () => {
    const go = (alone: boolean) => {
      const world = makeWorld();
      const state = createState(3);
      const team = alone ? [pmc(state, world, 0, 0, 0, SKILL)] : pair(state, world);
      if (alone) squad(team);
      const me = target(state, world);
      let emptied = false;
      return lines(state, world, 8, () => {
        immortal(me);
        const c = team[0]!;
        if (!emptied && c.ai!.awareness === 'alert' && c.ai!.seesTarget) {
          heldWeapon(c)!.mag = 0;
          emptied = true;
        }
      }).filter((l) => l.line === 'reloading');
    };
    const said = go(false);
    expect(said.length).toBeGreaterThan(0);
    expect(go(true)).toEqual([]);
  });

  it('says a mate is down, once between them', () => {
    const world = makeWorld();
    const nav = new NavGrid(world);
    const state = createState(3);
    const team = [...pair(state, world), pmc(state, world, 3, 2, 0, SKILL)];
    squad(team);
    run(state, world, nav, 1);
    const round = { ...ammoDef(items, 'round'), damage: 1000 };
    shootCharacter(state, items, team[2]!, CHEST, round, 0);
    expect(team[2]!.health.dead).toBe(true);
    updateAi(state, world, items, nav);
    const said = state.events.filter((e) => e.type === 'voice' && e.line === 'mateDown');
    expect(said.length).toBe(1);
    expect(said[0]!.type === 'voice' && said[0]!.by).not.toBe(team[2]!.id);
  });

  it('says what it does when it loses you: after you, or that it has lost you', () => {
    const lost = (hpShare: number, back: boolean) => {
      const dice = READ.dice;
      READ.dice = 0;
      try {
        const world = makeWorld([wall(4, -18, 16, -18)]);
        const state = createState(4);
        const team = pair(state, world);
        const me = target(state, world);
        me.yaw = back ? 0 : Math.PI;
        const nav = new NavGrid(world);
        run(state, world, nav, 4, () => immortal(me));
        for (const c of team) for (const z of c.health.hp.keys()) c.health.hp[z]! *= hpShare;
        me.x = 10;
        me.z = -26;
        return lines(state, world, 3, () => {
          immortal(me);
          for (const c of team) heldWeapon(c)!.mag = 30;
        }).map((l) => l.line);
      } finally {
        READ.dice = dice;
      }
    };
    // Two whole PMCs that saw your back: after you, and they say so.
    expect(lost(1, true)).toContain('pushing');
    // A little hurt and you'd turned on them: they hold, having lost you.
    const held = lost(0.6, false);
    expect(held).toContain('lostSight');
    expect(held).not.toContain('pushing');
  });

  it('says nothing with talk off', () => {
    TALK.on = false;
    try {
      const world = makeWorld([wall(4, -18, 16, -18)]);
      const state = createState(4);
      pair(state, world);
      const me = target(state, world);
      const nav = new NavGrid(world);
      run(state, world, nav, 4, () => immortal(me));
      me.x = 10;
      me.z = -26;
      const said = lines(state, world, 3, () => immortal(me));
      expect(said.filter((l) => l.line !== 'heard')).toEqual([]);
    } finally {
      TALK.on = true;
    }
  });
});

/*
 * AI-38: shot at from nowhere. Hit or missed close by someone it hasn't got eyes on, an
 * enemy gets off the line of the shot to cover, or down low with none, and stays there a
 * while; it doesn't walk into the open at the shot.
 */
describe('shot at from nowhere (AI-38)', () => {
  const graze = { ...ammoDef(items, 'round'), damage: 1 };
  /** Hit from 50 m by someone behind it; what it does over the next few seconds. */
  const shot = (boxes: BoxDef[], skill: EnemySkill, mates = 0, far = 50) => {
    const world = makeWorld(boxes);
    const nav = new NavGrid(world);
    const state = createState(4);
    const team = [spawnEnemy(state, world, 0, 0, 0, 0, { skill, faction: 'pmc' })];
    for (let i = 0; i < mates; i++)
      team.push(spawnEnemy(state, world, 2 + i * 2, 0, 2, 0, { skill, faction: 'pmc' }));
    for (const c of team) giveWeapon(c, items, 'rifle', [], 'round');
    if (mates) squad(team);
    // Behind it, in the open.
    const me = you(state, world, 0, far);
    run(state, world, nav, 0.5);
    state.events.length = 0;
    shootCharacter(state, items, team[0]!, LEFT_LEG, graze, me.id);
    updateAi(state, world, items, nav);
    const c = team[0]!;
    const fix = Math.hypot(c.ai!.focusX - me.x, c.ai!.focusZ - me.z);
    let toward = 0;
    let lowTicks = 0;
    run(state, world, nav, NOWHERE.stay[0] - 0.5, () => {
      toward = Math.max(toward, c.z);
      if (c.ai!.input.crouch) lowTicks++;
    });
    const hidden = team.map((t) => !clearLine(world, me.x, 1.6, me.z, t.x, t.y + 1, t.z));
    return { c, me, toward, lowTicks, hidden, team, fix };
  };
  // A stub of wall beside it to get behind.
  const STUB = wall(3, 4, 7, 4);

  it('goes to cover that hides it from the shot, and stays there', () => {
    for (const skill of [DEFAULT_SKILL, { ...PMC_SKILL, contact: true }]) {
      const r = shot([STUB], skill);
      expect(r.c.ai!.awareness).toBe('alert');
      expect(r.hidden[0]).toBe(true);
      // Never out past its cover toward the shot.
      expect(r.toward).toBeLessThan(4);
    }
  });

  it('with no cover, stays low where it is rather than run at the shot', () => {
    const r = shot([], DEFAULT_SKILL);
    expect(r.lowTicks).toBeGreaterThan(TICK_RATE);
    // Seeing who, it fights from down there, closing at a crouch: no run across the open.
    expect(r.toward).toBeLessThan(8);
  });

  it('its squad mates nearby take cover with it', () => {
    const r = shot([wall(0, 4, 8, 4)], { ...PMC_SKILL, contact: true }, 2);
    expect(r.hidden).toEqual([true, true, true]);
  });

  it('one in plain view up close is turned on and fought', () => {
    const r = shot([STUB], DEFAULT_SKILL, 0, 12);
    expect(r.c.ai!.pinTill).toBeUndefined();
  });

  it('it has only a rough fix on where the shot came from', () => {
    const r = shot([STUB], DEFAULT_SKILL);
    expect(r.fix).toBeGreaterThan(0.2);
    expect(r.fix).toBeLessThan(NOWHERE.fuzzMost * 1.5);
  });
});
