import { z } from 'zod';
import type { ContentFormat } from './content/format';
import { MAX_POUCH, isQuestItem } from './sim/quest-pouch';
import {
  ATTACHMENT_SLOTS,
  noAttachments,
  armorOf,
  repairKindOf,
  REPAIR_KINDS,
  type RepairKind,
  firesRound,
  isArmoredRig,
  blockedBy,
  fitsIn,
  mountsOn,
  stockFolds,
  itemDef,
  sectionsOf,
  stackSize,
  weaponDef,
  type AttachmentDef,
  type ItemDb,
  type WeaponDef,
} from './content/items';
import {
  foldPlates,
  isRetiredPlate,
  plateMail,
  plateRefunds,
  type PlateRefund,
  type PlatedItem,
} from './content/retired-plates';
import {
  OWN_MAGAZINES_27,
  isRetiredMagazine,
  magazineMail,
  type MagazineRefund,
} from './content/retired-magazines';
import { OWN_ROUNDS_29 } from './content/retired-own-rounds';
import {
  HELMETS_GROWN,
  isRetiredVisor,
  visorMail,
  visorRefund,
  type VisorRefund,
} from './content/retired-visors';
import { idSchema } from './content/schema';
import type { StartingKitDef } from './content/starting-kits';
import {
  addItem,
  canHold,
  createGrid,
  foundCount,
  isFree,
  itemHeight,
  itemWidth,
  sameShape,
  type Grid,
  type GridItem,
  type Item,
  type PageCategory,
  type Section,
  type Cell,
} from './inventory/grid';
import { createItem } from './sim/create-item';
import { foundParts } from './sim/raid';
import {
  CARRIED_GRIDS,
  GEAR,
  GEAR_SLOTS,
  POCKET_SECTIONS,
  carriedGrid,
  createGear,
  fitsSlot,
  gearConflict,
  type Gear,
  type GearSlot,
} from './sim/gear';
import { createWeapon, createWeaponStats, weaponStats, type WeaponState } from './sim/weapons';

/*
 * A player's profile (session 12): the account balance, the stash's pages, and the gear they'll
 * take into the next raid (the vault included). The server stores it as JSON
 * and is the truth; the client trusts it. The server applies sanity limits to whatever
 * the client sends (design.md → Trust model): checkProfile for well-formed items in
 * grids that fit, and itemGained for edits outside a raid that make items from nothing.
 */

export const PROFILE = {
  /**
   * The stash page's full size, [width, height]: one tall page (the user's call, 2026-12-12)
   * that scrolls, as Delta Force's does, with ten columns so two 5-wide guns fit side by side
   * and the page fits beside the gear and carried grids on a landscape phone. It's as tall as
   * the rows it has open (stashRows); cases (category pages) are tabs beside it.
   */
  stash: [10, 40],
  /**
   * The stash rows open, by Stash module level (the user's call, 2026-12-12): a few rows a
   * level, never one, in fewer than ten levels, growing towards the top. Placeholders until
   * the user balances them; content/hangar/stash.json has a level for each step.
   */
  stashRows: [14, 16, 18, 20, 23, 26, 30, 35, 40],
  /**
   * The vault's shape by the Secure locker's level (H4), a row of cells a string: # open,
   * . locked (shown, takes nothing). 2 wide and 1 tall unbuilt, one more cell a level up to
   * 3×3 (the user's call, 2026-12-11), passing through every rectangle on the way (2×2 at
   * 4 cells, 3×2 at 6) and never closing a cell it opened.
   */
  vaults: [
    ['##'],
    ['##', '#.'],
    ['##', '##'],
    ['###', '##.'],
    ['###', '###'],
    ['###', '###', '#..'],
    ['###', '###', '##.'],
    ['###', '###', '###'],
  ],
  /**
   * The category pages (H4, hangar.md → Stash), each its size. Nothing unlocks them yet:
   * they'll be quest rewards (the user's call, 2026-12-12), not Stash levels.
   */
  categoryPages: [
    { only: 'guns', size: [10, 10] },
    { only: 'ammo', size: [10, 10] },
    { only: 'meds', size: [10, 10] },
  ],
  /** Money above this is refused as a sanity limit. */
  maxMoney: 1_000_000_000,
} as const;

/**
 * Where a quest is (session 14), by its id in the profile: accepted, with how far each
 * objective has got by its id (items handed over, or 1 once done), or done and rewarded.
 * A quest not in the profile hasn't been accepted.
 */
export type QuestState =
  { status: 'active'; progress: Record<string, number> } | { status: 'done' };

/**
 * Where a player stands with a vendor (2026-11-06): reputation from its quests, and the
 * money spent with it. Together they set its level (vendorLevel, vendors.ts). A vendor not
 * in the profile is at 0 and 0.
 */
export interface VendorStanding {
  rep: number;
  spent: number;
  /** The highest level reached: it stays when rep falls (quests.ts noteLevels). */
  level?: number;
  /**
   * What was last bought from a vendor with a pool (2026-12-27): the draw it was bought
   * in, by its number (vendors.ts poolWindow), and the items, each sold once per draw.
   * A draw since then makes it stale: nothing is bought of the new one.
   */
  bought?: { draw: number; items: string[] };
}

export interface Profile {
  formatVersion: 36;
  money: number;
  /** PMC XP in all (2026-11-11); the level is worked out from it (xp.ts). Only the server changes it. */
  xp: number;
  /** The stash's pages (at least one), as many and as tall as the Stash module's level gives (stashPageHeights). */
  stash: Grid[];
  gear: Gear;
  /** Only the server changes these (PUT /api/profile refuses it). */
  quests: Record<string, QuestState>;
  /** By vendor id. Only the server changes these, as for quests. */
  vendors: Record<string, VendorStanding>;
  /** Each Hangar module's level by its id (H1); a module not here is unbuilt. Only the server changes these. */
  hangar: Record<string, number>;
  /**
   * Items turned in towards each Hangar module's next level, by module id then item id
   * (2026-12-12): a level's items can go in a few at a time. Cleared when the level is
   * reached. Only the server changes it.
   */
  turnedIn?: Record<string, Record<string, number>>;
  /**
   * Messages from the game, some with items or money to take (features/mail.md): what a
   * change to the game did to the profile and gave back. Newest last. Only the server
   * changes it, and a profile migration may write to it.
   */
  mail?: MailMessage[];
}

/** A Mail message (mail.ts): its title and text, and what's left in it to take. */
export interface MailMessage {
  id: string;
  /** When it was sent, in ms. */
  at: number;
  title: string;
  text: string;
  items: Item[];
  money: number;
  read?: true;
}

const count = z.int().min(0);
const amount = z.number().refine((n) => Number.isFinite(n) && n >= 0, 'must be 0 or more');

// The shape of items and grids. What an item's fields must be for its type, and whether
// it fits where it is, needs the item database: that's checkProfile's job.
// A field an item has that isn't here (a mark or state of the sim's) is dropped, not
// refused: refusing would lose everything in a raid's result, the vault included.
/**
 * Item fields that mean something only in a raid and never reach a save: the marks for what
 * was taken in, and how long the gun action in progress is.
 */
type RaidOnlyField = 'brought' | 'refound' | 'actionFull';

/**
 * Every field an item or gun can have, but those: a field added to Item or WeaponState
 * fails the typecheck here until it's given a shape, or named above as left out on purpose.
 * Without this the save drops it and nothing says so.
 */
type SavedItemField = Exclude<keyof Item | keyof WeaponState, RaidOnlyField>;

const itemShape: z.ZodType = z.lazy(() => z.object(itemFields()));

const itemFields = (): Record<SavedItemField, z.ZodType> => ({
  item: idSchema,
  count: z.int().min(1),
  durability: amount.optional(),
  max: amount.optional(),
  left: amount.optional(),
  mag: count.optional(),
  loaded: idSchema.optional(),
  attachments: z.record(z.enum(ATTACHMENT_SLOTS), idSchema.nullable()).optional(),
  folded: z.literal(true).optional(),
  laserOff: z.literal(true).optional(),
  lightOn: z.literal(true).optional(),
  sight: z.int().min(1).optional(),
  fitted: itemShape.optional(),
  grid: gridShape.optional(),
  found: z.literal(true).optional(),
  // Optional, so still format 35: a stack saved before it is found whole or not at all.
  marks: z.object({ found: z.int().min(1).optional() }).optional(),
  // Optional, so still format 35: a gun saved before it has no part known to be found.
  partMarks: z.partialRecord(z.enum(ATTACHMENT_SLOTS), z.literal('found')).optional(),
  // A gun's state in the sim; restGear resets it before it's stored.
  cooldown: z.number().optional(),
  reloading: z.number().optional(),
  reloadWith: idSchema.optional(),
  reloadByHand: z.literal(true).optional(),
  checking: z.number().optional(),
  checks: z.int().optional(),
  triggerHeld: z.boolean().optional(),
});

const gridShape = z.strictObject({
  w: count,
  h: count,
  containers: z.boolean(),
  bags: z.literal(true).optional(),
  sections: z.array(z.strictObject({ x: count, y: count, w: count, h: count })).optional(),
  locked: z.array(z.strictObject({ x: count, y: count })).optional(),
  only: z.enum(['guns', 'ammo', 'meds']).optional(),
  items: z.array(z.strictObject({ x: count, y: count, rotated: z.boolean(), item: itemShape })),
});

