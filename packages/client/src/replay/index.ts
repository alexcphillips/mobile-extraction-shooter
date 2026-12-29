import { TICK_RATE, newProfile, readNavBake } from '@mes/shared';
import {
  ensureMap,
  ensureTutorial,
  loadItems,
  loadMap,
  loadRaid,
  loadStartingKit,
  loadTutorial,
  raidIds,
} from '../content';
import { startPlay, type PlayElements, type PlayOptions } from '../play';
import { loadReplay } from './load';
import { ReplayBar } from './replay-bar';
import { NOT_SHOWN, ReplayLink } from './replay-link';

/*
 * The admin's viewer for a recorded raid (docs/features/replays.md), at /replay on the
 * admin board's server (scripts/admin.mjs), never in the game's build: the raid screen,
 * watching a ReplayLink in a room's place.
 *
 *   /replay?room=<room>&place=local|live[&at=<seconds into the raid>]
 */
export async function startReplay(
  elements: PlayElements,
  q: URLSearchParams,
  debug: Omit<PlayOptions, 'raid' | 'test' | 'serverRaid' | 'profile'>,
  status: (text: string) => void,
): Promise<void> {
  const room = q.get('room') ?? '';
  const place = q.get('place') === 'live' ? 'live' : 'local';
  status('Loading the recording…');
  const data = await loadReplay(place, room);
  // for the tutorial's kit below
  await ensureTutorial('tutorial');
  const { map: played, nav, drawn } = data.builds[0]!;
  const raid = raidIds().find((id) => loadRaid(id).map === played.id);
  if (!raid) throw new Error(`no raid here is played on ${played.id}`);
  if (!drawn) await ensureMap(played.id);
  // No drawing kept: today's scenery, with the walls and doors the raid had.
  const map = drawn ?? { ...loadMap(played.id), ...played };
  status('Running the raid to its start…');
  const replay = new ReplayLink(data);
  // Opened at a time in the raid (the board's Play page, at a fight): there before it shows.
  const at = Number(q.get('at'));
  if (at > 0) await replay.seek(at * TICK_RATE);
  const back = (): void => location.assign('/admin.html#/recordings');
  await startPlay(elements, {
    ...debug,
    raid,
    test: null,
    serverRaid: '',
    // No one's: the raid screen wants a profile for what a watcher never uses.
    profile: newProfile(loadItems(), loadStartingKit(loadTutorial('tutorial').kit)),
    coop: {
      role: 'watch',
      target: { room },
      over: back,
      replay: {
        link: replay,
        omit: NOT_SHOWN,
        map,
        nav: readNavBake(nav),
        bar: (parent, leave, scene) => new ReplayBar(parent, replay, leave, scene),
      },
    },
    status,
  });
}
