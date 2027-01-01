import { describe, expect, it } from 'vitest';
import { addItem, createGrid } from '../inventory/grid';
import { createItem } from '../sim/create-item';
import { equip, heldWeapon } from '../sim/gear';
import { giveWeapon } from '../sim/weapons';
import type { LootContainer } from '../sim/looting';
import { createState, spawnCharacter, type PlayerInput, type SimState } from '../sim/state';
import { step } from '../sim/step';
import { TEST_ITEMS as items } from '../sim/test-items';
import { CollisionWorld, type BoxDef } from '../world/collision-world';
import { RaidSync } from './raid-sync';
import { apply } from './sync';
import { VIEW, noiseCell } from './view';
import { isHiddenItem } from '../content/items';
import { SEARCH } from '../sim/search';
import { TICK_RATE } from '../tick';

/** A wall along x at z = 5, 3 m high, from x = −20 to 20. */
const wall: BoxDef = { x: 0, y: 1.5, z: 5, hx: 20, hy: 1.5, hz: 0.2, yaw: 0 };
const world = new CollisionWorld({
  terrain: {
    minX: -40,
    minZ: -40,
    cellSize: 4,
    cols: 20,
    rows: 20,
    heights: Array(21 * 21).fill(0),
  },
  boxes: [wall],
  ramps: [],
  ladders: [],
});

const still: PlayerInput = {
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
};

/**
 * Me at the origin. Behind the wall: `hidden` standing still 10 m off, `walker` walking 20 m
 * off. In the open: `open`, with a full backpack. A crate in reach, one far away.
 */
function setup() {
  const state = createState(1);
  const me = spawnCharacter(state, world, 0, 0);
  const hidden = spawnCharacter(state, world, 0, 10);
  const walker = spawnCharacter(state, world, 15, 15);
  const open = spawnCharacter(state, world, 10, 0);
  for (const c of [hidden, open]) {
    equip(c, items, 'backpack', createItem(items, 'backpack'));
    addItem(items, c.gear.backpack!.grid, createItem(items, 'watch'));
  }
  const crate = (id: string, z: number): LootContainer => {
    const l: LootContainer = { id, def: 'crate', x: 0, y: 0, z, grid: createGrid(4, 3, true) };
    addItem(items, l.grid, createItem(items, 'helmet'));
    state.loot.push(l);
    return l;
  };
  crate('near', 1);
  crate('far', -30);
  state.raid = {
    endTick: 100_000,
    extractions: [],
    investigate: [
      { holder: me.id, marker: 'mine', x: 0, y: 0, z: 0 },
      { holder: hidden.id, marker: 'theirs', x: 0, y: 0, z: 0 },
    ] as never,
    open: { [me.id]: ['a'], [hidden.id]: ['b'] },
    wallet: { [me.id]: 5, [hidden.id]: 99_999 },
    sides: { [me.id]: 'mine', [hidden.id]: 'theirs' },
  } as never;
  const sync = new RaidSync(state, world, 150, items);
  let copy: unknown = JSON.parse(JSON.stringify(sync.join(state, me.id)));
  const events: unknown[] = [];
  /** A step with these inputs (the walker walks), then my message applied to my copy. */
  const tick = (inputs: Record<number, PlayerInput> = {}) => {
    step(state, world, items, { [walker.id]: { ...still, moveY: 1, yaw: Math.PI / 2 }, ...inputs });
    const m = sync.next(state).get(me.id)!;
    if (m.p) copy = apply(copy, JSON.parse(JSON.stringify(m.p)));
    events.push(...(JSON.parse(JSON.stringify(m.e)) as unknown[]));
    return m;
  };
  const mine = () => copy as SimState;
  const exact = () => expect(copy).toEqual(sync.expected(state, me.id));
  return { state, me, hidden, walker, open, sync, tick, mine, exact, events };
}