const slotShape = itemShape.nullable();

export const gearShape = z.strictObject({
  primary1: slotShape,
  primary2: slotShape,
  sidearm: slotShape,
  hand: z.enum(['primary1', 'primary2', 'sidearm', 'knife']),
  helmet: slotShape,
  headset: slotShape,
  bodyArmor: slotShape,
  rig: slotShape,
  backpack: slotShape,
  pockets: gridShape,
  vault: gridShape.nullable(),
  /** The quest pouch (sim/quest-pouch.ts); an optional field, so still format 24. */
  quest: z
    .array(
      z.strictObject({
        item: idSchema,
        count: z.int().min(1).max(999),
        banked: z.literal(true).optional(),
      }),
    )
    .max(MAX_POUCH)
    .optional(),
});

const questStateShape = z.discriminatedUnion('status', [
  z.strictObject({ status: z.literal('active'), progress: z.record(idSchema, count) }),
  z.strictObject({ status: z.literal('done') }),
]);

const profileShape = z.strictObject({
  formatVersion: z.literal(36),
  money: count,
  xp: count,
  stash: z.array(gridShape).min(1),
  gear: gearShape,
  quests: z.record(idSchema, questStateShape),
  vendors: z.record(
    idSchema,
    z.strictObject({
      rep: amount,
      spent: count,
      level: z.int().min(1).max(4).optional(),
      bought: z.strictObject({ draw: count, items: z.array(idSchema) }).optional(),
    }),
  ),
  hangar: z.record(idSchema, count),
  turnedIn: z.record(idSchema, z.record(idSchema, count)).optional(),
  mail: z
    .array(
      z.strictObject({
        id: idSchema,
        at: count,
        title: z.string().min(1),
        text: z.string(),
        items: z.array(itemShape),
        money: count,
        read: z.literal(true).optional(),
      }),
    )
    .optional(),
});

export const PROFILE_FORMAT_VERSION = 36;

export const PROFILE_FORMAT: ContentFormat<Profile> = {
  kind: 'profile',
  version: PROFILE_FORMAT_VERSION,
  // The shapes are checked loosely typed (items nest through grids); checkProfile does the rest.
  schema: profileShape as unknown as z.ZodType<Profile>,
  migrations: {
    // Session 13: the one stash grid became the first of its pages.
    1: (doc) => ({ ...doc, stash: [doc.stash] }),
    // Session 14: quests.
    2: (doc) => ({ ...doc, quests: {} }),
    // Session 19za: the assault rifle became the AKM, so 5.56 rounds and mags became 7.62×39.
    3: (doc) => renameItems(doc, RENAMED_IN_4),
    // 2026-11-05: the .45 ACP and 7.62×54R sets were reshaped from Tarkov's rounds.
    4: (doc) => renameItems(doc, RENAMED_IN_5),
    // 2026-11-05: the generic pistol was deleted; pistols become M9A3s, which take no optic.
    5: (doc) => dropOptics(renameItems(doc, { pistol: 'm9a3' }), 'm9a3'),
    // 2026-11-05: the generic sniper rifle was deleted; it becomes an SV-98, which fires
    // 7.62×54R, so any 7.62×51 round it was loaded with is forgotten (it keeps its count).
    6: (doc) => unload(renameItems(doc, { 'sniper-rifle': 'sv-98' }), 'sv-98'),
    // 2026-11-06: vendor levels; everyone starts at nothing with every vendor.
    7: (doc) => ({ ...doc, vendors: {} }),
    // 2026-11-09: guns named by class got their real names' ids.
    8: (doc) => renameItems(doc, { 'assault-rifle': 'akm', shotgun: 'mp-133', smg: 'k10' }),
    // 2026-11-09: the medkit became the field first aid kit.
    9: (doc) => renameItems(doc, { medkit: 'field-first-aid-kit' }),
    // 2026-11-10 (H1): the Hangar; every module starts unbuilt.
    10: (doc) => ({ ...doc, hangar: {} }),
    // 2026-11-10 (H2): Hangar crafting; nothing is being made.
    11: (doc) => ({ ...doc, crafts: {} }),
    // 2026-11-10 (H6): the Intel desk's contracts; none taken.
    12: (doc) => ({ ...doc, contracts: { day: 0, taken: [] } }),
    // 2026-11-10: the encrypted drive became the encrypted USB drive, and the
    // nuclear facility blueprint became the nuclear facility schematics.
    13: (doc) =>
      renameItems(doc, {
        'encrypted-drive': 'encrypted-usb-drive',
        'nuclear-facility-blueprint': 'nuclear-facility-schematics',
      }),
    // 2026-11-11: vendor ids say what they sell (the quartermaster became the
    // guns-ammo-vendor, the gunsmith the attachments-vendor). Rep and decryptions follow.
    14: (doc) => renameVendors(doc, RENAMED_VENDORS_IN_15),
    // 2026-11-11: the Intel desk was deleted (the user's call), with its contracts, its
    // decryptions and the flash and hard drives they took.
    15: (doc) => dropIntelDesk(doc),
    // 2026-11-11: the Quarters module was renamed the Stash module (id `stash`); its level carries over.
    16: (doc) => {
      const { quarters, ...hangar } = (doc.hangar ?? {}) as Record<string, unknown>;
      return { ...doc, hangar: quarters === undefined ? hangar : { ...hangar, stash: quarters } };
    },
    // 2026-11-11: guns gained a laser slot, empty on every stored gun.
    17: (doc) => {
      eachObject(doc, (o) => {
        const a = o.attachments as Record<string, unknown> | undefined;
        if (a && !('laser' in a)) a.laser = null;
      });
      return doc;
    },
    // 2026-11-11: the PMC level; everyone starts at no XP. Also the move to American
    // spelling the same day, which renamed saved keys and ids (gear.bodyArmour, the
    // armourer, the armour bench, armour items) without a migration of its own; a profile
    // saved after it has nothing left to rename.
    18: (doc) => ({ ...americanSpelling(doc), xp: 0 }),
    // 2026-11-12 (WF-1): guns gained a stock slot. A stored gun gets the stock it was
    // modeled with (STOCKS_IN_20), so its stats and size stay as they were.
    19: (doc) => {
      eachObject(doc, (o) => {
        const a = o.attachments as Record<string, unknown> | undefined;
        if (a && !('stock' in a)) a.stock = STOCKS_IN_20[o.item as string] ?? null;
      });
      return doc;
    },
    // 2026-11-12 (MG-1): magazines became items. A stored magazine-fed gun with none fitted
    // gets the one it comes with (MAGS_IN_21), holding the rounds it had loaded.
    20: (doc) => {
      eachObject(doc, (o) => {
        const a = o.attachments as Record<string, unknown> | undefined;
        const mag = MAGS_IN_21[o.item as string];
        if (a && mag && !a.magazine) a.magazine = mag;
      });
      return doc;
    },
    // 2026-11-12 (GZ-2): a headset slot, empty.
    21: (doc) => ({ ...doc, gear: { ...(doc.gear as object), headset: null } }),
    // 2026-11-17: crafting and its four modules were deleted (the user's call; barters to
    // come). Not a real migration (prod is wiped): it only drops what would fail the shape.
    22: (doc) => {
      const { crafts: _crafts, ...rest } = doc;
      const hangar = { ...(doc.hangar as Record<string, unknown>) };
      for (const id of ['gun-workshop', 'armor-bench', 'trauma-bay', 'munitions-bench'])
        delete hangar[id];
      return { ...rest, hangar };
    },
    // 2026-11-19: the laser slot became the left and right rails, and the offset optic,
    // barrel, foregrip and rear grip slots came. A stored laser goes on the right rail.
    23: (doc) => {
      eachObject(doc, (o) => {
        const a = o.attachments as Record<string, unknown> | undefined;
        if (!a || !('laser' in a)) return;
        const { laser, ...rest } = a;
        o.attachments = { ...noAttachments(), ...rest, rightRail: laser ?? null };
      });
      return doc;
    },
    // ID-6: plates were removed (armor is one piece). A carrier keeps its fitted plates'
    // share of durability; loose plates are sold to the vendors, the money sent in Mail.
    24: (doc, at) => retirePlates(doc, at),
    // ID-8: a bag or rig in a grid is rolled up and empty. What was in each stored one, at
    // any depth, goes to Mail (the user's call), never the stash; worn ones keep theirs.
    25: (doc, at) => storeBagsEmpty(doc, at),
    // ID-10: magazines aren't items (features/reloading.md). Stored ones become money and
    // the rounds in them loose rounds, in one Mail message; a gun keeps its own.
    26: (doc, at) => retireMagazines(doc, at),
    // ID-13: kits mend one kind, so the one there was is named for it.
    27: (doc) => renameItems(doc, { 'armor-repair-kit': 'vest-repair-kit' }),
    // ID-10: a gun's own magazine is part of it, not an item (the user's call): out of
    // every gun's magazine slot, and any loose one left becomes money in Mail as in 26.
    28: (doc, at) => retireMagazines(doc, at, false),
    // A gun has no round of its own: one holding the round it had names it.
    29: (doc) => nameOwnRounds(doc),
    // The knife and the vault aren't items (sim/knife.ts): out of the gear, and out of
    // wherever the admin board could have put a loose one.
    30: (doc) => retireKnife(doc),
    // The quests were redone: everyone starts them, and their standing with every vendor, over.
    31: (doc) => restartQuests(doc),
    // `ledx` took an id of our own, `vein-finder`.
    32: (doc) => nameVeinFinder(doc),
    // The map `harbor` was renamed `blackwater`, and its quests and keys with it.
    33: (doc) => nameBlackwater(doc),
    // Vendors' reputation needs were raised: saved levels are held to them.
    34: (doc, at) => holdVendorLevels(doc, at),
    // Visors aren't items: a face shield or mask is part of some helmets. Stored ones become
    // money in Mail, and those helmets' durability grew.
    35: (doc, at) => retireVisors(doc, at),
  },
};

