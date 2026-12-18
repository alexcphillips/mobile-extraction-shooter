import type { RecordRaidsResponse, RecordStats } from '@mes/shared';
import { call } from './account';

/* The record routes (server/src/record.ts), for the profile page. */

async function json<T>(path: string): Promise<T> {
  return (await (await call('GET', path)).json()) as T;
}

/** The query for a player's record (none: yours) and a history page. */
function query(account?: string, before?: string): string {
  const q = new URLSearchParams();
  if (account) q.set('account', account);
  if (before) q.set('before', before);
  const s = q.toString();
  return s ? `?${s}` : '';
}

export const fetchRecord = (account?: string) => json<RecordStats>(`/record${query(account)}`);
export const fetchRecordRaids = (account?: string, before?: string) =>
  json<RecordRaidsResponse>(`/record/raids${query(account, before)}`);