describe("a player's view of the raid", () => {
  it("tells a hit's HP and armor wear only to the two in it, never to those watching", () => {
    const { state, me, hidden, open, sync, tick } = setup();
    tick();
    step(state, world, items, {});
    const hit = (by: number) => ({
      type: 'damage' as const,
      target: open.id,
      by,
      zone: 1 as const,
      amount: 0,
      absorbed: 50,
      wear: 2.4,
      cause: 'shot' as const,
    });
    // I hit the one in the open; so does the one behind the wall, whose hit I only watch.
    state.events.push(hit(me.id), hit(hidden.id));
    const seen = sync
      .next(state)
      .get(me.id)!
      .e.filter((e) => e.type === 'damage');
    expect(seen).toEqual([hit(me.id), { ...hit(hidden.id), absorbed: 0, wear: 0 }]);
  });

  it('sends someone out of sight while their flashlight falls on something in view', () => {
    const { me, hidden, tick, mine, events } = setup();
    // behind the wall's end, shining past it onto the open ground on my side
    hidden.x = 22;
    giveWeapon(hidden, items, 'rifle', ['light'], 'round');
    const there = () => mine().entities.find((e) => e.id === hidden.id);
    const run = (n: number, inp: Partial<PlayerInput>) => {
      for (let i = 0; i < n; i++) tick({ [hidden.id]: { ...still, pitch: -0.15, ...inp } });
    };
    run(20, {});
    expect(there()).toBeUndefined();
    run(1, { laser: true });
    run(VIEW.recheck, {});
    expect(heldWeapon(there()!)!.lightOn).toBe(true);
    // turned away, it lights nothing I see: gone again
    run(VIEW.recheck + VIEW.grace + 1, { yaw: Math.PI });
    expect(there()).toBeUndefined();
    // too far off to hear the switch; close by I do, without being told who
    expect(events.some((e) => (e as { type: string }).type === 'click')).toBe(false);
    me.z = 3;
    hidden.x = 0;
    hidden.z = 7;
    run(1, { yaw: Math.PI, laser: true });
    expect(events.filter((e) => (e as { type: string }).type === 'click')).toMatchObject([
      { by: -1 },
    ]);
  });

  it('sends a grenade only to those who see it, and its thrower (C21)', () => {
    const { state, hidden, open, tick, mine, exact } = setup();
    const lying = (id: number, by: number, x: number, z: number) => ({
      id,
      item: 'grenade',
      by,
      x,
      y: 0.1,
      z,
      vx: 0,
      vy: 0,
      vz: 0,
      fuse: 60,
      resting: true,
    });
    // One behind the wall, by the one hidden there; one in the open, by the one in sight.
    state.grenades.push(lying(900, hidden.id, 0, 10), lying(901, open.id, 8, 2));
    tick();
    exact();
    expect(mine().grenades.map((g) => g.id)).toEqual([901]);
  });

  it("sends what they haven't found as stand-ins, and each item as it's found (C21)", () => {
    const { state, me, tick, mine, exact } = setup();
    const near = state.loot.find((l) => l.id === 'near')!;
    addItem(items, near.grid, createItem(items, 'watch'));
    (state.raid as unknown as { searches: object }).searches = {};
    const looting = { ...still, looting: 'c:near' };
    tick({ [me.id]: looting });
    exact();
    const shown = () =>
      mine()
        .loot.find((l) => l.id === 'near')!
        .grid.items.map((g) => g.item);
    // Both hidden: the right size and place, nothing of what they are.
    expect(shown().every((i) => isHiddenItem(i.item))).toBe(true);
    expect(JSON.stringify(mine().loot)).not.toMatch(/helmet|watch/);
    for (let i = 0; i < Math.ceil(SEARCH.perItem * TICK_RATE) + 1; i++) tick({ [me.id]: looting });
    exact();
    expect(shown().map((i) => i.item)).toEqual(['helmet', expect.stringMatching(/^hidden-/)]);
  });

  it('holds nothing they could not perceive, and stays exact', () => {
    const { me, hidden, walker, open, sync, tick, mine, exact } = setup();
    for (let i = 0; i < 20; i++) tick();
    exact();
    const view = mine();
    const byId = new Map(view.entities.map((e) => [e.id, e]));
    // Mine whole; the hidden one not at all.
    expect(byId.get(me.id)).toBeDefined();
    expect(byId.has(hidden.id)).toBe(false);
    // The one in the open: seen, but not what's in their bag, nor their health.
    const seen = byId.get(open.id)!;
    expect(seen.gear.backpack?.item).toBe('backpack');
    expect(seen.gear.backpack?.grid?.items).toEqual([]);
    expect(seen.health.hp).toEqual([]);
    // The walker behind the wall: heard, at a coarse place, carrying nothing that shows.
    const heard = byId.get(walker.id)!;
    expect(heard).toBeDefined();
    expect(heard.gear.primary1).toBeNull();
    const g = noiseCell(Math.hypot(walker.x - me.x, walker.z - me.z));
    expect(heard.x % g).toBe(0);
    expect(heard.z % g).toBe(0);
    // The crate in reach shows its contents; the far one doesn't.
    expect(view.loot.find((l) => l.id === 'near')!.grid.items).toHaveLength(1);
    expect(view.loot.find((l) => l.id === 'far')!.grid.items).toEqual([]);
    // My raid records only.
    expect(view.raid!.investigate.map((s) => s.marker)).toEqual(['mine']);
    expect(view.raid!.wallet).toEqual({ [me.id]: 5 });
    expect(view.raid).not.toHaveProperty('sides');
    expect(JSON.stringify(view)).not.toContain('99999');
    expect(sync.missed).toEqual([]);
  });

  it('shows someone stepping out from behind the wall, and drops them when they go back', () => {
    const { hidden, tick, mine, exact } = setup();
    tick();
    expect(mine().entities.some((e) => e.id === hidden.id)).toBe(false);
    hidden.z = -2;
    for (let i = 0; i < VIEW.recheck; i++) tick();
    exact();
    expect(mine().entities.some((e) => e.id === hidden.id)).toBe(true);
    hidden.z = 10;
    for (let i = 0; i < VIEW.grace + VIEW.recheck + 1; i++) tick();
    exact();
    expect(mine().entities.some((e) => e.id === hidden.id)).toBe(false);
  });

  it('hears a shot from behind the wall without who or exactly where', () => {
    const { state, hidden, open, tick, events } = setup();
    tick();
    state.events.length = 0;
    events.length = 0;
    // Shots from the hidden one and the one in the open, as the sim reports them.
    const shot = (by: number, x: number, z: number) => ({
      type: 'shot' as const,
      by,
      fromX: x + 0.37,
      fromY: 1.5,
      fromZ: z + 0.21,
      toX: 0,
      toY: 1,
      toZ: 0,
      hit: 'world' as const,
      target: -1,
      loudness: 100,
      pellet: 0,
      seed: 0,
    });
    const s = new RaidSync(state, world, 150, items);
    s.join(state, 1);
    state.events.push(
      shot(hidden.id, hidden.x, hidden.z) as never,
      shot(open.id, open.x, open.z) as never,
    );
    const got = s.next(state).get(1)!.e as unknown as ReturnType<typeof shot>[];
    expect(got).toHaveLength(2);
    const fromHidden = got.find((e) => e.by === -1)!;
    expect(fromHidden.hit).toBe('none');
    expect(fromHidden.fromX).not.toBe(hidden.x + 0.37);
    expect(got.find((e) => e.by === open.id)!.fromX).toBe(open.x + 0.37);
  });

  it('sends a new part of the state to nobody until the view lists it', () => {
    const { state, me } = setup();
    (state as unknown as Record<string, unknown>).secret = { where: 42 };
    const s = new RaidSync(state, world, 150, items);
    expect(JSON.stringify(s.join(state, me.id))).not.toContain('secret');
    (state as unknown as Record<string, { where: number }>).secret!.where = 43;
    expect(JSON.stringify(s.next(state).get(me.id))).not.toContain('secret');
  });

  it('never sends a sound out of its range, nor another player’s own events', () => {
    const { state, hidden } = setup();
    const s = new RaidSync(state, world, 150, items);
    s.join(state, 1);
    state.events.push(
      { type: 'glass', by: hidden.id, glass: 0, x: 0, y: 0, z: 200, loudness: 20 } as never,
      { type: 'inventory', by: hidden.id, ok: true } as never,
      { type: 'search', by: hidden.id, container: 'far' } as never,
    );
    expect(s.next(state).get(1)!.e).toEqual([]);
  });
});
