import type { BoardResponse, BoardScope, MyRanksResponse } from '@mes/shared';
import { call } from './account';

/* The leaderboards routes (server/src/leaderboards.ts), for the leaderboards page. */

async function json<T>(path: string): Promise<T> {
  return (await (await call('GET', path)).json()) as T;
}

const query = (scope: BoardScope): string => `?scope=${scope}`;

export const fetchBoard = (board: string, scope: BoardScope, tab?: string) =>
  json<BoardResponse>(
    `/leaderboards/${encodeURIComponent(board)}${query(scope)}${tab ? `&tab=${encodeURIComponent(tab)}` : ''}`,
  );
export const fetchMyRanks = (scope: BoardScope) =>
  json<MyRanksResponse>(`/leaderboards${query(scope)}`);