/** The reputation levels II, III and IV took of every vendor at format 35. */
const REP_IN_35 = [0.5, 1.2, 2.4];

/**
 * Lowers each saved vendor level to what its reputation reaches (format 34 → 35, the user's
 * call): the needs were raised for a bigger set of quests, and a level once reached would
 * otherwise stay. Reputation and spending are kept, so a level comes back as quests are done.
 * One Mail message says so to a player who lost a level.
 */
function holdVendorLevels(doc: Record<string, unknown>, at: number): Record<string, unknown> {
  let fell = false;
  for (const v of Object.values((doc.vendors ?? {}) as Profile['vendors'])) {
    if (v.level === undefined) continue;
    let level = 1;
    for (const rep of REP_IN_35) {
      if (v.rep + 1e-9 < rep) break;
      level++;
    }
    if (level >= v.level) continue;
    v.level = level;
    fell = true;
  }
  if (fell) {
    const mail = (doc.mail ??= []) as MailMessage[];
    const n = Math.max(0, ...mail.map((m) => Number(m.id.slice(2)) || 0));
    mail.push({
      id: `m-${n + 1}`,
      at,
      title: 'Vendor levels changed',
      text: 'Vendor levels now take more reputation, for the many quests to come, and yours were worked out again. You keep all your reputation, the money you have spent and everything you own.',
      items: [],
      money: 0,
    });
  }
  return doc;
}

/**
 * Renames `ledx` to `vein-finder` (format 32 → 33) in anything holding items at any depth:
 * a profile with its Mail, a raid's checkpoint, gear from a raid that started before, a
 * market listing's item. Returns the same object.
 */
export function nameVeinFinder<T>(o: T): T {
  eachObject(o, (x) => {
    if (x.item === 'ledx') x.item = 'vein-finder';
  });
  return o;
}

/**
 * Renames what was named for the map `harbor` (format 33 → 34): its quests and keys took the
 * map's new id, `blackwater`. Every key and every text that is `harbor` or starts `harbor-`,
 * at any depth: a profile's quests, the keys it holds and its Mail. No raid had been played
 * on the map when it was renamed, so no checkpoint, raid gear or market listing holds one.
 * Returns the same object.
 */
export function nameBlackwater<T>(o: T): T {
  const named = (s: string): string =>
    s === 'harbor' || s.startsWith('harbor-') ? `blackwater${s.slice('harbor'.length)}` : s;
  const walk = (x: unknown): unknown => {
    if (typeof x === 'string') return named(x);
    if (typeof x !== 'object' || x === null) return x;
    if (Array.isArray(x)) {
      for (let i = 0; i < x.length; i++) x[i] = walk(x[i]);
      return x;
    }
    const rec = x as Record<string, unknown>;
    for (const k of Object.keys(rec)) {
      const v = walk(rec[k]);
      const key = named(k);
      if (key !== k) delete rec[k];
      rec[key] = v;
    }
    return x;
  };
  walk(o);
  return o;
}

/**
 * Takes every visor out of anything holding gear or items at any depth: out of a helmet's
 * mount, and a loose one from any list (a grid, the ground, Mail). A profile, a raid's
 * checkpoint, gear from a raid that started before they stopped being items, a market
 * listing's helmet. Returns what the vendors paid for each.
 */
export function takeVisors(o: unknown): VisorRefund[] {
  const out: VisorRefund[] = [];
  const take = (e: unknown): boolean => {
    if (typeof e !== 'object' || e === null) return false;
    const { item } = e as { item?: unknown };
    // An item, or something that holds one (a grid's cell, an item on the ground).
    const it = (typeof item === 'object' && item !== null ? item : e) as Record<string, unknown>;
    if (!isRetiredVisor(it.item)) return false;
    const n = typeof it.count === 'number' ? it.count : 1;
    for (let i = 0; i < n; i++) out.push(visorRefund(it.item, it.durability));
    return true;
  };
  eachObject(o, (x) => {
    if (take(x.fitted)) delete x.fitted;
    for (const [k, v] of Object.entries(x))
      if (Array.isArray(v)) {
        const kept = v.filter((e) => !take(e));
        if (kept.length < v.length) x[k] = kept;
      }
  });
  return out;
}

/**
 * Gives each stored helmet that took on a face shield or mask its share of its new, higher
 * durability (HELMETS_GROWN), at any depth: a full one stays full. Only ever once.
 */
export function growHelmets(o: unknown): void {
  eachObject(o, (x) => {
    if (typeof x.item !== 'string' || !Object.hasOwn(HELMETS_GROWN, x.item)) return;
    const [was, now] = HELMETS_GROWN[x.item]!;
    for (const k of ['durability', 'max'])
      if (typeof x[k] === 'number') x[k] = Math.round(((x[k] * now) / was) * 100) / 100;
  });
}

/** Format 35 → 36: visors become money in one Mail message, and helmets with one grow. */
function retireVisors(doc: Record<string, unknown>, at: number): Record<string, unknown> {
  const refunds = takeVisors(doc);
  growHelmets(doc);
  if (refunds.length) {
    const mail = ((doc.mail as MailMessage[] | undefined) ??= []);
    const n = Math.max(0, ...mail.map((m) => Number(m.id.slice(2)) || 0));
    mail.push({ id: `m-${n + 1}`, items: [], ...visorMail(refunds, at) });
  }
  return doc;
}

/** The items the knife and the vault were until they stopped being items (format 30 → 31). */
const RETIRED_KNIFE: ReadonlySet<unknown> = new Set(['knife', 'small-vault']);

/**
 * Takes the knife and the vault's item out of anything holding gear or items at any depth:
 * a profile, a raid's checkpoint, gear from a raid that started before they stopped being
 * items. The knife slot goes from every gear, and a loose one from any list (a grid, the
 * ground, Mail). The vault's grid stays. Returns the same object.
 */
export function retireKnife<T>(o: T): T {
  const gone = (e: unknown): boolean => {
    if (typeof e !== 'object' || e === null) return false;
    const { item } = e as { item?: unknown };
    const id = typeof item === 'object' && item !== null ? (item as { item?: unknown }).item : item;
    return RETIRED_KNIFE.has(id);
  };
  eachObject(o, (x) => {
    if ('knife' in x && 'pockets' in x) delete x.knife;
    for (const [k, v] of Object.entries(x))
      if (Array.isArray(v) && v.some(gone)) x[k] = v.filter((e) => !gone(e));
  });
  return o;
}

/**
 * Names the round in each gun that holds rounds and names none, in anything holding guns
 * at any depth: from when a gun's own round went unnamed (OWN_ROUNDS_29). A profile's
 * migration 29, gear from a raid that started before, a market listing's gun. Returns the
 * same object.
 */
export function nameOwnRounds<T>(o: T): T {
  eachObject(o as Record<string, unknown>, (x) => {
    if (typeof x.item !== 'string' || typeof x.mag !== 'number' || x.mag <= 0) return;
    if (x.loaded === undefined && Object.hasOwn(OWN_ROUNDS_29, x.item))
      x.loaded = OWN_ROUNDS_29[x.item];
  });
  return o;
}

/**
 * Takes a gun's own magazine out of its slot, in anything holding guns at any depth (gear
 * from a raid that started before it became part of the gun, a market listing's gun): it's
 * part of the gun (ID-10), never in the slot. Returns the same object.
 */
export function unfitOwnMagazines<T>(o: T): T {
  eachObject(o as Record<string, unknown>, (x) => {
    const att = x.attachments as Record<string, unknown> | undefined;
    if (att && typeof att === 'object' && isRetiredMagazine(att.magazine)) att.magazine = null;
  });
  return o;
}

/**
 * Format 26 → 27 (ID-10): takes every magazine item out of its grid or Mail message,
 * wherever it lies, and the rounds out of every loose magazine part, into one Mail message:
 * the magazines' vendor price, and the rounds as loose ones. A magazine-fed gun with none
 * fitted gets its own back (`fitOwn`); a gun keeps the rounds in it.
 *
 * Format 28 → 29, without `fitOwn`: a gun's own magazine is part of it, so it comes out of
 * every gun's slot (no money: it's in the gun's value), and any loose one is sold as before.
 */
