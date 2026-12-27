import { z } from 'zod';
import { FACTIONS, type EnemyDef } from './enemies';
import { ContentError, type ContentFormat } from './format';
import { KNIFE_ID } from '../sim/knife';
import { GUN_STATS, stackSize, type ItemDb } from './items';
import { idSchema } from './schema';
import type { VendorDef } from './vendors';

/*
 * Quests (content/quests/<id>.json). Each is given by a vendor, is accepted from the menu
 * between raids, and opens once the quests it requires are done: a chain per vendor. The
 * rules are in docs/features/vendors-and-quests.md → Objectives. In short:
 * - Objectives are in steps (`step`, 1 if left out): a step opens once every objective in
 *   the steps before it is done, and only between raids.
 * - Raid objectives (investigate, extract, eliminate, discover, use, survive) are counted
 *   from the raid's result by quests.ts raidProgress; the rest (handOver, pay, build) are
 *   done from the stash between raids, and vendorLevel by standing.
 * - Modifiers on raid objectives: `oneRaid` (the whole count in one raid, else it resets),
 *   `survive` (the raid counts only if you get out), `noKills` (killing one of these
 *   spoils that raid's count). A spoiled raid only resets that try: nothing fails for good.
 * - `conditions` narrow what counts (AND only); which apply depends on the kind.
 * A quest can need a PMC level (`minLevel`): below it, it shows locked with the level.
 * Rewards are money, items, rep and XP, claimed into the stash once every objective is
 * done, and can take rep from other vendors (`repLoss`).
 */

export const QUEST_FORMAT_VERSION = 1;

/** Hit zones a kill condition can name: the arms and legs each count as one. */
export const HIT_PARTS = ['head', 'chest', 'stomach', 'arm', 'leg'] as const;
export type HitPart = (typeof HIT_PARTS)[number];

/** Your own state a condition can ask for at the moment it counts. */
export const STATUSES = ['brokenLimb', 'bleeding'] as const;
export type QuestStatusCondition = (typeof STATUSES)[number];

/** What a quest spot is for: how it reads and the overlay while held. */
export const USE_ACTIONS = ['place', 'mark', 'interact', 'stash'] as const;
export type UseAction = (typeof USE_ACTIONS)[number];

/** A map zone (drawn in the map editor), optionally only between two heights (feet, m). */
const zoneRefSchema = z.strictObject({
  zone: idSchema,
  /** Only at or above this height. */
  floor: z.number().optional(),
  /** Only below this height. */
  ceiling: z.number().optional(),
});
export type QuestZoneRef = z.infer<typeof zoneRefSchema>;

/** An enemy type id, or a faction (scav, pmc, boss): any of them. Empty is anyone. */
const targetsSchema = z.array(idSchema).min(1);

/**
 * What narrows a raid objective, all of them at once. For a kill: where you stood, the
 * gun and its parts, range and the killing hit, what you wore and your state. For the
 * other raid kinds only `wearing` and `status` apply, at the moment it counts.
 */
const conditionsSchema = z.strictObject({
  /** Kills on this map only (discover, use and survive name their map already). */
  map: idSchema.optional(),
  /** Where you stood for the kill (on `map`, which it needs). */
  zone: zoneRefSchema.optional(),
  /** Killed with one of these: a gun's item id, or KNIFE_ID for the knife. */
  weapons: z.array(idSchema).min(1).optional(),
  /** Every one of these fitted to the gun. */
  attachments: z.array(idSchema).min(1).optional(),
  /** Range from you to them, meters. */
  distance: z
    .strictObject({ min: z.number().min(0).optional(), max: z.number().min(0).optional() })
    .optional(),
  /** The killing hit was to one of these. */
  hit: z.array(z.enum(HIT_PARTS)).min(1).optional(),
  /** A fitted optic magnifies at least this much (any scope of that zoom or more). */
  zoom: z.number().min(1).optional(),
  /** Every one of these worn (in a gear slot). */
  wearing: z.array(idSchema).min(1).optional(),
  /** Body armor of at least this level worn: the armor's own or a plate in it. */
  armorLevel: z.int().min(1).max(6).optional(),
  /** Every one of these true of you. */
  status: z.array(z.enum(STATUSES)).min(1).optional(),
});
export type QuestConditions = z.infer<typeof conditionsSchema>;

