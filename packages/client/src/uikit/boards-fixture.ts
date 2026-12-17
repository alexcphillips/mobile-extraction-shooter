import {
  BOARDS,
  type BoardDef,
  type BoardResponse,
  type BoardRow,
  type BoardScope,
  type BoardYou,
  type MyRanksResponse,
} from '@mes/shared';

/*
 * Made-up players on the boards that ship, for the leaderboards page on the proving page,
 * one case the page must show on each: you far down the list (pinned in the foot, Player
 * kills), you in the top rows (Money), and a tabbed board where
 * you're not on it (Boss kills), one of whose tabs has no one on it (Jug).
 */

/** The boards that ship, on made-up players. */
export const MOCK_BOARDS: readonly BoardDef[] = BOARDS;

export const MOCK_ME = 'me';

const NAMES = [
  'harbor_rat',
  'vex',
  'kilo-two',
  'saltwater',
  'mmmBread',
  'Osprey',
  'lowtide',
  'quietfox',
  'crane_op',
  'drydock',
  'ferrous',
  'nightshift',
  'Bollard',
  'gullwing',
  'riptide',
  'Marlinspike',
  'pierhead',
  'tarpit',
  'anchorman',
  'Sounding',
  'bilgepump',
  'Coxswain',
  'stevedore',
  'jetty',
];
const FRIENDS = new Set(['vex', 'saltwater', 'quietfox', 'Bollard', 'jetty']);

/** A board's top rows, best first, with ties sharing a rank (1, 2, 2, 4). */
function ranked(values: { id: string; name: string; value: number; raids: number }[]): BoardRow[] {
  values.sort((a, b) => b.value - a.value);
  const rows: BoardRow[] = [];
  values.forEach((v, i) => {
    const tie = i > 0 && values[i - 1]!.value === v.value;
    rows.push({
      rank: tie ? rows[i - 1]!.rank : i + 1,
      accountId: v.id,
      username: v.name,
      value: v.value,
      raids: v.raids,
    });
  });
  return rows;
}

const shape: Record<string, (i: number) => number> = {
  kills: (i) => Math.max(1, 212 - i * 9 - (i % 3)),
  money: (i) => Math.round(14_800_000 / (1 + i * 0.35) / 100) * 100,
  bosses: (i) => Math.max(1, 31 - i * 2),
};

const BOSS_TABS = [
  { id: 'all', title: 'All bosses' },
  { id: 'captain', title: 'The Captain' },
  { id: 'jug', title: 'Jug' },
];

export async function mockLoad(
  board: string,
  scope: BoardScope,
  tab?: string,
): Promise<BoardResponse> {
  await new Promise((r) => setTimeout(r, 150));
  const tabs = board === 'bosses' ? { tabs: BOSS_TABS, tab: tab ?? 'all' } : {};
  const base = { board, scope, ...tabs, updated: Date.now() };
  const value = shape[board];
  if (!value || (board === 'bosses' && tab === 'jug'))
    return { ...base, rows: [], listed: 0, you: { listed: false, raids: 4, minRaids: 0 } };
  let people = NAMES.map((name, i) => ({
    id: name,
    name,
    value: value(i),
    raids: Math.max(10, 300 - i * 7),
  }));
  if (board === 'bosses' && tab === 'captain') people = people.slice(0, 6);
  if (board === 'money')
    people.push({ id: MOCK_ME, name: 'claude-test', value: value(6), raids: 140 });
  if (scope === 'friends') people = people.filter((x) => FRIENDS.has(x.name) || x.id === MOCK_ME);
  const rows = ranked(people);
  const listed = scope === 'friends' ? rows.length + 1 : board === 'bosses' ? 214 : 1980;
  if (board === 'bosses')
    return {
      ...base,
      rows,
      listed,
      you: { listed: false, raids: 40, minRaids: 0 },
    };
  const mine = rows.find((r) => r.accountId === MOCK_ME);
  if (mine) return { ...base, rows, listed, you: { listed: true, row: mine } };
  const row: BoardRow = {
    rank: scope === 'friends' ? rows.length + 1 : 412,
    accountId: MOCK_ME,
    username: 'claude-test',
    value: 3,
    raids: 140,
  };
  return { ...base, rows, listed, you: { listed: true, row } };
}

/** Your rank on every board, from the same made-up boards. */
export async function mockMine(scope: BoardScope): Promise<MyRanksResponse> {
  const ranks: Record<string, BoardYou> = {};
  for (const b of MOCK_BOARDS) {
    const r = await mockLoad(b.id, scope);
    if (r.rows.length > 0) ranks[b.id] = r.you;
  }
  return { scope, ranks };
}