export function retireMagazines(
  doc: Record<string, unknown>,
  at: number,
  fitOwn = true,
): Record<string, unknown> {
  const r: MagazineRefund = { rounds: new Map(), sold: new Map() };
  const rounds = (o: Record<string, unknown>): void => {
    if (typeof o.mag === 'number' && o.mag > 0 && typeof o.loaded === 'string')
      r.rounds.set(o.loaded, (r.rounds.get(o.loaded) ?? 0) + o.mag);
  };
  eachObject(doc, (o) => {
    const att = o.attachments as Record<string, unknown> | undefined;
    if (typeof o.item === 'string' && att && typeof att === 'object') {
      if (!fitOwn) {
        if (isRetiredMagazine(att.magazine)) att.magazine = null;
      } else if (!att.magazine && Object.hasOwn(OWN_MAGAZINES_27, o.item))
        att.magazine = OWN_MAGAZINES_27[o.item];
    } else if (typeof o.item === 'string' && 'mag' in o) {
      // A loose magazine part (an extended one) keeps no rounds now.
      rounds(o);
      delete o.mag;
      delete o.loaded;
    }
    const cells = o.items;
    if (!Array.isArray(cells)) return;
    // A grid's placed items, or a Mail message's loose ones.
    o.items = cells.filter((e: unknown) => {
      if (typeof e !== 'object' || e === null) return true;
      const cell = e as Record<string, unknown>;
      const item = (typeof cell.x === 'number' ? cell.item : cell) as
        Record<string, unknown> | undefined;
      if (!item || !isRetiredMagazine(item.item)) return true;
      const id = item.item as string;
      r.sold.set(id, (r.sold.get(id) ?? 0) + (typeof item.count === 'number' ? item.count : 1));
      rounds(item);
      return false;
    });
  });
  if (r.sold.size || r.rounds.size) {
    const mail = ((doc.mail as MailMessage[] | undefined) ??= []);
    let n = 0;
    for (const m of mail) n = Math.max(n, Number(m.id.slice(2)) || 0);
    mail.push({ id: `m-${n + 1}`, ...(magazineMail(r, at, !fitOwn) as Omit<MailMessage, 'id'>) });
  }
  return doc;
}

/**
 * Empties every bag lying in a grid (the stash's pages, pockets, the vault, a worn bag's
 * grid), and any bag in a Mail message, at any depth, into one Mail message (format 25 →
 * 26). The bags stay where they are, empty; the worn ones keep what's in them.
 */
export function storeBagsEmpty(doc: Record<string, unknown>, at: number): Record<string, unknown> {
  type Cell = { item: Raw };
  type Raw = { grid?: { items?: Cell[] } };
  const out: Raw[] = [];
  // A bag's contents, and theirs, as loose items, each bag left empty.
  let bags = 0;
  const unpack = (item: Raw | undefined, into: Raw[]): void => {
    const cells = item?.grid?.items;
    if (!Array.isArray(cells) || !cells.length) return;
    if (into === out) bags++;
    item!.grid!.items = [];
    for (const c of cells) {
      into.push(c.item);
      unpack(c.item, into);
    }
  };
  const grid = (g: unknown): void => {
    const cells = (g as { items?: Cell[] } | null | undefined)?.items;
    if (Array.isArray(cells)) for (const c of cells) unpack(c.item, out);
  };
  for (const page of (doc.stash as unknown[] | undefined) ?? []) grid(page);
  const gear = (doc.gear ?? {}) as Record<string, Raw | null>;
  grid(gear.pockets);
  grid(gear.vault);
  grid(gear.rig?.grid);
  grid(gear.backpack?.grid);
  const mail = ((doc.mail as MailMessage[] | undefined) ??= []);
  for (const m of mail) {
    const loose: Raw[] = [];
    for (const item of m.items as Raw[]) unpack(item, loose);
    (m.items as Raw[]).push(...loose);
  }
  if (out.length) {
    let n = 0;
    for (const m of mail) n = Math.max(n, Number(m.id.slice(2)) || 0);
    mail.push({
      id: `m-${n + 1}`,
      at,
      title: 'Stored bags emptied',
      text: `Bags and rigs are kept rolled up and empty now. Here is what was in the ${bags === 1 ? 'one' : bags} you had stored.`,
      items: out as unknown as Item[],
      money: 0,
    });
  }
  return doc;
}

/**
 * Format 24 → 25 (ID-6): folds every carrier's plates into it and takes every loose plate
 * out of its grid, wherever it lies (the stash, a bag, Mail), sending one Mail message with
 * what the vendors paid for them.
 */
export function retirePlates(doc: Record<string, unknown>, at: number): Record<string, unknown> {
  const refunds: PlateRefund[] = [];
  eachObject(doc, (o) => {
    if (typeof o.item === 'string' && typeof o.count === 'number')
      foldPlates(o as unknown as PlatedItem);
    const cells = o.items;
    if (!Array.isArray(cells)) return;
    // A grid's placed items, or a Mail message's loose ones.
    o.items = cells.filter((e: unknown) => {
      if (typeof e !== 'object' || e === null) return true;
      const cell = e as Record<string, unknown>;
      const item = (typeof cell.x === 'number' ? cell.item : cell) as PlatedItem | undefined;
      if (!item || !isRetiredPlate(item.item)) return true;
      refunds.push(...plateRefunds(item));
      return false;
    });
  });
  if (refunds.length) {
    const mail = ((doc.mail as MailMessage[] | undefined) ??= []);
    let n = 0;
    for (const m of mail) n = Math.max(n, Number(m.id.slice(2)) || 0);
    mail.push({ id: `m-${n + 1}`, items: [], ...plateMail(refunds, at) });
  }
  return doc;
}

/**
 * Each gun's own stock when stocks became parts (WF-1, format 19 → 20): the gun's
 * `defaults.stock` then. Frozen here, as content may change later.
 */
const STOCKS_IN_20: Readonly<Record<string, string>> = Object.fromEntries(
  [
    'aa-12',
    'ak-74m',
    'akm',
    'aks-74u',
    'as-val',
    'awm',
    'g3',
    'k10',
    'm250',
    'm416',
    'mcx-spear',
    'mp-133',
    'mp5',
    'mp7',
    'mpx',
    'pkm',
    'r93',
    'rpk-16',
    'saiga-12',
    'scar-h',
    'sks',
    'sv-98',
    'ump45',
  ].map((gun) => [gun, `${gun}-stock`]),
);

/**
 * Each magazine-fed gun's own magazine when magazines became items (MG-1, format 20 → 21):
 * the gun's `defaults.magazine` then. Frozen here, as content may change later.
 */
const MAGS_IN_21: Readonly<Record<string, string>> = Object.fromEntries(
  [
    'aa-12',
    'ak-74m',
    'akm',
    'aks-74u',
    'as-val',
    'aug-a3',
    'awm',
    'g18c',
    'g3',
    'k10',
    'm250',
    'm416',
    'm9a3',
    'mcx-spear',
    'mp5',
    'mp7',
    'mpx',
    'p226',
    'pkm',
    'r93',
    'rpk-16',
    'saiga-12',
    'scar-h',
    'sv-98',
    'ump45',
  ].map((gun) => [gun, `${gun}-mag`]),
);

/**
 * Takes the Intel desk out of a stored profile (format 15 → 16): its level, any decryption
 * in it (or any craft paying rep, which only it made), the contracts, and every flash and
 * hard drive, wherever they lie.
 */
function dropIntelDesk(doc: Record<string, unknown>): Record<string, unknown> {
  const d = { ...doc } as {
    hangar?: Record<string, unknown>;
    crafts?: Record<string, { vendor?: unknown }>;
    contracts?: unknown;
  };
  delete d.contracts;
  const { 'intel-desk': _level, ...hangar } = d.hangar ?? {};
  d.hangar = hangar;
  d.crafts = Object.fromEntries(
    Object.entries(d.crafts ?? {}).filter(([id, c]) => id !== 'intel-desk' && !('vendor' in c)),
  );
  return dropItems(d as Record<string, unknown>, new Set(['flash-drive', 'hard-drive']));
}

/** Takes items of these ids out of every grid in a stored profile, at any depth. */
function dropItems(doc: Record<string, unknown>, ids: ReadonlySet<string>) {
  const walk = (v: unknown): unknown => {
    if (Array.isArray(v)) return v.map(walk);
    if (typeof v !== 'object' || v === null) return v;
    const out: Record<string, unknown> = {};
    for (const [k, x] of Object.entries(v)) out[k] = walk(x);
    // A grid's items: { x, y, rotated, item: { item: id, ... } }.
    if (Array.isArray(out.items))
      out.items = out.items.filter(
        (g) => !ids.has((g as { item?: { item?: string } }).item?.item ?? ''),
      );
    return out;
  };
  return walk(doc) as Record<string, unknown>;
}

const RENAMED_VENDORS_IN_15: Readonly<Record<string, string>> = {
  quartermaster: 'guns-ammo-vendor',
  gunsmith: 'attachments-vendor',
};

