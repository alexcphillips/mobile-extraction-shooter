import { Hono } from 'hono';
import {
  BOARDS,
  BOARD_SCOPES,
  BOARD_TAB_ALL,
  BOARD_TOP,
  type BoardDef,
  type BoardResponse,
  type BoardRow,
  type BoardScope,
  type BoardTab,
  type BoardYou,
  guardsOf,
  type MyRanksResponse,
  type Profile,
} from '@mes/shared';
import type { AppEnv } from './auth';
import { loadEnemies, loadItems } from './content';
import { fail } from './errors';
import { TESTERS } from './testers';
import { profileWorth } from './worth';

/*
 * Leaderboards (features/leaderboards.md): ranks read from tables kept as raids end and
 * profiles change (migrations/0014_board_stats.sql), so a view never scans raids or parses
 * profiles. Each board's scoring is SQL giving one value per player, and who it lists; a
 * board in shared BOARDS without scoring here can't be asked for. Every board is over all
 * time: the tables' rows have period 'all' and starts 0 (migrations/0015_boards_all_time.sql).
 *
 * Binds: ?1 you, ?2 the enemy ids a board counts (JSON): the PMC kills board's AI PMCs, a
 * tabbed board's tab.
 */

/** A board's players: account_id, username, raids (for the row's meta) and v, the value. */
type Scoring = (def: BoardDef) => string;

const SCORING: Record<string, Scoring> = {
  // Players killed outside the party, plus AI PMCs (the user's call): an AI PMC fights like
  // one, so a kill that didn't count would look broken. enemy_kills holds every AI kill from
  // before, so past raids count too.
  kills: (def) => `SELECT * FROM (
      SELECT s.account_id, a.username, s.raids, s.kills + coalesce((
          SELECT sum(e.kills) FROM enemy_kills e
          WHERE e.account_id = s.account_id AND e.period = 'all'
            AND e.enemy IN (SELECT value FROM json_each(?2))
        ), 0) AS v
      FROM board_stats s JOIN accounts a ON a.id = s.account_id
      WHERE s.period = 'all' AND s.raids >= ${def.minRaids}
    ) WHERE v > 0`,
  // What you have now.
  money: (def) => `SELECT p.account_id, a.username, coalesce(s.raids, 0) AS raids, p.worth AS v
    FROM profiles p JOIN accounts a ON a.id = p.account_id
    LEFT JOIN board_stats s ON s.account_id = p.account_id AND s.period = 'all'
    WHERE p.worth IS NOT NULL AND coalesce(s.raids, 0) >= ${def.minRaids}`,
  bosses: (
    def,
  ) => `SELECT e.account_id, a.username, coalesce(s.raids, 0) AS raids, sum(e.kills) AS v
    FROM enemy_kills e JOIN accounts a ON a.id = e.account_id
    LEFT JOIN board_stats s ON s.account_id = e.account_id AND s.period = 'all'
    WHERE e.period = 'all' AND e.enemy IN (SELECT value FROM json_each(?2))
      AND coalesce(s.raids, 0) >= ${def.minRaids}
    GROUP BY e.account_id HAVING v > 0`,
};

/**
 * The boss board's tabs: every boss together, then each boss. A boss is an enemy of the boss
 * faction that isn't another's guards (the Captain's crew are his guards, not bosses).
 */
export function bossTabs(): BoardTab[] {
  const enemies = [...loadEnemies().values()];
  const guards = new Set(enemies.flatMap((e) => guardsOf(e).map((g) => g.enemy)));
  const bosses = enemies.filter((e) => e.faction === 'boss' && !guards.has(e.id));
  return [
    { id: BOARD_TAB_ALL, title: 'All bosses' },
    ...bosses.map((e) => ({ id: e.id, title: e.name })),
  ];
}

/** The AI PMCs: enemies of the pmc faction, counted with players as PMC kills. */
export const pmcEnemies = (): string[] =>
  [...loadEnemies().values()].filter((e) => e.faction === 'pmc').map((e) => e.id);

/** The enemy ids a tab counts. */
function tabEnemies(tabs: BoardTab[], tab: string): string[] {
  return tab === BOARD_TAB_ALL
    ? tabs.filter((t) => t.id !== BOARD_TAB_ALL).map((t) => t.id)
    : [tab];
}

/** You (?1) and your friends, accepted either way round. */
const CIRCLE = `SELECT ?1 UNION
  SELECT CASE WHEN f.from_account = ?1 THEN f.to_account ELSE f.from_account END
  FROM friends f WHERE f.accepted_at IS NOT NULL AND (f.from_account = ?1 OR f.to_account = ?1)`;

interface Ranked {
  account_id: string;
  username: string;
  raids: number;
  v: number;
  rank: number;
  n: number;
  listed: number;
}

/**
 * One board's rows for a scope: the top BOARD_TOP and yours, each with its rank
 * (ties share it: 1, 2, 2, 4) and how many are listed. Ties order by name. Tester accounts
 * (testers.ts) are never listed.
 */
function rankedSql(def: BoardDef, scoring: Scoring, scope: BoardScope): string {
  return `WITH b AS (
      SELECT * FROM (${scoring(def)}) WHERE account_id NOT IN ${TESTERS}
      ${scope === 'friends' ? `AND account_id IN (${CIRCLE})` : ''}
    ), r AS (
      SELECT *, RANK() OVER (ORDER BY v DESC) AS rank,
        ROW_NUMBER() OVER (ORDER BY v DESC, username COLLATE NOCASE) AS n,
        count(*) OVER () AS listed
      FROM b
    )
    SELECT * FROM r WHERE n <= ${BOARD_TOP} OR account_id = ?1 ORDER BY n`;
}