const common = {
  /** Unique within the quest: progress is kept by it. */
  id: idSchema,
  /** What it says on the quests page; each type has a default. */
  text: z.string().min(1).optional(),
  /** Its step: open once every objective in the steps before it is done. 1 if left out. */
  step: z.int().min(1).max(20).optional(),
};

/** Modifiers any raid objective can carry. */
const raid = {
  /** The raid counts only if you get out alive. */
  survive: z.literal(true).optional(),
  /** Killing any of these in the raid spoils its count. */
  noKills: targetsSchema.optional(),
  conditions: conditionsSchema.optional(),
};

const investigateSchema = z.strictObject({
  ...common,
  ...raid,
  type: z.literal('investigate'),
  map: idSchema,
  /** A questMarker's path id on that map. */
  marker: z.string().min(1),
  /** Investigate objectives need to say what's there. */
  text: z.string().min(1),
});

const handOverSchema = z.strictObject({
  ...common,
  type: z.literal('handOver'),
  item: idSchema,
  count: z.int().min(1).default(1),
  /** Only items found in a raid count, not bought ones or rewards. */
  foundInRaid: z.literal(true).optional(),
});

/** Hand over money from the balance. */
const paySchema = z.strictObject({
  ...common,
  type: z.literal('pay'),
  amount: z.int().min(1),
});

const extractSchema = z.strictObject({
  ...common,
  ...raid,
  type: z.literal('extract'),
  /** A quest item. */
  item: idSchema,
  /** The map it spawns on. */
  map: idSchema,
  /** questMarker path ids on that map; it lies at one of them, picked at random. */
  spots: z.array(z.string().min(1)).min(1),
  /** A first step shown before it, for finding the item; not saved. */
  find: z.string().min(1).optional(),
});

/** Kill `count` of the targets, under the conditions, over any number of raids or one. */
const eliminateSchema = z.strictObject({
  ...common,
  ...raid,
  type: z.literal('eliminate'),
  count: z.int().min(1).default(1),
  /** Left out, anyone counts. */
  targets: targetsSchema.optional(),
  /** The whole count in one raid; a raid short of it counts nothing. */
  oneRaid: z.literal(true).optional(),
});

/** Go into a zone on a map. */
const discoverSchema = z.strictObject({
  ...common,
  ...raid,
  type: z.literal('discover'),
  map: idSchema,
  where: zoneRefSchema,
});

/**
 * Hold the use button at a quest marker for `seconds`: placing an item (taken from your
 * gear), marking, interacting or stashing. `within` limits it to that long from the raid's
 * start.
 */
const useSchema = z.strictObject({
  ...common,
  ...raid,
  type: z.literal('use'),
  action: z.enum(USE_ACTIONS),
  map: idSchema,
  marker: z.string().min(1),
  seconds: z.number().min(0).max(60).default(3),
  /** Used up from your gear (any found state). Needed for place and stash. */
  item: idSchema.optional(),
  count: z.int().min(1).optional(),
  /** Only in the first this many seconds of the raid. */
  within: z.int().min(1).optional(),
});

/** Get out of a raid on a map, optionally by given exits, with found-in-raid value. */
const surviveSchema = z.strictObject({
  ...common,
  ...raid,
  type: z.literal('survive'),
  map: idSchema,
  /** Extraction zone ids on that map; left out, any. */
  exits: z.array(idSchema).min(1).optional(),
  /** At least this much found-in-raid value in what you bring out. */
  foundValue: z.int().min(1).optional(),
});

/** A stat's bounds, in the gun's shown 0–100 points. */
const boundSchema = z.strictObject({
  min: z.number().min(0).max(100).optional(),
  max: z.number().min(0).max(100).optional(),
});

/** Turn in a gun from the stash built to spec: the gun is taken. */
const buildSchema = z.strictObject({
  ...common,
  type: z.literal('build'),
  /** The gun. */
  item: idSchema,
  /** Every one of these fitted. */
  attachments: z.array(idSchema).min(1).optional(),
  /** Shown stat points it must be within. */
  stats: z.partialRecord(z.enum(GUN_STATS), boundSchema).optional(),
});

