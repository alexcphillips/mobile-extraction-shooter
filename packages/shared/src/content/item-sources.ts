import { questsFor } from '../quests';
import type { HangarModuleDef } from './hangar';
import type { QuestDef, QuestObjective } from './quests';
import type { VendorDef } from './vendors';

/*
 * What wants an item, for its details' Usage panel: worked out from content, never written
 * by hand, so it can't go stale. Hangar upgrade costs go in its uses.
 */

/** The Hangar's content, for the upgrades an item is in. */
export interface HangarContent {
  modules: ReadonlyMap<string, HangarModuleDef>;
}

export interface ItemUsage {
  /** Quest objectives that want it (to hand over, or bring out). */
  quests: { quest: QuestDef; objective: QuestObjective }[];
  /**
   * Vendor barters that take it: the vendor (name and id), the offer's index in its
   * `sells`, its level, what it gives, how many of this it takes and every input it takes.
   */
  barters: {
    vendor: string;
    vendorId: string;
    offer: number;
    level: number;
    item: string;
    count: number;
    inputs: { item: string; count: number }[];
  }[];
  /** Hangar upgrades that cost it: each module (name and id) with how many each level takes. */
  upgrades: { module: string; id: string; levels: { level: number; count: number }[] }[];
}

/** What wants an item: quests, and vendors' barters and the Hangar's upgrades if given. */
export function itemUsage(
  quests: readonly QuestDef[],
  item: string,
  hangar?: HangarContent,
  vendors: Iterable<VendorDef> = [],
): ItemUsage {
  const barters: ItemUsage['barters'] = [];
  for (const v of vendors)
    v.sells.forEach((o, offer) => {
      const b = o.barter?.find((x) => x.item === item);
      if (b)
        barters.push({
          vendor: v.name,
          vendorId: v.id,
          offer,
          level: o.level ?? 1,
          item: o.item,
          count: b.count,
          inputs: o.barter!.map((x) => ({ item: x.item, count: x.count })),
        });
    });
  const upgrades: ItemUsage['upgrades'] = [];
  if (hangar) {
    for (const m of hangar.modules.values()) {
      const levels: { level: number; count: number }[] = [];
      m.levels.forEach((l, i) => {
        const c = l.cost.find((x) => x.item === item);
        if (c) levels.push({ level: i + 1, count: c.count });
      });
      if (levels.length) upgrades.push({ module: m.name, id: m.id, levels });
    }
  }
  return { quests: questsFor(quests, item), barters, upgrades };
}
