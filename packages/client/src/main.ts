import {
  PROTOCOL_VERSION,
  newProfile,
  type HelloResponse,
  type Profile,
  type ProfileResponse,
} from '@mes/shared';
import { unlockAudioOnTap } from './app/audio';
import { watchErrors } from './errors';
import { reloadOnStaleBuild } from './app/stale-build';
import { holdReloads } from './dev/hold-reload';
import { GAME_SOUNDS } from './audio/sound-ids';
import { sounds } from './audio/sounds';
import { preventZoom } from './app/no-zoom';
import { watchPauseTriggers } from './app/pause';
import { Hud } from './hud/hud';
import { OpticOverlay } from './hud/optic';
import { RaidHud } from './hud/raid-hud';
import { HitDirection } from './hud/hit-direction';
import { Vitals } from './hud/vitals';
import { MagCheckReadout } from './hud/mag-check';
import { startBodies } from './bodies';
import { DEV_OR_PERF } from './dev/perf-build';
import { startPerfTest } from './perf';
import { readParams } from './perf/params';
import { mountPresets } from './perf/presets';
import { AccountError, fetchProfile, syncSettings } from './account';
import type { CoopOptions } from './play/coop';
import { PartyWatch, joinCodeIn } from './social';
import { watchTarget } from './net/watch-link';
import { startPlay, type PlayElements, type PlayOptions } from './play';
import { abandonRaid, cancelRaid, forgetBrowserRaids, startServerRaid } from './raids';
import { joinQueue, type QueueEnd } from './net/raid-queue';
import {
  loadItems,
  loadQuests,
  loadHangar,
  loadRaid,
  loadStartingKit,
  ensureMaps,
  ensureTutorial,
  loadTutorial,
  loadVendors,
  raidIds,
} from './content';
import { settings } from './settings';
import { setTutorialSeen, tutorialSeen } from './tutorial-seen';
import { lastRaid } from './ui/last-raid';
import { padCursor } from './input/pad-cursor';
import { padLog } from './input/pad-diagnostics';
import { openPadTest } from './input/pad-test';

/** A tool page that reads every map: they're all fetched before it starts. */
const withMaps = <T>(page: Promise<T>): Promise<T> =>
  Promise.all([page, ensureMaps()]).then(([p]) => p);

const byId = (id: string): HTMLElement => {
  const el = document.getElementById(id);
  if (!el) throw new Error(`missing #${id}`);
  return el;
};

const status = byId('status');

async function checkServer(el: HTMLElement): Promise<void> {
  try {
    const res = await fetch('/api/hello');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const hello = (await res.json()) as HelloResponse;
    const match = hello.protocolVersion === PROTOCOL_VERSION ? '' : ' (protocol mismatch!)';
    el.textContent = `${hello.message}, ${hello.tickRate} Hz${match}`;
  } catch (err) {
    el.textContent = `server unreachable: ${err instanceof Error ? err.message : String(err)}`;
  }
}

// Not on a replay: the admin board's server has no game API.
if (location.pathname === '/replay') byId('server').textContent = '';
else void checkServer(byId('server'));
const message = (err: unknown): string => (err instanceof Error ? err.message : String(err));

watchPauseTriggers();
// A controller works menus with a cursor of its own (CP-2), once one is connected.
padCursor.start();
// What the browser reports about controllers, for Settings → Controller and the test.
padLog.start();
if (new URLSearchParams(location.search).has('padtest')) openPadTest();
if (import.meta.env.DEV && new URLSearchParams(location.search).has('victory'))
  void import('./ui/results-preview')
    .then((m) => m.previewVictory(byId('results')))
    .catch((err: unknown) => console.error('victory preview failed', err));
if (import.meta.env.DEV && new URLSearchParams(location.search).has('defeat'))
  void import('./ui/results-preview')
    .then((m) => m.previewDefeat(byId('results')))
    .catch((err: unknown) => console.error('defeat preview failed', err));
