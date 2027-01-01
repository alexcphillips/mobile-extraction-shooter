import {
  ATTACHMENT_SLOTS,
  GUN_STATS,
  HANDLING,
  PELLET_SPREAD_AT,
  aimTimeAt,
  aimMoveAt,
  raiseTimeAt,
  attachmentDef,
  caliberOf,
  sightsOf,
  pointsOf,
  statAt,
  fitsOn,
  slotsTakenBy,
  noAttachments,
  slotsOfKind,
  isMagazine,
  magazineFed,
  roundCaliber,
  roundOf,
  stockFolds,
  swayAt,
  weaponDef,
  type AmmoDef,
  type AttachmentSlot,
  type GunStat,
  type ItemDb,
  type WeaponDef,
} from '../content/items';
import type { Item, PartMark } from '../inventory/grid';
import { createRng, keyedHash, nextFloat, type Rng } from '../rng';
import { TICK_SECONDS } from '../tick';
import { createRayHit, type CollisionWorld } from '../world/collision-world';
import { ARM_THROUGH, HEALTH, badlyHurt, brokenArms, shootCharacter, type Wound } from './health';
import {
  CARRIED_GRIDS,
  QUICK_GRIDS,
  carriedAmmo,
  carriedGrid,
  equip,
  heldWeapon,
  stow,
  takeAmmo,
} from './gear';
import { cameOffGun } from './raid';
import { GLASS, breakGlass, glassHit } from './glass';
import { createCharacterHit, isArm, raycastCharacters } from './hit-zones';
import { FLASHLIGHT } from './flashlight';
import { RECOIL, kickRecoil, settleRecoil } from './recoil';
import { STAMINA, staminaBreath } from './stamina';
import {
  entityById,
  eyeHeight,
  eyeX,
  eyeZ,
  type Character,
  type EntityId,
  type PlayerInput,
  type SimState,
} from './state';
import { unset } from './unset';
import { datan2, dcos, dexp, dpow, dsin, hypot } from '../math';

const DT = TICK_SECONDS;
const DEG = Math.PI / 180;
/** How far a gun sways standing still, aimed, in radians. */
const SWAY_YAW = 0.35 * DEG;
const SWAY_PITCH = 0.25 * DEG;
/**
 * How far a gun wanders from the hip, as shares of its hip-fire degrees (2026-12-30, the
 * user's call: shots go where the barrel points, from the hip too, so what misses is a gun
 * seen to wander, not a hidden roll). Two slow swings each way, so it isn't a rhythm to time.
 */
const HIP_YAW = 0.35;
const HIP_PITCH = 0.25;
/** Sway at walking speed and up, as a multiple of standing still. */
const SWAY_MOVING = 2;
const SWAY_WALK_SPEED = 3;
/** Sway per broken arm, added to 1. */
const SWAY_BROKEN_ARM = 2;
/** Low stamina (PS-1): under STAMINA.breathFrom, sway grows to this added to 1 when empty. */
const SWAY_TIRED = 0.8;
/**
 * Badly hurt (PS-1, HEALTH.badlyHurt): a faint, fast tremor on top of the sway, in radians.
 * It's the hands, so held breath doesn't steady it. Two frequencies (rad/s) so it never
 * settles into a rhythm; the tick (30 Hz) samples it a few times a shake, which reads as jitter.
 */
const TREMOR_YAW = 0.07 * DEG;
const TREMOR_PITCH = 0.05 * DEG;
const TREMOR_FREQ_A = 31;
const TREMOR_FREQ_B = 47;
/**
 * The furthest a gun lags behind turning, in radians. Cut from 1.5° and 1° on 2026-11-11 for
 * mouse and thumb alike (the user's call: tracking a strafing target missed two in three).
 */
const MAX_LAG_YAW = 0.4 * DEG;
const MAX_LAG_PITCH = 0.25 * DEG;
/** How long the lag takes to settle, as a share of the gun's aim time: heavy guns lag longer. */
const LAG_PER_AIM_TIME = 0.2;
/** The aim time used with nothing in hand. */
const UNARMED_AIM_TIME = 0.3;
/**
 * Breath (BW-1, 2026-11-12): aiming in holds it, which steadies a still player's sway until it
 * runs out; then a short exhale wobble and today's sway while it slowly refills, holding again
 * when the gun comes back up. The breath button (BW-2) lets it go and holds it again by hand.
 * First guesses.
 */
export const BREATH = {
  /** How long a full breath holds, in seconds (4 to 8 on 2026-11-12, the user's call). */
  hold: 8,
  /** Seconds from empty to full while not aimed. */
  refill: 3,
  /** Seconds from empty to full while aimed and breathing (the user's call, 2026-11-12). */
  aimedRefill: 12,
  /** Idle sway while held, as a share of normal. */
  steady: 0.25,
  /** Seconds for the sway to settle when held, and to come back when let go. */
  ease: 0.3,
  /** The wobble when it runs out: how long, and the extra sway at its peak. */
  exhale: 0.7,
  exhaleWobble: 0.6,
  /** Faster than this (m/s) and holding your breath spends it without steadying the gun. */
  stillSpeed: 0.5,
} as const;

/**
 * A gun, in a gear slot or in a grid. Reloading takes loose rounds from the ammo carried
 * (features/reloading.md), of the round loaded (Item.loaded) or another of its caliber. The timers only
 * matter while it's in someone's hands.
 */
export interface WeaponState extends Item {
  /** Rounds in the gun. */
  mag: number;
  /** The round the reload in progress loads; another than the one loaded swaps them. */
  reloadWith?: string;
  /**
   * The reload in progress was started by hand from the inventory (looting.ts's loadGun),
   * so it takes from the backpack too, not only pockets and rig (QUICK_GRIDS).
   */
  reloadByHand?: true;
  /** Seconds until it can fire again; dips below 0 while the trigger is held, to keep the rate exact. */
  cooldown: number;
  /** Seconds left of a reload, or 0. */
  reloading: number;
  /** The trigger last tick, so semi-automatic guns fire once per pull. */
  triggerHeld: boolean;
  /** Seconds left of a magazine check (MC-1); left out when not checking. */
  checking?: number;
  /**
   * Seconds the reload or magazine check in progress had when it started (CH-6a): how far
   * through it is, for the body drawing it and the arms' zones. Left out before the first.
   */
  actionFull?: number;
  /**
   * Magazine checks finished with this gun in hand (MC-1), so the HUD shows each once.
   * A count, not a tick: a guest's prediction finishes the same check the host does.
   */
  checks?: number;
  /** The attachment item in each slot, or null. */
  attachments: Record<AttachmentSlot, string | null>;
}

