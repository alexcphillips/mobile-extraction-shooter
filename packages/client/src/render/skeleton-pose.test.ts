import {
  ARM_AIMS,
  ARM_CAPSULES,
  ARM_GUNS,
  ARM_PITCHES,
  CHEST,
  HEAD,
  HIT_CAPSULES,
  LAYERS,
  LEFT_ARM,
  LEFT_LEG,
  RIGHT_ARM,
  RIGHT_LEG,
  STOMACH,
  HELMET_SHELLS,
  VISOR_SHELLS,
  OWN_HEAD_CROUCH,
  OWN_HEAD_MOVING,
  OWN_HEAD_PRONE,
  CROUCH_ARMS,
  PRONE_ARMS,
  STANCES,
  STANCE_BODY,
  STANCE_LINE,
  STANCE_SHOULDERS,
  gunArms,
  modelShapes,
  weaponDef,
  type HitCapsule,
  type ClipDef,
  type Layer,
  type WeaponDef,
} from '@mes/shared';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { wristOnKnife } from './knife-hold';
import { KNIFE_MODEL } from './player-models';
import { loadBody, loadClips, loadItems, loadSkeleton } from '../content';
import { headTable } from './head-table';
import { stanceZones } from './stance-zones';
import { armJoints, helmetShell, visorShell } from './zone-table';
import { TriangleBuilder } from './geometry';
import {
  ClipLayer,
  Pose,
  carryGun,
  compileClip,
  compileSkeleton,
  gunInHand,
  holdGun,
  armsDown,
  holdKnife,
} from './skeleton-pose';

const skeleton = compileSkeleton(loadSkeleton());
const body = loadBody();
/**
 * How far a blended arm joint may be from the drawn one between the table's pitches (m):
 * at the low ready and aimed, inside the arm capsules' radius; partway (a fraction of a
 * second, raising the gun), a little more.
 */
const ARM_BLEND_LIMIT = { held: 0.045, raising: 0.075 };
const { index } = skeleton;
const at = (pose: Pose, bone: number) => pose.position(bone, new THREE.Vector3()).toArray();
const close = (a: number[], b: number[], digits = 4, what?: string) =>
  a.forEach((n, i) => expect(n, what).toBeCloseTo(b[i]!, digits));

const clip = (patch: Partial<ClipDef>): ReturnType<typeof compileClip> =>
  compileClip(
    { formatVersion: 1, id: 'test', layer: 'upper', length: 1, loop: false, keys: {}, ...patch },
    skeleton,
  );

