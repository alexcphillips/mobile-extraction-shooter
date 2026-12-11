import { createContext, useContext, useEffect, useState } from 'react';
import type { ItemDb } from '@mes/shared';
import type {
  BoardContent,
  Edit,
  Place,
  PlayerDetail,
  PlayerRow,
} from '../../../server/src/board-types';

/** The board's server (scripts/admin.mjs): GET without a body, else POST. */
export async function ask<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(`/board/${path}`, {
    headers: { 'x-board': '1' },
    ...(body !== undefined && { method: 'POST', body: JSON.stringify(body) }),
  });
  const json = (await res.json().catch(() => null)) as (T & { message?: string }) | null;
  if (!res.ok || json === null)
    throw new Error(json?.message ?? 'The board isn’t answering. Is npm run admin still running?');
  return json;
}

export interface Polled<T> {
  data: T | undefined;
  error: string | undefined;
  reload: () => void;
  set: (data: T) => void;
}

/** Keeps what's at a path fresh, every `ms` while the tab shows; null asks for nothing. */
export function usePoll<T>(path: string | null, ms: number): Polled<T> {
  const [got, setGot] = useState<{ path: string; data?: T; error?: string } | null>(null);
  const [turn, setTurn] = useState(0);
  useEffect(() => {
    if (!path) return;
    let on = true;
    let timer = 0;
    const run = async (): Promise<void> => {
      if (!document.hidden) {
        try {
          const data = await ask<T>(path);
          if (on) setGot({ path, data });
        } catch (err) {
          const error = err instanceof Error ? err.message : String(err);
          if (on) setGot((g) => ({ ...(g?.path === path ? g : {}), path, error }));
        }
      }
      if (on) timer = window.setTimeout(() => void run(), ms);
    };
    void run();
    return () => {
      on = false;
      clearTimeout(timer);
    };
  }, [path, ms, turn]);
  const mine = got?.path === path ? got : null;
  return {
    data: mine?.data,
    error: mine?.error,
    reload: () => setTurn((n) => n + 1),
    set: (data) => path && setGot({ path, data }),
  };
}

export interface Board {
  place: Place;
  content: BoardContent;
  items: ItemDb;
  players: Polled<PlayerRow[]>;
  /** Whether changes are allowed: always on the local database, once unlocked on the live one. */
  canEdit: boolean;
  /** Makes a change; the player as it left them, or null if it was refused (and said so). */
  edit: (row: PlayerRow, edit: Edit) => Promise<PlayerDetail | null>;
  say: (text: string, bad?: boolean) => void;
}

export const BoardContext = createContext<Board | null>(null);

export function useBoard(): Board {
  const b = useContext(BoardContext);
  if (!b) throw new Error('outside the board');
  return b;
}

// How things are written.

const SHORT = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });

export const cash = (n: number): string => `$${n.toLocaleString('en')}`;
export const shortCash = (n: number): string => `$${SHORT.format(n)}`;
export const plural = (n: number, one: string, many = `${one}s`): string =>
  `${n.toLocaleString('en')} ${n === 1 ? one : many}`;

/** A time as how long ago it was. */
export function ago(at: number | null, now = Date.now()): string {
  if (at === null) return 'never';
  const s = Math.max(0, (now - at) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  if (s < 86400 * 30) return `${plural(Math.floor(s / 86400), 'day')} ago`;
  return new Date(at).toLocaleDateString('en', { day: 'numeric', month: 'short', year: 'numeric' });
}

export const when = (at: number | null): string =>
  at === null
    ? 'never'
    : new Date(at).toLocaleString('en', { dateStyle: 'medium', timeStyle: 'short' });

/** Seconds as m:ss. */
export const clock = (s: number): string =>
  `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/** Seconds as hours and minutes. */
export const hours = (s: number): string =>
  s >= 3600
    ? `${Math.floor(s / 3600)} h ${Math.floor((s % 3600) / 60)} m`
    : `${Math.floor(s / 60)} m`;

export const percent = (n: number, of: number): string =>
  of ? `${Math.round((n / of) * 100)}%` : '–';

export const OUTCOMES: Record<string, string> = {
  extracted: 'Extracted',
  killed: 'Killed',
  mia: 'Missing',
  wiped: 'Reset',
};
