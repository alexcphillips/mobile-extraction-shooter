import { describe, expect, it } from 'vitest';
import type { CompiledMap } from '../content/compile';
import { createGear } from '../sim/gear';
import type { PlayerInput, SimState } from '../sim/state';
import { TEST_ITEMS as items } from '../sim/test-items';
import { RaidLoop, type RaidJoiner } from './raid-loop';
import { apply } from './sync';

const world = {
  terrain: {
    minX: -40,
    minZ: -40,
    cellSize: 4,
    cols: 20,
    rows: 20,
    heights: Array(21 * 21).fill(0),
  },
  boxes: [],
  ramps: [],
  ladders: [],
};

/** A flat map with two player spawns far apart, no AI and no loot. */
const map = {
  id: 'flat',
  world,
  markers: [
    { type: 'playerSpawn', id: 'west', x: -30, z: 0, y: 0, yaw: 0 },
    { type: 'playerSpawn', id: 'east', x: 30, z: 0, y: 0, yaw: 0 },
  ],
  zones: [],
  doors: [],
  glass: [],
  movers: [],
  patrols: [],
} as unknown as CompiledMap;

const content = {
  items,
  enemies: new Map(),
  loadouts: new Map(),
  lootTables: new Map(),
  lootContainers: new Map(),
};

const joiner = (account: string, group: string): RaidJoiner => ({
  account,
  name: account,
  gear: createGear(false),
  objectives: null,
  group,
});

const input = (seed: number, over: Partial<PlayerInput> = {}): PlayerInput => ({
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
  seed,
  ...over,
});

const raid = () => new RaidLoop(content, map, new Uint8Array(0), 600, 7);

/** Joins a player and opens their socket. */
const enter = (r: RaidLoop, account: string, group = account) => {
  r.join(joiner(account, group));
  r.connection(account, true);
};

describe('RaidLoop', () => {
  it('starts a party side by side at one spawn, another group at another, and lets no one in after', () => {
    const r = raid();
    enter(r, 'a', 'party');
    enter(r, 'b', 'party');
    enter(r, 'c', 'solo');
    const w = r.begin();
    const a = w.get('a')!;
    const b = w.get('b')!;
    const c = w.get('c')!;
    expect(a.spawn).toBe(b.spawn);
    expect(c.spawn).not.toBe(a.spawn);
    const at = (id: number) => r.sim.entities.find((e) => e.id === id)!;
    expect(Math.hypot(at(a.you).x - at(b.you).x, at(a.you).z - at(b.you).z)).toBeCloseTo(0.9);
    expect(Object.values(a.players).sort()).toEqual(['a', 'b', 'c']);
    expect(r.join(joiner('late', 'solo'))).toBe(false);
  });

  it('takes each input once, whichever socket and message brings it, and keeps a copy exact', () => {
    const r = raid();
    enter(r, 'a');
    const w = r.begin().get('a')!;
    let copy = JSON.parse(JSON.stringify(w.state)) as SimState;
    const me = r.sim.entities.find((e) => e.id === w.you)!;
    const x0 = me.x;
    // Each message carries the last few: 1-3 on one socket, 2-4 on the other, 3-4 late.
    r.receive('a', { t: 'input', i: [1, 2, 3].map((s) => input(s, { moveX: 1 })) });
    r.receive('a', { t: 'input', i: [2, 3, 4].map((s) => input(s, { moveX: 1 })) });
    r.receive('a', { t: 'input', i: [3, 4].map((s) => input(s, { moveX: 1 })) });
    let last = 0;
    for (let i = 0; i < 6; i++) {
      const t = r.tick().get('a')!;
      expect(t.n).toBe(r.sim.tick);
      if (t.p) copy = apply(copy, t.p) as SimState;
      last = t.a;
    }
    expect(last).toBe(4);
    expect(me.x).toBeGreaterThan(x0);
    expect(r.missed).toEqual([]);
    const mine = (copy.entities as { id: number; x: number }[]).find((e) => e.id === w.you)!;
    expect(mine.x).toBeCloseTo(me.x);
  });

  it('is over once no one is connected, a dead player watching still counts', () => {
    const r = raid();
    enter(r, 'a');
    enter(r, 'b');
    r.begin();
    r.receive('a', { t: 'giveUp' });
    r.tick();
    expect(r.anyoneIn).toBe(true);
    r.connection('b', false);
    // A is dead but still connected: watching.
    expect(r.anyoneIn).toBe(true);
    expect(r.tick().has('b')).toBe(false);
    r.connection('a', false);
    expect(r.anyoneIn).toBe(false);
  });

  it('gives a player who connects late, or comes back, a whole new view that stays exact', () => {
    const r = raid();
    enter(r, 'a');
    r.join(joiner('b', 'b'));
    expect([...r.begin().keys()]).toEqual(['a']);
    for (let i = 0; i < 3; i++) r.tick();
    expect(r.tick().has('b')).toBe(false);
    for (const round of [0, 1]) {
      const w = r.connection('b', true)!;
      expect(w.t).toBe('welcome');
      let copy = JSON.parse(JSON.stringify(w.state)) as SimState;
      for (let i = 0; i < 5; i++) {
        r.receive('b', { t: 'input', i: [input(10 * round + i + 1, { moveY: 1 })] });
        const t = r.tick().get('b')!;
        if (t.p) copy = apply(copy, t.p) as SimState;
      }
      const me = r.sim.entities.find((e) => e.id === w.you)!;
      const mine = (copy.entities as { id: number; z: number }[]).find((e) => e.id === w.you)!;
      expect(mine.z).toBeCloseTo(me.z);
      r.connection('b', false);
    }
  });
});
