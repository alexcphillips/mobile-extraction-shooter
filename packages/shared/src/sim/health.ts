import {
  armorDef,
  armorStatsOf,
  bodyArmorOf,
  itemDef,
  type AmmoDef,
  type ItemDb,
} from '../content/items';
import type { Item } from '../inventory/grid';
import { chance, nextRange } from '../rng';
import { TICK_SECONDS } from '../tick';
import { hostile } from './factions';
import { chestArmor } from './gear';
import { punchAim } from './recoil';
import { maxDurability } from './repair';
import type { Character, EntityId, SimState } from './state';
import { unset } from './unset';
import { dcos, dsin, hypot } from '../math';

/** Hit zones, as indices into Health's arrays. */
export const HEAD = 0;
export const CHEST = 1;
export const LEFT_ARM = 2;
export const RIGHT_ARM = 3;
export const LEFT_LEG = 4;
export const RIGHT_LEG = 5;
/** GZ-3: under the chest (the thorax), its own capsule. Not vital; at 0 HP it's "blacked". */
export const STOMACH = 6;
export type Zone = 0 | 1 | 2 | 3 | 4 | 5 | 6;
export const ZONE_COUNT = 7;
export const ZONE_NAMES = [
  'head',
  'chest',
  'left arm',
  'right arm',
  'left leg',
  'right leg',
  'stomach',
];

/** Damage and health tuning. Arrays are by zone. */
export const HEALTH = {
  maxHp: [35, 85, 60, 60, 65, 65, 70],
  /** Shot damage multipliers. Falls and bleeding ignore them. */
  multiplier: [1, 1, 0.7, 0.7, 0.75, 0.75, 1],
  /**
   * Damage to a broken limb, or beyond what breaks it, is spread evenly over every zone
   * with HP left (head included, as in Tarkov) at this rate.
   */
  spillover: 0.7,
  /** The same for a blacked stomach (GZ-3): more than it was, not less. */
  stomachSpillover: 1.5,
  /**
   * HP per second lost to bleeding in all, however many zones bleed: it's split evenly
   * between them, so more wounds don't bleed faster (design.md → Damage).
   */
  bleedRate: 0.6,
  /** Speed multiplier per broken leg. */
  brokenLegSpeed: 0.75,
  /** Spread and aim time multipliers per broken arm. */
  brokenArmSpread: 1.6,
  brokenArmAimTime: 1.5,
  /** Landing faster than this hurts the legs, by damagePerSpeed per m/s over it, each. */
  safeLandingSpeed: 12.5,
  fallDamagePerSpeed: 15,
  /** A broken limb's HP after surgery. */
  surgeryHp: 1,
  /**
   * Badly hurt (PS-1): the head or thorax under this share of its max. A player's aim gets a
   * faint tremor (weapons.ts) and they hear themselves breathing hard (the client).
   */
  badlyHurt: 0.3,
} as const;

/**
 * Armor against rounds, by level (a fixed comparison, with Tarkov's numbers; design.md →
 * Damage). Armor with durability left lets through a share of a hit's damage by the
 * round's level against its own, and wears by the round's armor damage. A round below its
 * level gets nothing through (2026-11-08, the user's call: no blunt damage). Broken armor
 * does nothing.
 */
export const ARMOR = {
  /** Damage let through by a round level with the armor's level, one above, and more. */
  through: { level: 0.5, oneAbove: 0.75, above: 1 },
  /**
   * Armor damage multiplier by how many levels the armor is above the round: the first
   * at or below it, the last for that many or more.
   */
  wear: [1, 0.8, 0.6, 0.4],
} as const;

/**
 * A round that hits an arm goes on into the body behind it (2026-12-30, the user's call, as
 * in Tarkov: arms held over the chest took two hits in three, each stopped dead). Rounds
 * under `level` stop in the arm; the rest hit what's behind with `share` of their damage and
 * armor damage, meeting its armor as any hit does. The arm is hurt in full either way.
 */
export const ARM_THROUGH = { level: 2, share: 0.6 };

/**
 * The share of a hit's damage armor with durability left lets through: none for a round
 * below its level (2026-11-08, the user's call: it was a quarter through a helmet and a
 * sixth through a vest, as blunt damage, which let low-level rounds kill through the best
 * armor and favored high-damage, low-level rounds).
 */
