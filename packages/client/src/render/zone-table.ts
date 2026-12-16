import {
  ACTION_PITCHES,
  ACTION_SHARES,
  MED_SHARES,
  ARM_AIMS,
  ARM_JOINTS,
  ARM_PITCHES,
  SKULL,
  LAYERS,
  createWeapon,
  modelShapes,
  type ActionDef,
  type MedActionDef,
  type ArmGunHold,
  type ClipDef,
  type ItemDb,
  type ItemDef,
  type Layer,
  type ModelShape,
  type WeaponDef,
  hypot,
} from '@mes/shared';
import * as THREE from 'three';
import { TriangleBuilder } from './geometry';
import { createActionFrame, sampleAction } from './gun-actions';
import { gunModel, type GunModel } from './gun-model';
import { createMedFrame, medActionFor, medKindOf, sampleMedAction } from './med-actions';
import { Pose, holdGun, holdMed, type HeldAction, type Skeleton } from './skeleton-pose';
import { stanceZones, type StanceZones } from './stance-zones';

/*
 * The sim's zone table (CH-3g), shared sim/zone-table.ts, written by
 * `node scripts/anim-check.mjs --zones` (skeleton-pose.test.ts fails when it's out of date):
 *   arms per gun: every gun's hold drawn at the table's aims, pitches and torso layers, and
 *     the arm joints read off it;
 *   a shell per helmet: an upright cylinder round its model, from its rim to its top;
 *   the crouched and prone zones, posed from our clips (render/stance-zones.ts);
 *   arms per gun through each gun action (CH-6a): drawn at the low ready, looking level.
 * A tool, not per frame: allocates freely.
 */

/** The six arm joints in the sim's frame (side + right, height, forward), meters:
 * shoulder, elbow, wrist, left then right. */
export function armJoints(
  skeleton: Skeleton,
  gun: WeaponDef,
  aim: number,
  pitch: number,
  layer: Layer,
  /** Poses the body before the hold (a stance's clip); the rest pose without. */
  base?: (pose: Pose) => void,
): number[] {
  const { index } = skeleton;
  const pose = new Pose(skeleton);
  if (base) {
    base(pose);
    pose.update();
  }
  holdGun(pose, { kind: gun.hold ?? 'rifle', aim, pitch, tilt: 0, kick: 0 }, gun.model, layer);
  const v = new THREE.Vector3();
  return [
    index.upperArmL,
    index.forearmL,
    index.handL,
    index.upperArmR,
    index.forearmR,
    index.handR,
  ].flatMap((b) => {
    pose.position(b, v);
    return [v.x, v.y, -v.z];
  });
}

/**
 * A gun's arm joints (shoulder, elbow, wrist, left then right, sim's frame, meters) at share
 * of a gun action, held at the low ready, as the game draws it: the gun with its attachments.
 */
export function actionArmJoints(
  skeleton: Skeleton,
  gun: GunModel,
  action: ActionDef,
  share: number,
  pitch: number,
  layer: Layer,
): number[] {
  const { index } = skeleton;
  const pose = new Pose(skeleton);
  const held: HeldAction = { frame: createActionFrame(), gun };
  sampleAction(action, share, 2, held.frame);
  holdGun(pose, { kind: gun.hold, aim: 0, pitch, tilt: 0, kick: 0 }, gun, layer, held);
  pose.update();
  const v = new THREE.Vector3();
  return [
    index.upperArmL,
    index.forearmL,
    index.handL,
    index.upperArmR,
    index.forearmR,
    index.handR,
  ].flatMap((b) => {
    pose.position(b, v);
    return [v.x, v.y, -v.z];
  });
}

/**
 * The arm joints (shoulder, elbow, wrist, left then right, sim's frame, meters) at share of
 * a med action (CH-6b), as the game draws it: the gun low in the right hand, the left at its
 * places. The same for every gun and layer: the right hand holds every gun alike.
 */
export function medArmJoints(skeleton: Skeleton, action: MedActionDef, share: number): number[] {
  const { index } = skeleton;
  const pose = new Pose(skeleton);
  pose.update();
  sampleMedAction(action, share, medFrame);
  holdMed(pose, medFrame, null);
  pose.update();
  const v = new THREE.Vector3();
  return [
    index.upperArmL,
    index.forearmL,
    index.handL,
    index.upperArmR,
    index.forearmR,
    index.handR,
  ].flatMap((b) => {
    pose.position(b, v);
    return [v.x, v.y, -v.z];
  });
}
const medFrame = createMedFrame();

