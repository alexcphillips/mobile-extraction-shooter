import type { HitPart, QuestStatusCondition, QuestZoneRef, UseAction } from '../content/quests';
import { removeAt, type Grid } from '../inventory/grid';
import { TICK_SECONDS } from '../tick';
import { CARRIED_GRIDS, GEAR_SLOTS, carriedGrid, heldWeapon, type Gear } from './gear';
import { CHEST, HEAD, STOMACH, type DamageEvent, type Zone } from './health';
import { KNIFE_ID } from './knife';
import { pouchCount, pouchTake } from './quest-pouch';
import { insidePolygon, investigateInReach, type InvestigateSpot } from './raid';
import type { Character, EntityId, SimState } from './state';
import { unset } from './unset';
import { hypot3 } from '../math';

/*
 * The facts a raid records for each player's quests (features/vendors-and-quests.md →
 * Objectives): the sim records what happened, and shared quests.ts judges it against the
 * objectives, so the server, the results screen and the Quests tab agree. Kept in
 * state.raid, so a co-op guest gets its own through the state sync. No rendering here.
 */

/** A zone a player's quests watch, set up from their objectives (startQuests). */
export interface WatchZone {
  /** zoneKey of its ref: what the record and the judge name it by. */
  key: string;
  points: [number, number][];
  floor?: number;
  ceiling?: number;
}

/** What was true of a player when something counted: worn items, and their state. */
export interface Snapshot {
  worn: string[];
  status: QuestStatusCondition[];
}

/** A kill by a player, with what a condition can ask about it. */
export interface KillFact extends Snapshot {
  /** The enemy's type id; missing for a character without one (a player). */
  enemy?: string;
  /** A real player outside the killer's party: counts as a PMC. Missing for one inside it. */
  player?: true;
  /** The gun's item it was done with, or KNIFE_ID; missing for a grenade. */
  weapon?: string;
  /** Fitted to that gun. */
  attachments: string[];
  /** Meters from the killer to the killed. */
  distance: number;
  /** Where the killing hit landed, if a hit did it. */
  hit?: HitPart;
  /** The watched zones the killer stood in. */
  zones: string[];
}

/** One player's facts for their quests in this raid. */
export interface QuestRecord {
  /** Each watched zone the first time they went in. */
  zones: (Snapshot & { key: string })[];
  kills: KillFact[];
  /** Quest spots used (and investigated), as they were used. */
  used: (Snapshot & { marker: string })[];
  /** How they got out, if they did by an extraction. */
  exit?: Snapshot & { at: string };
}

/** At most this many kills are kept in a record (a result's sanity limit too). */
export const MAX_RECORDED_KILLS = 200;

/** The name a zone ref is watched and judged by. */
export function zoneKey(ref: QuestZoneRef): string {
  return `${ref.zone}|${ref.floor ?? ''}|${ref.ceiling ?? ''}`;
}

/** A quest spot set up for a hold of the use button (startQuests). */
export interface UseSetup {
  marker: string;
  action: UseAction;
  seconds: number;
  item?: string;
  count?: number;
  /** Seconds from the raid's start it's open for. */
  within?: number;
}

/** Whether two players are in one party. */
function sameSide(raid: NonNullable<SimState['raid']>, a: EntityId, b: EntityId): boolean {
  const side = raid.sides?.[a];
  return side !== undefined && side === raid.sides?.[b];
}

/** A record for a player, made on first use. */
export function recordOf(state: SimState, id: EntityId): QuestRecord | null {
  const raid = state.raid;
  if (!raid) return null;
  raid.records ??= {};
  return (raid.records[id] ??= { zones: [], kills: [], used: [] });
}

const isLimb = (z: number): boolean => z !== HEAD && z !== CHEST && z !== STOMACH;

/** Hit zone index to the part a condition names. */
export function hitPart(zone: Zone): HitPart {
  if (zone === HEAD) return 'head';
  if (zone === CHEST) return 'chest';
  if (zone === STOMACH) return 'stomach';
  return zone <= 3 ? 'arm' : 'leg';
}

/** What a player wears (gear slots, what's fitted to them, plates) and their state, now. */
export function snapshotOf(c: Character): Snapshot {
  const worn: string[] = [];
  for (const slot of GEAR_SLOTS) {
    const item = c.gear[slot];
    if (!item) continue;
    worn.push(item.item);
    for (const a of Object.values(item.attachments ?? {})) if (a) worn.push(a);
  }
  const h = c.health;
  const status: QuestStatusCondition[] = [];
  if (h.hp.some((hp, z) => isLimb(z) && hp <= 0)) status.push('brokenLimb');
  if (h.bleeding.some(Boolean)) status.push('bleeding');
  return { worn, status };
}

function inside(w: WatchZone, c: Character): boolean {
  if (w.floor !== undefined && c.y < w.floor) return false;
  if (w.ceiling !== undefined && c.y >= w.ceiling) return false;
  return insidePolygon(w.points, c.x, c.z);
}

/**
 * Once a tick, after updateRaid: each player's kills this tick, the watched zones they
 * entered, and how they got out. Only for players (not AI), only in a raid.
 */