/** A gun's stats with its attachments' changes applied. */
export interface WeaponStats {
  magazine: number;
  reloadTime: number;
  /** Its eight stats as points with its attachments' (GUN_STATS), clamped to 0–100. */
  points: Record<GunStat, number>;
  aimTime: number;
  hipSpread: number;
  aimSpread: number;
  recoilUp: number;
  recoilSide: number;
  recoilSnap: number;
  /** Which way up kicks, in degrees off straight up (+ right). */
  recoilAngle: number;
  /** The round past which a burst stops climbing; 0 never. */
  recoilStableAfter: number;
  /** The gun's recoil recovery: its own, which no attachment changes. */
  recoilRecovery: number;
  loudness: number;
  /**
   * How far its round keeps its damage (falloffAt), against the barrel the round's falloff
   * is set for: its own barrel's `barrelRange`, stretched by the share its attachments'
   * range points move its range.
   */
  rangeScale: number;
  /** Where shots stop, in meters. */
  range: number;
  /** A pellet round's spread is times this: its accuracy against PELLET_SPREAD_AT (AT-3). */
  pelletScale: number;
}

export function createWeaponStats(): WeaponStats {
  return {
    magazine: 0,
    reloadTime: 0,
    points: {
      recoilUp: 0,
      recoilSide: 0,
      stability: 0,
      handling: 0,
      hipFire: 0,
      accuracy: 0,
      range: 0,
      loudness: 0,
    },
    aimTime: 0,
    hipSpread: 0,
    aimSpread: 0,
    recoilUp: 0,
    recoilSide: 0,
    recoilSnap: 0,
    recoilAngle: 0,
    recoilStableAfter: 0,
    recoilRecovery: 0,
    loudness: 0,
    rangeScale: 1,
    range: 0,
    pelletScale: 1,
  };
}

/** Rounds a gun holds with a magazine by its id, or 0 for none or a part that sets none. */
function capacityOf(items: ItemDb, id: string | null): number {
  if (id === null) return 0;
  const def = attachmentDef(items, id);
  return isMagazine(def) ? def.capacity : 0;
}

/** Works out a gun's stats with its attachments into out, allocating nothing. */
export function weaponStats(items: ItemDb, w: WeaponState, out: WeaponStats): WeaponStats {
  const def = weaponDef(items, w.item);
  // A magazine-fed gun holds what its magazine does: its own, or a part fitted over it.
  out.magazine = magazineFed(def)
    ? capacityOf(items, w.attachments.magazine) || def.magazine
    : def.magazine;
  const p = out.points;
  for (let i = 0; i < GUN_STATS.length; i++) {
    const stat = GUN_STATS[i]!;
    p[stat] = pointsOf(items, w, stat);
  }
  // Handling points from its attachments speed its reload from the gun's own (HANDLING).
  const handier = p.handling - def.stats.handling;
  out.reloadTime = def.reloadTime * Math.max(0.1, 1 - handier * HANDLING.reloadPerPoint);
  out.aimTime = aimTimeAt(p.handling);
  out.hipSpread = statAt('hipFire', p.hipFire);
  out.aimSpread = statAt('accuracy', p.accuracy);
  out.pelletScale = out.aimSpread / statAt('accuracy', PELLET_SPREAD_AT);
  out.recoilUp = statAt('recoilUp', p.recoilUp);
  out.recoilSide = statAt('recoilSide', p.recoilSide);
  out.recoilSnap = def.recoil.snap;
  out.recoilAngle = def.recoil.angle ?? 0;
  out.recoilStableAfter = def.recoil.stableAfter ?? 0;
  out.recoilRecovery = def.recoil.recovery;
  out.loudness = statAt('loudness', p.loudness);
  out.range = statAt('range', p.range);
  out.rangeScale = ((def.barrelRange ?? 1) * out.range) / statAt('range', def.stats.range);
  // The exceptions to handling a part names (aimTime, reloadTime), and magazines.
  for (let i = 0; i < ATTACHMENT_SLOTS.length; i++) {
    const slot = ATTACHMENT_SLOTS[i]!;
    const id = w.attachments[slot];
    // A folded stock counts as not there (WF-1), and a laser switched off.
    if (slot === 'stock' && w.folded) continue;
    const a = id === null ? undefined : attachmentDef(items, id);
    if (w.laserOff && a?.model.laser) continue;
    const m = a?.mods;
    if (!m) continue;
    out.magazine += m.magazine ?? 0;
    out.reloadTime *= m.reloadTime ?? 1;
    out.aimTime *= m.aimTime ?? 1;
  }
  return out;
}

/**
 * The share of a round's damage left at a distance (its `falloff`): all of it out to
 * `from`, falling in a straight line to `floor` at `to`, and `floor` beyond. Both
 * distances stretch by the gun's rangeScale (a long barrel's).
 */
export function falloffAt(ammo: AmmoDef, distance: number, rangeScale = 1): number {
  const f = ammo.falloff;
  if (!f) return 1;
  const from = f.from * rangeScale;
  const to = f.to * rangeScale;
  if (distance <= from) return 1;
  if (distance >= to) return f.floor;
  return 1 - ((1 - f.floor) * (distance - from)) / (to - from);
}

/** A round's hit, its damage and armor damage scaled by falloffAt; reused, no allocation. */
const fallen: Wound = { damage: 0, level: 1, armorDamage: 0, bleedChance: 0 };
/** Scratch for a round that has gone through an arm. */
const slowed: Wound = { damage: 0, level: 1, armorDamage: 0, bleedChance: 0 };

