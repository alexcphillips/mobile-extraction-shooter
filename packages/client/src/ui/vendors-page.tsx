import {
  MAX_BUY,
  VENDOR_LEVELS,
  barterCost,
  buyPrice,
  itemDef,
  itemSize,
  newStashItem,
  nextRestock,
  boughtNow,
  standingOf,
  vendorKnown,
  vendorLevel,
  vendorStock,
  type Item,
  type ItemDb,
  type ProfileResponse,
  type QuestDef,
  type VendorDef,
  type VendorStanding,
} from '@mes/shared';
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { itemPortrait } from '../render/item-portrait';
import { ItemDetails, type PlayerView } from './item-details';
import { ROMAN } from './kit/parts';
import {
  Button,
  ChipRow,
  ConfirmButton,
  Empty,
  Icon,
  ItemCard,
  Modal,
  Money,
  ProgressBar,
  TabBar,
  Tools,
  type PageBar,
  Page,
} from './kit';
import { formatMoney } from './money';
import { TraderQuests, vendorQuestCounts } from './quests-page';
import { colorOf } from './raid-screen';
import {
  clusterOf,
  goodsOf,
  mainOffer,
  sellsLine,
  shelfOf,
  shelve,
  type Good,
} from './shop-shelves';
import { searcher } from './stash-search';

/*
 * The vendors page between raids. It opens on the hub: a card for each vendor, in its color,
 * with its level, the progress to the next and its quests ready to hand in or new. A vendor
 * opens on its own page (docs/ui.md, Vendor shop): the vendors down a narrow rail, then one
 * panel with its Shop and Quests tabs and, in a line, what its next level takes. The shop
 * shows what can be bought now, on shelves by kind, a card per item whichever ways it's paid
 * for; what later levels open is folded under it, a line a level. A tap opens the item's
 * details, with how to pay and how many. Stock is unlimited; selling is done from the stash.
 */

type Sort = 'kind' | 'cheap' | 'dear' | 'name';
const SORTS: readonly [Sort, string][] = [
  ['kind', 'Kind'],
  ['cheap', 'Price ↑'],
  ['dear', 'Price ↓'],
  ['name', 'Name'],
];

/** The gap between cards, as .vendors-grid has it, in px. */
const CARD_GAP = 6;

type Tab = 'shop' | 'quests';

