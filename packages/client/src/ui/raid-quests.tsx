import {
  pouchCount,
  spotHas,
  isTarget,
  killMeets,
  mapWords,
  objectiveGoal,
  objectiveMap,
  objectiveProgress,
  objectiveText,
  questStatus,
  stepOpen,
  zoneKey,
  type Character,
  type ItemDb,
  type Profile,
  type QuestDef,
  type QuestObjective,
  type SimState,
} from '@mes/shared';
import type { ReactNode } from 'react';
import { loadEnemies } from '../content';
import { questPlace, raidQuests } from './quest-groups';

/*
 * The raid screen's Quests tab: your active quests, the ones to do on this map first and the
 * rest dimmed under them, and how each objective stands,
 * counting what you've done in this raid (from the sim's quest record, judged as the
 * server will). Read only: quests are accepted and handed in from the menu between raids.
 */

/** How an objective stands in this raid: done, or what's left, in a word or two. */
function standing(
  items: ItemDb,
  profile: Profile,
  sim: SimState,
  player: Character,
  map: string,
  q: QuestDef,
  o: QuestObjective,
): { done: boolean; note: string } {
  const itemName = (id: string): string => items.get(id)?.name ?? id;
  const got = objectiveProgress(profile, q, o);
  const goal = objectiveGoal(o);
  if (got >= goal) return { done: true, note: '' };
  if (!stepOpen(profile, q, o)) return { done: false, note: 'Later step' };
  if (o.type === 'handOver') return { done: false, note: `${got} / ${goal} · from your stash` };
  if (o.type === 'pay' || o.type === 'build') return { done: false, note: 'Between raids' };
  if (o.type === 'vendorLevel') return { done: false, note: 'Vendor standing' };
  const on = objectiveMap(o);
  if (on !== undefined && on !== map) return { done: false, note: 'Not on this map' };
  const rec = sim.raid?.records?.[player.id];
  const after = o.survive ? ' · now get out' : '';
  if (o.noKills && rec?.kills.some((k) => isTarget(k, o.noKills, loadEnemies().types)))
    return { done: false, note: 'Spoiled this raid' };
  switch (o.type) {
    case 'investigate':
    case 'use': {
      const spot = sim.raid?.investigate.find(
        (s) => s.holder === player.id && s.marker === o.marker,
      );
      if (spot?.done) return { done: !o.survive, note: o.survive ? 'Done · now get out' : '' };
      if (o.type === 'use' && o.item && spotHas(player.gear, o.item) < (o.count ?? 1))
        return {
          done: false,
          note: `Needs ${o.count && o.count > 1 ? `${o.count} × ` : ''}${itemName(o.item)}`,
        };
      return {
        done: false,
        note: o.type === 'investigate' ? 'Not investigated yet' : 'Not done yet',
      };
    }
    case 'discover': {
      const found = rec?.zones.some((z) => z.key === zoneKey(o.where));
      return found
        ? { done: !o.survive, note: `Found${after}` }
        : { done: false, note: 'Not found yet' };
    }
    case 'eliminate': {
      const n = (rec?.kills ?? []).filter(
        (k) =>
          isTarget(k, o.targets, loadEnemies().types) && killMeets(items, k, o.conditions, map),
      ).length;
      const total = o.oneRaid ? n : Math.min(goal, got + n);
      return {
        done: false,
        note: `${total} / ${goal}${o.oneRaid ? ' this raid' : ''}${n ? after : ''}`,
      };
    }
    case 'survive':
      return { done: false, note: 'Get out to count it' };
    case 'extract': {
      const held = player.gear.quest?.find((x) => x.item === o.item);
      if (held?.banked) return { done: false, note: 'In your quest items: now get out' };
      if (held) return { done: false, note: 'Got it: now get out' };
      return { done: false, note: o.find ? '' : 'Not found yet' };
    }
  }
}

export function RaidQuests({
  items,
  profile,
  quests,
  sim,
  player,
  map,
}: {
  items: ItemDb;
  profile: Profile;
  quests: readonly QuestDef[];
  sim: SimState;
  player: Character;
  /** The raid's map id. */
  map: string;
}): ReactNode {
  const { here, elsewhere } = raidQuests(quests, profile, map);
  const active = [...here, ...elsewhere];
  const itemName = (id: string): string => items.get(id)?.name ?? id;
  const pouch = player.gear.quest ?? [];
  if (!active.length && !pouch.length)
    return <div className="raid-empty">No active quests. Accept them from the menu.</div>;
  const placeText = (q: QuestDef): string => {
    if (questStatus(profile, q) === 'ready') return 'Ready to hand in';
    const at = questPlace(profile, q, map);
    return at === 'base' ? 'Between raids' : at === 'any' ? 'Any map' : mapWords(at);
  };
  const card = (q: QuestDef, away = false): ReactNode => (
    <li key={q.id} className={`quests-quest active${away ? ' away' : ''}`}>
      <div className="quests-head">
        <span className="quests-title">
          <span className="quests-name">{q.name}</span>
          <span className="quests-place">{placeText(q)}</span>
        </span>
      </div>
      <ul className="quests-objectives">
        {q.objectives.map((o) => {
          const s = standing(items, profile, sim, player, map, q, o);
          const found = o.type === 'extract' && (s.done || pouchCount(player.gear, o.item) > 0);
          return [
            o.type === 'extract' && o.find && (
              <li key={`${o.id}/find`} className={found ? 'done' : ''}>
                <span className="quests-tick">{found ? '✓' : '○'}</span>
                <span className="quests-objective">{o.find}</span>
              </li>
            ),
            <li key={o.id} className={s.done ? 'done' : ''}>
              <span className="quests-tick">{s.done ? '✓' : '○'}</span>
              <span className="quests-objective">
                {objectiveText(items, o)}
                {s.note && !away && <span className="raid-quests-note">{s.note}</span>}
              </span>
            </li>,
          ];
        })}
      </ul>
    </li>
  );
  return (
    <div className="raid-quests">
      {pouch.length > 0 && (
        <div className="raid-pouch">
          <div className="quests-head">
            <span className="quests-name">Quest items</span>
          </div>
          <ul className="quests-objectives">
            {pouch.map((x) => {
              const forWhat = active.find((q) =>
                q.objectives.some((o) => 'item' in o && o.item === x.item),
              );
              return (
                <li key={`${x.item}/${x.banked ? 'b' : 'n'}`} className={x.banked ? 'done' : ''}>
                  <span className="quests-tick">{x.banked ? '✓' : '!'}</span>
                  <span className="quests-objective">
                    {itemName(x.item)}
                    {x.count > 1 && ` ×${x.count}`}
                    {forWhat && <span className="raid-quests-note"> · {forWhat.name}</span>}
                    <span className="raid-quests-note">
                      {' '}
                      · {x.banked ? 'banked: kept if you die' : 'get out with it to keep it'}
                    </span>
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
      {here.length > 0 && <ul className="quests-list">{here.map((q) => card(q))}</ul>}
      {elsewhere.length > 0 && (
        <>
          <h3 className="raid-quests-head">Not for this raid</h3>
          <ul className="quests-list">{elsewhere.map((q) => card(q, true))}</ul>
        </>
      )}
      <p className="raid-note">
        Investigating, using spots, finds and kills count even if you die, unless the objective says
        to get out. A quest item counts once you get out with it; then it's banked until a later
        step uses it, kept even if you die.
      </p>
    </div>
  );
}
