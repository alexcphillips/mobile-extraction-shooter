import { TICK_SECONDS } from '../tick';
import type { Grid, Item } from '../inventory/grid';
import type { InventoryAction, Owner } from './looting';
import type { Character, SimState } from './state';
import { touchLoot } from './touched';

/*
 * Searching (2026-11-06, the user's call, as Tarkov does): what's in a container, or in a
 * body's pockets, rig and backpack, shows one item at a time while it's open, top left
 * first, SEARCH.perItem each. What a body wears shows at once (it can be seen). Each
 * player searches for themselves, and it carries on where it stopped when opened again.
 * What a player puts in is known to them and to nobody else; what's been found stays found
 * as it's moved round (keepSearches).
 * Until shown, an item can't be taken, swapped or dropped on (looting.ts).
 *
 * Only in a raid that keeps searches (RaidState.searches, set by startRaid): the stash,
 * tests and raids saved before it show everything at once.
 */

export const SEARCH = {
  /** Seconds to search out one item. */
  perItem: 0.45,
} as const;

/** What's open to search, as a key: "c:<container id>" or "b:<body's entity id>". */
export function searchKey(owner: Owner): string | null {
  if (owner.kind === 'container') return `c:${owner.id}`;
  if (owner.kind === 'body') return `b:${owner.id}`;
  return null;
}

/** The owner a key names, or null for a key that isn't one. */
export function ownerOfKey(key: string): Owner | null {
  if (key.startsWith('c:')) return { kind: 'container', id: key.slice(2) };
  if (key.startsWith('b:')) {
    const id = Number(key.slice(2));
    return Number.isInteger(id) ? { kind: 'body', id } : null;
  }
  return null;
}

/** Where an item is in a search's order: its grid's place in the order, then row, then column. */
type Pos = [grid: number, y: number, x: number];

/** One player's search of one thing: time toward the next item, and where the found ones are. */
export interface Search {
  t: number;
  found: Pos[];
}

const before = (a: Pos, b: Pos): number => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];

/**
 * The grids an owner's search goes through, by their place in the order: a container's one,
 * or a body's pockets, rig and backpack (a place kept for each even when it has none).
 */
function searchedGrids(state: SimState, owner: Owner): (Grid | null)[] {
  if (owner.kind === 'container') {
    const l = state.loot.find((x) => x.id === owner.id);
    return l ? [l.grid] : [];
  }
  if (owner.kind !== 'body') return [];
  const e = state.entities.find((x) => x.id === owner.id);
  if (!e) return [];
  const g = e.gear;
  return [g.pockets, g.rig?.grid ?? null, g.backpack?.grid ?? null];
}

/** An owner's items with their places, in the order a search finds them. */
function searchOrder(state: SimState, owner: Owner): { pos: Pos; item: Item }[] {
  const out: { pos: Pos; item: Item }[] = [];
  searchedGrids(state, owner).forEach((grid, i) => {
    for (const g of grid?.items ?? []) out.push({ pos: [i, g.y, g.x], item: g.item });
  });
  return out.sort((a, b) => before(a.pos, b.pos));
}

const isFound = (s: Search | undefined, pos: Pos): boolean =>
  !!s?.found.some((p) => before(p, pos) === 0);

/**
 * What c has found so far in an owner's grids, or null when nothing is hidden from them
 * (searching is off, or it's not a container or a body).
 */
export function revealed(
  state: SimState,
  c: Character,
  owner: Owner,
): { shown: ReadonlySet<Item>; found: number; total: number } | null {
  const key = searchKey(owner);
  const searches = state.raid?.searches;
  if (!key || !searches) return null;
  const s = searches[`${c.id}|${key}`];
  const order = searchOrder(state, owner);
  const shown = new Set<Item>();
  for (const o of order) if (isFound(s, o.pos)) shown.add(o.item);
  return { shown, found: shown.size, total: order.length };
}

/** Whether c can see an item in an owner's grid (always, where nothing is searched). */
export function isRevealed(state: SimState, c: Character, owner: Owner, item: Item): boolean {
  const r = revealed(state, c, owner);
  return !r || r.shown.has(item);
}

/**
 * One tick of searching what c has open (a key, or null), which the caller has checked is
 * in reach: every SEARCH.perItem, the first item not found yet.
 */
export function searchTick(state: SimState, c: Character, key: string | null): void {
  const searches = state.raid?.searches;
  if (!key || !searches || c.ai || c.health.dead) return;
  const owner = ownerOfKey(key);
  if (!owner) return;
  const at = `${c.id}|${key}`;
  const s = (searches[at] ??= { t: 0, found: [] });
  const next = searchOrder(state, owner).find((o) => !isFound(s, o.pos));
  // Nothing left to find: no time banked for what's put in later.
  if (!next) {
    s.t = 0;
    return;
  }
  s.t += TICK_SECONDS;
  if (s.t + 1e-9 < SEARCH.perItem) return;
  s.t -= SEARCH.perItem;
  s.found.push(next.pos);
  // The searcher's view of it changes: the item replaces its stand-in (net/view.ts).
  if (owner.kind === 'container') touchLoot(state, owner.id);
}

/** The containers and bodies an inventory action names, anywhere in it, as search keys. */
function keysIn(v: unknown, out = new Set<string>()): Set<string> {
  if (typeof v !== 'object' || v === null) return out;
  const { kind } = v as Partial<Owner>;
  const key = kind === 'container' || kind === 'body' ? searchKey(v as Owner) : null;
  if (key) out.add(key);
  else for (const inner of Object.values(v)) keysIn(inner, out);
  return out;
}

/**
 * Runs an inventory action of c's, keeping everyone's searches of what it touches in step:
 * what each player had found stays found wherever in there it ends up, and what c put in
 * (from its own gear, a bag and all that's in it, the ground...) is found for c alone.
 */
export function keepSearches(
  state: SimState,
  c: Character,
  action: InventoryAction,
  run: () => boolean,
): boolean {
  const searches = state.raid?.searches;
  const keys = searches ? [...keysIn(action)] : [];
  if (!searches || !keys.length) return run();
  const contents = () => keys.map((key) => searchOrder(state, ownerOfKey(key)!));
  const all = contents();
  // By player: everything they had found.
  const known = new Map<string, Set<Item>>();
  if (!c.ai) known.set(String(c.id), new Set());
  for (const at in searches) {
    const bar = at.indexOf('|');
    const place = keys.indexOf(at.slice(bar + 1));
    if (place < 0) continue;
    const who = at.slice(0, bar);
    const set = known.get(who) ?? new Set();
    known.set(who, set);
    for (const o of all[place]!) if (isFound(searches[at], o.pos)) set.add(o.item);
  }
  // What c hadn't found, and how many: anything else there afterwards, c put there (or
  // added to, if it's a stack that grew).
  const mine = known.get(String(c.id));
  const hidden = new Map<Item, number>();
  for (const o of all.flat()) if (!mine?.has(o.item)) hidden.set(o.item, o.item.count);
  const ok = run();
  contents().forEach((order, place) => {
    for (const [who, items] of known) {
      const found = order.filter(
        ({ item }) =>
          items.has(item) ||
          (items === mine && !(hidden.has(item) && item.count <= hidden.get(item)!)),
      );
      const at = `${who}|${keys[place]!}`;
      if (found.length || searches[at])
        (searches[at] ??= { t: 0, found: [] }).found = found.map((o) => o.pos);
    }
  });
  return ok;
}
