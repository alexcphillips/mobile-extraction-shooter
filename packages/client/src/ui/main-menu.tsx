import {
  applyStash,
  itemDef,
  itemSize,
  pickHost,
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
  type PartyResponse,
  type ProfileResponse,
  MARKET,
  type MyMarketResponse,
  type SignalsResponse,
  type HangarModuleDef,
  type QuestDef,
  type SortKey,
  type StashState,
  type VendorDef,
  levelOf,
  underLevel,
} from '@mes/shared';
import { warmItemOrigins } from '../content';
import {
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { LevelBadge } from './level-badge';
import { createRoot } from 'react-dom/client';
import { AccountError, call } from '../account';
import { ConnTest, type TestReport } from '../net/conn-test';
import { applySimCheats, readCheats } from '../admin-cheats';
import type { CoopOptions } from '../play/coop';
import { onRaidServer } from '../play/raid-server';
import { PartyWatch, joinParty, pickPartyRaid, setReady, startPartyRaid } from '../social';
import { settings } from '../settings';
import { StashSaver } from '../stash';
import { AdminPage } from './admin-page';
import { ConnTestPanel } from './conn-test-panel';
import { FriendsPage } from './friends-page';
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
  type ModeCard,
  type NavItem,
} from './lobby';
import { overviewMap } from './map-overview';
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
import { questCounts, questsLine } from './quests-page';
import { VendorsPage } from './vendors-page';
import { MarketPage } from './market-page';
import { HangarPage } from './hangar-page';
import { hangarLine } from './hangar-text';