export function throughArmor(roundLevel: number, armorLevel: number): number {
  const t = ARMOR.through;
  const over = roundLevel - armorLevel;
  return over < 0 ? 0 : over === 0 ? t.level : over === 1 ? t.oneAbove : t.above;
}

/** The armor damage multiplier for a round against armor, by their levels. */
export function armorWear(roundLevel: number, armorLevel: number): number {
  const w = ARMOR.wear;
  return w[Math.min(w.length - 1, Math.max(0, armorLevel - roundLevel))]!;
}

/**
 * A character's limbs. Head or chest at 0 HP is death; any other zone at 0 is broken (the
 * stomach: blacked) until surgery, and damage to it spills over.
 */
export interface Health {
  hp: number[];
  bleeding: boolean[];
  dead: boolean;
}

/** Armor, worn or not: the item and its durability left. */
export interface ArmorState extends Item {
  durability: number;
}

export function createHealth(): Health {
  return {
    hp: [...HEALTH.maxHp],
    bleeding: Array<boolean>(ZONE_COUNT).fill(false),
    dead: false,
  };
}

export const TOTAL_HP = HEALTH.maxHp.reduce((a, b) => a + b, 0);

export function totalHp(h: Health): number {
  let sum = 0;
  for (const hp of h.hp) sum += hp;
  return sum;
}

/** Head and chest: at 0 HP, death. */
export function isVital(zone: Zone): boolean {
  return zone === HEAD || zone === CHEST;
}

/** An arm or a leg (not the stomach). */
export function isLimb(zone: Zone): boolean {
  return !isVital(zone) && zone !== STOMACH;
}

/** A limb at 0 HP: it has broken-limb effects. A blacked stomach counts. */
export function isBroken(h: Health, zone: Zone): boolean {
  return !isVital(zone) && h.hp[zone]! <= 0;
}

/**
 * A stomach at 0 HP (GZ-3), until surgery: further hits on it spread more, and a player's
 * stamina and breath suffer (stamina.ts); anyone with one groans now and then (painNoise).
 */
export function stomachBlacked(h: Health): boolean {
  return !h.dead && h.hp[STOMACH]! <= 0;
}

/**
 * The head or thorax under HEALTH.badlyHurt of its max (PS-1).
 * Painkillers (planned, not built) will hide it while they last.
 */
export function badlyHurt(h: Health): boolean {
  if (h.dead) return false;
  const low = (zone: Zone): boolean => h.hp[zone]! < HEALTH.maxHp[zone]! * HEALTH.badlyHurt;
  return low(HEAD) || low(CHEST);
}

export function isBleeding(h: Health): boolean {
  return h.bleeding.includes(true);
}

/** Movement speed multiplier from broken legs. */
export function legSpeedScale(h: Health): number {
  let s = 1;
  if (isBroken(h, LEFT_LEG)) s *= HEALTH.brokenLegSpeed;
  if (isBroken(h, RIGHT_LEG)) s *= HEALTH.brokenLegSpeed;
  return s;
}

/** How many arms are broken: more sway (spread) and slower aiming. */
export function brokenArms(h: Health): number {
  return (isBroken(h, LEFT_ARM) ? 1 : 0) + (isBroken(h, RIGHT_ARM) ? 1 : 0);
}

/** Something that hurt a character this tick, for hit markers and the HUD. */
export interface DamageEvent {
  type: 'damage';
  target: EntityId;
  /** Who shot, or 0 for a fall. */
  by: EntityId;
  zone: Zone;
  /** HP lost, including what spilled over to the chest. */
  amount: number;
  /** What armor stopped. */
  absorbed: number;
  /**
   * Durability the armor hit lost (0 with none hit, or none left): what it lost, never what it
   * has left, which only its wearer may know (net/view.ts sends it to the two in the hit).
   */
  wear: number;
  cause: DamageCause;
  /** A head hit to the face (GZ-3): from the front, under the brow. */
  face?: true;
  /** The same round's second hit: what it hit behind an arm (ARM_THROUGH). */
  onward?: true;
}

export type DamageCause = 'shot' | 'melee' | 'fall' | 'explosion';

