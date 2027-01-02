import {
  applyStash,
  stashNoRoom,
  createGear,
  SOCIAL,
  itemDef,
  itemSize,
  sortGrid,
  sortToCategoryPages,
  STASH_MODULE,
  STASH_TOP,
  openStash,
  quickEquip,
  stashOwner,
  stashPageOf,
  type GearSlot,
  type InventoryAction,
  type Item,
  type ItemDb,
  type ItemRef,
  type Character,
  type Party,
  type PartyResponse,
  type ProfileResponse,
  BOARDS,
  MARKET,
  type MyMarketResponse,
  type HangarModuleDef,
  turnInReady,
  type QuestDef,
  type SortKey,
  type StashState,
  type VendorDef,
  levelOf,
  underLevel,
  marketLocked,
  mailWaiting,
} from '@mes/shared';
import { ensureMap, indexedOverview, warmMapIndex } from '../content';
import {
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { PlayerView } from './item-details';
import { LevelBadge } from './level-badge';
import { ProfilePage } from './profile-page';
import { fetchRecord, fetchRecordRaids } from '../record';
import { formatMoney } from './money';
import { createRoot } from 'react-dom/client';
import { AccountError, call } from '../account';
import { applySimCheats, readCheats } from '../admin-cheats';
import {
  PartyWatch,
  fetchPartyLooks,
  joinParty,
  pickPartyRaid,
  setReady,
  startPartyRaid,
} from '../social';
import { settings } from '../settings';
import { StashSaver } from '../stash';
import { AdminPage } from './admin-page';
import { FriendsPage } from './friends-page';
import { LeaderboardsPage } from './leaderboards-page';
import { fetchBoard, fetchMyRanks } from '../leaderboards';
import { lastMode, rememberMode, rememberRaid, type GameMode } from './last-raid';
import {
  ACCENT,
  CharacterStage,
  DeployScreen,
  Drawer,
  Fact,
  Icon,
  LoadoutCard,
  LobbyNav,
  ModeList,
  lobbyLook,
  standing,
  type ModeCard,
  type StageFigure,
  type NavItem,
} from './lobby';
import { useFetched } from './use-fetched';
import { InventoryController } from './inventory-controller';
import { favorites } from './favorites';
import { sounds } from '../audio/sounds';
import { GAME_SOUNDS } from '../audio/sound-ids';
import { PartyStrip } from './party-strip';
import {
  Inventory,
  StashSearchContext,
  Worth,
  gearWorth,
  worth,
  type StashSearch,
} from './raid-screen';
import { CATEGORIES, countHits, searcher, type Category } from './stash-search';
import { CategoryIcon } from './category-icons';
import { questCounts, QuestsPage, questsLine, type QuestActions } from './quests-page';
import { VendorsPage } from './vendors-page';
import { MarketPage, type MarketStart } from './market-page';
import { DeployLoot } from './deploy-loot';
import { HangarPage } from './hangar-page';
import { MailPage } from './mail-page';
import { Menu as DropMenu, MenuItem, type PageBar, type QuickLink, Toast, Page } from './kit';
import { hangarLine } from './hangar-text';

/** A raid the menu can start. */
export interface RaidChoice {
  id: string;
  name: string;
  /** Seconds. */
  duration: number;
  /** Its map's id in content/maps, for the deploy screen's overview. */
  map: string;
  /** Shown on its entry, such as "new". */
  tags?: string[] | undefined;
  /** The PMC level it unlocks at; left out, open from the start. */
  minLevel?: number | undefined;
  /** Its marker's spot on the deploy screen's region map. */
  region?: { x: number; y: number } | undefined;
  /** Still being built: not listed unless the server has it open. */
  dev?: boolean | undefined;
}

export interface MenuOptions {
  me: ProfileResponse;
  items: ItemDb;
  raids: RaidChoice[];
  /** The raid picked at first (the last one played), else the first in the list. */
  raid?: string | null;
  vendors: VendorDef[];
  quests: QuestDef[];
  /** The Hangar's modules (H3), in their order. */
  hangar: HangarModuleDef[];
  /** Opens the settings screen over the menu; done is called when it closes. */
  openSettings: (done: () => void) => void;
  /** The code of a party invite link the game was opened from, to join on arrival. */
  joinCode?: string | null;
}

/** What the player chose: a raid to start, with the profile as saved. */
export interface MenuChoice {
  raid: string;
  me: ProfileResponse;
}

/**
 * The button that starts the raid: alone or leading, it starts it; in someone else's party
 * it toggles ready instead.
 */
interface RaidButton {
  label: string;
  primary: boolean;
  disabled: boolean;
  onClick: () => void;
}

/** Party raids already joined from this tab, so coming back to the menu doesn't rejoin one. */
const joined = new Set<string>();

type Page =
  | 'menu'
  | 'stash'
  | 'vendors'
  | 'quests'
  | 'market'
  | 'mail'
  | 'hangar'
  | 'admin'
  | 'friends'
  | 'leaderboards'
  | 'profile';

/**
 * A screen as it was left, for Back: the page and what it opened on. The stash keeps its
 * page and the item whose panel was open.
 */
interface Spot {
  page: Page;
  profileOf: string | null;
  hangarStart: string | null;
  vendorStart: { vendor: string; offer: number } | null;
  vendorFilter: { ids: readonly string[]; label: string } | null;
  marketStart: MarketStart;
  stash: StashView | null;
}

/** The stash's page shown and its selected item (whose panel is open). */
interface StashView {
  page: number;
  selected: ItemRef | null;
}

const MENU_SPOT: Spot = {
  page: 'menu',
  profileOf: null,
  hangarStart: null,
  vendorStart: null,
  vendorFilter: null,
  marketStart: null,
  stash: null,
};

/** How long a map stays picked on the deploy screen before its file is fetched. */
const MAP_AHEAD_MS = 1500;

/** What you're wearing, for the stash button's tooltip: guns and armor by name. */
const SHOWN: readonly GearSlot[] = ['primary1', 'primary2', 'sidearm', 'helmet', 'bodyArmor'];

function loadoutLine(items: ItemDb, me: ProfileResponse): string {
  const gear = me.profile.gear as unknown as Record<GearSlot, Item | null>;
  const names = SHOWN.flatMap((s) => (gear[s] ? [itemDef(items, gear[s].item).name] : []));
  return names.length ? names.join(' · ') : 'Only your knife';
}

function Menu({ opts, onRaid }: { opts: MenuOptions; onRaid: (c: MenuChoice) => void }) {
  // The deploy screen's overviews and loot come with the map index: drawn when it's in.
  useFetched();
  const [page, setPage] = useState<Page>('menu');
  /** The player whose profile is open, from the rankings (back goes there); null, your own. */
  const [profileOf, setProfileOf] = useState<string | null>(null);
  /** The module the Hangar opens on: the stash's + opens it on Stash. */
  const [hangarStart, setHangarStart] = useState<string | null>(null);
  /** Where an item's Usage or Source row opened the vendors (an offer) or the market (an item). */
  const [vendorStart, setVendorStart] = useState<{ vendor: string; offer: number } | null>(null);
  const [marketStart, setMarketStart] = useState<MarketStart>(null);
  const [vendorFilter, setVendorFilter] = useState<{
    ids: readonly string[];
    label: string;
  } | null>(null);
  /** Bumped by each such jump, so the page opens afresh on it even if already there. */
  const [jump, setJump] = useState(0);
  const [, redraw] = useReducer((n: number) => n + 1, 0);
  const [notice, setNotice] = useState<string | null>(null);
  // The stash being edited, wrapped for the inventory; replaced when the server's copy wins.
  const [stash, setStash] = useState<StashState>(() => openStash(opts.me.profile));
  const saver = useMemo(
    () =>
      new StashSaver(opts.me, redraw, (me, why) => {
        setStash(openStash(me.profile));
        setNotice(why);
      }),
    [opts.me],
  );
  const [busy, setBusy] = useState(false);
  const [startPage, setStartPage] = useState(0);
  const me = saver.me;
  /**
   * Back goes to the screen you came from, as you left it (the user's call): the screens
   * passed through, newest last. Going to the menu starts the trail afresh.
   */
  const trail = useRef<Spot[]>([]);
  /** The stash's page and selection, kept current by the stash while it shows. */
  const stashView = useRef<StashView>({ page: 0, selected: null });
  /** The item whose panel the stash opens with, taken by the stash as it opens. */
  const stashSelect = useRef<ItemRef | null>(null);
  const showSpot = (s: Spot): void => {
    setNotice(null);
    void saver.flush();
    setProfileOf(s.profileOf);
    setHangarStart(s.hangarStart);
    setVendorStart(s.vendorStart);
    setVendorFilter(s.vendorFilter);
    setMarketStart(s.marketStart);
    if (s.stash) {
      setStartPage(s.stash.page);
      stashSelect.current = s.stash.selected;
    }
    setJump((n) => n + 1);
    setPage(s.page);
  };
  /** Opens a page, remembering this one for Back (a link to the page shown adds nothing). */
  const navigate = (to: Page, on: Partial<Omit<Spot, 'page' | 'stash'>> = {}): void => {
    if (to === 'menu') trail.current = [];
    else if (to !== page || Object.keys(on).length) {
      trail.current.push({
        page,
        profileOf,
        hangarStart,
        vendorStart,
        vendorFilter,
        marketStart,
        stash: page === 'stash' ? { ...stashView.current } : null,
      });
    }
    showSpot({ ...MENU_SPOT, ...on, page: to });
  };
  /** Back to the last screen, as it was left; the menu when there's none. */
  const goBack = (): void => showSpot(trail.current.pop() ?? MENU_SPOT);
  /**
   * A quick link switches tab (the user's call): it takes this screen's place rather than
   * adding to the trail, so Back leaves the tabs for where you were before them. Switching
   * to the screen Back would reach is Back, so it opens as you left it and isn't twice in the trail.
   */
  const switchTab = (to: QuickLink): void => {
    if (to === page) return;
    if (trail.current.at(-1)?.page === to) goBack();
    else showSpot({ ...MENU_SPOT, page: to });
  };
  const [raidId, setRaidId] = useState(
    () => opts.raids.find((r) => r.id === opts.raid)?.id ?? opts.raids[0]?.id,
  );
  // The game mode whose menu shows; extraction is the only one for now.
  const [mode, setMode] = useState<GameMode>(lastMode);
  // The party and invites, kept fresh by the heartbeat while the menu shows (co-op C3).
  const [partyRes, setPartyRes] = useState<PartyResponse | null>(null);
  // Market sales and returns waiting to be collected, for the menu's badge.
  const [marketWaiting, setMarketWaiting] = useState(0);
  useEffect(() => {
    if (page !== 'menu') return;
    let live = true;
    call('GET', '/market/mine').then(
      async (res) => {
        const m = (await res.json()) as MyMarketResponse;
        if (live)
          setMarketWaiting(m.sales + m.returns + (m.bought > 0 ? 1 : 0) + (m.refunds > 0 ? 1 : 0));
      },
      () => {},
    );
    return () => {
      live = false;
    };
  }, [page]);
  // Set further down, once what it needs is defined.
  const onStart = useRef<(p: PartyResponse) => void>(() => {});
  /** The party as the server has it now; going in if its raid has started. */
  const receive = useCallback((p: PartyResponse): void => {
    setPartyRes(p);
    onStart.current(p);
  }, []);
  useEffect(() => {
    const watch = new PartyWatch(receive);
    return () => watch.stop();
  }, [receive]);
  // Opened from an invite link: join that party.
  useEffect(() => {
    const code = opts.joinCode;
    if (!code) return;
    joinParty(code).then(
      (p) => {
        setPartyRes(p);
        const leader = p.party?.members.find((m) => m.id === p.party?.leader);
        setNotice(leader ? `You're in ${leader.username}'s party.` : null);
      },
      (err: unknown) => {
        if (!(err instanceof AccountError)) throw err;
        setNotice(`The invite link didn't work: ${err.message}`);
      },
    );
  }, [opts.joinCode]);
  const party = partyRes?.party ?? null;
  const mine = party?.members.find((m) => m.username === me.username);
  const leading = !!party && !!mine && party.leader === mine.id;
  // In someone else's party, the raid is the leader's pick.
  const partyRaid = party && !leading ? party.raid : null;
  // A raid above the player's PMC level can't be picked (2026-11-11); the leader's pick can.
  const pmcLevel = levelOf(me.profile.xp);
  // Maps the server has closed (the admin board); until its first reply, those being built.
  const closedRaids = partyRes?.closedRaids;
  const isClosed = (r: RaidChoice): boolean =>
    closedRaids ? closedRaids.includes(r.id) : !!r.dev && !import.meta.env.DEV;
  const open = (r: RaidChoice): boolean => (r.minLevel ?? 1) <= pmcLevel && !isClosed(r);
  const raid = partyRaid
    ? (opts.raids.find((r) => r.id === partyRaid) ?? opts.raids[0])
    : (opts.raids.find((r) => r.id === raidId && open(r)) ?? opts.raids.find(open));
  const together = !!party && party.members.length > 1;

  // Leading, the party follows your pick.
  useEffect(() => {
    if (!leading || !raid || party?.raid === raid.id) return;
    pickPartyRaid(raid.id).then(setPartyRes, (err: unknown) => {
      if (!(err instanceof AccountError)) throw err;
    });
  }, [leading, raid, party?.raid]);

  /** Saves the stash, then goes into the raid. */
  const go = (raidId: string): void => {
    setBusy(true);
    void saver.flush().then((status) => {
      if (status.kind === 'failed') {
        setBusy(false);
        setNotice(`Your stash isn't saved, so the raid can't start yet: ${status.message}`);
        return;
      }
      onRaid({
        raid: raidId,
        me: saver.me,
      });
    });
  };
  const start = (): void => {
    if (!raid || busy) return;
    if (!together) {
      go(raid.id);
      return;
    }
    // The leader starts the party's raid; everyone's menu sees it and goes in (below).
    setBusy(true);
    startPartyRaid().then(
      (p) => {
        setBusy(false);
        receive(p);
      },
      (err: unknown) => {
        setBusy(false);
        if (!(err instanceof AccountError)) throw err;
        setNotice(`The party raid didn't start: ${err.message}`);
      },
    );
  };
  // The party's raid has started (seen in a heartbeat, or the reply to starting it): in we
  // go, to the queue with the rest of the party. Read through a ref, as the heartbeat outlives renders.
  useEffect(() => {
    onStart.current = (p) => {
      const s = p.party?.start;
      const self = p.party?.members.find((m) => m.username === me.username);
      if (!s || !p.party || !self || joined.has(s.session)) return;
      joined.add(s.session);
      // Into the queue with the rest of the party (C18), which the API knows by the start.
      setNotice('Starting the party raid.');
      go(s.raid);
    };
  });
  const waiting = together
    ? party!.members.filter((m) => m.id !== mine?.id && (!m.ready || !m.online))
    : [];
  // In someone else's party the leader starts the raid: you say whether you're ready for it.
  const following = together && !leading;
  // A locked map needs the whole party at its level (2026-11-11): who's short, or null.
  const tooLow = together && raid ? underLevel(party!.members, raid.minLevel ?? 1) : null;
  const ready = !!mine?.ready;
  const toggleReady = (): void => {
    if (busy) return;
    setBusy(true);
    setReady(!ready).then(
      (p) => {
        setBusy(false);
        receive(p);
      },
      (err: unknown) => {
        setBusy(false);
        if (!(err instanceof AccountError)) throw err;
        setNotice(err.message);
      },
    );
  };
  /** The raid button, the same on the menu and in the stash. */
  const raidButton: RaidButton = following
    ? { label: ready ? 'Ready ✓' : 'Ready?', primary: ready, disabled: busy, onClick: toggleReady }
    : {
        label: busy ? 'Starting…' : together ? 'Start party raid' : 'Start raid',
        primary: true,
        disabled: !raid || busy || waiting.length > 0 || !!tooLow,
        onClick: start,
      };

  /** What the server replied with after buying or selling: the stash shows it afresh. */
  const reopen = (bought: ProfileResponse, on: number, why: string): void => {
    setStartPage(on);
    setStash(openStash(bought.profile));
    setNotice(why);
  };
  const refused = (what: string) => (err: unknown) => {
    if (!(err instanceof AccountError)) throw err;
    setNotice(`${what}: ${err.message}`);
  };

  /** Sells into an item's buy orders (an item's market page, and the listing screen). */
  const fillOrders = (item: string, count: number, total: number, on: number): Promise<void> => {
    const name = itemDef(opts.items, item).name;
    return saver
      .fillOrders(item, count, total)
      .then(
        (r) => reopen(r, on, `Sold ${name} ×${count} to buy orders for ${formatMoney(total)}.`),
        refused(`${name} wasn't sold`),
      );
  };

  // The lobby's drawers and the deploy screen (2026-11-09).
  const [sheet, setSheet] = useState<null | 'deploy' | 'modes' | 'party'>(null);
  // The picked map's file downloads while you read its loot, so its raid starts sooner: once
  // the pick has stood a moment, since flicking through the maps would fetch them all.
  const pickedMap = sheet === 'deploy' ? raid?.map : undefined;
  useEffect(() => {
    if (!pickedMap) return;
    const timer = setTimeout(() => {
      // the raid asks again, and says so if it fails
      ensureMap(pickedMap).catch(() => {});
    }, MAP_AHEAD_MS);
    return () => clearTimeout(timer);
  }, [pickedMap]);
  // A member tapped on the stage: the party drawer opens on them.
  const [partyFocus, setPartyFocus] = useState<string | null>(null);
  const openParty = (focus: string | null = null): void => {
    setPartyFocus(focus);
    setSheet('party');
  };
  const looks = usePartyLooks(party, me.username);
  // You as the lobby shows you, afresh each time you come back from another page.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const look = useMemo(() => lobbyLook(stash.player), [stash, page]);

  /** Every page's top bar: the money, the level, and the quick links, which save the stash on the way. */
  const bar: PageBar = {
    money: me.profile.money,
    xp: me.profile.xp,
    mail: mailWaiting(me.profile),
    onLink: switchTab,
  };
  /** An item's Usage and Source rows: to a vendor's offer, or to the market on the item. */
  const links: Pick<PlayerView, 'goVendor' | 'goMarket' | 'goItems'> = {
    goVendor: (vendor, offer) => navigate('vendors', { vendorStart: { vendor, offer } }),
    goMarket: (item) => navigate('market', { marketStart: item }),
    // Below the market's level, the vendors filtered the same way (guns.md → Buttons).
    goItems: (ids, label) =>
      marketLocked(saver.me.profile)
        ? navigate('vendors', { vendorFilter: { ids, label } })
        : navigate('market', { marketStart: { ids, label } }),
  };

  const progress = (r: ProfileResponse, q: QuestDef, o: string): number => {
    const s = r.profile.quests[q.id];
    return s?.status === 'active' ? (s.progress[o] ?? 0) : 0;
  };
  /** Quest actions, from the Quests page or a vendor's Quests tab. */
  const questActions: QuestActions = {
    accept: (q) =>
      saver
        .acceptQuest(q.id)
        .then(
          (r) => reopen(r, startPage, `Accepted ${q.name}.`),
          refused(`${q.name} wasn't accepted`),
        ),
    handOver: (q, o) => {
      const before = progress(me, q, o);
      return saver.handOver(q.id, o).then((r) => {
        const def = q.objectives.find((x) => x.id === o);
        const name = def && def.type === 'handOver' ? itemDef(opts.items, def.item).name : 'items';
        reopen(r, startPage, `Handed over ${progress(r, q, o) - before} × ${name}.`);
      }, refused('Nothing was handed over'));
    },
    complete: (q) =>
      saver
        .completeQuest(q.id, startPage)
        .then(
          (r) => reopen(r, startPage, `${q.name} is done. The rewards are in your stash.`),
          refused(`${q.name} wasn't handed in`),
        ),
  };
  const mapNames = new Map(opts.raids.map((r) => [r.map, r.name]));

  if (page === 'vendors') {
    return (
      <VendorsPage
        key={jump}
        start={vendorStart}
        filter={vendorFilter}
        player={{ profile: me.profile, ...links }}
        vendors={opts.vendors}
        items={opts.items}
        quests={opts.quests}
        me={me}
        notice={notice}
        onBack={goBack}
        bar={bar}
        onBuy={(vendor, offer, times) => {
          const o = vendor.sells[offer]!;
          const name = itemDef(opts.items, o.item).name;
          const n = (o.count ?? 1) * times;
          return saver
            .buy(vendor.id, offer, startPage, times)
            .then(
              (bought) =>
                reopen(
                  bought,
                  startPage,
                  `Bought ${name}${n > 1 ? ` ×${n}` : ''}: it's in your stash.`,
                ),
              refused(`${name} wasn't bought`),
            );
        }}
        questActions={questActions}
        maps={mapNames}
      />
    );
  }
  if (page === 'quests') {
    return (
      <QuestsPage
        key={jump}
        vendors={opts.vendors}
        quests={opts.quests}
        items={opts.items}
        me={me}
        maps={mapNames}
        actions={questActions}
        notice={notice}
        onBack={goBack}
        bar={bar}
      />
    );
  }
  if (page === 'market') {
    return (
      <MarketPage
        key={jump}
        start={marketStart}
        onShow={setMarketStart}
        quests={opts.quests}
        player={{ profile: me.profile, ...links }}
        items={opts.items}
        me={me}
        notice={notice}
        onBack={goBack}
        bar={bar}
        onList={(from, price, count) => {
          const name = itemDef(opts.items, from.item).name;
          return saver
            .listOnMarket(from, price, count)
            .then(
              (r) =>
                reopen(
                  r,
                  startPage,
                  `Listed ${name}${count > 1 ? ` ×${count}` : ''} for ${formatMoney(price)}${count > 1 ? ' each' : ''}.`,
                ),
              refused(`${name} wasn't listed`),
            );
        }}
        onBuy={(listing, count) => {
          const name = itemDef(opts.items, listing.item.item).name;
          return saver
            .buyListing(listing.id, count, listing.price, startPage)
            .then(
              (r) =>
                reopen(
                  r,
                  startPage,
                  `Bought ${name}${count > 1 ? ` ×${count}` : ''}: it's in your stash.`,
                ),
              refused(`${name} wasn't bought`),
            );
        }}
        onBuyPool={(item, count, total) => {
          const name = itemDef(opts.items, item).name;
          return saver
            .buyPool(item, count, total, startPage)
            .then(
              (r) =>
                reopen(
                  r,
                  startPage,
                  `Bought ${name} ×${count} for ${formatMoney(total)}: it's in your stash.`,
                ),
              refused(`${name} wasn't bought`),
            );
        }}
        onFill={(item, count, total) => fillOrders(item, count, total, startPage)}
        onOrder={(item, price, count) => {
          const name = itemDef(opts.items, item).name;
          return saver
            .placeOrder(item, price, count)
            .then(
              (r) =>
                reopen(
                  r,
                  startPage,
                  `Buy order up: ${name} ×${count} at ${formatMoney(price)} each.`,
                ),
              refused(`The order for ${name} wasn't created`),
            );
        }}
        onCollect={() =>
          saver.collectMarket(startPage).then((r) => {
            const c = r.collected;
            const said: string[] = [];
            if (c.sales)
              said.push(
                `${formatMoney(c.money - c.refunded)} from ${c.sales} sale${c.sales === 1 ? '' : 's'}`,
              );
            if (c.returned)
              said.push(`the items of ${c.returned} listing${c.returned === 1 ? '' : 's'}`);
            if (c.bought)
              said.push(
                `${c.bought.toLocaleString()} item${c.bought === 1 ? '' : 's'} your buy orders bought`,
              );
            if (c.refunded) said.push(`${formatMoney(c.refunded)} back from closed buy orders`);
            const waiting =
              (c.toMail
                ? ` ${c.toMail} listing${c.toMail === 1 ? "'s" : "s'"} items had no room and went to Mail.`
                : '') +
              (c.waiting
                ? ` Your stash has no room for ${c.waiting.toLocaleString()} item${c.waiting === 1 ? '' : 's'} your buy orders bought: make room and collect them from My trades.`
                : '');
            if (said.length) reopen(r, startPage, `Collected ${said.join(' and ')}.${waiting}`);
            else if (waiting) setNotice(waiting.trim());
          }, refused('Nothing was collected'))
        }
      />
    );
  }
  if (page === 'mail') {
    return (
      <MailPage
        items={opts.items}
        mail={me.profile.mail ?? []}
        notice={notice}
        bar={bar}
        onBack={goBack}
        onTake={(m, index) =>
          saver.takeMail(m.id, index, startPage).then((r) => {
            const t = r.taken;
            const said: string[] = [];
            if (t.items) said.push(`${t.items} item${t.items === 1 ? '' : 's'}`);
            if (t.money) said.push(formatMoney(t.money));
            const left = t.left ? ` ${t.left} didn't fit and stay in Mail.` : '';
            reopen(r, startPage, `Took ${said.join(' and ')}.${left}`);
          }, refused('Mail'))
        }
        onRead={(m) =>
          saver.readMail(m.id).then((r) => {
            setStash(openStash(r.profile));
          }, refused('Mail'))
        }
        onDelete={(m) =>
          saver.deleteMail(m.id).then((r) => reopen(r, startPage, 'Deleted.'), refused('Mail'))
        }
      />
    );
  }
  if (page === 'hangar') {
    return (
      <HangarPage
        modules={opts.hangar}
        start={hangarStart}
        onShow={setHangarStart}
        items={opts.items}
        quests={opts.quests}
        player={{ profile: me.profile, ...links }}
        notice={notice}
        onBack={goBack}
        bar={bar}
        onUpgrade={(m) =>
          saver.upgradeModule(m.id).then(
            (r) => {
              const level = r.profile.hangar[m.id] ?? 0;
              reopen(
                r,
                startPage,
                level > 1 ? `${m.name} is now level ${level}.` : `Built the ${m.name}.`,
              );
            },
            refused(`The ${m.name} wasn't upgraded`),
          )
        }
        onTurnIn={(m, item) => {
          const name = opts.items.get(item)?.name ?? item;
          return saver
            .turnIn(m.id, item)
            .then(
              (r) => reopen(r, startPage, `Turned in ${name} for the ${m.name}.`),
              refused(`${name} wasn't turned in`),
            );
        }}
      />
    );
  }
  if (page === 'friends') {
    return <FriendsPage party={party} onBack={goBack} bar={bar} onParty={setPartyRes} />;
  }
  // Dev builds only (T3): the check lets a production build leave the page out.
  if (page === 'leaderboards') {
    return (
      <LeaderboardsPage
        boards={BOARDS}
        load={fetchBoard}
        loadMine={fetchMyRanks}
        onBack={goBack}
        onProfile={(account) => navigate('profile', { profileOf: account })}
        bar={bar}
      />
    );
  }
  if (page === 'profile') {
    return (
      <ProfilePage
        account={profileOf ?? undefined}
        load={fetchRecord}
        loadRaids={fetchRecordRaids}
        onBack={goBack}
        bar={bar}
      />
    );
  }
  if (page === 'admin' && import.meta.env.DEV) {
    return (
      <AdminPage
        mode={mode}
        items={opts.items}
        notice={notice}
        onBack={goBack}
        bar={bar}
        onGive={(def, count) =>
          saver
            .give(def.id, count, startPage)
            .then(
              (given) =>
                reopen(given, startPage, `Gave ${def.name}${count > 1 ? ` ×${count}` : ''}.`),
              refused(`${def.name} wasn't given`),
            )
        }
      />
    );
  }
  if (page === 'stash') {
    return (
      <StashPage
        stash={stash}
        items={opts.items}
        quests={opts.quests}
        saver={saver}
        notice={notice}
        onBack={goBack}
        bar={bar}
        startPage={startPage}
        view={stashView}
        reselect={stashSelect}
        go={links}
        onSell={(refs, on, count) => {
          const name =
            refs.length === 1
              ? `${itemDef(opts.items, refs[0]!.item).name}${count && count > 1 ? ` ×${count}` : ''}`
              : `${refs.length} items`;
          const before = saver.me.profile.money;
          return saver
            .sell(refs, count)
            .then(
              (sold) =>
                reopen(sold, on, `Sold ${name} for ${formatMoney(sold.profile.money - before)}.`),
              refused(`${name} wasn't sold`),
            );
        }}
        onList={(from, price, count, on) => {
          const name = itemDef(opts.items, from.item).name;
          return saver
            .listOnMarket(from, price, count)
            .then(
              (r) =>
                reopen(
                  r,
                  on,
                  `Listed ${name}${count > 1 ? ` ×${count}` : ''} for ${formatMoney(price)}${count > 1 ? ' each' : ''}.`,
                ),
              refused(`${name} wasn't listed`),
            );
        }}
        onFill={(item, count, total, on) => fillOrders(item, count, total, on)}
        onUpgradePage={
          opts.hangar.some((m) => m.id === STASH_MODULE)
            ? () => navigate('hangar', { hangarStart: STASH_MODULE })
            : null
        }
      />
    );
  }
  const pickMode = (m: GameMode): void => {
    setMode(m);
    rememberMode(m);
    setNotice(null);
    setSheet(null);
  };
  const accent = ACCENT.extraction;
  const modeCards: ModeCard[] = [
    {
      id: 'extraction',
      name: 'Extraction',
      line: 'Go in with your gear, loot what you can and get out alive. Die and you lose it.',
      tags: ['Solo or party', 'Keeps loot'],
    },
  ];
  const leaderName = party?.members.find((m) => m.id === party.leader)?.username ?? 'the leader';
  const partyStatus = together
    ? tooLow && raid
      ? `${raid.name}: ${tooLow}`
      : following
        ? `${leaderName} starts the raid`
        : waiting.length
          ? `Waiting for ${waiting.map((m) => m.username).join(', ')}`
          : 'Everyone is ready'
    : undefined;
  const nav: NavItem[] = [
    {
      id: 'stash',
      label: 'Stash',
      icon: 'stash',
      title: loadoutLine(opts.items, me),
      onClick: () => navigate('stash'),
    },
    {
      id: 'vendors',
      label: 'Vendors',
      icon: 'vendors',
      disabled: !opts.vendors.length,
      title: opts.vendors.map((v) => v.name).join(' · ') || 'None yet',
      onClick: () => navigate('vendors'),
    },
    {
      id: 'quests',
      label: 'Quests',
      icon: 'quests',
      disabled: !opts.quests.length,
      ready: questCounts(opts.quests, me).ready,
      badge: questCounts(opts.quests, me).fresh,
      title: questsLine(opts.quests, me),
      onClick: () => navigate('quests'),
    },
    {
      id: 'market',
      label: 'Market',
      icon: 'market',
      badge: marketWaiting,
      // Locked below its level, as the server refuses it (shared marketLocked).
      locked: levelOf(me.profile.xp) < MARKET.level ? `PMC level ${MARKET.level}` : null,
      title: marketWaiting
        ? 'Sales and returns waiting to collect'
        : levelOf(me.profile.xp) < MARKET.level
          ? `Needs PMC level ${MARKET.level}`
          : 'Buy from and sell to other players',
      onClick: () => navigate('market'),
    },
    {
      id: 'hangar',
      label: 'Hangar',
      icon: 'hangar',
      disabled: !opts.hangar.length,
      // The stash's items a module's next level would take (shared turnInReady).
      ready: turnInReady(me.profile, opts.hangar).length,
      title: hangarLine(opts.hangar, me),
      onClick: () => navigate('hangar'),
    },
    {
      id: 'friends',
      label: 'Friends',
      icon: 'friends',
      badge: partyRes?.friendRequests ?? 0,
      title: friendsLine(partyRes),
      onClick: () => navigate('friends'),
    },
    {
      id: 'leaderboards',
      label: 'Rankings',
      icon: 'leaderboards',
      title: 'Ranked against everyone, or your friends',
      onClick: () => navigate('leaderboards'),
    },
  ];
  if (import.meta.env.DEV) {
    nav.push({
      id: 'admin',
      label: 'Admin',
      icon: 'admin',
      title: 'Give yourself items, turn on cheats (dev server only)',
      onClick: () => navigate('admin'),
    });
  }
  const invites = partyRes?.invites.length ?? 0;
  // Everything you take in, vault included, as the stash's Gear Value shows it (2026-11-09).
  const loadoutWorth = gearWorth(opts.items, me.profile.gear);
  // The vault and knife survive a death, so only the rest is at risk.
  const atRisk = gearWorth(opts.items, me.profile.gear, false);

  // The party beside you on the stage, then a plinth for inviting while there's room.
  const figures: StageFigure[] = (party?.members ?? [])
    .filter((m) => m.username !== me.username)
    .map((m) => ({
      key: m.id,
      character: looks.get(m.id) ?? null,
      silhouette: false,
      ring: m.ready ? 'ready' : 'waiting',
      // Ready shows on the ring and as a tick; not ready is the gray ring alone.
      tag: (
        <>
          {m.id === party!.leader && <span title="Leader">★</span>}
          <b className="lobby-figure-name">{m.username}</b>
          {m.ready ? <i>✓</i> : !m.online && <i>away</i>}
        </>
      ),
      label: `${m.username}: ${m.ready ? 'ready' : m.online ? 'not ready' : 'away'}. Open the party`,
      onClick: () => openParty(m.id),
    }));
  const freeFriends = partyRes?.friendsFree ?? 0;
  if ((party?.members.length ?? 1) < SOCIAL.maxParty) {
    const tag = freeFriends
      ? `${freeFriends} friend${freeFriends === 1 ? '' : 's'} online`
      : 'Invite';
    figures.push({
      key: 'invite',
      character: freeFriends ? STAND_IN : null,
      silhouette: true,
      ring: 'invite',
      tag,
      label: `${tag}. Invite to your party`,
      onClick: () => openParty(),
    });
  }

  // Mail sits by Settings in the top bar, not among the places to go.
  const mailCount = mailWaiting(me.profile);
  const top = (
    <header className="lobby-top">
      <button
        className="lobby-mode-button"
        aria-label={`Game mode: ${mode === 'extraction' ? 'Extraction' : mode}. Change`}
        disabled={modeCards.length < 2}
        onClick={() => setSheet('modes')}
      >
        <Icon name="modes" size={16} />
        <span>
          <small>Mode</small>
          Extraction
        </span>
        {modeCards.length > 1 && <Icon name="chevron" size={14} />}
      </button>
      <span className="raid-spacer" />
      {
        <span className="lobby-money" title={`Money ${formatMoney(me.profile.money)}`}>
          {formatMoney(me.profile.money)}
        </span>
      }
      <button
        className="lobby-profile-button"
        aria-label={`Profile: ${me.username}`}
        title="Your stats and raid history"
        onClick={() => navigate('profile')}
      >
        <LevelBadge xp={me.profile.xp} />
        <span className="lobby-who">{me.username}</span>
      </button>
      <button
        className="lobby-icon-button"
        aria-label={mailCount ? `Mail, ${mailCount} waiting` : 'Mail'}
        title="Messages from the game, and items it gives back"
        onClick={() => navigate('mail')}
      >
        <Icon name="mail" size={20} />
        {mailCount > 0 && <b className="lobby-badge">{mailCount > 99 ? '99+' : mailCount}</b>}
      </button>
      <button
        className="lobby-icon-button"
        aria-label="Settings"
        data-pad-options
        onClick={() => opts.openSettings(redraw)}
      >
        <Icon name="settings" size={20} />
      </button>
    </header>
  );

  // The card over Deploy: your loadout.
  const side = (
    <LoadoutCard
      items={opts.items}
      player={stash.player}
      worth={loadoutWorth}
      onOpen={() => navigate('stash')}
    />
  );

  const deployLine = raid ? `${raid.name} · ${Math.round(raid.duration / 60)} min` : 'No maps';

  let deploy: ReactNode = null;
  // not a hook: the menu returns early above for its other pages (map-loot.ts caches the rates)
  const deployMaps = opts.raids
    .filter((r) => !r.dev)
    .map((r) => ({ id: r.id, map: r.map, name: r.name }));
  if (sheet === 'deploy' && raid) {
    const overview = indexedOverview(raid.map);
    const squads = overview?.squads ?? null;
    deploy = (
      <DeployScreen
        title="Select map"
        entries={opts.raids
          .filter((r) => !(r.dev && isClosed(r)))
          .map((r) => ({
            id: r.id,
            name: r.name,
            line: isClosed(r) ? 'Closed for now' : `${Math.round(r.duration / 60)} min`,
            tags: r.tags,
            at: r.region,
            needs: isClosed(r) ? 'Closed' : open(r) ? null : `Level ${r.minLevel}`,
          }))}
        selected={raid.id}
        onSelect={(id) => {
          setRaidId(id);
          rememberRaid(id);
        }}
        locked={partyRaid ? `${leaderName} picks the map` : null}
        map={overview ?? null}
        mapLoading={overview === undefined}
        info={
          <>
            <h3 className="lobby-intel-title">{raid.name}</h3>
            <Fact icon="clock" label="Raid time">
              {Math.round(raid.duration / 60)} min
            </Fact>
            {squads !== null && (
              <Fact icon="skull" label="PMC squads">
                {squads}
              </Fact>
            )}
            <Fact icon="squad" label="At risk">
              {formatMoney(atRisk)}
            </Fact>
            <DeployLoot
              mapId={raid.id}
              maps={deployMaps}
              items={opts.items}
              profile={me.profile}
              hangar={opts.hangar}
            />
            <p className="lobby-legend">
              <i className="fixed" /> Always open <i className="maybe" /> Some raids
            </p>
          </>
        }
        action={{
          label: raidButton.label,
          primary: raidButton.primary,
          disabled: raidButton.disabled,
          onClick: raidButton.onClick,
          status: partyStatus,
        }}
        onClose={() => setSheet(null)}
      />
    );
  }

  return (
    <div className="menu lobby">
      <CharacterStage items={opts.items} character={look} accent={accent} figures={figures} />
      {top}
      <div className="lobby-main">
        <LobbyNav items={nav} />
        <span className="raid-spacer" />
        <div className="lobby-right">
          {side}
          {/* Party hangs left of Deploy so Deploy keeps the loadout card's width (2026-11-11). */}
          {
            <button
              className={`lobby-chip lobby-party-button${together ? ' active' : ''}`}
              aria-label="Party"
              onClick={() => openParty()}
            >
              <Icon name="party" size={20} />
              <span>{party ? `${party.members.length}` : 'Party'}</span>
              {invites > 0 && <b className="lobby-badge">{invites}</b>}
            </button>
          }
          <button
            className="lobby-deploy-button"
            disabled={!raid}
            onClick={() => {
              setNotice(null);
              setSheet('deploy');
            }}
          >
            <span className="lobby-deploy-label">Deploy</span>
            <span className="lobby-deploy-line">{deployLine}</span>
            {partyStatus && <span className="lobby-deploy-line">{partyStatus}</span>}
          </button>
        </div>
      </div>
      {notice && <Toast onDismiss={() => setNotice(null)}>{notice}</Toast>}
      {deploy}
      {sheet === 'modes' && (
        <Drawer side="left" title="Game mode" onClose={() => setSheet(null)}>
          <ModeList
            modes={modeCards}
            current={mode}
            disabled={busy}
            onPick={(id) => pickMode(id as GameMode)}
          />
        </Drawer>
      )}
      {sheet === 'party' && (
        <Drawer side="right" title="Party" onClose={() => setSheet(null)}>
          <PartyStrip
            party={partyRes}
            focus={partyFocus}
            me={me.username}
            onParty={setPartyRes}
            onNotice={setNotice}
            onFriends={() => navigate('friends')}
          />
        </Drawer>
      )}
    </div>
  );
}

/** The invite plinth's dark figure: no gear, empty hands. */
const STAND_IN = standing(createGear(false));

/**
 * How the other members look, by account id, for the stage: fetched once when someone
 * joins and again when a member's look tag changes, not with every heartbeat.
 */
function usePartyLooks(party: Party | null, me: string): ReadonlyMap<string, Character> {
  const [looks, setLooks] = useState<{ tags: Map<string, string>; chars: Map<string, Character> }>(
    () => ({ tags: new Map(), chars: new Map() }),
  );
  const others = (party?.members ?? []).filter((m) => m.username !== me);
  const want = others.map((m) => `${m.id}:${m.look}`).join(',');
  useEffect(() => {
    if (!others.length || others.every((m) => !m.look || looks.tags.get(m.id) === m.look)) return;
    let live = true;
    fetchPartyLooks().then(
      ({ looks: got }) => {
        if (!live) return;
        setLooks((was) => {
          const tags = new Map(was.tags);
          const chars = new Map(was.chars);
          for (const l of got) {
            if (tags.get(l.id) === l.look) continue;
            tags.set(l.id, l.look);
            chars.set(l.id, lobbyLook(standing(l.gear)));
          }
          return { tags, chars };
        });
      },
      (err: unknown) => {
        // Not worth a notice: they stand on a bare plinth until the next change.
        if (!(err instanceof AccountError)) throw err;
      },
    );
    return () => {
      live = false;
    };
    // Keyed by who's in the party and how they look, not the party object.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [want]);
  return looks.chars;
}

/** The Friends button's line: who's online, from the menu's heartbeat (UX-5). */
function friendsLine(p: PartyResponse | null): string {
  if (!p || !p.friendCount) return 'Add friends and invite them to your party';
  return p.friendsOnline ? `${p.friendsOnline} online` : 'No one online';
}

/** The stash's sorts, in the Sort menu. */
const SORTS: readonly [SortKey, string][] = [
  ['type', 'By type'],
  ['rarity', 'By rarity'],
  ['value', 'By value'],
];

function StashPage({
  stash,
  items,
  quests,
  saver,
  notice,
  onBack,
  bar,
  onUpgradePage,
  onSell,
  onList,
  onFill,
  startPage,
  view,
  reselect,
  go,
}: {
  stash: StashState;
  items: ItemDb;
  quests: readonly QuestDef[];
  saver: StashSaver;
  notice: string | null;
  onBack: () => void;
  bar: PageBar;
  /** Opens the Hangar on the Stash module, whose next level gives the next page; null without one. */
  onUpgradePage: (() => void) | null;
  /** Sells items, all or none, or `count` of one stack; the page shown is kept. Resolves when sold or refused. */
  onSell: (refs: ItemRef[], page: number, count?: number) => Promise<void>;
  /** Lists `count` of an item on the market at `price` each. Resolves when listed or refused. */
  onList: (from: ItemRef, price: number, count: number, page: number) => Promise<void>;
  /** Sells `count` of an item into its buy orders for `total`. Resolves when sold or refused. */
  onFill: (item: string, count: number, total: number, page: number) => Promise<void>;
  /** The page to show when the stash is (re)opened. */
  startPage: number;
  /** Where the stash tells the menu its page and selection, for Back to bring them back. */
  view: { current: StashView };
  /** An item to open the panel of as the stash opens (Back to it); taken, then cleared. */
  reselect: { current: ItemRef | null };
  /** Where an item's Usage and Source rows lead: a vendor's offer, the market on an item. */
  go: Pick<PlayerView, 'goVendor' | 'goMarket' | 'goItems'>;
}): ReactNode {
  const [version, bump] = useReducer((n: number) => n + 1, 0);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<Category>('all');
  const [sortNote, setSortNote] = useState<string | null>(null);
  // A short message over the stash that goes by itself (quick equip's "Stash full", "No room").
  const [toast, setToast] = useState<string | null>(null);
  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2500);
    return () => window.clearTimeout(t);
  }, [toast]);
  const hit = searcher(items, query, category);
  const hits = stash.profile.stash.map((page) => (hit ? countHits(page, hit) : 0));
  /** Leaving the stash, back or by a quick link: auto sort puts loose items onto their category pages first (H4). */
  const leave = (go: () => void): void => {
    let changed = sortToCategoryPages(items, stash.profile);
    if (settings.current.autoSort) {
      // A page that wouldn't all fit sorted stays as it is.
      const pages = stash.profile.stash;
      const before = JSON.stringify(pages);
      for (const page of pages) sortGrid(items, page, 'type');
      if (JSON.stringify(pages) !== before) changed = true;
    }
    if (changed) {
      saver.changed();
      // The sort moved things: the panel stays on the same item.
      inv.followSelection();
    }
    report();
    go();
  };
  const close = (): void => leave(onBack);
  // The controller's open "container" is the page shown: a double-tap into the stash
  // tries it first. A new stash (a page added, or reloaded) opens on startPage.
  const inv = useMemo(() => {
    const pageOf = (): number => Math.max(0, stashPageOf(ctrl.target ?? { kind: 'self' }));
    const ctrl: InventoryController = new InventoryController(
      {
        sim: stash.sim,
        player: stash.player,
        items,
        send: (action: InventoryAction) => {
          // Read each time: the admin page, a tap away, can change them.
          applySimCheats(stash.player, readCheats());
          if (applyStash(stash, items, action, pageOf())) saver.changed();
          else if (stashNoRoom(stash, items, action)) {
            sounds().play(GAME_SOUNDS.refuse);
            setToast('No room');
          }
          bump();
        },
        nameOf: () => {
          const only = stash.profile.stash[pageOf()]?.only;
          if (only) return `Stash · ${CATEGORIES.find((c) => c.id === only)!.label}`;
          return stash.profile.stash.length > 1 ? `Stash · page ${pageOf() + 1}` : 'Stash';
        },
        close,
        stash: true,
        sell: (refs, count) => onSell(refs, pageOf(), count),
        list: (ref, price, count) => onList(ref, price, count, pageOf()),
        fill: (item, count, total) => onFill(item, count, total, pageOf()),
        market: () => ({ money: stash.profile.money, locked: marketLocked(stash.profile) }),
        get account(): PlayerView {
          // The links are new each render but do the same (they only set the menu's state).
          return { profile: stash.profile, ...go };
        },
        quests,
      },
      stashOwner(Math.min(startPage, stash.profile.stash.length - 1)),
      bump,
    );
    const back = reselect.current;
    reselect.current = null;
    if (back) ctrl.reselect(back);
    return ctrl;
    // onBack and onSell are new each render, but do the same: no need for a new controller.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stash, items, saver]);
  const shown = stashPageOf(inv.target ?? { kind: 'self' });
  /** Tells the menu what's shown, for Back to this screen. */
  const report = (): void => {
    view.current = {
      page: Math.max(0, stashPageOf(inv.target ?? { kind: 'self' })),
      selected: inv.selling ? null : inv.selected,
    };
  };
  report();
  const show = (p: number): void => {
    inv.setTarget(stashOwner(p));
  };
  /** Sorts the page shown (2026-11-06); refused, it says so and nothing moves. */
  const sort = (by: SortKey): void => {
    const page = stash.profile.stash[Math.max(0, shown)]!;
    inv.select(null);
    if (sortGrid(items, page, by)) {
      saver.changed();
      setSortNote(null);
    } else setSortNote("It wouldn't all fit sorted: make some room first.");
    bump();
  };
  /**
   * Empties the gear into the stash and puts on the best kit (2026-11-09, the user's
   * call; stash-quick-equip.ts). If what comes off won't fit, nothing changes.
   */
  const equipBest = (): void => {
    inv.select(null);
    const result = quickEquip(stash.profile, items, favorites(), Math.max(0, shown));
    if (result === 'full') {
      sounds().play(GAME_SOUNDS.refuse);
      setToast('Stash full');
    } else if (result === 'equipped') saver.changed();
    bump();
  };
  const page = stash.profile.stash[Math.max(0, shown)]!;
  const used = page.items.reduce(
    (n, g) => n + itemSize(items, g.item)[0] * itemSize(items, g.item)[1],
    0,
  );
  const stashWorth = worth(
    items,
    stash.profile.stash.flatMap((p) => p.items.map((g) => g.item)),
  );
  // Down the right of the grid (UX-3, 2026-11-08), not in the header.
  const tabs = (
    <div
      className="stash-pages"
      role="tablist"
      aria-label="Stash pages"
      aria-orientation="vertical"
    >
      {stash.profile.stash.map((g, p) => {
        const label = g.only ? CATEGORIES.find((c) => c.id === g.only)!.label : `page ${p + 1}`;
        return (
          <button
            key={p}
            role="tab"
            aria-selected={p === shown}
            className={`stash-page${g.only ? ' stash-cat' : ''}${p === shown ? ' active' : ''}${hit && !hits[p] ? ' no-hits' : ''}`}
            aria-label={`Stash ${label}${hit ? `, ${hits[p]} found` : ''}`}
            title={g.only ? `${label} page: only ${label.toLowerCase()} go here` : undefined}
            data-drop={JSON.stringify({ into: stashOwner(p) })}
            onClick={() => show(p)}
            // The next page's button comes after the plain pages, before the category ones.
            style={{ order: g.only ? 2 : 0 }}
          >
            {g.only ? <CategoryIcon id={g.only} /> : p + 1}
            {hit && hits[p]! > 0 && <span className="stash-page-hits">{hits[p]}</span>}
          </button>
        );
      })}
      {/*
        More rows: a + that opens the Hangar on the Stash module, whose levels give them
        (the user's call). After the plain pages, before the category ones.
      */}
      {onUpgradePage && (stash.profile.hangar[STASH_MODULE] ?? 0) < STASH_TOP && (
        <button
          className="stash-buy"
          title="More stash rows come with Stash module levels (Hangar)"
          aria-label="More stash rows: see the Stash module in the Hangar"
          onClick={() => leave(onUpgradePage)}
          style={{ order: 1 }}
        >
          +
        </button>
      )}
    </div>
  );
  const head = (
    <>
      <span className="raid-spacer" />
      <span className="stash-used" title="Cells used on this page">
        {used}/{page.w * page.h}
      </span>
    </>
  );
  // The bar along the stash's bottom (2026-11-09, the user's call): sort, and sell.
  const foot = (
    <>
      <DropMenu button="Sort" up start>
        {SORTS.map(([by, label]) => (
          <MenuItem key={by} onPick={() => sort(by)}>
            {label}
          </MenuItem>
        ))}
        <MenuItem
          check
          split
          checked={settings.current.autoSort}
          onPick={() => {
            const on = !settings.current.autoSort;
            settings.update((x) => {
              x.autoSort = on;
            });
            bump();
          }}
        >
          Auto sort on close
        </MenuItem>
      </DropMenu>
      <span className="raid-spacer" />
      {!inv.selling && <button onClick={() => inv.startSelling()}>Sell</button>}
    </>
  );
  const search: StashSearch = {
    query,
    setQuery,
    category,
    setCategory,
    hit,
    found: hits.reduce((sum, n) => sum + n, 0),
    // The page's top bar names it; the panel's bar says only what it's worth (UI-4).
    title: <Worth n={stashWorth} />,
    head,
    foot,
    gearFoot: (
      <button
        className="stash-quick-equip"
        title="Put everything in the stash, then equip the best gun you have rounds for, armor, bags and meds"
        onClick={equipBest}
      >
        Quick equip
      </button>
    ),
    tabs,
  };
  return (
    <Page
      title="Stash"
      onBack={close}
      current="stash"
      bar={{
        ...bar,
        money: stash.profile.money,
        onLink: (to) => leave(() => bar.onLink(to)),
      }}
      notice={sortNote ?? notice}
    >
      {/* The raid button is on the menu; selling and sorting in the bar along the stash's bottom. */}
      <StashSearchContext.Provider value={search}>
        <Inventory inv={inv} version={version} />
      </StashSearchContext.Provider>
      {toast && <Toast onDismiss={() => setToast(null)}>{toast}</Toast>}
    </Page>
  );
}

/**
 * The main menu between sign-in and a raid (session 13): start a raid, the stash and
 * loadout, settings. Resolves when the player starts a raid, once the stash is saved.
 * Loaded lazily, like the other screens.
 */
export function showMainMenu(container: HTMLElement, opts: MenuOptions): Promise<MenuChoice> {
  return new Promise((resolve) => {
    const root = createRoot(container);
    container.hidden = false;
    // The item details' Source and the deploy screen's loot read the map index: ask for it now.
    warmMapIndex();
    root.render(
      <Menu
        opts={opts}
        onRaid={(choice) => {
          root.unmount();
          container.hidden = true;
          resolve(choice);
        }}
      />,
    );
  });
}
