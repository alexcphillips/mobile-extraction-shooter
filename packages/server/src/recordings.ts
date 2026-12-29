import type { Env } from './env';

/*
 * Raids' recordings (docs/features/replays.md): kept as the raid server hands them over, a
 * part at a time, for the owner to run again. Nothing here reads them: a part is the raid
 * server's gzipped JSON, opened only by the viewer.
 */

export const RECORDINGS = {
  /** Recordings are kept this long (days), then dropped as new ones come. */
  keepDays: 30,
  /** The largest part taken (bytes): under the database's limit on one value. */
  mostBytes: 1_800_000,
} as const;

/**
 * Keeps one part of a room's recording. Null once kept (or kept already: the raid server
 * sends a part again until it hears so); otherwise why not, which sending again won't mend.
 */
export async function keepRecordingPart(
  env: Env,
  room: unknown,
  seg: unknown,
  seq: unknown,
  data: unknown,
  now = Date.now(),
): Promise<{ error: string } | null> {
  const index = (n: unknown): n is number =>
    typeof n === 'number' && Number.isInteger(n) && n >= 0 && n < 1_000_000;
  if (typeof room !== 'string' || !room || room.length > 100) return { error: 'invalid' };
  if (!index(seg) || !index(seq) || !(data instanceof Uint8Array)) return { error: 'invalid' };
  if (data.byteLength > RECORDINGS.mostBytes) return { error: 'too-big' };
  const db = env.DB;
  await db.batch([
    db
      .prepare(
        'INSERT OR IGNORE INTO raid_recordings (room, seg, seq, at, data) VALUES (?, ?, ?, ?, ?)',
      )
      .bind(room, seg, seq, now, data),
    db
      .prepare('DELETE FROM raid_recordings WHERE at < ?')
      .bind(now - RECORDINGS.keepDays * 86_400_000),
  ]);
  return null;
}

/** A room's recordings, each one's parts in order: part 0 its head, then its ops. */
export async function recordingParts(
  db: D1Database,
  room: string,
): Promise<{ seg: number; seq: number; at: number; data: Uint8Array }[]> {
  const { results } = await db.prepare(
    'SELECT seg, seq, at, data FROM raid_recordings WHERE room = ? ORDER BY seg, seq',
  )
    .bind(room)
    .all<{ seg: number; seq: number; at: number; data: ArrayBuffer | number[] | Uint8Array }>();
  return results.map((r) => ({ seg: r.seg, seq: r.seq, at: r.at, data: new Uint8Array(r.data) }));
}
