/*
 * Who may watch whom in a raid (docs/coop.md, Phase 7). A watcher is sent one player's view
 * and nothing else, so the only thing to decide is whose: never a view that could reach
 * someone on another side of that raid. The raid's room asks here with what it alone knows:
 * who was matched to it, in which group, and who is out. The API has already checked that a
 * watcher from the menu is the target's friend.
 */

/** A request to watch, as the API passes it to the room. */
export interface WatchAsk {
  /** The account that wants to watch. */
  watcher: string;
  /** The accounts in the watcher's party now, if any (the watcher may be among them). */
  party: readonly string[];
  /** The account to watch; null for whoever is left of the watcher's own group. */
  target: string | null;
}

/** A watcher's place: whose view they get, and whether they were in that player's group. */
export interface WatchSeat {
  target: string;
  /** In the target's group in this raid: may swap between its living players. */
  mate: boolean;
}

/**
 * Why not: the watcher is still playing in this raid; the watcher or one of their party is,
 * or was, on another side of it; the target was never in it; no one is left to watch.
 */
export type WatchRefusal = 'in-raid' | 'other-side' | 'not-there' | 'ended';

/** The accounts of a group still in the raid, in the order they were matched. */
export function watchable(
  members: Readonly<Record<string, string>>,
  out: (account: string) => boolean,
  group: string,
): string[] {
  return Object.keys(members).filter((a) => members[a] === group && !out(a));
}

/**
 * The seat a watcher gets, or why none. `members` is each account matched to the raid with
 * its group; `out` says whether one is out of it (dead, extracted, missing).
 */
export function watchSeat(
  members: Readonly<Record<string, string>>,
  out: (account: string) => boolean,
  ask: WatchAsk,
): WatchSeat | WatchRefusal {
  const own = members[ask.watcher];
  // Alive in it: a second screen on anyone's view is help no other player has.
  if (own !== undefined && !out(ask.watcher)) return 'in-raid';
  const group = ask.target === null ? own : members[ask.target];
  if (group === undefined) return 'not-there';
  // Out of the raid or never in it, a view of another side is still worth telling that side.
  for (const a of [ask.watcher, ...ask.party]) {
    const theirs = members[a];
    if (theirs !== undefined && theirs !== group) return 'other-side';
  }
  const mate = own === group;
  if (ask.target !== null && !out(ask.target)) return { target: ask.target, mate };
  // The one asked for is out: a mate watches whoever of the group is left.
  const next = mate ? watchable(members, out, group)[0] : undefined;
  return next === undefined ? 'ended' : { target: next, mate };
}

/** Whether a seated watcher may change to `to`: only a mate, and only to a living one of the group. */
export function maySwap(
  members: Readonly<Record<string, string>>,
  out: (account: string) => boolean,
  seat: WatchSeat,
  to: string,
): boolean {
  return seat.mate && members[to] !== undefined && members[to] === members[seat.target] && !out(to);
}