/**
 * Where the head (its skull zone's middle) is held off its rest place by a gun hold at an
 * aim and look (CH-6c): the upper body leans with the look and bends over the gun (the
 * hold's keys), the neck turning back. Side (+ right), up and forward, meters.
 */
export function headLook(
  skeleton: Skeleton,
  kind: ArmGunHold,
  aim: number,
  pitch: number,
): number[] {
  const { index } = skeleton;
  const skull = new THREE.Vector3(0, (SKULL.a[1] + SKULL.b[1]) / 2, -SKULL.a[2]);
  const rest = new Pose(skeleton);
  rest.update();
  const inHead = new THREE.Matrix4().fromArray(rest.world, index.head * 16).invert();
  const local = skull.clone().applyMatrix4(inHead);
  const pose = new Pose(skeleton);
  pose.update();
  const points = kind === 'pistol' ? PISTOL_POINTS : RIFLE_POINTS;
  holdGun(pose, { kind, aim, pitch, tilt: 0, kick: 0 }, points);
  pose.update();
  const at = local.applyMatrix4(new THREE.Matrix4().fromArray(pose.world, index.head * 16));
  return [at.x - skull.x, at.y - skull.y, -(at.z - skull.z)];
}
/** The aims and looks the head table is drawn at: the bend over the gun is no straight line. */
const HEAD_AIMS = [0, 0.5, 1];
const HEAD_PITCHES = Array.from({ length: 17 }, (_, i) => +(-1.4 + i * 0.175).toFixed(3));
/** Gun points for drawing a hold whose gun doesn't matter (the head's place). */
const RIFLE_POINTS = { grip: [0, 0, 0], support: [0, 0, -0.3], sight: [0, 0.08, -0.1] } as const;
const PISTOL_POINTS = { grip: [0, 0, 0], support: [0, 0, -0.03], sight: [0, 0.09, -0.05] } as const;

/** The table, in meters (sim/zone-table.ts stores it packed: zoneTableSource). */
export interface ZoneTable {
  /** Per hold: [aim][pitch] × both shoulders (6), which no gun moves. */
  shoulders: Record<ArmGunHold, number[]>;
  /** Per row: [layer][aim][pitch] × elbow and wrist, left then right (12). */
  rows: Record<string, number[]>;
  /** Each gun's row: guns with the same grip, support and sight points share one. */
  guns: Record<string, string>;
  /** Each helmet's shell (helmetShell). */
  helmets: Record<string, HelmetShell>;
  /** Each visor's shell (visorShell). */
  visors: Record<string, VisorShell>;
  /** The crouched and prone zones (stanceZones). */
  stances: StanceZones;
  /** Each gun's row in actions: guns whose actions put the arms in the same places share. */
  actionGuns: Record<string, string>;
  /** Per row, per action kind: [layer][pitch][share] × elbow and wrist, left then right (12). */
  actions: Record<string, Record<string, number[]>>;
  /** Each med, repair kit or plate: the med action it plays (CH-6b). */
  medItems: Record<string, string>;
  /** Per med action: [share] × shoulder, elbow and wrist, left then right (18). */
  meds: Record<
    string,
    number[]
  >; /** Per gun hold: [aim: low, aimed][pitch, ARM_PITCHES] × the head's side, up, forward (3). */
  headLook: Record<ArmGunHold, number[]>;
}

/**
 * A helmet's shell in the sim's frame (meters): an upright cylinder round its model, its
 * plan the smallest ellipse round it (middle on the head's center line), from the rim, the
 * model's bottom, to its top. Forward of the middle, half its width and depth, rim and top.
 */
export type HelmetShell = [
  forward: number,
  halfWidth: number,
  halfDepth: number,
  rim: number,
  top: number,
];

/** A model's corners in the sim's frame (side + right, height, forward). */
function corners(shapes: readonly ModelShape[]): number[][] {
  const b = new TriangleBuilder(false);
  for (const shape of shapes) b.shape(shape);
  const g = b.build();
  const p = g.getAttribute('position').array;
  g.dispose();
  const out: number[][] = [];
  for (let i = 0; i < p.length; i += 3) out.push([p[i]!, p[i + 1]!, -p[i + 2]!]);
  return out;
}