export interface DeathEvent {
  type: 'death';
  target: EntityId;
  /** Who shot, or 0 for a fall or bleeding. */
  by: EntityId;
  /** The killing hit was to the head (for PMC XP's headshot bonus, 2026-11-11). */
  head?: true;
  /**
   * The killing damage was to a part that can be at 0 (a limb, the stomach) and spilled over
   * to the head or chest: from where, to which. For the results' last fight. Missing when
   * the head or chest was hit itself.
   */
  spill?: { from: Zone; to: Zone };
  /**
   * Set by the raid server for the killer and the killed only (C21): the other one's name,
   * if they're a player, for the results. No one else learns who a stranger is.
   */
  name?: string;
}

/**
 * Takes HP from a zone with no multiplier or armor. A broken limb spreads the damage
 * over the zones with HP left at the spillover rate, and so does whatever a hit has left
 * after breaking a limb. Head or chest at 0 kills. Returns the HP actually lost.
 */
export function dealDamage(
  state: SimState,
  c: Character,
  zone: Zone,
  amount: number,
  by: EntityId,
): number {
  const h = c.health;
  if (h.dead || amount <= 0 || c.admin?.infiniteHealth) return 0;
  const head = zone === HEAD;
  let lost = 0;
  let spill = 0;
  const vital = isVital(zone);
  if (!vital && h.hp[zone]! <= 0) {
    // Broken or blacked.
    spill = amount;
  } else {
    const before = h.hp[zone]!;
    const after = Math.max(0, before - amount);
    h.hp[zone] = after;
    lost = before - after;
    if (!vital) spill = amount - lost;
  }
  const rate = zone === STOMACH ? HEALTH.stomachSpillover : HEALTH.spillover;
  if (spill > 0) lost += spread(h, spill * rate);
  if (h.hp[HEAD]! <= 0 || h.hp[CHEST]! <= 0) {
    h.dead = true;
    h.bleeding.fill(false);
    state.events.push({
      type: 'death',
      target: c.id,
      by,
      ...(head && { head: true as const }),
      ...(!vital && { spill: { from: zone, to: h.hp[HEAD]! <= 0 ? HEAD : CHEST } }),
    });
  }
  return lost;
}

/**
 * Splits damage evenly over the zones with HP left; a share bigger than a zone has is
 * lost, not passed on. Returns the HP actually lost.
 */
function spread(h: Health, amount: number): number {
  let zones = 0;
  for (const hp of h.hp) if (hp > 0) zones++;
  if (zones === 0) return 0;
  const each = amount / zones;
  let lost = 0;
  for (let zone = 0; zone < ZONE_COUNT; zone++) {
    const before = h.hp[zone]!;
    if (before <= 0) continue;
    h.hp[zone] = Math.max(0, before - each);
    lost += before - h.hp[zone]!;
  }
  return lost;
}

/**
 * Kills outright, past armor, HP and the infinite health cheat: giving up a raid.
 * Does nothing to the dead.
 */
export function killCharacter(state: SimState, c: Character, by: EntityId): void {
  const h = c.health;
  if (h.dead) return;
  h.hp[HEAD] = 0;
  h.dead = true;
  h.bleeding.fill(false);
  state.events.push({ type: 'death', target: c.id, by });
}

/** What a hit does: a round's (AmmoDef) or the knife's (KNIFE). */
export type Wound = Pick<AmmoDef, 'damage' | 'level' | 'armorDamage' | 'bleedChance'>;

/**
 * A bullet or knife hit: the zone's multiplier, then armor on the zone lets through its
 * share by level (ARMOR) and wears down, then what got through may start bleeding. `face`:
 * a head hit from the front under the brow (raycastCharacters).
 */
export function shootCharacter(
  state: SimState,
  items: ItemDb,
  c: Character,
  zone: Zone,
  ammo: Wound,
  by: EntityId,
  cause: 'shot' | 'melee' = 'shot',
  face = false,
  /** What a round hit behind an arm (ARM_THROUGH). */
  onward = false,
): void {
  woundZone(
    state,
    items,
    c,
    zone,
    ammo.damage * HEALTH.multiplier[zone]!,
    ammo,
    by,
    cause,
    face,
    onward,
  );
}

/** How far either side of straight ahead a hit counts as from the front, as a cosine. */
export const FRONT_COS = dcos((70 * Math.PI) / 180);

/**
 * Whether a hit came from in front of c (GZ-3's face; GZ-4 picks plates by it, at 90°):
 * from (x, z), where the shot or swing started, within 70° of where c faces. Unknown (NaN)
 * is the front.
 */
