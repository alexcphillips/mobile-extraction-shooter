/*
 * The shared game code this client was built from (docs/coop.md C30), sent with every
 * socket to a raid's room. The raid server carries its own; when they differ it says
 * `reload`, and the page loads the new client and goes back into its raid, as after any
 * dropped connection.
 */

declare const __SHARED_BUILD__: string | undefined;

/** The fingerprint (scripts/shared-build.mjs), or "dev" where the build didn't set it. */
export const SHARED_BUILD: string = typeof __SHARED_BUILD__ === 'string' ? __SHARED_BUILD__ : 'dev';

const RELOADED = 'mes-reloaded-for-build';
/** How long before trying again, once a reload didn't bring a client the server takes (ms). */
const AGAIN_MS = 15_000;

let updating = false;

/**
 * The raid server won't serve this client. Reloads for the new one; if this client already
 * is what a reload brought (the two were deployed apart, or a cache is stale), says so and
 * tries again shortly. Nothing else may act on the refusal: the raid is still on, and the
 * player goes back into it.
 */
export function reloadForUpdate(): void {
  if (updating) return;
  updating = true;
  let before: string | null = null;
  try {
    before = sessionStorage.getItem(RELOADED);
    sessionStorage.setItem(RELOADED, SHARED_BUILD);
  } catch {
    // Storage off: reload each time, which is all there is to do.
  }
  if (before !== SHARED_BUILD) {
    location.reload();
    return;
  }
  const note = document.createElement('div');
  note.className = 'update-note';
  note.textContent = 'The game is updating. Trying again in a moment…';
  note.style.cssText =
    'position:fixed;inset:0;z-index:9999;display:grid;place-items:center;padding:24px;' +
    'background:#0b0d0f;color:#e8e6e1;font:600 16px system-ui,sans-serif;text-align:center';
  document.body.append(note);
  setTimeout(() => location.reload(), AGAIN_MS);
}