export function VendorsPage({
  vendors,
  items,
  quests,
  me,
  notice,
  onBack,
  bar,
  onBuy,
  onAccept,
  onHandOver,
  onComplete,
  start,
  filter,
  player,
}: {
  vendors: readonly VendorDef[];
  items: ItemDb;
  quests: readonly QuestDef[];
  me: ProfileResponse;
  notice: string | null;
  onBack: () => void;
  bar: PageBar;
  /** Buys `times` of an offer by its index; resolves when bought or refused. */
  onBuy: (vendor: VendorDef, offer: number, times: number) => Promise<void>;
  /** Each resolves when done or refused. */
  onAccept: (q: QuestDef) => Promise<void>;
  onHandOver: (q: QuestDef, objective: string) => Promise<void>;
  onComplete: (q: QuestDef) => Promise<void>;
  /** Opens on a vendor's offer with its details (an item's Usage or Source barter). */
  start?: { vendor: string; offer: number } | null | undefined;
  /**
   * Opens on what every vendor offers of a set of items (a gun's rounds while the market
   * is locked), named by its label, in the hub's place until cleared.
   */
  filter?: { ids: readonly string[]; label: string } | null | undefined;
  /** The player, for an offer's Usage and Source. */
  player?: PlayerView | undefined;
}): ReactNode {
  // The vendor open, by id; null is the hub.
  const [open, setOpen] = useState<string | null>(start?.vendor ?? null);
  // The offer a vendor opens on: from `start`, or one picked from the filtered view.
  const [opening, setOpening] = useState(start ?? null);
  const [within, setWithin] = useState(filter ?? null);
  const [tab, setTab] = useState<Tab>('shop');
  // The open vendor's About: who they are and the next level in full.
  const [about, setAbout] = useState(false);
  // The time, for a pool vendor's stock and its countdown.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);
  const profile = me.profile;
  const counts = (v: VendorDef) => vendorQuestCounts(quests, profile, v.id);
  // A vendor opens on its quests when one is ready to hand in, else on its shop.
  const show = (v: VendorDef): void => {
    setTab(counts(v).ready ? 'quests' : 'shop');
    setOpen(v.id);
  };
  const known = (v: VendorDef): boolean => vendorKnown(profile, v);
  const vendor = vendors.find((v) => v.id === open && known(v));
  // What a vendor has for this player now: all it sells, or a pool vendor's draw.
  const stock = (v: VendorDef): number[] =>
    vendorStock(v, items, now, me.shopper, vendorLevel(v, standingOf(profile, v.id)));

  if (!vendor && within) {
    const ids = new Set(within.ids);
    const has = (v: VendorDef): number[] => stock(v).filter((i) => ids.has(v.sells[i]!.item));
    const shown = vendors.filter((v) => known(v) && has(v).length);
    return (
      <Page
        title="Vendors"
        className="vendors traders"
        onBack={onBack}
        current="vendors"
        bar={bar}
        notice={notice}
      >
        <div className="vendors-within">
          <h2>{within.label}</h2>
          <Button onClick={() => setWithin(null)}>All vendors</Button>
        </div>
        {shown.length ? (
          shown.map((v) => {
            const lvl = vendorLevel(v, standingOf(profile, v.id));
            return (
              <section key={v.id} className="vendors-within-vendor">
                <h3>{v.name}</h3>
                <ul className="vendors-grid">
                  {goodsOf(v, has(v)).map((g) => (
                    <GoodCard
                      key={mainOffer(g)}
                      items={items}
                      vendor={v}
                      good={g}
                      item={newStashItem(items, v.sells[mainOffer(g)]!)}
                      level={lvl}
                      profile={profile}
                      onClick={() => {
                        setOpening({ vendor: v.id, offer: mainOffer(g) });
                        setTab('shop');
                        setOpen(v.id);
                      }}
                    />
                  ))}
                </ul>
              </section>
            );
          })
        ) : (
          <Empty>No vendor you know sells these.</Empty>
        )}
      </Page>
    );
  }

  if (!vendor) {
    return (
      <Page
        title="Vendors"
        className="vendors traders"
        onBack={onBack}
        current="vendors"
        bar={bar}
        notice={notice}
      >
        <ul className="trader-hub" aria-label="Vendors">
          {vendors.map((v, i) =>
            known(v) ? (
              <TraderTile
                key={v.id}
                vendor={v}
                sells={sellsLine(items, v)}
                index={i}
                standing={standingOf(profile, v.id)}
                counts={counts(v)}
                onClick={() => show(v)}
              />
            ) : (
              <UnknownTile key={v.id} index={i} hint={unknownHint(v, vendors, quests, profile)} />
            ),
          )}
        </ul>
      </Page>
    );
  }

  const level = vendorLevel(vendor, standingOf(profile, vendor.id));
  const standing = standingOf(profile, vendor.id);
  return (
    <Page
      overline="Vendor"
      title={vendor.name}
      className="vendors traders"
      onBack={() => setOpen(null)}
      current="vendors"
      bar={bar}
      notice={notice}
      escape={!about}
    >
      <div className="trader-layout" style={{ ['--vendor' as string]: colorOf2(vendor) }}>
        <nav className="trader-rail" aria-label="Vendors">
          {vendors.map((v) => {
            if (!known(v))
              return (
                <button
                  key={v.id}
                  disabled
                  style={{ ['--vendor' as string]: 'var(--dim)' }}
                  aria-label="Unknown vendor"
                  title="Unknown vendor"
                >
                  <span className="trader-emblem small unknown" aria-hidden>
                    <span>?</span>
                  </span>
                  <span className="trader-rail-name">Unknown</span>
                </button>
              );
            const c = counts(v);
            return (
              <button
                key={v.id}
                className={v.id === vendor.id ? 'on' : undefined}
                style={{ ['--vendor' as string]: colorOf2(v) }}
                aria-current={v.id === vendor.id}
                aria-label={`${v.name}${c.ready ? `, ${c.ready} quests ready` : ''}${c.fresh ? `, ${c.fresh} new quests` : ''}`}
                title={v.name}
                onClick={() => show(v)}
              >
                <Emblem vendor={v} small />
                <span className="trader-rail-name">{v.name}</span>
                {c.ready ? (
                  <span className="trader-dot ready" />
                ) : c.fresh ? (
                  <span className="trader-dot new" />
                ) : null}
              </button>
            );
          })}
        </nav>
        <section className="trader-main">
          <div className="trader-strip">
            <TabBar
              tabs={[
                { id: 'shop', label: 'Shop' },
                { id: 'quests', label: 'Quests', badge: <QuestPills counts={counts(vendor)} /> },
              ]}
              value={tab}
              onChange={(id) => setTab(id as Tab)}
            />
            <button
              className="trader-level"
              aria-label={`${vendor.name}, level ${level}: about`}
              onClick={() => setAbout(true)}
            >
              <b>Level {ROMAN[level]}</b>
              <span className="trader-level-next">{nextLevelLine(vendor, standing, level)}</span>
              <Icon name="chevron" size={14} />
            </button>
          </div>
          <div className="trader-body" key={`${vendor.id}:${tab}`}>
            {tab === 'shop' ? (
              <TraderShop
                vendor={vendor}
                items={items}
                quests={quests}
                profile={profile}
                level={level}
                now={now}
                shopper={me.shopper}
                start={opening?.vendor === vendor.id ? opening.offer : undefined}
                player={player}
                onBuy={(offer, times) => onBuy(vendor, offer, times)}
              />
            ) : (
              <TraderQuests
                vendor={vendor}
                vendors={vendors}
                quests={quests}
                items={items}
                me={me}
                onAccept={onAccept}
                onHandOver={onHandOver}
                onComplete={onComplete}
              />
            )}
          </div>
        </section>
      </div>
      {about && (
        <Modal
          title={`${vendor.name} · Level ${ROMAN[level]}`}
          onCancel={() => setAbout(false)}
          actions={<Button onClick={() => setAbout(false)}>Close</Button>}
        >
          <div className="trader-about" style={{ ['--vendor' as string]: colorOf2(vendor) }}>
            {vendor.blurb && <p>{vendor.blurb}</p>}
            <Standing vendor={vendor} standing={standing} level={level} />
            {level < VENDOR_LEVELS && (
              <p className="trader-about-how">
                Rep comes from their quests, spending from what you buy here.
              </p>
            )}
          </div>
        </Modal>
      )}
    </Page>
  );
}

