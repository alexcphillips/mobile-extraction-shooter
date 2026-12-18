import { SourceList, UsageList } from '../pieces/usage-source';
import { dropButton, sellButton, splitButton } from '../buttons';
import type { PanelContext, Section } from '../section';
import { sourceOf, usageOf } from '../sources';

/**
 * Material items (features/item-details.md → Material items): loot with a category, the
 * hangar's and barters' inputs. Sell, Source, Usage, then Split when it stacks (else an
 * empty cell) and Drop in a raid; no rows of their own.
 */
export function materialSection(ctx: PanelContext): Section {
  return {
    buttons: [
      sellButton(ctx),
      { id: 'source', label: 'Source', icon: 'source', onPress: () => ctx.open('source') },
      { id: 'usage', label: 'Usage', icon: 'usage', onPress: () => ctx.open('usage') },
      splitButton(ctx),
      dropButton(ctx.own),
    ],
    attached: (view) => {
      const { items, def, player } = ctx;
      if (view === 'usage')
        return {
          title: 'Usage',
          body: <UsageList usage={usageOf(items, ctx.quests, def.id, player)} />,
        };
      const go = player?.goMarket;
      return {
        title: 'Source',
        body: (
          <SourceList
            id={def.id}
            source={sourceOf(items, def.id, true, player)}
            inRaid={ctx.inRaid}
            onMarket={go && (() => go(def.id))}
          />
        ),
      };
    },
  };
}
