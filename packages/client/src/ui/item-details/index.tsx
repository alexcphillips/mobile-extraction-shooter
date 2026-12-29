import {
  ATTACHMENT_SLOTS,
  createItem,
  isMoney,
  itemDef,
  foundCount,
  itemSize,
  sellPrice,
  type Item,
  type ItemDb,
  type QuestDef,
} from '@mes/shared';
import { useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react';
import { itemPortrait } from '../../render/item-portrait';
import { settings } from '../../settings';
import { favorites, toggleFavorite } from '../favorites';
import { colorOf } from '../levels';
import { useMarketPrice, useMarketPrices } from '../market-prices';
import { useDock } from './dock';
import { kindOf } from './kind';
import { AttachedPanel } from './pieces/attached-panel';
import { DetailsOverlay } from './pieces/details-overlay';
import { ButtonGrid } from './pieces/button-grid';
import { Flavor, PLACEHOLDER_FLAVOR } from './pieces/flavor';
import { SellModal } from './pieces/sell-modal';
import { SplitSection } from './pieces/split';
import { TitleRow, TopBlock } from './pieces/top-block';
import type { OwnActions, PanelContext, PanelView } from './section';
import type { PlayerView } from './sources';
import { sectionFor } from './types';
import { weightText } from './weight';

export { kgText } from './weight';
export type { ArmorActions, GunActions, OwnActions } from './section';
export type { PlayerView } from './sources';

/*
 * The item panel (features/item-details.md): one shell for every item type. The top block,
 * then the type's buttons (or the split section in their place), its rows and the flavor
 * text; what a button opens sits beside it. In the inventory it's a narrow window with no
 * backdrop, moved by its title row (dock.ts), so the grids stay usable; on an item's market
 * page it's a column of the page; elsewhere a card over a scrim.
 */
export function ItemDetails({
  items,
  item,
  quests,
  buyFor,
  extra,
  actions,
  panel = false,
  inline = false,
  inRaid = false,
  own,
  player,
  onShow,
  onClose,
}: {
  items: ItemDb;
  item: Item;
  /** To show the quests that want it. */
  quests?: readonly QuestDef[] | undefined;
  /** On a vendor's offer: what it costs. */
  buyFor?: number | undefined;
  /** Under the rows: a gun's attachment slots, until guns get their section. */
  extra?: ReactNode;
  /** Along the bottom: the caller's own (a vendor offer's buying, a type's old buttons). */
  actions?: ReactNode;
  /** A panel placed by its parent, with no backdrop (the inventory's), not a card over everything. */
  panel?: boolean;
  /**
   * A column of the page it's on (the market's), filling its parent: its stats come right
   * under the picture, to compare while buying, and Escape is the page's.
   */
  inline?: boolean;
  /** In a raid: out-of-raid buttons hide, and Drop shows. */
  inRaid?: boolean;
  /** The player's own copy and what can be done to it; left out on an offer. */
  own?: OwnActions | undefined;
  /** The player, out of raid, for Usage and Source; left out in a raid. */
  player?: PlayerView | undefined;
  /** Opens another item asked for in the panel (a gun a part fits) in the page's own way. */
  onShow?: ((item: string) => void) | undefined;
  onClose: () => void;
}): ReactNode {
  const def = itemDef(items, item.item);
  const [opened, setOpened] = useState<{ item: Item; view: PanelView } | null>(null);
  // Another item's panel shown in this one's place, for the item it was opened from.
  const [shown, setShown] = useState<{ from: Item; item: Item } | null>(null);
  // A view belongs to the item it was opened on: another item starts closed.
  const view = opened?.item === item ? opened.view : null;
  const dock = useDock();
  const favs = useSyncExternalStore((f) => settings.subscribe(f), favorites);
  const market = useMarketPrice(def.id);
  const prices = useMarketPrices();
  // A gun's fitted parts at the market's prices, beside the bare gun's (guns.md → Top block).
  let parts = 0;
  for (const s of ATTACHMENT_SLOTS) {
    const p = item.attachments?.[s];
    if (p) parts += prices[p] ?? 0;
  }
  const vendor = sellPrice(items, item);
  const showing = shown?.from === item;
  useEffect(() => {
    // Before a page's own Escape (which would go back, on the main menu's pages): an
    // attached panel or the split closes first, then the panel.
    const onKey = (e: KeyboardEvent): void => {
      // The Sell modal and the Details overlay handle their own.
      // A panel shown in this one's place handles its own, going back here.
      if (e.code !== 'Escape' || view === 'sell' || view === 'details' || showing) return;
      if (inline && !view) return;
      e.stopPropagation();
      if (view) setOpened(null);
      else onClose();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose, view, showing, inline]);
  const attachments = item.attachments;
  const fitted = attachments && ATTACHMENT_SLOTS.map((s) => attachments[s]).join(' ');
  const picture = useMemo(
    // Drawn at its own shape, so a long gun fills the top block's band whole.
    () => itemPortrait(items, item, itemSize(items, item)),
    // A gun's picture changes with its attachments; nothing else changes it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [items, item.item, fitted, item.folded],
  );
  const ctx: PanelContext = {
    items,
    item,
    def,
    quests: quests ?? [],
    inRaid,
    own,
    player,
    view,
    open: (v) => setOpened({ item, view: v }),
    close: () => setOpened(null),
    show: onShow ?? ((id) => setShown({ from: item, item: createItem(items, id) })),
  };
  const section = sectionFor(ctx);
  const attached =
    view && view !== 'split' && view !== 'sell' && view !== 'details'
      ? (section.attached?.(view) ?? null)
      : null;
  const details = view === 'details' ? (section.details?.() ?? null) : null;
  const selling = view === 'sell' ? own?.sell : null;
  const close = (): void => setOpened(null);
  const split = view === 'split' ? own?.split : null;
  if (shown && showing)
    return (
      <ItemDetails
        items={items}
        item={shown.item}
        quests={quests}
        panel={panel}
        inRaid={inRaid}
        player={player}
        onClose={() => setShown(null)}
      />
    );
  const card = (
    <div
      ref={panel ? dock.ref : undefined}
      className={`item-details${panel ? ' docked' : ''}${inline ? ' is-inline' : ''}${panel && dock.right ? ' is-right' : ''}`}
      role="dialog"
      aria-label={def.name}
      style={{ borderTopColor: colorOf(def), ...(panel && dock.style) }}
      {...(panel && {
        onPointerDown: dock.onPointerDown,
        onPointerMove: dock.onPointerMove,
        onPointerUp: dock.onPointerUp,
        onPointerCancel: dock.onPointerUp,
      })}
    >
      <TitleRow
        name={def.name}
        favorite={favs.has(def.id)}
        onFavorite={() => toggleFavorite(def.id)}
        onClose={onClose}
      />
      <div className="item-details-scroll">
        <TopBlock
          vendor={vendor > 0 && def.type !== 'quest' && !isMoney(items, def.id) ? vendor : null}
          category={kindOf(def)}
          market={market}
          parts={parts}
          buyFor={buyFor}
          weight={weightText(items, item, def.weight)}
          found={foundCount(item)}
          count={item.count}
          size={itemSize(items, item)}
          color={colorOf(def)}
          picture={picture}
          first={inline && <div className="idp-top-first">{section.rows}</div>}
        />
        {split ? (
          <SplitSection
            stack={item.count}
            onCancel={close}
            onSplit={(n) => {
              close();
              split.run(n);
            }}
          />
        ) : (
          <ButtonGrid
            // No copy of your own there, so no empty place where Sell would be.
            buttons={inline ? section.buttons.filter((b) => b) : section.buttons}
            inRaid={inRaid}
          />
        )}
        {!inline && section.rows}
        {extra}
        <Flavor text={PLACEHOLDER_FLAVOR} />
      </div>
      {actions && <footer className="item-details-actions">{actions}</footer>}
      {attached && (
        <AttachedPanel title={attached.title} onClose={close}>
          {attached.body}
        </AttachedPanel>
      )}
      {details && (
        <DetailsOverlay title={details.title} onClose={close}>
          {details.body}
        </DetailsOverlay>
      )}
      {selling && (
        <SellModal
          items={items}
          item={item}
          picture={picture}
          color={colorOf(def)}
          sell={selling}
          list={own?.list ?? null}
          onClose={close}
        />
      )}
    </div>
  );
  if (panel || inline) return card;
  return (
    <div
      className="item-details-back"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {card}
    </div>
  );
}
