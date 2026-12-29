import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  RECORDING_VERSION,
  RaidLoop,
  apply,
  Recorder,
  Replay,
  type RaidJoiner,
  type RaidTick,
  type RaidUi,
  type RaidUiNews,
  type RaidWatching,
  type RaidWelcome,
  type Recording,
} from '@mes/shared';
import {
  SCENARIO_CONTENT,
  SCENARIO_MAP,
  SCENARIO_NAV,
  scenarioInput,
  scenarioRaid,
} from '../../../shared/src/net/checkpoint-scenario';
import { FREE_CAMERA, ReplayLink } from './replay-link';

/*
 * The replay as a watcher's connection (docs/features/replays.md): it says whose view it
 * is, gives that view whole, then the ticks that player was sent, and does so again from
 * any time and through any player's eyes. The raid here is the checkpoint scenario's two
 * players, recorded in two stretches as a raid carried on after a reset is.
 */

type Said = RaidWatching | RaidWelcome | RaidTick | RaidUiNews;

const stored = (r: Recorder): Recording =>
  JSON.parse(
    JSON.stringify({
      v: RECORDING_VERSION,
      build: 'b',
      map: 'flat',
      start: r.start,
      ops: r.take(),
    }),
  ) as Recording;

/** 90 ticks from the beginning, then 60 more carried on from the checkpoint at 90. */
function twoStretches(): Recording[] {
  const joiners = (
    JSON.parse(JSON.stringify(scenarioRaid().checkpoint())) as {
      seats: { joiner: RaidJoiner }[];
    }
  ).seats.map((s) => s.joiner);
  const first = new Recorder({ how: 'begin', seed: 7, seconds: 600 });
  const loop = new RaidLoop(SCENARIO_CONTENT, SCENARIO_MAP, SCENARIO_NAV, 600, 7);
  loop.recordTo(first);
  for (const j of joiners) {
    loop.join(j);
    loop.connection(j.account, true);
  }
  loop.begin();
  const play = (l: RaidLoop, from: number, to: number): void => {
    for (let i = from; i <= to; i++) {
      for (const j of joiners) l.receive(j.account, { t: 'input', i: [scenarioInput(i)] });
      l.tick();
    }
  };
  play(loop, 1, 90);
  const text = JSON.stringify(loop.checkpoint());
  const second = new Recorder({ how: 'restore', checkpoint: JSON.parse(text) });
  const on = RaidLoop.restore(SCENARIO_CONTENT, SCENARIO_MAP, SCENARIO_NAV, JSON.parse(text));
  on.recordTo(second);
  for (const j of joiners) on.connection(j.account, true);
  play(on, 91, 150);
  return [stored(first), stored(second)];
}

function link(snapEvery?: number, recordings = twoStretches()): { link: ReplayLink; said: Said[] } {
  const l = new ReplayLink(
    {
      recordings,
      builds: recordings.map(() => ({
        Replay,
        content: SCENARIO_CONTENT,
        map: SCENARIO_MAP,
        nav: SCENARIO_NAV,
        drawn: null,
        build: 'b',
      })),
    },
    snapEvery,
  );
  const said: Said[] = [];
  l.listen((data) => said.push(JSON.parse(data) as Said));
  return { link: l, said };
}