/** What the next level still takes, in a line: "Level II needs 0.10 rep and $12.5K spent". */
function nextLevelLine(vendor: VendorDef, standing: VendorStanding, level: number): string {
  const next = level < VENDOR_LEVELS ? vendor.levels[level - 1]! : null;
  if (!next) return 'Top level';
  const rep = next.rep - standing.rep;
  const spend = next.spent - standing.spent;
  const left = [
    rep > 0.004 && `${rep.toFixed(2)} rep`,
    spend > 0 && `${formatMoney(spend, { compact: true })} spent`,
  ].filter(Boolean);
  return `Level ${ROMAN[level + 1]} needs ${left.join(' and ')}`;
}

/** A vendor's color, or the amber the screens use. */
function colorOf2(vendor: VendorDef): string {
  return vendor.color ?? 'var(--accent)';
}

/** A vendor's mark: its initial on a hexagon in its color. */
function Emblem({ vendor, small }: { vendor: VendorDef; small?: boolean }): ReactNode {
  return (
    <span
      className={`trader-emblem${small ? ' small' : ''}`}
      style={{ ['--vendor' as string]: colorOf2(vendor) }}
      aria-hidden
    >
      <span>{vendor.name[0]}</span>
    </span>
  );
}

/** Quests ready to hand in (green) and new (red), as pills. */
function QuestPills({ counts }: { counts: { ready: number; fresh: number } }): ReactNode {
  return (
    <>
      {counts.ready > 0 && (
        <span className="trader-pill ready" title="Ready to hand in">
          {counts.ready} ready
        </span>
      )}
      {counts.fresh > 0 && (
        <span className="trader-pill new" title="New quests">
          {counts.fresh} new
        </span>
      )}
    </>
  );
}

