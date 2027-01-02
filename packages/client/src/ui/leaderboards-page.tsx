import type {
  BoardDef,
  BoardFormat,
  BoardResponse,
  BoardRow,
  BoardScope,
  BoardYou,
  MyRanksResponse,
} from '@mes/shared';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Button, ChipRow, Empty, ListRow, Money, Panel, RowOpen, type PageBar, Page } from './kit';

/*
 * The leaderboards page (features/leaderboards.md). Two panels: the
 * boards on the left as rows, the open one with the accent edge; the open board on the right,
 * a tabbed board's tabs (the boss board's bosses), then its scope as chips over the top rows,
 * and your own row pinned in the foot when it isn't among them. Every board is all time: prod
 * is never wiped and has no seasons, so there's no period to pick. Built from the kit only (docs/ui.md); also shown on made-up boards at
 * /uikit.html?page=leaderboards.
 */

const SCOPES: readonly { id: BoardScope; label: string }[] = [
  { id: 'everyone', label: 'Everyone' },
  { id: 'friends', label: 'Friends' },
];

/** A board's value as the house style writes it. Percent values are fractions, 0 to 1. */
export function boardValue(format: BoardFormat, v: number): ReactNode {
  switch (format) {
    case 'money':
      return <Money amount={v} />;
    case 'ratio':
      return v.toFixed(2);
    case 'count':
      return v.toLocaleString('en-US');
    case 'percent':
      return `${Math.round(v * 100)}%`;
  }
}

/** The board and scope last looked at, so the page opens where you left it. */
const VIEW_KEY = 'boards-view';
interface View {
  board: string;
  scope: BoardScope;
  /** A tabbed board's tab; none is its first. */
  tab?: string | undefined;
}
function savedView(boards: readonly BoardDef[]): View {
  const first: View = { board: boards[0]?.id ?? '', scope: 'everyone' };
  try {
    const v = JSON.parse(localStorage.getItem(VIEW_KEY) ?? 'null') as Partial<View> | null;
    return {
      board: boards.some((b) => b.id === v?.board) ? v!.board! : first.board,
      scope: SCOPES.some((p) => p.id === v?.scope) ? v!.scope! : first.scope,
      ...(typeof v?.tab === 'string' ? { tab: v.tab } : {}),
    };
  } catch {
    return first;
  }
}

/** Your standing beside a board's name in the boards list: "#412", or "Not listed". */
function standing(you: BoardYou | undefined): ReactNode {
  if (!you) return undefined;
  return you.listed ? (
    <span className="boards-standing">#{you.row.rank.toLocaleString('en-US')}</span>
  ) : (
    <span className="boards-standing is-unlisted">Not listed</span>
  );
}

const raids = (n: number): string => `${n.toLocaleString('en-US')} raid${n === 1 ? '' : 's'}`;