export function fromFront(c: Character, fromX: number, fromZ: number, cos = FRONT_COS): boolean {
  const dx = fromX - c.x;
  const dz = fromZ - c.z;
  const d = hypot(dx, dz);
  if (!(d > 1e-6)) return true;
  return (-dsin(c.yaw) * dx - dcos(c.yaw) * dz) / d >= cos;
}

/**
 * What a hit on a zone meets (one check, no layering). On the head: the helmet, face and all
 * (2026-12-30, the user's call: rounds far under a helmet's level one-tapped through the bare
 * face), except that a face hit wears an unbroken visor fitted to it first. On the chest (the thorax) or stomach, chestArmor
 * if it covers that zone (ID-6: one piece, one level, no plates).
 */
function armorHit(items: ItemDb, c: Character, zone: Zone, face: boolean): ArmorState | null {
  if (zone === CHEST || zone === STOMACH) {
    const chest = chestArmor(items, c.gear);
    const body = chest && bodyArmorOf(itemDef(items, chest.item));
    if (!chest || !body) return null;
    return body.zones.includes(zone === CHEST ? 'thorax' : 'stomach') ? chest : null;
  }
  if (zone !== HEAD) return null;
  const helmet = c.gear.helmet;
  const visor = face ? helmet?.fitted : null;
  if (visor && (visor.durability ?? 0) > 0 && itemDef(items, visor.item).type === 'visor')
    return visor as ArmorState;
  return helmet;
}

/**
 * The level a piece armorHit found stops rounds at: its own, but a visor's is never less
 * than its helmet's while that holds, so fitting one can't make the face weaker.
 */
function armorHitLevel(items: ItemDb, c: Character, armor: ArmorState): number {
  const level = armorStatsOf(items, armor.item).level;
  const helmet = c.gear.helmet;
  return helmet && armor === helmet.fitted && helmet.durability > 0
    ? Math.max(level, armorStatsOf(items, helmet.item).level)
    : level;
}

/**
 * A hit of this much damage to one zone, after any multiplier: armor on the head or
 * chest lets through its share by the wound's level and wears down, then what got
 * through may start bleeding. Shots, swings and blasts (sim/grenades.ts) all end here.
 * Enemies never hurt their allies (byAlly).
 */
export function woundZone(
  state: SimState,
  items: ItemDb,
  c: Character,
  zone: Zone,
  damage: number,
  wound: Wound,
  by: EntityId,
  cause: DamageCause,
  face = false,
  onward = false,
): void {
  if (c.health.dead || byAlly(state, c, by)) return;
  if (c.admin?.infiniteHealth || harmless(state, by)) {
    // Still a hit, for markers and the HUD, but nothing lost. Also a harmless enemy's
    // (the tutorial's scav, TU-2): felt in full, with nothing at stake.
    state.events.push({
      type: 'damage',
      target: c.id,
      by,
      zone,
      amount: 0,
      absorbed: 0,
      wear: 0,
      cause,
      ...(face && { face: true as const }),
      ...(onward && { onward: true as const }),
    });
    punchAim(state, c, damage);
    return;
  }
  let absorbed = 0;
  let worn = 0;
  let stopped = false;
  const armor = armorHit(items, c, zone, face);
  if (armor && armor.durability > 0) {
    const level = armorHitLevel(items, c, armor);
    stopped = wound.level < level;
    absorbed = damage * (1 - throughArmor(wound.level, level));
    const wear = wound.armorDamage * armorWear(wound.level, level);
    worn = Math.min(armor.durability, wear);
    armor.durability -= worn;
    damage -= absorbed;
  }
  const amount = dealDamage(state, c, zone, damage, by);
  if (!stopped && !c.health.dead && damage > 0 && chance(state.rng, wound.bleedChance)) {
    c.health.bleeding[zone] = true;
  }
  state.events.push({
    type: 'damage',
    target: c.id,
    by,
    zone,
    amount,
    absorbed,
    wear: worn,
    cause,
    ...(face && { face: true as const }),
    ...(onward && { onward: true as const }),
  });
  punchAim(state, c, amount + absorbed);
}