/**
 * A visor's shell in the sim's frame (meters): a helmet's shell (HelmetShell) cut off behind
 * the visor's rearmost point, so only its front is there. The plan is the ellipse whose part
 * in front of the cut is smallest round the model. Forward of the middle, half its width and
 * depth, bottom, top and the cut.
 */
export type VisorShell = [
  forward: number,
  halfWidth: number,
  halfDepth: number,
  bottom: number,
  top: number,
  back: number,
];

export function visorShell(def: ItemDef): VisorShell {
  const pts = corners(modelShapes(def.model));
  const ys = pts.map((p) => p[1]!);
  const plan = pts.map((p) => [p[0]!, p[2]!] as const);
  const back = Math.min(...plan.map((p) => p[1]));
  const front = Math.max(...plan.map((p) => p[1]));
  let best = { area: Infinity, f: back, hw: 0, hd: 0 };
  const search = (f0: number, f1: number, df: number, k0: number, k1: number, dk: number) => {
    for (let f = f0; f <= f1 + 1e-9; f += df)
      for (let k = Math.max(k0, 0.2); k <= k1 + 1e-9; k += dk) {
        let hw = 0;
        for (const [x, z] of plan) hw = Math.max(hw, hypot(x, (z - f) / k));
        // The part of the ellipse in front of the cut.
        const u = Math.max(-1, Math.min(1, (back - f) / (hw * k)));
        const area = hw * hw * k * (Math.acos(u) - u * Math.sqrt(1 - u * u));
        if (area < best.area) best = { area, f, hw, hd: hw * k };
      }
  };
  // The middle no further back than the head's (a visor wraps the face, not the skull).
  search(back - 0.2, front, 0.01, 0.4, 2, 0.05);
  const k = best.hd / best.hw;
  search(best.f - 0.01, best.f + 0.01, 0.001, k - 0.05, k + 0.05, 0.002);
  const up = (n: number) => Math.ceil(n * 1000 - 1e-6) / 1000;
  const mm = (n: number) => Math.round(n * 1000) / 1000 || 0;
  const down = (n: number) => Math.floor(n * 1000 + 1e-6) / 1000;
  return [
    mm(best.f),
    up(best.hw),
    up(best.hd),
    down(Math.min(...ys)),
    up(Math.max(...ys)),
    down(back),
  ];
}

export function helmetShell(def: ItemDef): HelmetShell {
  const pts = corners(modelShapes(def.model));
  const ys = pts.map((p) => p[1]!);
  const zs = pts.map((p) => p[2]!);
  // The smallest ellipse (by area) round the plan, over its middle and its depth per width:
  // searched coarse, then fine round the best.
  const plan = pts.map((p) => [p[0]!, p[2]!] as const);
  const z0 = Math.min(...zs);
  const z1 = Math.max(...zs);
  let best = { area: Infinity, f: (z0 + z1) / 2, k: 1, hw: 0, hd: 0 };
  const search = (f0: number, f1: number, df: number, k0: number, k1: number, dk: number) => {
    for (let f = f0; f <= f1 + 1e-9; f += df)
      for (let k = k0; k <= k1 + 1e-9; k += dk) {
        let hw = 0;
        for (const [x, z] of plan) hw = Math.max(hw, hypot(x, (z - f) / k));
        if (hw * hw * k < best.area) best = { area: hw * hw * k, f, k, hw, hd: hw * k };
      }
  };
  search(z0, z1, 0.01, 0.6, 1.6, 0.05);
  search(best.f - 0.01, best.f + 0.01, 0.001, best.k - 0.05, best.k + 0.05, 0.002);
  // Rounded out to the millimeter.
  const up = (n: number) => Math.ceil(n * 1000 - 1e-6) / 1000;
  const mm = (n: number) => Math.round(n * 1000) / 1000 || 0;
  return [
    mm(best.f),
    up(best.hw),
    up(best.hd),
    Math.floor(Math.min(...ys) * 1000 + 1e-6) / 1000,
    up(Math.max(...ys)),
  ];
}