unlockAudioOnTap();
reloadOnStaleBuild();
preventZoom();
watchErrors();
// Menu buttons tick (session 19); the raid's controls and inventory have their own sounds.
byId('ui').addEventListener('click', (e) => {
  if (e.target instanceof Element && e.target.closest('button')) sounds().play(GAME_SOUNDS.tap);
});

const hud = new Hud(
  byId('controls'),
  byId('stick'),
  byId('knob'),
  byId('sprint-zone'),
  byId('sprint-lock'),
  byId('settings-button'),
);
byId('settings-button').addEventListener('click', () => {
  import('./ui/menu')
    .then((menu) => menu.openSettings(byId('ui'), hud))
    .catch((err: unknown) => (status.textContent = `settings failed: ${message(err)}`));
});

// The fps, timings and enemy overlay: dev builds only (2026-11-10), never in prod.
const showStats = (): void => {
  const on = import.meta.env.DEV && settings.current.showStats;
  byId('stats').hidden = !on;
  byId('server').hidden = !on;
};
showStats();
settings.subscribe(showStats);

// iOS sets navigator.standalone when opened from the home screen.
const standalone =
  matchMedia('(display-mode: standalone)').matches ||
  (navigator as { standalone?: boolean }).standalone === true;

// The editor pages hold Vite's reloads for files saved elsewhere (dev/hold-reload.ts).
const EDITOR_PAGES = [
  '/editor',
  '/item-editor',
  '/loot-editor',
  '/quest-editor',
  '/layout',
  '/sounds',
];
if (import.meta.hot && EDITOR_PAGES.includes(location.pathname)) holdReloads(import.meta.hot);