/**
 * Whether a hit on c by `by` is an enemy's on its ally (the user's call, 2026-11-06):
 * those do nothing, shot, swung or blown up, so a stray round or a pellet never thins out
 * a group. The round still stops on the body it hits. Since AI rework
 * session 1, enemies of hostile factions (factions.ts) hurt each other like players.
 */
export function byAlly(state: SimState, c: Character, by: EntityId): boolean {
  if (!c.ai || by === 0) return false;
  for (const e of state.entities) if (e.id === by) return !!e.ai && !hostile(c, e);
  return false;
}

/** Whether `by` is a harmless enemy (AiState.harmless, TU-2), whose hits do no damage. */
function harmless(state: SimState, by: EntityId): boolean {
  if (by === 0) return false;
  for (const e of state.entities) if (e.id === by) return !!e.ai?.harmless;
  return false;
}

/** Fall damage to both legs from the landing speed movement left in c.landingSpeed. */
export function applyFall(state: SimState, c: Character): void {
  const over = c.landingSpeed - HEALTH.safeLandingSpeed;
  if (over <= 0 || c.health.dead) return;
  const each = over * HEALTH.fallDamagePerSpeed;
  fallOn(state, c, LEFT_LEG, each);
  fallOn(state, c, RIGHT_LEG, each);
}

function fallOn(state: SimState, c: Character, zone: Zone, damage: number): void {
  const amount = dealDamage(state, c, zone, damage, 0);
  state.events.push({
    type: 'damage',
    target: c.id,
    by: 0,
    zone,
    amount,
    absorbed: 0,
    wear: 0,
    cause: 'fall',
  });
}

/**
 * A blacked stomach's groans and coughs (GZ-3): every few seconds, heard as far as a
 * sprinting footstep (AI.sprintSteps). Enemies hear a player's and come to it, as to
 * footsteps; an enemy's are only for players to hear. Painkillers will quiet them.
 */
export const PAIN = {
  /** Seconds from blacking to the first groan, and between groans. */
  first: [0.5, 2],
  every: [4, 8],
} as const;

/** A groan from a blacked stomach (GZ-3, painNoise), for enemies' ears and the client. */
export interface PainEvent {
  type: 'pain';
  by: EntityId;
}

/** One tick of a character's pain noises: a groan now and then while its stomach is blacked. */
export function painNoise(state: SimState, c: Character): void {
  if (!stomachBlacked(c.health)) {
    unset(c, 'painIn');
    return;
  }
  if (c.painIn === undefined) c.painIn = nextRange(state.rng, PAIN.first[0], PAIN.first[1]);
  c.painIn -= TICK_SECONDS;
  if (c.painIn > 0) return;
  c.painIn = nextRange(state.rng, PAIN.every[0], PAIN.every[1]);
  state.events.push({ type: 'pain', by: c.id });
}

/** One tick of bleeding, the rate shared between the bleeding zones. */
export function bleed(state: SimState, c: Character): void {
  const h = c.health;
  let zones = 0;
  for (let zone = 0; zone < ZONE_COUNT; zone++) if (h.bleeding[zone]) zones++;
  if (zones === 0) return;
  const each = (HEALTH.bleedRate * TICK_SECONDS) / zones;
  for (let zone = 0; zone < ZONE_COUNT; zone++) {
    if (h.bleeding[zone]) dealDamage(state, c, zone as Zone, each, 0);
  }
}

/** Back to full health with nothing bleeding, and worn armor back to full durability. */
export function restoreHealth(c: Character, items: ItemDb): void {
  const h = c.health;
  for (let zone = 0; zone < ZONE_COUNT; zone++) {
    h.hp[zone] = HEALTH.maxHp[zone]!;
    h.bleeding[zone] = false;
  }
  h.dead = false;
  for (const armor of [c.gear.helmet, chestArmor(items, c.gear)]) {
    if (armor) armor.durability = maxDurability(items, armor);
  }
}

/** New armor, at its durability times condition (0–1). */
export function createArmor(items: ItemDb, id: string, condition = 1): ArmorState {
  return { item: id, count: 1, durability: armorStatsOf(items, id).durability * condition };
}

/** Puts on new armor at full durability, in the slot its item says, replacing what was there. */
export function wearArmor(c: Character, items: ItemDb, id: string): void {
  const a = createArmor(items, id);
  if (armorDef(items, id).slot === 'helmet') c.gear.helmet = a;
  else c.gear.bodyArmor = a;
}
