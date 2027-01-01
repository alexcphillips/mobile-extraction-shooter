import { describe, expect, it } from 'vitest';
import {
  attachmentDef,
  currentSight,
  noAttachments,
  pointsFor,
  pointsForScale,
  sightsOf,
  statAt,
  swayAt,
  weaponDef,
  type AmmoDef,
  type AttachmentDef,
  type ItemDef,
} from '../content/items';
import { createRng, nextFloat } from '../rng';
import { TICK_RATE } from '../tick';
import { CollisionWorld } from '../world/collision-world';
import {
  CHEST,
  HEAD,
  HEALTH,
  LEFT_ARM,
  LEFT_LEG,
  RIGHT_ARM,
  RIGHT_LEG,
  STOMACH,
  TOTAL_HP,
  totalHp,
} from './health';
import { OWN_HEAD_CROUCH, OWN_HEAD_MOVING } from './head-table';
import {
  BOUND_RADIUS,
  HIT_CAPSULES,
  ARM_PITCHES,
  capsuleEnds,
  characterCapsules,
  gunArms,
  holdOf,
  medArms,
  createCharacterHit,
  rayCapsule,
  raycastCharacters,
} from './hit-zones';
import { MOVEMENT } from './movement';
import { RECOIL } from './recoil';
import {
  createState,
  eyeHeight,
  spawnCharacter,
  type Character,
  type PlayerInput,
  type SimState,
} from './state';
import { step } from './step';
import { TEST_ITEMS } from './test-items';
import { carriedAmmo, heldWeapon, stow } from './gear';
import {
  BREATH,
  attach,
  createWeapon,
  createWeaponStats,
  detach,
  falloffAt,
  switchSight,
  switchRail,
  toggleLaser,
  giveWeapon,
  loadedAmmo,
  reloadRound,
  spareRounds,
  weaponStats,
} from './weapons';

/** The round a test gun is loaded with: guns have none of their own. */
const roundFor = (id: string): string => (id === 'shotgun' ? 'shell' : 'round');

/** Gives a character a loaded gun and some spare rounds in its pockets. */
function arm(c: Character, id: string, spare: number, attachments: string[] = []): void {
  giveWeapon(c, TEST_ITEMS, id, attachments, roundFor(id));
  if (spare > 0) stow(c, TEST_ITEMS, { item: 'round', count: spare });
}

