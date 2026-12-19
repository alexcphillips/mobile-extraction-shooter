import { describe, expect, it } from 'vitest';
import { TICK_RATE } from '../tick';
import { CollisionWorld, type BoxDef } from '../world/collision-world';
import { createGrid, placeAt } from '../inventory/grid';
import { createItem } from './create-item';
import { equip, heldWeapon, stow } from './gear';
import { ARMOR, CHEST, HEAD, HEALTH, LEFT_ARM, createArmor, dealDamage } from './health';
import type { InventoryAction } from './looting';
import { quickChoices, quickRepairs, treatments } from './meds';
import { MOVEMENT } from './movement';
import {
  createState,
  eyeHeight,
  spawnCharacter,
  type Character,
  type PlayerInput,
  type SimEvent,
  type SimState,
} from './state';
import { step } from './step';
import { TEST_ITEMS as items } from './test-items';
import { giveWeapon } from './weapons';

function makeWorld(boxes: BoxDef[] = []): CollisionWorld {
  return new CollisionWorld({
    terrain: {
      minX: -20,
      minZ: -20,
      cellSize: 2,
      cols: 20,
      rows: 20,
      heights: Array(21 * 21).fill(0),
    },
    boxes,
    ramps: [],
    ladders: [],
  });
}

function input(parts: Partial<PlayerInput> = {}): PlayerInput {
  return {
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
    ...parts,
  };
}

/**
 * A player at the origin facing −z with a rifle, a pistol (in hand), the knife, and a
 * backpack; and a target standing at (tx, tz) with its back to it.
 */
function setup(tx = 0, tz = -1, boxes: BoxDef[] = []) {
  const world = makeWorld(boxes);
  const state = createState(3);
  const player = spawnCharacter(state, world, 0, 0);
  const target = spawnCharacter(state, world, tx, tz);
  giveWeapon(player, items, 'rifle', [], 'round');
  giveWeapon(player, items, 'pistol', [], 'round');
  equip(player, items, 'knife', createItem(items, 'knife'));
  equip(player, items, 'backpack', createItem(items, 'backpack'));
  stow(player, items, { item: 'round', count: 100 });
  const events: SimEvent[] = [];
  /** Steps for a while with one input each tick (a press is sent on the first tick only). */
  const run = (seconds: number, inp: PlayerInput = input()): void => {
    const first = { ...inp };
    const rest = { ...inp, draw: null, use: null };
    for (let i = 0; i < Math.round(seconds * TICK_RATE); i++) {
      step(state, world, items, { [player.id]: i === 0 ? first : rest });
      events.push(...state.events);
    }
  };
  return { world, state, player, target, events, run };
}

/** The look from c's eye to a point. */
function lookAt(c: Character, x: number, y: number, z: number): Partial<PlayerInput> {
  const dx = x - c.x;
  const dz = z - c.z;
  return {
    yaw: Math.atan2(-dx, -dz),
    pitch: Math.atan2(y - eyeHeight(c), Math.hypot(dx, dz)),
  };
}

const count = (events: SimEvent[], type: SimEvent['type']): number =>
  events.filter((e) => e.type === type).length;

describe('switching hands', () => {
  it('takes the draw time before a gun fires or aims', () => {
    const s = setup(0, -10);
    s.run(0.3, input({ draw: 'primary1', fire: true, aim: true, pitch: 1 }));
    expect(heldWeapon(s.player)?.item).toBe('rifle');
    expect(count(s.events, 'shot')).toBe(0);
    expect(s.player.aim).toBe(0);
    // The rifle draws in 0.5 s.
    s.run(0.4, input({ fire: true, aim: true, pitch: 1 }));
    expect(count(s.events, 'shot')).toBeGreaterThan(0);
    expect(s.player.aim).toBeGreaterThan(0);
  });

  it('runs a little faster with the knife out', () => {
    const s = setup(5, 5);
    s.run(1, input({ draw: 'knife' }));
    const z0 = s.player.z;
    s.run(1, input({ moveY: 1 }));
    expect(z0 - s.player.z).toBeCloseTo(MOVEMENT.walkSpeed * MOVEMENT.knifeSpeed, 1);
  });
});

