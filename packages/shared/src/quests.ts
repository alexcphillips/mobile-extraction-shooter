import type { EnemyDef, Faction } from './content/enemies';
import { itemDef, type ItemDb } from './content/items';
import {
  isRaidObjective,
  objectiveMap,
  type BuildObjective,
  type HandOverObjective,
  type QuestConditions,
  type QuestDef,
  type QuestObjective,
  type RaidObjective,
} from './content/quests';
import type { VendorDef } from './content/vendors';
import { foundCount, type Item } from './inventory/grid';
import { PROFILE, type Profile } from './profile';
import type { Gear } from './sim/gear';
import { zoneKey, type KillFact, type QuestRecord, type Snapshot } from './sim/quest-record';
import { pouchAdd, pouchCount, type QuestStack } from './sim/quest-pouch';
import { gearItems, type RaidObjectives } from './sim/raid';
import { createWeaponStats, weaponStats, type WeaponState } from './sim/weapons';
import {
  addToStash,
  findInStash,
  newStashItem,
  stashCount,
  takeFromStash,
  takeOneFromStash,
} from './stash';
import { vendorLevel } from './vendors';
import { levelOf } from './xp';

/*
 * Quests between raids and the judge of raids (features/vendors-and-quests.md →
 * Objectives). The server does all of this; the client shows it, and works out a raid's
 * result the same way. raidObjectives says what a raid sets up for a player; the sim
 * records what happened (sim/quest-record.ts); raidProgress judges it.
 */

/**
 * Where a quest is for a player. "ready" is active with every objective done; "locked"
 * waits on the quests it requires, a higher PMC level, or both (questUnderLevel).
 */
export type QuestStatus = 'locked' | 'available' | 'active' | 'ready' | 'done';

/** Whether the player's PMC level is below what a quest needs. */
export function questUnderLevel(profile: Profile, quest: QuestDef): boolean {
  return levelOf(profile.xp) < (quest.minLevel ?? 1);
}

/** How much progress an objective needs: the kills, the items to hand over, else 1. */
export function objectiveGoal(o: QuestObjective): number {
  return o.type === 'handOver' || o.type === 'eliminate' ? o.count : 1;
}

/** How far an objective has got, from 0 to its goal. */
export function objectiveProgress(profile: Profile, quest: QuestDef, o: QuestObjective): number {
  const s = profile.quests[quest.id];
  if (s?.status === 'done') return objectiveGoal(o);
  if (o.type === 'vendorLevel')
    return s?.status === 'active' && (profile.vendors[o.vendor]?.level ?? 1) >= o.level ? 1 : 0;
  return Math.min(objectiveGoal(o), s?.progress[o.id] ?? 0);
}

const stepOf = (o: QuestObjective): number => o.step ?? 1;

/** Whether an objective's step is open: every objective in the steps before it done. */
export function stepOpen(profile: Profile, quest: QuestDef, o: QuestObjective): boolean {
  const step = stepOf(o);
  return quest.objectives.every(
    (x) => stepOf(x) >= step || objectiveProgress(profile, quest, x) >= objectiveGoal(x),
  );
}

export function questStatus(profile: Profile, quest: QuestDef): QuestStatus {
  const s = profile.quests[quest.id];
  if (s?.status === 'done') return 'done';
  if (s?.status === 'active') {
    const done = quest.objectives.every(
      (o) => objectiveProgress(profile, quest, o) >= objectiveGoal(o),
    );
    return done ? 'ready' : 'active';
  }
  const open = quest.requires.every((r) => profile.quests[r]?.status === 'done');
  return open && !questUnderLevel(profile, quest) ? 'available' : 'locked';
}

/** An id as words: "mill-guard" is "mill guard". */
const words = (id: string): string => id.replace(/-/g, ' ');
/** A map's id as its name: "serova-lab" is "Serova Lab". */
export const mapWords = (id: string): string =>
  words(id).replace(/(^| )[a-z]/g, (c) => c.toUpperCase());
const plural = (n: number, one: string): string => (n === 1 ? one : `${one}s`);
const money = (n: number): string => `$${n.toLocaleString('en-US')}`;

/** What a list of targets says: "scavs", "mill guards or bosses". */
function targetText(targets: readonly string[] | undefined, n: number): string {
  if (!targets?.length) return n === 1 ? 'enemy' : 'enemies';
  return targets.map((t) => plural(n, words(t))).join(' or ');
}