export function recordQuests(state: SimState): void {
  const raid = state.raid;
  if (!raid) return;
  for (const e of state.events) {
    if (e.type === 'death' && e.by !== e.target) {
      const killer = state.entities.find((c) => c.id === e.by);
      const dead = state.entities.find((c) => c.id === e.target);
      if (!killer || killer.ai || !dead) continue;
      const rec = recordOf(state, killer.id)!;
      if (rec.kills.length >= MAX_RECORDED_KILLS) continue;
      const hit = state.events.find(
        (d): d is DamageEvent => d.type === 'damage' && d.target === e.target && d.by === e.by,
      );
      const gun = hit?.cause === 'shot' ? heldWeapon(killer) : null;
      const weapon =
        hit?.cause === 'melee' ? KNIFE_ID : hit?.cause === 'shot' ? gun?.item : undefined;
      const watch = raid.watch?.[killer.id] ?? [];
      rec.kills.push({
        ...(dead.look ? { enemy: dead.look.type } : {}),
        ...(!dead.ai && !dead.look && !sameSide(raid, killer.id, dead.id) ? { player: true } : {}),
        ...(weapon ? { weapon } : {}),
        attachments: gun
          ? Object.values(gun.attachments ?? {}).filter((a): a is string => !!a)
          : [],
        distance: hypot3(killer.x - dead.x, killer.y - dead.y, killer.z - dead.z),
        ...(hit && hit.cause !== 'explosion' && hit.cause !== 'fall'
          ? { hit: hitPart(hit.zone) }
          : {}),
        zones: watch.filter((w) => inside(w, killer)).map((w) => w.key),
        ...snapshotOf(killer),
      });
    } else if (e.type === 'leave' && e.at) {
      const left = state.left.find((l) => l.character.id === e.by);
      if (left) recordOf(state, e.by)!.exit = { at: e.at, ...snapshotOf(left.character) };
    }
  }
  for (const [id, watch] of Object.entries(raid.watch ?? {})) {
    const c = state.entities.find((x) => x.id === Number(id));
    if (!c || c.health.dead) continue;
    for (const w of watch) {
      if (!inside(w, c)) continue;
      const rec = recordOf(state, c.id)!;
      if (!rec.zones.some((z) => z.key === w.key)) rec.zones.push({ key: w.key, ...snapshotOf(c) });
    }
  }
}

/** The grids a spot's items come from: pockets, rig and backpack, and what's inside them. */
function carried(gear: Gear): Grid[] {
  const out: Grid[] = [];
  const add = (g: Grid): void => {
    out.push(g);
    for (const x of g.items) if (x.item.grid) add(x.item.grid);
  };
  for (let i = 0; i < CARRIED_GRIDS; i++) {
    const g = carriedGrid(gear, i);
    if (g) add(g);
  }
  return out;
}

/** How many of an item a character carries (not in the vault or gear slots). */
export function carriedCount(gear: Gear, item: string): number {
  let n = 0;
  for (const g of carried(gear))
    for (const x of g.items) if (x.item.item === item) n += x.item.count;
  return n;
}

function takeCarried(gear: Gear, item: string, count: number): void {
  let need = count;
  for (const g of carried(gear)) {
    for (let i = g.items.length - 1; i >= 0 && need > 0; i--) {
      const x = g.items[i]!.item;
      if (x.item !== item) continue;
      const n = Math.min(need, x.count);
      x.count -= n;
      if (x.count === 0) removeAt(g, i);
      need -= n;
    }
  }
}

/** Why a spot can't be used now (the item missing, out of time), or null. */
export function spotBlocked(state: SimState, c: Character, s: InvestigateSpot): string | null {
  if (s.until !== undefined && state.tick > s.until) return 'Too late in the raid';
  if (s.item && spotHas(c.gear, s.item) < (s.count ?? 1)) return 'missing';
  return null;
}

/** How many of a spot's item a player has: in the quest pouch, then what they carry. */
export function spotHas(gear: Gear, item: string): number {
  return pouchCount(gear, item) + carriedCount(gear, item);
}

/**
 * The use button on a quest spot (investigate, place, mark, interact, stash): held for the
 * spot's seconds while in reach, then it's done, its item taken from what they carry.
 * Letting go or stepping away starts it over. Players only.
 */
export function holdQuestSpot(state: SimState, c: Character, holding: boolean): void {
  const s = holding && !c.ai && !c.health.dead ? investigateInReach(state, c) : null;
  if (!s || spotBlocked(state, c, s)) {
    unset(c, 'questing');
    return;
  }
  const held = c.questing?.marker === s.marker ? c.questing.held + TICK_SECONDS : TICK_SECONDS;
  if (held + 1e-9 < (s.seconds ?? 0)) {
    c.questing = { marker: s.marker, held };
    return;
  }
  unset(c, 'questing');
  if (s.item) {
    // The quest pouch first (a quest item), then what they carry (a regular item).
    const need = (s.count ?? 1) - pouchTake(c.gear, s.item, s.count ?? 1);
    if (need > 0) takeCarried(c.gear, s.item, need);
  }
  s.done = true;
  recordOf(state, c.id)!.used.push({ marker: s.marker, ...snapshotOf(c) });
  state.events.push({ type: 'investigate', by: c.id, marker: s.marker });
}

/** How far through holding a spot a character is, 0 to 1, or null when not. */
export function questingProgress(state: SimState, c: Character): number | null {
  const q = c.questing;
  if (!q) return null;
  const s = state.raid?.investigate.find((x) => x.holder === c.id && x.marker === q.marker);
  return s?.seconds ? Math.min(1, q.held / s.seconds) : null;
}
