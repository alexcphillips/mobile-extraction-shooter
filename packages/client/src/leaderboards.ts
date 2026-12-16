import type { BoardPeriod, BoardResponse, BoardScope, MyRanksResponse } from '@mes/shared';
import { call } from './account';

/* The leaderboards routes (server/src/leaderboards.ts), for the leaderboards page. */

async function json<T>(path: string): Promise<T> {
  return (await (await call('GET', path)).json()) as T;
}

const query = (period: BoardPeriod, scope: BoardScope): string =>
  `?period=${period}&scope=${scope}`;

export const fetchBoard = (board: string, period: BoardPeriod, scope: BoardScope, tab?: string) =>
  json<BoardResponse>(
    `/leaderboards/${encodeURIComponent(board)}${query(period, scope)}${tab ? `&tab=${encodeURIComponent(tab)}` : ''}`,
  );
export const fetchMyRanks = (period: BoardPeriod, scope: BoardScope) =>
  json<MyRanksResponse>(`/leaderboards${query(period, scope)}`);