describe('the knife', () => {
  it('hits the zone under the crosshair within reach, through armor, at its pace', () => {
    const s = setup();
    s.target.gear.bodyArmor = createArmor(items, 'vest');
    const chest = lookAt(s.player, 0, 1.3, -1);
    s.run(0.25, input({ draw: 'knife', ...chest }));
    expect(s.player.gear.hand).toBe('knife');
    // Drawn in 0.2 s; then 1 s of swinging is 2 swings at 0.5 s each (the first at once).
    s.run(1, input({ fire: true, ...chest }));
    expect(count(s.events, 'swing')).toBe(2);
    const hits = s.events.filter((e) => e.type === 'damage');
    expect(hits).toHaveLength(2);
    expect(hits[0]).toMatchObject({ zone: CHEST, cause: 'melee', by: s.player.id });
    // The level 4 vest stops the level 1 knife outright (no blunt damage), and wears a little.
    expect(s.target.health.hp[CHEST]).toBe(HEALTH.maxHp[CHEST]);
    expect(s.target.gear.bodyArmor?.durability).toBeCloseTo(50 - 2 * 5 * ARMOR.wear[3]);
    expect(hits[0]!.type === 'damage' && hits[0]!.amount).toBe(0);
  });

  it("misses beyond its reach and through walls, but forgives an aim that's a little off", () => {
    const far = setup(0, -2.4);
    far.run(0.25, input({ draw: 'knife' }));
    far.run(0.1, input({ fire: true, ...lookAt(far.player, 0, 1.3, -2.4) }));
    expect(far.events.find((e) => e.type === 'swing')).toMatchObject({ hit: 'none' });
    expect(count(far.events, 'damage')).toBe(0);

    const wall = setup(0, -1.3, [{ x: 0, y: 0, z: -0.75, hx: 1, hy: 2, hz: 0.05, yaw: 0 }]);
    wall.run(0.25, input({ draw: 'knife' }));
    wall.run(0.1, input({ fire: true, ...lookAt(wall.player, 0, 1.3, -1.3) }));
    expect(wall.events.find((e) => e.type === 'swing')).toMatchObject({ hit: 'world' });
    expect(count(wall.events, 'damage')).toBe(0);

    // Aimed 16° beside the target 1.4 m away, which a single ray would miss by 0.4 m, but
    // within the fan.
    const off = setup(0, -1.4);
    off.run(0.25, input({ draw: 'knife' }));
    const look = lookAt(off.player, 0, 1.3, -1.4);
    off.run(0.1, input({ fire: true, ...look, yaw: look.yaw! + 16 * (Math.PI / 180) }));
    expect(off.events.find((e) => e.type === 'swing')).toMatchObject({ hit: 'character' });
  });
});

