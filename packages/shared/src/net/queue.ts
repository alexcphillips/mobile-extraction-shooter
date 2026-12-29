/*
 * Matchmaking (docs/coop.md C18): a queue per region and raid. Players wait in groups (a
 * party, or one player alone); a raid starts with whoever is waiting once the first of
 * them has waited QUEUE.waitMs, or at once when it's full. A group goes in whole, at a
 * spawn of its own, so a raid holds no more groups than its map has player spawns, and no
 * more players than the raid server's budget allows (QUEUE.mostPlayers). The AI fills the
 * rest: PMC squads take the spawns no player is at (sim/squads.ts).
 *
 * This is the queue's rule, kept apart from its Durable Object (packages/raid) so it can be
 * tested alone.
 */

export const QUEUE = {
  /** How long the first player in the queue waits before a raid starts with whoever's there (ms). */
  waitMs: 14_000,
  /**
   * How long a party is held for its other members to queue (ms); then it goes as it is.
   * Shorter than waitMs, so a party still forming is let go before the raid it queued
   * for starts without it.
   */
  groupMs: 12_000,
  /** The most players in one raid: the raid server's budget (C10–C13 benchmarks). */
  mostPlayers: 10,
} as const;

/** A group waiting: who's in it so far, how many it should be, and since when (ms). */
export interface Waiting {
  group: string;
  accounts: string[];
  size: number;
  since: number;
}

/** A raid to start: the groups in it. */
export type Match = Waiting[];

/** Whether a group can go: all its members are here, or it has waited long enough for them. */
const ready = (w: Waiting, now: number): boolean =>
  w.accounts.length >= w.size || now - w.since >= QUEUE.groupMs;

/**
 * The raids to start now from those waiting (oldest first), and when to look again (ms,
 * or null with no one waiting). A raid starts once it's full, or once its oldest group has
 * waited waitMs (QUEUE.waitMs, or less on the dev server). Groups that don't fit wait for
 * the next.
 */
export function matchQueue(
  waiting: readonly Waiting[],
  spawns: number,
  now: number,
  waitMs: number = QUEUE.waitMs,
): { matches: Match[]; next: number | null } {
  const most = Math.max(1, Math.min(spawns, QUEUE.mostPlayers));
  const left = [...waiting].sort((a, b) => a.since - b.since);
  const matches: Match[] = [];
  for (;;) {
    const go = left.filter((w) => ready(w, now));
    if (!go.length) break;
    const match: Match = [];
    let players = 0;
    for (const w of go) {
      if (match.length >= most) break;
      const n = Math.min(w.accounts.length, QUEUE.mostPlayers);
      if (players + n > QUEUE.mostPlayers) continue;
      match.push(w);
      players += n;
    }
    const full = match.length >= most || players >= QUEUE.mostPlayers;
    const due = now - match[0]!.since >= waitMs;
    if (!full && !due) break;
    matches.push(match);
    for (const w of match) left.splice(left.indexOf(w), 1);
  }
  let next: number | null = null;
  for (const w of left) {
    const t = Math.min(
      w.since + waitMs,
      w.accounts.length < w.size ? w.since + QUEUE.groupMs : Infinity,
    );
    if (t > now && (next === null || t < next)) next = t;
  }
  // Someone left over who could go now but didn't fill a raid: look again when they're due.
  if (left.length && next === null) next = now + waitMs;
  return { matches, next };
}

/**
 * What the queue sends a player: how many are waiting, then the room their raid is in, or
 * that someone in their party left the queue, which takes the whole party out.
 */
export type FromQueue =
  | { t: 'waiting'; players: number }
  | { t: 'match'; room: string }
  | { t: 'called-off' };

/** What a player sends the queue: leaving it (before a match), which calls the raid off for their whole group. */
export type ToQueue = { t: 'leave' };