/** A shot fired this tick, from the shooter's eye to where it stopped. */
export interface ShotEvent {
  type: 'shot';
  by: EntityId;
  fromX: number;
  fromY: number;
  fromZ: number;
  toX: number;
  toY: number;
  toZ: number;
  /** What it hit: nothing (range ran out), the map, or a character (target). */
  hit: 'none' | 'world' | 'character';
  target: EntityId;
  /** How far away it can be heard, in meters (suppressors shrink it). */
  loudness: number;
  /**
   * Which pellet of the round (shotgun shells fire several, one event each); 0 for the
   * first and for ordinary rounds. Sounds and muzzle flashes go with pellet 0 only.
   */
  pellet: number;
  /** A co-op guest's shot: the input that fired it (PlayerInput.seed). */
  seed?: number;
}

// Scratch for working out stats, so a tick allocates nothing.
const stats = createWeaponStats();

/**
 * A new gun with its attachments: empty, or with a full magazine of `ammo` if given. A gun
 * has no round of its own (the user's call): what it holds is always named (Item.loaded).
 */
export function createWeapon(
  items: ItemDb,
  id: string,
  attachments: readonly string[] = [],
  ammo?: string,
): WeaponState {
  const w: WeaponState = {
    item: id,
    count: 1,
    mag: 0,
    cooldown: 0,
    reloading: 0,
    triggerHeld: false,
    attachments: noAttachments(),
  };
  weaponDef(items, id);
  // Its own magazine and stock are part of it (ID-10, AT-1b): only what was asked for.
  for (const a of attachments) attach(w, items, a);
  if (ammo !== undefined) {
    w.loaded = ammo;
    w.mag = weaponStats(items, w, stats).magazine;
  }
  return w;
}

/**
 * The round in a gun, or with none in it the one its next reload keeps to (Item.loaded);
 * null for a gun never loaded. A gun with rounds in it always names them.
 */
export const loadedAmmo = (gun: Item): string | null => gun.loaded ?? null;

/** The lowest-level round of a caliber in the item db (an endless reload's, with none named). */
function plainestRound(items: ItemDb, caliber: string): string | null {
  let best: AmmoDef | null = null;
  for (const d of items.values()) {
    if (d.type !== 'ammo' || roundCaliber(d) !== caliber) continue;
    if (!best || d.level < best.level) best = d;
  }
  return best?.id ?? null;
}

/**
 * What a reload of w would load, or null with nothing to load (features/reloading.md): the
 * round asked for, if in reach (pockets and rig: QUICK_GRIDS) and of its caliber; else the
 * one loaded, if any is in reach; else the first other round it fires found there, pockets
 * first. An enemy's reloads (and infinite ammo) never run out: what's asked for or loaded.
 */
export function reloadRound(
  c: Character,
  items: ItemDb,
  w: WeaponState,
  want?: string | null,
): string | null {
  const def = weaponDef(items, w.item);
  const caliber = caliberOf(items, def);
  const loaded = loadedAmmo(w);
  const endless = endlessAmmo(c, def);
  if (want) {
    const a = roundOf(items, want);
    const ok = !!a && roundCaliber(a) === caliber;
    if (ok && (endless || carriedAmmo(c, want) > 0)) return want;
  }
  if (loaded !== null && (endless || carriedAmmo(c, loaded) > 0)) return loaded;
  for (let i = 0; i < QUICK_GRIDS; i++) {
    const grid = carriedGrid(c.gear, i);
    if (!grid) continue;
    for (const g of grid.items) {
      const a = roundOf(items, g.item.item);
      if (a && roundCaliber(a) === caliber) return a.id;
    }
  }
  // Free ammo on a gun never loaded, with none carried: any round it fires.
  return endless ? plainestRound(items, caliber) : null;
}

/**
 * Gives a character a new gun (see createWeapon) and takes it out, ready at once: a
 * pistol in the sidearm slot, anything else in the first primary. Replaces whatever was
 * there.
 */
export function giveWeapon(
  c: Character,
  items: ItemDb,
  id: string,
  attachments: readonly string[] = [],
  ammo?: string,
): WeaponState {
  const w = createWeapon(items, id, attachments, ammo);
  const slot = weaponDef(items, id).hold === 'pistol' ? 'sidearm' : 'primary1';
  equip(c, items, slot, w);
  c.gear.hand = slot;
  c.draw = 0;
  return w;
}

/**
 * The slot an attachment would go in on this gun: `slot` if given and it fits there, else
 * the first of its kind's slots the gun has that's empty, else the first it has (a rail
 * item goes on a free rail, or replaces what's on the left one). Null if it doesn't fit, or
 * a fitted part blocks the slot (blockedBy).
 */
export function slotFor(
  gun: { item: string; attachments?: Partial<Record<AttachmentSlot, string | null>> },
  items: ItemDb,
  id: string,
  slot?: AttachmentSlot,
): AttachmentSlot | null {
  const a = attachmentDef(items, id);
  // A slot a fitted part blocks (a stock kit's foregrip, AT-7b) takes nothing.
  if (slot) return fitsOn(items, gun, a, slot) ? slot : null;
  const open = slotsOfKind(a.slot).filter((s) => fitsOn(items, gun, a, s));
  return open.find((s) => !gun.attachments?.[s]) ?? open[0] ?? null;
}

/**
 * Puts an attachment on a gun (in `slot`, or where slotFor puts it), replacing whatever
 * was there. Throws if it doesn't fit, or if a slot it takes (slotsTakenBy) isn't empty, so
 * check with fits() and clear those first. Returns the rounds that no longer fit (a smaller
 * magazine), which the caller should put somewhere.
 */
export function attach(w: WeaponState, items: ItemDb, id: string, slot?: AttachmentSlot): number {
  const at = slotFor(w, items, id, slot);
  if (!at) throw new Error(`"${id}" doesn't fit "${w.item}"${slot ? ` in its ${slot}` : ''}`);
  // A stock kit doesn't go on over a foregrip: take that off first (AT-7b).
  const taken = slotsTakenBy(attachmentDef(items, id)).find((t) => w.attachments[t]);
  if (taken) throw new Error(`"${id}" needs "${w.item}"'s ${taken} slot empty`);
  // A sight that changes puts the gun back on its first sight (sightsOf).
  if (isSightSlot(at) && w.attachments[at] !== id) delete w.sight;
  const was = w.attachments[at];
  w.attachments[at] = id;
  setPartMark(w, at, undefined);
  // A stock going on unfolds the gun: the factory one may have been folded (AT-1b).
  if (at === 'stock') delete w.folded;
  return changesRounds(items, at, was, id) ? magazineChanged(w, items) : 0;
}

