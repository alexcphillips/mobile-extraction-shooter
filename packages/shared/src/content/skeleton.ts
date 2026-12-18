import { z } from 'zod';
import type { ContentFormat } from './format';
import { partSchema } from './models';
import { hexColorSchema, idSchema } from './schema';

/*
 * Our own character skeleton and animation clips (CH-1, 2026-11-13): content/characters/
 * skeleton.json and content/animations/*.json. Data only; the player that poses a body
 * from them is the client's (render/skeleton-pose.ts).
 *
 * Frame: meters, y up, the character faces −z, so +x is its right (L bones are on −x);
 * feet on y = 0. The rest pose is a T-pose (arms out along x, palms down) with every
 * bone's rest rotation the identity, so a bone's rest offset is a plain translation from
 * its parent and anything modeled on the rest pose (body pieces, gear, plating) is in the
 * same frame as the world, shifted by the bone's rest position.
 *
 * Rotations are degrees [x, y, z], applied as three.js Euler order 'YXZ' (yaw, then pitch,
 * then roll), as everywhere else in content.
 */

/** Every bone, parents before children. No fingers or toes. */
export const SKELETON_BONES = [
  'hips',
  'spine',
  'chest',
  'neck',
  'head',
  'clavicleL',
  'upperArmL',
  'forearmL',
  'handL',
  'clavicleR',
  'upperArmR',
  'forearmR',
  'handR',
  'thighL',
  'shinL',
  'footL',
  'thighR',
  'shinR',
  'footR',
] as const;
export type SkeletonBone = (typeof SKELETON_BONES)[number];

/** The bones the legs layer moves (with the hips' move); the upper-body layer moves the rest. */
export const LOWER_BONES: readonly SkeletonBone[] = [
  'hips',
  'thighL',
  'shinL',
  'footL',
  'thighR',
  'shinR',
  'footR',
];

/** Worn gear's slots and the bone each rides. The gun has its own handle, posed in code. */
export const MOUNT_SLOTS = ['helmet', 'armor', 'rig', 'backpack'] as const;
export type MountSlot = (typeof MOUNT_SLOTS)[number];

export const SKELETON_FORMAT_VERSION = 1;
export const CLIP_FORMAT_VERSION = 1;

const finite = z.number().refine(Number.isFinite, 'must be a finite number');
const vec3 = z.tuple([finite, finite, finite]);
const boneName = z.enum(SKELETON_BONES);

const limitsSchema = z
  .strictObject({ min: vec3, max: vec3 })
  .refine((l) => l.min.every((m, i) => m <= l.max[i]!), 'each min must be at most its max');

const boneSchema = z.strictObject({
  name: boneName,
  /** null only for the hips, the root. */
  parent: boneName.nullable(),
  /** From the parent's rest position (the character's feet for the hips), in meters. */
  offset: vec3,
  /** What its rotation may be, in degrees per axis, for the animation checks. */
  limits: limitsSchema.optional(),
});
export type SkeletonBoneDef = z.infer<typeof boneSchema>;

export const skeletonSchema = z
  .strictObject({
    formatVersion: z.number(),
    bones: z.array(boneSchema),
    mounts: z.strictObject({
      helmet: boneName,
      armor: boneName,
      rig: boneName,
      backpack: boneName,
    }),
    /**
     * The volume the head is built round, in the head bone's frame: the body's head pieces
     * stay inside it and head gear goes over it (the fit check reads its middle). The sim's
     * head zone is fitted to the drawn skull inside it (CH-3g, sim/hit-zones.ts).
     */
    headVolume: z.strictObject({ a: vec3, b: vec3, radius: finite }),
  })
  .superRefine((s, ctx) => {
    const seen = new Set<string>();
    s.bones.forEach((b, i) => {
      if (seen.has(b.name))
        ctx.addIssue({ code: 'custom', path: ['bones', i], message: `${b.name} twice` });
      if (b.name === 'hips' ? b.parent !== null : b.parent === null || !seen.has(b.parent))
        ctx.addIssue({
          code: 'custom',
          path: ['bones', i, 'parent'],
          message:
            b.name === 'hips'
              ? 'the hips are the root (parent null)'
              : 'the parent must be a bone listed before it',
        });
      seen.add(b.name);
    });
    for (const name of SKELETON_BONES)
      if (!seen.has(name)) ctx.addIssue({ code: 'custom', path: ['bones'], message: `no ${name}` });
  });