/** A raid the menu can start. */
export interface RaidChoice {
  id: string;
  name: string;
  /** Seconds. */
  duration: number;
  /** Its map's id in content/maps, for the deploy screen's overview. */
  map: string;
  /** Shown on its entry: "starter". */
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
  /** A party raid: whether this device hosts it or joins it, and who's in it. */
  coop?: CoopOptions;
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

type Page = 'menu' | 'stash' | 'vendors' | 'market' | 'hangar' | 'admin' | 'friends';

/** What you're wearing, for the stash button's tooltip: guns and armor by name. */
const SHOWN: readonly GearSlot[] = ['primary1', 'primary2', 'sidearm', 'helmet', 'bodyArmor'];

function loadoutLine(items: ItemDb, me: ProfileResponse): string {
  const gear = me.profile.gear as unknown as Record<GearSlot, Item | null>;
  const names = SHOWN.flatMap((s) => (gear[s] ? [itemDef(items, gear[s].item).name] : []));
  return names.length ? names.join(' · ') : 'Only your knife';
}

function Menu({ opts, onRaid }: { opts: MenuOptions; onRaid: (c: MenuChoice) => void }) {
  const [page, setPage] = useState<Page>('menu');
  /** The module the Hangar opens on: the stash's + opens it on Stash. */
  const [hangarStart, setHangarStart] = useState<string | null>(null);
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
        if (live) setMarketWaiting(m.sales + m.returns);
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

  // The connection test (co-op C4): started here, or by a call from another member.
  const test = useRef<ConnTest | null>(null);
  const [testReport, setTestReport] = useState<TestReport | null>(null);
  const nameOf = (id: string): string =>
    party?.members.find((m) => m.id === id)?.username ?? 'someone';
  // The test outlives renders: it reads the names as they are now.
  const names = useRef(nameOf);
  useEffect(() => {
    names.current = nameOf;
  });
  const openTest = (): ConnTest => {
    test.current ??= new ConnTest((id) => names.current(id), setTestReport);
    return test.current;
  };
  const closeTest = (): void => {
    test.current?.stop();
    test.current = null;
    setTestReport(null);
  };
  useEffect(() => () => test.current?.stop(), []);
  // Someone's calling: pick the signals up and answer. Not once a party raid has started:
  // its calls are for the raid, which picks them up itself.
  const signals = partyRes?.signals ?? 0;
  const starting = !!party?.start && !joined.has(party.start.session);
  useEffect(() => {
    if (!signals || starting) return;
    call('GET', '/party/signals')
      .then((r) => r.json() as Promise<SignalsResponse>)
      .then((r) => (r.signals.length ? openTest().handle(r.signals) : undefined))
      .catch((err: unknown) => {
        if (!(err instanceof AccountError)) throw err;
      });
  }, [signals, starting, partyRes]);
  const startTest = (): void => {
    if (!party) return;
    closeTest();
    void openTest()
      .callAll(party.members.filter((m) => m.username !== me.username && m.online).map((m) => m.id))
      .catch((err: unknown) => {
        if (!(err instanceof AccountError)) throw err;
        setNotice(`The test couldn't start: ${err.message}`);
      });
  };
  // Leading, the party follows your pick.
  useEffect(() => {
    if (!leading || !raid || party?.raid === raid.id) return;
    pickPartyRaid(raid.id).then(setPartyRes, (err: unknown) => {
      if (!(err instanceof AccountError)) throw err;
    });
  }, [leading, raid, party?.raid]);

  /** Saves the stash, then goes into the raid. */
  const go = (raidId: string, coop?: CoopOptions): void => {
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
        ...(coop ? { coop } : {}),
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
  // go, hosting it or joining the host. Read through a ref, as the heartbeat outlives renders.
  useEffect(() => {
    onStart.current = (p) => {
      const s = p.party?.start;
      const self = p.party?.members.find((m) => m.username === me.username);
      if (!s || !p.party || !self || joined.has(s.session)) return;
      joined.add(s.session);
      test.current?.stop();
      const hostName = p.party.members.find((m) => m.id === s.host)?.username ?? 'the host';
      const coop: CoopOptions = onRaidServer()
        ? { role: 'server', room: `party:${s.session}`, name: self.username }
        : s.host === self.id
          ? {
              role: 'host',
              session: s.session,
              name: self.username,
              guests: p.party.members
                .filter((m) => m.id !== self.id)
                .map((m) => ({ id: m.id, name: m.username })),
            }
          : {
              role: 'guest',
              session: s.session,
              name: self.username,
              host: { id: s.host, name: hostName },
            };
      setNotice(
        coop.role === 'server'
          ? 'Starting the party raid.'
          : s.host === self.id
            ? 'Starting the party raid: you host.'
            : `Joining ${hostName}'s raid…`,
      );
      go(s.raid, coop);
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

  // The lobby's drawers and the deploy screen (2026-11-09).
  const [sheet, setSheet] = useState<null | 'deploy' | 'modes' | 'party'>(null);
  // You as the lobby shows you, afresh each time you come back from another page.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const look = useMemo(() => lobbyLook(stash.player), [stash, page]);

  if (page === 'vendors') {
    const progress = (r: ProfileResponse, q: QuestDef, o: string): number => {
      const s = r.profile.quests[q.id];
      return s?.status === 'active' ? (s.progress[o] ?? 0) : 0;
    };
    return (
      <VendorsPage
        vendors={opts.vendors}
        items={opts.items}
        quests={opts.quests}
        me={me}
        notice={notice}
        onBack={() => {
          setNotice(null);
          setPage('menu');
        }}
        onStash={() => {
          setNotice(null);
          setPage('stash');
        }}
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
        onAccept={(q) =>
          saver
            .acceptQuest(q.id)
            .then(
              (r) => reopen(r, startPage, `Accepted ${q.name}.`),
              refused(`${q.name} wasn't accepted`),
            )
        }
        onHandOver={(q, o) => {
          const before = progress(me, q, o);
          return saver.handOver(q.id, o).then((r) => {
            const def = q.objectives.find((x) => x.id === o);
            const name =
              def && def.type === 'handOver' ? itemDef(opts.items, def.item).name : 'items';
            reopen(r, startPage, `Handed over ${progress(r, q, o) - before} × ${name}.`);
          }, refused('Nothing was handed over'));
        }}
        onComplete={(q) =>
          saver
            .completeQuest(q.id, startPage)
            .then(
              (r) => reopen(r, startPage, `${q.name} is done. The rewards are in your stash.`),
              refused(`${q.name} wasn't handed in`),
            )
        }
      />
    );
  }
  if (page === 'market') {
    return (
      <MarketPage
        items={opts.items}
        me={me}
        notice={notice}
        onBack={() => {
          setNotice(null);
          setPage('menu');
        }}
        onStash={() => {
          setNotice(null);
          setPage('stash');
        }}
        onList={(from, price) => {
          const name = itemDef(opts.items, from.item).name;
          return saver
            .listOnMarket(from, price)
            .then(
              (r) => reopen(r, startPage, `Listed ${name} for ${price.toLocaleString()} each.`),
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
        onCollect={() =>
          saver.collectMarket(startPage).then((r) => {
            const c = r.collected;
            const said: string[] = [];
            if (c.sales)
              said.push(
                `${c.money.toLocaleString()} money from ${c.sales} sale${c.sales === 1 ? '' : 's'}`,
              );
            if (c.returned)
              said.push(`the items of ${c.returned} listing${c.returned === 1 ? '' : 's'}`);
            const waiting = c.noRoom
              ? ` ${c.noRoom} listing${c.noRoom === 1 ? "'s" : "s'"} items wait for room in your stash.`
              : '';
            if (said.length) reopen(r, startPage, `Collected ${said.join(' and ')}.${waiting}`);
            else if (waiting) setNotice(waiting.trim());
          }, refused('Nothing was collected'))
        }
      />
    );
  }
  if (page === 'hangar') {
    return (
      <HangarPage
        modules={opts.hangar}
        start={hangarStart}
        items={opts.items}
        profile={me.profile}
        notice={notice}
        onBack={() => {
          setNotice(null);
          setPage('menu');
        }}
        onStash={() => {
          setNotice(null);
          setPage('stash');
        }}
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
    return <FriendsPage party={party} onBack={() => setPage('menu')} onParty={setPartyRes} />;
  }
  if (page === 'admin') {
    return (
      <AdminPage
        mode={mode}
        items={opts.items}
        notice={notice}
        onBack={() => {
          setNotice(null);
          setPage('menu');
        }}
        onStash={() => {
          setNotice(null);
          setPage('stash');
        }}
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
        onBack={() => {
          setNotice(null);
          void saver.flush();
          setPage('menu');
        }}
        startPage={startPage}
        onSell={(refs, on) => {
          const name =
            refs.length === 1 ? itemDef(opts.items, refs[0]!.item).name : `${refs.length} items`;
          const before = saver.me.profile.money;
          return saver
            .sell(refs)
            .then(
              (sold) =>
                reopen(
                  sold,
                  on,
                  `Sold ${name} for ${(sold.profile.money - before).toLocaleString()}.`,
                ),
              refused(`${name} wasn't sold`),
            );
        }}
        onUpgradePage={
          opts.hangar.some((m) => m.id === STASH_MODULE)
            ? () => {
                setNotice(null);
                setHangarStart(STASH_MODULE);
                setPage('hangar');
              }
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
      onClick: () => setPage('stash'),
    },
    {
      id: 'vendors',
      label: 'Vendors',
      icon: 'vendors',
      disabled: !opts.vendors.length,
      // Quests live inside the vendors (2026-11-10), so their badge and line are here.
      badge: questCounts(opts.quests, me).fresh,
      title: opts.quests.length
        ? questsLine(opts.quests, me)
        : opts.vendors.map((v) => v.name).join(' · ') || 'None yet',
      onClick: () => setPage('vendors'),
    },
    {
      id: 'market',
      label: 'Market',
      icon: 'market',
      badge: marketWaiting,
      title: marketWaiting
        ? 'Sales and returns waiting to collect'
        : levelOf(me.profile.xp) < MARKET.level
          ? `Opens at level ${MARKET.level}`
          : 'Buy from and sell to other players',
      onClick: () => setPage('market'),
    },
    {
      id: 'hangar',
      label: 'Hangar',
      icon: 'hangar',
      disabled: !opts.hangar.length,
      title: hangarLine(opts.hangar, me),
      onClick: () => {
        setHangarStart(null);
        setPage('hangar');
      },
    },
    {
      id: 'friends',
      label: 'Friends',
      icon: 'friends',
      badge: partyRes?.friendRequests ?? 0,
      title: friendsLine(partyRes),
      onClick: () => setPage('friends'),
    },
  ];
  if (import.meta.env.DEV) {
    nav.push({
      id: 'admin',
      label: 'Admin',
      icon: 'admin',
      title: 'Give yourself items, turn on cheats (dev server only)',
      onClick: () => setPage('admin'),
    });
  }
  const invites = partyRes?.invites.length ?? 0;
  // Everything you take in, vault included, as the stash's Gear Value shows it (2026-11-09).
  const loadoutWorth = gearWorth(opts.items, me.profile.gear);
  // The vault and knife survive a death, so only the rest is at risk.
  const atRisk = gearWorth(opts.items, me.profile.gear, false);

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
        <span className="lobby-money" title={`${me.profile.money.toLocaleString()} money`}>
          ${me.profile.money.toLocaleString()}
        </span>
      }
      <LevelBadge xp={me.profile.xp} />
      <span className="lobby-who">{me.username}</span>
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

  const members = party && together && (
    <ul className="lobby-party" aria-label="Party">
      {party.members.map((m) => (
        <li key={m.id} className={`${m.ready ? 'ready' : ''}${m.online ? '' : ' away'}`}>
          {m.id === party.leader && <span title="Leader">★</span>}
          {m.username}
          <i>{m.ready ? '✓' : m.online ? '…' : 'away'}</i>
        </li>
      ))}
    </ul>
  );

  // The card over Deploy: your loadout.
  const side = (
    <LoadoutCard
      items={opts.items}
      player={stash.player}
      worth={loadoutWorth}
      onOpen={() => setPage('stash')}
    />
  );

  const deployLine = raid ? `${raid.name} · ${Math.round(raid.duration / 60)} min` : 'No maps';

  let deploy: ReactNode = null;
  if (sheet === 'deploy' && raid) {
    const map = overviewMap(raid.map);
    const squads = map?.pmcs?.squads ?? null;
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
        map={map}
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
              ${atRisk.toLocaleString()}
            </Fact>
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
      <CharacterStage items={opts.items} character={look} accent={accent} />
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
              onClick={() => setSheet('party')}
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
      {members}
      {notice && (
        <button className="lobby-toast" onClick={() => setNotice(null)}>
          {notice}
        </button>
      )}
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
      {(sheet === 'party' || testReport) && (
        <Drawer
          side="right"
          title="Party"
          onClose={() => (testReport ? closeTest() : setSheet(null))}
        >
          <PartyStrip
            party={partyRes}
            me={me.username}
            onParty={setPartyRes}
            onNotice={setNotice}
            onTest={startTest}
            onFriends={() => setPage('friends')}
          />
          {testReport && (
            <ConnTestPanel
              report={testReport}
              host={party ? nameOf(pickHost(party) ?? '') : null}
              text={() => test.current?.text() ?? ''}
              onClose={closeTest}
            />
          )}
        </Drawer>
      )}
    </div>
  );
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
  onUpgradePage,
  onSell,
  startPage,
}: {
  stash: StashState;
  items: ItemDb;
  quests: readonly QuestDef[];
  saver: StashSaver;
  notice: string | null;
  onBack: () => void;
  /** Opens the Hangar on the Stash module, whose next level gives the next page; null without one. */
  onUpgradePage: (() => void) | null;
  /** Sells items, all or none; the page shown is kept. Resolves when sold or refused. */
  onSell: (refs: ItemRef[], page: number) => Promise<void>;
  /** The page to show when the stash is (re)opened. */
  startPage: number;
}): ReactNode {
  const [version, bump] = useReducer((n: number) => n + 1, 0);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<Category>('all');
  const [sortOpen, setSortOpen] = useState(false);
  const [sortNote, setSortNote] = useState<string | null>(null);
  // A short message over the stash that goes by itself (quick equip's "Stash full").
  const [toast, setToast] = useState<string | null>(null);
  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2500);
    return () => window.clearTimeout(t);
  }, [toast]);
  const hit = searcher(items, query, category);
  const hits = stash.profile.stash.map((page) => (hit ? countHits(page, hit) : 0));
  /** Leaving the stash: auto sort puts loose items onto their category pages first (H4). */
  const close = (): void => {
    let changed = sortToCategoryPages(items, stash.profile);
    if (settings.current.autoSort) {
      // A page that wouldn't all fit sorted stays as it is.
      const pages = stash.profile.stash;
      const before = JSON.stringify(pages);
      for (const page of pages) sortGrid(items, page, 'type');
      if (JSON.stringify(pages) !== before) changed = true;
    }
    if (changed) saver.changed();
    onBack();
  };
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
          bump();
        },
        nameOf: () => {
          const only = stash.profile.stash[pageOf()]?.only;
          if (only) return `Stash · ${CATEGORIES.find((c) => c.id === only)!.label}`;
          return stash.profile.stash.length > 1 ? `Stash · page ${pageOf() + 1}` : 'Stash';
        },
        close,
        stash: true,
        sell: (refs) => onSell(refs, pageOf()),
        quests,
      },
      stashOwner(Math.min(startPage, stash.profile.stash.length - 1)),
      bump,
    );
    return ctrl;
    // onBack and onSell are new each render, but do the same: no need for a new controller.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stash, items, saver]);
  const shown = stashPageOf(inv.target ?? { kind: 'self' });
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.code === 'Escape') close();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });
  const show = (p: number): void => {
    inv.setTarget(stashOwner(p));
  };
  /** Sorts the page shown (2026-11-06); refused, it says so and nothing moves. */
  const sort = (by: SortKey): void => {
    setSortOpen(false);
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
          onClick={() => {
            close();
            onUpgradePage();
          }}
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
      <span className="stash-sort">
        <button
          className={sortOpen ? 'active' : undefined}
          aria-expanded={sortOpen}
          onClick={() => setSortOpen(!sortOpen)}
        >
          Sort
        </button>
        {sortOpen && (
          <span className="stash-sort-menu" role="menu">
            {SORTS.map(([by, label]) => (
              <button key={by} role="menuitem" onClick={() => sort(by)}>
                {label}
              </button>
            ))}
            <label className="stash-auto-sort" title="Sort every page by type on leaving the stash">
              <input
                type="checkbox"
                checked={settings.current.autoSort}
                onChange={(e) => {
                  const on = e.target.checked;
                  settings.update((s) => {
                    s.autoSort = on;
                  });
                  bump();
                }}
              />
              Auto sort on close
            </label>
          </span>
        )}
      </span>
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
    title: (
      <>
        Stash <Worth n={stashWorth} />
      </>
    ),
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
    <div className="raid stash" role="dialog" aria-label="Stash">
      {/* A back arrow and the title, and the money on the right (2026-11-09, the user's
          call); Vendors and the raid button are on the menu, selling and sorting in the bar
          along the stash's bottom. */}
      <header className="raid-tabs stash-top">
        <button className="stash-back" aria-label="Back" onClick={close}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path
              d="M19 12H5M11 5l-7 7 7 7"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
        <span className="stash-top-title">Stash</span>
        <span className="raid-spacer" />
        <span className="stash-money">${stash.profile.money.toLocaleString()}</span>
      </header>
      {(sortNote ?? notice) && <p className="menu-notice">{sortNote ?? notice}</p>}
      <StashSearchContext.Provider value={search}>
        <Inventory inv={inv} version={version} />
      </StashSearchContext.Provider>
      {toast && (
        <button className="stash-toast" role="status" onClick={() => setToast(null)}>
          {toast}
        </button>
      )}
    </div>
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
    // The item details' Source compiles every raid's map: do it now, between frames.
    warmItemOrigins();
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