/** What an unknown vendor waits on: its required quests not done yet, and whose they are. */
function unknownHint(
  vendor: VendorDef,
  vendors: readonly VendorDef[],
  quests: readonly QuestDef[],
  profile: ProfileResponse['profile'],
): string {
  const left = (vendor.requires ?? [])
    .filter((id) => profile.quests[id]?.status !== 'done')
    .map((id) => quests.find((q) => q.id === id))
    .filter((q): q is QuestDef => !!q);
  const names = left.map((q) => `"${q.name}"`).join(' and ');
  const givers = [...new Set(left.map((q) => vendors.find((v) => v.id === q.vendor)?.name))]
    .filter(Boolean)
    .join(' and ');
  return `Finish ${names}${givers ? ` for ${givers}` : ''} to meet them.`;
}

/** A vendor the player doesn't know yet: a "?" card saying what it waits on. */
function UnknownTile({ index, hint }: { index: number; hint: string }): ReactNode {
  return (
    <li style={{ ['--i' as string]: index }}>
      <button
        className="trader-tile unknown"
        style={{ ['--vendor' as string]: 'var(--dim)' }}
        disabled
        aria-label={`Unknown vendor. ${hint}`}
      >
        <span className="trader-tile-head">
          <span className="trader-emblem small unknown" aria-hidden>
            <span>?</span>
          </span>
          <b className="trader-tile-name">Unknown</b>
        </span>
        <span className="trader-tile-wait">{hint}</span>
      </button>
    </li>
  );
}

/**
 * A vendor on the hub, progress first (UI-6): its mark and name, its level and quest
 * pills, what it sells, then what the next level still needs as the two bars About shows.
 */
function TraderTile({
  vendor,
  sells,
  index,
  standing,
  counts,
  onClick,
}: {
  vendor: VendorDef;
  /** What it sells, in a few words. */
  sells: string;
  index: number;
  standing: VendorStanding;
  counts: { ready: number; fresh: number; active: number };
  onClick: () => void;
}): ReactNode {
  const level = vendorLevel(vendor, standing);
  return (
    <li style={{ ['--i' as string]: index }}>
      <button
        className="trader-tile"
        style={{ ['--vendor' as string]: colorOf2(vendor) }}
        aria-label={`${vendor.name}, level ${level}${counts.ready ? `, ${counts.ready} quests ready` : ''}${counts.fresh ? `, ${counts.fresh} new quests` : ''}`}
        onClick={onClick}
      >
        <span className="trader-tile-head">
          <Emblem vendor={vendor} small />
          <b className="trader-tile-name">{vendor.name}</b>
        </span>
        <span className="trader-tile-meta">
          <span className="trader-tile-ll" aria-hidden>
            Lv <b>{ROMAN[level]}</b>
          </span>
          <QuestPills counts={counts} />
        </span>
        <span className="trader-tile-sells">{sells}</span>
        <Standing vendor={vendor} standing={standing} level={level} />
        {counts.active > 0 && (
          <span className="trader-tile-sub">
            {counts.active} quest{counts.active > 1 ? 's' : ''} active
          </span>
        )}
      </button>
    </li>
  );
}

/** The vendor's standing: what the next level needs, with bars for rep and money so far. */
function Standing({
  vendor,
  standing,
  level,
}: {
  vendor: VendorDef;
  standing: VendorStanding;
  level: number;
}): ReactNode {
  const next = level < VENDOR_LEVELS ? vendor.levels[level - 1]! : null;
  if (!next)
    return <span className="trader-standing top">Top level: everything is yours to buy.</span>;
  return (
    <span className="trader-standing" aria-label={`To level ${level + 1}`}>
      <span className="trader-standing-head">To level {ROMAN[level + 1]}</span>
      <Bar
        label="Rep"
        value={standing.rep}
        need={next.rep}
        text={`${standing.rep.toFixed(2)} / ${next.rep.toFixed(2)}`}
      />
      <Bar
        label="Spent"
        value={standing.spent}
        need={next.spent}
        text={`${formatMoney(standing.spent, { compact: true })} / ${formatMoney(next.spent, { compact: true })}`}
      />
    </span>
  );
}

