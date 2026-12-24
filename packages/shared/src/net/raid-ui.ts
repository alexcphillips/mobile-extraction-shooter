import type { Owner } from '../sim/looting';

/*
 * Which screens a player has open in a raid (docs/coop.md, Phase 7), for those watching
 * them: the raid server doesn't know, since a screen changes nothing in the raid. The
 * player's client says when it changes; the room checks it (cleanUi), keeps the latest and
 * passes it to that player's watchers, never to the sim or another player. What the screens
 * show (the items, the health) is already in the view a watcher gets.
 */

export const RAID_TABS = ['inventory', 'map', 'quests'] as const;
export type RaidTab = (typeof RAID_TABS)[number];

export interface RaidUi {
  /** The raid screen: closed (null), or open on a tab, beside what's being looted if anything. */
  screen: { tab: RaidTab; target: Owner | null } | null;
  /** The picker open over the HUD: the body's (meds), the grenades', or none. */
  picker: 'heal' | 'grenade' | null;
}

/** Nothing open: what a watcher starts from until the player says otherwise. */
export const NO_UI: RaidUi = { screen: null, picker: null };

/** The longest container id taken (they're short ids from the map). */
const MOST_ID = 80;

function cleanOwner(raw: unknown): Owner | null | undefined {
  if (raw === null) return null;
  if (typeof raw !== 'object') return undefined;
  const o = raw as { kind?: unknown; id?: unknown };
  if (o.kind === 'self' || o.kind === 'ground') return { kind: o.kind };
  if ((o.kind === 'body' || o.kind === 'groundBag') && Number.isSafeInteger(o.id))
    return { kind: o.kind, id: o.id as number };
  if (o.kind === 'container' && typeof o.id === 'string' && o.id.length <= MOST_ID)
    return { kind: 'container', id: o.id };
  return undefined;
}

/**
 * A player's word of their screens, rebuilt from only what's known: it comes from a client
 * and goes to other clients. Null if it's not one.
 */
export function cleanUi(raw: unknown): RaidUi | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as { screen?: unknown; picker?: unknown };
  const picker = r.picker === 'heal' || r.picker === 'grenade' ? r.picker : null;
  if (r.screen === null || r.screen === undefined) return { screen: null, picker };
  if (typeof r.screen !== 'object') return null;
  const s = r.screen as { tab?: unknown; target?: unknown };
  const tab = RAID_TABS.find((t) => t === s.tab);
  const target = cleanOwner(s.target ?? null);
  if (!tab || target === undefined) return null;
  return { screen: { tab, target }, picker };
}
