import { INPUTS_PER_MESSAGE } from '@mes/shared';

/*
 * A player's link to the raid server (docs/coop.md C14): two WebSockets to the raid's room,
 * through the API (/api/raid-room, which signs you in by your cookie). The server sends each
 * tick on both: it's taken from whichever brings it first. Inputs go on the two in turn,
 * each message carrying the last few, so a stall on either costs nothing.
 */

/** How long to wait for the sockets to open (ms). */
const OPEN_MS = 15_000;

export class RaidLink {
  private readonly sockets: WebSocket[];
  private listener: (data: string) => void = () => {};
  /** The newest tick taken (its n): the other socket's copy of it is dropped. */
  private newest = 0;
  /** The last few inputs, each message carrying them all. */
  private readonly recent: unknown[] = [];
  private turn = 0;
  private closed = false;
  onClose: (why: string) => void = () => {};

  private constructor(url: string) {
    this.sockets = [0, 1].map(() => new WebSocket(url));
    for (const ws of this.sockets) {
      ws.addEventListener('message', (ev) => this.take(String(ev.data)));
      ws.addEventListener('close', (ev) => this.lost(ws, ev.reason || `closed (${ev.code})`));
    }
  }

  /** Opens both sockets to the room; resolves once one is open. */
  static connect(room: string): Promise<RaidLink> {
    const scheme = location.protocol === 'https:' ? 'wss:' : 'ws:';
    const link = new RaidLink(
      `${scheme}//${location.host}/api/raid-room/${encodeURIComponent(room)}`,
    );
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("the raid server didn't answer")), OPEN_MS);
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
    const open = this.sockets.filter((ws) => ws.readyState === WebSocket.OPEN);
    if (!open.length) return;
    if (m.t === 'input') {
      this.recent.push(m.i);
      if (this.recent.length > INPUTS_PER_MESSAGE) this.recent.shift();
      open[this.turn++ % open.length]!.send(JSON.stringify({ t: 'input', i: this.recent }));
    } else for (const ws of open) ws.send(data);
  }

  close(): void {
    this.closed = true;
    for (const ws of this.sockets) ws.close(1000, 'left');
  }

  private take(data: string): void {
    // A tick comes on both sockets: only the first of each is passed on.
    const n = /^\{"t":"tick","n":(\d+)/.exec(data);
    if (n) {
      const tick = Number(n[1]);
      if (tick <= this.newest) return;
      this.newest = tick;
    }
    this.listener(data);
  }

  private lost(ws: WebSocket, why: string): void {
    // One socket going is no loss while the other carries on.
    if (this.closed || this.sockets.some((s) => s !== ws && s.readyState <= WebSocket.OPEN)) return;
    this.closed = true;
    this.onClose(why);
  }
}