export type SkeletonDef = z.infer<typeof skeletonSchema>;

export const SKELETON_FORMAT: ContentFormat<SkeletonDef> = {
  kind: 'skeleton',
  version: SKELETON_FORMAT_VERSION,
  schema: skeletonSchema,
  migrations: {},
};

/** A key: time in seconds, then [x, y, z] (degrees for a bone, meters for the move). */
const keySchema = z.tuple([finite, finite, finite, finite]);
const keysSchema = z.array(keySchema).min(1);

export const clipSchema = z
  .strictObject({
    formatVersion: z.number(),
    id: idSchema,
    /** Legs and stance, or an action over any stance. */
    layer: z.enum(['lower', 'upper']),
    /** Seconds. A loop's last key blends into its first across the seam. */
    length: finite.refine((n) => n > 0, 'must be greater than 0'),
    loop: z.boolean(),
    /** Each bone's rotation keys; bones without keys stay as they were. */
    keys: z.partialRecord(boneName, keysSchema),
    /** The hips moved off their rest place (bounce, crouching), legs layer only. */
    move: keysSchema.optional(),
    /**
     * A cycle's ground speed (m/s), legs layer only: a planted foot moves back at it, so the
     * player plays the clip at the body's speed over this and the feet don't slide.
     */
    speed: finite.refine((n) => n > 0, 'must be greater than 0').optional(),
  })
  .superRefine((c, ctx) => {
    if (c.speed !== undefined && c.layer !== 'lower')
      ctx.addIssue({ code: 'custom', path: ['speed'], message: 'only the legs layer has a speed' });
    const tracks: [string, readonly (readonly number[])[]][] = Object.entries(c.keys).map(
      ([bone, keys]) => [bone, keys!],
    );
    if (c.move) tracks.push(['move', c.move]);
    for (const [bone, keys] of tracks) {
      const path = bone === 'move' ? ['move'] : ['keys', bone];
      if (bone !== 'move') {
        const lower = LOWER_BONES.includes(bone as SkeletonBone);
        if (lower !== (c.layer === 'lower'))
          ctx.addIssue({
            code: 'custom',
            path,
            message: `${bone} belongs to the ${lower ? 'lower' : 'upper'} layer`,
          });
      } else if (c.layer !== 'lower') {
        ctx.addIssue({ code: 'custom', path, message: 'only the lower layer moves the hips' });
      }
      keys.forEach((k, i) => {
        const t = k[0]!;
        if (t < 0 || t > c.length)
          ctx.addIssue({ code: 'custom', path: [...path, i], message: 'time outside the clip' });
        if (i > 0 && t <= keys[i - 1]![0]!)
          ctx.addIssue({ code: 'custom', path: [...path, i], message: 'times must go up' });
      });
    }
  });
export type ClipDef = z.infer<typeof clipSchema>;

export const CLIP_FORMAT: ContentFormat<ClipDef> = {
  kind: 'animation clip',
  version: CLIP_FORMAT_VERSION,
  schema: clipSchema,
  migrations: {},
};

/*
 * Gun actions (CH-6a): content/actions/*.json, what the hands do with a gun while it's
 * reloaded or its magazine checked, keyed over the action's share of its time (0 to 1, so
 * one clip fits any gun's reload time). Unlike a clip they key no bones: the gun's move off
 * its hold, where the left hand goes, and where the magazine is; the right hand stays on the
 * grip, and code puts both hands on their places by IK, so they can't drift off the gun.
 */