/** The conditions as words after the objective: " with the AK, to the head". */
export function conditionsText(items: ItemDb, c: QuestConditions | undefined): string {
  if (!c) return '';
  const name = (id: string): string => items.get(id)?.name ?? id;
  const out: string[] = [];
  if (c.map) out.push(`on ${mapWords(c.map)}`);
  if (c.zone) out.push(`from ${words(c.zone.zone)}`);
  if (c.weapons) out.push(`with ${c.weapons.map(name).join(' or ')}`);
  if (c.attachments) out.push(`fitted with ${c.attachments.map(name).join(' and ')}`);
  if (c.zoom !== undefined) out.push(`through a ${c.zoom}× scope or stronger`);
  const d = c.distance;
  if (d?.min !== undefined && d.max !== undefined) out.push(`from ${d.min}–${d.max} m`);
  else if (d?.min !== undefined) out.push(`from over ${d.min} m`);
  else if (d?.max !== undefined) out.push(`from under ${d.max} m`);
  if (c.hit) out.push(`to the ${c.hit.join(' or ')}`);
  if (c.wearing) out.push(`wearing ${c.wearing.map(name).join(' and ')}`);
  if (c.armorLevel !== undefined) out.push(`in level ${c.armorLevel}+ body armor`);
  if (c.status)
    out.push(
      `while ${c.status.map((s) => (s === 'brokenLimb' ? 'with a broken limb' : s)).join(' and ')}`,
    );
  return out.length ? `, ${out.join(', ')}` : '';
}

/** The modifiers as words: " in one raid, and get out, without killing scavs". */
function modifierText(o: RaidObjective): string {
  const out: string[] = [];
  if (o.type === 'eliminate' && o.oneRaid) out.push('in one raid');
  if (o.survive) out.push('and get out alive');
  if (o.noKills)
    out.push(`without killing ${o.noKills.map((t) => plural(2, words(t))).join(' or ')}`);
  return out.length ? ` (${out.join(', ')})` : '';
}

/** What an objective says, by default from its type and what it asks for. */
export function objectiveText(items: ItemDb, o: QuestObjective): string {
  if (o.text) return o.text;
  const name = (id: string): string => itemDef(items, id).name;
  const raid = isRaidObjective(o) ? conditionsText(items, o.conditions) + modifierText(o) : '';
  switch (o.type) {
    case 'handOver':
      return (
        (o.count > 1
          ? `Hand over ${o.count} × ${name(o.item)}`
          : `Hand over the ${name(o.item).toLowerCase()}`) +
        (o.foundInRaid ? ' (found in raid)' : '')
      );
    case 'pay':
      return `Pay ${money(o.amount)}`;
    case 'extract':
      return `Get out of a raid with the ${name(o.item).toLowerCase()}` + raid;
    case 'investigate':
      return o.text;
    case 'eliminate':
      return `Eliminate ${o.count} ${targetText(o.targets, o.count)}` + raid;
    case 'discover':
      return `Find ${words(o.where.zone)} on ${mapWords(o.map)}` + raid;
    case 'use': {
      const what = o.item
        ? `${o.count && o.count > 1 ? `${o.count} × ` : 'the '}${name(o.item).toLowerCase()}`
        : '';
      const verb =
        o.action === 'place'
          ? `Place ${what}`
          : o.action === 'stash'
            ? `Stash ${what}`
            : o.action === 'mark'
              ? `Mark the spot${what ? ` with ${what}` : ''}`
              : `Interact with the spot${what ? ` using ${what}` : ''}`;
      const time = o.within ? `, in the first ${Math.ceil(o.within / 60)} min` : '';
      return `${verb} on ${mapWords(o.map)}${time}` + raid;
    }
    case 'survive': {
      const by = o.exits ? ` by ${o.exits.map(words).join(' or ')}` : '';
      const value = o.foundValue ? ` with ${money(o.foundValue)} found in raid` : '';
      return `Get out of ${mapWords(o.map)}${by}${value}` + raid;
    }
    case 'build': {
      const parts = o.attachments?.length ? ` with ${o.attachments.map(name).join(', ')}` : '';
      const stats = Object.entries(o.stats ?? {})
        .map(([s, b]) =>
          b?.min !== undefined && b.max !== undefined
            ? `${s} ${b.min}–${b.max}`
            : b?.min !== undefined
              ? `${s} ≥ ${b.min}`
              : `${s} ≤ ${b!.max}`,
        )
        .join(', ');
      return `Hand over a ${name(o.item)}${parts}${stats ? ` (${stats})` : ''}`;
    }
    case 'vendorLevel':
      return `Reach level ${o.level} with ${words(o.vendor)}`;
  }
}