if (location.pathname === '/bodies') {
  for (const id of ['controls', 'settings-button']) byId(id).hidden = true;
  startBodies(byId('scene') as HTMLCanvasElement, status).catch((err: unknown) => {
    status.textContent = `bodies failed: ${message(err)}`;
  });
} else if (location.pathname === '/editor' && import.meta.env.DEV) {
  withMaps(import('./editor'))
    .then((editor) => editor.startEditor(byId('scene') as HTMLCanvasElement, byId('editor')))
    .catch((err: unknown) => (status.textContent = `editor failed: ${message(err)}`));
} else if (location.pathname === '/item-editor' && import.meta.env.DEV) {
  withMaps(import('./item-editor'))
    .then((editor) => editor.startItemEditor(byId('editor')))
    .catch((err: unknown) => (status.textContent = `item editor failed: ${message(err)}`));
} else if (location.pathname === '/loot-editor' && import.meta.env.DEV) {
  withMaps(import('./loot-editor'))
    .then((editor) => editor.startLootEditor(byId('editor')))
    .catch((err: unknown) => (status.textContent = `loot editor failed: ${message(err)}`));
} else if (location.pathname === '/quest-editor' && import.meta.env.DEV) {
  withMaps(import('./quest-editor'))
    .then((editor) => editor.startQuestEditor(byId('editor')))
    .catch((err: unknown) => (status.textContent = `quest editor failed: ${message(err)}`));
} else if (location.pathname === '/layout' && import.meta.env.DEV) {
  import('./layout-board')
    .then((board) => board.startLayoutBoard(byId('editor')))
    .catch((err: unknown) => (status.textContent = `layout board failed: ${message(err)}`));
} else if (location.pathname === '/prefab-sheet' && import.meta.env.DEV) {
  for (const id of ['controls', 'settings-button']) byId(id).hidden = true;
  withMaps(import('./editor/prefab-sheet'))
    .then((sheet) => sheet.startPrefabSheet(byId('editor')))
    .catch((err: unknown) => (status.textContent = `prefab sheet failed: ${message(err)}`));
} else if (location.pathname === '/sounds' && import.meta.env.DEV) {
  import('./sound-editor')
    .then((editor) => editor.startSoundEditor(byId('editor')))
    .catch((err: unknown) => (status.textContent = `sound editor failed: ${message(err)}`));
} else if (location.pathname === '/map-view' && import.meta.env.DEV) {
  for (const id of ['controls', 'settings-button']) byId(id).hidden = true;
  withMaps(import('./dev/map-view'))
    .then((view) => view.startMapView(byId('scene') as HTMLCanvasElement))
    .catch((err: unknown) => (status.textContent = `map view failed: ${message(err)}`));
} else if (location.pathname === '/play-test' && DEV_OR_PERF) {
  // Opened by the map editor's Play button, with the map as edited.
  import('./play-test')
    .then((test) =>
      test.startPlayTest(playElements(), debugOptions(new URLSearchParams(location.search))),
    )
    .catch((err: unknown) => (status.textContent = `play-test failed: ${message(err)}`));
} else if (location.pathname === '/replay' && import.meta.env.DEV) {
  // A recorded raid, watched again (docs/features/replays.md): opened from the admin
  // board's Recordings page, on the board's own server.
  import('./replay')
    .then((replay) =>
      replay.startReplay(
        playElements(),
        new URLSearchParams(location.search),
        debugOptions(new URLSearchParams(location.search)),
        (text) => (status.textContent = text),
      ),
    )
    .catch((err: unknown) => (status.textContent = `replay failed: ${message(err)}`));
} else if (location.pathname === '/perf') {
  mountPresets(byId('presets'));
  startPerfTest(
    {
      canvas: byId('scene') as HTMLCanvasElement,
      stats: byId('stats'),
      status,
      hud,
    },
    readParams(location.search),
  ).catch((err: unknown) => {
    status.textContent = `perf test failed: ${message(err)}`;
  });
} else {
  // ?raid=<id> picks a raid config from content/raids, ?time=<seconds> sets its timer,
  // ?spawn=<id> a player spawn in its map (?at=<x>,<z> starts you at a point instead, on the
  // floor nearest the ground; ?at=<x>,<z>,<y> on the highest floor at or below y),
  // ?nav shows the navigation grid, and ?debug shows markers, zones, patrols
  // and what enemies think, with buttons (and keys 7 and 8) for hurt and heal. ?respawn
  // brings dead enemies back, ?peaceful makes them ignore you (the admin cheat), and ?hitzones draws hit
  // zones over their bodies.
  const q = new URLSearchParams(location.search);
  // A party invite link (/join/<code>): joined once signed in, on the menu. The address
  // goes back to / so a reload doesn't join again.
  const joinCode = joinCodeIn(location.pathname);
  if (joinCode) history.replaceState(null, '', `/${location.search}`);
  // ?tutorial plays the tutorial (Settings → Play the tutorial again); ?signup, which it
  // leaves to, opens the account screen on creating one. Neither stays in the address.
  const tutorial = q.has('tutorial');
  const signup = q.has('signup');
  if (tutorial || signup) {
    q.delete('tutorial');
    q.delete('signup');
    const rest = q.toString();
    history.replaceState(null, '', `${location.pathname}${rest ? `?${rest}` : ''}`);
  }
  (tutorial ? playTutorial(q) : runGame(q, joinCode, signup)).catch(
    (err: unknown) => (status.textContent = `raid failed: ${message(err)}`),
  );
}

/**
 * The tutorial (TU-3, design.md → Tutorial): its offline raid in its kit, with no server
 * and no sign-in. Finishing or skipping it marks it seen on this device and goes to the
 * account screen, on creating an account (or, signed in, to the menu).
 */
async function playTutorial(q: URLSearchParams): Promise<void> {
  await ensureTutorial('tutorial');
  const def = loadTutorial('tutorial');
  await startPlay(playElements(), {
    ...debugOptions(q),
    raid: def.raid,
    test: null,
    serverRaid: '',
    profile: newProfile(loadItems(), loadStartingKit(def.kit)),
    tutorial: {
      def,
      leave: () => {
        setTutorialSeen();
        location.replace('/?signup');
      },
    },
    status: (text) => (status.textContent = text),
  });
}

