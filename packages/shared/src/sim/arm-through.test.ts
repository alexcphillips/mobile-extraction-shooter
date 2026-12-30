import { describe, expect, it } from 'vitest';
import type { AmmoDef } from '../content/items';
import { CollisionWorld } from '../world/collision-world';
import { ARM_THROUGH, CHEST, createArmor, HEALTH, type DamageEvent } from './health';
import { createCharacterHit, isArm, raycastCharacters } from './hit-zones';
import { eyeHeight } from './state';
import { createState, spawnCharacter } from './state';
import { step } from './step';
import { TEST_ITEMS } from './test-items';
import { giveWeapon } from './weapons';

// A round through an arm goes on into the body behind it (ARM_THROUGH).

const world = new CollisionWorld({
  terrain: { minX: -16, minZ: -16, cellSize: 4, cols: 8, rows: 8, heights: Array(81).fill(0) },
  boxes: [],
  ramps: [],
  ladders: [],
});

/** The hits of one aimed round of a level at an arm held over a chest, a vest on it or not. */
function shootArm(level: number, vest = false): { hits: DamageEvent[]; damage: number } {
  const items = new Map(TEST_ITEMS);
  const round = { ...(TEST_ITEMS.get('round') as AmmoDef), level, bleedChance: 0 };
  items.set('round', round);
  const state = createState(1);
  const shooter = spawnCharacter(state, world, 0, 8);
  const target = spawnCharacter(state, world, 0, 0);
  target.yaw = Math.PI; // facing the shooter
  giveWeapon(target, items, 'rifle', [], 'round');
  giveWeapon(shooter, items, 'rifle', [], 'round');
  if (vest) target.gear.bodyArmor = createArmor(items, 'vest');
  shooter.aim = 1;
  const input = (yaw: number, pitch: number, fire: boolean) => ({
    moveX: 0,
    moveY: 0,
    yaw,
    pitch,
    sprint: false,
    crouch: false,
    jump: false,
    fire,
    aim: true,
    reload: false,
  });
  const facing = { ...input(Math.PI, 0, false), aim: false };
  for (let i = 0; i < 40; i++)
    step(state, world, items, { [shooter.id]: input(0, 0, false), [target.id]: facing });
  const oy = eyeHeight(shooter);
  const hit = createCharacterHit();
  // A spot where an arm is in front of the middle of the chest.
  for (let y = 1.2; y < 1.38; y += 0.01)
    for (let x = -0.08; x <= 0.08; x += 0.01) {
      const d = Math.hypot(x, y - oy, 8);
      const at = [0, oy, 8, x / d, (y - oy) / d, -8 / d, 20, shooter.id, hit, world] as const;
      raycastCharacters(state, ...at);
      if (!isArm(hit.zone)) continue;
      raycastCharacters(state, ...at, target.id);
      if (hit.id !== target.id || hit.zone !== CHEST) continue;
      step(state, world, items, {
        [shooter.id]: input(
          Math.atan2(-x, 8) - (shooter.swayYaw ?? 0),
          Math.atan2(y - oy, 8) - (shooter.swayPitch ?? 0),
          true,
        ),
        [target.id]: facing,
      });
      const hits = state.events.filter((e): e is DamageEvent => e.type === 'damage');
      return { hits, damage: round.damage };
    }
  throw new Error('no arm over the chest');
}

describe('a round that hits an arm', () => {
  it('goes on into the chest with a share of its damage', () => {
    const { hits, damage } = shootArm(3);
    expect(hits).toHaveLength(2);
    expect(isArm(hits[0]!.zone)).toBe(true);
    expect(hits[0]!.amount).toBeCloseTo(damage * HEALTH.multiplier[hits[0]!.zone]!);
    expect(hits[0]!.onward).toBeUndefined();
    expect(hits[1]).toMatchObject({ zone: CHEST, onward: true });
    expect(hits[1]!.amount).toBeCloseTo(damage * ARM_THROUGH.share);
  });

  it('stops there at level 1', () => {
    const { hits } = shootArm(1);
    expect(hits).toHaveLength(1);
    expect(isArm(hits[0]!.zone)).toBe(true);
  });

  it('meets the vest behind it', () => {
    const { hits } = shootArm(2, true);
    expect(hits).toHaveLength(2);
    expect(hits[1]!.absorbed + hits[1]!.amount).toBeGreaterThan(0);
    expect(hits[1]!.absorbed).toBeGreaterThan(0);
  });
});