/** The quests that ask for an item (to hand over, get out with, build or use), with the objective. */
export function questsFor(
  quests: readonly QuestDef[],
  item: string,
): { quest: QuestDef; objective: QuestObjective }[] {
  const out: { quest: QuestDef; objective: QuestObjective }[] = [];
  for (const quest of quests) {
    for (const objective of quest.objectives) {
      if ('item' in objective && objective.item === item) out.push({ quest, objective });
    }
  }
  return out;
}

/** Accepts a quest that's open to the player. Returns why it can't be, or null. */
export function acceptQuest(profile: Profile, quest: QuestDef): string | null {
  const status = questStatus(profile, quest);
  if (status === 'locked')
    return questUnderLevel(profile, quest)
      ? `that quest needs PMC level ${quest.minLevel}`
      : 'finish the quests before it first';
  if (status !== 'available') return 'you already have that quest';
  profile.quests[quest.id] = { status: 'active', progress: {} };
  // What the vendor hands over for it, banked at once.
  for (const g of quest.gives ?? []) pouchAdd(profile.gear, g.item, g.count ?? 1, true);
  return null;
}

/** The items active quests still need: named by an unfinished objective (extract or use). */
function neededItems(profile: Profile, quests: Iterable<QuestDef>): Set<string> {
  const out = new Set<string>();
  for (const q of quests) {
    if (profile.quests[q.id]?.status !== 'active') continue;
    for (const o of q.objectives) {
      if ((o.type === 'extract' || o.type === 'use') && o.item)
        if (objectiveProgress(profile, q, o) < objectiveGoal(o)) out.add(o.item);
    }
  }
  return out;
}

/**
 * Settles a pouch after a raid or a finished quest: what active quests still need stays,
 * banked (it survives deaths till it's used); the rest is gone, handed to the vendor.
 */
export function settlePouch(profile: Profile, quests: Iterable<QuestDef>, gear: Gear): void {
  const needed = neededItems(profile, quests);
  const kept = new Map<string, number>();
  for (const s of gear.quest ?? [])
    if (needed.has(s.item)) kept.set(s.item, (kept.get(s.item) ?? 0) + s.count);
  const out: QuestStack[] = [...kept].map(([item, count]) => ({ item, count, banked: true }));
  if (out.length) gear.quest = out;
  else delete gear.quest;
}

/** How many of an objective's items the stash has that could be handed over. */
export function handOverCount(profile: Profile, o: HandOverObjective): number {
  return stashCount(profile, (item) => item.item === o.item, !!o.foundInRaid);
}

/** Whether a gun is built as an objective wants: its parts fitted, its points in bounds. */
export function builtAsAsked(items: ItemDb, o: BuildObjective, gun: Item): boolean {
  if (gun.item !== o.item) return false;
  const fitted = new Set(Object.values(gun.attachments ?? {}).filter(Boolean));
  if (!(o.attachments ?? []).every((a) => fitted.has(a))) return false;
  const bounds = Object.entries(o.stats ?? {});
  if (!bounds.length) return true;
  const points = weaponStats(items, gun as WeaponState, createWeaponStats()).points;
  return bounds.every(([s, b]) => {
    const v = Math.round(points[s as keyof typeof points]);
    return (b?.min === undefined || v >= b.min) && (b?.max === undefined || v <= b.max);
  });
}

/** How many guns in the stash a build objective would take. */
export function buildCount(profile: Profile, items: ItemDb, o: BuildObjective): number {
  return findInStash(profile, (i) => builtAsAsked(items, o, i)).length;
}

/**
 * Does a between-raids objective from the stash or balance: hands over as many items as
 * it still needs (or as there are; plain ones only, found ones if it wants those), pays
 * money, or turns in a gun built to spec (taken whole, with its parts). Progress goes up.
 * Returns why it can't be, or null.
 */