export function LeaderboardsPage({
  boards,
  load,
  loadMine,
  onBack,
  onProfile,
  bar,
}: {
  boards: readonly BoardDef[];
  load: (board: string, scope: BoardScope, tab?: string) => Promise<BoardResponse>;
  /** Your rank on every board, for the boards list. */
  loadMine: (scope: BoardScope) => Promise<MyRanksResponse>;
  onBack: () => void;
  /** Opens a player's profile: a tapped row opens a strip under it with the button. */
  onProfile?: (accountId: string) => void;
  bar: PageBar;
}): ReactNode {
  const [view, setView] = useState(() => savedView(boards));
  /** The row whose strip is open, by account; one at a time. */
  const [openRow, setOpenRow] = useState<string | null>(null);
  const { board: boardId, scope, tab } = view;
  const [data, setData] = useState<BoardResponse | null>(null);
  const [failed, setFailed] = useState(false);
  const [mine, setMine] = useState<MyRanksResponse | null>(null);
  const board = boards.find((b) => b.id === boardId) ?? boards[0];
  // A tabbed board's tabs stay up while the next tab loads, so the chips don't flicker.
  const lastTabs = useRef<BoardResponse['tabs']>(undefined);
  if (data?.tabs) lastTabs.current = data.tabs;
  const tabs = board?.tabbed ? (data?.tabs ?? lastTabs.current) : undefined;
  const change = (to: Partial<View>): void => {
    const next = { ...view, ...to };
    setView(next);
    try {
      localStorage.setItem(VIEW_KEY, JSON.stringify(next));
    } catch {
      // Storage off (a private window): the page just opens on the defaults next time.
    }
  };

  useEffect(() => {
    let live = true;
    void loadMine(scope)
      .then((d) => live && setMine(d))
      // The boards list goes without your ranks.
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [loadMine, scope]);

  useEffect(() => {
    let live = true;
    setData(null);
    setFailed(false);
    void load(boardId, scope, tab)
      .then((d) => live && setData(d))
      // A saved tab that's gone (a boss removed): back to the board's first tab.
      .catch(() => {
        if (!live) return;
        if (tab !== undefined) setView((v) => ({ ...v, tab: undefined }));
        else setFailed(true);
      });
    return () => {
      live = false;
    };
  }, [load, boardId, scope, tab]);

  if (!board) return null;
  const you = data?.you;
  // You, by your own row's account: only a listed you has a row to mark.
  const me = you?.listed ? you.row.accountId : null;
  const youInRows = !!me && data!.rows.some((r) => r.accountId === me);

  const row = (r: BoardRow): ReactNode => (
    <li key={r.accountId} className={r.accountId === me ? 'is-you' : undefined}>
      <ListRow
        {...(onProfile
          ? {
              open: openRow === r.accountId,
              onClick: () => setOpenRow(openRow === r.accountId ? null : r.accountId),
            }
          : {})}
        lead={<span className="boards-rank">{r.rank}</span>}
        name={
          r.accountId === me ? (
            <>
              {r.username} <span className="boards-you">you</span>
            </>
          ) : (
            r.username
          )
        }
        meta={raids(r.raids)}
        value={boardValue(board.format, r.value)}
      />
      {onProfile && openRow === r.accountId && (
        <RowOpen>
          <Button onClick={() => onProfile(r.accountId)}>Profile</Button>
        </RowOpen>
      )}
    </li>
  );

  // Your row, pinned under the list when it isn't among the top rows; or why you aren't listed.
  let foot: ReactNode;
  if (data && you && !youInRows) {
    foot = you.listed ? (
      <ol className="boards-pinned">{row(you.row)}</ol>
    ) : (
      <p className="boards-unlisted">
        {you.minRaids === 1 && you.raids === 0
          ? "Not listed until you've played a raid"
          : you.minRaids > 0
            ? `Not listed yet: ${you.raids} of ${you.minRaids} raids played`
            : 'Not on this board yet'}
      </p>
    );
  }

  return (
    <Page title="Rankings" className="boards" onBack={onBack} bar={bar}>
      <div className="boards-layout">
        <Panel title="Boards" className="boards-list">
          <ul>
            {boards.map((b) => (
              <li key={b.id}>
                <ListRow
                  name={b.title}
                  value={standing(mine?.ranks[b.id])}
                  open={b.id === board.id}
                  onClick={() => change({ board: b.id, tab: undefined })}
                />
              </li>
            ))}
          </ul>
        </Panel>
        <Panel
          title={board.title}
          meta={
            data && data.listed > 0 ? (
              <>
                <b>{data.listed.toLocaleString('en-US')}</b> listed
              </>
            ) : undefined
          }
          foot={foot}
          className="boards-board"
        >
          {tabs && (
            <ChipRow
              chips={tabs.map((t) => ({ id: t.id, label: t.title }))}
              on={tab ?? tabs[0]!.id}
              onPick={(id) => change({ tab: id })}
              label="Boss"
            />
          )}
          <div className="boards-filters">
            <ChipRow
              chips={SCOPES}
              on={scope}
              onPick={(id) => change({ scope: id as BoardScope })}
              label="Who"
            />
          </div>
          <p className="boards-rule">
            {board.about}
            {board.minRaids > 0 && ` · lists players with ${raids(board.minRaids)} or more played`}
          </p>
          {!data ? (
            <Empty>{failed ? "Couldn't load this board. Try again later." : 'Loading…'}</Empty>
          ) : data.rows.length === 0 ? (
            <Empty>
              {scope === 'friends'
                ? 'None of your friends are on this board yet.'
                : 'No one is on this board yet. Finish a raid to be the first.'}
            </Empty>
          ) : (
            <ol className="boards-rows">{data.rows.map(row)}</ol>
          )}
        </Panel>
      </div>
    </Page>
  );
}
