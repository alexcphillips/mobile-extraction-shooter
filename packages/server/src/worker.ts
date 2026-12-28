import { WorkerEntrypoint } from 'cloudflare:workers';
import type { Env } from './env';
import app from './index';
import { endFromServer } from './raids';
import { keepRecordingPart } from './recordings';

/*
 * The API Worker's entry (wrangler.jsonc main): the app, and what the raid Worker calls over
 * its service binding. Apart from index.ts so tests load the app in Node.
 */

/**
 * The raid server's way in (docs/coop.md C16): each player's result, worked out from the
 * raid's own sim. Not reachable from outside: only a Worker bound to it can call it.
 */
export class RaidResults extends WorkerEntrypoint<Env> {
  /** Null once saved (or saved already, a retry); otherwise why not (worth retrying only if stale). */
  async end(
    account: string,
    raid: string,
    end: unknown,
  ): Promise<{ error: string; message?: string } | null> {
    const refused = await endFromServer(this.env, account, raid, end);
    if (!refused) return null;
    return refused[1] ? { error: refused[0], message: refused[1] } : { error: refused[0] };
  }

  /**
   * One part of a raid's recording (docs/features/replays.md). Null once kept; otherwise
   * why not, which sending it again won't mend. Thrown (the database), it's worth sending again.
   */
  async recording(
    room: string,
    seg: number,
    seq: number,
    data: Uint8Array,
  ): Promise<{ error: string } | null> {
    return keepRecordingPart(this.env, room, seg, seq, data);
  }
}

export default app;
