import { z } from 'zod';
import type { ContentFormat } from './format';
import { convexHull } from './hull';

/*
 * Map and prefab files (content/maps, content/prefabs). Units are meters; angles are
 * degrees, so files are easy to read and write by hand. y is up, and yaw 0 faces −z.
 * Every shape's pos is the center of its base, so y is where it stands.
 *
 * Rotation is yaw, then pitch, then roll (three.js Euler order 'YXZ'). Box and cylinder
 * may tilt (pitch and roll), which turns them about their center (pos raised by half the
 * height). Prefabs and groups may too (2026-11-05), about their pos, taking all they hold
 * with them. Doors in them become panels fixed shut; ladders, glass and buildings
 * can't be in them. A tilted solid collides as a slab, with a sloped top and
 * underside over an upright footprint, or not at all with collide: false.
 */

const finite = z.number().refine(Number.isFinite, 'must be a finite number');
const positive = finite.refine((n) => n > 0, 'must be greater than 0');
const vec2 = z.tuple([finite, finite]);
const vec3 = z.tuple([finite, finite, finite]);
const size3 = z.tuple([positive, positive, positive]);
const angle = finite.optional();

export const idSchema = z
  .string()
  .regex(/^[a-z0-9][a-z0-9-]*$/, 'ids are lower-case letters, digits and dashes');
/** Rock gray for ground too steep to walk, where a map doesn't set its own. */
export const DEFAULT_CLIFF_COLOR = '#7a776f';