/**
 * A first launch: nobody signed in (or the server out of reach, since the tutorial needs
 * none) and the tutorial not yet seen here. Someone signed in has it marked seen.
 */
async function firstLaunch(): Promise<boolean> {
  if (tutorialSeen()) return false;
  try {
    if (!(await fetchProfile())) return true;
  } catch (err) {
    if (err instanceof AccountError && err.code === 'offline') return true;
    throw err;
  }
  setTutorialSeen();
  return false;
}

/** The page's elements a raid draws into. */
function playElements(): PlayElements {
  return {
    canvas: byId('scene') as HTMLCanvasElement,
    stats: byId('stats'),
    hud,
    optic: new OpticOverlay(byId('optic')),
    vitals: new Vitals(byId('vitals'), byId('ammo'), byId('hurt'), byId('pain')),
    hitDirection: new HitDirection(byId('hit-dir')),
    magCheck: new MagCheckReadout(byId('mag-check')),
    raidHud: new RaidHud(
      byId('timer'),
      byId('extract'),
      byId('prompt'),
      byId('use-ring'),
      byId('breath-bar'),
      byId('stamina-bar'),
    ),
    raid: byId('raid'),
    results: byId('results'),
    enemyBars: byId('enemy-bars'),
    tutorial: byId('tutorial'),
  };
}

/** The raid options set from the URL (see above), for testing. */
function debugOptions(
  q: URLSearchParams,
): Omit<PlayOptions, 'raid' | 'test' | 'serverRaid' | 'profile'> {
  return {
    duration: Number(q.get('time')) > 0 ? Number(q.get('time')) : null,
    spawn: q.get('spawn'),
    at: parseAt(q.get('at')),
    debug: q.has('debug'),
    nav: q.has('nav'),
    respawn: q.has('respawn'),
    peaceful: q.has('peaceful'),
    hitZones: q.has('hitzones'),
    note: standalone ? 'standalone' : 'browser',
    // the perf report's repeatable minute (PF-3): dev and perf builds only
    seed: DEV_OR_PERF && q.has('seed') ? Number(q.get('seed')) >>> 0 : null,
    stepped: DEV_OR_PERF && q.has('stepped'),
  };
}

/** Why watching ended, or never began, as the raid server names it (net/watch.ts, RaidRoom). */
const WATCH_OVER: Record<string, string> = {
  dead: 'They were killed.',
  left: 'They left the raid.',
  ended: "There's no one left to watch in that raid.",
  'raid over': 'That raid is over.',
  'in-raid': "You're still in that raid.",
  'other-side':
    "You can't watch that raid: you or someone in your party fought in it on another side.",
  'not-started': "Their raid hasn't started yet. Try again in a moment.",
  full: 'Too many people are watching them already.',
  moved: 'You started watching from somewhere else.',
};

/**
 * Watching a raid (docs/coop.md, Phase 7), from a page address (watchUrl): a friend's from
 * the menu, or what's left of your party from the raid you're out of. Their view and HUD,
 * with no controls; when there's no one left to watch it says why and goes to the menu.
 */
async function watchRaid(q: URLSearchParams): Promise<void> {
  let leaving = false;
  const leave = async (why: string): Promise<void> => {
    if (leaving) return;
    leaving = true;
    if (why !== 'left')
      await (
        await accountUi()
      ).showMessage(byId('account'), {
        title: 'Watching ended',
        text: [WATCH_OVER[why] ?? "Couldn't watch that raid. They may have left it."],
        button: 'Back to the menu',
      });
    location.replace('/');
  };
  try {
    const me = await fetchProfile();
    if (!me) return void location.replace('/');
    // Still on the menu to friends and the party while watching.
    new PartyWatch(() => {});
    await startPlay(playElements(), {
      ...debugOptions(q),
      raid: loadRaid(q.get('on') ?? '').id,
      test: null,
      serverRaid: '',
      profile: me.profile,
      coop: { role: 'watch', target: watchTarget(q.get('watch')!), over: (why) => void leave(why) },
      status: (text) => (status.textContent = text),
    });
  } catch (err) {
    console.warn('watching failed', err);
    await leave(message(err));
  }
}

