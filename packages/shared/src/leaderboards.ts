/**
 * Leaderboards (features/leaderboards.md): the contract between the server's ranks and the
 * Rankings page, and the boards that ship. A board is defined here, not in content/: each
 * one needs its own scoring on the server (server/src/leaderboards.ts), so a board without
 * code behind it can't exist.
 */

/** How a board's value is shown: `$12,500`, `2.41`, `37`, `62%`. */
export type BoardFormat = 'money' | 'ratio' | 'count' | 'percent';

export interface BoardDef {
  id: string;
  /** The tab or chip, sentence case: "Player kills". */
  title: string;
  /** One muted line under the board saying what's counted. */
  about: string;
  format: BoardFormat;
  /**
   * Raids played in the period before you're listed (a ratio or percent board), so one lucky
   * raid can't top it. 0 for boards a single raid can't skew.
   */
  minRaids: number;
  /**
   * Ranked as things stand now, not over a period (money: what you have, not what you
   * earned): the period chips don't show and the server ignores the period.
   */
  now?: true;
  /** Split by tabs the server names (BoardResponse.tabs), each its own ranking. */
  tabbed?: true;
}

/** One of a tabbed board's tabs: the boss board's "All bosses", then each boss. */
export interface BoardTab {
  id: string;
  title: string;
}

/** A tabbed board's first tab: every tab's count together. */
export const BOARD_TAB_ALL = 'all';

/** The periods a board is ranked over. No "this wipe": prod is never wiped. */
export type BoardPeriod = 'all' | 'month' | 'week';
/** Everyone, or you and your friends. */
export type BoardScope = 'everyone' | 'friends';

export interface BoardRow {
  /** 1-based; tied values share a rank and the next rank skips (1, 2, 2, 4). */
  rank: number;
  accountId: string;
  username: string;
  value: number;
  /** Raids played in the period (all time, for a board ranked now), shown as the row's meta. */
  raids: number;
}

/** Where you stand on a board: ranked, or not yet listed for want of raids. */
export type BoardYou =
  { listed: true; row: BoardRow } | { listed: false; raids: number; minRaids: number };

/** One board, period and scope, as the page asks for it. */
export interface BoardResponse {
  board: string;
  /** The period ranked over: always 'all' for a board ranked as things stand now. */
  period: BoardPeriod;
  scope: BoardScope;
  /** A tabbed board's tabs, in order, and the one shown. */
  tabs?: BoardTab[];
  tab?: string;
  /** The top rows, best first (at most BOARD_TOP). Empty: nobody is on it yet. */
  rows: BoardRow[];
  /** How many are listed in all, for "#412 of 1,980". */
  listed: number;
  you: BoardYou;
  /** When the ranks were last worked out (ms since 1970); ranks update as raids end. */
  updated: number;
}

/**
 * Where you stand on every board at once, for the boards list (one call, not one per board):
 * a tabbed board by its first tab. A board missing from `ranks` has no one on it yet.
 */
export interface MyRanksResponse {
  period: BoardPeriod;
  scope: BoardScope;
  ranks: Record<string, BoardYou>;
}

/** How many rows a board sends: enough to fill a PC panel, little enough to read. */
export const BOARD_TOP = 50;

/**
 * The boards that ship, in the boards list's order (the user's call, 2026-12-15). Each one's
 * scoring is the server's (server/src/leaderboards.ts), keyed by id.
 */
export const BOARDS: readonly BoardDef[] = [
  {
    id: 'kills',
    title: 'Player kills',
    about: 'Players killed, your own party not counted',
    format: 'count',
    minRaids: 0,
  },
  {
    id: 'money',
    title: 'Money',
    about: 'Money, stash and gear, at what vendors pay',
    format: 'money',
    minRaids: 1,
    now: true,
  },
  {
    id: 'bosses',
    title: 'Boss kills',
    about: 'Bosses killed',
    format: 'count',
    minRaids: 0,
    tabbed: true,
  },
];

/**
 * When the period holding `now` began, in ms: 0 for all time, the first of the month, or
 * Monday of the week, at midnight UTC. Must match the migration's trigger
 * (server/migrations/0014_board_stats.sql), which files each raid under these.
 */
export function periodStart(period: BoardPeriod, now: number): number {
  if (period === 'all') return 0;
  const d = new Date(now);
  if (period === 'month') return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1);
  const day = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  return day - ((d.getUTCDay() + 6) % 7) * 86_400_000;
}

export const BOARD_PERIODS: readonly BoardPeriod[] = ['all', 'month', 'week'];
export const BOARD_SCOPES: readonly BoardScope[] = ['everyone', 'friends'];