export const hexColorSchema = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'colors are #rrggbb');
/** A #rrggbb color, or the name of a color slot in the enclosing prefab or map. */
export const colorRefSchema = z
  .string()
  .regex(/^(#[0-9a-fA-F]{6}|[a-z][a-z0-9-]*)$/, 'a color is #rrggbb or a color slot name');
const slotsSchema = z.record(idSchema, hexColorSchema);
/** A node's path id, its ids joined by "/": "lift/gate". */
const idPathSchema = z
  .string()
  .regex(/^[a-z0-9#][a-z0-9#.-]*(\/[a-z0-9#][a-z0-9#.-]*)*$/, 'a path of ids joined by /');
const nonNegativeNumber = finite.refine((n) => n >= 0, 'must be 0 or more');

/**
 * What a loot container is filled from (2026-11-02): loot tables by weight, and a weight
 * for nothing at all. Picked once for the whole container (so a fridge is all food or all
 * parts), or with `each`, once for every item (a mix in one fridge); the number of items is
 * the rolls of a table picked by weight, or the mix's own `rolls`. The weights needn't add up
 * to anything.
 */
export const lootMixSchema = z
  .strictObject({
    tables: z.record(idSchema, positive),
    empty: positive.optional(),
    each: z.literal(true).optional(),
    /** With `each`: how many picks, [min, max], in place of the picked table's rolls. */
    rolls: z
      .tuple([z.int().min(0), z.int().min(0)])
      .refine(([min, max]) => min <= max, 'min must not be above max')
      .optional(),
  })
  .refine(
    (m) => Object.keys(m.tables).length > 0 || m.empty !== undefined,
    'a loot mix needs a table or an empty weight',
  )
  .refine((m) => m.rolls === undefined || m.each, {
    message: "a mix's rolls go with each",
    path: ['rolls'],
  });
export type LootMix = z.infer<typeof lootMixSchema>;

/**
 * Loot as content names it (LB-4): a named blend of content/loot-blends, or a mix written
 * out. A blend is how places of one kind roll alike; loot-check flags a written-out mix of
 * several tables. The blend says what's there; the place says only how full, as `empty`:
 * the share of picks that come up nothing (the user's call), whatever the blend's weights.
 */
export const blendRefSchema = z.strictObject({
  blend: idSchema,
  empty: finite.refine((n) => n >= 0 && n < 1, 'a share from 0 up to 1').optional(),
});
export const lootRefSchema = z.union([lootMixSchema, blendRefSchema]);
export type LootRef = z.infer<typeof lootRefSchema>;

/**
 * Where a container's loot comes from: its own mix, else its one table (as maps had before
 * mixes), else its kind's default mix (content/loot-containers).
 */
const containerLoot = {
  /** Its kind, in content/loot-containers. */
  container: idSchema,
  lootTable: idSchema.optional(),
  mix: lootRefSchema.optional(),
};

/**
 * Makes a box, cylinder, group or placed prefab a loot container (2026-11-01), instead of a
 * lootContainer marker beside it: what's solid in it is what you aim at to loot it, and you
 * reach it from anywhere within LOOT_REACH of its footprint. Containers don't nest.
 */
const lootSchema = z
  .strictObject({
    ...containerLoot,
    /**
     * The prefab drawn in place of this node's own shapes once it's searched (2026-11-03), in
     * the node's frame. Drawn only: collision and aiming stay the closed look's.
     */
    searched: idSchema.optional(),
  })
  .optional();

/**
 * Makes a box, cylinder, group or placed prefab a switch (2026-11-05): aim at what's solid
 * in it and use it, once a raid. Each row opens a door, and a door named here is locked until
 * then. `opens` is a door's id beside the switch, else its path id in the map ("lift/gate").
 */
const switchSchema = z
  .strictObject({
    /** What the prompt calls it. Defaults to "switch". */
    name: z.string().min(1).optional(),
    /** Seconds the use button must be held to use it. Left out, one press does. */
    useTime: nonNegativeNumber.optional(),
    rows: z.array(
      z.strictObject({
        opens: idPathSchema,
        /** Seconds until it opens. Left out, it opens at once. */
        timer: nonNegativeNumber.optional(),
        /** A sound file's id, heard all over the map while it plays. */
        noise: idSchema.optional(),
        /** Seconds the noise repeats for. Defaults to the timer. */
        lasts: nonNegativeNumber.optional(),
        /** A sound file's id, played at the door as it opens. */
        openNoise: idSchema.optional(),
        /**
         * Seconds it stays open before it shuts and locks again, for the rest of the raid,
         * with openNoise once more. Left out, it stays open.
         */
        openFor: positive.optional(),
      }),
    ),
  })
  .optional();

const solid = {
  id: idSchema.optional(),
  pos: vec3,
  yaw: angle,
  color: colorRefSchema,
  /** Defaults to true. False makes it decoration only. */
  collide: z.boolean().optional(),
  /**
   * Leaves (MT-3, 2026-11-10): it doesn't collide and shots pass it, but the AI can't see
   * through it, as players can't. A cone or tapered cylinder hides by two stacked boxes,
   * narrower than its shape. It can't also have collide: true.
   */
  foliage: z.boolean().optional(),
};

const bulgeBy = finite.refine((n) => n >= 0, 'must be 0 or more');

/**
 * Drawn again past the fog as a flat silhouette, so it shows from anywhere on the map
 * (MT-1, 2026-11-09): a fire lookout, a water tower. On a box, cylinder, group or placed
 * prefab; a prefab can be one wherever it's placed (its own `landmark`).
 */
const landmarkSchema = z.literal(true).optional();

const boxSchema = z.strictObject({
  type: z.literal('box'),
  ...solid,
  /** Full width (x), height (y) and depth (z). */
  size: size3,
  pitch: angle,
  roll: angle,
  /**
   * How far out each face's middle is pushed, in meters (2026-11-03, for bags of concrete),
   * making that face a low pyramid: −x, +x, −y (bottom), +y (top), −z, +z, before turning.
   * Drawn only: it collides as the plain box. Left out, every face is flat.
   */
  bulge: z.tuple([bulgeBy, bulgeBy, bulgeBy, bulgeBy, bulgeBy, bulgeBy]).optional(),
  /**
   * The top face's width (x) and depth (z) when it isn't the bottom's (2026-11-03, for a
   * jacket pinched at its hook): 0 brings it to a point or an edge. Drawn only, like bulge.
   */
  top: z.tuple([bulgeBy, bulgeBy]).optional(),
  /** How far the top face's middle is moved along x and z from over the bottom's, so it leans. */
  lean: z.tuple([finite, finite]).optional(),
  /**
   * Not drawn, and solid only to movement (2026-11-07, for map edges): shots, sight and
   * throws pass through it, so nobody sees shots stop in
   * mid-air over a low wall. The editor shows it see-through. It can't tilt, be a loot
   * container or a switch, or have collide: false.
   */
  invisible: z.literal(true).optional(),
  /**
   * With invisible (2026-11-17, for the fire lookout's slanted legs): solid to shots, sight
   * and throws as well, a plain box that isn't drawn. Stacked up inside something drawn that
   * a solid can't follow, such as a leaning post.
   */
  stopsShots: z.literal(true).optional(),
  landmark: landmarkSchema,
  loot: lootSchema,
  switch: switchSchema,
});

const cylinderSchema = z.strictObject({
  type: z.literal('cylinder'),
  ...solid,
  radius: positive,
  /** Defaults to radius; 0 makes a cone. */
  radiusTop: finite.refine((n) => n >= 0, 'must be 0 or more').optional(),
  height: positive,
  /** Defaults to 8. */
  sides: z.int().min(3).max(32).optional(),
  pitch: angle,
  roll: angle,
  landmark: landmarkSchema,
  loot: lootSchema,
  switch: switchSchema,
});

/**
 * A faceted solid (EN-1, 2026-12-19): the convex hull of 4 to 32 points, drawn flat-shaded,
 * for rocks, outcrops, canopies and bushes. Points are in its own frame about pos (not the
 * middle of a base). It's drawn only: it never collides, so whatever must stop you or a
 * shot is a plain box or cylinder inside it. As foliage it hides by the box round its
 * points, shrunk to 0.8, as a canopy should. Points inside the hull do nothing.
 */
const hullSchema = z
  .strictObject({
    type: z.literal('hull'),
    id: idSchema.optional(),
    pos: vec3,
    yaw: angle,
    pitch: angle,
    roll: angle,
    color: colorRefSchema,
    foliage: z.boolean().optional(),
    points: z.array(vec3).min(4).max(32),
  })
  .refine((n) => convexHull(n.points) !== null, {
    message: 'its points must span a solid, not lie in one plane or line',
    path: ['points'],
  });

/**
 * A straight wall with openings (2026-11-02): pos is the middle of its base, its length
 * runs along local x. Each opening is a gap from `bottom` to `top`, `width` wide, centered
 * `along` meters from the wall's middle, optionally glazed with glass of that tint.
 */
const wallSchema = z.strictObject({
  type: z.literal('wall'),
  ...solid,
  /** Length (x), height (y) and thickness (z). */
  size: size3,
  openings: z.array(
    z.strictObject({
      along: finite,
      width: positive,
      bottom: finite.refine((n) => n >= 0, 'must be 0 or more'),
      top: positive,
      glass: colorRefSchema.optional(),
      /** Its glass never breaks (see glassSchema). */
      bulletproof: z.boolean().optional(),
    }),
  ),
});

/** A solid wedge rising from pos.y at local −z to pos.y + height at local +z. */
const rampSchema = z.strictObject({
  type: z.literal('ramp'),
  ...solid,
  size: size3,
});

/** Drawn as steps, collides as a ramp. Rises towards local +z. */
const stairsSchema = z.strictObject({
  type: z.literal('stairs'),
  ...solid,
  size: size3,
  /** Defaults to one step per 0.25 m of height. */
  steps: z.int().min(1).optional(),
  /**
   * Solid side walls (2026-11-03, for outside stairs): one each side, 0.1 m thick inside
   * the width, whose top runs straight from the bottom step to the top one this many
   * meters above the steps. Solid, except in a tilted prefab or group. Left out, there are
   * none.
   */
  sides: positive.optional(),
  /**
   * Open underneath (2026-11-16, the user's): the flight is a slab this many meters thick,
   * measured straight down from the line of the steps (at least one step's rise), on a
   * sloped soffit, with the space below it open to walk and see under. Left out, the
   * stairs are solid down to their foot. In a tilted prefab or group they stay solid.
   */
  thickness: positive.optional(),
});

/** pos is the middle of the ladder's foot on the wall face; yaw turns +z out of the wall. */
const ladderSchema = z.strictObject({
  type: z.literal('ladder'),
  id: idSchema.optional(),
  pos: vec3,
  yaw: angle,
  height: positive,
  /** Defaults to 0.6. */
  width: positive.optional(),
  /**
   * AI climbs it (2026-12-08, the substation's tunnel hatches). Left out, it's player-only,
   * as ladder lookouts are on purpose (level-design.md, Principle 7).
   */
  ai: z.literal(true).optional(),
  color: colorRefSchema,
});

const prefabRefSchema = z
  .strictObject({
    type: z.literal('prefab'),
    id: idSchema.optional(),
    prefab: idSchema,
    pos: vec3,
    yaw: angle,
    pitch: angle,
    roll: angle,
    /** Overrides the prefab's color slots. Values can name slots of the enclosing scope. */
    colors: z.record(idSchema, colorRefSchema).optional(),
    /**
     * Its size, as a share of the prefab's own (EN-3, 2026-12-19, for trees and rocks of
     * one piece at several sizes): 0.5 to 2, everything scaled about its pos, collision
     * too. Only for prefabs of plain shapes (boxes, cylinders, hulls, groups and prefabs of
     * the same), with no loot, doors or markers. Defaults to 1.
     */
    scale: finite.refine((n) => n >= 0.5 && n <= 2, 'must be 0.5 to 2').optional(),
    landmark: landmarkSchema,
    loot: lootSchema,
    switch: switchSchema,
    /**
     * What the loose spots built into this copy roll instead of their own (2026-12-08): a
     * table or a mix (no `each`, as a spot holds one item), so a desk or a counter holds the
     * place's loot. A spot with a `oneOf` of its own (a key's) keeps its loot. The copy must
     * have a spot for it to replace.
     */
    spotLoot: z
      .union([
        idSchema,
        lootMixSchema.refine((m) => !m.each, { message: "a spot's mix has no each" }),
        blendRefSchema,
      ])
      .optional(),
    /**
     * Puts every loot spawn in this copy into a group of the map's (2026-11-10, as a spot's
     * `oneOf`), the copy counting as one: of the copies and spots in a group, the map's
     * `lootGroups` pick (one if not given) are used each raid, and each of a used copy's
     * spots rolls its chance. So "2 of these 6 shelves have loot".
     */
    lootGroup: idSchema.optional(),
    /**
     * Makes this copy one of several containers, or nothing, rolled each raid: the prefabs it
     * may be, by weight, and `empty` (a weight for nothing there). Each option is a prefab
     * that holds one container. `prefab` is one of them, and is what the editor draws. What's
     * rolled has no collision, so the map (walking, the AI's paths) is the same either way.
     */
    oneOf: z
      .strictObject({ prefabs: z.record(idSchema, positive), empty: positive.optional() })
      .optional(),
  })
  .refine((n) => !n.oneOf || n.prefab in n.oneOf.prefabs, {
    message: "a oneOf's prefabs must include the node's own",
    path: ['oneOf'],
  })
  .refine((n) => !n.oneOf || !(n.colors || n.loot || n.switch || n.spotLoot || n.lootGroup), {
    message: "a oneOf's options can't take colors, loot, a switch, spotLoot or a lootGroup",
    path: ['oneOf'],
  });

/**
 * A door in a doorway. pos is the bottom middle of the doorway, in the middle of the wall;
 * yaw turns +z to the side it stands on if it starts open; opened in play, it swings away
 * from whoever opens it.
 */
const doorSchema = z.strictObject({
  type: z.literal('door'),
  id: idSchema.optional(),
  pos: vec3,
  yaw: angle,
  /** Width and height. */
  size: z.tuple([positive, positive]),
  /** Defaults to 0.05. */
  thickness: positive.optional(),
  /** Seen from +z. Defaults to left. */
  hinge: z.enum(['left', 'right']).optional(),
  /** The key item that unlocks it; no key means it's never locked. */
  key: idSchema.optional(),
  /**
   * Drawn as this prefab instead of a door (2026-11-04): something that blocks a way
   * until a switch opens it. It never swings; opened, it's gone. Its size and thickness
   * still make what's solid, so make it tall enough not to be climbed over.
   */
  look: idSchema.optional(),
  /** What the use button calls it ("Couch"); left out, a door. */
  name: z.string().min(1).optional(),
  /**
   * With a look, opened by a switch: drawn rolling up, as a shutter does, rather than
   * just vanishing (2026-11-05).
   */
  rollUp: z.literal(true).optional(),
  /**
   * A light in the door's frame showing where a switch has got to (2026-11-05): dull red
   * until it's used, flashing yellow while the timer runs, green once open.
   */
  lamp: z.strictObject({ pos: vec3, size: size3 }).optional(),
  /** False draws it without doorknobs: a truck's or container's doors, a display case's. */
  knob: z.literal(false).optional(),
  /** A restroom's lock: a vacant sign by the knob, on both sides. */
  vacancy: z.literal(true).optional(),
  open: z.boolean().optional(),
  color: colorRefSchema,
});

/**
 * A prefab drawn apart from the map, moved by `travel` (meters, in its own frame) over the
 * timer of the door beside it that `door` names, then hidden as the door opens (2026-11-05).
 * Drawn only: it doesn't collide, so whatever it arrives as is solid in the map already.
 */
const moverSchema = z.strictObject({
  type: z.literal('mover'),
  id: idSchema.optional(),
  pos: vec3,
  yaw: angle,
  prefab: idSchema,
  travel: vec3,
  door: idPathSchema,
});

const marker = { id: idSchema.optional(), pos: vec3 };

const nonNegative = finite.refine((n) => n >= 0, 'must be 0 or more');

/**
 * A stop on a patrol: where to stand and look around. With a radius, each visit goes to
 * a random walkable spot within it, so the route isn't the same every raid.
 */
const patrolStopSchema = z.strictObject({
  pos: vec3,
  /** Seconds to stand here. Defaults to 3; 0 walks on without stopping. */
  wait: nonNegative.optional(),
  /** Meters. Defaults to 0. */
  radius: nonNegative.optional(),
});

/**
 * A route for enemies to walk. Enemy spawns name it with `patrol`. Each point is a stop
 * (an object) or a plain position to walk through, which is how the route is shaped:
 * between points enemies take the shortest way, so put points along the way you want
 * them to go. Points are positions like a marker's.
 */
const patrolSchema = z
  .strictObject({
    type: z.literal('patrol'),
    id: idSchema,
    points: z.array(z.union([vec3, patrolStopSchema])).min(2),
    /**
     * The points before this index are the way in from the spawn, walked once; the rest
     * repeat. Defaults to 0. At least two points must repeat.
     */
    repeatFrom: z.int().min(0).optional(),
    /** Defaults to true: from the last point back to the first that repeats. False walks back and forth. */
    loop: z.boolean().optional(),
  })
  .refine((p) => (p.repeatFrom ?? 0) <= p.points.length - 2, {
    message: 'repeatFrom must leave at least two points to repeat',
    path: ['repeatFrom'],
  });

const playerSpawnSchema = z.strictObject({
  type: z.literal('playerSpawn'),
  ...marker,
  yaw: angle,
  /**
   * The extraction zones (by id) a player starting here can't use (2026-11-07, the user's
   * call): a spawn in the loading yard doesn't get the yard's car extract. Each player's
   * extractions are their own (sim/raid.ts openExtractions).
   */
  noExtracts: z.array(idSchema).optional(),
});

const enemySpawnSchema = z.strictObject({
  type: z.literal('enemySpawn'),
  ...marker,
  yaw: angle,
  enemy: idSchema,
  loadout: idSchema.optional(),
  /** The id of a patrol beside it (in the same map or prefab) to walk; otherwise it guards its spot. */
  patrol: idSchema.optional(),
  /**
   * A boss's guards' own patrols, by guard (2026-11-17, the foreman's man on the loft):
   * the first guard walks the first, and so on; a guard past the list walks the boss's.
   * One with his own starts at its first stop instead of in formation, still in the boss's
   * squad. Ids of patrols beside it, as `patrol`. An optional field, so still map format 4.
   */
  guardPatrols: z.array(idSchema).optional(),
  /**
   * The zone (by id, in the map's zones) that is its ground to sense (PT-16, the cargo
   * ship): an enemy with skill.aboard, and its guards, know when a player is inside it. An
   * optional field, so still map format 4.
   */
  ground: idSchema.optional(),
  /** Spawns at a random spot within this many meters. Defaults to 0. */
  radius: nonNegative.optional(),
  /** The chance it spawns at all, 0 to 1 (1 if left out). */
  chance: finite.refine((n) => n >= 0 && n <= 1, 'must be from 0 to 1').optional(),
  /**
   * A name shared by enemy spawns of which only one is used each raid, picked at random
   * (then rolling its chance as usual), so where they stand changes but not how many.
   * Names are map-wide, not scoped by prefab, and apart from loot spawns' names.
   */
  oneOf: idSchema.optional(),
  /**
   * A scav slot's group: this many scavs (or fewest and most) come each time its slot fills,
   * as a squad walking its patrol behind the first (sim/waves.ts). One if left out. An
   * optional field, so still map format 4.
   */
  group: z
    .union([
      z.int().min(1).max(4),
      z
        .tuple([z.int().min(1).max(4), z.int().min(1).max(4)])
        .refine(([a, b]) => a <= b, 'fewest first'),
    ])
    .optional(),
  /** Multipliers on loot table weights for what this enemy drops. */
  lootWeights: z
    .record(
      idSchema,
      finite.refine((n) => n >= 0, 'must be 0 or more'),
    )
    .optional(),
  /*
   * The tutorial's flags (TU-2, 2026-11-09; design.md → Tutorial): on the spawn, so any
   * enemy type can have them. Optional fields, so still map format 4.
   */
  /** Hears nothing: no footsteps, shots, blasts, doors or glass. Hits still alarm it. */
  deaf: z.literal(true).optional(),
  /** Never notices anyone on its own, by sight or sound, until it's hit (or set alight). */
  passive: z.literal(true).optional(),
  /** Its shots, swings and blasts do no damage. They're still hits, felt in full. */
  harmless: z.literal(true).optional(),
  /** Put in at raid start and never again: a scav here isn't a wave slot. */
  once: z.literal(true).optional(),
  /** Carries only its loadout, not its type's loot. */
  noLoot: z.literal(true).optional(),
});

const lootContainerSchema = z.strictObject({
  type: z.literal('lootContainer'),
  ...marker,
  yaw: angle,
  ...containerLoot,
});

/**
 * A spot where one loose item may lie, rolled at raid start from its loot table, or from
 * its mix (2026-11-10): a table picked by weight (or nothing, by `empty`), then one item
 * from it. One of the two; a mix has no `each`, since a spot holds one item.
 */
const lootSpawnSchema = z
  .strictObject({
    type: z.literal('lootSpawn'),
    ...marker,
    /**
     * The way its item faces, in degrees (2026-11-17): set, the item lies turned this way
     * (not at random) and one that leans (a painting) stands against the spot's point, which
     * goes on the face of the wall or furniture behind it. Left out, it's turned at random.
     */
    yaw: angle,
    /**
     * How furniture made for it holds its item, facing `yaw`, in place of lying down:
     * - `wall`: a gun level on pegs, its side against the point, its bore at the point's height;
     * - `rack`: a gun upright in a rack, its butt on the point;
     * - `worn`: armor as it's worn, a vest's foot on the point, a helmet's crown 0.24 m over it.
     * An item it doesn't suit lies as it would without. Needs a yaw.
     */
    hold: z.enum(['wall', 'rack', 'worn']).optional(),
    lootTable: idSchema.optional(),
    mix: lootRefSchema.optional(),
    /** The chance anything is there, 0 to 1 (1 if left out). */
    chance: finite.refine((n) => n >= 0 && n <= 1, 'must be from 0 to 1').optional(),
    /**
     * A name shared by spots of which only one is used each raid, picked at random (then
     * rolling its chance as usual): for something that's in one of several places, like a
     * key. Names are map-wide, not scoped by prefab; the map's `lootGroups` can pick more
     * than one, and a placed prefab's `lootGroup` puts all its spots in a group as one.
     */
    oneOf: idSchema.optional(),
    /**
     * A prefab's spot that every copy keeps as the prefab has it: a placement's `spotLoot`
     * doesn't re-theme it and its `lootGroup` doesn't take it in (a reception desk's key).
     */
    keep: z.literal(true).optional(),
  })
  .refine((m) => (m.lootTable === undefined) !== (m.mix === undefined), {
    message: 'a loot spawn has a lootTable or a mix, not both',
    path: ['lootTable'],
  })
  .refine((m) => !(m.mix && 'each' in m.mix && m.mix.each), {
    message: "a loot spawn's mix has no each",
    path: ['mix'],
  })
  .refine((m) => m.hold === undefined || m.yaw !== undefined, {
    message: 'a loot spawn that holds its item needs the yaw it faces',
    path: ['hold'],
  });

/**
 * A point of interest for PMC squads' routes (AI rework session 4; design.md → AI → PMCs):
 * a loot spot they search, or a choke they pass through and watch. A squad walks a chain
 * of them, picked by weight, and leaves the raid at an extraction zone.
 */
const poiSchema = z.strictObject({
  type: z.literal('poi'),
  ...marker,
  kind: z.enum(['loot', 'choke']),
  /** How likely a route is to take it in, against the others. Defaults to 1. */
  weight: nonNegative.optional(),
  /**
   * The part of the map it's in (2026-11-08): each PMC squad is given its own area at raid
   * start and keeps to it for its first few minutes, so squads spread out. Left out, it's
   * in no area (any squad's, any time).
   */
  area: idSchema.optional(),
  /**
   * One of the map's major places (the user's call: squads work the minor places first and
   * push to the major ones later, so they meet there late in the raid): routes favor it
   * less early on and more as the raid goes (ROUTES.major*). Left out, a minor place.
   */
  major: z.boolean().optional(),
  /**
   * Meters: a loot spot's containers within this are searched; a choke is watched from a
   * spot within it. Defaults to 8 for loot, 2 for a choke.
   */
  radius: nonNegative.optional(),
});

/**
 * A spot the map marks by hand for its AI (AI-32b), over what the nav grid finds for
 * itself: where no enemy takes cover or holds (cover that isn't, an unfair perch), or
 * where one looks first. Moving a spot is a forbid on the old one and a mark on the new.
 */
const aiSpotSchema = z.strictObject({
  type: z.literal('aiSpot'),
  ...marker,
  /**
   * forbid: never cover nor a place to hold. cover: tried first as cover. hold: tried
   * first as a place to hold and watch from. Each is still checked against the threat.
   * overwatch: a perch a lookout (skill.lookout, AI-34) moves to between shots, from its
   * spawn or another; nobody else uses it.
   */
  kind: z.enum(['forbid', 'cover', 'hold', 'overwatch']),
  /** Meters round it that it covers. Defaults to 0: the one spot. */
  radius: nonNegative.optional(),
});

const questMarkerSchema = z.strictObject({
  type: z.literal('questMarker'),
  id: idSchema,
  pos: vec3,
});

/**
 * A name on the raid's map tab (2026-11-09, the user's call), such as "Warehouse" or "Tech
 * store", placed in the map editor. pos's height picks the floor it shows on (the map's
 * `floors`); nothing else uses it. An optional node, so still map format 4.
 */
const mapLabelSchema = z.strictObject({
  type: z.literal('mapLabel'),
  ...marker,
  text: z.string().min(1).max(40),
  /** 'area' is bigger, for a wing or a large store; 'place' (the default) for a room or shop. */
  size: z.enum(['area', 'place']).optional(),
});

/**
 * Nodes kept together for editing: moved, turned and deleted as one. A group adds nothing
 * to the ids of what's in it (a marker's path id is the same in a group or out of one),
 * so grouping never breaks a reference; ids must then be unique across groups too.
 */
const groupSchema = z.strictObject({
  type: z.literal('group'),
  /** Shown in the editor. */
  name: z.string().min(1).optional(),
  /**
   * The key of a group a map generator made (MK-2, 2026-11-12; tech/editors.md → Generated
   * maps): a re-run replaces it while it's as the script last wrote it (the map's
   * `generated` hashes) and keeps it once edited by hand. The editor's copies drop it. An
   * optional field, so still format 4.
   */
  gen: z.string().min(1).optional(),
  pos: vec3,
  yaw: angle,
  pitch: angle,
  roll: angle,
  landmark: landmarkSchema,
  loot: lootSchema,
  switch: switchSchema,
  get nodes(): z.ZodArray<typeof nodeSchema> {
    return z.array(nodeSchema);
  },
});

/**
 * A pane of glass filling a window (design.md → Glass): pos is its bottom middle, in the
 * middle of the wall; width runs along local x. Solid and seen through until it breaks.
 */
const glassSchema = z.strictObject({
  type: z.literal('glass'),
  id: idSchema.optional(),
  pos: vec3,
  yaw: angle,
  /** Width and height. */
  size: z.tuple([positive, positive]),
  /** Defaults to 0.02: thinner than any wall. */
  thickness: positive.optional(),
  /** Its tint; drawn see-through. */
  color: colorRefSchema,
  /** Never breaks and stops every shot, seen through the same; drawn with a wire grid. */
  bulletproof: z.boolean().optional(),
});

/**
 * A light on a ceiling (docs/features/lighting.md): a glowing panel, pos the middle of its
 * underside, shining down. It lights only the baked light, and only inside the map's
 * lightAreas; it's drawn at its own color, never shaded, and never solid. An optional kind
 * of node, so still the same format.
 */
const lampSchema = z.strictObject({
  type: z.literal('lamp'),
  id: idSchema.optional(),
  pos: vec3,
  yaw: angle,
  /** Width (x) and depth (z). */
  size: z.tuple([positive, positive]),
  /** The glowing face's color. The light itself is white. */
  color: colorRefSchema,
  /** How much light it gives: 1, the default, lights the floor of a 4 m room well. */
  strength: positive.optional(),
});

/**
 * Barbed wire (TU-2, 2026-11-09; design.md → Tutorial): a box you can't see or bump into,
 * pos the middle of its base. Touching it, standing, crouched or prone, starts a light
 * bleed, once each time you go in. Draw the coils beside it with collide: false shapes.
 */
const wireSchema = z.strictObject({
  type: z.literal('wire'),
  id: idSchema.optional(),
  pos: vec3,
  yaw: angle,
  /** Full width (x), height (y) and depth (z). */
  size: size3,
});

/**
 * A body of water (MT-1, 2026-11-09, the user's call): a flat see-through rectangle, its
 * surface at pos's y, size wide (local x) and deep (local z), turned by yaw. Each has its
 * own level, so a pond can sit above the creek below its weir. Where it's deeper than
 * 1.2 m over the terrain it stops movement like a wall (see DEEP_WATER); shots and sight
 * pass. Overlapping, the highest surface counts. Can't tilt.
 */
const waterSchema = z.strictObject({
  type: z.literal('water'),
  id: idSchema.optional(),
  pos: vec3,
  yaw: angle,
  size: z.tuple([positive, positive]),
  color: colorRefSchema,
  /** Defaults to 0.7. */
  opacity: finite.refine((n) => n > 0 && n <= 1, 'must be in (0, 1]').optional(),
});

export const nodeSchema: z.ZodDiscriminatedUnion<
  [
    typeof boxSchema,
    typeof cylinderSchema,
    typeof hullSchema,
    typeof wallSchema,
    typeof rampSchema,
    typeof stairsSchema,
    typeof ladderSchema,
    typeof prefabRefSchema,
    typeof doorSchema,
    typeof moverSchema,
    typeof glassSchema,
    typeof lampSchema,
    typeof wireSchema,
    typeof waterSchema,
    typeof playerSpawnSchema,
    typeof enemySpawnSchema,
    typeof patrolSchema,
    typeof lootContainerSchema,
    typeof lootSpawnSchema,
    typeof questMarkerSchema,
    typeof poiSchema,
    typeof aiSpotSchema,
    typeof mapLabelSchema,
    typeof groupSchema,
  ]
> = z.discriminatedUnion('type', [
  boxSchema,
  cylinderSchema,
  hullSchema,
  wallSchema,
  rampSchema,
  stairsSchema,
  ladderSchema,
  prefabRefSchema,
  doorSchema,
  moverSchema,
  glassSchema,
  lampSchema,
  wireSchema,
  waterSchema,
  playerSpawnSchema,
  enemySpawnSchema,
  patrolSchema,
  lootContainerSchema,
  lootSpawnSchema,
  questMarkerSchema,
  poiSchema,
  aiSpotSchema,
  mapLabelSchema,
  groupSchema,
]);

/** Ids are unique in a map or prefab, groups included. */
const nodesSchema = z.array(nodeSchema).superRefine((nodes, ctx) => {
  const seen = new Set<string>();
  const check = (list: readonly MapNode[], path: (string | number)[]): void => {
    list.forEach((n, i) => {
      if (n.type === 'group') return check(n.nodes, [...path, i, 'nodes']);
      if (n.id === undefined) return;
      if (seen.has(n.id))
        ctx.addIssue({
          code: 'custom',
          message: `duplicate id "${n.id}"`,
          path: [...path, i, 'id'],
        });
      seen.add(n.id);
    });
  };
  check(nodes, []);
});

const zoneSchema = z.strictObject({
  id: idSchema,
  name: z.string().min(1),
  /** The outline in x, z. */
  points: z.array(vec2).min(3),
  /**
   * Makes it an extraction point (map format 4, 2026-11-07, the user's call): players leave
   * the raid by standing inside its outline long enough, from just under `y` (the floor
   * it's on, RAID.extractBelow) up to `height` above it (RAID.extractHeight if left out).
   * So a zone round a shipping container can take in its roof but not the floor above it
   * in the building it stands in. Before format 4 an extraction point was a circle marker.
   */
  extraction: z
    .strictObject({
      y: finite,
      height: positive.optional(),
      /**
       * Open in only some raids (2026-11-07, the user's call, as Tarkov's random extracts):
       * each raid opens the map's rotatingExtractions of these, picked at random. Left
       * out, it's always open.
       */
      rotating: z.literal(true).optional(),
      /**
       * What leaving by it needs (features/extraction.md): money paid from the balance as
       * they leave, and no backpack worn. Optional fields, so still format 4.
       */
      pay: z.int().min(1).optional(),
      noBackpack: z.literal(true).optional(),
    })
    .optional(),
});

/**
 * A road (RD-1, 2026-11-12, the user's call: roads are drawn by hand in the editor, not by
 * a generator). Its points are where it was clicked; corners are rounded, and the ground is
 * graded under it when the map is compiled (world/roads.ts), so the heights in the file stay
 * the ground as shaped and moving a road leaves no scar. An optional field, so still map
 * format 4.
 */
const roadSchema = z.strictObject({
  id: idSchema,
  name: z.string().min(1).optional(),
  /** The centerline as clicked, in x, z. */
  points: z.array(vec2).min(2),
  /** Meters across the surface. */
  width: positive,
  /** Meters each side over which the ground eases back from the road (ROAD.shoulder). */
  shoulder: finite.refine((n) => n >= 0, 'must be 0 or more').optional(),
  /** Rounded corners' radius in meters (ROAD.radius); 0 keeps them sharp. */
  radius: finite.refine((n) => n >= 0, 'must be 0 or more').optional(),
  /** Steepest grade along it (0.08 is 8%); left out, it only smooths the ground's bumps. */
  maxGrade: positive.optional(),
  /** ROAD.color if left out (asphalt). */
  color: hexColorSchema.optional(),
});

/**
 * A mark on the ground (the user's call, 2026-12-05): skid marks, painted lines. Drawn as one
 * continuous strip along its points, rounded at the bends like a road (markStrip), over any
 * road under it, else just over the ground. Not graded in, not shown on the map tab, nothing
 * to bump into.
 */
const markSchema = z.strictObject({
  id: idSchema.optional(),
  /** Its middle as points, in x, z. */
  points: z.array(vec2).min(2),
  /** Meters across. */
  width: positive,
  /** Rounded bends' radius in meters; 3 if left out, 0 keeps them sharp. */
  radius: finite.refine((n) => n >= 0, 'must be 0 or more').optional(),
  color: hexColorSchema,
});

const terrainSchema = z
  .strictObject({
    /** x, z of the first corner. */
    origin: vec2,
    cellSize: positive,
    /** Corner heights: rows along +z, each row along +x. */
    heights: z.array(z.array(finite).min(2)).min(2),
    /**
     * Cells with no ground, [i, j] each (i along +x, j along +z), so what's built under
     * them can be reached (roadmap 19zm). Sorted by j, then i.
     */
    holes: z.array(z.tuple([z.number().int(), z.number().int()])).optional(),
    color: hexColorSchema,
    /** The ground too steep to walk (over `MOVEMENT.maxSlope`); DEFAULT_CLIFF_COLOR if unset. */
    cliffColor: hexColorSchema.optional(),
    /**
     * The ground painted cell by cell (HB-1): grass, rough grass, worn dirt, gravel, sand, so
     * flat-colored terrain shows its shape. `cells` is a row of characters per row of cells
     * (along +z), one per cell (along +x), each a base-36 digit indexing `colors`. Cells too
     * steep to walk stay `cliffColor`. Left out, every cell is `color`. Optional, so still
     * format 4. With `blend` (EN-2), each corner of the ground takes the mean of the cells
     * round it, so one paint fades into the next across a cell instead of stepping at its
     * edge; cells inside one paint stay flat and merged.
     */
    ground: z
      .strictObject({
        colors: z.array(hexColorSchema).min(1).max(36),
        cells: z.array(z.string()),
        blend: z.boolean().optional(),
      })
      .optional(),
    /**
     * How strongly slopes shade, 1 (as everything else) to 4: a face's tilt is multiplied by
     * it for its light only, so a walkable bank reads at eye level (HB-1). Optional, format 4.
     */
    relief: finite.refine((n) => n >= 1 && n <= 4, 'must be in [1, 4]').optional(),
  })
  .refine((t) => t.heights.every((row) => row.length === t.heights[0]!.length), {
    message: 'every row of heights must be the same length',
    path: ['heights'],
  })
  .refine(
    (t) =>
      (t.holes ?? []).every(
        ([i, j]) => i >= 0 && j >= 0 && i < t.heights[0]!.length - 1 && j < t.heights.length - 1,
      ),
    { message: 'every hole must be a cell of the terrain', path: ['holes'] },
  )
  .refine(
    (t) =>
      !t.ground ||
      (t.ground.cells.length === t.heights.length - 1 &&
        t.ground.cells.every(
          (row) =>
            row.length === t.heights[0]!.length - 1 &&
            [...row].every((c) => {
              const k = parseInt(c, 36);
              return k >= 0 && k < t.ground!.colors.length;
            }),
        )),
    {
      message: 'ground.cells must be a row per row of cells, a color index per cell',
      path: ['ground'],
    },
  );

export const MAP_FORMAT_VERSION = 4;

/**
 * A map's sun and sky (render/shade.ts has the formula). No time of day: one sun per map.
 * Left out, the map takes the client's default light.
 */
export const mapLightSchema = z.strictObject({
  /** Which way the sun is, in degrees from +x toward +z. */
  azimuth: finite,
  /** How high the sun is, in degrees above the horizon. */
  elevation: finite.refine((n) => n > 0 && n <= 90, 'must be in (0, 90]'),
  /** How much of the light is the sun's rather than the sky's: the contrast, 0 to 0.8. */
  strength: finite.refine((n) => n >= 0 && n <= 0.8, 'must be in [0, 0.8]'),
  sun: hexColorSchema,
  sky: hexColorSchema,
});
export type MapLight = z.infer<typeof mapLightSchema>;

/**
 * A box of the map lit by the indoor rules (docs/features/lighting.md): lamps, light bounced
 * from room to room, ceilings as dark as their room, and its own minimum. Everywhere else
 * keeps the open-air rules. Usually one building's inside.
 */
export const lightAreaSchema = z
  .strictObject({
    min: vec3,
    max: vec3,
    /** The share of the sky's light its darkest corner keeps, 0 to 1. */
    floor: finite.refine((n) => n >= 0 && n <= 1, 'must be in [0, 1]'),
  })
  .refine((a) => a.min.every((v, k) => v < a.max[k]!), 'min must be under max');
export type LightArea = z.infer<typeof lightAreaSchema>;

export const darkRoomSchema = z.strictObject({ min: vec3, max: vec3 });
export type DarkRoom = z.infer<typeof darkRoomSchema>;

export const mapSchema = z
  .strictObject({
    formatVersion: z.literal(MAP_FORMAT_VERSION),
    id: idSchema,
    name: z.string().min(1),
    environment: z.strictObject({
      sky: hexColorSchema,
      fogNear: positive,
      fogFar: positive,
      light: mapLightSchema.optional(),
      /** An optional field, so still format 4. */
      lightAreas: z.array(lightAreaSchema).optional(),
      /**
       * Rooms left dark on purpose, as boxes: the AI sees less of who's in one. A test holds
       * them to the light really baked. An optional field, so still format 4.
       */
      darkRooms: z.array(darkRoomSchema).optional(),
    }),
    terrain: terrainSchema,
    /** Water over the whole map, as one `water` node covering the terrain would be. */
    water: z
      .strictObject({
        level: finite,
        color: hexColorSchema,
        opacity: finite.refine((n) => n > 0 && n <= 1, 'must be in (0, 1]'),
      })
      .optional(),
    /** Color slots that the map's own nodes can use by name. */
    colors: slotsSchema.optional(),
    nodes: nodesSchema,
    /**
     * What a generator script last wrote (MK-2, 2026-11-12; tech/editors.md → Generated
     * maps): `by` is the script, `fields` a hash of each top-level field it owns, `groups`
     * a hash of each `gen` group's own content as written. Only the scripts read it. An
     * optional field, so still format 4.
     */
    generated: z
      .strictObject({
        by: z.string().min(1),
        fields: z.record(z.string(), z.string()),
        groups: z.record(z.string(), z.string()),
      })
      .optional(),
    /**
     * How many of the rotating extraction zones are open each raid (2026-11-07), picked at
     * random at the raid's start; all of them if left out or more than there are.
     */
    rotatingExtractions: z.int().min(0).optional(),
    /**
     * Meters what's put in at a raid's start keeps from the players where they started, and
     * out of their sight (2026-11-07, the user's call; since 2026-11-17 from the spawns used
     * that raid, not every player spawn, so a map can have spare spawn points: sim/waves.ts
     * startEnemies). AI.spawnClearance (60) if left out. The editor still flags enemy spawns
     * near any player spawn, as a warning. Northpoint uses 0: indoors, walls do the work, and 60 m
     * left almost nowhere for enemies between its edge spawns.
     */
    enemyClearance: nonNegative.optional(),
    /**
     * Multiplies every shot's, blast's and breaking pane's loudness for the AI's hearing
     * there (AI rework session 1, the user's call): guns are heard 110–190 m, about all of
     * a small map. 1 if left out; Northpoint uses 0.6. Footsteps aren't scaled. An optional
     * field, so still format 4.
     */
    hearingScale: positive.optional(),
    /**
     * The share of scav slots filled at raid start (AI rework session 2): the rest come in
     * waves of that size. A third if left out; Northpoint starts half, since it's a hard map
     * (the user's call). An optional field, so still format 4.
     */
    scavStartShare: finite.refine((n) => n > 0 && n <= 1, 'must be over 0, up to 1').optional(),
    /**
     * Scavs per wave slot in a raid, the start's included (2026-11-11): the raid's cap is
     * slots × this. 2 if left out. Silver Creek's slots are only its edges, whose scavs walk
     * in across the map, so it lets them refill more. An optional field, so still format 4.
     */
    scavPerSlot: z.int().min(1).optional(),
    /**
     * PMC squads in a raid (AI rework session 3): between `count[0]` and `count[1]` PMCs
     * of the `enemy` type ('pmc' if left out), all at raid start, in squads of 2–4 at
     * player spawns nobody is using (sim/squads.ts). None if left out; Northpoint has 3–6.
     * An optional field, so still format 4.
     */
    pmcs: z
      .strictObject({
        enemy: idSchema.optional(),
        count: z
          .tuple([z.int().min(0), z.int().min(0)])
          .refine(([min, max]) => min <= max, 'min must not be above max'),
        /**
         * Exactly this many squads (2026-11-11, the user's call for Silver Creek: three
         * groups in at the start), the PMCs dealt out among them, each of PMC_SQUADS.size.
         * Left out, squads are rolled one by one by PMC_SQUADS.sizeWeights.
         */
        squads: z.int().min(1).optional(),
        /**
         * Read by nothing: late squads were taken out (the user's call: in an extraction
         * shooter the raid you enter is the raid you get, and spawning PMCs in later hid
         * dead raids and poor routes). Still accepted for Port's frozen file; drop it with Port.
         */
        late: z
          .strictObject({
            squads: z.int().min(0),
            from: nonNegative,
            every: nonNegative,
            floor: z.int().min(1),
          })
          .optional(),
      })
      .optional(),
    /**
     * The storeys the map tab shows one at a time (2026-11-09, the user's call), lowest
     * first: each is drawn cut CUT_ABOVE over its floor's height `y`, as the editor's cutaway
     * does, so a covered building shows its rooms, not its roof. Left out, the map tab shows
     * everything from above. An optional field, so still format 4.
     */
    floors: z
      .array(z.strictObject({ name: z.string().min(1).max(20), y: finite }))
      .min(1)
      .refine((f) => f.every((fl, i) => i === 0 || fl.y > f[i - 1]!.y), 'must go up, lowest first')
      .optional(),
    /**
     * How many of a loot group are used each raid (2026-11-10), by the group's name (a
     * spot's `oneOf` or a placed prefab's `lootGroup`): one if not here, all of them if
     * more than there are, and none at 0 (to switch off spots a prefab brings, as the
     * tutorial does). An optional field, so still format 4.
     */
    lootGroups: z.record(idSchema, z.strictObject({ pick: z.int().min(0) })).optional(),
    /** Drawn by hand (RD-1); graded into the terrain at compile time, in file order. */
    roads: z
      .array(roadSchema)
      .superRefine((roads, ctx) => {
        const seen = new Set<string>();
        roads.forEach((r, i) => {
          if (seen.has(r.id))
            ctx.addIssue({ code: 'custom', message: `duplicate road "${r.id}"`, path: [i] });
          seen.add(r.id);
        });
      })
      .optional(),
    /** Marks on the ground (markSchema), drawn after the roads. An optional field: still format 4. */
    marks: z.array(markSchema).optional(),
    zones: z.array(zoneSchema).superRefine((zones, ctx) => {
      const seen = new Set<string>();
      zones.forEach((zone, i) => {
        if (seen.has(zone.id))
          ctx.addIssue({ code: 'custom', message: `duplicate zone "${zone.id}"`, path: [i] });
        seen.add(zone.id);
      });
    }),
  })
  .refine((m) => m.environment.fogNear < m.environment.fogFar, {
    message: 'fogNear must be less than fogFar',
    path: ['environment'],
  });

export const PREFAB_FORMAT_VERSION = 3;

export const prefabSchema = z.strictObject({
  formatVersion: z.literal(PREFAB_FORMAT_VERSION),
  id: idSchema,
  name: z.string().min(1).optional(),
  /**
   * What kind of thing it is and where it belongs (MK-5, 2026-11-12: store, street,
   * vehicle, …), so `scripts/prefabs.mjs` and the browser can find one to reuse. The list is
   * in docs/props.md → Prefab catalog. An optional field, so still format 3.
   */
  tags: z
    .array(idSchema)
    .refine((t) => new Set(t).size === t.length, 'tags must not repeat')
    .optional(),
  /**
   * Draw every copy with one instanced mesh instead of merging copies into the map's
   * chunks. For small props placed many times (trees, crates).
   */
  instanced: z.boolean().optional(),
  /**
   * Which way it faces, as a yaw from its own +z (so 0 for one built to the house rule):
   * the side it's used from, as a couch's seat or a fridge's door. Optional; the editor
   * points an arrow that way, and `scripts/map-facings.mjs` finds copies facing a wall.
   */
  front: z.number().finite().optional(),
  /** Every placement is a landmark (see landmarkSchema). */
  landmark: landmarkSchema,
  /** Default colors for the slots its nodes use; each placement can override them. */
  colors: slotsSchema.optional(),
  /**
   * Makes it a building (session 16): placed on a slope, a concrete base fills the gap
   * under its footprint down to the ground, and the editor won't let two buildings'
   * footprints overlap. The floor stands at the prefab's y = 0.
   */
  building: z
    .strictObject({
      /** Width (x) and depth (z) of the footprint. */
      size: z.tuple([positive, positive]),
      /** x, z of the footprint's middle. Defaults to [0, 0]. */
      center: vec2.optional(),
      /** The base's color, a hex color or one of the prefab's slots. Defaults to concrete. */
      color: colorRefSchema.optional(),
    })
    .optional(),
  nodes: nodesSchema,
});

export type MapNode = z.infer<typeof nodeSchema>;
export type MapZone = z.infer<typeof zoneSchema>;
export type MapRoad = z.infer<typeof roadSchema>;
export type MapMark = z.infer<typeof markSchema>;
export type MapFile = z.infer<typeof mapSchema>;
export type PrefabFile = z.infer<typeof prefabSchema>;

export const MAP_FORMAT: ContentFormat<MapFile> = {
  kind: 'map',
  version: MAP_FORMAT_VERSION,
  schema: mapSchema,
  // Format 2 (session 7) added patrols and 3 (session 15) groups; nothing to change. Loot
  // containers made of geometry (2026-11-01) and terrain holes (19zm) are optional fields,
  // so still format 3. Format 4 (2026-11-07) made extraction points zones.
  migrations: { 1: (doc) => doc, 2: (doc) => doc, 3: extractionsToZones },
};

/** Sides of the polygon an old circle extraction point becomes. */
const CIRCLE_SIDES = 8;

/**
 * Format 3 to 4: each extraction marker, anywhere in the nodes (groups turned by their yaw;
 * pitch and roll are ignored), becomes an extraction zone: an octagon of its radius around
 * where it stood, at its height, with its id (made unique among the zones) and name.
 */
function extractionsToZones(doc: Record<string, unknown>): Record<string, unknown> {
  const zones = [...((doc.zones as Record<string, unknown>[] | undefined) ?? [])];
  const ids = new Set(zones.map((z) => z.id as string));
  type Raw = Record<string, unknown>;
  const walk = (nodes: Raw[], fx: number, fy: number, fz: number, yaw: number): Raw[] =>
    nodes.flatMap((n) => {
      const [lx, ly, lz] = (n.pos as [number, number, number] | undefined) ?? [0, 0, 0];
      const c = Math.cos(yaw);
      const s = Math.sin(yaw);
      const x = fx + lx * c + lz * s;
      const y = fy + ly;
      const z = fz - lx * s + lz * c;
      if (n.type === 'extraction') {
        let id = (n.id as string | undefined) ?? 'extraction';
        while (ids.has(id)) id = `${id}-x`;
        ids.add(id);
        const r = n.radius as number;
        const round = (v: number) => Math.round(v * 100) / 100;
        const points = Array.from({ length: CIRCLE_SIDES }, (_, i) => {
          const a = (i / CIRCLE_SIDES) * Math.PI * 2;
          return [round(x + Math.cos(a) * r), round(z + Math.sin(a) * r)];
        });
        zones.push({ id, name: n.name, points, extraction: { y: round(y) } });
        return [];
      }
      if (Array.isArray(n.nodes)) {
        const turn = yaw + (((n.yaw as number | undefined) ?? 0) * Math.PI) / 180;
        return [{ ...n, nodes: walk(n.nodes as Raw[], x, y, z, turn) }];
      }
      return [n];
    });
  const nodes = walk((doc.nodes as Raw[] | undefined) ?? [], 0, 0, 0, 0);
  return { ...doc, nodes, zones };
}

export const PREFAB_FORMAT: ContentFormat<PrefabFile> = {
  kind: 'prefab',
  version: PREFAB_FORMAT_VERSION,
  schema: prefabSchema,
  // Format 2 (session 7) added patrols and 3 (session 15) groups; nothing to change. Loot
  // containers made of geometry (2026-11-01) are an optional field, so still format 3.
  migrations: { 1: (doc) => doc, 2: (doc) => doc },
};