const toRow = (r: Ranked): BoardRow => ({
  rank: r.rank,
  accountId: r.account_id,
  username: r.username,
  value: r.v,
  raids: r.raids,
});

/** Where you stand on a board: your ranked row, or your raids against its minimum. */
async function youOn(
  db: D1Database,
  def: BoardDef,
  mine: Ranked | undefined,
  me: string,
): Promise<BoardYou> {
  if (mine) return { listed: true, row: toRow(mine) };
  const s = await db
    .prepare("SELECT raids FROM board_stats WHERE account_id = ? AND period = 'all'")
    .bind(me)
    .first<{ raids: number }>();
  return { listed: false, raids: s?.raids ?? 0, minRaids: def.minRaids };
}

/** The scope asked for, or why it's wrong. */
function view(q: Record<string, string>): { scope: BoardScope } | string {
  const scope = (q.scope ?? 'everyone') as BoardScope;
  if (!BOARD_SCOPES.includes(scope)) return `no scope "${scope}"`;
  return { scope };
}

/** How many stale worths one board view works out: enough to catch up, bounded per request. */
const FILL_WORTH = 100;

/**
 * Works out the worth of profiles a write left without one (a wipe, the market, the admin
 * board, or a write whose worth didn't change: the migration's trigger clears it), so the
 * money board never ranks a stale value. Only at the version read: a newer write sets its own.
 */
export async function fillWorth(db: D1Database, limit = FILL_WORTH): Promise<void> {
  const { results } = await db
    .prepare('SELECT account_id, version, data FROM profiles WHERE worth IS NULL LIMIT ?')
    .bind(limit)
    .all<{ account_id: string; version: number; data: string }>();
  if (!results.length) return;
  const items = loadItems();
  const sets = results.flatMap((r) => {
    let worth: number;
    try {
      worth = profileWorth(items, JSON.parse(r.data) as Profile);
    } catch {
      return []; // A broken profile stays off the board; the admin board shows it.
    }
    return [
      db
        .prepare('UPDATE profiles SET worth = ? WHERE account_id = ? AND version = ?')
        .bind(worth, r.account_id, r.version),
    ];
  });
  if (sets.length) await db.batch(sets);
}

interface Asked {
  def: BoardDef;
  scoring: Scoring;
  tabs?: BoardTab[];
  tab?: string;
  /** The enemy ids it counts, bound as ?2. */
  enemies?: string[];
}

/** A board's rows, ranked for you, after anything it needs brought up to date. */
async function rank(db: D1Database, a: Asked, scope: BoardScope, me: string) {
  if (a.def.id === 'money') await fillWorth(db);
  const binds: unknown[] = [me];
  // ?2 only where it's used: D1 refuses more binds than the SQL has.
  if (a.enemies) binds.push(JSON.stringify(a.enemies));
  const { results } = await db
    .prepare(rankedSql(a.def, a.scoring, scope))
    .bind(...binds)
    .all<Ranked>();
  const mine = results.find((r) => r.account_id === me);
  return { results, you: await youOn(db, a.def, mine, me) };
}

/** A board as asked, and its tab (the first by default). */
function ask(def: BoardDef, tab?: string): Asked | string {
  const scoring = SCORING[def.id]!;
  if (def.id === 'kills') return { def, scoring, enemies: pmcEnemies() };
  if (!def.tabbed) return { def, scoring };
  const tabs = bossTabs();
  const t = tab ?? BOARD_TAB_ALL;
  if (!tabs.some((x) => x.id === t)) return `no tab "${t}" on ${def.id}`;
  return { def, scoring, tabs, tab: t, enemies: tabEnemies(tabs, t) };
}

export const leaderboards = new Hono<AppEnv>();

/**
 * Your rank on every board (a tabbed board by its first tab), for the boards list, or why
 * you aren't listed. A board is left out only when no one is on it and you've played no raids.
 */
leaderboards.get('/', async (c) => {
  const v = view(c.req.query());
  if (typeof v === 'string') return fail(c, 'bad-request', v);
  const { scope } = v;
  const me = c.var.account;
  const ranks: Record<string, BoardYou> = {};
  for (const def of BOARDS) {
    if (!SCORING[def.id]) continue;
    const a = ask(def);
    if (typeof a === 'string') continue;
    const { results, you } = await rank(c.env.DB, a, scope, me);
    // Left out only when there's nothing to say: no one on it, and you haven't played.
    if (results.length === 0 && !you.listed && you.raids === 0) continue;
    ranks[def.id] = you;
  }
  return c.json<MyRanksResponse>({ scope, ranks });
});

/** One board (and tab): the top rows, how many are listed, and where you stand. */
leaderboards.get('/:board', async (c) => {
  const def = BOARDS.find((b) => b.id === c.req.param('board'));
  if (!def || !SCORING[def.id]) return fail(c, 'not-found', `no board "${c.req.param('board')}"`);
  const v = view(c.req.query());
  if (typeof v === 'string') return fail(c, 'bad-request', v);
  const a = ask(def, c.req.query('tab'));
  if (typeof a === 'string') return fail(c, 'bad-request', a);
  const { results, you } = await rank(c.env.DB, a, v.scope, c.var.account);
  return c.json<BoardResponse>({
    board: def.id,
    scope: v.scope,
    ...(a.tabs ? { tabs: a.tabs, tab: a.tab } : {}),
    rows: results.filter((r) => r.n <= BOARD_TOP).map(toRow),
    listed: results[0]?.listed ?? 0,
    you,
    updated: Date.now(),
  });
});