export function handOver(
  profile: Profile,
  quest: QuestDef,
  objective: string,
  items?: ItemDb,
): string | null {
  const o = quest.objectives.find((x) => x.id === objective);
  if (!o || (o.type !== 'handOver' && o.type !== 'pay' && o.type !== 'build'))
    return 'that quest has no such hand-over';
  const s = profile.quests[quest.id];
  if (s?.status !== 'active') return "you haven't got that quest";
  if (!stepOpen(profile, quest, o)) return 'finish the steps before it first';
  const need = objectiveGoal(o) - objectiveProgress(profile, quest, o);
  if (need <= 0) return "that's handed over already";
  if (o.type === 'pay') {
    if (profile.money < o.amount) return `that costs ${money(o.amount)}`;
    profile.money -= o.amount;
    s.progress[o.id] = 1;
    return null;
  }
  if (o.type === 'build') {
    if (!items) return 'no items to check the gun against';
    if (!takeOneFromStash(profile, (i) => builtAsAsked(items, o, i)))
      return 'there is no gun built like that in your stash';
    s.progress[o.id] = 1;
    return null;
  }
  const given = takeFromStash(profile, (item) => item.item === o.item, need, !!o.foundInRaid);
  if (!given) return 'there are none in your stash';
  s.progress[o.id] = (s.progress[o.id] ?? 0) + given;
  return null;
}

/**
 * Notes every vendor's level as reached (standing.level), so a level once reached stays
 * when reputation falls. Called whenever standing changes.
 */
export function noteLevels(profile: Profile, vendors: ReadonlyMap<string, VendorDef>): void {
  for (const [id, standing] of Object.entries(profile.vendors)) {
    const def = vendors.get(id);
    if (!def) continue;
    const level = vendorLevel(def, standing);
    if (level > (standing.level ?? 1)) standing.level = level;
  }
}

/**
 * Finishes a quest with every objective done: its reward items go into the stash, page
 * `page` first, its money into the balance, its XP to the PMC level, its reputation to its
 * vendor, and its rep loss from the others (levels reached stay). All or none: with no
 * room in the stash nothing changes. Returns why it can't be, or null.
 */
export function completeQuest(
  profile: Profile,
  items: ItemDb,
  quest: QuestDef,
  page = 0,
  vendors?: ReadonlyMap<string, VendorDef>,
  /** Every quest, to settle the pouch after (what's no longer needed goes). */
  all?: Iterable<QuestDef>,
): string | null {
  const status = questStatus(profile, quest);
  if (status === 'done') return 'that quest is done already';
  if (status !== 'ready') return "that quest isn't finished yet";
  if (!addToStash(profile, items, quest.rewards.items, page, newStashItem))
    return 'there is no room in your stash for the rewards';
  profile.money = Math.min(PROFILE.maxMoney, profile.money + quest.rewards.money);
  profile.xp += quest.rewards.xp;
  if (vendors) noteLevels(profile, vendors);
  if (quest.rewards.rep > 0) {
    const was = profile.vendors[quest.vendor] ?? { rep: 0, spent: 0 };
    profile.vendors[quest.vendor] = { ...was, rep: was.rep + quest.rewards.rep };
  }
  for (const l of quest.rewards.repLoss ?? []) {
    const was = profile.vendors[l.vendor] ?? { rep: 0, spent: 0 };
    profile.vendors[l.vendor] = { ...was, rep: Math.max(0, was.rep - l.rep) };
  }
  if (vendors) noteLevels(profile, vendors);
  profile.quests[quest.id] = { status: 'done' };
  if (all) settlePouch(profile, all, profile.gear);
  return null;
}

/**
 * An active quest's raid objectives this raid can count: unfinished, in an open step, on
 * this map (or any map, for eliminate without one). Worked out before anything counts,
 * so a step finished in a raid opens the next for the raid after.
 */
function raidOpen(profile: Profile, quests: Iterable<QuestDef>, map: string) {
  const out: { quest: QuestDef; o: RaidObjective }[] = [];
  for (const quest of quests) {
    if (profile.quests[quest.id]?.status !== 'active') continue;
    for (const o of quest.objectives) {
      if (!isRaidObjective(o)) continue;
      const on = objectiveMap(o);
      if (on !== undefined && on !== map) continue;
      if (objectiveProgress(profile, quest, o) >= objectiveGoal(o)) continue;
      if (!stepOpen(profile, quest, o)) continue;
      out.push({ quest, o });
    }
  }
  return out;
}

/**
 * What a player's active quests want in a raid on a map: the markers still to
 * investigate, the quest items still to get out with, the spots to use and the zones to
 * watch. Only for active quests, so a quest item spawns only for a player who has its quest.
 */