/**
 * The game: sign in, the main menu (stash and loadout), then a raid on the raid server
 * with the gear the API hands back; or straight back into a raid still on. The
 * results screen's button reloads the page, which comes back here. With no connection when
 * starting, it says so and goes back to the menu.
 */
async function runGame(
  q: URLSearchParams,
  joinCode: string | null,
  signup: boolean,
): Promise<void> {
  if (await firstLaunch()) {
    await playTutorial(q);
    return;
  }
  if (q.has('watch')) {
    await watchRaid(q);
    return;
  }
  const prepared = await prepareMenu(signup);
  let me = prepared.me;
  const items = loadItems();
  const wanted = q.get('raid') ?? lastRaid();
  // In the list's order (MT-2); the last one played is picked.
  const raids = raidIds()
    .map((id) => loadRaid(id))
    .map((r) => ({
      id: r.id,
      name: r.name,
      duration: r.duration,
      map: r.map,
      tags: r.tags,
      minLevel: r.minLevel,
      region: r.region,
      dev: r.dev,
    }));
  const play = (raid: string, serverRaid: string, profile: Profile, coop: CoopOptions) =>
    startPlay(playElements(), {
      raid,
      test: null,
      serverRaid,
      profile,
      ...debugOptions(q),
      coop,
      status: (text) => (status.textContent = text),
    });

  // A raid still on (the page reloaded, or iOS unloaded it): back into its room.
  if (prepared.rejoin && me.raid?.room) {
    const open = me.raid;
    const room = me.raid.room;
    try {
      await play(open.raid, open.id, me.profile, { role: 'server', room, name: me.username });
      return;
    } catch (err) {
      console.error('rejoining failed', err);
      // Couldn't get back in: a dropped connection, a slow raid server, or the raid is over
      // for this player and its result is on its way. None of that is the player going
      // missing (C26): the raid server says how the raid ends, and the API refuses to end
      // one it still runs. So ask: if its result is in, or the raid server lost it and the
      // API settles it, the reload opens the menu; if it's still on, say so and try again.
      if (await raidStillOn(open.id)) {
        await (
          await accountUi()
        ).showMessage(byId('account'), {
          title: "Couldn't get back into your raid",
          text: [
            'The raid is still on, or its result is on its way. Nothing is lost by waiting: the raid server decides how it ends.',
            'Check your connection and try again.',
          ],
          button: 'Try again',
        });
      }
      location.reload();
      return;
    }
  }

  const menuEl = byId('menu');
  for (;;) {
    const choice = await (
      await import('./ui/main-menu')
    ).showMainMenu(menuEl, {
      me,
      items,
      raids,
      raid: wanted,
      vendors: [...loadVendors().values()],
      quests: [...loadQuests().values()],
      hangar: [...loadHangar().values()],
      joinCode,
      openSettings: (done) => {
        import('./ui/menu')
          .then((menu) => menu.openSettings(byId('ui'), hud, done))
          .catch((err: unknown) => (status.textContent = `settings failed: ${message(err)}`));
      },
    });
    me = choice.me;
    let started: ProfileResponse;
    try {
      started = await startServerRaid(choice.raid);
    } catch (err) {
      if (err instanceof AccountError && err.code === 'raid-closed') {
        await (
          await accountUi()
        ).showMessage(byId('account'), {
          title: 'Map closed',
          text: [`${loadRaid(choice.raid).name} is closed for now. Pick another map.`],
          button: 'Back to the menu',
        });
        continue;
      }
      if (!(err instanceof AccountError && err.code === 'offline')) throw err;
      await noConnection('Try again');
      continue;
    }
    // Matchmaking (C18): the queue finds the raid, your party with you if it started this.
    const open = started.raid!;
    const found = await findRaid(loadRaid(choice.raid).name);
    if (found.room === null) {
      // Left the queue: called off, as if never started (unless a match beat the leaving).
      try {
        me = await cancelRaid(open.id);
      } catch (err) {
        if (!(err instanceof AccountError)) throw err;
        location.reload();
        return;
      }
      if (found.byParty)
        await (
          await accountUi()
        ).showMessage(byId('account'), {
          title: 'Raid called off',
          text: ['Someone in your party left the queue, so the whole party is out of it.'],
          button: 'Back to the menu',
        });
      continue;
    }
    await play(choice.raid, open.id, started.profile, {
      role: 'server',
      room: found.room,
      name: started.username,
    });
    return;
  }
}

