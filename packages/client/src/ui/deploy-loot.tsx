import type { HangarModuleDef, ItemDb, Profile } from '@mes/shared';
import { useMemo, type ReactNode } from 'react';
import { ProgressBar } from './kit';
import { categoryShares, hangarNeeds, mapRates, ODDS_TEXT } from './map-loot';
import { useFetched } from './use-fetched';

/*
 * The deploy screen's "what's here" (2026-12-16, the user's call): a map is picked for its
 * loot, not its difficulty, so the panel shows the map's loot by category and the Hangar
 * items you still need, leading with those this map won't easily give you.
 */

/** How many categories and needs the side panel shows. */
const CATEGORIES = 4;
const NEEDS = 5;

export function DeployLoot({
  mapId,
  maps,
  items,
  profile,
  hangar,
}: {
  mapId: string;
  /** Every map on the list, to name a better one for an item. */
  maps: readonly { id: string; map: string; name: string }[];
  items: ItemDb;
  profile: Profile;
  hangar: readonly HangarModuleDef[];
}): ReactNode {
  // maps comes new each render; the rates themselves are cached per map in map-loot.ts
  const key = maps.map((m) => m.id).join();
  // the rates come with the map index, which may arrive after the screen opens
  const fetched = useFetched();
  const all = useMemo(
    () => maps.map((m) => ({ id: m.id, name: m.name, rates: mapRates(m.map, items) })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [key, items, fetched],
  );
  const here = all.find((m) => m.id === mapId)?.rates ?? null;
  const shares = useMemo(
    () => (here ? categoryShares(here, items).slice(0, CATEGORIES) : []),
    [here, items],
  );
  const needs = useMemo(
    () => hangarNeeds(profile, hangar, mapId, all),
    [profile, hangar, mapId, all],
  );
  if (!here) return null;
  const top = shares[0]?.share ?? 1;
  return (
    <>
      <h4 className="lobby-intel-head">Loot here</h4>
      {shares.map((s) => (
        <div key={s.category} className="lobby-share">
          <span className="lobby-share-name">{s.category}</span>
          <ProgressBar className="lobby-share-bar" value={s.share} max={top} tone="soft" />
          <span className="lobby-share-pct">{Math.round(100 * s.share)}%</span>
        </div>
      ))}
      {needs.length > 0 && (
        <>
          <h4 className="lobby-intel-head">For your Hangar</h4>
          {needs.slice(0, NEEDS).map((n) => (
            <div key={n.item} className="lobby-need">
              <span className="lobby-need-name">{items.get(n.item)?.name ?? n.item}</span>
              <span className="lobby-need-short">{n.short} short</span>
              <span className="lobby-need-odds">
                {ODDS_TEXT[n.odds]}
                {n.better && ` · better on ${n.better}`}
              </span>
            </div>
          ))}
          {needs.length > NEEDS && (
            <p className="lobby-intel-note">{needs.length - NEEDS} more in the Hangar</p>
          )}
        </>
      )}
    </>
  );
}
