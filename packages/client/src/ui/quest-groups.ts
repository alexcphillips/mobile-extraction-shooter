import {
  handOverCount,
  isRaidObjective,
  objectiveGoal,
  objectiveMap,
  objectiveProgress,
  questStatus,
  questUnderLevel,
  stepOpen,
  type Profile,
  type QuestDef,
  type QuestObjective,
  type QuestStatus,
} from '@mes/shared';

/*
 * How the quest screens sort a player's quests: what can be handed in, what's under way by
 * where its next step is, then what's new. Quests not open yet are left out.
 */

/** A quest with how it stands and where its next step is, in words. */
export interface QuestEntry {
  q: QuestDef;
  status: QuestStatus;
  place?: string;
}

/** Whether an objective has all it asks for. */
export const objectiveDone = (p: Profile, q: QuestDef, o: QuestObjective): boolean =>
  objectiveProgress(p, q, o) >= objectiveGoal(o);

/** The objectives that can be worked on now. */
const nextSteps = (p: Profile, q: QuestDef): QuestObjective[] =>
  q.objectives.filter((o) => !objectiveDone(p, q, o) && stepOpen(p, q, o));

/** Whether an objective is worked on in a raid: done there, or needing items the stash lacks. */
const inRaid = (p: Profile, q: QuestDef, o: QuestObjective): boolean =>
  isRaidObjective(o) ||
  (o.type === 'handOver' && handOverCount(p, o) < objectiveGoal(o) - objectiveProgress(p, q, o));

/**
 * Where a quest's next steps are: a map's id, "any" for any map, or "base" when all that's
 * left now is done between raids (paying, building, or handing over what's in the stash).
 * In a raid on `here`, a step that can be done there comes before one on another map.
 */
export function questPlace(p: Profile, q: QuestDef, here?: string): string {
  const next = nextSteps(p, q);
  if (here !== undefined) {
    if (next.some((o) => objectiveMap(o) === here)) return here;
    if (next.some((o) => objectiveMap(o) === undefined && inRaid(p, q, o))) return 'any';
  }
  for (const o of next) {
    const map = objectiveMap(o);
    if (map !== undefined) return map;
  }
  return next.some((o) => inRaid(p, q, o)) ? 'any' : 'base';
}

/** The open quests sorted for a raid: those with a step to do on its map, and the rest. */
export function raidQuests(
  quests: readonly QuestDef[],
  p: Profile,
  map: string,
): { here: QuestDef[]; elsewhere: QuestDef[] } {
  const thisMap: QuestDef[] = [];
  const anyMap: QuestDef[] = [];
  const elsewhere: QuestDef[] = [];
  for (const q of quests) {
    const status = questStatus(p, q);
    if (status !== 'active' && status !== 'ready') continue;
    const place = questPlace(p, q, map);
    if (place === map) thisMap.push(q);
    else if (place === 'any') anyMap.push(q);
    else elsewhere.push(q);
  }
  return { here: [...thisMap, ...anyMap], elsewhere };
}

/** The open quests in the order to look at them: ready, under way by place, then new. */
export function openQuests(
  quests: readonly QuestDef[],
  p: Profile,
  /** The maps in their order, by id and name. */
  maps: ReadonlyMap<string, string>,
): QuestEntry[] {
  const order = ['base', ...maps.keys(), 'any'];
  return quests
    .map((q) => ({ q, status: questStatus(p, q), at: questPlace(p, q) }))
    .filter((e) => e.status in RANK)
    .sort((a, b) => RANK[a.status]! - RANK[b.status]! || order.indexOf(a.at) - order.indexOf(b.at))
    .map(({ q, status, at }) => ({
      q,
      status,
      place: at === 'base' ? 'Between raids' : at === 'any' ? 'Any map' : (maps.get(at) ?? at),
    }));
}

const RANK: Partial<Record<QuestStatus, number>> = { ready: 0, active: 1, available: 2 };

/**
 * The PMC level that opens the next quest held back by level alone, or null when none is.
 * It's all a player is told of quests to come.
 */
export function nextQuestLevel(quests: readonly QuestDef[], p: Profile): number | null {
  const levels = quests
    .filter((q) => questUnderLevel(p, q) && questStatus(p, q) === 'locked')
    .filter((q) => q.requires.every((r) => p.quests[r]?.status === 'done'))
    .map((q) => q.minLevel ?? 1);
  return levels.length ? Math.min(...levels) : null;
}