/** Slots whose part adds or changes a sight (sightsOf). */
const isSightSlot = (slot: AttachmentSlot): boolean => slot === 'optic' || slot === 'offsetOptic';

/**
 * Takes the attachment out of a slot (read it from w.attachments first). Returns the
 * rounds that no longer fit, which the caller should put somewhere.
 */
export function detach(w: WeaponState, items: ItemDb, slot: AttachmentSlot): number {
  const was = w.attachments[slot];
  // A magazine part off leaves the gun's own, which is part of it (ID-10).
  w.attachments[slot] = null;
  setPartMark(w, slot, undefined);
  if (slot === 'stock') delete w.folded;
  if (!hasLaser(w, items)) delete w.laserOff;
  if (!hasLight(w, items)) delete w.lightOn;
  if (isSightSlot(slot)) delete w.sight;
  return changesRounds(items, slot, was, null) ? magazineChanged(w, items) : 0;
}

/**
 * Whether swapping a slot's part can change what the gun holds: the magazine slot, or a
 * part elsewhere that adds rounds (AT-6: a shotgun barrel with a longer tube).
 */
function changesRounds(
  items: ItemDb,
  slot: AttachmentSlot,
  was: string | null | undefined,
  now: string | null,
): boolean {
  if (slot === 'magazine') return true;
  return [was, now].some((id) => !!id && !!attachmentDef(items, id).mods?.magazine);
}

/**
 * Steps to the gun's next sight (sightsOf: a scope, the red dot on it, later a canted
 * sight), back to the first after the last. Returns whether it changed: a gun with one
 * sight doesn't.
 */
export function switchSight(w: Item, items: ItemDb): boolean {
  const n = sightsOf(w, items).length;
  if (n < 2) return false;
  const next = ((w.sight ?? 0) + 1) % n;
  if (next) w.sight = next;
  else delete w.sight;
  return true;
}

/** Whether a gun has a laser fitted: an attachment whose model has a beam point. */
export function hasLaser(w: Item, items: ItemDb): boolean {
  for (const slot of ATTACHMENT_SLOTS) {
    const id = w.attachments?.[slot];
    if (id && attachmentDef(items, id).model.laser) return true;
  }
  return false;
}

/** Switches a gun's lasers on or off, if it has one; returns whether it changed. */
export function toggleLaser(w: Item, items: ItemDb): boolean {
  if (!hasLaser(w, items)) return false;
  if (w.laserOff) delete w.laserOff;
  else w.laserOff = true;
  return true;
}

/** Whether a gun has a flashlight fitted: an attachment whose model has a light point. */
export function hasLight(w: Item, items: ItemDb): boolean {
  for (const slot of ATTACHMENT_SLOTS) {
    const id = w.attachments?.[slot];
    if (id && attachmentDef(items, id).model.light) return true;
  }
  return false;
}

/**
 * The laser button: switches the gun's laser or its flashlight. A gun with both (two rails)
 * steps through laser, both, light, neither. Returns whether anything changed.
 */
export function switchRail(w: Item, items: ItemDb): boolean {
  if (!hasLight(w, items)) return toggleLaser(w, items);
  // With both, the light turns on every other press, the laser switches on the ones between.
  if (hasLaser(w, items) && !!w.lightOn === !w.laserOff) return toggleLaser(w, items);
  if (w.lightOn) delete w.lightOn;
  else w.lightOn = true;
  return true;
}

/**
 * Folds or unfolds a gun's stock (WF-1), if it has one that folds; returns whether it
 * changed. Doesn't check grid room: the inventory action does (looting.ts).
 */
export function setFolded(w: Item, items: ItemDb, folded: boolean): boolean {
  if (!stockFolds(items, w) || !!w.folded === folded) return false;
  if (folded) w.folded = true;
  else delete w.folded;
  return true;
}

/** Rounds that no longer fit come out, and a reload in progress stops. */
function magazineChanged(w: WeaponState, items: ItemDb): number {
  const capacity = weaponStats(items, w, stats).magazine;
  const out = Math.max(0, w.mag - capacity);
  w.mag -= out;
  w.reloading = 0;
  return out;
}

/** Sets or clears a fitted part's mark (Item.partMarks), leaving no empty record behind. */
export function setPartMark(gun: Item, slot: AttachmentSlot, mark: PartMark | undefined): void {
  if (mark) (gun.partMarks ??= {})[slot] = mark;
  else if (gun.partMarks) {
    delete gun.partMarks[slot];
    if (!Object.keys(gun.partMarks).length) delete gun.partMarks;
  }
}

/** The part in a gun's slot as the loose item it comes off as, its mark with it. */
export function loosePart(w: WeaponState, slot: AttachmentSlot): Item {
  const id = w.attachments[slot] ?? null;
  if (id === null) throw new Error(`nothing in the ${slot} slot`);
  const mark = w.partMarks?.[slot];
  return { item: id, count: 1, ...(mark && { [mark]: true }) };
}

/**
 * Takes the part out of a gun's slot, as a loose item, with the rounds the gun hands back
 * (a smaller magazine, or a tube extension off). A magazine part off puts the gun's own
 * back (ID-10); the gun's own never comes out. The caller puts both somewhere.
 */
export function partOut(
  w: WeaponState,
  items: ItemDb,
  slot: AttachmentSlot,
): { part: Item; rounds: number } {
  const part = loosePart(w, slot);
  return { part, rounds: detach(w, items, slot) };
}

/**
 * Puts a loose part on a gun, as attach does, the gun keeping its mark (Item.partMarks).
 * Returns the rounds that no longer fit.
 */
export function partIn(w: WeaponState, items: ItemDb, part: Item, slot?: AttachmentSlot): number {
  const at = slotFor(w, items, part.item, slot);
  const rounds = attach(w, items, part.item, slot);
  const mark = part.found
    ? 'found'
    : part.brought
      ? 'brought'
      : part.refound
        ? 'refound'
        : undefined;
  if (at) setPartMark(w, at, mark);
  return rounds;
}