/** Reach a level with a vendor (any vendor, this one too). */
const vendorLevelSchema = z.strictObject({
  ...common,
  type: z.literal('vendorLevel'),
  vendor: idSchema,
  level: z.int().min(2).max(4),
});

const objectiveSchema = z.discriminatedUnion('type', [
  investigateSchema,
  handOverSchema,
  paySchema,
  extractSchema,
  eliminateSchema,
  discoverSchema,
  useSchema,
  surviveSchema,
  buildSchema,
  vendorLevelSchema,
]);

/** Objective kinds, in the editor's order. */
export const OBJECTIVE_KINDS = [
  'eliminate',
  'discover',
  'investigate',
  'use',
  'extract',
  'survive',
  'handOver',
  'pay',
  'build',
  'vendorLevel',
] as const satisfies readonly z.infer<typeof objectiveSchema>['type'][];

/** The kinds counted from a raid's result. */
export const RAID_KINDS: ReadonlySet<string> = new Set([
  'investigate',
  'extract',
  'eliminate',
  'discover',
  'use',
  'survive',
]);

/** Which conditions each raid kind can use. */
export const CONDITIONS_FOR: Record<string, readonly (keyof QuestConditions)[]> = {
  eliminate: [
    'map',
    'zone',
    'weapons',
    'attachments',
    'zoom',
    'distance',
    'hit',
    'wearing',
    'armorLevel',
    'status',
  ],
  discover: ['wearing', 'armorLevel', 'status'],
  use: ['wearing', 'armorLevel', 'status'],
  survive: ['wearing', 'armorLevel', 'status'],
  investigate: ['wearing', 'armorLevel', 'status'],
  extract: [],
};

const stackOf = z.strictObject({
  item: idSchema,
  /** For items that stack; defaults to 1. */
  count: z.int().min(1).optional(),
});

const rewardItemSchema = stackOf.extend({
  /**
   * For a key: the uses left on it, fewer than a new one's (the quest before a locked room
   * gives its key with one). A new one's if left out; optional, so still format 1.
   */
  left: z.int().min(1).optional(),
});

export const questSchema = z.strictObject({
  formatVersion: z.literal(QUEST_FORMAT_VERSION),
  id: idSchema,
  name: z.string().min(1),
  /** The vendor who gives it. */
  vendor: idSchema,
  /** What the vendor says about it. */
  description: z.string().min(1),
  /** Quests that must be done first. */
  requires: z.array(idSchema).default([]),
  /**
   * The PMC level it needs: below it the quest shows locked. 1 (any) if left out; an
   * optional field, so still format 1.
   */
  minLevel: z.int().min(1).max(50).optional(),
  objectives: z.array(objectiveSchema).min(1),
  /**
   * Quest items the vendor hands over when it's accepted, banked in the quest pouch at
   * once (features/vendors-and-quests.md → Quest items).
   */
  gives: z.array(stackOf).min(1).optional(),
  rewards: z
    .strictObject({
      money: z.int().min(0).default(0),
      /** Into the stash, in this order. */
      items: z.array(rewardItemSchema).default([]),
      /** Reputation with the vendor who gives it, toward its levels. */
      rep: z.number().min(0).default(0),
      /** PMC XP, the fastest way to level. */
      xp: z.int().min(0).default(0),
      /** Reputation taken from other vendors. A level reached is never lost. */
      repLoss: z
        .array(z.strictObject({ vendor: idSchema, rep: z.number().positive() }))
        .min(1)
        .optional(),
    })
    .default({ money: 0, items: [], rep: 0, xp: 0 }),
});

export type QuestDef = z.infer<typeof questSchema>;
export type QuestObjective = z.infer<typeof objectiveSchema>;
export type ObjectiveKind = QuestObjective['type'];
export type HandOverObjective = z.infer<typeof handOverSchema>;
export type BuildObjective = z.infer<typeof buildSchema>;
export type EliminateObjective = z.infer<typeof eliminateSchema>;
export type UseObjective = z.infer<typeof useSchema>;
export type DiscoverObjective = z.infer<typeof discoverSchema>;
export type SurviveObjective = z.infer<typeof surviveSchema>;
/** An objective counted from a raid's result. */
export type RaidObjective = Extract<
  QuestObjective,
  { type: 'investigate' | 'extract' | 'eliminate' | 'discover' | 'use' | 'survive' }