export const ACTION_FORMAT_VERSION = 1;

/** Where the left hand can go: on the gun (its support point, its magazine well, the
 * magazine wherever it is) or on the body (a pouch at the front of the belt, the chest). */
export const ACTION_PLACES = ['support', 'well', 'mag', 'pouch', 'chest'] as const;
export type ActionPlace = (typeof ACTION_PLACES)[number];

/** Where the magazine is: in the gun, in the left hand, or out of sight (stowed or not yet
 * out). */
export const MAG_STATES = ['in', 'hand', 'hidden'] as const;
export type MagState = (typeof MAG_STATES)[number];

const share = finite.refine((n) => n >= 0 && n <= 1, 'must be from 0 to 1');

export const actionSchema = z
  .strictObject({
    formatVersion: z.number(),
    id: idSchema,
    /** What it plays for: a reload from a magazine, rounds loaded one by one, or a check. */
    kind: z.enum(['reload', 'loose', 'check']),
    hold: z.enum(['rifle', 'pistol']),
    /**
     * The gun's move off its hold: share, then right, up and forward-back (+ back) meters
     * in the character's frame, then degrees about the grip in the gun's frame: muzzle up
     * (x), muzzle left (y) and rolled top to the left (z). Eased between keys.
     */
    gun: z.array(z.tuple([share, finite, finite, finite, finite, finite, finite])).min(1),
    /** The left hand: share, place, then the wrist moved off it in the place's frame (m). */
    left: z.array(z.tuple([share, z.enum(ACTION_PLACES), finite, finite, finite])).min(1),
    /** The magazine: share and where it is, until the next key. */
    mag: z.array(z.tuple([share, z.enum(MAG_STATES)])).min(1),
  })
  .superRefine((a, ctx) => {
    for (const track of ['gun', 'left', 'mag'] as const) {
      const keys = a[track];
      if (keys[0]![0] !== 0)
        ctx.addIssue({ code: 'custom', path: [track, 0], message: 'the first key is at 0' });
      keys.forEach((k, i) => {
        if (i > 0 && k[0] <= keys[i - 1]![0])
          ctx.addIssue({ code: 'custom', path: [track, i], message: 'shares must go up' });
      });
    }
    // It starts and ends as the hold has it, so it blends in and out of the hold.
    const first = a.left[0]!;
    const last = a.left[a.left.length - 1]!;
    for (const [k, i] of [
      [first, 0],
      [last, a.left.length - 1],
    ] as const)
      if (k[1] !== 'support')
        ctx.addIssue({ code: 'custom', path: ['left', i], message: 'starts and ends on support' });
    if (a.mag[a.mag.length - 1]![1] !== 'in' && a.kind !== 'loose')
      ctx.addIssue({ code: 'custom', path: ['mag'], message: 'ends with the magazine in' });
  });
export type ActionDef = z.infer<typeof actionSchema>;

export const HOLD_FORMAT_VERSION = 1;

/** Keys rising in their first number (a share or a pitch), the first at or below from. */
function rising(
  keys: readonly (readonly number[])[],
  path: (string | number)[],
  ctx: z.RefinementCtx,
): void {
  keys.forEach((k, i) => {
    if (i > 0 && k[0]! <= keys[i - 1]![0]!)
      ctx.addIssue({ code: 'custom', path: [...path, i], message: 'keys must go up' });
  });
}

/**
 * One stance of a hold (CH-6c): keyed over the look's pitch (radians, up +), blended
 * straight between keys and held past the ends. The gun's move off the code hold, in the
 * gun's own frame (meters: right, up, back along the bore, so a move along it keeps aimed
 * sights on the eye line), then its turn about the grip (degrees: muzzle up, muzzle left,
 * rolled top left); which way each elbow points (the IK's pole, character's frame); and
 * how far the upper body bends over the gun.
 */