describe('using meds', () => {
  function bleeding(): ReturnType<typeof setup> {
    const s = setup(5, 5);
    stow(s.player, items, createItem(items, 'bandage'));
    s.player.health.bleeding[LEFT_ARM] = true;
    return s;
  }
  const bandages = (c: Character): number =>
    c.gear.pockets.items.filter((gi) => gi.item.item === 'bandage').length;

  it('takes its use time, with slow walking meanwhile, then is used up', () => {
    const s = bleeding();
    const use = treatments(s.player, items)[0]!;
    s.run(1.9, input({ use, moveY: 1 }));
    expect(s.player.using).not.toBeNull();
    expect(Math.hypot(s.player.vx, s.player.vz)).toBeCloseTo(MOVEMENT.useSpeed);
    expect(s.player.health.bleeding[LEFT_ARM]).toBe(true);
    s.run(0.2);
    expect(s.player.using).toBeNull();
    expect(s.player.health.bleeding[LEFT_ARM]).toBe(false);
    expect(bandages(s.player)).toBe(0);
  });

  it('with the infinite consumables cheat, works but is never used up', () => {
    const s = bleeding();
    s.player.admin = {
      infiniteHealth: false,
      infiniteAmmo: false,
      peaceful: false,
      infiniteConsumables: true,
    };
    s.run(2.1, input({ use: treatments(s.player, items)[0]! }));
    expect(s.player.health.bleeding[LEFT_ARM]).toBe(false);
    expect(bandages(s.player)).toBe(1);
  });

  it('stops when firing, reloading or switching, and nothing is used', () => {
    const stops: Partial<PlayerInput>[] = [
      { fire: true, pitch: 1 },
      { reload: true },
      { draw: 'knife' },
    ];
    for (const stop of stops) {
      const s = bleeding();
      s.run(1, input({ use: treatments(s.player, items)[0]! }));
      expect(s.player.using).not.toBeNull();
      s.run(1 / TICK_RATE, input(stop));
      s.run(2);
      expect(s.player.using).toBeNull();
      expect(s.player.health.bleeding[LEFT_ARM]).toBe(true);
      expect(bandages(s.player)).toBe(1);
    }
  });

  it('goes on while moving or sprinting, at walking pace at most', () => {
    const s = bleeding();
    s.run(1, input({ use: treatments(s.player, items)[0]! }));
    s.run(0.5, input({ sprint: true, moveY: 1 }));
    expect(s.player.using).not.toBeNull();
    expect(Math.hypot(s.player.vx, s.player.vz)).toBeLessThanOrEqual(MOVEMENT.useSpeed + 1e-6);
    s.run(1, input({ sprint: true, moveY: 1 }));
    expect(s.player.health.bleeding[LEFT_ARM]).toBe(false);
  });

  it('keeps the gun lowered, and a press to cancel stops it', () => {
    const s = bleeding();
    s.run(1, input({ use: treatments(s.player, items)[0]!, aim: true }));
    expect(s.player.aim).toBe(0);
    s.run(1 / TICK_RATE, input({ use: 'cancel' }));
    expect(s.player.using).toBeNull();
  });

  it('ignores a stale press, and finds the med if it moved while in use', () => {
    const s = bleeding();
    const use = treatments(s.player, items)[0]!;
    s.run(0.1, input({ use: { ...use, item: 'medkit' } }));
    expect(s.player.using).toBeNull();
    s.run(1, input({ use }));
    // Something else goes in front of it in the pockets list.
    s.player.gear.pockets.items.unshift(s.player.gear.pockets.items.pop()!);
    s.run(1.2);
    expect(s.player.health.bleeding[LEFT_ARM]).toBe(false);
    expect(bandages(s.player)).toBe(0);
  });

  it('carries on identically after a JSON save and restore mid-use and mid-draw', () => {
    const a = bleeding();
    a.run(0.1, input({ draw: 'primary1' }));
    a.run(0.1, input({ use: treatments(a.player, items)[0]! }));
    const b: { state: SimState } = { state: JSON.parse(JSON.stringify(a.state)) as SimState };
    const world = a.world;
    for (let i = 0; i < 2 * TICK_RATE; i++) {
      step(a.state, world, items, { [a.player.id]: input() });
      step(b.state, world, items, { [a.player.id]: input() });
    }
    expect(b.state).toEqual(a.state);
  });
});