>;

export const isRaidObjective = (o: QuestObjective): o is RaidObjective => RAID_KINDS.has(o.type);

/** The map a raid objective is on, or undefined for one on any map (eliminate). */
export function objectiveMap(o: QuestObjective): string | undefined {
  if (o.type === 'eliminate') return o.conditions?.map;
  return 'map' in o ? o.map : undefined;
}

/** The quest markers an objective names, on objectiveMap(o). */
export function objectiveMarkers(o: QuestObjective): string[] {
  if (o.type === 'investigate' || o.type === 'use') return [o.marker];
  if (o.type === 'extract') return o.spots;
  return [];
}

/** The map zones an objective names, on objectiveMap(o) (survive's exits included). */
export function objectiveZones(o: QuestObjective): string[] {
  if (o.type === 'discover') return [o.where.zone];
  if (o.type === 'survive') return o.exits ?? [];
  if (isRaidObjective(o) && o.conditions?.zone) return [o.conditions.zone.zone];
  return [];
}

export const QUEST_FORMAT: ContentFormat<QuestDef> = {
  kind: 'quest',
  version: QUEST_FORMAT_VERSION,
  schema: questSchema,
  migrations: {},
};

/**
 * Checks quests against the vendors, items and (when given) enemies: a vendor that exists,
 * unique objective ids, items of the right kind, conditions the kind can use, targets that
 * exist, required quests that exist without a loop, and rewards that exist in whole
 * stacks. Quest markers and zones are checked against the maps where maps are compiled
 * (the client's content tests). Two active extracts of the same item would both be done by
 * one, so an item has one quest.
 */