export function raidObjectives(
  profile: Profile,
  quests: Iterable<QuestDef>,
  map: string,
): RaidObjectives {
  const out: RaidObjectives = { investigate: [], extract: [] };
  const use: NonNullable<RaidObjectives['use']> = [];
  const zones: NonNullable<RaidObjectives['zones']> = [];
  for (const { o } of raidOpen(profile, quests, map)) {
    if (o.type === 'investigate') out.investigate.push(o.marker);
    // An item already in the pouch (banked) isn't put out again.
    else if (o.type === 'extract') {
      if (!pouchCount(profile.gear, o.item)) out.extract.push({ item: o.item, spots: o.spots });
    } else if (o.type === 'use')
      use.push({
        marker: o.marker,
        action: o.action,
        seconds: o.seconds,
        ...(o.item ? { item: o.item, count: o.count ?? 1 } : {}),
        ...(o.within !== undefined ? { within: o.within } : {}),
      });
    else if (o.type === 'discover') zones.push(o.where);
    if (o.conditions?.zone && o.conditions.map === map) zones.push(o.conditions.zone);
  }
  if (use.length) out.use = use;
  if (zones.length) out.zones = zones;
  return out;
}

/** What a raid's result says, for judging. */
export interface RaidFacts {
  how: 'extracted' | 'mia' | 'killed';
  /** Quest markers investigated or used, by path id. */
  investigated: readonly string[];
  /** The sim's record of the player's raid; missing from older clients. */
  record?: QuestRecord;
}

/** An objective a raid finished. */
export interface RaidProgress {
  quest: QuestDef;
  objective: QuestObjective;
}

type Factions = ReadonlyMap<string, Pick<EnemyDef, 'faction'>>;

/** The faction a real player counts as. */
const PLAYER_FACTION: Faction = 'pmc';

/**
 * Whether a kill is of one of the targets (enemy type ids or factions); none is anyone. A
 * real player is a PMC; one of the killer's own party is never a target.
 */
export function isTarget(
  kill: KillFact,
  targets: readonly string[] | undefined,
  enemies?: Factions,
): boolean {
  if (!kill.enemy && !kill.player) return false;
  if (!targets?.length) return true;
  if (!kill.enemy) return targets.includes(PLAYER_FACTION);
  const faction = enemies?.get(kill.enemy)?.faction;
  return targets.includes(kill.enemy) || (!!faction && targets.includes(faction));
}

/** The strongest magnification among these parts' optics (1 with none). */
export function bestZoom(items: ItemDb, parts: readonly string[]): number {
  let z = 1;
  for (const id of parts) {
    const d = items.get(id);
    if (d?.type === 'attachment' && d.optic) z = Math.max(z, d.optic.zoom, d.optic.alt?.zoom ?? 1);
  }
  return z;
}

/** The best body armor level among worn items: armor or an armored rig (0 with none). */
export function bodyArmorLevel(items: ItemDb, worn: readonly string[]): number {
  let n = 0;
  for (const id of worn) {
    const d = items.get(id);
    if (d?.type === 'armor' && d.slot !== 'helmet') n = Math.max(n, d.level);
    else if (d?.type === 'container' && d.armor) n = Math.max(n, d.armor.level);
  }
  return n;
}

/** Whether a snapshot meets the wearing, armor level and status conditions. */
function snapshotMeets(
  items: ItemDb,
  s: Snapshot | undefined,
  c: QuestConditions | undefined,
): boolean {
  if (!c?.wearing && !c?.status && c?.armorLevel === undefined) return true;
  if (!s) return false;
  return (
    (c.wearing ?? []).every((w) => s.worn.includes(w)) &&
    (c.armorLevel === undefined || bodyArmorLevel(items, s.worn) >= c.armorLevel) &&
    (c.status ?? []).every((x) => s.status.includes(x))
  );
}

/** Whether a kill meets every condition, on a raid on `map`. */
export function killMeets(
  items: ItemDb,
  kill: KillFact,
  c: QuestConditions | undefined,
  map: string,
): boolean {
  if (!c) return true;
  if (c.map && c.map !== map) return false;
  if (c.zone && !kill.zones.includes(zoneKey(c.zone))) return false;
  if (c.weapons && (!kill.weapon || !c.weapons.includes(kill.weapon))) return false;
  if (c.attachments && !c.attachments.every((a) => kill.attachments.includes(a))) return false;
  if (c.zoom !== undefined && bestZoom(items, kill.attachments) < c.zoom) return false;
  if (c.distance?.min !== undefined && kill.distance < c.distance.min) return false;
  if (c.distance?.max !== undefined && kill.distance > c.distance.max) return false;
  if (c.hit && (!kill.hit || !c.hit.includes(kill.hit))) return false;
  return snapshotMeets(items, kill, c);
}

