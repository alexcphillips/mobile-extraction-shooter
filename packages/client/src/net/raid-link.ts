import { SHARED_BUILD, reloadForUpdate } from './build';
import { GRACE_TICKS, INPUTS_PER_MESSAGE, TICK_RATE, linkId } from '@mes/shared';

/*
 * A player's link to the raid server (docs/coop.md C14): two WebSockets to the raid's room,
 * through the API (/api/raid-room, which signs you in by your cookie). The server sends each
 * tick on both: it's taken from whichever brings it first. Inputs go on the two in turn,
 * each message carrying the last few, so a stall on either costs nothing.
 *
 * Both lost (a network change, the raid server resetting), it dials again until the
 * server's grace for you runs out (C15); back in, the server sends a whole new view. Each
 * pair names itself (net/link-id.ts), so the server lets go of one it hasn't heard is dead.
 */

/** How long to wait for the sockets to open (ms). */
const OPEN_MS = 15_000;

/** How long to keep dialing after losing the raid: its grace for you, less a little (ms). */
const REDIAL_MS = (GRACE_TICKS / TICK_RATE) * 1000 - 2000;
/** The waits between tries (ms), the last repeated. */
const REDIAL_WAITS = [250, 1000, 2000, 4000];

/** This page, to the raid server: another load of it is another link. */
const PAGE = Math.random().toString(36).slice(2);
/** Pairs of sockets this page has dialed. */
let dials = 0;

export class RaidLink {
  private sockets: WebSocket[] = [];
  private listener: (data: string) => void = () => {};
  /** The newest tick taken (its n): the other socket's copy of it is dropped. */
  private newest = 0;
  /** The last few inputs, each message carrying them all. */
  private readonly recent: unknown[] = [];
  private turn = 0;
  private closed = false;
  /** When the raid was lost, while dialing it again (0 while connected). */
  private lostAt = 0;
  private tries = 0;
  /** How many times it came back after a loss. */
  reconnects = 0;
  /** Whether a lost connection is dialed again (the raid sets it off once you're dead). */
  redial = true;
  onClose: (why: string) => void = () => {};

  private constructor(private readonly url: string) {
    this.dial();
  }

  /**
   * Opens both sockets to the room; resolves once one is open. `query` is the dev build's
   * admin cheats (cheatQuery), which only the dev server reads.
   */
  static connect(room: string, query = ''): Promise<RaidLink> {
    const scheme = location.protocol === 'https:' ? 'wss:' : 'ws:';
    const link = new RaidLink(
      `${scheme}//${location.host}/api/raid-room/${encodeURIComponent(room)}${query}${query ? '&' : '?'}build=${SHARED_BUILD}`,
    );
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        link.close();
        reject(new Error("the raid server didn't answer"));
      }, OPEN_MS);
      for (const ws of link.sockets)
        ws.addEventListener('open', () => {
          clearTimeout(timer);
          resolve(link);
        });
      link.onClose = (why) => {
        clearTimeout(timer);
        reject(new Error(`couldn't reach the raid server (${why})`));
      };
    });
  }

  get open(): boolean {
    return this.sockets.some((ws) => ws.readyState === WebSocket.OPEN);
  }

  listen(fn: (data: string) => void): void {
    this.listener = fn;
  }

  /** Sends a message: an input on the next socket in turn, with the last few; else on both. */
  send(data: string): void {
    const m = JSON.parse(data) as { t: string; i?: unknown };
    if (m.t === 'input') {
      this.recent.push(m.i);
      if (this.recent.length > INPUTS_PER_MESSAGE) this.recent.shift();
    }
    const open = this.sockets.filter((ws) => ws.readyState === WebSocket.OPEN);
    if (!open.length) return;
    if (m.t === 'input')
      open[this.turn++ % open.length]!.send(JSON.stringify({ t: 'input', i: this.recent }));
    else for (const ws of open) ws.send(data);
  }

  close(): void {
    this.closed = true;
    for (const ws of this.sockets) ws.close(1000, 'left');
  }

  private dial(): void {
    const url = `${this.url}&link=${linkId(PAGE, ++dials)}`;
    this.sockets = [0, 1].map(() => new WebSocket(url));
    for (const ws of this.sockets) {
      ws.addEventListener('message', (ev) => {
        // Nothing late from a pair already given up on.
        if (this.sockets.includes(ws)) this.take(String(ev.data));
      });
      ws.addEventListener('close', (ev) => this.lost(ws, ev.reason || `closed (${ev.code})`));
      ws.addEventListener('open', () => {
        if (!this.lostAt) return;
        this.lostAt = 0;
        this.tries = 0;
        this.reconnects++;
      });
    }
  }

  private take(data: string): void {
    // A tick comes on both sockets: only the first of each is passed on.
    const n = /^\{"t":"tick","n":(\d+)/.exec(data);
    if (n) {
      const tick = Number(n[1]);
      if (tick <= this.newest) return;
      this.newest = tick;
    } else if (data.startsWith('{"t":"welcome"')) {
      // A whole new view (back after a loss): a reset raid's ticks may count from earlier.
      this.newest = 0;
    } else if (data.startsWith('{"t":"over","why":"reload"')) {
      // Not this client's raid server any more (C30): the page reloads for the new client
      // and comes back into the raid. Nothing hears of it, so nothing ends the raid here.
      this.closed = true;
      reloadForUpdate();
      return;
    } else if (data.startsWith('{"t":"over"')) {
      // The server is done with you: no dialing again.
      this.closed = true;
    }
    this.listener(data);
  }

  private lost(ws: WebSocket, why: string): void {
    // An old pair's socket, or one going while the other carries on, is no loss.
    if (this.closed || !this.sockets.includes(ws)) return;
    if (this.sockets.some((s) => s !== ws && s.readyState <= WebSocket.OPEN)) return;
    const now = performance.now();
    this.lostAt ||= now;
    if (!this.redial || now - this.lostAt > REDIAL_MS) {
      this.closed = true;
      this.onClose(why);
      return;
    }
    const wait = REDIAL_WAITS[Math.min(this.tries++, REDIAL_WAITS.length - 1)]!;
    setTimeout(() => {
      if (!this.closed) this.dial();
    }, wait);
  }
}