export function zoneTable(
  skeleton: Skeleton,
  items: ItemDb,
  clips: readonly ClipDef[],
  actions: readonly ActionDef[],
  medActions: readonly MedActionDef[] = [],
): ZoneTable {
  const table: ZoneTable = {
    shoulders: { rifle: [], pistol: [] },
    rows: {},
    guns: {},
    helmets: {},
    visors: {},
    stances: stanceZones(skeleton, clips, items),
    actionGuns: {},
    actions: {},
    medItems: {},
    meds: {},
    headLook: { rifle: [], pistol: [] },
  };
  for (const kind of ['rifle', 'pistol'] as const)
    for (const aim of HEAD_AIMS)
      for (const pitch of HEAD_PITCHES)
        table.headLook[kind].push(...headLook(skeleton, kind, aim, pitch));
  const meds = new Map(medActions.map((a) => [a.id, a]));
  for (const a of medActions) {
    const row: number[] = [];
    for (let i = 0; i < MED_SHARES; i++)
      row.push(...medArmJoints(skeleton, a, i / (MED_SHARES - 1)));
    table.meds[a.id] = row;
  }
  for (const id of [...items.keys()].sort()) {
    const a = medKindOf(items, id) ? medActionFor(meds, items, id) : null;
    if (a) table.medItems[id] = a.id;
  }
  for (const def of [...items.values()].sort((a, b) => a.id.localeCompare(b.id)))
    if (def.type === 'armor' && def.slot === 'helmet') table.helmets[def.id] = helmetShell(def);
    else if (def.type === 'visor') table.visors[def.id] = visorShell(def);
  const byPoints = new Map<string, string>();
  const guns = [...items.values()]
    .filter((d): d is WeaponDef => d.type === 'weapon')
    .sort((a, b) => a.id.localeCompare(b.id));
  for (const gun of guns) {
    const hold = gun.hold ?? 'rifle';
    const key = JSON.stringify([hold, gun.model.grip, gun.model.support, gun.model.sight]);
    const same = byPoints.get(key);
    if (same) {
      table.guns[gun.id] = same;
      continue;
    }
    byPoints.set(key, gun.id);
    table.guns[gun.id] = gun.id;
    const row: number[] = [];
    for (const layer of LAYERS)
      for (const aim of ARM_AIMS)
        for (const pitch of ARM_PITCHES) {
          const j = armJoints(skeleton, gun, aim, pitch, layer);
          row.push(...[3, 4, 5, 6, 7, 8, 12, 13, 14, 15, 16, 17].map((k) => j[k]!));
        }
    table.rows[gun.id] = row;
    if (!table.shoulders[hold].length)
      for (const aim of ARM_AIMS)
        for (const pitch of ARM_PITCHES) {
          const j = armJoints(skeleton, gun, aim, pitch, 'bare');
          table.shoulders[hold].push(...[0, 1, 2, 9, 10, 11].map((k) => j[k]!));
        }
  }
  actionRows(table, skeleton, items, guns, actions);
  return table;
}

/** The gun actions' arms (CH-6a) into table: each kind its gun plays, at every layer and share. */
function actionRows(
  table: ZoneTable,
  skeleton: Skeleton,
  items: ItemDb,
  guns: readonly WeaponDef[],
  actions: readonly ActionDef[],
): void {
  const byPoints = new Map<string, string>();
  const mm = (v: readonly number[]): number[] => v.map((n) => Math.round(n * 1000));
  for (const def of guns) {
    const gun = gunModel(createWeapon(items, def.id), items);
    const key = JSON.stringify([
      gun.hold,
      gun.fed,
      mm(gun.grip),
      mm(gun.support),
      mm(gun.sight),
      mm(gun.well),
      mm(gun.magGrip),
    ]);
    const same = byPoints.get(key);
    if (same) {
      table.actionGuns[def.id] = same;
      continue;
    }
    byPoints.set(key, def.id);
    table.actionGuns[def.id] = def.id;
    const kinds: Record<string, number[]> = {};
    for (const kind of gun.fed
      ? (['reload', 'quick', 'check'] as const)
      : (['loose', 'check'] as const)) {
      const action = actions.find((a) => a.kind === kind && a.hold === gun.hold);
      if (!action) continue;
      const row: number[] = [];
      for (const layer of LAYERS)
        for (const pitch of ACTION_PITCHES)
          for (let i = 0; i < ACTION_SHARES; i++) {
            const j = actionArmJoints(skeleton, gun, action, i / (ACTION_SHARES - 1), pitch, layer);
            row.push(...[3, 4, 5, 6, 7, 8, 12, 13, 14, 15, 16, 17].map((k) => j[k]!));
          }
      kinds[kind] = row;
    }
    table.actions[def.id] = kinds;
  }
}

/**
 * Packs [..][share] × width numbers (meters) as ACTION_ARMS stores them: centimeters, each
 * share after the first as its step from the one before (hit-zones.ts → unpackShares).
 */