describe('skeleton', () => {
  it('stands 1.8 m tall in the T-pose, arms out along x', () => {
    const pose = new Pose(skeleton);
    close(at(pose, index.hips), [0, 0.91, 0]);
    close(at(pose, index.handR), [0.72, 1.43, 0]);
    close(at(pose, index.handL), [-0.72, 1.43, 0]);
    close(at(pose, index.footR), [0.1, 0.075, 0]);
    // At rest every skin matrix is the identity.
    close(
      Array.from(pose.skin),
      Array.from({ length: skeleton.count }, () => new THREE.Matrix4().toArray()).flat(),
    );
  });

  it("fits the sim's head zone to the drawn skull, and the neck under it (CH-3g)", () => {
    // In the sim's frame: side (+ right), height, forward; ours face −z.
    const corners = (shapes: ReturnType<typeof modelShapes>) => {
      const b = new TriangleBuilder(false);
      for (const shape of shapes) b.shape(shape);
      const p = b.build().getAttribute('position').array;
      const out: number[][] = [];
      for (let i = 0; i < p.length; i += 3) out.push([p[i]!, p[i + 1]!, -p[i + 2]!]);
      return out;
    };
    const parts = (group: string, names?: string[]) =>
      corners(
        modelShapes({
          parts: body.model.parts.filter(
            (p) => p.group === group && (!names || names.includes(p.name ?? '')),
          ),
        }),
      );
    const [head, neck] = HIT_CAPSULES.filter((c) => c.zone === HEAD);
    const fromAxis = (c: HitCapsule, p: number[]) => {
      const y = Math.max(c.a[1], Math.min(c.b[1], p[1]!));
      return Math.hypot(p[0]! - c.a[0], p[1]! - y, p[2]! - c.a[2]);
    };
    // The skull and hair (the ears and nose stick out) within 1.5 cm of the zone's surface
    // all round, crown and chin too: a shot that visibly misses the head misses it.
    const skull = parts('head', ['skull', 'hair']);
    let worst = 0;
    for (const p of skull) worst = Math.max(worst, Math.abs(fromAxis(head!, p) - head!.radius));
    const ys = skull.map((p) => p[1]!);
    worst = Math.max(
      worst,
      Math.abs(Math.max(...ys) - head!.b[1] - head!.radius),
      Math.abs(head!.a[1] - Math.min(...ys) - head!.radius),
    );
    expect(head!.face).toBe(true);
    expect(worst).toBeLessThan(0.016);
    // The neck: no wider than the drawn one, from the chest's top to the head's bottom.
    const gaiter = parts('neck');
    const neckHalf = Math.min(
      ...[0, 2].map((k) => Math.max(...gaiter.map((p) => Math.abs(p[k]!)))),
    );
    expect(neck!.radius).toBeLessThanOrEqual(neckHalf);
    expect(neck!.face).toBeUndefined();
    const chestTop = Math.max(
      ...HIT_CAPSULES.filter((c) => c.zone === CHEST).map((c) => {
        const half = Math.sqrt(c.radius ** 2 - c.a[0] ** 2);
        return c.b[1] + half;
      }),
    );
    expect(neck!.a[1] - neck!.radius).toBeLessThan(chestTop);
    expect(neck!.b[1] + neck!.radius).toBeGreaterThan(head!.a[1] - head!.radius);
  });

  it("fits each helmet's shell to its model (CH-3g)", () => {
    // Out of date (a helmet added or reshaped): run `node scripts/anim-check.mjs --zones`.
    for (const def of loadItems().values())
      if (def.type === 'armor' && def.slot === 'helmet')
        expect([...(HELMET_SHELLS[def.id] ?? [])], def.id).toEqual(helmetShell(def));
  }, 30_000);

  it("keeps our body's head table to the clips (CH-4b, CH-5a, CH-5c)", () => {
    // Out of date (a legs clip added or changed): run `node scripts/anim-check.mjs --head`.
    const table = headTable(skeleton, [...loadClips().values()]);
    expect(OWN_HEAD_MOVING.map((r) => [...r])).toEqual(table.moving);
    expect(OWN_HEAD_CROUCH.map((r) => [...r])).toEqual(table.crouch);
    expect([...OWN_HEAD_PRONE]).toEqual(table.prone);
  });

  it('keeps the crouched and prone zones to the clips (CH-5c)', () => {
    // Out of date (crouch-idle or prone-idle changed, or a body zone moved): run
    // `node scripts/anim-check.mjs --zones`.
    const got = stanceZones(skeleton, [...loadClips().values()], loadItems());
    for (const stance of STANCES) {
      expect([...STANCE_BODY[stance]]).toEqual(got.body[stance]);
      expect([...STANCE_LINE[stance]]).toEqual(got.line[stance]);
    }
    expect([...STANCE_SHOULDERS]).toEqual(got.shoulders);
    expect([...CROUCH_ARMS.rifle]).toEqual(got.crouchArms.rifle);
    expect([...CROUCH_ARMS.pistol]).toEqual(got.crouchArms.pistol);
    expect([...PRONE_ARMS]).toEqual(got.proneArms);
  });

  it("fits each visor's shell to its model (CH-3h)", () => {
    // Out of date (a visor added or reshaped): run `node scripts/anim-check.mjs --zones`.
    for (const def of loadItems().values())
      if (def.type === 'visor')
        expect([...(VISOR_SHELLS[def.id] ?? [])], def.id).toEqual(visorShell(def));
  }, 30_000);

  it("fits the sim's hit zones to the body", () => {
    // In the sim's frame: side (+ right), height, forward.
    const sim = (v: THREE.Vector3) => [v.x, v.y, -v.z];
    const rest = (bone: number) => sim(new Pose(skeleton).position(bone, new THREE.Vector3()));
    const zones = (zone: number) => HIT_CAPSULES.filter((c) => c.zone === zone);
    const top = (zone: number) => Math.max(...zones(zone).map((c) => c.b[1] + c.radius));
    const bottom = (zone: number) => Math.min(...zones(zone).map((c) => c.a[1] - c.radius));
    // The head is centered; the thorax reaches the neck and the stomach the hips' joint.
    expect(zones(HEAD)[0]!.a[0]).toBe(0);
    expect(top(CHEST)).toBeCloseTo(rest(index.neck)[1]!, 1);
    expect(bottom(STOMACH)).toBeLessThan(rest(index.thighR)[1]!);
    // Legs hang under the hip joints, down to the soles, in two meeting at the knee (CH-5c:
    // a bent leg is posed as drawn).
    for (const [zone, thigh, shin] of [
      [LEFT_LEG, index.thighL, index.shinL],
      [RIGHT_LEG, index.thighR, index.shinR],
    ] as const) {
      const [upper, lower] = zones(zone);
      expect(upper!.a[0]).toBeCloseTo(rest(thigh)[0]!, 1);
      expect(upper!.b[1] + upper!.radius).toBeGreaterThan(rest(thigh)[1]!);
      expect(upper!.a).toEqual(lower!.b);
      expect(upper!.a[1]).toBeCloseTo(rest(shin)[1]!, 1);
      expect(lower!.a[1] - lower!.radius).toBeCloseTo(0, 3);
    }

    // Arms with a knife or empty hands, for each layer worn (CH-3c): shoulder, elbow and
    // wrist of its pose. FIT_ZONES=1 prints the table for sim/hit-zones.ts.
    const posesFor: Record<'knife' | 'none', (layer: Layer) => Pose> = {
      knife: (layer) => {
        const pose = new Pose(skeleton);
        holdKnife(pose, KNIFE_MODEL.grip, -1, layer);
        return pose;
      },
      none: (layer) => {
        const pose = new Pose(skeleton);
        armsDown(pose, layer);
        return pose;
      },
    };
    const r3 = (n: number) => Math.round(n * 1000) / 1000 || 0;
    const table: string[] = [];
    for (const hold of ['knife', 'none'] as const)
      for (const layer of LAYERS) {
        const pose = posesFor[hold](layer);
        const arms: string[] = [];
        for (const [zone, bones] of [
          [LEFT_ARM, [index.upperArmL, index.forearmL, index.handL]],
          [RIGHT_ARM, [index.upperArmR, index.forearmR, index.handR]],
        ] as const) {
          const [shoulder, elbow, wrist] = bones.map((b) =>
            sim(pose.position(b, new THREE.Vector3())),
          );
          arms.push(
            `...arm(${zone === LEFT_ARM ? 'LEFT_ARM' : 'RIGHT_ARM'}, ${[shoulder!, elbow!, wrist!]
              .map((v) => `[${v.map(r3).join(', ')}]`)
              .join(', ')}),`,
          );
          if (import.meta.env.FIT_ZONES) continue;
          const [upper, fore] = ARM_CAPSULES[hold][layer].filter((c) => c.zone === zone);
          const what = `${hold} ${layer}`;
          close([...upper!.a], shoulder!, 2, what);
          close([...upper!.b], elbow!, 2, what);
          close([...fore!.a], elbow!, 2, what);
          close([...fore!.b], wrist!, 2, what);
        }
        table.push(`${hold} ${layer}:\n  ${arms.join('\n  ')}`);
      }
    if (import.meta.env.FIT_ZONES) console.log(table.join('\n'));
  });

  it("fits each gun's arm zones to its drawn hold, at every aim and look (CH-3g)", () => {
    // sim/zone-table.ts is the drawn joints at its aims, pitches and layers; the sim blends
    // between them. Out of date (a gun added or its points moved, a hold changed): run
    // `node scripts/anim-check.mjs --zones`.
    const items = loadItems();
    const guns = [...items.values()].filter((d): d is WeaponDef => d.type === 'weapon');
    const got = new Float64Array(18);
    type Where = 'grid' | 'held' | 'raising';
    const worst: Record<Where, { d: number; at: string }> = {
      grid: { d: 0, at: '' },
      held: { d: 0, at: '' },
      raising: { d: 0, at: '' },
    };
    const measure = (gun: WeaponDef, aim: number, pitch: number, layer: Layer, key: Where) => {
      const want = armJoints(skeleton, gun, aim, pitch, layer);
      gunArms(gun.id, gun.hold ?? 'rifle', layer, aim, pitch, got);
      for (let j = 0; j < 18; j += 3) {
        const d = Math.hypot(
          got[j]! - want[j]!,
          got[j + 1]! - want[j + 1]!,
          got[j + 2]! - want[j + 2]!,
        );
        if (d > worst[key].d)
          worst[key] = {
            d,
            at: `${gun.id} ${layer} aim ${aim} pitch ${pitch.toFixed(3)} joint ${j / 3}`,
          };
      }
    };
    for (const gun of guns) {
      expect(ARM_GUNS[gun.id], `${gun.id}: run anim-check --zones`).toBeDefined();
      for (const layer of LAYERS) {
        // On the table's samples, all of them: only its rounding to the centimeter.
        for (const aim of ARM_AIMS)
          for (const pitch of ARM_PITCHES) measure(gun, aim, pitch, layer, 'grid');
        // Between them, where a fight looks (within 0.7 of level): the blend holds.
        for (const aim of [0, 0.25, 0.75, 1])
          for (let i = 0; i < ARM_PITCHES.length - 1; i++) {
            const pitch = (ARM_PITCHES[i]! + ARM_PITCHES[i + 1]!) / 2;
            if (Math.abs(pitch) <= 0.7)
              measure(gun, aim, pitch, layer, aim % 1 ? 'raising' : 'held');
          }
      }
    }
    expect(worst.grid.d, `${worst.grid.at}: run anim-check --zones`).toBeLessThan(0.009);
    expect(worst.held.d, worst.held.at).toBeLessThan(ARM_BLEND_LIMIT.held);
    expect(worst.raising.d, worst.raising.at).toBeLessThan(ARM_BLEND_LIMIT.raising);
    // A minute or so with the whole suite running.
  }, 120_000);

  it("puts a bent pose's joints where they should be", () => {
    const pose = new Pose(skeleton);
    // Elbow bent 90° forward: the right forearm then points along −z.
    pose.applyClip(clip({ keys: { forearmR: [[0, 0, 90, 0]] } }), 0, 1);
    pose.update();
    close(at(pose, index.handR), [0.47, 1.43, -0.25]);
    // A rest-pose point on the hand moves with it.
    const p = new THREE.Vector3(0.8, 1.43, 0).applyMatrix4(
      new THREE.Matrix4().fromArray(pose.skin, index.handR * 16),
    );
    close(p.toArray(), [0.47, 1.43, -0.33]);
  });
});