/**
 * Format 31 → 32 (the user's call): no quest taken or done, no reputation, spending or level
 * with any vendor, and an empty quest pouch. Money, items, PMC XP and the Hangar stay.
 */
function restartQuests(doc: Record<string, unknown>): Record<string, unknown> {
  const { quest: _pouch, ...gear } = doc.gear as Record<string, unknown>;
  return { ...doc, gear, quests: {}, vendors: {} };
}

/** Moves a stored profile's standing with renamed vendors, and crafts that pay them rep. */
function renameVendors(
  doc: Record<string, unknown>,
  renamed: Readonly<Record<string, string>>,
): Record<string, unknown> {
  const d = doc as {
    vendors?: Record<string, unknown>;
    crafts?: Record<string, { vendor?: string }>;
  };
  const vendors: Record<string, unknown> = {};
  for (const [id, standing] of Object.entries(d.vendors ?? {}))
    vendors[renamed[id] ?? id] = standing;
  const crafts: Record<string, unknown> = {};
  for (const [id, c] of Object.entries(d.crafts ?? {}))
    crafts[id] = c.vendor && renamed[c.vendor] ? { ...c, vendor: renamed[c.vendor] } : c;
  return { ...d, vendors, crafts };
}

const RENAMED_IN_4: Readonly<Record<string, string>> = {
  'ammo-556': 'ammo-762x39',
  'mag-556-45': 'mag-762x39-45',
};

const RENAMED_IN_5: Readonly<Record<string, string>> = {
  'ammo-45acp-match': 'ammo-45acp',
  'ammo-762x54r-t46m': 'ammo-762x54r-hpbt',
};

/** Calls `visit` on every object in a stored profile, at any depth. */
function eachObject(doc: unknown, visit: (o: Record<string, unknown>) => void): void {
  if (Array.isArray(doc)) return doc.forEach((v) => eachObject(v, visit));
  if (typeof doc !== 'object' || doc === null) return;
  const o = doc as Record<string, unknown>;
  visit(o);
  for (const v of Object.values(o)) eachObject(v, visit);
}

/**
 * The British spellings scripts/american-spelling.mjs changed (2026-11-11) that a stored
 * profile can hold, in keys and ids, longest first. Lower case and Capitalized, as in
 * bodyArmour.
 */
const BRITISH: readonly (readonly [RegExp, string])[] = (
  [
    ['jewellery', 'jewelry'],
    ['aluminium', 'aluminum'],
    ['armour', 'armor'],
    ['colour', 'color'],
    ['centre', 'center'],
    ['calibre', 'caliber'],
    ['favour', 'favor'],
    ['metre', 'meter'],
    ['licence', 'license'],
    ['grey', 'gray'],
  ] as const
).flatMap(([gb, us]) => [
  [new RegExp(gb, 'g'), us] as const,
  [
    new RegExp(gb[0]!.toUpperCase() + gb.slice(1), 'g'),
    us[0]!.toUpperCase() + us.slice(1),
  ] as const,
]);

function american(text: string): string {
  let out = text;
  for (const [gb, us] of BRITISH) out = out.replace(gb, us);
  return out;
}

/** Every key and string in a stored profile in American spelling (format 18 → 19). */
function americanSpelling(doc: Record<string, unknown>): Record<string, unknown> {
  const walk = (v: unknown): unknown => {
    if (typeof v === 'string') return american(v);
    if (Array.isArray(v)) return v.map(walk);
    if (typeof v !== 'object' || v === null) return v;
    const out: Record<string, unknown> = {};
    for (const [k, x] of Object.entries(v)) out[american(k)] = walk(x);
    return out;
  };
  return walk(doc) as Record<string, unknown>;
}

/** A stored profile with guns of this item back on their own round (Item.loaded removed). */
function unload(doc: Record<string, unknown>, gun: string): Record<string, unknown> {
  eachObject(doc, (o) => {
    if (o.item === gun) delete o.loaded;
  });
  return doc;
}

/** A stored profile with any optic taken off guns of this item (the optic is lost). */
function dropOptics(doc: Record<string, unknown>, gun: string): Record<string, unknown> {
  eachObject(doc, (o) => {
    const a = o.attachments as Record<string, unknown> | undefined;
    if (o.item === gun && a?.optic) {
      a.optic = null;
      delete o.sight;
    }
  });
  return doc;
}

/**
 * A copy of a stored profile with item ids (items, fitted attachments and the round a gun
 * is loaded with) renamed.
 */
function renameItems(doc: Record<string, unknown>, ids: Readonly<Record<string, string>>) {
  const renamed = (key?: string): boolean =>
    key === 'item' || key === 'attachment' || key === 'loaded';
  const walk = (v: unknown, key?: string): unknown => {
    if (Array.isArray(v)) return v.map((x) => walk(x));
    if (typeof v === 'string') return renamed(key) ? (ids[v] ?? v) : v;
    if (typeof v !== 'object' || v === null) return v;
    const out: Record<string, unknown> = {};
    for (const [k, x] of Object.entries(v))
      out[k] = walk(x, key === 'attachments' ? 'attachment' : k);
    return out;
  };
  return walk(doc) as Record<string, unknown>;
}

/** Checks the shape of gear sent by a client, before checkGear. Null if it's malformed. */
export function parseGear(raw: unknown): Gear | null {
  // Gear a raid server on older code sends still has the knife's slot.
  const parsed = gearShape.safeParse(retireKnife(raw));
  return parsed.success ? (parsed.data as unknown as Gear) : null;
}

/**
 * A kit's item: a gun has the attachments kit.fitted names for it, and a full load of the
 * round kit.loaded names for it, or none.
 */
function kitItem(items: ItemDb, kit: StartingKitDef, id: string, count = 1): Item {
  const def = itemDef(items, id);
  if (def.type !== 'weapon') return createItem(items, id, count);
  return createWeapon(items, id, kit.fitted[id] ?? [], kit.loaded[id]);
}

/**
 * A new profile from a starting kit. Throws if the kit doesn't fit, loads
 * a gun with a round it can't fire, or fits a gun with an attachment it can't take.
 */
export function newProfile(items: ItemDb, kit: StartingKitDef): Profile {
  for (const [gun, round] of Object.entries(kit.loaded)) {
    if (!firesRound(items, weaponDef(items, gun), round))
      throw new Error(`kit ${kit.id}: ${gun} can't be loaded with "${round}"`);
  }
  const gear = createGear(true);
  const slots = gear as unknown as Record<GearSlot, Item | null>;
  for (const [slot, id] of Object.entries(kit.gear) as [GearSlot, string][]) {
    const item = kitItem(items, kit, id);
    if (!fitsSlot(items, slot, item)) throw new Error(`kit ${kit.id}: "${id}" can't go in ${slot}`);
    const conflict = gearConflict(items, gear, slot, item);
    if (conflict) throw new Error(`kit ${kit.id}: "${id}": ${conflict}`);
    slots[slot] = item;
  }
  gear.hand = gear.primary1 ? 'primary1' : gear.sidearm ? 'sidearm' : 'knife';
  for (const s of kit.carried) {
    let left = s.count ?? 1;
    const item = kitItem(items, kit, s.item, left);
    for (let i = 0; i < CARRIED_GRIDS && left > 0; i++) {
      const grid = carriedGrid(gear, i);
      if (grid) left = addItem(items, grid, item);
    }
    if (left > 0) throw new Error(`kit ${kit.id}: no room to carry "${s.item}"`);
  }
  const stash = createGrid(PROFILE.stash[0], PROFILE.stashRows[0], true);
  for (const s of kit.stash) {
    if (addItem(items, stash, kitItem(items, kit, s.item, s.count ?? 1)) > 0)
      throw new Error(`kit ${kit.id}: no room in the stash for "${s.item}"`);
  }
  return {
    formatVersion: 36,
    money: kit.money,
    xp: 0,
    stash: [stash],
    gear,
    quests: {},
    vendors: {},
    hangar: {},
  };
}

/** The Hangar modules whose levels give stash space (H4; hangar.md). */
export const STASH_MODULE = 'stash';
export const SECURE_LOCKER = 'secure-locker';

const levelOf = (p: Profile, module: string) => p.hangar[module] ?? 0;

/** How many plain pages (not category pages) a profile has: they come first. */
export function plainPages(p: Profile): number {
  const n = p.stash.findIndex((g) => g.only);
  return n < 0 ? p.stash.length : n;
}

/** The Stash module's top level: the last step of PROFILE.stashRows. */
export const STASH_TOP = PROFILE.stashRows.length - 1;

/** The plain pages' heights at a Stash level: its rows in full pages, then what's left. */
export function stashPageHeights(level: number): number[] {
  const rows = PROFILE.stashRows[Math.max(0, Math.min(level, STASH_TOP))]!;
  const full = PROFILE.stash[1];
  const heights: number[] = [];
  for (let left = rows; left > 0; left -= full) heights.push(Math.min(full, left));
  return heights;
}

/** The plain pages' heights a profile's Stash level gives. */
export function stashHeightsOf(p: Profile): number[] {
  return stashPageHeights(levelOf(p, STASH_MODULE));
}

/** A vault's shape: its size and the cells it hasn't opened yet. */
export interface VaultShape {
  w: number;
  h: number;
  locked: readonly Cell[];
}