const accountUi = (): Promise<typeof import('./ui/account')> => import('./ui/account');

/** Waits in the queue for the open raid: the room it's matched to, or none if left. */
async function findRaid(raidName: string): Promise<QueueEnd> {
  const { showQueue } = await import('./ui/queue-screen');
  let leave = (): void => {};
  const screen = showQueue(byId('account'), raidName, () => leave());
  const queue = joinQueue((n) => screen.waiting(n));
  leave = queue.leave;
  const end = await queue.end;
  screen.close();
  return end;
}

/**
 * Whether a raid that couldn't be gone back into is still the raid server's (C26). Asks the
 * API to end it, which it does only for a raid no raid server will report on; one still on
 * is refused as in-raid. Unreachable counts as still on: nothing is given up offline.
 */
async function raidStillOn(id: string): Promise<boolean> {
  try {
    const now = await fetchProfile();
    if (now?.raid?.id !== id) return false;
    await abandonRaid(id);
    return false;
  } catch (err) {
    if (err instanceof AccountError && ['in-raid', 'offline', 'stale'].includes(err.code))
      return true;
    throw err;
  }
}

/** Says there's no connection, and resolves when its button is pressed. */
async function noConnection(button: string): Promise<void> {
  await (
    await accountUi()
  ).showMessage(byId('account'), {
    title: 'No connection',
    text: [
      "Can't reach the server. Raids need it to start, so they can take your gear in.",
      'Check your connection and try again.',
    ],
    button,
  });
}

/**
 * Everything before the main menu, on the server: sign in if no one is. A raid still open
 * is gone back to, once the player has been told (rejoin). With no connection it says so,
 * with a button to try again, since the profile lives on the server.
 */
async function prepareMenu(signup: boolean): Promise<{ me: ProfileResponse; rejoin: boolean }> {
  forgetBrowserRaids();
  for (;;) {
    try {
      let me =
        (await fetchProfile()) ??
        (await (await accountUi()).showAccount(byId('account'), signup ? 'register' : 'login'));
      setTutorialSeen();
      syncSettings(me);
      // Left in the queue (never let into a room): nothing happened, so it's called off.
      if (me.raid && !me.raid.room) me = await cancelRaid(me.raid.id);
      if (me.raid) {
        await (
          await accountUi()
        ).showMessage(byId('account'), {
          title: 'Your raid is still on',
          text: [
            `You left ${loadRaid(me.raid.raid).name} part-way through. It carried on without you: go back before you're counted missing in action.`,
          ],
          button: 'Back to the raid',
        });
        return { me, rejoin: true };
      }
      return { me, rejoin: false };
    } catch (err) {
      if (!(err instanceof AccountError && err.code === 'offline')) throw err;
      await noConnection('Try again');
    }
  }
}

/** "x,z" as two numbers, or null. */
function parseAt(s: string | null): PlayOptions['at'] {
  const [x, z, y] = (s ?? '').split(',').map(Number);
  if (x === undefined || z === undefined || !Number.isFinite(x) || !Number.isFinite(z)) return null;
  return y !== undefined && Number.isFinite(y) ? [x, z, y] : [x, z];
}