describe('clips', () => {
  const swing = clip({
    layer: 'lower',
    loop: true,
    keys: {
      thighR: [
        [0, 40, 0, 0],
        [0.5, -40, 0, 0],
      ],
    },
    move: [
      [0, 0, 0, 0],
      [0.5, 0, -0.1, 0],
    ],
  });
  const thigh = (pose: Pose) =>
    new THREE.Euler().setFromQuaternion(pose.rotation(index.thighR, new THREE.Quaternion())).x /
    (Math.PI / 180);

  it('interpolates between keys and across a loop seam', () => {
    const pose = new Pose(skeleton);
    pose.applyClip(swing, 0.25, 1);
    pose.update();
    expect(thigh(pose)).toBeCloseTo(0, 3);
    expect(at(pose, index.hips)[1]).toBeCloseTo(0.86, 4);
    // From −40 at 0.5 back to +40 at 1.0 (= 0): halfway at 0.75, and 1.25 is 0.25 again.
    pose.reset();
    pose.applyClip(swing, 0.625, 1);
    pose.update();
    expect(thigh(pose)).toBeCloseTo(-20, 1);
    pose.reset();
    pose.applyClip(swing, 1.25, 1);
    pose.update();
    expect(thigh(pose)).toBeCloseTo(0, 3);
  });

  it('blends a clip over another by weight, and a layer crossfades', () => {
    const still = clip({ layer: 'lower', keys: { thighR: [[0, 0, 0, 0]] } });
    const pose = new Pose(skeleton);
    pose.applyClip(still, 0, 1);
    pose.applyClip(swing, 0, 0.5);
    pose.update();
    expect(thigh(pose)).toBeCloseTo(20, 1);

    const layer = new ClipLayer();
    layer.play(still, 0);
    layer.play(swing, 0.2);
    layer.advance(0.1, 0); // halfway through the fade, at time 0 of the swing
    pose.reset();
    layer.apply(pose);
    pose.update();
    expect(thigh(pose)).toBeCloseTo(20, 1);
  });
});

