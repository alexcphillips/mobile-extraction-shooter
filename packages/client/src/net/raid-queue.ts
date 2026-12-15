import type { FromQueue, ToQueue } from '@mes/shared';

/*
 * Waiting in matchmaking (docs/coop.md C18): one socket to the queue for the open raid's
 * region and map, which the API picks. It says how many are waiting, then the room the
 * raid was matched to, and closes. Leaving sends the queue word first, so a match can't be
 * made with someone who's gone.
 */

export interface InQueue {
  /** The room matched to, or null if the queue was left (or lost before a match). */
  readonly room: Promise<string | null>;
  /** Leaves the queue: resolves room with null, unless a match came first. */
  leave(): void;
}

export function joinQueue(onWaiting: (players: number) => void): InQueue {
  const scheme = location.protocol === 'https:' ? 'wss:' : 'ws:';
  const ws = new WebSocket(`${scheme}//${location.host}/api/raid-queue`);
  let done: (room: string | null) => void = () => {};
  const room = new Promise<string | null>((resolve) => (done = resolve));
  ws.addEventListener('message', (ev) => {
    if (typeof ev.data !== 'string') return;
    const m = JSON.parse(ev.data) as FromQueue;
    if (m.t === 'waiting') onWaiting(m.players);
    else if (m.t === 'match') done(m.room);
  });
  ws.addEventListener('close', () => done(null));
  return {
    room,
    leave: () => {
      if (ws.readyState === WebSocket.OPEN)
        ws.send(JSON.stringify({ t: 'leave' } satisfies ToQueue));
      else ws.close();
    },
  };
}