const holdStance = z.strictObject({
  gun: z.array(z.tuple([finite, finite, finite, finite, finite, finite, finite])).min(1),
  elbowL: z.array(z.tuple([finite, finite, finite, finite])).min(1),
  elbowR: z.array(z.tuple([finite, finite, finite, finite])).min(1),
  /** The upper body bent further forward over the gun (degrees), on top of the look's lean;
   * the neck turns back by as much, so the head still looks where it looks. */
  bend: z.array(z.tuple([finite, finite])).min(1),
});

/**
 * A gun hold's keys over the look (CH-6c, content/holds): the low ready and aimed, blended
 * by how far aimed. The code hold (render/skeleton-pose.ts → holdGun) places the gun from
 * the eye and shoulder; these shape it where the arms would go into the body or gear.
 */
export const holdKeysSchema = z
  .strictObject({
    formatVersion: z.number(),
    id: z.enum(['rifle', 'pistol']),
    low: holdStance,
    aim: holdStance,
  })
  .superRefine((h, ctx) => {
    for (const stance of ['low', 'aim'] as const)
      for (const track of ['gun', 'elbowL', 'elbowR', 'bend'] as const)
        rising(h[stance][track], [stance, track], ctx);
  });
export type HoldKeysDef = z.infer<typeof holdKeysSchema>;

export const HOLD_FORMAT: ContentFormat<HoldKeysDef> = {
  kind: 'gun hold',
  version: HOLD_FORMAT_VERSION,
  schema: holdKeysSchema,
  migrations: {},
};

export const MED_ACTION_FORMAT_VERSION = 1;

/**
 * Med actions (CH-6b): what the body does while using a med, a repair kit or fitting a
 * plate (Character.using), one per kind of use however hurt (the user's call). The gun stays
 * in the right hand, held low; the left hand works the item. The kinds: a med's effect, an
 * armor repair or a plate going in.
 */
export const MED_ACTION_KINDS = ['bandage', 'surgery', 'heal', 'repair'] as const;
export type MedActionKind = (typeof MED_ACTION_KINDS)[number];

/** Where the left hand can go, on the body: hanging at the side (where it starts and ends),
 * a pouch at the front of the belt, held up in front of the chest, working in front of the
 * body below the chest, or at the front plate. */
export const MED_PLACES = ['side', 'pouch', 'chest', 'belly', 'plate'] as const;
export type MedPlace = (typeof MED_PLACES)[number];

/** Where the item is: in the left hand, or out of sight (not yet out, or put away/used). */
export const ITEM_STATES = ['hand', 'hidden'] as const;
export type ItemState = (typeof ITEM_STATES)[number];

export const medActionSchema = z
  .strictObject({
    formatVersion: z.number(),
    id: idSchema,
    kind: z.enum(MED_ACTION_KINDS),
    /** Items that play this action rather than their kind's (a tourniquet isn't a bandage). */
    items: z.array(idSchema).optional(),
    /** The left hand: share, place, then the wrist moved off it in the chest's frame (m). */
    left: z.array(z.tuple([share, z.enum(MED_PLACES), finite, finite, finite])).min(1),
    /** The item: share and where it is, until the next key. */
    item: z.array(z.tuple([share, z.enum(ITEM_STATES)])).min(1),
  })
  .superRefine((a, ctx) => {
    for (const track of ['left', 'item'] as const) {
      const keys = a[track];
      if (keys[0]![0] !== 0)
        ctx.addIssue({ code: 'custom', path: [track, 0], message: 'the first key is at 0' });
      keys.forEach((k, i) => {
        if (i > 0 && k[0] <= keys[i - 1]![0])
          ctx.addIssue({ code: 'custom', path: [track, i], message: 'shares must go up' });
      });
    }
    // It starts and ends with the hand at the side and nothing in it.
    const ends = [0, a.left.length - 1];
    for (const i of ends)
      if (a.left[i]![1] !== 'side')
        ctx.addIssue({ code: 'custom', path: ['left', i], message: 'starts and ends at the side' });
    if (a.item[0]![1] !== 'hidden' || a.item[a.item.length - 1]![1] !== 'hidden')
      ctx.addIssue({ code: 'custom', path: ['item'], message: 'starts and ends hidden' });
  });