/** A vault shape from its rows (PROFILE.vaults). */
export function vaultShapeOf(rows: readonly string[]): VaultShape {
  const locked: Cell[] = [];
  rows.forEach((r, y) => [...r].forEach((c, x) => c === '.' && locked.push({ x, y })));
  return { w: rows[0]!.length, h: rows.length, locked };
}

/** The vault's shape at a Secure locker level. */
export function vaultShapeAt(level: number): VaultShape {
  const shapes = PROFILE.vaults;
  return vaultShapeOf(shapes[Math.max(0, Math.min(level, shapes.length - 1))]!);
}

/** The vault's shape at a profile's Secure locker level. */
export function vaultShape(p: Profile): VaultShape {
  return vaultShapeAt(levelOf(p, SECURE_LOCKER));
}

/** How many cells a vault shape holds. */
export function vaultCells(v: VaultShape): number {
  return v.w * v.h - v.locked.length;
}

/**
 * The category pages a profile has unlocked, in order. None yet: they'll come from quest
 * rewards (the user's call, 2026-12-12), and auto sort and the checks already handle them.
 */
export function categoryPages(
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- quest rewards will read it
  _p: Profile,
): readonly { only: PageCategory; size: readonly [number, number] }[] {
  return [];
}

/**
 * Gives a profile the stash space its Hangar levels give (H4): the vault at the Secure
 * locker's size (see reshape: what no longer fits goes to the stash), the plain pages at the
 * Stash level's heights (a page grows, and new ones come empty, after the plain ones), and
 * the category pages it has unlocked, empty, at the end. A category page it no longer has
 * goes, its items moved onto the plain pages where they fit (what doesn't fit goes to
 * `spill`, see refit; without one it stays, and checkProfile refuses it). Run after an upgrade, and on stored profiles where settleVault
 * ran (only ever on what the server stored: a raid's vault must come back the size it went
 * in, checkGear's job).
 */
export function settleHangarSpace(items: ItemDb, p: Profile, spill?: Item[]): void {
  const v = vaultShape(p);
  const vault = p.gear.vault;
  if (vault && !sameShape(vault, v.w, v.h, undefined, v.locked))
    reshape(items, vault, v.w, v.h, undefined, p.stash, v.locked, spill);
  const heights = stashHeightsOf(p);
  const w = PROFILE.stash[0];
  for (let n = plainPages(p); n < heights.length; n++)
    p.stash.splice(n, 0, createGrid(w, heights[n]!, true));
  // Not a page with an item that doesn't exist (checkProfile refuses it).
  const known = (g: Grid) => g.items.every((i) => items.has(i.item.item));
  const kept = p.stash.slice(0, heights.length);
  for (let n = 0; n < heights.length; n++) {
    const page = kept[n]!;
    if ((page.w !== w || page.h !== heights[n]) && known(page))
      reshape(items, page, w, heights[n]!, undefined, kept, undefined, spill);
  }
  // Pages the level no longer gives: plain ones past its last, category ones not unlocked.
  const cats = categoryPages(p);
  const gone = p.stash.filter(
    (g, n) => (g.only ? !cats.some((c) => c.only === g.only) : n >= heights.length) && known(g),
  );
  for (const page of gone) {
    page.items = page.items.filter((g) => !kept.some((to) => addItem(items, to, g.item) === 0));
    if (spill) spill.push(...page.items.splice(0).map((g) => g.item));
    if (!page.items.length) p.stash.splice(p.stash.indexOf(page), 1);
  }
  for (const c of cats) {
    if (p.stash.some((g) => g.only === c.only)) continue;
    const page = createGrid(c.size[0], c.size[1]);
    page.only = c.only;
    p.stash.push(page);
  }
}

/**
 * Auto sort on close (H4, the user's call, 2026-11-10): moves what lies loose on the bought
 * pages onto the category page for its kind, as much as fits (stacks topped up first), so
 * a double-tap into the stash needn't know about category pages. Returns whether anything
 * moved. What doesn't fit stays where it was.
 */
export function sortToCategoryPages(items: ItemDb, p: Profile): boolean {
  let moved = false;
  for (const page of p.stash.slice(0, plainPages(p))) {
    page.items = page.items.filter((g) => {
      const to = p.stash.find((c) => c.only && canHold(items, c, g.item));
      if (!to) return true;
      // addItem lowers the count by what it placed (the object itself goes over if it all fits).
      const count = g.item.count;
      const left = addItem(items, to, g.item);
      if (left < count) moved = true;
      return left > 0;
    });
  }
  return moved;
}

/**
 * Moves a pistol out of a primary slot, where it could go before 2026-10-30: into the
 * sidearm if that's empty, else onto the first stash page with room, else to `spill` (see
 * refit; without one it stays, and checkGear refuses it). Run on stored profiles and raid results before they're checked.
 */
export function settleGuns(
  items: ItemDb,
  gear: Gear,
  stash: readonly Grid[],
  spill?: Item[],
): void {
  for (const slot of ['primary1', 'primary2'] as const) {
    const item = gear[slot];
    if (!item || fitsSlot(items, slot, item)) continue;
    if (!gear.sidearm && fitsSlot(items, 'sidearm', item)) gear.sidearm = item;
    else if (!stash.some((page) => addItem(items, page, item) === 0)) {
      if (!spill) continue;
      spill.push(item);
    }
    gear[slot] = null;
    if (gear.hand === slot) gear.hand = gear.sidearm === item ? 'sidearm' : 'knife';
  }
}

/**
 * Turns pockets saved as the old 4×1 grid (until 2026-11-08) into GEAR.pockets' five 1×1
 * slots (see reshape): anything bigger than 1×1 goes to the stash. As for the vault, only
 * the old shape is settled. Run where settleGuns is.
 */
export function settlePockets(
  items: ItemDb,
  gear: Gear,
  stash: readonly Grid[],
  spill?: Item[],
): void {
  const p = gear.pockets;
  if (p.w !== 4 || p.h !== 1 || p.sections) return;
  reshape(
    items,
    p,
    GEAR.pockets[0],
    GEAR.pockets[1],
    POCKET_SECTIONS.map((s) => ({ ...s })),
    stash,
    undefined,
    spill,
  );
}

/**
 * Gives every rig and backpack (worn, or stored on a stash page) its def's grid shape, when
 * the def changed after it was saved: sections came in on 2026-11-06 (see reshape). The
 * shape is the def's, whatever was sent, and a bag's contents stay the owner's either way
 * (kept with it, or moved to the stash), so nothing is gained by sending another. Run
 * where settleGuns is.
 */
export function settleBags(
  items: ItemDb,
  gear: Gear,
  stash: readonly Grid[],
  spill?: Item[],
): void {
  const settle = (bag: Item | null) => {
    if (!bag?.grid) return;
    const def = itemDef(items, bag.item);
    if (def.type !== 'container') return;
    // Backpacks saved before 2026-11-10 take empty bags too (Grid.bags); a bag that
    // stopped being a backpack sheds any it holds to the stash, as reshape moves things.
    if (def.slot === 'backpack') bag.grid.bags = true;
    else if (bag.grid.bags) {
      delete bag.grid.bags;
      const grid = bag.grid;
      const shed = grid.items.filter((g) => !canHold(items, grid, g.item));
      grid.items = grid.items.filter((g) => !shed.includes(g));
      // No room in the stash: to spill, else it stays, and checkGear refuses it.
      for (const g of shed)
        if (!stash.some((page) => addItem(items, page, g.item) === 0))
          if (spill) spill.push(g.item);
          else grid.items.push(g);
    }
    // A rig that gained armor in content since starts it new; one that lost it, sheds it.
    if (def.armor) {
      if (bag.durability === undefined) bag.durability = def.armor.durability;
      if (bag.max !== undefined && bag.max > def.armor.durability) delete bag.max;
      bag.durability = Math.min(bag.durability, bag.max ?? def.armor.durability);
    } else {
      delete bag.durability;
      delete bag.max;
    }
    // The bags a backpack holds are settled as well.
    for (const g of bag.grid.items) settle(g.item);
    const sections = sectionsOf(def);
    if (sameShape(bag.grid, def.grid[0], def.grid[1], sections)) return;
    reshape(items, bag.grid, def.grid[0], def.grid[1], sections, stash, undefined, spill);
  };
  settle(gear.rig);
  settle(gear.backpack);
  for (const page of stash) for (const g of page.items) settle(g.item);
  // Body armor worn under a rig that became armored goes to the stash (no room: to spill,
  // else it stays, and checkGear refuses it).
  const body = gear.bodyArmor;
  if (body && gear.rig && isArmoredRig(itemDef(items, gear.rig.item))) {
    if (stash.some((page) => addItem(items, page, body) === 0)) gear.bodyArmor = null;
    else if (spill) {
      spill.push(body);
      gear.bodyArmor = null;
    }
  }
}

/**
 * Re-fits every grid of a stored profile's (2026-11-06): an item that no longer fits where
 * it was saved, because its size changed in content (the MP-133 grew to 4×2), moves as
 * reshape moves it. Stash pages first, so what the gear sheds lands on them as they'll
 * be. Only for stored profiles and extracted raid results: after a death it would move a
 * vault's overstuffing into the stash. What the stash has no room for goes to `spill`
 * (see refit).
 */