/** A vendor's Shop tab: what it sells you now on shelves, then each later level, folded. */
function TraderShop({
  vendor,
  items,
  quests,
  profile,
  level,
  now,
  shopper,
  start,
  player,
  onBuy,
}: {
  vendor: VendorDef;
  items: ItemDb;
  quests: readonly QuestDef[];
  profile: ProfileResponse['profile'];
  level: number;
  now: number;
  /** The player's number, for a pool vendor's draw (ProfileResponse.shopper). */
  shopper: number;
  /** The offer to open on. */
  start?: number | undefined;
  player?: PlayerView | undefined;
  onBuy: (offer: number, times: number) => Promise<void>;
}): ReactNode {
  // The offer whose details are open.
  const [inspecting, setInspecting] = useState<number | null>(start ?? null);
  const [query, setQuery] = useState('');
  const [kind, setKind] = useState('all');
  const [sort, setSort] = useState<Sort>('kind');
  // The later levels unfolded.
  const [unfolded, setUnfolded] = useState<ReadonlySet<number>>(new Set());
  // Each offer as the item it buys, to draw and search (made once per vendor).
  const wares = useMemo(() => vendor.sells.map((o) => newStashItem(items, o)), [vendor, items]);
  // What it has now: all it sells, or a pool vendor's draw for this player.
  const stock = useMemo(
    () => vendorStock(vendor, items, now, shopper, level),
    [vendor, items, now, shopper, level],
  );
  // Every kind it sells, from locked offers too, so chips don't come and go; a pool
  // vendor's are the kinds in its draw, since it could sell any.
  const kinds = useMemo(
    () =>
      shelve(items, goodsOf(vendor, vendor.pool ? stock : [...vendor.sells.keys()])).map(
        (s) => s.shelf,
      ),
    [vendor, items, stock],
  );
  // What's been bought of a pool vendor's draw: each sells once.
  const bought = boughtNow(vendor, standingOf(profile, vendor.id), now);
  const sold = (g: Good): boolean => bought.includes(g.item);
  const hit = searcher(items, query);
  const def = (g: Good) => itemDef(items, g.item);
  const price = (g: Good): number => buyPrice(items, vendor.sells[mainOffer(g)]!, vendor);
  const cluster = (g: Good): string => clusterOf(def(g));
  const goods = goodsOf(vendor, stock)
    .filter(
      (g) => (kind === 'all' || shelfOf(def(g)).id === kind) && (!hit || hit(wares[mainOffer(g)]!)),
    )
    .sort((a, b) => {
      if (sort === 'name') return def(a).name.localeCompare(def(b).name);
      // On a shelf, a class of guns or a caliber's rounds stay together, lowest level first.
      if (sort === 'kind') return cluster(a).localeCompare(cluster(b)) || a.level - b.level;
      return sort === 'cheap' ? price(a) - price(b) : price(b) - price(a);
    });
  // The shelves in the vendor's own order, whatever the sort left first.
  const order = new Map(kinds.map((k, i) => [k.id, i]));
  const open = goods.filter((g) => g.level <= level);
  const shelves = shelve(items, open).sort(
    (a, b) => order.get(a.shelf.id)! - order.get(b.shelf.id)!,
  );
  const later = Array.from({ length: VENDOR_LEVELS - level }, (_, i) => level + 1 + i)
    .map((lvl) => ({
      lvl,
      goods: shelve(
        items,
        goods.filter((g) => g.level === lvl),
      )
        .sort((a, b) => order.get(a.shelf.id)! - order.get(b.shelf.id)!)
        .flatMap((s) => s.goods),
    }))
    .filter((l) => l.goods.length);
  const grid = (list: readonly Good[]): ReactNode => (
    <ul className="vendors-grid">
      {list.map((g) => (
        <GoodCard
          key={mainOffer(g)}
          items={items}
          vendor={vendor}
          good={g}
          item={wares[mainOffer(g)]!}
          level={level}
          profile={profile}
          sold={sold(g)}
          onClick={() => setInspecting(mainOffer(g))}
        />
      ))}
    </ul>
  );
  const restock = nextRestock(vendor, now);
  const terms = [
    restock !== null && `New stock in ${duration(restock - now)}`,
    vendor.pool && 'One of each',
    vendor.markup && vendor.markup > 1 && `Prices ×${vendor.markup}`,
  ].filter(Boolean);
  // The good whose details are open, from every offer: `start` may be out of stock by now.
  const inspected =
    inspecting === null
      ? undefined
      : goodsOf(vendor, stock).find((g) => g.cash === inspecting || g.barter === inspecting);
  return (
    <>
      <Tools
        search={{ value: query, onChange: setQuery, label: `Search ${vendor.name}'s goods` }}
        {...(kinds.length > 1 && {
          chips: {
            chips: [{ id: 'all', label: 'All' }, ...kinds],
            on: kind,
            onPick: setKind,
            label: 'Show',
          },
        })}
        sort={{ options: SORTS, value: sort, onChange: setSort }}
      />
      {terms.length > 0 && <p className="trader-terms">{terms.join(' · ')}</p>}
      {sort === 'kind' && shelves.length > 1 ? (
        <Shelves>
          {shelves.map((s) => (
            <section
              key={s.shelf.id}
              aria-label={s.shelf.label}
              style={{ ['--n' as string]: s.goods.length }}
            >
              <h3 className="trader-shelf">{s.shelf.label}</h3>
              {grid(s.goods)}
            </section>
          ))}
        </Shelves>
      ) : (
        open.length > 0 && grid(sort === 'kind' ? shelves.flatMap((s) => s.goods) : open)
      )}
      {!goods.length ? (
        <Empty>Nothing here matches.</Empty>
      ) : (
        !open.length && <Empty>Nothing for level {ROMAN[level]} right now.</Empty>
      )}
      {later.map(({ lvl, goods: list }) => {
        // A search looks through every level, so what it finds shows.
        const unfold = !!hit || unfolded.has(lvl);
        return (
          <section key={lvl} aria-label={`Level ${lvl}`}>
            <button
              className="trader-later"
              aria-expanded={unfold}
              disabled={!!hit}
              onClick={() => {
                const next = new Set(unfolded);
                if (!next.delete(lvl)) next.add(lvl);
                setUnfolded(next);
              }}
            >
              <Icon name="lock" size={14} />
              <b>Level {ROMAN[lvl]}</b>
              <span>
                {list.length} {list.length === 1 ? 'item' : 'items'}
              </span>
              <Icon name="chevron" size={14} />
            </button>
            {unfold && grid(sort === 'kind' ? list : goods.filter((g) => g.level === lvl))}
          </section>
        );
      })}
      {inspecting !== null && vendor.sells[inspecting] && (
        <OfferDetails
          key={`${vendor.id}:${inspecting}`}
          items={items}
          quests={quests}
          vendor={vendor}
          good={inspected ?? goodsOf(vendor, [inspecting])[0]!}
          start={inspecting === start ? start : undefined}
          level={level}
          profile={profile}
          player={player}
          out={
            !vendor.pool
              ? undefined
              : !inspected
                ? `${vendor.name} doesn't have this right now.`
                : sold(inspected)
                  ? `Bought. ${vendor.name} has new stock in ${duration((restock ?? now) - now)}.`
                  : undefined
          }
          onBuy={onBuy}
          onClose={() => setInspecting(null)}
        />
      )}
    </>
  );
}

