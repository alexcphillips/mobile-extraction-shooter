import type { Search } from './search';
import type { CompiledMap } from '../content/compile';
import type { ItemDb } from '../content/items';
import { ATTACHMENT_SLOTS } from '../content/items';
import { foundCount, marked, setMarks, type Item } from '../inventory/grid';
import { createRng, nextFloat, nextInt } from '../rng';
import { TICK_RATE, TICK_SECONDS } from '../tick';
import { createItem } from './create-item';
import { setPartMark } from './weapons';
import { CARRIED_GRIDS, GEAR_SLOTS, carriedGrid, createGear, type Gear } from './gear';
import type { QuestZoneRef, UseAction } from '../content/quests';
import { bankedOnly } from './quest-pouch';
import { zoneKey, type QuestRecord, type UseSetup, type WatchZone } from './quest-record';
import { addGround } from './ground';
import type { Character, EntityId, SimState } from './state';
import { hypot } from '../math';

/*
 * The raid lifecycle (session 11): a timer, extraction points, and players leaving. See
 * design.md → Raids and maps → Extraction. Everything here is in the sim so a co-op
 * server runs the same rules.
 */

export const RAID = {
  /** Seconds standing in an extraction point to leave by it. */
  extractTime: 7,
  /** How far above its floor an extraction zone counts when it doesn't say, in meters. */
  extractHeight: 2,
  /** How far under its floor still counts (a slope, a step), in meters. */
  extractBelow: 0.5,
  /** How close to a quest marker a player must be to investigate it, in meters (14b). */
  investigateReach: 2.5,
  /** The same for a spot that's held (a use objective), wider: it's a place, not one thing. */
  useSpotReach: 3.5,
};

/**
 * Where players can leave the raid: an area on a floor, from an extraction zone (map
 * format 4, 2026-11-07). x and z are its middle, for its label and the HUD.
 */
export interface ExtractionPoint {
  /** Its zone's id. */
  id: string;
  name: string;
  /** Its outline in x, z. */
  points: [number, number][];
  /** The height of the floor it's on. */
  y: number;
  /** How far above the floor counts. */
  height: number;
  /** Open in only some raids, picked for each player (extractionsFor). */
  rotating: boolean;
  x: number;
  z: number;
  /** Money paid from the balance to leave by it (features/extraction.md). */
  pay?: number;
  /** Only without a backpack worn. */
  noBackpack?: true;
}

/**
 * A quest marker a player has to investigate in this raid (session 14b): one of their
 * active quests' investigate objectives on this map, not done before.
 */
export interface InvestigateSpot {
  /** The player whose quest it is; in co-op only they see it. */
  holder: EntityId;
  /** The questMarker's path id. */
  marker: string;
  x: number;
  y: number;
  z: number;
  /** Investigated in this raid. It counts even if they die afterwards. */
  done: boolean;
  /**
   * A quest spot that's held rather than tapped (use objectives): seconds to hold, what
   * it's for, the item it uses up from what they carry, and the last tick it's open.
   */
  seconds?: number;
  action?: UseAction;
  item?: string;
  count?: number;
  until?: number;
}

export interface RaidState {
  /** The tick the timer runs out on. */
  endTick: number;
  extractions: ExtractionPoint[];
  investigate: InvestigateSpot[];
  /**
   * Searches of containers and bodies, by "<player id>|<searchKey>" (2026-11-06,
   * search.ts). Missing (a raid saved before it) shows everything at once.
   */
  searches?: Record<string, Search>;
  /** Seeds each spawn's pick of the rotating extractions (extractionsFor). */
  seed?: number;
  /** How many rotating extractions each player gets (the map's rotatingExtractions). */
  rotatingOpen?: number | undefined;
  /**
   * The extraction points each player can use, by player id, then extraction id (2026-11-07,
   * openExtractions). A player not here (a raid saved before) can use every one.
   */
  open?: Record<string, string[]>;
  /** Each player's facts for their quests, by player id (quest-record.ts). */
  records?: Record<string, QuestRecord>;
  /** The zones each player's quests watch, by player id. */
  watch?: Record<string, WatchZone[]>;
  /**
   * Each player's balance, by player id, for paid extractions (startQuests). A player not
   * here has nothing to pay with.
   */
  wallet?: Record<string, number>;
  /**
   * Each player's party, by player id: a kill inside it isn't a player kill for quests. A
   * player not here has none. The raid server's alone (net/view.ts leaves it out).
   */
  sides?: Record<string, string>;
}