export function settleFits(
  items: ItemDb,
  gear: Gear,
  stash: readonly Grid[],
  spill?: Item[],
): void {
  const grids: Grid[] = [];
  // Every bag's grid, and the bags in it, at any depth.
  const add = (grid: Grid): void => {
    grids.push(grid);
    for (const g of grid.items) if (g.item.grid) add(g.item.grid);
  };
  for (const page of stash) add(page);
  for (const bag of [gear.rig, gear.backpack]) if (bag?.grid) add(bag.grid);
  grids.push(gear.pockets);
  if (gear.vault) grids.push(gear.vault);
  for (const grid of grids) {
    // Not one with an item that doesn't exist (a forged result): checkGear refuses it.
    if (grid.items.every((g) => items.has(g.item.item))) refit(items, grid, stash, spill);
  }
}

/** Gives a grid a new shape, then re-fits what's in it (see refit). */
function reshape(
  items: ItemDb,
  grid: Grid,
  w: number,
  h: number,
  sections: Section[] | undefined,
  stash: readonly Grid[],
  locked?: readonly Cell[],
  spill?: Item[],
): void {
  grid.w = w;
  grid.h = h;
  if (sections) grid.sections = sections;
  else delete grid.sections;
  if (locked?.length) grid.locked = locked.map((c) => ({ ...c }));
  else delete grid.locked;
  refit(items, grid, stash, spill);
}

/**
 * Moves anything in a grid that doesn't fit where it is (past its edge, across its
 * sections, or over an item before it) to a free spot in it, else onto the first stash
 * page with room, else into `spill`, which the caller sends to Mail (features/mail.md:
 * nothing a change leaves without a place fails the profile's checks). Without a spill it
 * stays, and checkGear refuses it.
 */
function refit(items: ItemDb, grid: Grid, stash: readonly Grid[], spill?: Item[]): void {
  const all = grid.items;
  const off: GridItem[] = [];
  grid.items = [];
  for (const g of all) {
    const w = itemWidth(items, g.item, g.rotated);
    const h = itemHeight(items, g.item, g.rotated);
    if (isFree(items, grid, g.x, g.y, w, h)) grid.items.push(g);
    else off.push(g);
  }
  for (const g of off) {
    if (addItem(items, grid, g.item) === 0) continue;
    if (stash.some((page) => page !== grid && addItem(items, page, g.item) === 0)) continue;
    if (spill) spill.push(g.item);
    else grid.items.push(g);
  }
}

/** Puts every gun down: no cooldown, reload or trigger held, as stored between raids. */
export function restGear(gear: Gear): void {
  forEachItem(gear, [], (item) => {
    // Guns only: a loose magazine has rounds (mag) too (MG-1).
    if (item.mag === undefined || !item.attachments) return;
    const w = item as WeaponState;
    w.cooldown = 0;
    w.reloading = 0;
    w.triggerHeld = false;
    delete w.reloadWith;
    delete w.reloadByHand;
    delete w.checking;
    delete w.checks;
  });
}

/** Calls fn for every item in the gear and stash, containers' contents included. */
function forEachItem(gear: Gear, stash: readonly Grid[], fn: (item: Item) => void): void {
  const grid = (g: Grid) => {
    for (const gi of g.items) visit(gi.item);
  };
  const visit = (item: Item) => {
    fn(item);
    if (item.grid) grid(item.grid);
  };
  for (const slot of GEAR_SLOTS) {
    const item = gear[slot];
    if (item) visit(item);
  }
  grid(gear.pockets);
  if (gear.vault) grid(gear.vault);
  for (const page of stash) grid(page);
}

/**
 * How many of each item a profile has, counting stacks, the attachments on guns and the
 * rounds loaded in them (as their ammo item, so unloading a gun makes nothing).
 */
export function countItems(items: ItemDb, p: Profile): Map<string, number> {
  const out = new Map<string, number>();
  const add = (id: string, n: number) => out.set(id, (out.get(id) ?? 0) + n);
  forEachItem(p.gear, p.stash, (item) => {
    add(item.item, item.count);
    if (item.fitted) add(item.fitted.item, 1);
    for (const a of Object.values(item.attachments ?? {})) if (a) add(a, 1);
    if (item.mag && item.loaded) add(item.loaded, item.mag);
  });
  return out;
}

/**
 * The first item there's more of in after than in before, or null. Moving things around
 * between raids (the stash, session 13) can't make items: only raids and vendors can.
 */
export function itemGained(items: ItemDb, before: Profile, after: Profile): string | null {
  const had = countItems(items, before);
  for (const [id, n] of countItems(items, after)) if (n > (had.get(id) ?? 0)) return id;
  return null;
}

/**
 * What an item's state is worth to a save check: uses left, as the sim reads them when
 * left is left out (a med 1, a repair kit 0, a key no limit). Null for items without uses.
 */
function usesLeft(items: ItemDb, item: Item): number | null {
  const type = items.get(item.item)?.type;
  if (type === 'med') return item.left ?? 1;
  if (type === 'repair') return item.left ?? 0;
  if (type === 'key') return item.left ?? Infinity;
  return null;
}

/**
 * The first way an item got better between two profiles that moving things around can't
 * explain (T1), as a message, or null. Found in raid: no item has more of it found than
 * before (a mixed stack counts those found in it). Uses left: matched item by item, best to
 * best, none has more than one before it, so a save can't refill meds, kits or keys, or
 * pour one into another. Armor durability is overRepaired's, as kits mend it.
 */
export function stateGained(items: ItemDb, before: Profile, after: Profile): string | null {
  const tally = (p: Profile) => {
    const found = new Map<string, number>();
    const uses = new Map<string, number[]>();
    const add = (item: Item) => {
      const n = foundCount(item);
      if (n) found.set(item.item, (found.get(item.item) ?? 0) + n);
      for (const id of foundParts(item)) found.set(id, (found.get(id) ?? 0) + 1);
      const left = usesLeft(items, item);
      if (left !== null) {
        const list = uses.get(item.item) ?? [];
        for (let n = 0; n < item.count; n++) list.push(left);
        uses.set(item.item, list);
      }
      if (item.fitted) add(item.fitted);
    };
    forEachItem(p.gear, p.stash, add);
    for (const list of uses.values()) list.sort((a, b) => b - a);
    return { found, uses };
  };
  const a = tally(before);
  const b = tally(after);
  for (const [id, n] of b.found)
    if (n > (a.found.get(id) ?? 0)) return `more "${id}" found in raid than before`;
  for (const [id, list] of b.uses) {
    const had = a.uses.get(id) ?? [];
    if (list.some((left, i) => left > (had[i] ?? -Infinity) + 1e-6))
      return `"${id}" has more uses left than before`;
  }
  return null;
}

/**
 * What repairs can change (ID-13): the points left in the repair kits of each kind, and
 * for each armor item (armored rigs too) the durability and max durability (sim/repair.ts) of
 * every piece of it, highest first.
 */
function repairState(items: ItemDb, p: Profile) {
  const points = Object.fromEntries(REPAIR_KINDS.map((k) => [k, 0])) as Record<RepairKind, number>;
  const armor = new Map<string, { kind: RepairKind; durability: number[]; max: number[] }>();
  const add = (item: Item) => {
    const def = items.get(item.item);
    const of = def && armorOf(def);
    const kind = def && repairKindOf(def);
    if (of && kind) {
      let a = armor.get(item.item);
      if (!a) armor.set(item.item, (a = { kind, durability: [], max: [] }));
      a.durability.push(item.durability ?? 0);
      a.max.push(item.max ?? of.durability);
    } else if (def?.type === 'repair') points[def.repairs] += item.left ?? 0;
    if (item.fitted) add(item.fitted);
  };
  forEachItem(p.gear, p.stash, add);
  for (const a of armor.values()) {
    a.durability.sort((x, y) => y - x);
    a.max.sort((x, y) => y - x);
  }
  return { points, armor };
}

/**
 * Whether armor gained more durability between two profiles than repair kits of its kind
 * lost points (session 13b, ID-13): between raids, only repairs mend armor, and a vest kit
 * never mends a helmet. Or gained max durability, which nothing gives back (2026-11-06).
 *
 * Counted piece by piece, not as a total (T1): the pieces of one item are matched highest
 * to highest, which is the least mending that explains the change, so durability can't be
 * poured from a cheap vest into a dear one, nor between two of the same. An honest save is
 * never refused by it: every piece only wore, or was mended by points a kit lost.
 */
export function overRepaired(items: ItemDb, before: Profile, after: Profile): boolean {
  const a = repairState(items, before);
  const b = repairState(items, after);
  const mended = Object.fromEntries(REPAIR_KINDS.map((k) => [k, 0])) as Record<RepairKind, number>;
  for (const [id, now] of b.armor) {
    const was = a.armor.get(id);
    for (let i = 0; i < now.durability.length; i++) {
      mended[now.kind] += Math.max(0, now.durability[i]! - (was?.durability[i] ?? 0));
      if (now.max[i]! > (was?.max[i] ?? 0) + 1e-6) return true;
    }
  }
  return REPAIR_KINDS.some((k) => mended[k] > a.points[k] - b.points[k] + 1e-6);
}