describe('repairing armor in a raid', () => {
  /** setup() wearing a vest worn down to 10, with a repair kit (50 points) carried. */
  function worn() {
    const s = setup(5, 5);
    const vest = createArmor(items, 'vest');
    vest.durability = 10;
    equip(s.player, items, 'bodyArmor', vest);
    // In a rig: the kit is 2×1, too big for the pockets' 1×1 slots.
    equip(s.player, items, 'rig', createItem(items, 'rig'));
    stow(s.player, items, createItem(items, 'repair-kit'));
    const rig = s.player.gear.rig!.grid;
    const repair = (): InventoryAction => ({
      type: 'repair',
      kit: {
        owner: { kind: 'self' },
        grid: 'rig',
        index: rig.items.findIndex((gi) => gi.item.item === 'repair-kit'),
        item: 'repair-kit',
      },
      armor: { owner: { kind: 'self' }, slot: 'bodyArmor', item: 'vest' },
    });
    const kit = () => rig.items.find((gi) => gi.item.item === 'repair-kit')?.item;
    return { ...s, vest, repair, kit };
  }

  it("takes the kit's use time, then mends up to full; a spent kit is gone", () => {
    const s = worn();
    s.run(1 / TICK_RATE, input({ inventory: [s.repair()] }));
    expect(s.player.using).toMatchObject({ item: 'repair-kit' });
    s.run(4.9);
    expect(s.vest.durability).toBe(10);
    s.run(0.2);
    expect(s.player.using).toBeNull();
    expect(s.vest.durability).toBe(50);
    expect(s.kit()?.left).toBe(10);
    // Worn again: the last 10 points, and the kit is used up.
    s.vest.durability = 30;
    s.run(1 / TICK_RATE, input({ inventory: [s.repair()] }));
    s.run(5.1);
    expect(s.vest.durability).toBe(40);
    expect(s.kit()).toBeUndefined();
  });

  it('with the infinite consumables cheat, mends but keeps all its points', () => {
    const s = worn();
    s.player.admin = {
      infiniteHealth: false,
      infiniteAmmo: false,
      peaceful: false,
      infiniteConsumables: true,
    };
    s.run(1 / TICK_RATE, input({ inventory: [s.repair()] }));
    s.run(5.1);
    expect(s.vest.durability).toBe(50);
    expect(s.kit()?.left).toBe(50);
  });

  it("mends a body's armor, worn or in its bags, and a crate's, in the kit's time", () => {
    const s = worn();
    // A dead scav beside you: body armor on it and a worn vest in its backpack.
    s.target.x = 0;
    s.target.z = -1;
    // Worn body armor (ID-13: the vest kit mends body armor, not helmets).
    const onBody = createArmor(items, 'plate');
    onBody.durability = 80;
    equip(s.target, items, 'bodyArmor', onBody);
    equip(s.target, items, 'backpack', createItem(items, 'backpack'));
    const vest = createArmor(items, 'vest');
    vest.durability = 40;
    placeAt(items, s.target.gear.backpack!.grid, vest, 0, 0, false);
    dealDamage(s.state, s.target, HEAD, 1000, 0);
    const body = { kind: 'body', id: s.target.id } as const;
    const on = (armor: Extract<InventoryAction, { type: 'repair' }>['armor']) => ({
      ...(s.repair() as Extract<InventoryAction, { type: 'repair' }>),
      armor,
    });
    s.run(
      1 / TICK_RATE,
      input({ inventory: [on({ owner: body, slot: 'bodyArmor', item: 'plate' })] }),
    );
    s.run(4.9);
    expect(onBody.durability).toBe(80);
    s.run(0.2);
    expect(onBody.durability).toBe(100);
    expect(s.kit()?.left).toBe(30);
    const inBag = { owner: body, grid: 'backpack', index: 0, item: 'vest' } as const;
    s.run(1 / TICK_RATE, input({ inventory: [on(inBag)] }));
    s.run(5.1);
    expect(vest.durability).toBe(50);
    expect(s.kit()?.left).toBe(20);

    // A crate's, likewise.
    const crate = { id: 'crate', def: 'crate', x: 0, y: 0, z: 1, grid: createGrid(4, 4, true) };
    s.state.loot.push(crate);
    const stored = createArmor(items, 'vest');
    stored.durability = 45;
    placeAt(items, crate.grid, stored, 0, 0, false);
    const box = { kind: 'container', id: 'crate' } as const;
    s.run(
      1 / TICK_RATE,
      input({ inventory: [on({ owner: box, grid: 'loot', index: 0, item: 'vest' })] }),
    );
    s.run(5.1);
    expect(stored.durability).toBe(50);
    expect(s.kit()?.left).toBe(15);

    // Walked out of reach before it's done: nothing is spent.
    onBody.durability = 90;
    s.run(
      1 / TICK_RATE,
      input({ inventory: [on({ owner: body, slot: 'bodyArmor', item: 'plate' })] }),
    );
    expect(s.player.using).not.toBeNull();
    s.player.x = 10;
    s.run(5.1);
    expect(onBody.durability).toBe(90);
    expect(s.kit()?.left).toBe(15);
  });

  it("mends a helmet's fitted visor with a helmet kit, never with the vest kit (ID-13)", () => {
    const s = worn();
    const helmet = createArmor(items, 'helmet');
    const visor = createArmor(items, 'visor');
    visor.durability = 5;
    helmet.fitted = visor;
    equip(s.player, items, 'helmet', helmet);
    const onVisor = (kitId: string): InventoryAction => {
      const rig = s.player.gear.rig!.grid;
      const index = rig.items.findIndex((gi) => gi.item.item === kitId);
      return {
        type: 'repair',
        kit: { owner: { kind: 'self' }, grid: 'rig', index, item: kitId },
        armor: { owner: { kind: 'self' }, slot: 'helmet', item: 'helmet' },
        fitted: true,
      };
    };
    // The vest kit is refused: nothing starts.
    s.run(1 / TICK_RATE, input({ inventory: [onVisor('repair-kit')] }));
    expect(s.player.using).toBeNull();
    stow(s.player, items, createItem(items, 'helmet-kit'));
    s.run(1 / TICK_RATE, input({ inventory: [onVisor('helmet-kit')] }));
    s.run(5.1);
    expect(visor.durability).toBe(20);
    expect(helmet.durability).toBe(30);
  });

  it('stops when firing, and refuses full armor or a kit in the vault', () => {
    const s = worn();
    s.run(1 / TICK_RATE, input({ inventory: [s.repair()] }));
    s.run(1 / TICK_RATE, input({ fire: true, pitch: 1 }));
    s.run(6);
    expect(s.player.using).toBeNull();
    expect(s.vest.durability).toBe(10);
    // In the vault, it isn't carried.
    const vault = s.player.gear.vault!;
    vault.items.push({ x: 0, y: 0, rotated: false, item: createItem(items, 'repair-kit') });
    const fromVault: InventoryAction = {
      ...(s.repair() as Extract<InventoryAction, { type: 'repair' }>),
      kit: { owner: { kind: 'self' }, grid: 'vault', index: 0, item: 'repair-kit' },
    };
    s.run(1 / TICK_RATE, input({ inventory: [fromVault] }));
    expect(s.player.using).toBeNull();
    s.vest.durability = 50;
    s.run(1 / TICK_RATE, input({ inventory: [s.repair()] }));
    expect(s.player.using).toBeNull();
  });
});