/** What a player's active quests want in a raid on a map (quests.ts raidObjectives). */
export interface RaidObjectives {
  /** questMarkers to investigate, by path id. */
  investigate: string[];
  /** Quest items to put on the ground, each at one of its questMarkers, picked at random. */
  extract: { item: string; spots: string[] }[];
  /** Quest spots to hold the use button at (use objectives). */
  use?: UseSetup[];
  /** Zones to watch for going into (discover, and kills' zone conditions). */
  zones?: QuestZoneRef[];
  /** The player's balance as the raid starts, for paid extractions. */
  balance?: number;
}

/** How a player left the raid alive: extracted, or still in it when time ran out. */
export type LeaveReason = 'extracted' | 'mia';

/** A player who has left the raid, with everything they had. */
export interface LeftRaid {
  character: Character;
  how: LeaveReason;
  /** The extraction point's id, or null when missing in action. */
  at: string | null;
  tick: number;
}

/** A player investigated a quest marker. */
export interface InvestigateEvent {
  type: 'investigate';
  by: EntityId;
  marker: string;
}

/** A player left the raid. They're out of state.entities and in state.left. */
export interface LeaveEvent {
  type: 'leave';
  by: EntityId;
  how: LeaveReason;
  at: string | null;
}

/**
 * Starts the raid's timer, running from now, with every extraction point on the map. Which
 * a player can use is their own, from where they start (openExtractions). A seed for the
 * rotating ones' picks is drawn from the raid's RNG only if there are any, so the map's
 * other rolls stay as they were on maps without.
 */
export function startRaid(state: SimState, map: CompiledMap, seconds: number): void {
  // How far noises carry for the AI here (MT-9: was set only by the client, so a raid
  // started elsewhere, like a sim test or a co-op host, heard at 1).
  state.hearingScale = map.hearingScale ?? 1;
  const extractions: ExtractionPoint[] = [];
  for (const zone of map.zones) {
    if (!zone.extraction) continue;
    const n = zone.points.length;
    extractions.push({
      id: zone.id,
      name: zone.name,
      points: zone.points.map(([x, z]) => [x, z]),
      y: zone.extraction.y,
      height: zone.extraction.height ?? RAID.extractHeight,
      rotating: !!zone.extraction.rotating,
      x: zone.points.reduce((s, p) => s + p[0], 0) / n,
      z: zone.points.reduce((s, p) => s + p[1], 0) / n,
      ...(zone.extraction.pay ? { pay: zone.extraction.pay } : {}),
      ...(zone.extraction.noBackpack ? { noBackpack: true as const } : {}),
    });
  }
  const anyRotating = extractions.some((p) => p.rotating);
  state.raid = {
    endTick: state.tick + Math.round(seconds * TICK_RATE),
    extractions,
    investigate: [],
    searches: {},
    seed: anyRotating ? Math.floor(nextFloat(state.rng) * 0x7fffffff) : 0,
    rotatingOpen: map.rotatingExtractions,
    open: {},
  };
}