function makeWorld(boxes: ConstructorParameters<typeof CollisionWorld>[0]['boxes'] = []) {
  return new CollisionWorld({
    terrain: {
      minX: -50,
      minZ: -50,
      cellSize: 2,
      cols: 50,
      rows: 50,
      heights: Array(51 * 51).fill(0),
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

/** Aim from the shooter's eye at a point. */
function lookAt(from: Character, x: number, y: number, z: number): Partial<PlayerInput> {
  const dx = x - from.x;
  const dz = z - from.z;
  return {
    yaw: Math.atan2(-dx, -dz),
    pitch: Math.atan2(y - eyeHeight(from), Math.hypot(dx, dz)),
  };
}

describe('rayCapsule', () => {
  it('hits the side, the ends, and misses beside it', () => {
    const a = [0, 0, 0];
    const b = [0, 2, 0];
    expect(rayCapsule(-5, 1, 0, 1, 0, 0, a, b, 0.5)).toBeCloseTo(4.5);
    expect(rayCapsule(0, 10, 0, 0, -1, 0, a, b, 0.5)).toBeCloseTo(7.5);
    expect(rayCapsule(-5, 1, 0.6, 1, 0, 0, a, b, 0.5)).toBe(Infinity);
    expect(rayCapsule(5, 1, 0, 1, 0, 0, a, b, 0.5)).toBe(Infinity);
  });

  it('matches sampling the distance to the axis', () => {
    const rng = createRng(3);
    const a = [0.3, 0.2, -0.1];
    const b = [-0.2, 1.4, 0.4];
    const r = 0.3;
    for (let i = 0; i < 200; i++) {
      const o = [nextFloat(rng) * 6 - 3, nextFloat(rng) * 6 - 2, nextFloat(rng) * 6 - 3];
      if (distToSegment(o, a, b) <= r) continue;
      const t = [nextFloat(rng) - 0.5, nextFloat(rng) * 1.6, nextFloat(rng) - 0.5];
      const d = [t[0]! - o[0]!, t[1]! - o[1]!, t[2]! - o[2]!];
      const len = Math.hypot(d[0]!, d[1]!, d[2]!);
      const [dx, dy, dz] = [d[0]! / len, d[1]! / len, d[2]! / len];
      const got = rayCapsule(o[0]!, o[1]!, o[2]!, dx, dy, dz, a, b, r);
      // March along the ray to the first point inside the capsule.
      let want = Infinity;
      for (let s = 0; s < 12; s += 0.001) {
        const p = [o[0]! + dx * s, o[1]! + dy * s, o[2]! + dz * s];
        if (distToSegment(p, a, b) <= r) {
          want = s;
          break;
        }
      }
      if (want === Infinity) expect(got).toBe(Infinity);
      else expect(got).toBeCloseTo(want, 2);
    }
  });
});

function distToSegment(p: number[], a: number[], b: number[]): number {
  const ab = [b[0]! - a[0]!, b[1]! - a[1]!, b[2]! - a[2]!];
  const ap = [p[0]! - a[0]!, p[1]! - a[1]!, p[2]! - a[2]!];
  const len2 = ab[0]! ** 2 + ab[1]! ** 2 + ab[2]! ** 2;
  const t = Math.max(0, Math.min(1, (ap[0]! * ab[0]! + ap[1]! * ab[1]! + ap[2]! * ab[2]!) / len2));
  return Math.hypot(ap[0]! - ab[0]! * t, ap[1]! - ab[1]! * t, ap[2]! - ab[2]! * t);
}

describe('hit zones', () => {
  const world = makeWorld();

  /** A body to shoot; armed with a test gun (by id) or the knife, or empty-handed. */
  function target(yaw = 0, held?: string): { state: SimState; t: Character } {
    const state = createState(1);
    const t = spawnCharacter(state, world, 0, 0, yaw);
    if (held === 'knife') t.gear.hand = 'knife';
    else if (held) giveWeapon(t, TEST_ITEMS, held, [], roundFor(held));
    return { state, t };
  }

  /** Shoots horizontally along +x at a height and sideways offset (z). */
  function zoneAt(state: SimState, y: number, z: number): number | null {
    const hit = createCharacterHit();
    raycastCharacters(state, -10, y, z, 1, 0, 0, 100, 0, hit);
    return hit.id ? hit.zone : null;
  }

  it('finds each zone on a standing body', () => {
    // Facing −x, towards the shots, so its right is −z.
    const { state } = target(Math.PI / 2, 'rifle');
    expect(zoneAt(state, 1.62, 0)).toBe(HEAD);
    // GZ-3: the thorax over the stomach.
    expect(zoneAt(state, 1.4, 0)).toBe(CHEST);
    expect(zoneAt(state, 1.0, 0)).toBe(STOMACH);
    // At the low ready: the left forearm across the belly to the handguard (the muzzle
    // turned across the body, CH-6c); the right upper arm out to the side, the elbow out
    // (CH-3c: clear of the chest).
    expect(zoneAt(state, 1.25, 0)).toBe(LEFT_ARM);
    expect(zoneAt(state, 1.3, -0.27)).toBe(RIGHT_ARM);
    expect(zoneAt(state, 0.5, 0.11)).toBe(LEFT_LEG);
    expect(zoneAt(state, 0.5, -0.11)).toBe(RIGHT_LEG);
    expect(zoneAt(state, 2.0, 0)).toBe(null);
  });

  it('places the arms by what is held (2026-11-13)', () => {
    expect(holdOf(target(0, 'rifle').t)).toBe('rifle');
    expect(holdOf(target(0, 'pistol').t)).toBe('pistol');
    expect(holdOf(target(0, 'knife').t)).toBe('knife');
    const { t } = target(0);
    expect(holdOf(t)).toBe('none');
    t.gear.hand = 'sidearm';
    expect(holdOf(t)).toBe('none');

    // Facing the shots (−x), so its right is −z. Each spot is an arm in one hold only.
    const at = (held: string | undefined, y: number, z: number) =>
      zoneAt(target(Math.PI / 2, held).state, y, z);
    // Empty hands hang by the sides, past the stomach.
    expect(at(undefined, 1.0, -0.245)).toBe(RIGHT_ARM);
    expect(at('rifle', 1.0, -0.245)).toBe(null);
    // The knife arm comes in across the belly from the right.
    expect(at('knife', 1.12, -0.22)).toBe(RIGHT_ARM);
    expect(at('rifle', 1.12, -0.22)).toBe(null);
    // A pistol's left elbow is out past the side of the chest.
    expect(at('pistol', 1.27, 0.25)).toBe(LEFT_ARM);
    expect(at('rifle', 1.27, 0.25)).toBe(null);
  });

  it("raises a gun's arms as it aims and with the look (CH-3g)", () => {
    // Facing the shots (−x), so its right is −z: the left wrist on the handguard.
    const { state, t } = target(Math.PI / 2, 'rifle');
    expect(zoneAt(state, 1.47, -0.07)).toBe(CHEST);
    t.aim = 1;
    expect(zoneAt(state, 1.47, -0.07)).toBe(LEFT_ARM);
    // Aimed level, the face is open over the handguard; looking up, the arms come up too.
    expect(zoneAt(state, 1.71, -0.05)).toBe(HEAD);
    t.pitch = 0.6;
    expect(zoneAt(state, 1.71, -0.05)).toBe(LEFT_ARM);
  });

  it("puts each gun's hands where its own grip and handguard are (CH-3g)", () => {
    const joints = (gun: string) => {
      const out = new Float64Array(18);
      gunArms(gun, 'rifle', 'bare', 0, 0, out);
      return out;
    };
    // The left wrist (joints 6–8): a bullpup's support hand is back by the trigger.
    const rifle = joints('akm');
    const bullpup = joints('p90');
    const apart = Math.hypot(
      rifle[6]! - bullpup[6]!,
      rifle[7]! - bullpup[7]!,
      rifle[8]! - bullpup[8]!,
    );
    expect(apart).toBeGreaterThan(0.1);
    // The table's looks reach the look's limit either way.
    expect([ARM_PITCHES[0], ARM_PITCHES[ARM_PITCHES.length - 1]]).toEqual([
      -MOVEMENT.pitchLimit,
      MOVEMENT.pitchLimit,
    ]);
    // A gun not in the table yet borrows the akm's.
    expect(Array.from(joints('no-such-gun'))).toEqual(Array.from(joints('akm')));
  });

  it("hits a helmet's shell as the head, and the bare head only where the skull is (CH-3g)", () => {
    // Facing the shots (−x), so its left is +z.
    const { state, t } = target(Math.PI / 2);
    // Over the crown and beside the skull, bare: nothing there.
    expect(zoneAt(state, 1.79, 0)).toBe(null);
    expect(zoneAt(state, 1.72, 0.115)).toBe(null);
    // A neck shot is the head, never the face.
    const neck = createCharacterHit();
    raycastCharacters(state, -10, 1.5, 0, 1, 0, 0, 100, 0, neck);
    expect([neck.zone, neck.face]).toEqual([HEAD, false]);
    // In a helmet, its shell (sim/zone-table.ts, from its model) takes them, and it moves
    // with the head: crouched, it's lower.
    t.gear.helmet = { item: 'combat-helmet', count: 1, durability: 10 };
    expect(zoneAt(state, 1.79, 0)).toBe(HEAD);
    expect(zoneAt(state, 1.72, 0.115)).toBe(HEAD);
    const over = createCharacterHit();
    raycastCharacters(state, -10, 1.72, 0, 1, 0, 0, 100, 0, over);
    expect(over.face).toBe(false);
    t.height = MOVEMENT.crouchHeight;
    expect(zoneAt(state, 1.79, 0)).toBe(null);
  });

  it("hits a masked helmet's shell where the mask is, as the face from the front", () => {
    // Facing −x: forward is −x. Across the face 17 cm forward, in front of the skull.
    const { state, t } = target(Math.PI / 2);
    const across = (): [number | null, boolean] => {
      const hit = createCharacterHit();
      raycastCharacters(state, -0.17, 1.62, -10, 0, 0, 1, 100, 0, hit);
      return [hit.id ? hit.zone : null, hit.face];
    };
    t.gear.helmet = { item: 'combat-helmet', count: 1, durability: 10 };
    expect(across()).toEqual([null, false]);
    t.gear.helmet = { item: 'heavy-helmet', count: 1, durability: 10 };
    expect(across()[0]).toBe(HEAD);
    const front = createCharacterHit();
    raycastCharacters(state, -10, 1.62, 0, 1, 0, 0, 100, 0, front);
    expect([front.zone, front.face]).toEqual([HEAD, true]);
  });

  it('counts a head hit from the front under the brow as the face (GZ-3)', () => {
    const face = (yaw: number, y: number): boolean | null => {
      const { state } = target(yaw);
      const hit = createCharacterHit();
      raycastCharacters(state, -10, y, 0, 1, 0, 0, 100, 0, hit);
      return hit.zone === HEAD ? hit.face : null;
    };
    // Facing the shots (−x): under the brow is the face, over it isn't.
    expect(face(Math.PI / 2, 1.6)).toBe(true);
    expect(face(Math.PI / 2, 1.72)).toBe(false);
    // From behind or the side, never.
    expect(face(-Math.PI / 2, 1.6)).toBe(false);
    expect(face(0, 1.6)).toBe(false);
  });

  it('turns with yaw', () => {
    // Facing −z: right is +x, so a ray along +x meets the left upper arm first, by the
    // shoulder, which the rifle hold turns 9 cm forward (−z).
    const facingMinusZ = target(0, 'rifle').state;
    expect(zoneAt(facingMinusZ, 1.42, -0.09)).toBe(LEFT_ARM);
    // Facing +z: right is −x, so the right upper arm comes first, out to the elbow.
    const facingPlusZ = target(Math.PI, 'rifle').state;
    expect(zoneAt(facingPlusZ, 1.37, 0.02)).toBe(RIGHT_ARM);
  });

  it('goes down and forward crouching, as our crouch is drawn (CH-5c)', () => {
    const { state, t } = target(Math.PI / 2);
    expect(zoneAt(state, 1.62, 0)).toBe(HEAD);
    t.height = MOVEMENT.crouchHeight;
    expect(zoneAt(state, 1.62, 0)).toBe(null);
    // The head comes down with the crouch (its table), in front of the body.
    expect(zoneAt(state, 1.65 - OWN_HEAD_CROUCH[0]![3], 0)).toBe(HEAD);
  });

  it('leans the crouched chest forward and lays the prone body down (CH-5c)', () => {
    // Facing −z: shots along +x cross it side on; forward is −z.
    const { state, t } = target(0);
    t.height = MOVEMENT.crouchHeight;
    // The chest leans 20 cm forward of where a squashed standing body would have it...
    expect(zoneAt(state, 0.77, -0.2)).toBe(CHEST);
    // ...and nothing's left on the old column behind it.
    expect(zoneAt(state, 0.77, 0.1)).toBe(null);
    // Prone, the body lies along the way it faces, the head ahead and the feet behind.
    t.height = MOVEMENT.proneHeight;
    expect(zoneAt(state, 0.4, -0.6)).toBe(HEAD);
    expect(zoneAt(state, 0.2, 0.55)).toBe(LEFT_LEG);
    expect(zoneAt(state, 1.0, 0)).toBe(null);
  });

  it('keeps every stance inside the ray bound round the middle of the body', () => {
    // raycastCharacters skips a character whose bound a ray misses (BOUND_RADIUS).
    for (const height of [MOVEMENT.standHeight, MOVEMENT.crouchHeight, MOVEMENT.proneHeight])
      for (const held of [undefined, 'rifle', 'knife'])
        for (const aim of [0, 1])
          for (const left of [undefined, 0, 1.5, 3]) {
            const { t } = target(0, held);
            t.height = height;
            t.aim = aim;
            // Using a med: its action's arms (CH-6b), at its start, middle and end.
            if (left !== undefined) t.using = { grid: 0, index: 0, item: 'bandage', left, full: 3 };
            const a = [0, 0, 0];
            const b = [0, 0, 0];
            for (const cap of characterCapsules(t))
              for (const end of (capsuleEnds(t, cap, a, b), [a, b]))
                expect(
                  Math.hypot(end[0]!, end[1]! - height / 2, end[2]!) + cap.radius,
                ).toBeLessThanOrEqual(BOUND_RADIUS);
          }
  });

  it("puts the arms where a med use's action does, whatever's held (CH-6b)", () => {
    const { t } = target(0, 'rifle');
    const arms = (): number[] =>
      characterCapsules(t)
        .slice(-4)
        .flatMap((cap) => {
          const a = [0, 0, 0];
          const b = [0, 0, 0];
          capsuleEnds(t, cap, a, b);
          return [...a, ...b];
        });
    const held = arms();
    t.using = { grid: 0, index: 0, item: 'bandage', left: 1.5, full: 3 };
    const using = arms();
    const out = new Float64Array(18);
    expect(medArms(t.using, out)).toBe(true);
    // The left wrist is where the med action has it at the use's middle, not on the gun.
    expect(using).not.toEqual(held);
    // Something that plays no med action keeps the hold's arms.
    t.using = { grid: 0, index: 0, item: 'no-such-item', left: 1, full: 2 };
    expect(medArms(t.using, out)).toBe(false);
    expect(arms()).toEqual(held);
  });

  it('skips the dead and the shooter', () => {
    const { state, t } = target();
    expect(raycastCharacters(state, -10, 1.1, 0, 1, 0, 0, 100, t.id)).toBe(Infinity);
    t.health.dead = true;
    expect(raycastCharacters(state, -10, 1.1, 0, 1, 0, 0, 100, 0)).toBe(Infinity);
  });

  it('keeps every capsule inside the standing height', () => {
    const { t } = target();
    const a = [0, 0, 0];
    const b = [0, 0, 0];
    for (const cap of HIT_CAPSULES) {
      capsuleEnds(t, cap, a, b);
      expect(Math.min(a[1]!, b[1]!) - cap.radius).toBeGreaterThanOrEqual(0);
      expect(Math.max(a[1]!, b[1]!) + cap.radius).toBeLessThanOrEqual(MOVEMENT.standHeight + 1e-9);
    }
  });

  // A character at the origin faces −z, so forward is −z.
  function headEnd(set: (t: Character) => void): number[] {
    const { t } = target();
    t.x = 0;
    t.z = 0;
    t.yaw = 0;
    set(t);
    const a = [0, 0, 0];
    const b = [0, 0, 0];
    capsuleEnds(
      t,
      HIT_CAPSULES.find((cap) => cap.zone === HEAD)!,
      a,
      b,
    );
    return a;
  }

  /** How far our clips carry the head along the way it goes at a speed (head table). */
  function along(speed: number): number {
    const rows = OWN_HEAD_MOVING;
    for (let i = 1; i < rows.length; i++)
      if (speed < rows[i]![0]) {
        const [s0, a0] = rows[i - 1]!;
        const [s1, a1] = rows[i]!;
        return a0 + ((a1 - a0) * (speed - s0)) / (s1 - s0);
      }
    return rows[rows.length - 1]![1];
  }

  it('goes forward when sprinting, as the drawn body does', () => {
    const still = headEnd(() => {});
    const running = headEnd((t) => (t.vz = -6));
    const last = OWN_HEAD_MOVING[OWN_HEAD_MOVING.length - 1]!;
    expect(still[2]! - running[2]!).toBeCloseTo(last[1]);
    expect(running[1]!).toBeCloseTo(still[1]! - (last[2] - OWN_HEAD_MOVING[0]![2]));
  });

  it('goes the way it strafes, and forward backing up', () => {
    const still = headEnd(() => {});
    expect(headEnd((t) => (t.vx = 3.2))[0]! - still[0]!).toBeCloseTo(along(3.2));
    expect(still[2]! - headEnd((t) => (t.vz = 3.2))[2]!).toBeCloseTo(along(3.2));
  });

  it('goes forward and down looking down with a gun up (CH-6c)', () => {
    const still = headEnd((t) => giveWeapon(t, TEST_ITEMS, 'rifle', [], 'round'));
    const down = headEnd((t) => {
      giveWeapon(t, TEST_ITEMS, 'rifle', [], 'round');
      t.pitch = -0.5;
    });
    expect(down[2]!).toBeLessThan(still[2]!);
    expect(down[1]!).toBeLessThan(still[1]!);
  });
});

describe('firing', () => {
  function range(boxes: Parameters<typeof makeWorld>[0] = []) {
    const world = makeWorld(boxes);
    const state = createState(1);
    const shooter = spawnCharacter(state, world, 0, 10);
    const target = spawnCharacter(state, world, 0, 0, Math.PI);
    return { world, state, shooter, target };
  }

  it('hits what it aims at and leaves an event', () => {
    const { world, state, shooter, target } = range();
    giveWeapon(shooter, TEST_ITEMS, 'rifle', [], 'round');
    // The stomach, below the arms held in front of the chest.
    const aim = lookAt(shooter, 0, 1.0, 0);
    step(state, world, TEST_ITEMS, { [shooter.id]: input({ ...aim, fire: true }) });
    expect(target.health.hp[STOMACH]).toBe(70 - 40);
    expect(heldWeapon(shooter)?.mag).toBe(29);
    const shot = state.events.find((e) => e.type === 'shot');
    expect(shot).toMatchObject({ by: shooter.id, hit: 'character', target: target.id });
  });

  it("does less damage past its round's falloff, and a range mod stretches it", () => {
    const round = TEST_ITEMS.get('round') as AmmoDef;
    const items = new Map(TEST_ITEMS).set('round', {
      ...round,
      falloff: { from: 2, to: 6, floor: 0.5 },
    });
    const fallen = items.get('round') as AmmoDef;
    expect(falloffAt(fallen, 1)).toBe(1);
    expect(falloffAt(fallen, 4)).toBeCloseTo(0.75);
    expect(falloffAt(fallen, 20)).toBe(0.5);
    // Twice the range scale: full damage to 4 m, the floor from 12 m.
    expect(falloffAt(fallen, 4, 2)).toBe(1);
    expect(falloffAt(fallen, 8, 2)).toBeCloseTo(0.75);
    // The target is 10 m off: past the falloff, half of 40.
    const { world, state, shooter, target } = range();
    giveWeapon(shooter, items, 'rifle', [], 'round');
    const aim = lookAt(shooter, 0, 1.0, 0);
    step(state, world, items, { [shooter.id]: input({ ...aim, fire: true }) });
    expect(target.health.hp[STOMACH]).toBeCloseTo(70 - 20);
  });

  it("scales falloff by the gun's own barrel, stretched by a fitted barrel's range points", () => {
    const rifle = weaponDef(TEST_ITEMS, 'rifle');
    const items = new Map(TEST_ITEMS)
      .set('rifle', { ...rifle, barrelRange: 0.8, slots: [...rifle.slots!, 'barrel'] })
      .set('long-barrel', {
        ...(TEST_ITEMS.get('suppressor') as AttachmentDef),
        id: 'long-barrel',
        slot: 'barrel',
        mods: { range: pointsForScale('range', 1.25) },
        model: { parts: [], muzzle: [0, 0, -0.1] },
      });
    const own = weaponStats(items, createWeapon(items, 'rifle'), createWeaponStats());
    expect(own.rangeScale).toBeCloseTo(0.8);
    // Its range was set with its own barrel, so the cutoff doesn't move.
    expect(own.range).toBeCloseTo(statAt('range', rifle.stats.range));
    const long = weaponStats(
      items,
      createWeapon(items, 'rifle', ['long-barrel']),
      createWeaponStats(),
    );
    expect(long.rangeScale).toBeCloseTo(0.8 * 1.25);
    expect(long.range).toBeCloseTo(statAt('range', rifle.stats.range) * 1.25);
  });

  it('fires at the weapon rate while held, and kicks the view up', () => {
    const { world, state, shooter } = range();
    giveWeapon(shooter, TEST_ITEMS, 'rifle', [], 'round');
    const fire = input({ pitch: 1, fire: true });
    let shots = 0;
    for (let i = 0; i < TICK_RATE; i++) {
      step(state, world, TEST_ITEMS, { [shooter.id]: fire });
      shots += state.events.filter((e) => e.type === 'shot').length;
    }
    // 600 rpm is 10 a second.
    expect(shots).toBe(10);
    expect(shooter.recoilPitch).toBeGreaterThan(0);
    // It settles once the trigger is let go.
    for (let i = 0; i < TICK_RATE * 2; i++) step(state, world, TEST_ITEMS, {});
    expect(shooter.recoilPitch).toBe(0);
  });

  it('wanders at the hip by its hip-fire, more on the move, and shoots where it points', () => {
    const DEG = Math.PI / 180;
    const items = new Map(TEST_ITEMS);
    const rifle = weaponDef(TEST_ITEMS, 'rifle');
    items.set('rifle', { ...rifle, stats: { ...rifle.stats, hipFire: pointsFor('hipFire', 3) } });
    const wander = (moveX: number): number => {
      const { world, state, shooter } = range();
      giveWeapon(shooter, items, 'rifle', [], 'round');
      let most = 0;
      for (let i = 0; i < TICK_RATE * 8; i++) {
        step(state, world, items, {
          [shooter.id]: input({ pitch: 1, moveX: i % 60 < 30 ? moveX : -moveX }),
        });
        most = Math.max(most, Math.abs(shooter.swayYaw!));
      }
      return most;
    };
    const still = wander(0);
    expect(still).toBeGreaterThan(0.8 * DEG);
    expect(still).toBeLessThan(1.7 * DEG);
    expect(wander(1)).toBeGreaterThan(still * 1.3);

    const { world, state, shooter } = range();
    giveWeapon(shooter, items, 'rifle', [], 'round');
    for (let i = 0; i < 25; i++) step(state, world, items, { [shooter.id]: input({ pitch: 0.5 }) });
    step(state, world, items, { [shooter.id]: input({ pitch: 0.5, fire: true }) });
    const shot = state.events.find((e) => e.type === 'shot');
    if (shot?.type !== 'shot') throw new Error('no shot');
    const yaw = Math.atan2(-(shot.toX - shot.fromX), -(shot.toZ - shot.fromZ));
    expect(Math.abs(shooter.swayYaw!)).toBeGreaterThan(0.2 * DEG);
    expect(yaw).toBeCloseTo(shooter.swayYaw!, 3);
  });

  it('sways and lags aimed', () => {
    const { world, state, shooter } = range();
    giveWeapon(shooter, TEST_ITEMS, 'rifle', [], 'round');
    const hold = input({ pitch: 1, aim: true });
    step(state, world, TEST_ITEMS, { [shooter.id]: input({ pitch: 1 }) });
    for (let i = 0; i < TICK_RATE; i++) step(state, world, TEST_ITEMS, { [shooter.id]: hold });
    expect(shooter.aim).toBe(1);
    expect(shooter.swayYaw).not.toBe(0);
    expect(Math.abs(shooter.swayYaw!)).toBeLessThan(0.01);
    // Turning left leaves the gun behind, to the right.
    step(state, world, TEST_ITEMS, { [shooter.id]: { ...hold, yaw: 0.5 } });
    expect(shooter.lagYaw).toBeLessThan(-0.005);
    expect(shooter.lagYaw).toBeCloseTo((-0.4 * Math.PI) / 180);
    for (let i = 0; i < TICK_RATE; i++)
      step(state, world, TEST_ITEMS, { [shooter.id]: { ...hold, yaw: 0.5 } });
    expect(Math.abs(shooter.lagYaw!)).toBeLessThan(1e-3);
  });

  describe('feeling hurt (PS-1)', () => {
    const DEG = Math.PI / 180;
    /** Two shooters aimed in for a second, stepped in lockstep from here. */
    function pair() {
      const a = range();
      const b = range();
      for (const s of [a, b]) giveWeapon(s.shooter, TEST_ITEMS, 'rifle', [], 'round');
      const tick = () => {
        for (const s of [a, b])
          step(s.state, s.world, TEST_ITEMS, {
            [s.shooter.id]: input({ pitch: 1, aim: true }),
          });
      };
      for (let i = 0; i < TICK_RATE; i++) tick();
      return { a: a.shooter, b: b.shooter, tick };
    }

    it('low stamina sways more', () => {
      const { a, b, tick } = pair();
      b.stamina = 0;
      tick();
      expect(Math.abs(b.swayYaw!)).toBeGreaterThan(Math.abs(a.swayYaw!) * 1.7);
    });

    it('badly hurt adds a faint tremor, not before', () => {
      const { a, b, tick } = pair();
      b.health.hp[CHEST] = HEALTH.maxHp[CHEST]! * HEALTH.badlyHurt + 1;
      tick();
      expect(b.swayYaw).toBe(a.swayYaw);
      b.health.hp[CHEST] = HEALTH.maxHp[CHEST]! * HEALTH.badlyHurt - 1;
      let most = 0;
      for (let i = 0; i < TICK_RATE; i++) {
        tick();
        most = Math.max(most, Math.abs(b.swayYaw! - a.swayYaw!));
      }
      expect(most).toBeGreaterThan(0.03 * DEG);
      expect(most).toBeLessThan(0.1 * DEG);
    });
  });

  describe('breath', () => {
    /**
     * Idle sway this tick as a share of unheld, standing still: lag is 0 with no turning.
     * Unheld includes the test rifle's handling (HANDLING).
     */
    function swayShare(state: SimState, c: Character): number {
      const gun = swayAt(weaponDef(TEST_ITEMS, 'rifle').stats.handling);
      const unheld =
        c.aim * Math.sin((state.tick - 1) * (1 / TICK_RATE) * 1.3) * ((0.35 * Math.PI) / 180) * gun;
      return c.swayYaw! / unheld;
    }
    /** Steps, then the largest and smallest share of unheld sway over the ticks. */
    function run(s: ReturnType<typeof range>, seconds: number, parts: Partial<PlayerInput>) {
      let most = 0;
      let least = Infinity;
      for (let i = 0; i < Math.round(seconds * TICK_RATE); i++) {
        step(s.state, s.world, TEST_ITEMS, { [s.shooter.id]: input({ pitch: 1, ...parts }) });
        if (Math.abs(Math.sin((s.state.tick - 1) * (1 / TICK_RATE) * 1.3)) < 0.3) continue;
        const share = swayShare(s.state, s.shooter);
        most = Math.max(most, share);
        least = Math.min(least, share);
      }
      return { most, least };
    }

    it('steadies the sway while aimed and still, until it runs out', () => {
      const s = range();
      giveWeapon(s.shooter, TEST_ITEMS, 'rifle', [], 'round');
      run(s, 1, { aim: true });
      expect(s.shooter.aim).toBe(1);
      expect(swayShare(s.state, s.shooter)).toBeCloseTo(BREATH.steady, 5);
      expect(run(s, BREATH.hold - 2, { aim: true }).most).toBeCloseTo(BREATH.steady, 5);
      // It runs out: a wobble worse than today's sway, then today's, never worse, while it
      // slowly refills.
      const wobble = run(s, 2, { aim: true });
      expect(s.shooter.breathOut).toBe(true);
      expect(wobble.most).toBeGreaterThan(1.3);
      const after = run(s, 3, { aim: true });
      expect(after.least).toBeCloseTo(1, 5);
      expect(after.most).toBeCloseTo(1, 5);
      expect(s.shooter.breath).toBeCloseTo((4 * BREATH.hold) / BREATH.aimedRefill, 1);
      // Full again, still aimed: it stays out until the breath button (BW-2).
      run(s, BREATH.aimedRefill, { aim: true });
      expect(s.shooter.breath).toBe(BREATH.hold);
      expect(s.shooter.breathOut).toBe(true);
      run(s, 1 / TICK_RATE, { aim: true, breathe: true });
      run(s, 1, { aim: true });
      expect(s.shooter.breathOut).toBeUndefined();
      expect(swayShare(s.state, s.shooter)).toBeCloseTo(BREATH.steady, 5);
    });

    it('lets go and holds again with the breath button, keeping what is left', () => {
      const s = range();
      giveWeapon(s.shooter, TEST_ITEMS, 'rifle', [], 'round');
      run(s, 2, { aim: true });
      run(s, 1 / TICK_RATE, { aim: true, breathe: true });
      expect(s.shooter.breathOut).toBe(true);
      // Let go by hand: no wobble, today's sway, refilling at the aimed rate.
      const out = run(s, 2, { aim: true });
      expect(out.most).toBeCloseTo(1, 5);
      expect(s.shooter.breath).toBeCloseTo(
        BREATH.hold - 2 + (2 * BREATH.hold) / BREATH.aimedRefill,
        1,
      );
      run(s, 1 / TICK_RATE, { aim: true, breathe: true });
      run(s, 1, { aim: true });
      expect(s.shooter.breathOut).toBeUndefined();
      expect(swayShare(s.state, s.shooter)).toBeCloseTo(BREATH.steady, 5);
    });

    it('ignores the breath button with the gun down, or with no breath left', () => {
      const s = range();
      giveWeapon(s.shooter, TEST_ITEMS, 'rifle', [], 'round');
      run(s, 1 / TICK_RATE, { breathe: true });
      expect(s.shooter.breathOut).toBeUndefined();
      s.shooter.breath = 0;
      s.shooter.breathOut = true;
      s.shooter.aim = 1;
      step(s.state, s.world, TEST_ITEMS, { [s.shooter.id]: input({ aim: true, breathe: true }) });
      expect(s.shooter.breathOut).toBe(true);
    });

    it('refills slowly while aimed, faster with the gun down', () => {
      const s = range();
      giveWeapon(s.shooter, TEST_ITEMS, 'rifle', [], 'round');
      s.shooter.breath = 0;
      run(s, 1, { aim: true });
      const aimed = s.shooter.breath!;
      expect(aimed).toBeGreaterThan(0);
      expect(aimed).toBeLessThan(BREATH.hold / BREATH.aimedRefill);
      run(s, 1.5, {});
      expect(s.shooter.breathOut).toBeUndefined();
      expect(s.shooter.breath).toBeCloseTo(aimed + BREATH.hold / 2, 5);
      run(s, 3, {});
      expect(s.shooter.breath).toBe(BREATH.hold);
    });

    it('is spent while moving aimed, without steadying the gun', () => {
      const s = range();
      giveWeapon(s.shooter, TEST_ITEMS, 'rifle', [], 'round');
      run(s, 2, { aim: true, moveY: 1 });
      expect(s.shooter.breath).toBeCloseTo(BREATH.hold - 2, 5);
      expect(s.shooter.steady).toBe(0);
    });

    it('steadies sway that broken arms made worse by the same share', () => {
      const s = range();
      giveWeapon(s.shooter, TEST_ITEMS, 'rifle', [], 'round');
      s.shooter.health.hp[LEFT_ARM] = 0;
      run(s, 1, { aim: true });
      expect(swayShare(s.state, s.shooter)).toBeCloseTo(3 * BREATH.steady, 5);
    });
  });

  it('shoots where the gun points, not the view', () => {
    const { world, state, shooter } = range();
    giveWeapon(shooter, TEST_ITEMS, 'rifle', [], 'round');
    shooter.aim = 1;
    shooter.lagYaw = 0.006;
    shooter.lookYaw = 0;
    shooter.lookPitch = 0.5;
    step(state, world, TEST_ITEMS, { [shooter.id]: input({ pitch: 0.5, aim: true, fire: true }) });
    const shot = state.events.find((e) => e.type === 'shot');
    if (shot?.type !== 'shot') throw new Error('no shot');
    // The rifle is as accurate as points go (0.02° aimed), so nearly all of this is the
    // gun's lag, to the right of −z.
    const yaw = Math.atan2(-(shot.toX - shot.fromX), -(shot.toZ - shot.fromZ));
    expect(yaw).toBeCloseTo(shooter.swayYaw!, 3);
    expect(yaw).toBeLessThan(0.006);
    expect(yaw).toBeGreaterThan(0.002);
  });

  it('gives enemies no sway', () => {
    const { world, state, shooter } = range();
    giveWeapon(shooter, TEST_ITEMS, 'rifle', [], 'round');
    shooter.ai = {} as NonNullable<Character['ai']>;
    shooter.aim = 1;
    step(state, world, TEST_ITEMS, {});
    expect(shooter.swayYaw).toBeUndefined();
  });

  it('fires semi-automatic guns once per pull', () => {
    const { world, state, shooter } = range();
    giveWeapon(shooter, TEST_ITEMS, 'pistol', [], 'round');
    for (let i = 0; i < 10; i++) {
      step(state, world, TEST_ITEMS, { [shooter.id]: input({ pitch: 1, fire: true }) });
    }
    expect(heldWeapon(shooter)?.mag).toBe(11);
  });

  it('fires every pellet of a shell as its own hit, with one round and one kick', () => {
    const { world, state, shooter, target } = range();
    giveWeapon(shooter, TEST_ITEMS, 'shotgun', [], 'shell');
    const aim = lookAt(shooter, 0, 1.0, 0);
    step(state, world, TEST_ITEMS, { [shooter.id]: input({ ...aim, fire: true }) });
    const shots = state.events.filter((e) => e.type === 'shot');
    expect(shots.map((e) => e.pellet)).toEqual([0, 1, 2, 3, 4, 5]);
    expect(shots.every((e) => e.hit === 'character')).toBe(true);
    // No spread: all six land in the stomach.
    expect(target.health.hp[STOMACH]).toBe(70 - 6 * 5);
    expect(heldWeapon(shooter)?.mag).toBe(3);
    // One first-round kick of 2°, worn off for a tick at the in-burst rate.
    const kick =
      2 *
      RECOIL.scale *
      RECOIL.player *
      RECOIL.firstShot *
      (Math.PI / 180) *
      Math.exp((-10 * RECOIL.inBurst) / TICK_RATE);
    expect(shooter.recoil?.kickPitch).toBeCloseTo(kick, 6);
  });

  it('kicks every player RECOIL.player as hard as the AI, whatever they aim with', () => {
    const fireOnce = (ai: boolean) => {
      const { world, state, shooter } = range();
      giveWeapon(shooter, TEST_ITEMS, 'shotgun', [], 'shell');
      if (ai) shooter.ai = {} as NonNullable<Character['ai']>;
      step(state, world, TEST_ITEMS, { [shooter.id]: input({ pitch: 0.2, fire: true }) });
      return shooter.recoil?.kickPitch ?? 0;
    };
    const ai = fireOnce(true);
    expect(ai).toBeGreaterThan(0);
    expect(fireOnce(false)).toBeCloseTo(ai * RECOIL.player, 9);
  });

  it("rolls a player's spread with the raid server's secret, and the kick without (C21)", () => {
    const fireOnce = (key?: [number, number], seed = 41) => {
      const { world, state, shooter } = range();
      if (key) state.shotKey = key;
      giveWeapon(shooter, TEST_ITEMS, 'shotgun', [], 'shell');
      step(state, world, TEST_ITEMS, {
        [shooter.id]: input({ pitch: 0.2, fire: true, seed }),
      });
      const ends = state.events.flatMap((e) => (e.type === 'shot' ? [[e.toX, e.toY, e.toZ]] : []));
      return { ends, kick: [shooter.recoil?.kickPitch, shooter.recoil?.kickYaw] };
    };
    const phone = fireOnce();
    const server = fireOnce([123_456_789, 987_654_321]);
    expect(server.ends).not.toEqual(phone.ends);
    expect(server.kick).toEqual(phone.kick);
    // Without the secret, the same input rolls the same spread: the phone's guess.
    expect(fireOnce().ends).toEqual(phone.ends);
    // With it the seed rolls none of the spread, so no seed a phone sends picks it; and
    // another raid's secret rolls another.
    // (The seed also times the gun's wander, which moves every pellet alike.)
    const apart = (ends: number[][]) => ends.map((e) => e[0]! - ends[0]![0]!);
    const other = apart(fireOnce([123_456_789, 987_654_321], 42).ends);
    apart(server.ends).forEach((x, i) => expect(other[i]).toBeCloseTo(x, 1));
    expect(fireOnce([123_456_789, 987_654_322]).ends).not.toEqual(server.ends);
  });

  it('spreads pellets apart', () => {
    const { world, state, shooter } = range();
    const items = new Map(TEST_ITEMS);
    items.set('shell', { ...(TEST_ITEMS.get('shell') as AmmoDef), pelletSpread: 10 });
    giveWeapon(shooter, items, 'shotgun', [], 'shell');
    step(state, world, items, { [shooter.id]: input({ pitch: 0.3, fire: true }) });
    const ends = state.events.flatMap((e) => (e.type === 'shot' ? [`${e.toX},${e.toY}`] : []));
    expect(new Set(ends).size).toBe(6);
  });

  it('is stopped by walls', () => {
    const wall = { x: 0, y: 1, z: 5, hx: 2, hy: 1, hz: 0.1, yaw: 0 };
    const { world, state, shooter, target } = range([wall]);
    giveWeapon(shooter, TEST_ITEMS, 'rifle', [], 'round');
    const aim = lookAt(shooter, 0, 1.2, 0);
    step(state, world, TEST_ITEMS, { [shooter.id]: input({ ...aim, fire: true }) });
    expect(totalHp(target.health)).toBe(TOTAL_HP);
    expect(state.events.find((e) => e.type === 'shot')).toMatchObject({ hit: 'world' });
  });

  it('reloads from the rounds carried, and on pulling the trigger when empty', () => {
    const { world, state, shooter } = range();
    arm(shooter, 'pistol', 5);
    const w = heldWeapon(shooter)!;
    w.mag = 0;
    step(state, world, TEST_ITEMS, { [shooter.id]: input({ pitch: 1, fire: true }) });
    expect(w.reloading).toBeGreaterThan(0);
    for (let i = 0; i < TICK_RATE * 2; i++) step(state, world, TEST_ITEMS, {});
    expect(w.mag).toBe(5);
    expect(carriedAmmo(shooter, 'round')).toBe(0);
    expect(shooter.gear.pockets.items).toEqual([]);
    // Nothing left to reload with.
    step(state, world, TEST_ITEMS, { [shooter.id]: input({ reload: true }) });
    expect(w.reloading).toBe(0);
  });

  it('swaps to the rounds picked, putting the loaded ones back with what you carry', () => {
    const { world, state, shooter } = range();
    arm(shooter, 'pistol', 20);
    stow(shooter, TEST_ITEMS, { item: 'ap-round', count: 20 });
    const w = heldWeapon(shooter)!;
    w.mag = 7;
    step(state, world, TEST_ITEMS, { [shooter.id]: input({ reload: true, ammo: 'ap-round' }) });
    for (let i = 0; i < TICK_RATE * 1.2; i++) step(state, world, TEST_ITEMS, {});
    expect(loadedAmmo(w)).toBe('ap-round');
    expect(w.mag).toBe(12);
    expect(carriedAmmo(shooter, 'ap-round')).toBe(8);
    expect(carriedAmmo(shooter, 'round')).toBe(27);
    // A plain reload keeps to what's loaded; another round is named as the one loaded.
    w.mag = 5;
    step(state, world, TEST_ITEMS, { [shooter.id]: input({ reload: true }) });
    for (let i = 0; i < TICK_RATE * 1.2; i++) step(state, world, TEST_ITEMS, {});
    expect(w.mag).toBe(12);
    expect(carriedAmmo(shooter, 'ap-round')).toBe(1);
    step(state, world, TEST_ITEMS, { [shooter.id]: input({ reload: true, ammo: 'round' }) });
    for (let i = 0; i < TICK_RATE * 1.2; i++) step(state, world, TEST_ITEMS, {});
    expect(w.loaded).toBe('round');
    expect(carriedAmmo(shooter, 'ap-round')).toBe(13);
  });

  it('a gun never loaded names no round, and reloads only what it finds (free ammo: the plainest)', () => {
    const { shooter } = range();
    const w = giveWeapon(shooter, TEST_ITEMS, 'rifle');
    expect(w.mag).toBe(0);
    expect(loadedAmmo(w)).toBeNull();
    expect(spareRounds(createState(1), shooter, TEST_ITEMS, w)).toBe(0);
    expect(reloadRound(shooter, TEST_ITEMS, w)).toBeNull();
    // Free ammo has nothing named to keep to: the lowest level of its caliber, first listed.
    shooter.admin = {
      infiniteHealth: false,
      infiniteAmmo: true,
      peaceful: false,
      infiniteConsumables: false,
    };
    expect(reloadRound(shooter, TEST_ITEMS, w)).toBe('round');
  });

  it('reloads the first round it fires found when the loaded one runs out, never another caliber', () => {
    const { world, state, shooter } = range();
    giveWeapon(shooter, TEST_ITEMS, 'rifle', [], 'round');
    stow(shooter, TEST_ITEMS, { item: 'shell', count: 10 });
    stow(shooter, TEST_ITEMS, { item: 'bleeder', count: 10 });
    stow(shooter, TEST_ITEMS, { item: 'ap-round', count: 10 });
    const w = heldWeapon(shooter)!;
    // features/reloading.md (ID-10): the first found, pockets first, not the best.
    expect(reloadRound(shooter, TEST_ITEMS, w)).toBe('bleeder');
    expect(reloadRound(shooter, TEST_ITEMS, w, 'shell')).toBe('bleeder');
    expect(reloadRound(shooter, TEST_ITEMS, w, 'ap-round')).toBe('ap-round');
    w.mag = 0;
    step(state, world, TEST_ITEMS, { [shooter.id]: input({ reload: true, ammo: 'shell' }) });
    for (let i = 0; i < TICK_RATE * 2.2; i++) step(state, world, TEST_ITEMS, {});
    expect(loadedAmmo(w)).toBe('bleeder');
    expect(w.mag).toBe(10);
    expect(carriedAmmo(shooter, 'shell')).toBe(10);
  });

  it("doesn't switch kind when the rounds coming out have no room (ID-10)", () => {
    const { world, state, shooter } = range();
    giveWeapon(shooter, TEST_ITEMS, 'pistol', [], 'round');
    // Pockets full: 4 cells of watches, 1 of AP rounds.
    for (let i = 0; i < 4; i++) stow(shooter, TEST_ITEMS, { item: 'watch', count: 1 });
    stow(shooter, TEST_ITEMS, { item: 'ap-round', count: 100 });
    step(state, world, TEST_ITEMS, { [shooter.id]: input({ reload: true, ammo: 'ap-round' }) });
    for (let i = 0; i < TICK_RATE * 1.2; i++) step(state, world, TEST_ITEMS, {});
    expect(heldWeapon(shooter)?.mag).toBe(12);
    expect(heldWeapon(shooter)?.loaded).toBe('round');
    expect(carriedAmmo(shooter, 'ap-round')).toBe(100);
    expect(state.ground).toHaveLength(0);
  });

  it('cannot fire while reloading', () => {
    const { world, state, shooter } = range();
    arm(shooter, 'rifle', 30);
    heldWeapon(shooter)!.mag = 10;
    step(state, world, TEST_ITEMS, { [shooter.id]: input({ reload: true }) });
    step(state, world, TEST_ITEMS, { [shooter.id]: input({ pitch: 1, fire: true }) });
    expect(heldWeapon(shooter)?.mag).toBe(10);
  });

  it('aims in over the aim time, slower with a broken arm', () => {
    const { world, state, shooter } = range();
    giveWeapon(shooter, TEST_ITEMS, 'rifle', [], 'round');
    const aim = input({ aim: true });
    for (let i = 0; i < 3; i++) step(state, world, TEST_ITEMS, { [shooter.id]: aim });
    expect(shooter.aim).toBeCloseTo(0.5);
    shooter.aim = 0;
    shooter.health.hp[RIGHT_ARM] = 0;
    for (let i = 0; i < 3; i++) step(state, world, TEST_ITEMS, { [shooter.id]: aim });
    expect(shooter.aim).toBeCloseTo(0.5 / 1.5);
  });

  it('stops sprinting while firing', () => {
    const { world, state, shooter } = range();
    giveWeapon(shooter, TEST_ITEMS, 'rifle', [], 'round');
    step(state, world, TEST_ITEMS, {
      [shooter.id]: input({ moveY: 1, sprint: true, fire: true, pitch: 1 }),
    });
    expect(Math.hypot(shooter.vx, shooter.vz)).toBeCloseTo(MOVEMENT.walkSpeed);
  });

  it('kills, and the dead stop acting', () => {
    const { world, state, shooter, target } = range();
    giveWeapon(shooter, TEST_ITEMS, 'rifle', [], 'round');
    giveWeapon(target, TEST_ITEMS, 'rifle', [], 'round');
    const aim = lookAt(shooter, 0, 1.62, 0);
    for (let i = 0; i < 3 && !target.health.dead; i++) {
      step(state, world, TEST_ITEMS, { [shooter.id]: input({ ...aim, fire: true }) });
    }
    expect(target.health.dead).toBe(true);
    // Aimed at the head.
    expect(state.events).toContainEqual({
      type: 'death',
      target: target.id,
      by: shooter.id,
      head: true,
    });
    step(state, world, TEST_ITEMS, { [target.id]: input({ fire: true, moveY: 1 }) });
    expect(heldWeapon(target)?.mag).toBe(30);
    expect(target.vz).toBe(0);
  });

  it('damages legs as well as the head', () => {
    const { world, state, shooter, target } = range();
    giveWeapon(shooter, TEST_ITEMS, 'rifle', [], 'round');
    const aim = lookAt(shooter, 0.11, 0.4, 0);
    step(state, world, TEST_ITEMS, { [shooter.id]: input({ ...aim, fire: true }) });
    expect(target.health.hp[LEFT_LEG]).toBeLessThan(65);
  });
});

describe('attachments', () => {
  const world = makeWorld();
  /** The test rifle with 3° of hip-fire and 0.05° of spread. */
  const spreadRifle = () => {
    const rifle = weaponDef(TEST_ITEMS, 'rifle');
    const stats = {
      ...rifle.stats,
      hipFire: pointsFor('hipFire', 3),
      accuracy: pointsFor('accuracy', 0.05),
    };
    return { ...rifle, stats };
  };

  it('changes the stats and the shot loudness', () => {
    const state = createState(1);
    const shooter = spawnCharacter(state, world, 0, 0);
    giveWeapon(shooter, TEST_ITEMS, 'rifle', ['suppressor', 'scope'], 'round');
    const s = weaponStats(TEST_ITEMS, heldWeapon(shooter)!, createWeaponStats());
    expect(s.loudness).toBeCloseTo(150 * 0.25);
    expect(s.recoilUp).toBeCloseTo(0.5);
    expect(s.aimTime).toBe(0.4);
    step(state, world, TEST_ITEMS, { [shooter.id]: input({ pitch: 1, fire: true }) });
    const shot = state.events.find((e) => e.type === 'shot');
    expect(shot?.type === 'shot' && shot.loudness).toBeCloseTo(37.5);
    // Half the rifle's kick of 1°.
    const kick =
      0.5 *
      RECOIL.scale *
      RECOIL.player *
      RECOIL.firstShot *
      (Math.PI / 180) *
      Math.exp((-10 * RECOIL.inBurst) / TICK_RATE);
    expect(shooter.recoil?.kickPitch).toBeCloseTo(kick, 6);
  });

  it('steadies the hip with a laser, not the spread', () => {
    const items = new Map(TEST_ITEMS).set('rifle', spreadRifle());
    const s = weaponStats(items, createWeapon(items, 'rifle', ['laser']), createWeaponStats());
    expect(s.hipSpread).toBeCloseTo(1.5);
    expect(s.aimSpread).toBeCloseTo(0.05, 4);
  });

  it('switches lasers on and off with the laser button, off losing their mods', () => {
    const items = new Map(TEST_ITEMS).set('rifle', spreadRifle());
    const state = createState(1);
    const shooter = spawnCharacter(state, world, 0, 0);
    giveWeapon(shooter, items, 'rifle', ['laser'], 'round');
    const w = heldWeapon(shooter)!;
    step(state, world, items, { [shooter.id]: input({ laser: true }) });
    expect(w.laserOff).toBe(true);
    expect(weaponStats(items, w, createWeaponStats()).hipSpread).toBeCloseTo(3);
    for (let i = 0; i < 12; i++) step(state, world, items, { [shooter.id]: input() });
    step(state, world, items, { [shooter.id]: input({ laser: true }) });
    expect(w.laserOff).toBeUndefined();
    expect(weaponStats(items, w, createWeaponStats()).hipSpread).toBeCloseTo(1.5);
    // Off, then the laser taken off: nothing left to be off.
    toggleLaser(w, items);
    detach(w, items, 'rightRail');
    expect(w.laserOff).toBeUndefined();
    expect(toggleLaser(w, items)).toBe(false);
  });

  it('switches a flashlight on and off, no faster than its delay, with a click', () => {
    const state = createState(1);
    const shooter = spawnCharacter(state, world, 0, 0);
    giveWeapon(shooter, TEST_ITEMS, 'rifle', ['light'], 'round');
    const w = heldWeapon(shooter)!;
    expect(w.lightOn).toBeUndefined(); // off until switched on
    let clicks = 0;
    let switched = 0;
    // the button mashed every tick for a second
    for (let i = 0; i < TICK_RATE; i++) {
      const was = w.lightOn;
      step(state, world, TEST_ITEMS, { [shooter.id]: input({ laser: true }) });
      if (w.lightOn !== was) switched++;
      clicks += state.events.filter((e) => e.type === 'click' && e.by === shooter.id).length;
    }
    expect(switched).toBe(3);
    expect(clicks).toBe(switched);
    // taken off, nothing is left on
    w.lightOn = true;
    detach(w, TEST_ITEMS, 'rightRail');
    expect(w.lightOn).toBeUndefined();
    expect(switchRail(w, TEST_ITEMS)).toBe(false);
  });

  it('steps a gun with both through laser, both, light, neither', () => {
    const w = createWeapon(TEST_ITEMS, 'rifle', []);
    w.attachments.leftRail = 'laser';
    w.attachments.rightRail = 'light';
    const now = () => `${w.laserOff ? '' : 'laser '}${w.lightOn ? 'light' : ''}`.trim();
    const steps = [now()];
    for (let i = 0; i < 4; i++) {
      switchRail(w, TEST_ITEMS);
      steps.push(now());
    }
    expect(steps).toEqual(['laser', 'laser light', 'light', '', 'laser']);
  });

  it('fills a bigger magazine, and reloads up to it', () => {
    const state = createState(1);
    const shooter = spawnCharacter(state, world, 0, 0);
    arm(shooter, 'rifle', 100, ['big-mag']);
    const w = heldWeapon(shooter)!;
    expect(w.mag).toBe(50);
    w.mag = 0;
    step(state, world, TEST_ITEMS, { [shooter.id]: input({ reload: true }) });
    // The big magazine's reload is 1.5 times as long.
    for (let i = 0; i < TICK_RATE * 2.9; i++) step(state, world, TEST_ITEMS, {});
    expect(w.mag).toBe(0);
    for (let i = 0; i < 4; i++) step(state, world, TEST_ITEMS, {});
    expect(w.mag).toBe(50);
    expect(carriedAmmo(shooter, 'round')).toBe(50);
  });

  it('hands back rounds that no longer fit when the magazine comes off', () => {
    const state = createState(1);
    const shooter = spawnCharacter(state, world, 0, 0);
    giveWeapon(shooter, TEST_ITEMS, 'rifle', ['big-mag'], 'round');
    const w = heldWeapon(shooter)!;
    w.reloading = 1;
    expect(detach(w, TEST_ITEMS, 'magazine')).toBe(20);
    expect(w.attachments.magazine).toBe(null);
    expect(w.mag).toBe(30);
    expect(w.reloading).toBe(0);
    expect(detach(w, TEST_ITEMS, 'magazine')).toBe(0);
  });

  it('hands back rounds when a barrel that adds them comes off or is swapped (AT-6)', () => {
    const rifle = weaponDef(TEST_ITEMS, 'rifle');
    const barrel = (id: string, magazine?: number) =>
      ({
        ...attachmentDef(TEST_ITEMS, 'big-mag'),
        id,
        slot: 'barrel',
        mods: { magazine },
      }) as ItemDef;
    const items = new Map(TEST_ITEMS)
      .set('rifle', { ...rifle, slots: [...rifle.slots!, 'barrel'] })
      .set('tube-barrel', barrel('tube-barrel', 2))
      .set('plain-barrel', barrel('plain-barrel'));
    const w = createWeapon(items, 'rifle', ['tube-barrel'], 'round');
    expect(w.mag).toBe(32);
    w.reloading = 1;
    expect(attach(w, items, 'plain-barrel')).toBe(2);
    expect(w.mag).toBe(30);
    expect(w.reloading).toBe(0);
    attach(w, items, 'tube-barrel');
    w.mag = 32;
    expect(detach(w, items, 'barrel')).toBe(2);
    expect(w.mag).toBe(30);
  });

  it("steps through a combo scope's sights with the sight button, cleared by an optic change", () => {
    const state = createState(1);
    const shooter = spawnCharacter(state, world, 0, 0);
    giveWeapon(shooter, TEST_ITEMS, 'rifle', ['combo-scope'], 'round');
    const w = heldWeapon(shooter)!;
    expect(sightsOf(w, TEST_ITEMS).map((s) => s.look?.zoom)).toEqual([4, 1]);
    expect(currentSight(w, TEST_ITEMS).look?.zoom).toBe(4);
    step(state, world, TEST_ITEMS, { [shooter.id]: input({ sight: true }) });
    expect(w.sight).toBe(1);
    const dot = currentSight(w, TEST_ITEMS);
    expect(dot.look?.zoom).toBe(1);
    // The red dot's own sight point, on the optic's mount.
    const mount = weaponDef(TEST_ITEMS, 'rifle').model.mounts!.optic!;
    expect(dot.point[1]).toBeCloseTo(mount[1] + 0.07);
    // Pressed again, back to the scope; a plain scope has nothing to switch to.
    step(state, world, TEST_ITEMS, { [shooter.id]: input({ sight: true }) });
    expect(w.sight).toBeUndefined();
    expect(switchSight(w, TEST_ITEMS)).toBe(true);
    attach(w, TEST_ITEMS, 'scope');
    expect(w.sight).toBeUndefined();
    expect(switchSight(w, TEST_ITEMS)).toBe(false);
  });

  it('only goes on guns it fits', () => {
    const state = createState(1);
    const shooter = spawnCharacter(state, world, 0, 0);
    giveWeapon(shooter, TEST_ITEMS, 'pistol', [], 'round');
    const w = heldWeapon(shooter)!;
    // The pistol has no optic slot, and the big magazine is for the rifle only.
    expect(() => attach(w, TEST_ITEMS, 'scope')).toThrow(/doesn't fit/);
    expect(() => attach(w, TEST_ITEMS, 'big-mag')).toThrow(/doesn't fit/);
    attach(w, TEST_ITEMS, 'suppressor');
    expect(w.attachments).toEqual({ ...noAttachments(), muzzle: 'suppressor' });
  });
});
