import { dropButton } from '../buttons';
import { StatLines } from '../pieces/stat-lines';
import type { PanelContext, Section } from '../section';
import { usageOf } from '../sources';

/*
 * Quest items (features/item-details.md → Small types): Drop in a raid, nothing to sell or
 * buy; the quests that want it, each with what it asks.
 */

export function questSection(ctx: PanelContext): Section {
  const { items, quests, def, player } = ctx;
  // One line a quest, its objectives for the item together.
  const wants = new Map<string, string[]>();
  for (const [quest, objective] of usageOf(items, quests, def.id, player).quests)
    wants.set(quest, [...(wants.get(quest) ?? []), objective]);
  return {
    buttons: [dropButton(ctx.own)],
    rows: wants.size > 0 && (
      <StatLines
        lines={[...wants].map(([quest, asks]) => ({ label: quest, value: asks.join('; ') }))}
      />
    ),
  };
}
