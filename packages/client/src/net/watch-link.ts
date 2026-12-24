/*
 * A watcher's link to a raid (docs/coop.md, Phase 7): one WebSocket through the API to the
 * room of the player watched, which sends that player's own messages and takes nothing but
 * whom to watch. Lost on the watcher's side, it's dialed again for a short while.
 */

/** How long to wait for the socket to open (ms). */
const OPEN_MS = 15_000;

/** Where a watcher's socket goes: a friend's raid from the menu, or the room you're out of. */
export type WatchTarget = { friend: string } | { room: string };

export function watchPath(target: WatchTarget): string {
  return 'friend' in target
    ? `friend/${encodeURIComponent(target.friend)}/watch`
    : `${encodeURIComponent(target.room)}/watch`;
}

/**
 * The page address that opens straight onto watching (main.ts): a raid starts from a page
 * load, and so does watching one. `raid` is its id in content/raids, for the map to load.
 */
export function watchUrl(target: WatchTarget, raid: string): string {
  const who = 'friend' in target ? target.friend : target.room;
  return `/?watch=${encodeURIComponent(who)}&on=${encodeURIComponent(raid)}`;
}

/** The target a watch address names: a room's id says so itself (`match:`). */
export function watchTarget(who: string): WatchTarget {
  return who.startsWith('match:') ? { room: who } : { friend: who };
}

/** How long a watcher's lost socket is dialed again for (ms), and the waits between tries. */
const REDIAL_MS = 20_000;
const REDIAL_WAITS = [250, 1000, 2000, 4000];

export class WatchLink {
  private ws: WebSocket;
  private listener: (data: string) => void = () => {};
  private closed = false;
  /** Closed from here (close()): nothing to report. */
  private left = false;
  /** Opened at least once: only then is a loss dialed again. */
  private opened = false;
  private lostAt = 0;
  private tries = 0;
  /** Part of what a raid's link has (CoopGuest); a watcher's own loss is always dialed again. */
  redial = false;
  onClose: (why: string) => void = () => {};

  private constructor(private readonly url: string) {
    this.ws = this.dial();
  }

  private dial(): WebSocket {
    const ws = new WebSocket(this.url);
    this.ws = ws;
    ws.addEventListener('open', () => {
      this.opened = true;
      this.lostAt = 0;
      this.tries = 0;
    });
    ws.addEventListener('message', (ev) => {
      const data = String(ev.data);
      // Not this client's raid server any more (C30): reload for the new client.
      if (data.startsWith('{"t":"over","why":"reload"')) {
        this.left = true;
        reloadForUpdate();
        return;
      }
      // The room is done with this watcher, and said why: no dialing again.
      if (data.startsWith('{"t":"over"')) this.closed = true;
      this.listener(data);
    });
    ws.addEventListener('close', (ev) => {
      if (ws !== this.ws) return;
      const why = ev.reason || `closed (${ev.code})`;
      if (this.left) return;
      if (this.closed) return this.onClose(why);
      // The watcher's own connection went: back on, the room sends the view afresh.
      const now = performance.now();
      this.lostAt ||= now;
      if (!this.opened || now - this.lostAt > REDIAL_MS) {
        this.closed = true;
        return this.onClose(why);
      }
      const wait = REDIAL_WAITS[Math.min(this.tries++, REDIAL_WAITS.length - 1)]!;
      setTimeout(() => {
        if (!this.closed) this.dial();
      }, wait);
    });
    return ws;
  }

  /** Opens the socket; resolves once it's open. The room says why not on the socket itself. */
  static connect(target: WatchTarget): Promise<WatchLink> {
    const scheme = location.protocol === 'https:' ? 'wss:' : 'ws:';
    const link = new WatchLink(
      `${scheme}//${location.host}/api/raid-room/${watchPath(target)}?build=${SHARED_BUILD}`,
    );
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        link.close();
        reject(new Error("the raid server didn't answer"));
      }, OPEN_MS);
      link.ws.addEventListener('open', () => {
        clearTimeout(timer);
        resolve(link);
      });
      link.onClose = (why) => {
        clearTimeout(timer);
        reject(new Error(why));
      };
    });
  }

  listen(fn: (data: string) => void): void {
    this.listener = fn;
  }

  send(data: string): void {
    if (this.ws.readyState === WebSocket.OPEN) this.ws.send(data);
  }

  close(): void {
    this.left = true;
    this.closed = true;
    this.ws.close(1000, 'left');
  }
}
import { SHARED_BUILD, reloadForUpdate } from './build';