/** A string's hash, for seeding a pick by name. */
function hashOf(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

/**
 * The extraction points a player starting at a spawn can use (2026-11-07, the user's
 * call), by id: every always-open one the spawn doesn't rule out (its noExtracts), and
 * the rotating ones picked for this raid and spawn that it doesn't rule out. The pick is
 * the map's rotatingExtractions (all if it doesn't say) out of all its rotating ones,
 * made before the spawn's rule: so a rotating extract stays a chance (3 of 5 is 60%) for
 * every spawn that allows it, however many others that spawn rules out, and never turns
 * into a certainty because the rest were. Players starting at the same spawn (a co-op
 * party) get the same; each player's own, so in PvP others can have extracts you don't.
 */
export function extractionsFor(
  raid: RaidState,
  spawnId: string,
  noExtracts: readonly string[] = [],
): string[] {
  const rotating = raid.extractions.filter((p) => p.rotating);
  const rng = createRng((raid.seed ?? 0) ^ hashOf(spawnId));
  for (let i = rotating.length - 1; i > 0; i--) {
    const j = nextInt(rng, i + 1);
    [rotating[i], rotating[j]] = [rotating[j]!, rotating[i]!];
  }
  const picked = new Set(rotating.slice(0, raid.rotatingOpen ?? rotating.length));
  return raid.extractions
    .filter((p) => (!p.rotating || picked.has(p)) && !noExtracts.includes(p.id))
    .map((p) => p.id);
}

/** Gives a player the extractions their spawn allows (extractionsFor), for the raid. */
export function openExtractions(
  state: SimState,
  c: Character,
  spawn: { id: string; noExtracts?: readonly string[] | undefined },
): void {
  const raid = state.raid;
  if (!raid) return;
  (raid.open ??= {})[c.id] = extractionsFor(raid, spawn.id, spawn.noExtracts);
}

/**
 * The extraction points a player can use: those they were given (openExtractions), or for
 * one never given any (a raid saved before), every one.
 */
export function extractionsOf(state: SimState, c: Character): ExtractionPoint[] {
  const raid = state.raid;
  if (!raid) return [];
  const ids = raid.open?.[c.id];
  return ids ? raid.extractions.filter((p) => ids.includes(p.id)) : raid.extractions;
}

/**
 * Spawns that would leave a player with no way out (for content checks and the editor):
 * every extraction ruled out, or only rotating ones left and none opened. Each as
 * "<spawn id>: why".
 */
export function spawnProblems(map: CompiledMap): string[] {
  const extracts = map.zones.filter((z) => z.extraction);
  if (!extracts.length) return [];
  const ids = new Set(extracts.map((z) => z.id));
  const out: string[] = [];
  for (const m of map.markers) {
    if (m.type !== 'playerSpawn') continue;
    const no = m.noExtracts ?? [];
    for (const id of no) if (!ids.has(id)) out.push(`${m.id}: no extraction "${id}"`);
    const left = extracts.filter((z) => !no.includes(z.id));
    const always = left.filter((z) => !z.extraction!.rotating).length;
    if (always) continue;
    // Only rotating ones: a raid opens n of all of them, so if n of the ones ruled out
    // could be the ones opened, this spawn could get none.
    const rotating = extracts.filter((z) => z.extraction!.rotating).length;
    const allowed = left.length;
    const n = Math.min(map.rotatingExtractions ?? rotating, rotating);
    if (!allowed || !n) out.push(`${m.id}: no extraction it can use`);
    else if (rotating - allowed >= n)
      out.push(`${m.id}: only rotating extractions, and some raids open none of them`);
  }
  return out;
}

/**
 * Sets up a player's quests in a raid (after startRaid): the markers they can investigate,
 * and their quest items on the ground, each at one of its spots picked with the raid's RNG.
 * A marker missing from the map is an error (the client's content test checks them).
 */
export function startQuests(
  state: SimState,
  map: CompiledMap,
  items: ItemDb,
  holder: EntityId,
  objectives: RaidObjectives,
): void {
  const raid = state.raid;
  if (!raid) return;
  if (objectives.balance !== undefined) (raid.wallet ??= {})[holder] = objectives.balance;
  const at = (id: string): { x: number; y: number; z: number } => {
    const m = map.markers.find((x) => x.type === 'questMarker' && x.id === id);
    if (!m) throw new Error(`no quest marker "${id}" on ${map.id}`);
    return m;
  };
  for (const marker of objectives.investigate) {
    const { x, y, z } = at(marker);
    raid.investigate.push({ holder, marker, x, y, z, done: false });
  }
  for (const u of objectives.use ?? []) {
    // One objective per marker for a player: two would share the spot.
    if (raid.investigate.some((s) => s.holder === holder && s.marker === u.marker)) continue;
    const { x, y, z } = at(u.marker);
    raid.investigate.push({
      holder,
      marker: u.marker,
      x,
      y,
      z,
      done: false,
      seconds: u.seconds,
      action: u.action,
      ...(u.item ? { item: u.item, count: u.count ?? 1 } : {}),
      ...(u.within !== undefined ? { until: state.tick + Math.round(u.within * TICK_RATE) } : {}),
    });
  }
  const watch: WatchZone[] = [];
  for (const ref of objectives.zones ?? []) {
    const zone = map.zones.find((z) => z.id === ref.zone);
    if (!zone) throw new Error(`no zone "${ref.zone}" on ${map.id}`);
    const key = zoneKey(ref);
    if (watch.some((w) => w.key === key)) continue;
    watch.push({
      key,
      points: zone.points.map(([x, z]) => [x, z] as [number, number]),
      ...(ref.floor !== undefined ? { floor: ref.floor } : {}),
      ...(ref.ceiling !== undefined ? { ceiling: ref.ceiling } : {}),
    });
  }
  if (watch.length) (raid.watch ??= {})[holder] = watch;
  for (const { item, spots } of objectives.extract) {
    const { x, y, z } = at(spots[nextInt(state.rng, spots.length)]!);
    const yaw = nextFloat(state.rng) * Math.PI * 2;
    addGround(state, { item: createItem(items, item, 1, state.rng), x, y, z, yaw });
  }
}

/** How close a quest spot is used from, in meters: held ones (use objectives) from further. */
export const spotReach = (held: boolean): number =>
  held ? RAID.useSpotReach : RAID.investigateReach;

/** The nearest quest marker in reach that a character still has to investigate, or null. */
export function investigateInReach(state: SimState, c: Character): InvestigateSpot | null {
  let best: InvestigateSpot | null = null;
  let bestD = Infinity;
  for (const s of state.raid?.investigate ?? []) {
    if (s.holder !== c.id || s.done || Math.abs(c.y - s.y) > RAID.extractHeight) continue;
    const d = hypot(c.x - s.x, c.z - s.z);
    if (d <= spotReach(!!s.action) && d <= bestD) {
      bestD = d;
      best = s;
    }
  }
  return best;
}

/** The quest markers a player has investigated in this raid. */
export function investigatedBy(state: SimState, id: EntityId): string[] {
  return (state.raid?.investigate ?? [])
    .filter((s) => s.holder === id && s.done)
    .map((s) => s.marker);
}

/** Seconds left on the raid timer (0 once it has run out), or Infinity with no raid. */
export function timeLeft(state: SimState): number {
  if (!state.raid) return Infinity;
  return Math.max(0, state.raid.endTick - state.tick) * TICK_SECONDS;
}

/**
 * The extraction point a character is standing in (one of theirs, extractionsOf: inside
 * its outline, from just under its floor up to its height), or null.
 */
export function extractionAt(state: SimState, c: Character): ExtractionPoint | null {
  const ids = state.raid?.open?.[c.id];
  for (const p of state.raid?.extractions ?? []) {
    if (ids && !ids.includes(p.id)) continue;
    if (c.y < p.y - RAID.extractBelow || c.y > p.y + p.height) continue;
    if (insidePolygon(p.points, c.x, c.z)) return p;
  }
  return null;
}

/**
 * What stops a character leaving by an extraction point it stands in, or null: a backpack
 * worn where none is allowed, or not enough balance to pay (paid as they leave).
 */
export function extractBlocked(
  state: SimState,
  c: Character,
  p: ExtractionPoint,
): 'backpack' | 'pay' | null {
  if (p.noBackpack && c.gear.backpack) return 'backpack';
  if (p.pay && (state.raid?.wallet?.[c.id] ?? 0) < p.pay) return 'pay';
  return null;
}

/** Whether (x, z) is inside a polygon of [x, z] points (even-odd rule). */
export function insidePolygon(
  points: readonly (readonly [number, number])[],
  x: number,
  z: number,
): boolean {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [xi, zi] = points[i]!;
    const [xj, zj] = points[j]!;
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

/**
 * Once a tick, after everything else: living players in an extraction point count up
 * towards leaving (stepping out resets it; being shot doesn't), and when the timer runs
 * out, every player still in the raid is missing in action. Enemies never leave.
 */
export function updateRaid(state: SimState): void {
  const raid = state.raid;
  if (!raid) return;
  const timeUp = state.tick >= raid.endTick;
  let gone = false;
  for (let i = 0; i < state.entities.length; i++) {
    const c = state.entities[i]!;
    if (c.ai || c.health.dead) continue;
    const p = extractionAt(state, c);
    // Standing in one whose needs aren't met doesn't count down (extractBlocked).
    const counts = p && !extractBlocked(state, c, p);
    c.extracting = counts ? c.extracting + TICK_SECONDS : 0;
    if (counts && c.extracting >= RAID.extractTime - 1e-9) {
      if (p.pay && raid.wallet) raid.wallet[c.id] = (raid.wallet[c.id] ?? 0) - p.pay;
      gone = leave(state, c, 'extracted', p.id);
    } else if (timeUp) gone = leave(state, c, 'mia', null);
  }
  if (gone) {
    for (let i = state.entities.length - 1; i >= 0; i--) {
      if (state.left.some((l) => l.character === state.entities[i])) state.entities.splice(i, 1);
    }
  }
}

/**
 * A player who lost their connection and didn't come back in time (the raid server's grace,
 * net/raid-loop.ts) is missing in action now, as if the time had run out for them.
 */
export function leaveAsMissing(state: SimState, c: Character): void {
  if (!state.entities.includes(c) || c.health.dead) return;
  leave(state, c, 'mia', null);
  state.entities.splice(state.entities.indexOf(c), 1);
}

function leave(state: SimState, c: Character, how: LeaveReason, at: string | null): true {
  state.left.push({ character: c, how, at, tick: state.tick });
  state.events.push({ type: 'leave', by: c.id, how, at });
  return true;
}

/** Everything in a character's gear: what's in its slots, and in its grids. */
export function gearItems(gear: Gear): Item[] {
  const out: Item[] = [];
  for (const slot of GEAR_SLOTS) {
    const item = gear[slot];
    if (item) out.push(item);
  }
  for (let i = 0; i < CARRIED_GRIDS; i++) {
    for (const g of carriedGrid(gear, i)?.items ?? []) out.push(g.item);
  }
  for (const g of gear.vault?.items ?? []) out.push(g.item);
  return out;
}

/**
 * Marks what a player takes into a raid, before it starts. In the raid `brought` tells
 * their own items from the raid's, which need no marking however they arrive: unmarked
 * means found. A found item taken back in swaps `found` for `refound`: it comes out found
 * again, but isn't counted as the raid's gain (2026-11-11). Everything inside is marked too:
 * a helmet's visor, a stored bag's contents. Taken out in the raid, each keeps its mark, so
 * a bought visor can't come out loose as found.
 */
export function markBrought(c: Character): void {
  c.marked = true;
  const seen = new Set<Item>();
  const mark = (item: Item | undefined): void => {
    // A worn rig's or backpack's contents are in gearItems as well as in its grid.
    if (!item || seen.has(item)) return;
    seen.add(item);
    const found = foundCount(item);
    setMarks(item, { refound: found, brought: item.count - found });
    for (const slot of ATTACHMENT_SLOTS)
      if (item.attachments?.[slot])
        setPartMark(item, slot, item.partMarks?.[slot] === 'found' ? 'refound' : 'brought');
    mark(item.fitted);
    for (const g of item.grid?.items ?? []) mark(g.item);
  };
  for (const item of gearItems(c.gear)) mark(item);
}

/**
 * Rounds out of a gun count as brought for a marked player: a gun doesn't record where its
 * rounds came from, and found mustn't be had by passing bought ones through a found gun.
 * Between raids they're plain, for the same reason. Its parts keep their own marks
 * (Item.partMarks).
 */
export function cameOffGun(c: Character, item: Item): Item {
  if (c.marked) item.brought = true;
  return item;
}

/**
 * Turns a raid's marks into stored ones as the gear leaves it: see markBrought. After a
 * run-through (xp.ts) or a lost raid (killed or missing in action, `survived` false)
 * nothing new comes out found, the vault included; what was found before and taken back
 * in still is.
 */
export function settleFound(gear: Gear, runThrough = false, survived = true): void {
  const all = gearItems(gear);
  for (const item of all) {
    const fresh = !runThrough && survived ? marked(item, 'plain') : 0;
    setMarks(item, { found: fresh + marked(item, 'refound') + foundCount(item) });
    for (const slot of ATTACHMENT_SLOTS) {
      if (!item.attachments?.[slot]) continue;
      const mark = item.partMarks?.[slot];
      const found = mark === 'refound' || (!mark && !runThrough && survived);
      setPartMark(item, slot, found ? 'found' : undefined);
    }
  }
  // After them all: a worn rig's items are in the list too, and need their own marks first.
  for (const item of all) settleInside(item);
}

/** The marks on what's fitted to an item or inside it, which a move in the raid can put there. */
function settleInside(item: Item): void {
  const settle = (x: Item | undefined): void => {
    if (!x) return;
    setMarks(x, { found: marked(x, 'refound') + foundCount(x) });
    for (const slot of ATTACHMENT_SLOTS) {
      const mark = x.partMarks?.[slot];
      if (mark) setPartMark(x, slot, mark === 'brought' ? undefined : 'found');
    }
    settleInside(x);
  };
  settle(item.fitted);
  for (const g of item.grid?.items ?? []) settle(g.item);
}

/** The ids of the parts fitted to a stored gun that were found in raid (Item.partMarks). */
export function foundParts(item: Item): string[] {
  return ATTACHMENT_SLOTS.flatMap((slot) => {
    const id = item.attachments?.[slot];
    return id && item.partMarks?.[slot] === 'found' ? [id] : [];
  });
}

/**
 * The server's side of a lost raid's rule (settleFound): only as many found items of each
 * kind come out found as went in found, in `before` (the gear as it went in). The rest
 * lose it, in place. Whatever the phone sends, a death brings nothing new out found.
 */
export function limitFoundTo(kept: Gear, before: Gear): void {
  const budget = new Map<string, number>();
  for (const item of gearItems(before)) {
    const n = foundCount(item);
    if (n) budget.set(item.item, (budget.get(item.item) ?? 0) + n);
    for (const id of foundParts(item)) budget.set(id, (budget.get(id) ?? 0) + 1);
  }
  for (const item of gearItems(kept)) {
    for (const slot of ATTACHMENT_SLOTS) {
      const id = item.attachments?.[slot];
      if (!id || !item.partMarks?.[slot]) continue;
      const left = budget.get(id) ?? 0;
      if (left > 0) budget.set(id, left - 1);
      else setPartMark(item, slot, undefined);
    }
    const n = foundCount(item);
    if (!n) continue;
    const left = budget.get(item.item) ?? 0;
    const keeps = Math.min(n, left);
    budget.set(item.item, left - keeps);
    setMarks(item, { found: keeps });
  }
}

/**
 * What a player keeps from the raid: everything if they extracted; if they died or went
 * missing, only what's in the vault.
 */
export function keptItems(gear: Gear, survived: boolean): Item[] {
  if (survived) return gearItems(gear);
  const out: Item[] = [];
  for (const g of gear.vault?.items ?? []) out.push(g.item);
  return out;
}

/**
 * The gear a player comes out of the raid with: all of it if they extracted; if they
 * died or went missing, a fresh set with only the vault. As keptItems, but keeping where
 * things are.
 */
export function keptGear(gear: Gear, survived: boolean): Gear {
  if (survived) return gear;
  const out = createGear(true);
  out.vault = gear.vault ?? out.vault;
  // Banked quest items survive a death; new ones are lost (quest-pouch.ts).
  const banked = bankedOnly(gear);
  if (banked.length) out.quest = banked;
  out.hand = 'knife';
  return out;
}

/**
 * A player's quest objectives, less any marker this map lacks or item the raid doesn't know
 * (a player on other content), so they can't fail the raid.
 */
export function knownObjectives(
  map: CompiledMap,
  items: ItemDb,
  o: RaidObjectives,
): RaidObjectives {
  const markers = new Set(map.markers.filter((m) => m.type === 'questMarker').map((m) => m.id));
  const zones = new Set(map.zones.map((z) => z.id));
  return {
    investigate: o.investigate.filter((id) => markers.has(id)),
    ...(o.use
      ? { use: o.use.filter((u) => markers.has(u.marker) && (!u.item || items.has(u.item))) }
      : {}),
    ...(o.zones ? { zones: o.zones.filter((z) => zones.has(z.zone)) } : {}),
    ...(o.balance !== undefined ? { balance: o.balance } : {}),
    extract: o.extract
      .filter((x) => items.has(x.item))
      .map((x) => ({ item: x.item, spots: x.spots.filter((id) => markers.has(id)) }))
      .filter((x) => x.spots.length > 0),
  };
}