function packShares(
  nums: readonly number[],
  width: number,
  shares: number = ACTION_SHARES,
): number[] {
  const cm = nums.map((n) => Math.round(n * 100));
  const run = shares * width;
  return cm.map((n, i) => (i % run < width ? n : n - cm[i - width]!) || 0);
}

/**
 * Packs [..][pitch] × width numbers (meters) as sim/zone-table.ts stores them: centimeters,
 * each pitch after the first as its step from the one before (unpackArms undoes it).
 */
function pack(nums: readonly number[], width: number): number[] {
  const cm = nums.map((n) => Math.round(n * 100));
  const run = ARM_PITCHES.length * width;
  return cm.map((n, i) => (i % run < width ? n : n - cm[i - width]!) || 0);
}

/** sim/zone-table.ts's source for a table. */
export function zoneTableSource(table: ZoneTable): string {
  const per = ARM_AIMS.length * ARM_PITCHES.length;
  const lines = (nums: number[], width: number): string[] => {
    const out: string[] = [];
    for (let i = 0; i < nums.length; i += width) out.push(nums.slice(i, i + width).join(','));
    return out;
  };
  const entry = (name: string, nums: number[], width: number): string =>
    `  ${name}: [\n${lines(pack(nums, width), per * width)
      .map((l) => `    ${l},`)
      .join('\n')}\n  ],`;
  const st = table.stances;
  const nums = (list: readonly number[]): string => list.join(', ');
  return `// Generated by \`node scripts/anim-check.mjs --zones\` (CH-3g) from the client's drawn
// holds, helmets, visors and stances (client render/zone-table.ts): don't edit. skeleton-pose.test.ts fails
// when it's out of date. The arms are packed: centimeters, and each pitch after the first as
// its step from the one before (sim/hit-zones.ts unpacks them once).

/** Per hold: [aim][pitch] × both shoulders (left xyz, right xyz). */
export const ARM_SHOULDERS: Readonly<Record<'rifle' | 'pistol', readonly number[]>> = {
${(['rifle', 'pistol'] as const).map((h) => entry(h, table.shoulders[h], 6)).join('\n')}
};

/** Each gun's row in ARM_ROWS. */
export const ARM_GUNS: Readonly<Record<string, string>> = {
${Object.entries(table.guns)
  .map(([id, row]) => `  ${JSON.stringify(id)}: ${JSON.stringify(row)},`)
  .join('\n')}
};

/**
 * Per row: [layer: bare, armor, rig][aim][pitch] × elbow and wrist, left then right (xyz
 * each), in the sim's frame (side + right, height, forward).
 */
export const ARM_ROWS: Readonly<Record<string, readonly number[]>> = {
${Object.entries(table.rows)
  .map(([id, nums]) => entry(JSON.stringify(id), nums, ARM_JOINTS * 3))
  .join('\n')}
};

/** Each gun's row in ACTION_ARMS (CH-6a). */
export const ACTION_GUNS: Readonly<Record<string, string>> = {
${Object.entries(table.actionGuns)
  .map(([id, row]) => `  ${JSON.stringify(id)}: ${JSON.stringify(row)},`)
  .join('\n')}
};

/**
 * Gun actions' arms (CH-6a), per row and kind of action: [layer: bare, armor, rig][pitch,
 * ACTION_PITCHES][share, ACTION_SHARES from 0 to 1] × elbow and wrist, left then right (xyz
 * each), in the sim's frame. Packed as the arms are, each share after the first as its step
 * from the one before.
 */
export const ACTION_ARMS: Readonly<Record<string, Readonly<Record<string, readonly number[]>>>> = {
${Object.entries(table.actions)
  .map(
    ([id, kinds]) =>
      `  ${JSON.stringify(id)}: {\n${Object.entries(kinds)
        .map(([kind, nums]) => {
          const width = ARM_JOINTS * 3;
          const run = ACTION_SHARES * width;
          const packed = packShares(nums, width);
          const out: string[] = [];
          for (let i = 0; i < packed.length; i += run)
            out.push(`      ${packed.slice(i, i + run).join(',')},`);
          return `    ${kind}: [\n${out.join('\n')}\n    ],`;
        })
        .join('\n')}\n  },`,
  )
  .join('\n')}
};

/** The aims and looks HEAD_LOOK is drawn at (CH-6c). */
export const HEAD_LOOK_AIMS: readonly number[] = [${HEAD_AIMS.join(', ')}];
export const HEAD_LOOK_PITCHES: readonly number[] = [${HEAD_PITCHES.join(', ')}];

/**
 * Where a gun hold carries the head off its rest place (CH-6c, render/zone-table.ts →
 * headLook), per hold: [aim, HEAD_LOOK_AIMS][pitch, HEAD_LOOK_PITCHES] × side, up, forward
 * (meters).
 */
export const HEAD_LOOK: Readonly<Record<'rifle' | 'pistol', readonly number[]>> = {
${(['rifle', 'pistol'] as const)
  .map((k) => `  ${k}: [${table.headLook[k].map((n) => +n.toFixed(4)).join(',')}],`)
  .join('\n')}
};

/** The med action each med, repair kit and plate plays (CH-6b): its row in MED_ARMS. */
export const MED_ITEMS: Readonly<Record<string, string>> = {
${Object.entries(table.medItems)
  .map(([id, a]) => `  ${JSON.stringify(id)}: ${JSON.stringify(a)},`)
  .join('\n')}
};

/**
 * Med actions' arms (CH-6b), per action: [share, MED_SHARES from 0 to 1] × shoulder,
 * elbow and wrist, left then right (xyz each), in the sim's frame, standing. Packed as
 * ACTION_ARMS is.
 */
export const MED_ARMS: Readonly<Record<string, readonly number[]>> = {
${Object.entries(table.meds)
  .map(([id, nums]) => `  ${JSON.stringify(id)}: [${packShares(nums, 18, MED_SHARES).join(',')}],`)
  .join('\n')}
};

/**
 * Each helmet's shell, meters in the sim's frame: an upright cylinder, its plan an ellipse
 * with its middle this far forward, half as wide and deep as these; from the rim up to the
 * top.
 */
export const HELMET_SHELLS: Readonly<
  Record<
    string,
    readonly [forward: number, halfWidth: number, halfDepth: number, rim: number, top: number]
  >
> = {
${Object.entries(table.helmets)
  .map(([id, shell]) => `  ${JSON.stringify(id)}: [${shell.join(', ')}],`)
  .join('\n')}
};

/**
 * Each visor's shell, meters in the sim's frame: a helmet's shell (HELMET_SHELLS) from the
 * visor's bottom to its top, cut off behind \`back\` forward, so only its front is there.
 */
export const VISOR_SHELLS: Readonly<
  Record<
    string,
    readonly [
      forward: number,
      halfWidth: number,
      halfDepth: number,
      bottom: number,
      top: number,
      back: number,
    ]
  >
> = {
${Object.entries(table.visors)
  .map(([id, shell]) => `  ${JSON.stringify(id)}: [${shell.join(', ')}],`)
  .join('\n')}
};

/**
 * Crouched and prone (CH-5c, render/stance-zones.ts): each body capsule's ends (the head's
 * left out: headOffset moves it) where the stance's clip carries them, a then b, meters in
 * the sim's frame, in BODY_CAPSULES' order.
 */
export const STANCE_BODY: Readonly<Record<'crouch' | 'prone', readonly number[]>> = {
  crouch: [${nums(st.body.crouch)}],
  prone: [${nums(st.body.prone)}],
};

/** Where the stances carry the standing center line's points at LINE_HEIGHTS (bodyPoint). */
export const STANCE_LINE: Readonly<Record<'crouch' | 'prone', readonly number[]>> = {
  crouch: [${nums(st.line.crouch)}],
  prone: [${nums(st.line.prone)}],
};

/** Crouched: how far each shoulder joint moves (left xyz, then right), which empty hands and
 * a knife's follow. */
export const STANCE_SHOULDERS: readonly number[] = [${nums(st.shoulders)}];

/** Crouched: how far a gun's arm joints move (shoulder, elbow, wrist; left, then right), at
 * the low ready, then aimed, as its hold is drawn on the crouch. */
export const CROUCH_ARMS: Readonly<Record<'rifle' | 'pistol', readonly number[]>> = {
  rifle: [${nums(st.crouchArms.rifle)}],
  pistol: [${nums(st.crouchArms.pistol)}],
};

/** Prone: the arms as the clip lays them (shoulder, elbow, wrist; left, then right). */
export const PRONE_ARMS: readonly number[] = [${nums(st.proneArms)}];
`;
}
