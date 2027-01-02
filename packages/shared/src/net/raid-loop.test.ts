import { describe, expect, it } from 'vitest';
import type { CompiledMap } from '../content/compile';
import { createGear } from '../sim/gear';
import { CHEST, LEFT_LEG, RIGHT_LEG, STOMACH } from '../sim/health';
import { predictOwn } from '../sim/predict';
import { extractionAt } from '../sim/raid';
import { eyeHeight, eyeX, eyeZ, type PlayerInput, type SimState } from '../sim/state';
import { TEST_ITEMS as items } from '../sim/test-items';
import { createWeapon } from '../sim/weapons';
import { createRng } from '../rng';
import {
  GRACE_TICKS,
  NO_KILLER,
  RaidLoop,
  nameDeaths,
  spreadSpawn,
  type RaidCheckpoint,
  type RaidJoiner,
} from './raid-loop';
import { apply } from './sync';
import { newTally, raidResult, type Tally } from './raid-result';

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
  lootBlends: new Map(),
};

const joiner = (account: string, group: string): RaidJoiner => ({
  raid: `raid-${account}`,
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
    // Each knows only their own party by name (C21).
    expect(Object.values(a.players).sort()).toEqual(['a', 'b']);
    expect(Object.values(c.players)).toEqual(['c']);
    // Each knows their party mates (aim assist skips them), and only them.
    expect(a.mates).toEqual([b.you]);
    expect(b.mates).toEqual([a.you]);
    expect(c.mates).toEqual([]);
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

  // Delivered like a phone line that stalls: steady, a few bunches, then nothing for a third
  // of a second (more than the cushion holds) and all of it at once; or for a whole second,
  // more than the cushion ever keeps waiting.
  const third = [1, 1, 1, 3, 0, 0, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 11, 1, 1, 1];
  const second = [1, 1, 1, 1, 1, 1, ...Array<number>(30).fill(0), 31, 1, 1, 1, 1, 1, 1, 1];
  it.each([
    ['a third of a second', third],
    ['a whole second', second],
  ])(
    'moves a player once per input, as their phone predicted, through a stall of %s',
    (_, gaps) => {
      const r = raid();
      enter(r, 'a');
      const w = r.begin().get('a')!;
      const me = r.sim.entities.find((e) => e.id === w.you)!;
      // The phone: from the same start, one movement step per input (sim/predict.ts).
      const phone = JSON.parse(JSON.stringify(me)) as typeof me;
      const alone = { ...r.sim, entities: [phone] };
      const at = new Map<number, { x: number; z: number }>([[0, { x: me.x, z: me.z }]]);
      // Walking and turning, sprinting a stretch: velocity carries across ticks.
      const sent = Array.from({ length: 120 }, (_, k) =>
        input(k + 1, { moveY: 1, moveX: Math.sin(k / 9), yaw: k / 30, sprint: k > 40 && k < 80 }),
      );
      for (const i of sent) {
        predictOwn(alone, phone, i, r.world, items);
        at.set(i.seed!, { x: phone.x, z: phone.z });
      }
      let next = 0;
      let worst = 0;
      for (let t = 0; next < sent.length || t < 200; t++) {
        const due = gaps[t % gaps.length]!;
        // Each message carries the last four, as the phone sends them (net/raid-link.ts).
        for (let k = 0; k < due && next < sent.length; k++) {
          next++;
          r.receive('a', { t: 'input', i: sent.slice(Math.max(0, next - 4), next) });
        }
        const tick = r.tick().get('a')!;
        const want = at.get(tick.a)!;
        worst = Math.max(worst, Math.hypot(me.x - want.x, me.z - want.z));
        if (next >= sent.length && tick.a === sent.length) break;
      }
      // Where the server has you is where your phone had you after the last input it used.
      expect(worst).toBeLessThan(0.01);
      // The stalls are counted for the admin board (RaidNet); nothing was refused or merged.
      const seat = (r as unknown as { seats: Map<string, { net: Record<string, number> }> }).seats;
      const net = seat.get('a')!.net;
      expect(net.held).toBeGreaterThan(0);
      expect(net.dropped).toBe(0);
      expect(net.merged).toBe(0);
    },
  );

  it('applies the cheats the API gave a player (dev server only), and keeps their gear on a death', () => {
    const r = raid();
    const cheats = {
      infiniteHealth: false,
      infiniteAmmo: true,
      peaceful: false,
      infiniteConsumables: false,
      fast: true,
      keepGear: true,
      noEnemies: true,
      atExtract: false,
      lootAtFeet: false,
      shortRaid: false,
    };
    r.join({ ...joiner('a', 'a'), cheats });
    r.connection('a', true);
    enter(r, 'b');
    const w = r.begin();
    const at = (id: number) => r.sim.entities.find((e) => e.id === id)!;
    // Only the sim's own cheats go on the character; only on theirs.
    expect(at(w.get('a')!.you).admin).toEqual({
      infiniteHealth: false,
      infiniteAmmo: true,
      peaceful: false,
      infiniteConsumables: false,
      fast: true,
    });
    expect(at(w.get('b')!.you).admin).toBeUndefined();
    r.receive('a', { t: 'giveUp' });
    r.receive('b', { t: 'giveUp' });
    r.tick();
    const results = r.takeResults();
    expect(results.find((x) => x.account === 'a')!.end.keepGear).toBe(true);
    expect(results.find((x) => x.account === 'b')!.end.keepGear).toBeUndefined();
  });

  it('starts a player by a way out, with a find at their feet, in a short raid, if they asked', () => {
    const exit = (id: string, x: number) => ({
      id,
      name: id,
      points: [
        [x - 3, -33],
        [x + 3, -33],
        [x + 3, -27],
        [x - 3, -27],
      ],
      extraction: { y: 0 },
    });
    // West can't use the first: the cheat must pick the second.
    const exits = {
      ...map,
      markers: map.markers.map((m) => ({ ...m, noExtracts: ['shut'] })),
      zones: [exit('shut', -20), exit('open', 20)],
    } as unknown as CompiledMap;
    const r = new RaidLoop(content, exits, new Uint8Array(0), 600, 7);
    const cheats = {
      infiniteHealth: false,
      infiniteAmmo: false,
      peaceful: false,
      infiniteConsumables: false,
      keepGear: false,
      noEnemies: false,
      atExtract: true,
      lootAtFeet: true,
      shortRaid: true,
    };
    for (const a of ['a', 'b']) {
      r.join({ ...joiner(a, 'party'), cheats });
      r.connection(a, true);
    }
    const w = r.begin();
    const [a, b] = ['a', 'b'].map((n) => r.sim.entities.find((e) => e.id === w.get(n)!.you)!);
    expect(a!.admin).toBeUndefined();
    expect(Math.hypot(a!.x - b!.x, a!.z - b!.z)).toBeGreaterThanOrEqual(1);
    expect(r.sim.raid!.endTick).toBe(60 * 30);
    expect(r.sim.ground).toHaveLength(2);
    expect(extractionAt(r.sim, a!)).toBeNull();
    // Straight ahead is the way out.
    for (let seed = 1; seed <= 30 * 12 && r.sim.left.length < 2; seed++) {
      for (const [n, c] of [
        ['a', a!],
        ['b', b!],
      ] as const) {
        const moveY = extractionAt(r.sim, c) ? 0 : 1;
        r.receive(n, { t: 'input', i: [input(seed, { yaw: c.yaw, moveY })] });
      }
      r.tick();
    }
    expect(r.sim.left.map((l) => [l.how, l.at])).toEqual([
      ['extracted', 'open'],
      ['extracted', 'open'],
    ]);
  });

  it('puts a player out the moment they die, after the tick that shows it, and is over once no one is in', () => {
    const r = raid();
    enter(r, 'a');
    enter(r, 'b');
    r.begin();
    r.receive('a', { t: 'giveUp' });
    // The tick they die in is still theirs, to show it; then they're out, still connected.
    expect(r.tick().has('a')).toBe(true);
    expect(r.out('a')).toBe(true);
    expect(r.out('b')).toBe(false);
    expect(r.anyoneIn).toBe(true);
    r.receive('b', { t: 'giveUp' });
    r.tick();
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

  it("starts a watcher on a player's own copy, which the player's ticks keep exact (Phase 7)", () => {
    const r = raid();
    enter(r, 'a', 'p');
    enter(r, 'b', 'p');
    const w = r.begin().get('a')!;
    let mine = JSON.parse(JSON.stringify(w.state)) as SimState;
    const play = (from: number, n: number, watcher?: { copy: SimState }) => {
      for (let i = 0; i < n; i++) {
        r.receive('a', { t: 'input', i: [input(from + i, { moveY: 1, yaw: 0.02 * i })] });
        // The same message goes to the player and to whoever watches them.
        const t = JSON.stringify(r.tick().get('a')!);
        const p = (JSON.parse(t) as { p: never }).p;
        if (p) mine = apply(mine, p) as SimState;
        if (watcher && p) watcher.copy = apply(watcher.copy, p) as SimState;
      }
    };
    play(1, 20);
    // Joining part-way: the player's welcome as it would be now, and their sync left alone.
    const seen = r.watch('a')!;
    expect(seen).toMatchObject({ t: 'welcome', you: w.you, players: w.players, mates: w.mates });
    const watcher = { copy: JSON.parse(JSON.stringify(seen.state)) as SimState };
    expect(watcher.copy).toEqual(mine);
    play(21, 40, watcher);
    expect(watcher.copy).toEqual(mine);
    expect(r.accountOf(w.you)).toBe('a');
    expect(r.characterOf('b')).toBe(w.mates[0]);
    // No view while their sockets are gone, or once they're out.
    r.connection('a', false);
    expect(r.watch('a')).toBeNull();
    expect(r.connection('a', true)).not.toBeNull();
    expect(r.watch('a')).not.toBeNull();
    r.receive('a', { t: 'giveUp' });
    r.tick();
    expect(r.watch('a')).toBeNull();
    expect(r.ending('a')).toBe('dead');
  });

  it('holds a dropped player for the grace, then counts them missing in action', () => {
    const r = raid();
    enter(r, 'a');
    const you = r.begin().get('a')!.you;
    r.connection('a', false);
    for (let i = 0; i < GRACE_TICKS; i++) r.tick();
    expect(r.anyoneIn).toBe(true);
    expect(r.out('a')).toBe(false);
    r.tick();
    expect(r.out('a')).toBe(true);
    expect(r.sim.left.find((l) => l.character.id === you)?.how).toBe('mia');
    expect(r.anyoneIn).toBe(false);
    // Back too late: nothing to see.
    expect(r.connection('a', true)).toBeNull();
  });

  it('ended for a fault of ours, gives everyone still in their gear as it went in', () => {
    const r = raid();
    const gear = createGear(false);
    r.join({ ...joiner('a', 'a'), gear });
    r.connection('a', true);
    enter(r, 'b');
    enter(r, 'c');
    r.begin();
    // b gives up: dead, with a result of their own before the fault.
    r.receive('b', { t: 'giveUp' });
    r.tick();
    expect(r.takeResults().map((x) => [x.account, x.end.how])).toEqual([['b', 'killed']]);
    r.fail('Raid server fault');
    const made = r.takeResults();
    expect(made.map((x) => [x.account, x.end.how]).sort()).toEqual([
      ['a', 'fault'],
      ['c', 'fault'],
    ]);
    expect(made.find((x) => x.account === 'a')!.end.gear).toEqual(gear);
    // Everyone is out, the raid stops, and failing again makes nothing more.
    expect(r.out('a')).toBe(true);
    expect(r.anyoneIn).toBe(false);
    r.fail('again');
    expect(r.takeResults()).toEqual([]);
  });

  it('carries on from a checkpoint after a reset, each player sent a whole new view', () => {
    const r = raid();
    enter(r, 'a');
    enter(r, 'b');
    const w = r.begin();
    const a = w.get('a')!.you;
    for (let i = 1; i <= 20; i++) {
      r.receive('a', { t: 'input', i: [input(i, { moveY: 1 })] });
      r.tick();
    }
    const saved = JSON.parse(JSON.stringify(r.checkpoint())) as RaidCheckpoint;
    const was = r.sim.entities.find((e) => e.id === a)!;
    const back = RaidLoop.restore(content, map, new Uint8Array(0), saved);
    expect(back.sim.tick).toBe(r.sim.tick);
    // No one is connected yet, but both are in their grace.
    expect(back.anyoneIn).toBe(true);
    expect(back.tick().size).toBe(0);
    const again = back.connection('a', true)!;
    expect(again.you).toBe(a);
    let copy = JSON.parse(JSON.stringify(again.state)) as SimState;
    const me = back.sim.entities.find((e) => e.id === a)!;
    expect(me.x).toBeCloseTo(was.x);
    // An input it had taken before the reset is not taken again; a new one is.
    back.receive('a', { t: 'input', i: [input(20, { moveY: 1 }), input(21, { moveY: 1 })] });
    let last = 0;
    for (let i = 0; i < 4; i++) {
      const t = back.tick().get('a')!;
      if (t.p) copy = apply(copy, t.p) as SimState;
      last = t.a;
    }
    expect(last).toBe(21);
    const mine = (copy.entities as { id: number; z: number }[]).find((e) => e.id === a)!;
    expect(mine.z).toBeCloseTo(me.z);
    expect(back.missed).toEqual([]);
  });

  it('gives characters carried on from a checkpoint the shape new ones have', () => {
    const r = raid();
    enter(r, 'a');
    r.begin();
    r.tick();
    const saved = JSON.parse(JSON.stringify(r.checkpoint())) as RaidCheckpoint;
    const back = RaidLoop.restore(content, map, new Uint8Array(0), saved);
    const fresh = new Set(Object.keys(r.sim.entities[0]!));
    expect(new Set(Object.keys(back.sim.entities[0]!))).toEqual(fresh);
    // And its spread keeps the secret it had.
    expect(back.sim.shotKey).toEqual(r.sim.shotKey);
  });

  it('takes inputs from a reloaded page, whose seeds count from 1 again', () => {
    const r = raid();
    enter(r, 'a');
    const a = r.begin().get('a')!.you;
    for (let i = 1; i <= 200; i++) {
      r.receive('a', { t: 'input', i: [input(i)] });
      r.tick();
    }
    r.connection('a', false);
    r.tick();
    r.connection('a', true);
    const me = r.sim.entities.find((e) => e.id === a)!;
    const from = me.z;
    let last = 0;
    for (let i = 1; i <= 10; i++) {
      r.receive('a', { t: 'input', i: [input(i, { moveY: 1 })] });
      last = r.tick().get('a')!.a;
    }
    expect(me.z).not.toBeCloseTo(from);
    expect(last).toBeLessThanOrEqual(10);
  });
});

describe('what the raid server takes from a player (C16)', () => {
  type Inside = {
    seats: Map<string, { newest: number }>;
    inputs: Record<number, PlayerInput>;
  };
  const inside = (r: RaidLoop) => r as unknown as Inside;
  const begun = () => {
    const r = raid();
    enter(r, 'a');
    const you = r.begin().get('a')!.you;
    const me = r.sim.entities.find((e) => e.id === you)!;
    return { r, you, me };
  };

  it("counts a player killed outside the killer's party, not one in it, for the rankings", () => {
    const r = raid();
    enter(r, 'a', 'party');
    enter(r, 'b', 'party');
    enter(r, 'c', 'solo');
    const w = r.begin();
    const [a, b, c] = ['a', 'b', 'c'].map((n) => w.get(n)!.you);
    r.sim.events = [
      { type: 'death', target: b!, by: a! },
      { type: 'death', target: c!, by: a! },
    ] as typeof r.sim.events;
    (r as unknown as { count(): void }).count();
    const seat = (r as unknown as { seats: Map<string, { tally: Tally }> }).seats.get('a')!;
    expect([seat.tally.kills, seat.tally.players]).toEqual([2, 1]);
  });

  it("keeps a killed player's killing blow with their result: the shot, else where the killer was", () => {
    const r = raid();
    enter(r, 'a');
    enter(r, 'b');
    enter(r, 'c');
    const w = r.begin();
    const [a, b, c] = ['a', 'b', 'c'].map((n) => w.get(n)!.you);
    const shot = { fromX: 1, fromY: 2, fromZ: 3, toX: 4, toY: 5, toZ: 6, loudness: 0, pellet: 0 };
    r.sim.events = [
      // A miss first: the blow is the shot that struck them.
      { type: 'shot', by: a!, ...shot, toX: 9, hit: 'world', target: 0 },
      { type: 'shot', by: a!, ...shot, hit: 'character', target: b! },
      { type: 'death', target: b!, by: a! },
      { type: 'death', target: c!, by: a! },
    ] as typeof r.sim.events;
    (r as unknown as { count(): void }).count();
    const ends = new Map(r.takeResults().map((x) => [x.account, x.end]));
    expect(ends.get('b')!.death).toEqual({ by: 'player', from: [1, 2, 3], to: [4, 5, 6] });
    const killer = r.sim.entities.find((x) => x.id === a)!;
    expect(ends.get('c')!.death).toEqual({
      by: 'player',
      from: [eyeX(killer), eyeHeight(killer), eyeZ(killer)],
    });
  });

  it('gives a death no one dealt no killing blow', () => {
    const r = raid();
    enter(r, 'a');
    const w = r.begin();
    r.sim.events = [{ type: 'death', target: w.get('a')!.you, by: 0 }] as typeof r.sim.events;
    (r as unknown as { count(): void }).count();
    const [end] = r.takeResults();
    expect(end!.end.detail).toBe(NO_KILLER);
    expect(end!.end.death).toBeUndefined();
  });

  it('makes each result once, from its own sim, as players die, run out of time or are gone too long', () => {
    const r = new RaidLoop(content, map, new Uint8Array(0), 1, 7);
    enter(r, 'a');
    enter(r, 'b');
    enter(r, 'c');
    r.begin();
    r.receive('a', { t: 'giveUp' });
    r.connection('c', false);
    r.tick();
    const first = r.takeResults();
    expect(first.map((x) => [x.account, x.raid, x.end.how, x.end.detail])).toEqual([
      ['a', 'raid-a', 'killed', 'Gave up'],
    ]);
    expect(first[0]!.end.gear).toBeTruthy();
    for (let i = 0; i < 40; i++) r.tick();
    const rest = r.takeResults();
    expect(rest.map((x) => [x.account, x.end.how, x.end.detail])).toEqual([
      ['b', 'mia', 'Time ran out'],
      ['c', 'mia', 'Lost connection'],
    ]);
    for (let i = 0; i < GRACE_TICKS + 5; i++) r.tick();
    expect(r.takeResults()).toEqual([]);
  });

  it('keeps a result made after the checkpoint it carries on from: that player stays out', () => {
    const r = raid();
    enter(r, 'a');
    r.begin();
    const saved = JSON.parse(JSON.stringify(r.checkpoint())) as RaidCheckpoint;
    r.receive('a', { t: 'giveUp' });
    r.tick();
    expect(r.takeResults()).toHaveLength(1);
    const back = RaidLoop.restore(content, map, new Uint8Array(0), saved);
    back.settled('a');
    expect(back.out('a')).toBe(true);
    for (let i = 0; i < GRACE_TICKS + 5; i++) back.tick();
    expect(back.takeResults()).toEqual([]);
  });

  it('checks each field of an input, and turns no faster than a flick', () => {
    const { r, you, me } = begun();
    r.receive('a', {
      t: 'input',
      i: [
        {
          ...input(1, { moveX: 5 }),
          yaw: Number.NaN,
          inventory: [
            { type: 'move', from: { owner: { kind: 'nope' } } },
            { type: 'unload', gun: { owner: { kind: 'self' }, slot: 'primary1', item: 'rifle' } },
          ],
          cheat: true,
        } as unknown as PlayerInput,
      ],
    });
    r.tick();
    const taken = inside(r).inputs[you]!;
    expect(taken.moveX).toBe(1);
    expect(Number.isFinite(me.yaw)).toBe(true);
    expect(taken.inventory).toEqual([
      { type: 'unload', gun: { owner: { kind: 'self' }, slot: 'primary1', item: 'rifle' } },
    ]);
    expect('cheat' in taken).toBe(false);
    r.receive('a', { t: 'input', i: [input(2, { yaw: me.yaw + Math.PI * 0.9 })] });
    r.tick();
    expect(me.yaw).toBeCloseTo(Math.PI / 2);
  });

  it('takes no more inputs than the ticks allow', () => {
    const { r } = begun();
    const seat = inside(r).seats.get('a')!;
    for (let n = 1; n <= 40; n++) r.receive('a', { t: 'input', i: [input(n)] });
    expect(seat.newest).toBe(30);
    r.tick();
    r.receive('a', { t: 'input', i: [input(31)] });
    expect(seat.newest).toBe(31);
    r.receive('a', { t: 'input', i: [input(32)] });
    expect(seat.newest).toBe(31);
  });

  it('skips over inputs that never came, and never locks a player out after a stall', () => {
    const { r, me } = begun();
    const seat = inside(r).seats.get('a')! as unknown as {
      newest: number;
      net: { dropped: number };
    };
    let seed = 0;
    // Each message carries the last four, as the phone sends them.
    const send = () => {
      seed++;
      const i = [];
      for (let k = Math.max(1, seed - 3); k <= seed; k++) i.push(input(k, { moveY: 1 }));
      r.receive('a', { t: 'input', i });
    };
    for (let t = 0; t < 30; t++) {
      send();
      r.tick();
    }
    // A stall: a second of the phone's messages never reach the server (a dead socket).
    seed += 30;
    r.tick();
    const z = me.z;
    for (let t = 0; t < 60; t++) {
      send();
      r.tick();
    }
    // Back on its inputs, moving again, and the ones lost counted once each: 31-57, as the
    // first message after carries 58-61.
    expect(seat.newest).toBe(seed);
    expect(Math.abs(me.z - z)).toBeGreaterThan(3);
    expect(seat.net.dropped).toBe(27);
  });

  it("takes a seed no further ahead than the ticks since, so a phone can't pick its rolls", () => {
    const { r } = begun();
    const seat = inside(r).seats.get('a')! as unknown as { newest: number; used: number };
    for (let n = 1; n <= 10; n++) {
      r.receive('a', { t: 'input', i: [input(n)] });
      r.tick();
    }
    // Far ahead: refused, and the one that follows on is still taken.
    r.receive('a', { t: 'input', i: [input(5000)] });
    expect(seat.newest).toBe(10);
    r.receive('a', { t: 'input', i: [input(11)] });
    expect(seat.newest).toBe(11);
    r.tick();
    // What a stall saves up is spent by skipping: a second ahead once, not twice.
    r.receive('a', { t: 'input', i: [input(41)] });
    expect(seat.newest).toBe(41);
    r.tick();
    r.receive('a', { t: 'input', i: [input(71)] });
    expect(seat.newest).toBe(41);
    // Not a seed at all: nothing is counted from it.
    r.receive('a', { t: 'input', i: [input(42.5), input(2 ** 40)] });
    expect(seat.newest).toBe(41);
    // Refused for a second with nothing used, the count starts again from what comes.
    for (let t = 0; t < 31; t++) r.tick();
    r.receive('a', { t: 'input', i: [input(9000)] });
    expect(seat.newest).toBe(9000);
    r.tick();
    expect(seat.used).toBe(9000);
  });

  it('holds a player in the air only briefly: then they fall, with the trigger let go', () => {
    const { r, me, you } = begun();
    let seed = 0;
    const send = (over: Partial<PlayerInput> = {}) =>
      r.receive('a', { t: 'input', i: [input(++seed, over)] });
    for (let t = 0; t < 5; t++) {
      send();
      r.tick();
    }
    const ground = me.y;
    send({ jump: true, fire: true });
    r.tick();
    for (let t = 0; t < 3 && me.mode === 'air' && me.vy > 0; t++) {
      send({ fire: true });
      r.tick();
    }
    expect(me.mode).toBe('air');
    // Their inputs stop: held where they are for a few ticks, still on the trigger.
    const y = me.y;
    for (let t = 0; t < 5; t++) r.tick();
    expect(me.y).toBe(y);
    expect(inside(r).inputs[you]!.fire).toBe(true);
    // Then moving again and not firing, well before the hold on the ground would end.
    r.tick();
    expect(inside(r).inputs[you]!.fire).toBe(false);
    expect(me.y).not.toBe(y);
    for (let t = 0; t < 60 && me.mode === 'air'; t++) r.tick();
    expect(me.mode).toBe('ground');
    expect(me.y).toBeCloseTo(ground, 3);
  });

  it("doesn't walk a dead player's body off on inputs that come after", () => {
    const { r, me } = begun();
    for (let n = 1; n <= 5; n++) {
      r.receive('a', { t: 'input', i: [input(n)] });
      r.tick();
    }
    r.receive('a', { t: 'giveUp' });
    r.tick();
    expect(me.health.dead).toBe(true);
    const { x, z, yaw } = me;
    // Bunched, as after a stall: each but the last would move them before the step.
    for (let t = 0; t < 10; t++) {
      const n = 6 + t * 3;
      const i = [n, n + 1, n + 2].map((k) => input(k, { moveY: 1, yaw: 1 }));
      r.receive('a', { t: 'input', i });
      r.tick();
    }
    expect([me.x, me.z, me.yaw]).toEqual([x, z, yaw]);
  });

  it('marks when a stall began and how long it ran, kept in the result even mid-stall', () => {
    const { r } = begun();
    let seed = 0;
    const send = () => {
      seed++;
      const i = [];
      for (let k = Math.max(1, seed - 3); k <= seed; k++) i.push(input(k, { moveY: 1 }));
      r.receive('a', { t: 'input', i });
    };
    for (let t = 0; t < 30; t++) {
      send();
      r.tick();
    }
    // Everyday jitter (a tick with no input) isn't marked.
    r.tick();
    send();
    r.tick();
    // A stall of 20 ticks: its 20 inputs never come, and the next message carries 3 of them.
    const began = r.sim.tick;
    for (let t = 0; t < 20; t++) r.tick();
    seed += 20;
    for (let t = 0; t < 10; t++) {
      send();
      r.tick();
    }
    // Then another stall, and dying in it.
    const second = r.sim.tick;
    for (let t = 0; t < 8; t++) r.tick();
    r.receive('a', { t: 'giveUp' });
    r.tick();
    const [result] = r.takeResults();
    const [first, last, ...more] = result!.end.net!.marks!;
    expect(first).toEqual({ at: began, kind: 'stall', ticks: 20, amount: 17 });
    // From when the inputs it had waiting ran out, to the death.
    expect(last).toMatchObject({ kind: 'stall', amount: 0 });
    expect(last!.at).toBeGreaterThanOrEqual(second);
    expect(last!.at + last!.ticks).toBe(r.sim.tick);
    expect(more).toEqual([]);
  });

  it("judges a shot no further back than the player's usual delay", () => {
    const { r, you } = begun();
    for (let n = 1; n <= 40; n++) {
      r.receive('a', { t: 'input', i: [input(n, { seen: Math.max(0, r.sim.tick - 2) })] });
      r.tick();
    }
    const now = r.sim.tick;
    r.receive('a', { t: 'input', i: [input(41, { fire: true, seen: now - 14 })] });
    r.tick();
    // The median delay is 2 ticks, and 4 more are allowed (it claimed 14).
    expect(now - inside(r).inputs[you]!.seen!).toBe(2 + 4);
  });

  it('says how hurt a player was who got out alive, and nothing of a dead one', () => {
    const { r, me } = begun();
    me.health.hp[CHEST] = 40.12;
    me.health.hp[LEFT_LEG] = 0;
    me.health.hp[RIGHT_LEG] = 0.01;
    me.health.bleeding[STOMACH] = true;
    const alive = raidResult(r.sim, me, 'extracted', '', newTally(), new Map(), '');
    expect(alive.body!.hp[CHEST]).toBe(40.2);
    expect(alive.body!.hp[LEFT_LEG]).toBe(0);
    expect(alive.body!.hp[RIGHT_LEG]).toBe(0.1);
    expect(alive.body!.bleeding[STOMACH]).toBe(true);
    // Its own copy: the sim goes on.
    expect(alive.body!.bleeding).not.toBe(me.health.bleeding);
    r.receive('a', { t: 'giveUp' });
    r.tick();
    expect(r.takeResults()[0]!.end.body).toBeUndefined();
  });

  it("keeps each shot as it was judged, for the player's result", () => {
    const { r, me } = begun();
    me.gear.primary1 = createWeapon(items, 'rifle', [], 'round');
    for (let n = 1; n <= 40; n++) {
      r.receive('a', { t: 'input', i: [input(n, { seen: Math.max(0, r.sim.tick - 2) })] });
      r.tick();
    }
    const now = r.sim.tick;
    r.receive('a', { t: 'input', i: [input(41, { fire: true, seen: now - 14 })] });
    r.tick();
    // A stall: the trigger is held on from that input.
    for (let t = 0; t < 10; t++) r.tick();
    r.receive('a', { t: 'giveUp' });
    r.tick();
    const { shots } = r.takeResults()[0]!.end;
    expect(shots!.fired).toBeGreaterThan(1);
    expect(shots!.last.length).toBe(shots!.fired);
    expect(shots!.hit).toBe(shots!.last.filter((m) => m.hit === 'character').length);
    // The first claimed 14 ticks back and was judged 6 back (the test above); the rest
    // came with no new input.
    expect(shots!.last[0]).toMatchObject({ at: now + 1, back: 6, asked: 14 });
    expect(shots!.last[0]!.stale).toBeUndefined();
    expect(shots!.capped).toBeGreaterThanOrEqual(1);
    expect(shots!.stale).toBe(shots!.fired - 1);
    expect(shots!.last[1]!.stale).toBe(true);
  });
});

describe('spreadSpawn', () => {
  // Eight spawns in a row, 10 m apart.
  const row = Array.from({ length: 8 }, (_, i) => ({ id: i, x: i * 10, z: 0 }));

  it('puts the next group in the far half from those already placed, never the near half', () => {
    const rng = createRng(7);
    const seen = new Set<number>();
    for (let k = 0; k < 200; k++) {
      const s = spreadSpawn(rng, row.slice(1), [row[0]!]);
      expect(s.x).toBeGreaterThanOrEqual(40);
      seen.add(s.id);
    }
    // Still a choice: any of the far half can come up.
    expect([...seen].sort()).toEqual([4, 5, 6, 7]);
  });

  it('measures from the nearest spawn taken', () => {
    const rng = createRng(3);
    const free = row.filter((s) => s.id !== 0 && s.id !== 7);
    // Taken at both ends: the middle is farthest from both.
    for (let k = 0; k < 100; k++)
      expect([2, 3, 4, 5]).toContain(spreadSpawn(rng, free, [row[0]!, row[7]!]).id);
  });
});

describe('nameDeaths', () => {
  const nameOf = (id: number) => ({ 1: 'ana', 2: 'bob' })[id];
  const events = [
    { type: 'death' as const, target: 1, by: 2 },
    { type: 'death' as const, target: 3, by: 1 },
    { type: 'death' as const, target: 1, by: 0 },
  ];

  it('names the other player on a death you are in, and nothing else', () => {
    expect(nameDeaths(events, 1, nameOf)).toEqual([
      { type: 'death', target: 1, by: 2, name: 'bob' },
      // Killed an AI: no name to give.
      { type: 'death', target: 3, by: 1 },
      { type: 'death', target: 1, by: 0 },
    ]);
    // Bob killed ana: he learns her name. A third player who saw it learns nobody's.
    expect(nameDeaths(events, 2, nameOf)[0]).toEqual({
      type: 'death',
      target: 1,
      by: 2,
      name: 'ana',
    });
    expect(nameDeaths(events, 9, nameOf)).toEqual(events);
  });
});