describe('a replay as a watcher’s connection', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it('says whose view it is, gives it whole, then that player’s ticks at the speed set', async () => {
    const { link: l, said } = link();
    expect(l.length).toBe(150);
    await vi.advanceTimersByTimeAsync(0);
    expect(said.map((m) => m.t)).toEqual(['watching', 'welcome']);
    const who = (said[0] as RaidWatching).who;
    expect((said[1] as RaidWelcome).you).toBe(who);
    expect((said[0] as RaidWatching).can).toHaveLength(2);
    await vi.advanceTimersByTimeAsync(1000);
    const ticks = said.filter((m): m is RaidTick => m.t === 'tick');
    expect(ticks.length).toBeGreaterThan(25);
    expect(ticks.length).toBeLessThan(35);
    // Each tick is the next one of the raid.
    expect(ticks.every((t, i) => i === 0 || t.n === ticks[i - 1]!.n + 1)).toBe(true);
    l.speed = 4;
    const before = l.tick;
    await vi.advanceTimersByTimeAsync(500);
    expect(l.tick - before).toBeGreaterThan(50);
    l.playing = false;
    const paused = l.tick;
    await vi.advanceTimersByTimeAsync(500);
    expect(l.tick).toBe(paused);
    l.close();
  });

  it('jumps into the stretch that holds a time, and back, with the view whole each time', async () => {
    const { link: l, said } = link();
    await vi.advanceTimersByTimeAsync(0);
    l.playing = false;
    said.length = 0;
    const there = l.seek(120);
    await vi.advanceTimersByTimeAsync(50);
    await there;
    expect(l.tick).toBe(120);
    expect(said.map((m) => m.t)).toEqual(['watching', 'welcome']);
    expect((said[1] as RaidWelcome).state.tick).toBe(120);
    said.length = 0;
    const back = l.seek(30);
    await vi.advanceTimersByTimeAsync(50);
    await back;
    expect(l.tick).toBe(30);
    expect((said[1] as RaidWelcome).state.tick).toBe(30);
    expect(l.drift).toBeNull();
    l.close();
  });

  it('changes to another player’s view when asked as a watcher asks', async () => {
    const { link: l, said } = link();
    await vi.advanceTimersByTimeAsync(0);
    l.playing = false;
    const first = said[0] as RaidWatching;
    const other = first.can.find((id) => id !== first.who)!;
    said.length = 0;
    l.send(JSON.stringify({ t: 'watch', who: other }));
    expect(said.map((m) => m.t)).toEqual(['watching', 'welcome']);
    expect((said[1] as RaidWelcome).you).toBe(other);
    expect(l.players.find((p) => p.id === other)!.account).toBe(l.watchedAccount);
    l.close();
  });

  it('stops at the raid’s end', async () => {
    const { link: l } = link();
    await vi.advanceTimersByTimeAsync(0);
    l.speed = 8;
    await vi.advanceTimersByTimeAsync(5000);
    expect(l.tick).toBe(150);
    expect(l.playing).toBe(false);
    l.close();
  });

  it('gives the free camera the whole raid, and flies it by its keys even while paused', async () => {
    const { link: l, said } = link();
    await vi.advanceTimersByTimeAsync(0);
    const first = said[0] as RaidWatching;
    said.length = 0;
    l.watch(FREE_CAMERA);
    expect(said.map((m) => m.t)).toEqual(['watching', 'welcome']);
    const welcome = said[1] as RaidWelcome;
    // Both players and the camera's own phantom, which is who the screen looks through.
    expect(welcome.state.entities.map((e) => e.id).sort()).toEqual(
      [...first.can, welcome.you].sort(),
    );
    expect(first.can).not.toContain(welcome.you);
    const phantom = (): { x: number; z: number; yaw: number } =>
      welcome.state.entities.find((e) => e.id === welcome.you)!;
    const start = { ...phantom() };
    // Playing: each tick brings the raid's changes; the two players walk.
    await vi.advanceTimersByTimeAsync(500);
    const played = said.filter((m): m is RaidTick => m.t === 'tick');
    expect(played.length).toBeGreaterThan(10);
    for (const m of played) if (m.p) apply(welcome.state, m.p);
    // Paused, flying forward and turning: ticks of the camera's own, the raid's tick held.
    l.playing = false;
    await vi.advanceTimersByTimeAsync(100);
    const at = l.tick;
    said.length = 0;
    l.fly.forward = 1;
    l.turn(0.5, 0);
    await vi.advanceTimersByTimeAsync(1000);
    const moves = said.filter((m): m is RaidTick => m.t === 'tick');
    // As the viewer does: each tick's changes into its copy of the raid.
    for (const m of moves) if (m.p) apply(welcome.state, m.p);
    expect(moves.length).toBeGreaterThan(20);
    expect(moves.every((m) => m.n === at)).toBe(true);
    expect(l.tick).toBe(at);
    // About 10 m on, the way it looks.
    const now = phantom();
    expect(Math.hypot(now.x - start.x, now.z - start.z)).toBeGreaterThan(8);
    expect(now.yaw).toBeCloseTo(start.yaw + 0.5);
    // A jump keeps the camera where it is and gives the whole view again.
    l.fly.forward = 0;
    said.length = 0;
    const there = l.seek(120);
    await vi.advanceTimersByTimeAsync(50);
    await there;
    expect(said.slice(0, 2).map((m) => m.t)).toEqual(['watching', 'welcome']);
    const again = (said[1] as RaidWelcome).state.entities.find((e) => e.id === welcome.you)!;
    // To within what it flew after its last tick.
    expect(Math.abs(again.x - now.x)).toBeLessThan(0.5);
    // The camera is the viewer's own: the raid behind it still runs as it ran.
    l.playing = true;
    await vi.advanceTimersByTimeAsync(1000);
    expect(l.tick).toBeGreaterThan(120);
    expect(l.drift).toBeNull();
    l.close();
  });

  it('keeps the free camera on a character followed, circling and nearing by its controls', async () => {
    const { link: l, said } = link();
    await vi.advanceTimersByTimeAsync(0);
    const who = (said[0] as RaidWatching).can[0]!;
    said.length = 0;
    // From a player's view: following takes the free camera up.
    l.follow(who);
    expect(l.watchedAccount).toBe(FREE_CAMERA);
    expect(l.following).toBe(who);
    const welcome = said.find((m): m is RaidWelcome => m.t === 'welcome')!;
    const state = welcome.state;
    const cam = (): { x: number; y: number; z: number } =>
      state.entities.find((e) => e.id === welcome.you)!;
    const them = (): { x: number; y: number; z: number } =>
      state.entities.find((e) => e.id === who)!;
    const flat = (): number => Math.hypot(cam().x - them().x, cam().z - them().z);
    const take = (): void => {
      for (const m of said) if (m.t === 'tick' && m.p) apply(state, m.p);
      said.length = 0;
    };
    take();
    const start = { ...them() };
    const far = flat();
    expect(far).toBeGreaterThan(4);
    expect(far).toBeLessThan(5.01);
    // They walk; the camera goes with them, as far off as it was.
    await vi.advanceTimersByTimeAsync(1500);
    take();
    expect(Math.hypot(them().x - start.x, them().z - start.z)).toBeGreaterThan(0.5);
    expect(flat()).toBeCloseTo(far, 3);
    // Paused: a drag circles them, forward comes nearer.
    l.playing = false;
    await vi.advanceTimersByTimeAsync(100);
    take();
    const before = { ...cam() };
    l.turn(1, 0);
    await vi.advanceTimersByTimeAsync(100);
    take();
    expect(flat()).toBeCloseTo(far, 3);
    expect(Math.hypot(cam().x - before.x, cam().z - before.z)).toBeGreaterThan(2);
    l.fly.forward = 1;
    await vi.advanceTimersByTimeAsync(200);
    l.fly.forward = 0;
    await vi.advanceTimersByTimeAsync(100);
    take();
    expect(flat()).toBeLessThan(far - 1);
    // Let go: the camera stays, and flies free again.
    const held = { ...cam() };
    l.follow(null);
    expect(l.following).toBeNull();
    l.playing = true;
    await vi.advanceTimersByTimeAsync(500);
    take();
    expect(cam().x).toBe(held.x);
    expect(cam().z).toBe(held.z);
    expect(l.drift).toBeNull();
    l.close();
  });

  it('jumps from the snapshots it kept to the same view a run from the start gives', async () => {
    // One with a snapshot every 20 ticks, one with none: the same jumps, the same views.
    const quick = link(20);
    const slow = link(1e9);
    await vi.advanceTimersByTimeAsync(0);
    quick.link.playing = slow.link.playing = false;
    const jump = async (l: ReplayLink, tick: number): Promise<void> => {
      const there = l.seek(tick);
      await vi.advanceTimersByTimeAsync(50);
      await there;
    };
    const view = (said: Said[]): string =>
      JSON.stringify(said.filter((m): m is RaidWelcome => m.t === 'welcome').at(-1));
    // To each recording's end once, passing every snapshot's tick.
    for (const end of [90, 150]) {
      await jump(quick.link, end);
      await jump(slow.link, end);
    }
    expect(quick.link.snapshots).toBe(7);
    expect(quick.link.readTo).toBe(150);
    expect(slow.link.snapshots).toBe(0);
    // Back and forth: within the first recording, across the reset, onto a snapshot's tick.
    for (const tick of [47, 25, 80, 131, 100, 40, 95, 149]) {
      quick.said.length = slow.said.length = 0;
      await jump(quick.link, tick);
      await jump(slow.link, tick);
      expect(quick.link.tick, `to ${tick}`).toBe(tick);
      expect(view(quick.said), `to ${tick}`).toBe(view(slow.said));
      expect(quick.link.drift).toBeNull();
    }
    // And the free camera's view of the whole raid, the AI's workings included.
    quick.link.watch(FREE_CAMERA);
    slow.link.watch(FREE_CAMERA);
    quick.said.length = slow.said.length = 0;
    await jump(quick.link, 70);
    await jump(slow.link, 70);
    expect(view(quick.said)).toBe(view(slow.said));
    quick.link.close();
    slow.link.close();
  });

  it('reads ahead to the raid’s end by itself, so a first jump far ahead has a snapshot', async () => {
    const { link: l, said } = link(20);
    await vi.advanceTimersByTimeAsync(0);
    l.playing = false;
    expect(l.readTo).toBeLessThan(150);
    await vi.advanceTimersByTimeAsync(2000);
    // Both recordings, without the replay shown having moved.
    expect(l.readTo).toBe(150);
    expect(l.snapshots).toBe(7);
    expect(l.tick).toBeLessThan(20);
    expect(l.drift).toBeNull();
    said.length = 0;
    const there = l.seek(145);
    await vi.advanceTimersByTimeAsync(50);
    await there;
    expect(l.tick).toBe(145);
    expect(said.some((m) => m.t === 'welcome')).toBe(true);
    l.close();
  });

  it('opens the screens the watched player had open, after a jump too, and none for the free camera', async () => {
    const bag: RaidUi = {
      screen: { tab: 'inventory', target: { kind: 'container', id: 'crate' } },
      picker: null,
    };
    const recordings = twoStretches();
    const { ops } = recordings[0]!;
    // Seat 0 opens a crate before tick 41 and shuts it before tick 61.
    const before = (tick: number): number => {
      let n = 0;
      return ops.findIndex((op) => op === 0 && ++n === tick);
    };
    ops.splice(before(61), 0, ['u', 0, { screen: null, picker: null }]);
    ops.splice(before(41), 0, ['u', 0, bag]);
    const { link: l, said } = link(undefined, recordings);
    await vi.advanceTimersByTimeAsync(0);
    l.playing = false;
    l.watch(l.players[0]!.account);
    const open = (): RaidUi | undefined =>
      said.filter((m): m is RaidUiNews => m.t === 'ui').at(-1)?.ui;
    const jump = async (tick: number): Promise<void> => {
      const there = l.seek(tick);
      await vi.advanceTimersByTimeAsync(50);
      await there;
    };
    await jump(40);
    expect(open()).toBeUndefined();
    await jump(41);
    expect(open()).toEqual(bag);
    l.watch(FREE_CAMERA);
    expect(open()?.screen).toBeNull();
    l.watch(l.players[0]!.account);
    expect(open()).toEqual(bag);
    await jump(61);
    expect(open()?.screen).toBeNull();
    // The raid ran the same with them in the recording.
    await jump(90);
    expect(l.drift).toBeNull();
    l.close();
  });

  it('runs each recording on its own build', () => {
    const ran: string[] = [];
    const recordings = twoStretches();
    const on = (build: string) => ({
      Replay: class extends Replay {
        constructor(...a: ConstructorParameters<typeof Replay>) {
          super(...a);
          ran.push(build);
        }
      },
      content: SCENARIO_CONTENT,
      map: SCENARIO_MAP,
      nav: SCENARIO_NAV,
      drawn: null,
      build,
    });
    recordings[1]!.build = 'c';
    const l = new ReplayLink({ recordings, builds: [on('b'), on('c')] });
    expect(new Set(ran)).toEqual(new Set(['b']));
    expect(l.otherBuild).toBeNull();
    void l.seek(120);
    expect(ran.at(-1)).toBe('c');
    expect(l.otherBuild).toBeNull();
    l.close();
  });
});