/**
 * Whether c needs w back in hand before its rounds have somewhere to go: a reload that
 * switches kind puts the gun's rounds back into what's carried (features/reloading.md), and
 * doesn't happen if they don't fit, after the new rounds are taken.
 */
function fitsBack(
  c: Character,
  items: ItemDb,
  grids: number,
  take: string,
  n: number,
  back: Item,
): boolean {
  const gear = JSON.parse(JSON.stringify(c.gear)) as Character['gear'];
  const copy = { gear } as Character;
  takeAmmo(copy, take, n, grids);
  return stow(copy, items, { ...back }) === 0;
}

/**
 * Whether a reload of w would load anything (the AI and the HUD ask): a round to load, and
 * room for it (a switch of kind needs room for the rounds coming out, fitsBack).
 */
export function canReload(state: SimState, c: Character, items: ItemDb, w: WeaponState): boolean {
  return reloadPlan(c, items, w, undefined, QUICK_GRIDS) !== null;
}

/** The round a reload would load, or null if it wouldn't (full of it, or no room back). */
function reloadPlan(
  c: Character,
  items: ItemDb,
  w: WeaponState,
  want: string | null | undefined,
  grids: number,
): string | null {
  const round = reloadRound(c, items, w, want);
  if (round === null) return null;
  const capacity = weaponStats(items, w, planStats).magazine;
  const loaded = loadedAmmo(w);
  const switching = loaded !== null && round !== loaded && w.mag > 0;
  if (!switching) return w.mag < capacity ? round : null;
  if (endlessAmmo(c, weaponDef(items, w.item))) return round;
  const back = { item: loaded, count: w.mag };
  return fitsBack(c, items, grids, round, capacity, back) ? round : null;
}
const planStats = createWeaponStats();

/** Rounds in reach for the gun's next reload, for the HUD: loose ones of the round loaded. */
export function spareRounds(state: SimState, c: Character, items: ItemDb, w: WeaponState): number {
  const loaded = loadedAmmo(w);
  return loaded === null ? 0 : carriedAmmo(c, loaded);
}

/**
 * A magazine check (MC-1): taking the magazine out (or opening a gun without one) and
 * looking in. The gun can't fire or aim meanwhile; firing, aiming, reloading, sprinting,
 * a throw, a med or putting the gun away ends it early with nothing learned, and
 * the gun takes `reseat` seconds before it fires.
 */
export const MAG_CHECK = {
  time: 1.6,
  reseat: 0.35,
};

/**
 * What a magazine check tells (MC-1), never the count: 0 empty, 1 almost empty, 2 less
 * than half, 3 about half, 4 nearly full, 5 full. Only empty and full are exact.
 */
export function magLevel(rounds: number, capacity: number): number {
  if (rounds <= 0) return 0;
  if (rounds >= capacity) return 5;
  const f = rounds / capacity;
  return f > 0.7 ? 4 : f >= 0.4 ? 3 : f > 0.15 ? 2 : 1;
}

/** Hip wander and aim time are worse with broken arms. */
function armScale(c: Character, perArm: number): number {
  return dpow(perArm, brokenArms(c.health));
}

/**
 * A player's gun off the view this tick: the sim's, so shots and co-op hosts agree. Sway
 * comes from the tick rather than the random numbers, and enemies have none. `aiming` is
 * whether they're aiming in, which holds their breath. The gun's handling scales its idle
 * sway (HANDLING); the lag when turning follows its aim time. From the hip it wanders by its
 * hip-fire (`hip`, degrees; 0 with no gun, which then only sways and lags aimed).
 */
function updateSway(
  tick: number,
  c: Character,
  aimTime: number,
  handling: number,
  aiming: boolean,
  breathe = false,
  hip = 0,
): void {
  if (c.ai) return;
  const breath = updateBreath(c, aiming, breathe);
  const lookYaw = c.lookYaw ?? c.yaw;
  let turn = c.yaw - lookYaw;
  turn -= Math.round(turn / (2 * Math.PI)) * 2 * Math.PI;
  const tilt = c.pitch - (c.lookPitch ?? c.pitch);
  c.lookYaw = c.yaw;
  c.lookPitch = c.pitch;
  const keep = dexp(-DT / (aimTime * LAG_PER_AIM_TIME));
  const lagYaw = ((c.lagYaw ?? 0) - turn) * keep;
  const lagPitch = ((c.lagPitch ?? 0) - tilt) * keep;
  c.lagYaw = Math.max(-MAX_LAG_YAW, Math.min(MAX_LAG_YAW, lagYaw));
  c.lagPitch = Math.max(-MAX_LAG_PITCH, Math.min(MAX_LAG_PITCH, lagPitch));
  const t = tick * DT;
  const moving = Math.min(1, hypot(c.vx, c.vz) / SWAY_WALK_SPEED);
  // Feeling hurt (PS-1): broken arms, low stamina and being badly hurt. Painkillers
  // (planned, not built) will hide the arms and the tremor while they last.
  const tired = Math.max(0, 1 - (c.stamina ?? 1) / STAMINA.breathFrom);
  const loose = (1 + tired * SWAY_TIRED) * (1 + (SWAY_MOVING - 1) * moving);
  const shake = (1 + brokenArms(c.health) * SWAY_BROKEN_ARM) * loose * swayAt(handling) * breath;
  let tremorYaw = 0;
  let tremorPitch = 0;
  if (badlyHurt(c.health)) {
    tremorYaw = (dsin(t * TREMOR_FREQ_A) + dsin(t * TREMOR_FREQ_B)) * 0.5 * TREMOR_YAW;
    tremorPitch =
      (dsin(t * TREMOR_FREQ_B + 1) + dsin(t * TREMOR_FREQ_A * 1.3)) * 0.5 * TREMOR_PITCH;
  }
  c.swayYaw = c.aim * (c.lagYaw + dsin(t * 1.3) * SWAY_YAW * shake + tremorYaw);
  c.swayPitch = c.aim * (c.lagPitch + dsin(t * 2.1) * SWAY_PITCH * shake + tremorPitch);
  if (hip > 0 && c.aim < 1) {
    const down = 1 - c.aim;
    const wander = hip * DEG * loose * armScale(c, HEALTH.brokenArmSpread);
    c.swayYaw +=
      down * (c.lagYaw + (dsin(t * 1.7) + 0.5 * dsin(t * 2.9)) * HIP_YAW * wander + tremorYaw);
    c.swayPitch +=
      down *
      (c.lagPitch + (dsin(t * 2.3 + 1) + 0.5 * dsin(t * 3.7)) * HIP_PITCH * wander + tremorPitch);
  }
}