describe('quick repair from the heal button (ID-13)', () => {
  /** A character with a rig, worn pieces damaged as given, and kits stowed in order. */
  function kitted(kits: string[], hurt: { vest?: boolean; helmet?: boolean; visor?: boolean }) {
    const s = setup(5, 5);
    equip(s.player, items, 'rig', createItem(items, 'rig'));
    equip(s.player, items, 'backpack', createItem(items, 'backpack'));
    const vest = createArmor(items, 'vest');
    if (hurt.vest) vest.durability = 10;
    equip(s.player, items, 'bodyArmor', vest);
    const helmet = createArmor(items, 'helmet');
    if (hurt.helmet) helmet.durability = 10;
    const visor = createArmor(items, 'visor');
    if (hurt.visor) visor.durability = 5;
    helmet.fitted = visor;
    equip(s.player, items, 'helmet', helmet);
    for (const k of kits) stow(s.player, items, createItem(items, k));
    return { ...s, vest, helmet, visor };
  }
  const pieces = (s: ReturnType<typeof kitted>) =>
    quickRepairs(s.player, items).map((r) => `${r.repair} ${r.item}`);

  it('offers body armor, then the helmet, then its visor, each with a kit that mends it', () => {
    const s = kitted(['repair-kit', 'helmet-kit'], { vest: true, helmet: true, visor: true });
    expect(pieces(s)).toEqual(['chest repair-kit', 'helmet helmet-kit', 'visor helmet-kit']);
    // With nothing to treat, a tap repairs: the first choice is the body armor's.
    expect(treatments(s.player, items)).toEqual([]);
    expect(quickChoices(s.player, items)[0]).toMatchObject({ repair: 'chest' });
  });

  it('a helmet kit with only the vest damaged offers nothing, nor does an empty kit', () => {
    expect(pieces(kitted(['helmet-kit'], { vest: true }))).toEqual([]);
    const s = kitted(['repair-kit'], { vest: true });
    const kit = s.player.gear.rig!.grid.items.find((g) => g.item.item === 'repair-kit')!.item;
    kit.left = 0;
    expect(pieces(s)).toEqual([]);
  });

  it('ignores a kit in the backpack', () => {
    const s = kitted([], { vest: true });
    placeAt(items, s.player.gear.backpack!.grid, createItem(items, 'repair-kit'), 0, 0, false);
    expect(pieces(s)).toEqual([]);
  });

  it('a tap repairs the piece in the kit time, the visor through its helmet', () => {
    const s = kitted(['helmet-kit'], { visor: true });
    const ref = quickRepairs(s.player, items)[0]!;
    s.run(1 / TICK_RATE, input({ use: ref }));
    s.run(5.1);
    expect(s.visor.durability).toBe(20);
    expect(quickRepairs(s.player, items)).toEqual([]);
  });
});
