import { dropButton, sellButton, splitButton } from '../buttons';
import { SourceList } from '../pieces/usage-source';
import type { PanelButton, PanelContext, Section } from '../section';
import { sourceOf } from '../sources';

/*
 * What the smaller types share (features/item-details.md → The shell): the Source button and
 * its attached panel, and the plain section for loot that's neither material nor money.
 */

/** Source: opens the Source panel. */
export function sourceButton(ctx: PanelContext): PanelButton {
  return { id: 'source', label: 'Source', icon: 'source', onPress: () => ctx.open('source') };
}

/** The Source panel (usage-and-source.md → Source); hotspot maps for materials and keys. */
export function sourceAttached(
  ctx: PanelContext,
  hotspots = false,
): NonNullable<Section['attached']> {
  return (view) => {
    if (view !== 'source') return null;
    const { items, def, player } = ctx;
    const go = player?.goMarket;
    return {
      title: 'Source',
      body: (
        <SourceList
          id={def.id}
          source={sourceOf(items, def.id, hotspots, player)}
          inRaid={ctx.inRaid}
          onMarket={go && (() => go(def.id))}
        />
      ),
    };
  };
}

/** Loot without a category: Sell, Source, Split when it stacks, Drop in a raid. */
export function plainSection(ctx: PanelContext): Section {
  return {
    buttons: [sellButton(ctx), sourceButton(ctx), splitButton(ctx), dropButton(ctx.own)],
    attached: sourceAttached(ctx),
  };
}
