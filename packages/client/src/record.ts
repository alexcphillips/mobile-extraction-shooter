import type { RecordRaidsResponse, RecordStats } from '@mes/shared';
import { call } from './account';

/* The record routes (server/src/record.ts), for the profile page. */

async function json<T>(path: string): Promise<T> {
  return (await (await call('GET', path)).json()) as T;
}

export const fetchRecord = () => json<RecordStats>('/record');
export const fetchRecordRaids = (before?: number) =>
  json<RecordRaidsResponse>(`/record/raids${before === undefined ? '' : `?before=${before}`}`);