/**
 * Checks a profile against the items: see checkGear, plus the stash pages' number and
 * size and the money's sanity limit. Returns the first problem, or null.
 */
export function checkProfile(items: ItemDb, p: Profile): string | null {
  if (p.money > PROFILE.maxMoney) return `money ${p.money} is over the limit`;
  const bought = plainPages(p);
  const heights = stashHeightsOf(p);
  if (bought !== heights.length)
    return `${bought} stash pages, not the ${heights.length} the Stash level gives`;
  // The category pages Stash has unlocked, each once, after the bought ones (H4).
  const cats = categoryPages(p);
  if (p.stash.length - bought !== cats.length)
    return `${p.stash.length - bought} category pages, not ${cats.length}`;
  for (let i = 0; i < p.stash.length; i++) {
    const cat = cats[i - bought];
    const [w, h] = cat ? cat.size : [PROFILE.stash[0], heights[i]!];
    const page = p.stash[i]!;
    if (page.only !== cat?.only)
      return `stash page ${i + 1} must be ${cat?.only ?? 'a bought page'}`;
    const bad = checkGrid(items, page, w, h, !cat, `stash page ${i + 1}`);
    if (bad) return bad;
  }
  // A Mail item may be more than a stack (a migration's rounds): taking it splits it.
  for (const m of p.mail ?? [])
    for (const item of m.items) {
      const bad = checkItem(items, item, `mail "${m.title}"`, true);
      if (bad) return bad;
    }
  return checkGear(items, p.gear, vaultShape(p));
}

/**
 * Checks gear against the items: every item exists, has the fields its type needs within
 * its limits (stack size, durability, rounds, uses), and fits where it is (its gear slot,
 * or inside its grid without overlapping, with no containers in containers). Pockets and
 * the vault must be their usual shape (the vault's, from the Secure locker: vaultShape). Returns the first problem, or null.
 */
export function checkGear(
  items: ItemDb,
  gear: Gear,
  vault: VaultShape = vaultShapeAt(0),
): string | null {
  for (const slot of GEAR_SLOTS) {
    const item = gear[slot];
    if (!item) continue;
    const bad = checkItem(items, item, slot);
    if (bad) return bad;
    if (!fitsSlot(items, slot, item)) return `${slot}: "${item.item}" can't go there`;
  }
  if (gear.bodyArmor && gear.rig && isArmoredRig(itemDef(items, gear.rig.item)))
    return "body armor can't be worn with an armored rig";
  if (!gear.vault) return 'a player must have a vault';
  for (const s of gear.quest ?? []) {
    if (!isQuestItem(items, s.item)) return `quest pouch: "${s.item}" isn't a quest item`;
  }
  // Only a backpack's grid is marked as one (checkItem checks those).
  if (gear.pockets.bags || gear.vault.bags) return "pockets and the vault can't take bags";
  // No bag in the vault, even rolled up (ID-8).
  if (gear.vault.items.some((g) => items.get(g.item.item)?.type === 'container'))
    return "the vault can't take a bag or rig";
  return (
    checkGrid(
      items,
      gear.pockets,
      GEAR.pockets[0],
      GEAR.pockets[1],
      false,
      'pockets',
      POCKET_SECTIONS,
    ) ?? checkGrid(items, gear.vault, vault.w, vault.h, false, 'vault', undefined, vault.locked)
  );
}

function checkGrid(
  items: ItemDb,
  grid: Grid,
  w: number,
  h: number,
  containers: boolean,
  where: string,
  sections?: readonly Section[],
  locked?: readonly Cell[],
): string | null {
  if (!sameShape(grid, w, h, sections, locked) || grid.containers !== containers)
    return `${where}: must be ${w}×${h}${sections ? ` in ${sections.length} sections` : ''}${locked?.length ? ` with ${locked.length} locked` : ''}${containers ? ' and hold containers' : ''}`;
  for (let i = 0; i < grid.items.length; i++) {
    const gi = grid.items[i]!;
    const at = `${where}[${gi.x},${gi.y}]`;
    const bad = checkItem(items, gi.item, at);
    if (bad) return bad;
    // Quest items live in the quest pouch, never a grid.
    if (isQuestItem(items, gi.item.item))
      return `${at}: "${gi.item.item}" belongs in the quest pouch`;
    if (!canHold(items, grid, gi.item)) return `${at}: "${gi.item.item}" can't go in ${where}`;
    const iw = itemWidth(items, gi.item, gi.rotated);
    const ih = itemHeight(items, gi.item, gi.rotated);
    if (!isFree(items, grid, gi.x, gi.y, iw, ih, i))
      return `${at}: "${gi.item.item}" is outside the grid or overlaps another item`;
  }
  return null;
}

const scratchStats = createWeaponStats();

/** Armor's durability, or an armored rig's: 0 to its max, and its max to the def's. */
function checkDurability(item: Item, full: number, at: string): string | null {
  if (item.max !== undefined && item.max > full)
    return `${at}: max durability must be 0 to ${full}`;
  if (item.durability === undefined || item.durability > (item.max ?? full) + 1e-6)
    return `${at}: durability must be 0 to ${item.max ?? full}`;
  return null;
}

function checkItem(items: ItemDb, item: Item, where: string, stacks = false): string | null {
  const def = items.get(item.item);
  if (!def) return `${where}: no item "${item.item}"`;
  const at = `${where}: ${def.id}`;
  if (stacks ? stackSize(def) === 1 && item.count !== 1 : item.count > stackSize(def))
    return `${at}: ${item.count} is more than a stack`;
  if (item.marks && (item.found || (item.marks.found ?? 0) >= item.count))
    return `${at}: found marks must be fewer than its count`;
  if (item.grid && def.type !== 'container') return `${at}: only rigs and backpacks have a grid`;
  if (item.attachments && def.type !== 'weapon') return `${at}: only guns have attachments`;
  if (item.fitted && def.type !== 'armor') return `${at}: only helmets have goggles`;
  switch (def.type) {
    case 'weapon':
      return checkWeapon(items, item, def, at);
    case 'armor': {
      // A helmet's goggles (GZ-5).
      if (item.fitted) {
        const part = items.get(item.fitted.item);
        if (!part || !mountsOn(def, part)) return `${at}: "${item.fitted.item}" doesn't go on it`;
        const bad = checkItem(items, item.fitted, `${at} fitted`);
        if (bad) return bad;
      }
      return checkDurability(item, def.durability, at);
    }
    case 'container':
      if (!item.grid) return `${at}: no grid`;
      // An armored rig has armor's durability (2026-11-11); another rig has none.
      if (def.armor) {
        const bad = checkDurability(item, def.armor.durability, at);
        if (bad) return bad;
      } else if (item.durability !== undefined || item.max !== undefined)
        return `${at}: only armor has durability`;
      if (!!item.grid.bags !== (def.slot === 'backpack'))
        return `${at}: ${def.slot === 'backpack' ? 'must' : "mustn't"} take bags`;
      return checkGrid(items, item.grid, def.grid[0], def.grid[1], false, def.id, sectionsOf(def));
    case 'med':
      return checkLeft(item, def.hp ?? def.uses ?? 1, at);
    case 'repair':
      return checkLeft(item, def.points, at);
    case 'key':
      return def.uses === undefined ? null : checkLeft(item, def.uses, at);
    case 'attachment':
      // No part holds rounds (ID-10).
      return item.mag !== undefined || item.loaded !== undefined ? `${at}: holds no rounds` : null;
    default:
      return null;
  }
}

function checkLeft(item: Item, max: number, at: string): string | null {
  return item.left === undefined || item.left > max
    ? `${at}: what's left must be 0 to ${max}`
    : null;
}

function checkWeapon(items: ItemDb, item: Item, def: WeaponDef, at: string): string | null {
  if (item.mag === undefined || !item.attachments) return `${at}: a gun needs mag and attachments`;
  for (const slot of ATTACHMENT_SLOTS) {
    const id = item.attachments[slot];
    if (!id) continue;
    const a = items.get(id);
    if (a?.type !== 'attachment' || !fitsIn(items, def, a as AttachmentDef, slot))
      return `${at}: "${id}" doesn't fit its ${slot} slot`;
    const by = blockedBy(items, item, slot);
    if (by) return `${at}: "${id}" is in the ${slot} slot "${by}" blocks`;
  }
  if (item.folded && !stockFolds(items, item)) return `${at}: folded, with no stock that folds`;
  const w = { cooldown: 0, reloading: 0, triggerHeld: false, ...item } as WeaponState;
  const magazine = weaponStats(items, w, scratchStats).magazine;
  if (item.mag > magazine) return `${at}: ${item.mag} rounds is more than its magazine`;
  if (item.mag > 0 && item.loaded === undefined) return `${at}: holds rounds and names none`;
  if (item.loaded !== undefined && !firesRound(items, def, item.loaded))
    return `${at}: it doesn't fire "${item.loaded}"`;
  return null;
}