/**
 * A player's breath this tick, returned as a scale on idle sway: under 1 while held and still,
 * over 1 in the wobble when it runs out. It's spent while aiming in, moving or not. Once out,
 * it refills slowly while still aimed and stays out, full or not, until the breath button
 * (`breathe`) holds it again; the button also lets a held breath go, with no wobble. With the
 * gun down it refills faster, but tapping aim off and on still gives back only a little.
 */
function updateBreath(c: Character, aiming: boolean, breathe: boolean): number {
  let breath = c.breath ?? BREATH.hold;
  let exhale = Math.max(0, (c.exhale ?? 0) - DT);
  let out = !!c.breathOut;
  // Low stamina (BW-4) spends it faster and refills it slower.
  const lungs = staminaBreath(c);
  if (aiming && breathe && breath > 0) out = !out;
  if (!aiming) {
    out = false;
    breath = Math.min(BREATH.hold, breath + (DT * BREATH.hold * lungs) / BREATH.refill);
  } else if (out) {
    breath = Math.min(BREATH.hold, breath + (DT * BREATH.hold * lungs) / BREATH.aimedRefill);
  } else {
    breath = Math.max(0, breath - DT / lungs);
    if (breath === 0) {
      out = true;
      exhale = BREATH.exhale;
    }
  }
  const still = hypot(c.vx, c.vz) < BREATH.stillSpeed;
  const toward = aiming && !out && still ? 1 : 0;
  const step = DT / BREATH.ease;
  const held = c.steady ?? 0;
  const steady = toward > held ? Math.min(toward, held + step) : Math.max(toward, held - step);
  c.breath = breath;
  if (out) c.breathOut = true;
  else unset(c, 'breathOut');
  c.exhale = exhale;
  c.steady = steady;
  const ease = steady * steady * (3 - 2 * steady);
  const wobble = BREATH.exhaleWobble * dsin((Math.PI * exhale) / BREATH.exhale);
  return (1 - (1 - BREATH.steady) * ease) * (1 + wobble);
}

/**
 * One tick of a character's gun: aiming in and out, reloading, firing and recoil settling
 * (after firing, so an enemy's pull against its recoil, set last tick, is exact). Firing is blocked on a ladder, while drawing, reloading and putting yourself out
 * (which blocks aiming and reloading too); pulling the trigger on an empty gun starts a
 * reload. Using a med keeps the gun lowered.
 */
export function updateWeapon(
  state: SimState,
  c: Character,
  input: PlayerInput | undefined,
  world: CollisionWorld,
  items: ItemDb,
  /** A co-op guest running ahead (sim/predict.ts): shots only look, and reloads don't finish. */
  predict = false,
): void {
  const w = heldWeapon(c);
  const swayTick = input?.seed ?? state.tick;
  if (!w) {
    c.aim = 0;
    c.aimMove = 1;
    c.raised = c.sprinting ? 0 : 1;
    updateSway(swayTick, c, UNARMED_AIM_TIME, HANDLING.swayAt, false);
    settleRecoil(c, RECOIL.unarmedSnap, RECOIL.unarmedRecovery, false);
    return;
  }
  const def = weaponDef(items, w.item);
  const s = weaponStats(items, w, stats);
  const kick = RECOIL.scale * (c.ai ? 1 : RECOIL.player);
  s.recoilUp *= kick;
  s.recoilSide *= kick;
  // Not on a ladder or vaulting, nor until it's drawn.
  const free = c.mode !== 'ladder' && c.mode !== 'vault' && c.draw === 0;

  // Broken arms and worn gear (GZ-1, players only) slow aiming in.
  const aimStep =
    DT / (s.aimTime * armScale(c, HEALTH.brokenArmAimTime) * (c.burden?.aimTime ?? 1));
  // WS-4: moving aimed is slowed by handling, and after a sprint the gun takes its time
  // to come up, slowed by broken arms as aiming is, before it fires.
  c.aimMove = aimMoveAt(s.points.handling);
  c.raised = c.sprinting
    ? 0
    : Math.min(
        1,
        (c.raised ?? 1) +
          DT / (raiseTimeAt(s.points.handling) * armScale(c, HEALTH.brokenArmAimTime)),
      );
  const up = c.raised >= 1;
  // Using a med lowers the gun.
  const aiming = !!input?.aim && free && !c.using;
  c.aim = Math.max(0, Math.min(1, c.aim + (aiming ? aimStep : -aimStep)));
  updateSway(swayTick, c, s.aimTime, s.points.handling, aiming, !!input?.breathe, s.hipSpread);
  if (input?.sight) switchSight(w, items);
  if (c.switchWait) c.switchWait = Math.max(0, c.switchWait - DT);
  if (input?.laser && !c.switchWait && switchRail(w, items)) {
    c.switchWait = FLASHLIGHT.switchDelay;
    // Predicting, your own click comes from your gun's change (audio/cues.ts), as here.
    if (!predict)
      state.events.push({ type: 'click', by: c.id, x: c.x, y: eyeHeight(c) - 0.3, z: c.z });
  }

  if (w.reloading > 0) {
    w.reloading -= DT;
    if (w.reloading <= 0) {
      // Predicting, the rounds wait for the host: nearly done until then.
      if (predict) w.reloading = 1e-3;
      else finishReload(state, c, w, s, items);
    }
  } else if (input?.reload && free) {
    startReload(state, c, items, w, s, input?.ammo);
  }
  updateMagCheck(c, input, items, w, free);

  // Held while the gun comes up, it fires once it's up: a semi-auto's first pull too.
  const trigger = !!input?.fire && free && up;
  const pulled = trigger && !w.triggerHeld;
  w.triggerHeld = trigger;
  if (trigger && w.reloading === 0 && w.checking === undefined) {
    if (w.mag === 0) {
      startReload(state, c, items, w, s);
    } else if (def.fireMode === 'auto' || pulled) {
      const seed = input?.seed;
      const key = state.shotKey;
      const rolls =
        seed === undefined
          ? state
          : { rng: key ? createRng(keyedHash(key[0], key[1], state.tick, c.id)) : shotRng(seed) };
      const kicks = seed === undefined ? state : { rng: shotRng(seed) };
      // The epsilon stops rounding from delaying a shot by a tick.
      while (w.cooldown <= 1e-9 && w.mag > 0) {
        fire(state, c, def, s, w, world, items, rolls, kicks, seed, predict);
        w.cooldown += 60 / def.rpm;
        if (def.fireMode === 'semi') break;
      }
    }
  }
  // While the trigger is held a little overshoot carries over, so the rate stays exact.
  w.cooldown = Math.max(w.cooldown - DT, trigger ? -DT : 0);
  settleRecoil(c, s.recoilSnap, s.recoilRecovery, trigger);
}