/**
 * The shelves, as wide as their goods, so small ones share a row. The cards are the size
 * one full-width grid would give them (--card, from the row's width), so they line up.
 */
function Shelves({ children }: { children: ReactNode }): ReactNode {
  const row = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = row.current;
    if (!el) return;
    const fit = (): void => {
      const least = parseFloat(getComputedStyle(el).getPropertyValue('--card-min'));
      const cards = Math.max(1, Math.floor((el.clientWidth + CARD_GAP) / (least + CARD_GAP)));
      const each = (el.clientWidth - CARD_GAP * (cards - 1)) / cards;
      // A hair under, so rounding never wraps the last card.
      el.style.setProperty('--card', `${Math.floor(each * 100) / 100}px`);
    };
    fit();
    const seen = new ResizeObserver(fit);
    seen.observe(el);
    return () => seen.disconnect();
  }, []);
  return (
    <div className="trader-shelves" ref={row}>
      {children}
    </div>
  );
}

function Bar({
  label,
  value,
  need,
  text,
}: {
  label: string;
  value: number;
  need: number;
  text: string;
}): ReactNode {
  const f = need <= 0 ? 1 : Math.min(1, value / need);
  return (
    <span className={`vendors-bar${f >= 1 ? ' met' : ''}`}>
      <span className="vendors-bar-label">{label}</span>
      <ProgressBar className="vendors-bar-track" value={f} tone={f >= 1 ? 'gain' : 'vendor'} />
      <span className="vendors-bar-text">{text}</span>
    </span>
  );
}

