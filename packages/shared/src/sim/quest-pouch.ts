import type { ItemDb } from '../content/items';
import type { Gear } from './gear';

/*
 * The quest pouch (features/vendors-and-quests.md → Quest items): a player's quest items,
 * apart from every grid. A quest item picked up in a raid goes here and can't be moved
 * out, dropped, sold or vaulted. Once the player gets out with one a quest still needs,
 * it's banked: it stays through any number of deaths until it's used. Items a quest gives
 * when it's accepted are banked from the start. A list rather than a grid, so it never
 * competes for space. No rendering here.
 */

/** Quest items of one kind in the pouch. */
export interface QuestStack {
  item: string;
  count: number;
  /** Kept on death: got out with, or given by a vendor. */
  banked?: true;
}

/** Most kinds of quest item a pouch holds (a sanity limit for results). */
export const MAX_POUCH = 50;

/** Whether an item is a quest item (it goes in the pouch, never a grid). */
export function isQuestItem(items: ItemDb, item: string): boolean {
  return items.get(item)?.type === 'quest';
}

/** How many of an item the pouch holds. */
export function pouchCount(gear: Gear, item: string): number {
  let n = 0;
  for (const s of gear.quest ?? []) if (s.item === item) n += s.count;
  return n;
}

/** Puts quest items in the pouch, with what's there of the same kind and banked state. */
export function pouchAdd(gear: Gear, item: string, count: number, banked = false): void {
  const pouch = (gear.quest ??= []);
  const same = pouch.find((s) => s.item === item && !!s.banked === banked);
  if (same) same.count += count;
  else pouch.push(banked ? { item, count, banked: true } : { item, count });
}

/** Takes up to `count` of an item out of the pouch, unbanked first; returns how many. */
export function pouchTake(gear: Gear, item: string, count: number): number {
  const pouch = gear.quest;
  if (!pouch) return 0;
  let need = count;
  const order = [...pouch].sort((a, b) => Number(!!a.banked) - Number(!!b.banked));
  for (const s of order) {
    if (s.item !== item || need <= 0) continue;
    const n = Math.min(need, s.count);
    s.count -= n;
    need -= n;
  }
  gear.quest = pouch.filter((s) => s.count > 0);
  return count - need;
}

/** The pouch kept after a death: only what's banked. */
export function bankedOnly(gear: Gear): QuestStack[] {
  return (gear.quest ?? []).filter((s) => s.banked).map((s) => ({ ...s }));
}

/**
 * Trims a raid result's pouch to what the raid could have: as many of each kind as went in
 * (`before`, the pouch as it went in), plus, if they got out, what the raid spawned for
 * them (`spawned`, one per entry). A death brings nothing new out. In place.
 */
export function limitPouch(
  kept: Gear,
  before: Gear,
  spawned: readonly string[],
  survived: boolean,
): void {
  const allowed = new Map<string, number>();
  for (const s of before.quest ?? []) allowed.set(s.item, (allowed.get(s.item) ?? 0) + s.count);
  if (survived) for (const id of spawned) allowed.set(id, (allowed.get(id) ?? 0) + 1);
  const out: QuestStack[] = [];
  for (const s of kept.quest ?? []) {
    const left = allowed.get(s.item) ?? 0;
    const n = Math.min(left, s.count);
    if (n <= 0) continue;
    allowed.set(s.item, left - n);
    out.push({ ...s, count: n });
  }
  kept.quest = out;
}
