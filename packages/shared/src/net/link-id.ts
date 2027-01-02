/*
 * Telling a player's links to the raid server apart (docs/coop.md C15). A link is a pair of
 * sockets dialed together, both naming it in their address. The server can go a long while
 * without hearing that a pair is dead (a phone changing networks says no goodbye), so a pair
 * with another name must take the old one's place: it needs a whole new view, as its copy
 * missed what was sent to the dead one.
 */

/** The name of a page's nth dial. `page` is the page's own, drawn as it loads; no dots. */
export const linkId = (page: string, n: number): string => `${page}.${n}`;

/**
 * What a socket naming `next` is to the link `now` is on: the `same` one's other socket, a
 * `newer` one to take its place, or an `older` one of the same page that was slow to arrive.
 */
export function linkOrder(now: string, next: string): 'same' | 'newer' | 'older' {
  if (now === next) return 'same';
  const [page, n] = now.split('.');
  const [nextPage, nextN] = next.split('.');
  return page === nextPage && Number(nextN) < Number(n) ? 'older' : 'newer';
}