/** "2h 05m" or "12m": how long until a time. */
function duration(ms: number): string {
  const m = Math.max(1, Math.ceil(ms / 60_000));
  return m >= 60 ? `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m` : `${m}m`;
}

/**
 * A good as the kit's item card: its picture, name and price. One that's only bartered
 * shows what it takes in the price's place, on one line; one sold both ways shows the price
 * and the barter mark. A way the player can't pay is dimmed, never in danger red; one above
 * the vendor's level is locked but still opens.
 */
function GoodCard({
  items,
  vendor,
  good,
  item,
  level,
  profile,
  sold,
  onClick,
}: {
  items: ItemDb;
  vendor: VendorDef;
  good: Good;
  item: Item;
  level: number;
  profile: ProfileResponse['profile'];
  /** Bought already from a pool vendor's draw, which sells each once. */
  sold?: boolean | undefined;
  onClick: () => void;
}): ReactNode {
  const def = itemDef(items, good.item);
  const lock = good.level > level;
  const n = vendor.sells[mainOffer(good)]!.count ?? 1;
  const price = good.cash === null ? null : buyPrice(items, vendor.sells[good.cash]!, vendor);
  const short = price !== null && profile.money < price;
  const cost = good.barter === null ? [] : barterCost(profile, vendor.sells[good.barter]!);
  const barter = cost.map((c) => barterText(items, c.item, c.need)).join(' + ');
  const lacking = cost.some((c) => c.have < c.need);
  const said = [
    price !== null && `${formatMoney(price)}${short ? ', short' : ''}`,
    barter && `barter: ${barter}${lacking ? ', short' : ''}`,
    lock && `from level ${good.level}`,
    sold && 'bought',
  ].filter(Boolean);
  return (
    <li>
      <ItemCard
        name={def.name}
        amount={n}
        rarity={colorOf(def)}
        art={itemPortrait(items, item, itemSize(items, item))}
        locked={lock ? `Lv ${ROMAN[good.level]}` : sold ? 'Bought' : undefined}
        label={`${def.name}${n > 1 ? ` ×${n}` : ''}, ${said.join(', ')}`}
        price={
          <span className="vendors-price">
            {price !== null && <Money amount={price} short={short && !lock} />}
            {barter && (
              <span
                className={`vendors-barter-price${lacking ? ' is-short' : ''}`}
                title={`Barter: ${barter}`}
              >
                ⇄{price === null && ` ${barter}`}
              </span>
            )}
          </span>
        }
        onClick={onClick}
      />
    </li>
  );
}

/**
 * A good's item details, as a new one of it, with how to pay when there are two ways, how
 * many to buy, what that costs, and Buy, which asks for a second tap. Locked, it says what
 * level is needed.
 */