/**
 * One tick of a magazine check (MC-1, MAG_CHECK): starts on its press with the gun drawn,
 * down and idle; anything else the hands or the gun do ends it early, the gun then
 * reseating before it fires. A finished check counts in `checks`.
 */
function updateMagCheck(
  c: Character,
  input: PlayerInput | undefined,
  items: ItemDb,
  w: WeaponState,
  free: boolean,
): void {
  const busy =
    !free ||
    !!c.using ||
    !!c.sprinting ||
    w.reloading > 0 ||
    !!input?.reload ||
    !!input?.fire ||
    !!input?.aim ||
    !!input?.throw;
  if (w.checking === undefined) {
    if (input?.magCheck && !busy) w.checking = w.actionFull = MAG_CHECK.time;
    return;
  }
  if (busy) {
    delete w.checking;
    w.cooldown = Math.max(w.cooldown, MAG_CHECK.reseat);
    return;
  }
  w.checking -= DT;
  if (w.checking <= 1e-9) {
    delete w.checking;
    w.checks = (w.checks ?? 0) + 1;
  }
}

/**
 * The rolls for a player's shots from one input (PlayerInput.seed). The kick's are the same
 * on the phone and the raid server, so the sights move as predicted (the raid loop keeps a
 * phone from picking its seeds: SEED_AHEAD). The spread's are these only on the phone, as
 * its guess for the tracers: the raid server rolls its own from its secret, the tick and
 * the shooter (SimState.shotKey, C21), so a modified phone can't choose or foresee where
 * its shots go, whatever it sends and however many of its shots it has watched land.
 */
const shotRng = (seed: number): Rng => createRng(Math.imul(seed, 0x9e3779b1));

/**
 * Firing and reloading take no rounds: the infinite ammo cheat or an admin spawner gun.
 */
const freeAmmo = (c: Character, def: WeaponDef): boolean =>
  !!c.admin?.infiniteAmmo || def.spawns !== undefined;

/**
 * Reloads that take no rounds: free ammo, or an enemy's (features/reloading.md → Enemies: it
 * reloads from rounds it doesn't carry, and its loot is rolled apart). Firing still empties
 * an enemy's gun; only free ammo fires for nothing.
 */
const endlessAmmo = (c: Character, def: WeaponDef): boolean => freeAmmo(c, def) || !!c.ai;

/**
 * Starts a reload, unless there's nothing to load, it's full of the same round, or a switch
 * of kind has no room for the rounds coming out (reloadPlan).
 */
function startReload(
  state: SimState,
  c: Character,
  items: ItemDb,
  w: WeaponState,
  s: WeaponStats,
  want?: string | null,
): void {
  const round = reloadPlan(c, items, w, want, QUICK_GRIDS);
  if (round === null) return;
  w.reloading = s.reloadTime;
  w.actionFull = w.reloading;
  w.reloadWith = round;
  delete w.reloadByHand;
}

/**
 * Loads the reload's round, topping up what's left. Another round than the one loaded
 * swaps them: the new rounds are taken first, then the old ones go into what's carried;
 * with no room for them, nothing happens (features/reloading.md).
 */
function finishReload(
  state: SimState,
  c: Character,
  w: WeaponState,
  s: WeaponStats,
  items: ItemDb,
): void {
  w.reloading = 0;
  const old = loadedAmmo(w);
  const round = w.reloadWith ?? old;
  const grids = w.reloadByHand ? CARRIED_GRIDS : QUICK_GRIDS;
  delete w.reloadWith;
  delete w.reloadByHand;
  if (round === null) return;
  const def = weaponDef(items, w.item);
  const endless = endlessAmmo(c, def);
  if (round === old) {
    w.mag += endless ? s.magazine - w.mag : takeAmmo(c, round, s.magazine - w.mag, grids);
    return;
  }
  const out = old === null ? 0 : w.mag;
  if (
    !endless &&
    out > 0 &&
    !fitsBack(c, items, grids, round, s.magazine, { item: old!, count: out })
  )
    return;
  const taken = endless ? s.magazine : takeAmmo(c, round, s.magazine, grids);
  if (taken === 0) return;
  w.mag = taken;
  w.loaded = round;
  if (out > 0 && !endless) stow(c, items, cameOffGun(c, { item: old!, count: out }));
}

/** How far short of where an admin spawner's shot stopped its enemy spawns, in meters. */
const SPAWN_BACK_OFF = 0.6;

// Scratch, so firing allocates nothing but its event.
const worldHit = createRayHit();
const charHit = createCharacterHit();

