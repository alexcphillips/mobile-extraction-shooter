import type { FromQueue, ToQueue } from '@mes/shared';

/*
 * Waiting in matchmaking (docs/coop.md C18): one socket to the queue for the open raid's
 * region and map, which the API picks. It says how many are waiting, then the room the
 * raid was matched to, and closes. Leaving sends the queue word first, so a match can't be
 * made with someone who's gone. It takes the player's whole party out, and a player whose
 * party was taken out by someone else is told so.
 */

/** How the wait ended: a room, or none, by the player (or a lost connection) or by their party. */
export type QueueEnd = { room: string } | { room: null; byParty: boolean };

export interface InQueue {
  readonly end: Promise<QueueEnd>;
  /** Leaves the queue, party and all: ends with no room, unless a match came first. */
  leave(): void;
}

export function joinQueue(onWaiting: (players: number) => void): InQueue {
  const scheme = location.protocol === 'https:' ? 'wss:' : 'ws:';
  const ws = new WebSocket(`${scheme}//${location.host}/api/raid-queue`);
  let done: (end: QueueEnd) => void = () => {};
  const end = new Promise<QueueEnd>((resolve) => (done = resolve));
  ws.addEventListener('message', (ev) => {
    if (typeof ev.data !== 'string') return;
    const m = JSON.parse(ev.data) as FromQueue;
    if (m.t === 'waiting') onWaiting(m.players);
    else if (m.t === 'match') done({ room: m.room });
    else if (m.t === 'called-off') done({ room: null, byParty: true });
  });
  ws.addEventListener('close', () => done({ room: null, byParty: false }));
  return {
    end,
    leave: () => {
      if (ws.readyState === WebSocket.OPEN)
        ws.send(JSON.stringify({ t: 'leave' } satisfies ToQueue));
      else ws.close();
    },
  };
}