export function checkQuests(
  quests: ReadonlyMap<string, QuestDef>,
  vendors: ReadonlyMap<string, VendorDef>,
  items: ItemDb,
  enemies?: ReadonlyMap<string, Pick<EnemyDef, 'faction'>>,
): void {
  for (const q of quests.values()) {
    const source = `content/quests/${q.id}.json`;
    const bad = (why: string): never => {
      throw new ContentError(source, why);
    };
    if (!vendors.has(q.vendor)) bad(`no vendor "${q.vendor}"`);
    const ids = new Set<string>();
    const item = (id: string) => items.get(id) ?? bad(`no item "${id}"`);
    const targets = (list: readonly string[] | undefined) => {
      for (const t of list ?? []) {
        if ((FACTIONS as readonly string[]).includes(t)) continue;
        if (enemies && !enemies.has(t)) bad(`no enemy type or faction "${t}"`);
      }
    };
    for (const o of q.objectives) {
      if (ids.has(o.id)) bad(`two objectives are "${o.id}"`);
      ids.add(o.id);
      if (isRaidObjective(o)) {
        targets(o.noKills);
        const allowed = CONDITIONS_FOR[o.type] ?? [];
        for (const [k, v] of Object.entries(o.conditions ?? {})) {
          if (v !== undefined && !allowed.includes(k as keyof QuestConditions))
            bad(`objective "${o.id}": ${o.type} can't use the "${k}" condition`);
        }
        const c = o.conditions;
        if (c?.zone && !c.map) bad(`objective "${o.id}": a zone condition needs a map`);
        for (const w of c?.weapons ?? []) {
          if (w !== KNIFE_ID && item(w).type !== 'weapon') bad(`"${w}" isn't a weapon`);
        }
        for (const a of c?.attachments ?? [])
          if (item(a).type !== 'attachment') bad(`"${a}" isn't an attachment`);
        for (const w of c?.wearing ?? []) item(w);
        const d = c?.distance;
        if (d && d.min !== undefined && d.max !== undefined && d.min > d.max)
          bad(`objective "${o.id}": its distance's min is over its max`);
      }
      switch (o.type) {
        case 'extract':
          if (item(o.item).type !== 'quest')
            bad(`"${o.item}" to extract with must be a quest item`);
          break;
        case 'handOver': {
          const t = item(o.item).type;
          if (t === 'quest') bad(`"${o.item}" can't be handed over`);
          break;
        }
        case 'eliminate':
          targets(o.targets);
          break;
        case 'use':
          if (o.item) item(o.item);
          if ((o.action === 'place' || o.action === 'stash') && !o.item)
            bad(`objective "${o.id}": to ${o.action} needs an item`);
          if (o.count !== undefined && !o.item) bad(`objective "${o.id}": a count needs an item`);
          break;
        case 'build':
          if (item(o.item).type !== 'weapon') bad(`"${o.item}" to build isn't a gun`);
          for (const a of o.attachments ?? [])
            if (item(a).type !== 'attachment') bad(`"${a}" isn't an attachment`);
          for (const [s, b] of Object.entries(o.stats ?? {})) {
            if (b?.min !== undefined && b.max !== undefined && b.min > b.max)
              bad(`objective "${o.id}": ${s}'s min is over its max`);
          }
          break;
        case 'vendorLevel':
          if (!vendors.has(o.vendor)) bad(`no vendor "${o.vendor}"`);
          break;
      }
    }
    for (const o of q.objectives) {
      if (o.type !== 'extract') continue;
      for (const other of quests.values()) {
        const twice = other.objectives.some(
          (x) => x !== o && x.type === 'extract' && x.item === o.item,
        );
        if (twice) bad(`another quest extracts "${o.item}" too`);
      }
    }
    for (const r of q.requires) {
      if (!quests.has(r)) bad(`requires "${r}", which doesn't exist`);
    }
    for (const g of q.gives ?? []) {
      if (item(g.item).type !== 'quest') bad(`gives "${g.item}", which isn't a quest item`);
      const used = q.objectives.some((o) => 'item' in o && o.item === g.item);
      if (!used) bad(`gives "${g.item}", but no objective of it uses it`);
    }
    for (const r of q.rewards.items) {
      const def = items.get(r.item);
      if (!def) bad(`no reward item "${r.item}"`);
      if (def!.type === 'quest') bad(`rewards a quest item`);
      if ((r.count ?? 1) > stackSize(def!)) bad(`${r.count} "${r.item}" is more than a stack`);
      if (r.left === undefined) continue;
      if (def!.type !== 'key' || def!.uses === undefined)
        bad(`"${r.item}" has no uses to have ${r.left} left of`);
      else if (r.left > def!.uses) bad(`"${r.item}" has only ${def!.uses} uses, not ${r.left}`);
    }
    for (const l of q.rewards.repLoss ?? []) {
      if (!vendors.has(l.vendor)) bad(`takes rep from no vendor "${l.vendor}"`);
      if (l.vendor === q.vendor) bad(`takes rep from its own vendor`);
    }
  }
  // A locked vendor (vendor.requires): its locks are other vendors' quests, and every quest
  // of its own requires them, so its quests stay shut while it's unknown.
  const below = new Map<string, Set<string>>();
  const allRequired = (id: string): Set<string> => {
    let out = below.get(id);
    if (out) return out;
    out = new Set();
    below.set(id, out);
    for (const r of quests.get(id)?.requires ?? []) {
      out.add(r);
      for (const x of allRequired(r)) out.add(x);
    }
    return out;
  };
  for (const v of vendors.values()) {
    for (const r of v.requires ?? []) {
      const q = quests.get(r);
      if (!q) throw new ContentError(`content/vendors/${v.id}.json`, `requires no quest "${r}"`);
      if (q.vendor === v.id)
        throw new ContentError(`content/vendors/${v.id}.json`, `requires its own quest "${r}"`);
    }
  }
  // No quest may require itself, however far down.
  const state = new Map<string, 'visiting' | 'done'>();
  const visit = (id: string): void => {
    if (state.get(id) === 'done') return;
    if (state.get(id) === 'visiting')
      throw new ContentError(`content/quests/${id}.json`, 'its requirements go round in a loop');
    state.set(id, 'visiting');
    for (const r of quests.get(id)!.requires) visit(r);
    state.set(id, 'done');
  };
  for (const id of quests.keys()) visit(id);
  for (const q of quests.values()) {
    const missing = (vendors.get(q.vendor)?.requires ?? []).filter(
      (r) => !allRequired(q.id).has(r),
    );
    if (missing.length)
      throw new ContentError(
        `content/quests/${q.id}.json`,
        `its vendor is locked till "${missing.join('", "')}", so it must require that too`,
      );
  }
}