/** The found-in-raid value of what a player brings out (settled gear: `found` set). */
export function foundValue(items: ItemDb, gear: Gear): number {
  let n = 0;
  for (const i of gearItems(gear)) {
    const visit = (item: Item): void => {
      n += (items.get(item.item)?.value ?? 0) * foundCount(item);
      for (const g of item.grid?.items ?? []) visit(g.item);
    };
    visit(i);
  }
  return n;
}

/** How much a raid counts toward an objective, before its modifiers. */
function raidCount(
  o: RaidObjective,
  facts: RaidFacts,
  map: string,
  brought: readonly string[],
  kept: Gear,
  items: ItemDb,
  enemies?: Factions,
): number {
  const rec = facts.record;
  switch (o.type) {
    case 'investigate':
    case 'use': {
      if (!facts.investigated.includes(o.marker)) return 0;
      const used = rec?.used.find((u) => u.marker === o.marker);
      return snapshotMeets(items, used, o.conditions) ? 1 : 0;
    }
    case 'extract':
      // Got out with it: a banked one is kept on a death too, but that's not getting out.
      return facts.how === 'extracted' && brought.includes(o.item) ? 1 : 0;
    case 'discover': {
      const key = zoneKey(o.where);
      const entered = rec?.zones.find((z) => z.key === key);
      return entered && snapshotMeets(items, entered, o.conditions) ? 1 : 0;
    }
    case 'eliminate':
      return (rec?.kills ?? []).filter(
        (k) => isTarget(k, o.targets, enemies) && killMeets(items, k, o.conditions, map),
      ).length;
    case 'survive': {
      if (facts.how !== 'extracted' || !rec?.exit) return 0;
      if (o.exits && !o.exits.includes(rec.exit.at)) return 0;
      if (o.foundValue && foundValue(items, kept) < o.foundValue) return 0;
      return snapshotMeets(items, rec.exit, o.conditions) ? 1 : 0;
    }
  }
}

/**
 * Counts a raid's result towards the player's quests, in place. Each open raid objective
 * gets what this raid did, under its modifiers: `survive` counts only if they got out;
 * `noKills` spoils the raid's count with a kill of those; `oneRaid` needs the whole count
 * in this raid, else it goes back to 0. Then the quest pouch is settled (settlePouch):
 * what active quests still need is banked, the rest goes. Quests can't change during a
 * raid, so the ones active now were active when it started. Returns the objectives it
 * finished.
 */
export function raidProgress(
  profile: Profile,
  quests: Iterable<QuestDef>,
  items: ItemDb,
  map: string,
  facts: RaidFacts,
  kept: Gear,
  enemies?: Factions,
): RaidProgress[] {
  const brought = (kept.quest ?? []).map((s) => s.item);
  const all = [...quests];
  const out: RaidProgress[] = [];
  const kills = facts.record?.kills ?? [];
  for (const { quest, o } of raidOpen(profile, all, map)) {
    const s = profile.quests[quest.id];
    if (s?.status !== 'active') continue;
    let n = raidCount(o, facts, map, brought, kept, items, enemies);
    if (o.survive && facts.how !== 'extracted') n = 0;
    if (o.noKills && kills.some((k) => isTarget(k, o.noKills, enemies))) n = 0;
    const goal = objectiveGoal(o);
    const before = s.progress[o.id] ?? 0;
    const after =
      o.type === 'eliminate' && o.oneRaid ? (n >= goal ? goal : 0) : Math.min(goal, before + n);
    if (after === before) continue;
    if (after) s.progress[o.id] = after;
    else delete s.progress[o.id];
    if (after >= goal) out.push({ quest, objective: o });
  }
  // What's still needed is banked; the rest goes to the vendor.
  settlePouch(profile, all, kept);
  return out;
}

/** Whether two profiles' quests are the same: only the server's quest routes change them. */
export function sameQuests(a: Profile, b: Profile): boolean {
  return JSON.stringify(sortKeys(a.quests)) === JSON.stringify(sortKeys(b.quests));
}

/** Whether two profiles stand the same with every vendor (only the server changes it). */
export function sameStanding(a: Profile, b: Profile): boolean {
  return JSON.stringify(sortKeys(a.vendors)) === JSON.stringify(sortKeys(b.vendors));
}

function sortKeys(v: unknown): unknown {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return v;
  return Object.fromEntries(
    Object.entries(v as Record<string, unknown>)
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([k, x]) => [k, sortKeys(x)]),
  );
}