describe('IK and the gun', () => {
  it('reaches a target with the hand turned as asked, elbow down', () => {
    const pose = new Pose(skeleton);
    const to = new THREE.Vector3(0.15, 1.25, -0.4);
    const turn = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.3, 1.2, 0.1, 'YXZ'));
    pose.reach(
      index.upperArmR,
      index.forearmR,
      index.handR,
      to,
      new THREE.Vector3(0.25, -1, 0.15),
      turn,
    );
    close(at(pose, index.handR), to.toArray(), 3);
    expect(pose.rotation(index.handR, new THREE.Quaternion()).angleTo(turn)).toBeLessThan(1e-3);
    expect(at(pose, index.forearmR)[1]).toBeLessThan(1.43);
    // The bones keep their lengths.
    const u = pose.position(index.upperArmR, new THREE.Vector3());
    const l = pose.position(index.forearmR, new THREE.Vector3());
    expect(u.distanceTo(l)).toBeCloseTo(0.28, 4);
  });

  it('holds a rifle aimed with its sight under the eye, butt in the shoulder, hands on it', () => {
    const akm = weaponDef(loadItems(), 'akm').model;
    for (const pitch of [0, 0.4, -0.4]) {
      const pose = new Pose(skeleton);
      holdGun(pose, { kind: 'rifle', aim: 1, pitch, tilt: 0, kick: 0 }, akm);
      const gun = new THREE.Matrix4().fromArray(pose.weapon);
      const p = (v: readonly number[]) => new THREE.Vector3(...v).applyMatrix4(gun);
      // The eye: 0.12 over the neck joint and 0.09 forward; the sight just right and under it,
      // on the line where it looks.
      const eye = new THREE.Vector3(...at(pose, index.neck)).add(new THREE.Vector3(0, 0.12, -0.09));
      // Seen along the look (turned back by the pitch), the sight is ahead of the eye.
      const sight = p(akm.sight)
        .sub(eye)
        .applyAxisAngle(new THREE.Vector3(1, 0, 0), -pitch);
      close([sight.x, sight.y], [0.07, -0.02], 3);
      expect(sight.z).toBeLessThan(-0.1);
      const ahead = p([0, 0, -1]).sub(p([0, 0, 0]));
      expect(Math.asin(ahead.y)).toBeCloseTo(pitch, 3);
      if (pitch === 0) {
        // The butt (0.33 behind the grip) is 6 cm in front of the right shoulder joint.
        const butt = p([0, 0, akm.grip[2] + 0.33]);
        expect(butt.z - at(pose, index.upperArmR)[2]!).toBeCloseTo(-0.06, 3);
      }
      // The right hand on the grip; the left on the support point, or back along the
      // handguard from it where the arm doesn't reach (looking well up).
      const { grip, support } = akm;
      close(
        at(pose, index.handR),
        p([grip[0] + 0.02, grip[1] + 0.03, grip[2] + 0.07]).toArray(),
        3,
      );
      const left = new THREE.Vector3(...at(pose, index.handL)).applyMatrix4(gun.clone().invert());
      close([left.x, left.y], [support[0], support[1] - 0.03], 3);
      expect(left.z - (support[2] + 0.07)).toBeGreaterThan(-1e-3);
      expect(left.z - (support[2] + 0.07)).toBeLessThan(0.1);
    }
  });

  it('carries the gun in the hand where the hand held it, and slashes from the shoulder', () => {
    const pose = new Pose(skeleton);
    const grip = [0, -0.07, 0.05] as const;
    holdGun(
      pose,
      { kind: 'rifle', aim: 1, pitch: 0, tilt: 0, kick: 0 },
      {
        grip,
        support: [0, -0.04, -0.27],
        sight: [0, 0.06, -0.19],
      },
    );
    const held = Array.from(pose.weapon);
    carryGun(pose, gunInHand(grip, new THREE.Matrix4()));
    close(Array.from(pose.weapon), held, 3);
  });

  it('holds a knife ready, slashes across at full stretch, and keeps the knife in hand', () => {
    const grip = [0, -0.055, 0.005] as const;
    const pose = new Pose(skeleton);
    holdKnife(pose, grip);
    close(at(pose, index.handR), [0.14, 1.14, -0.28], 3);
    close(at(pose, index.handL), [-0.05, 1.3, -0.3], 3);
    // The knife's grip is in the right fist: the wrist where the fist's model has it, the
    // blade lying sideways, in and forward, the palm down (the back of the hand up).
    const weapon = new THREE.Matrix4().fromArray(pose.weapon);
    const wrist = wristOnKnife(grip, new THREE.Vector3()).applyMatrix4(weapon);
    close(wrist.toArray(), at(pose, index.handR), 3);
    const blade = new THREE.Vector3(0, 0, -1).transformDirection(weapon);
    expect(blade.x).toBeLessThan(-0.7);
    expect(blade.z).toBeLessThan(-0.4);
    expect(Math.abs(blade.y)).toBeLessThan(0.2);
    expect(new THREE.Vector3(1, 0, 0).transformDirection(weapon).y).toBeGreaterThan(0.9);
    // The slash: level from out to the right, through the middle at 0.5, to the left;
    // every point in reach, and the guard stays up.
    const path = [0, 0.5, 1].map((p) => {
      const slash = new Pose(skeleton);
      holdKnife(slash, grip, p);
      close(at(slash, index.handL), [-0.05, 1.3, -0.3], 3);
      return at(slash, index.handR);
    });
    close(path[0]!, [0.34, 1.3, -0.18], 3);
    close(path[1]!, [0.02, 1.3, -0.47], 3);
    close(path[2]!, [-0.17, 1.22, -0.3], 3);
    // The blade goes from right to left, its edge leading.
    const axes = [0, 1].map((p) => {
      const slash = new Pose(skeleton);
      holdKnife(slash, grip, p);
      const m = new THREE.Matrix4().fromArray(slash.weapon);
      return new THREE.Vector3(0, 0, -1).transformDirection(m).x;
    });
    expect(axes[0]).toBeGreaterThan(0.4);
    expect(axes[1]).toBeLessThan(-0.4);
    const mid = new Pose(skeleton);
    holdKnife(mid, grip, 0.5);
    const edge = new THREE.Vector3(0, -1, 0).transformDirection(
      new THREE.Matrix4().fromArray(mid.weapon),
    );
    expect(edge.x).toBeLessThan(-0.5);
  });
});