function OfferDetails({
  items,
  quests,
  vendor,
  good,
  start,
  level,
  profile,
  player,
  out,
  onBuy,
  onClose,
}: {
  items: ItemDb;
  quests: readonly QuestDef[];
  vendor: VendorDef;
  good: Good;
  /** Why a pool vendor's offer can't be bought now (bought already, or not in the draw). */
  out?: string | undefined;
  /** The offer asked for by an item's link, picked whatever the player can pay. */
  start?: number | undefined;
  level: number;
  profile: ProfileResponse['profile'];
  player?: PlayerView | undefined;
  onBuy: (offer: number, times: number) => Promise<void>;
  onClose: () => void;
}): ReactNode {
  // Opens on cash, unless only the barter can be paid.
  const [index, setIndex] = useState(() => {
    if (start !== undefined) return start;
    if (good.cash === null || good.barter === null) return mainOffer(good);
    const cash = profile.money >= buyPrice(items, vendor.sells[good.cash]!, vendor);
    const goods = barterCost(profile, vendor.sells[good.barter]!).every((c) => c.have >= c.need);
    return !cash && goods ? good.barter : good.cash;
  });
  const offer = vendor.sells[index]!;
  const item = useMemo(() => newStashItem(items, offer), [items, offer]);
  const [times, setTimes] = useState(1);
  const money = profile.money;
  const each = buyPrice(items, offer, vendor);
  const barter = !!offer.barter;
  // A barter as many times as the stash's items allow; money for the rest.
  const affordable = barter
    ? Math.min(...barterCost(profile, offer).map((c) => Math.floor(c.have / c.need)))
    : Math.floor(money / each);
  // A pool vendor sells one of each.
  const most = vendor.pool ? 1 : Math.max(1, Math.min(MAX_BUY, affordable));
  const total = each * times;
  const cost = barterCost(profile, offer, times);
  const short = barter ? cost.some((c) => c.have < c.need) : money < total;
  const need = good.level;
  const set = (n: number): void => setTimes(Math.max(1, Math.min(most, n)));
  // What a barter takes, have / need: shown locked too, so you know what to look for.
  const barterList = barter && (
    <span className="vendors-barter" aria-label="Barter for">
      {cost.map((c) => (
        <span
          key={c.item}
          className={`hangar-need${c.have >= c.need ? ' met' : ''}`}
          aria-label={`${itemDef(items, c.item).name}: ${c.have} of ${c.need}`}
        >
          {itemDef(items, c.item).name} <b>{Math.min(c.have, 9999)}</b>/{c.need}
        </span>
      ))}
    </span>
  );
  // Which way to pay, when there are two. Amounts can differ, so each says its own.
  const amount = (i: number): string => {
    const n = vendor.sells[i]!.count ?? 1;
    return n > 1 ? ` ×${n}` : '';
  };
  const ways = good.cash !== null && good.barter !== null && (
    <span className="vendors-ways">
      <ChipRow
        label="Pay with"
        chips={[
          { id: String(good.cash), label: `Cash${amount(good.cash)}` },
          { id: String(good.barter), label: `Barter${amount(good.barter)}` },
        ]}
        on={String(index)}
        onPick={(id) => {
          setTimes(1);
          setIndex(Number(id));
        }}
      />
    </span>
  );
  return (
    <ItemDetails
      items={items}
      item={item}
      quests={quests}
      buyFor={barter ? undefined : each}
      player={player}
      onClose={onClose}
      actions={
        out ? (
          <span className="vendors-locked-note">{out}</span>
        ) : need > level ? (
          <>
            {ways}
            {barterList}
            <span className="vendors-locked-note">
              {vendor.name} {barter ? 'trades' : 'sells'} this from level {ROMAN[need]}.
            </span>
          </>
        ) : (
          <>
            {ways}
            {barterList}
            {!vendor.pool && (
              <span className="vendors-qty" aria-label="How many">
                <button aria-label="One fewer" disabled={times <= 1} onClick={() => set(times - 1)}>
                  −
                </button>
                <b>×{times}</b>
                <button
                  aria-label="One more"
                  disabled={times >= most}
                  onClick={() => set(times + 1)}
                >
                  +
                </button>
                <button disabled={times >= most} onClick={() => set(most)}>
                  Max
                </button>
              </span>
            )}
            <ConfirmButton
              kind="main"
              label={barter ? 'Trade' : `Buy · ${formatMoney(total)}`}
              confirm={
                barter
                  ? `Trade these items${times > 1 ? ` ×${times}` : ''}?`
                  : `Buy for ${formatMoney(total)}?`
              }
              disabled={short}
              onConfirm={() => onBuy(index, times)}
            />
          </>
        )
      }
    />
  );
}

/** "2× Laptop" or "Laptop": a barter's item on an offer card. */
function barterText(items: ItemDb, item: string, count: number): string {
  const name = itemDef(items, item).shortName ?? itemDef(items, item).name;
  return count > 1 ? `${count}× ${name}` : name;
}
