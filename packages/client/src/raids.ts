import type { ProfileResponse, StartRaidRequest } from '@mes/shared';
import { AccountError, call } from './account';

/*
 * Raids on the server (session 12b). A raid starts on the API, which hands back the gear
 * to wear, and is played on the raid server (docs/coop.md C17), which sends its result to
 * the API itself: nothing about how it went is sent from here. A page reloaded mid-raid
 * goes back to the raid's room (OpenRaid.room) while the raid server still holds it.
 */

/** Starts a raid on the server: the profile it replies with has the gear to wear. */
export async function startServerRaid(raid: string): Promise<ProfileResponse> {
  const body: StartRaidRequest = { raid };
  try {
    return (await (await call('POST', '/raids', body)).json()) as ProfileResponse;
  } catch (err) {
    // Another device changed the profile between reading and starting: once more.
    if (err instanceof AccountError && err.code === 'stale')
      return (await (await call('POST', '/raids', body)).json()) as ProfileResponse;
    throw err;
  }
}

/**
 * Asks the API to end a raid that can't be gone back to. It refuses (in-raid) while a raid
 * server still runs it, settles it with the gear as it went in if the raid server lost it,
 * and counts one no raid server ran as missing in action (docs/coop.md C26).
 */
export async function abandonRaid(id: string): Promise<ProfileResponse> {
  return (await (
    await call('POST', `/raids/${encodeURIComponent(id)}/abandon`)
  ).json()) as ProfileResponse;
}

/** Calls off a raid that never got into a room (left the queue): the gear never went in. */
export async function cancelRaid(id: string): Promise<ProfileResponse> {
  return (await (
    await call('POST', `/raids/${encodeURIComponent(id)}/cancel`)
  ).json()) as ProfileResponse;
}

/** What browser raids kept on the phone: a result waiting to go, a saved raid. Now unused. */
const OLD_KEYS = ['mes.pendingRaid', 'mes.refusedRaid', 'mes.raidSnapshot'];

export function forgetBrowserRaids(): void {
  try {
    for (const k of OLD_KEYS) localStorage.removeItem(k);
  } catch {
    // Nothing to forget.
  }
}