export type MedActionDef = z.infer<typeof medActionSchema>;

export const MED_ACTION_FORMAT: ContentFormat<MedActionDef> = {
  kind: 'med action',
  version: MED_ACTION_FORMAT_VERSION,
  schema: medActionSchema,
  migrations: {},
};

export const ACTION_FORMAT: ContentFormat<ActionDef> = {
  kind: 'gun action',
  version: ACTION_FORMAT_VERSION,
  schema: actionSchema,
  migrations: {},
};

/*
 * The body (CH-2, 2026-11-13): content/characters/body.json, rigid faceted pieces, one or
 * more parts per bone, modeled in the rest pose (the skeleton's frame) like worn gear. Each
 * part's `group` names its bone, which it moves rigidly with. Edited in the item editor
 * (its "Body" entry, the model tab only).
 */

/** The outfit colors a body is drawn in (enemy outfits pick them; Outfit in enemies.ts). */
export const OUTFIT_SLOTS = ['skin', 'top', 'bottom', 'hands', 'feet'] as const;
export type OutfitSlot = (typeof OUTFIT_SLOTS)[number];

/** Which outfit color a bone's pieces take. */
export function outfitSlotOf(bone: SkeletonBone): OutfitSlot {
  // The neck wears the top's color: a neck gaiter covers it (CH-3f), so no neck shows.
  if (bone === 'head') return 'skin';
  if (bone === 'handL' || bone === 'handR') return 'hands';
  if (bone === 'footL' || bone === 'footR') return 'feet';
  if (LOWER_BONES.includes(bone)) return 'bottom';
  return 'top';
}

export const BODY_FORMAT_VERSION = 1;

export const bodySchema = z
  .strictObject({
    formatVersion: z.number(),
    /**
     * The outfit the parts are colored in. Another outfit tints each part by its slot:
     * the part's color times the outfit's over this one's, per channel, so a piece's
     * shades keep their ratios.
     */
    colors: z.strictObject({
      skin: hexColorSchema,
      top: hexColorSchema,
      bottom: hexColorSchema,
      hands: hexColorSchema,
      feet: hexColorSchema,
    }),
    model: z.strictObject({ parts: z.array(partSchema).min(1) }),
    /**
     * Surface detail drawn only where the body is seen close and never fought (the lobby,
     * CS-7): seams, snaps, buckles, folds. It never changes the outline, so the raid, the
     * fit check and the hit zones read `model` alone.
     */
    detail: z.strictObject({ parts: z.array(partSchema) }).optional(),
  })
  .superRefine((b, ctx) => {
    const check = (
      list: 'model' | 'detail',
      parts: readonly { group?: string | undefined; hiddenBy?: unknown }[],
    ) =>
      parts.forEach((p, i) => {
        if (!SKELETON_BONES.includes(p.group as SkeletonBone))
          ctx.addIssue({
            code: 'custom',
            path: [list, 'parts', i, 'group'],
            message: `a body part's group is its bone (${SKELETON_BONES.join(', ')})`,
          });
        if (p.hiddenBy)
          ctx.addIssue({
            code: 'custom',
            path: [list, 'parts', i, 'hiddenBy'],
            message: 'body parts are never hidden by attachments',
          });
      });
    check('model', b.model.parts);
    if (b.detail) check('detail', b.detail.parts);
  });
export type BodyDef = z.infer<typeof bodySchema>;

export const BODY_FORMAT: ContentFormat<BodyDef> = {
  kind: 'body',
  version: BODY_FORMAT_VERSION,
  schema: bodySchema,
  migrations: {},
};
