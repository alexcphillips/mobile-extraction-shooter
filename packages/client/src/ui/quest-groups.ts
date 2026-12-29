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

/**
 * Where a quest's next steps are: a map's id, "any" for any map, or "base" when all that's
 * left now is done between raids (paying, building, or handing over what's in the stash).
 */
export function questPlace(p: Profile, q: QuestDef): string {
  const next = q.objectives.filter((o) => !objectiveDone(p, q, o) && stepOpen(p, q, o));
  for (const o of next) {
    const map = objectiveMap(o);
    if (map !== undefined) return map;
  }
  const inRaid = next.some(
    (o) =>
      isRaidObjective(o) ||
      (o.type === 'handOver' &&
        handOverCount(p, o) < objectiveGoal(o) - objectiveProgress(p, q, o)),
  );
  return inRaid ? 'any' : 'base';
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