function fire(
  state: SimState,
  c: Character,
  def: WeaponDef,
  s: WeaponStats,
  w: WeaponState,
  world: CollisionWorld,
  items: ItemDb,
  /** For the spread. */
  rolls: Pick<SimState, 'rng'>,
  /** For the kick. */
  kicks: Pick<SimState, 'rng'>,
  seed: number | undefined,
  predict: boolean,
): void {
  if (!freeAmmo(c, def)) w.mag--;
  // Where the gun (view, recoil and sway) points, aimed or from the hip, but for the gun's
  // own precision: a random point in a cone a few centimeters wide at 50 m.
  const spread = s.aimSpread * DEG;
  const off = spread * Math.sqrt(nextFloat(rolls.rng));
  const around = nextFloat(rolls.rng) * Math.PI * 2;
  const yaw = c.yaw + c.recoilYaw + (c.swayYaw ?? 0) + off * dcos(around);
  const pitch = c.pitch + c.recoilPitch + (c.swayPitch ?? 0) + off * dsin(around);
  // A gun with rounds in it names them (createWeapon, finishReload).
  const ammo = roundOf(items, w.loaded!)!;
  if (!ammo.pellets) {
    castShot(state, c, yaw, pitch, def, s, ammo, world, items, 0, seed, predict);
  } else {
    const pelletSpread = (ammo.pelletSpread ?? 0) * s.pelletScale * DEG;
    for (let i = 0; i < ammo.pellets; i++) {
      // Each pellet strays from the shot's line in a cone of its own.
      const stray = pelletSpread * Math.sqrt(nextFloat(rolls.rng));
      const dir = nextFloat(rolls.rng) * Math.PI * 2;
      const py = yaw + stray * dcos(dir);
      castShot(
        state,
        c,
        py,
        pitch + stray * dsin(dir),
        def,
        s,
        ammo,
        world,
        items,
        i,
        seed,
        predict,
      );
    }
  }

  kickRecoil(kicks, c, s.recoilUp, s.recoilSide, s.recoilAngle, s.recoilStableAfter);
}

/** The round as it hits at a distance: itself at full damage, else `fallen` scaled. */
function hitWith(ammo: AmmoDef, distance: number, rangeScale: number): Wound {
  const k = falloffAt(ammo, distance, rangeScale);
  if (k >= 1) return ammo;
  fallen.damage = ammo.damage * k;
  fallen.armorDamage = ammo.armorDamage * k;
  fallen.level = ammo.level;
  fallen.bleedChance = ammo.bleedChance;
  return fallen;
}

/** A round that hit an arm goes on into what's behind it (ARM_THROUGH), if anything is. */
function throughArm(
  state: SimState,
  items: ItemDb,
  target: Character,
  by: EntityId,
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
  ammo: AmmoDef,
  s: WeaponStats,
  wd: number,
  world: CollisionWorld,
): void {
  const most = Math.min(wd, s.range);
  const d = raycastCharacters(state, ox, oy, oz, dx, dy, dz, most, by, charHit, world, target.id);
  if (d === Infinity) return;
  const w = hitWith(ammo, d, s.rangeScale);
  slowed.damage = w.damage * ARM_THROUGH.share;
  slowed.armorDamage = w.armorDamage * ARM_THROUGH.share;
  slowed.level = w.level;
  slowed.bleedChance = w.bleedChance;
  shootCharacter(state, items, target, charHit.zone, slowed, by, 'shot', charHit.face, true);
}

/** One bullet or pellet from the shooter's eye along yaw and pitch: hits and its event. */
function castShot(
  state: SimState,
  c: Character,
  yaw: number,
  pitch: number,
  def: WeaponDef,
  s: WeaponStats,
  ammo: AmmoDef,
  world: CollisionWorld,
  items: ItemDb,
  pellet: number,
  seed: number | undefined,
  predict: boolean,
): void {
  const cp = dcos(pitch);
  const dx = -dsin(yaw) * cp;
  const dy = dsin(pitch);
  const dz = -dcos(yaw) * cp;
  const ox = eyeX(c);
  const oy = eyeHeight(c);
  const oz = eyeZ(c);

  let wd = world.raycast(ox, oy, oz, dx, dy, dz, s.range, worldHit);
  // Glass in the way breaks and the shot goes on, unless it hits someone before it.
  for (let n = 0; n < GLASS.maxPerShot; n++) {
    const pane = glassHit(world, worldHit);
    if (pane < 0 || world.glass[pane]!.bulletproof) break;
    if (raycastCharacters(state, ox, oy, oz, dx, dy, dz, wd, c.id, charHit, world) < Infinity)
      break;
    // Only the host breaks it: until then the shot is drawn stopping there.
    if (predict) break;
    breakGlass(state, world, pane, c.id);
    wd = world.raycast(ox, oy, oz, dx, dy, dz, s.range, worldHit);
  }
  const cd = raycastCharacters(
    state,
    ox,
    oy,
    oz,
    dx,
    dy,
    dz,
    Math.min(wd, s.range),
    c.id,
    charHit,
    world,
  );
  const d = Math.min(wd, cd, s.range);
  let hit: ShotEvent['hit'] = 'none';
  const hitId = charHit.id;
  if (cd < Infinity) {
    hit = 'character';
    const target = entityById(state, charHit.id);
    // An admin spawner's shots do no harm.
    if (target && !def.spawns && !predict) {
      shootCharacter(
        state,
        items,
        target,
        charHit.zone,
        hitWith(ammo, cd, s.rangeScale),
        c.id,
        'shot',
        charHit.face,
      );
      if (isArm(charHit.zone) && ammo.level >= ARM_THROUGH.level && !target.health.dead)
        throughArm(state, items, target, c.id, ox, oy, oz, dx, dy, dz, ammo, s, wd, world);
    }
  } else if (wd < Infinity) {
    hit = 'world';
  }
  if (def.spawns && !predict && hit !== 'none' && pellet === 0) {
    // Back from the wall or body it hit, so the new enemy stands clear of it, facing back.
    const back = Math.max(0, d - SPAWN_BACK_OFF);
    state.events.push({
      type: 'spawnRequest',
      by: c.id,
      enemy: def.spawns,
      x: ox + dx * back,
      y: oy + dy * back,
      z: oz + dz * back,
      yaw: datan2(dx, dz),
    });
  }
  state.events.push({
    type: 'shot',
    by: c.id,
    fromX: ox,
    fromY: oy,
    fromZ: oz,
    toX: ox + dx * d,
    toY: oy + dy * d,
    toZ: oz + dz * d,
    hit,
    target: hit === 'character' ? hitId : 0,
    loudness: s.loudness,
    pellet,
    ...(seed === undefined ? {} : { seed }),
  });
}
