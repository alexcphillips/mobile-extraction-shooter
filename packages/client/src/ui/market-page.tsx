import {
  MARKET,
  levelOf,
  type ItemDb,
  type MyMarketResponse,
  type ProfileResponse,
  type QuestDef,
} from '@mes/shared';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { AccountError, call } from '../account';
import type { PlayerView } from './item-details';
import { Page, TabBar, type PageBar } from './kit';
import { Buy } from './market/buy';
import { ItemPage, type MarketActions } from './market/item-page';
import { getJson, type ItemSpot } from './market/pieces';
import { Sell, fillable } from './market/sell';
import { Trades } from './market/trades';

/*
 * The player market (features/market.md), after Tarkov's flea market. Three tabs: Buy (what's
 * for sale, a tile per item), Sell (what in the stash can go, and what buyers want) and My
 * trades (listings and buy orders). Any item in them opens the same page (market/item-page.tsx):
 * its details beside its listings, its buy orders and listing your own. The money and items
 * waiting are collected whenever the market opens.
 */

type Tab = 'buy' | 'sell' | 'trades';

/** Where the market opens: an item's page, or a set of items as one tile each. */
export type MarketStart = string | { ids: readonly string[]; label: string } | null | undefined;

export function MarketPage({
  items,
  quests,
  me,
  player,
  notice,
  onBack,
  bar,
  onCollect,
  start,
  onShow,
  ...actions
}: {
  items: ItemDb;
  quests: readonly QuestDef[];
  me: ProfileResponse;
  /** The player and where an item's links go, for its details. */
  player: PlayerView;
  notice: string | null;
  onBack: () => void;
  bar: PageBar;
  onCollect: () => Promise<void>;
  /** Opens on an item (an item's Source), or on a set of them (a gun's rounds). */
  start?: MarketStart;
  /** What shows now, so coming back to the market from an item's link opens on it again. */
  onShow: (at: MarketStart) => void;
} & MarketActions): ReactNode {
  const [tab, setTab] = useState<Tab>('buy');
  // The items open, each from the one before (a gun from a part that fits it).
  const [trail, setTrail] = useState<readonly ItemSpot[]>(() =>
    typeof start === 'string' ? [{ item: start }] : [],
  );
  // The item a link opened the market on, if one did: Back from it leaves the market for where the link was.
  const [linked] = useState(trail[0]);
  const [within] = useState(start && typeof start !== 'string' ? start : null);
  const [mine, setMine] = useState<MyMarketResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refresh, setRefresh] = useState(0);
  const profile = me.profile;
  const locked = levelOf(profile.xp) < MARKET.level;
  const have = useMemo(() => fillable(items, profile), [items, profile]);

  const go = (to: readonly ItemSpot[]): void => {
    setTrail(to);
    onShow(to.at(-1)?.item ?? within);
  };
  const open = (spot: ItemSpot): void => go([...trail, spot]);
  const close = (): void => go(trail.slice(0, -1));
  const spot = trail.at(-1);

  // An error stands until something else happens, or it would hide every later notice.
  useEffect(() => {
    setError(null);
  }, [notice, me.version]);

  // Your trades afresh whenever the profile changes; anything waiting is collected.
  useEffect(() => {
    let live = true;
    getJson<MyMarketResponse>('/market/mine').then(
      (m) => {
        if (!live) return;
        setMine(m);
        if ((m.sales > 0 || m.returns > 0 || m.bought > 0 || m.refunds > 0) && !me.raid)
          void onCollect();
      },
      (err: unknown) => live && setError(err instanceof AccountError ? err.message : String(err)),
    );
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me.version, refresh]);

  const up = (all: readonly { status: string }[] | undefined): number =>
    all?.filter((x) => x.status === 'open').length ?? 0;
  const slotsLeft = Math.max(0, MARKET.maxListings - up(mine?.listings));
  /** Cancels a listing or an order; collecting brings back what was in it. */
  const cancel = async (path: string): Promise<void> => {
    setError(null);
    try {
      await call('POST', path);
    } catch (err) {
      if (!(err instanceof AccountError)) throw err;
      setError(err.message);
    }
    setRefresh((n) => n + 1);
  };
  return (
    <Page
      title="Market"
      className="vendors market"
      onBack={spot && spot !== linked ? close : onBack}
      current="market"
      bar={bar}
      notice={error ?? notice}
    >
      {spot && (
        <ItemPage
          key={`${trail.length}:${spot.item}`}
          items={items}
          me={me}
          quests={quests}
          player={player}
          spot={spot}
          locked={locked}
          have={have.get(spot.item) ?? 0}
          listingsFull={slotsLeft === 0}
          ordersFull={up(mine?.orders) >= MARKET.maxOrders}
          actions={actions}
          onShow={(item) => open({ item })}
          onClose={close}
        />
      )}
      {/* Kept under an open item, so closing it comes back to the same search and scroll. */}
      <div className="market-tabs" hidden={!!spot}>
        <TabBar
          tabs={[
            { id: 'buy', label: 'Buy' },
            { id: 'sell', label: 'Sell' },
            { id: 'trades', label: 'My trades' },
          ]}
          value={tab}
          onChange={(t) => setTab(t as Tab)}
        />
        <section className="market-main">
          {tab === 'buy' && (
            <Buy items={items} version={me.version} locked={locked} start={within} onOpen={open} />
          )}
          {tab === 'sell' && (
            <Sell
              items={items}
              profile={profile}
              version={me.version}
              locked={locked}
              slotsLeft={slotsLeft}
              have={have}
              onOpen={open}
            />
          )}
          {tab === 'trades' && (
            <Trades
              items={items}
              mine={mine}
              onCancel={(l) => cancel(`/market/${encodeURIComponent(l.id)}/cancel`)}
              onCancelOrder={(o) => cancel(`/market/orders/${encodeURIComponent(o.id)}/cancel`)}
              onCollect={async () => {
                await onCollect();
                setRefresh((n) => n + 1);
              }}
              onOpen={open}
            />
          )}
        </section>
      </div>
    </Page>
  );
}
