import { describe, expect, it } from 'vitest';
import {
  SCENARIO_CONTENT,
  SCENARIO_MAP,
  SCENARIO_NAV,
  SCENARIO_PLAYERS,
  scenarioInput,
  scenarioRaid,
} from './checkpoint-scenario';
import { RaidLoop, type RaidTick } from './raid-loop';
import { NO_UI } from './raid-ui';
import {
  RECORDING_VERSION,
  Recorder,
  Replay,
  applyDelta,
  inputDelta,
  replay,
  stateHash,
  type Recording,
} from './recording';

/*
 * A recording replays the raid exactly (docs/features/replays.md): the same state, and the
 * same ticks sent to each player. The small scenario raid here has no AI; bot raids on the
 * real maps are checked by `node scripts/bot-raids/run.mjs --replay`.
 */

const [A, B] = SCENARIO_PLAYERS;

/** Stored and read back, as the raid server's would be. */
const stored = (r: Recorder, map = 'flat'): Recording =>
  JSON.parse(
    JSON.stringify({ v: RECORDING_VERSION, build: 'test', map, start: r.start, ops: r.take() }),
  ) as Recording;

const state = (loop: RaidLoop): string => JSON.stringify(loop.checkpoint());

/** A raid with what a real one has: resends, a lost connection, a stall, someone giving up. */
function messyRaid(rec: Recorder, sent: Map<string, RaidTick>[]): RaidLoop {
  const loop = new RaidLoop(SCENARIO_CONTENT, SCENARIO_MAP, SCENARIO_NAV, 600, 7);
  loop.recordTo(rec);
  // The scenario's two players, as its checkpoint names them.
  const saved = JSON.parse(JSON.stringify(scenarioRaid().checkpoint())) as {
    seats: { joiner: Parameters<RaidLoop['join']>[0] }[];
  };
  for (const s of saved.seats) loop.join(s.joiner);
  loop.connection(A, true);
  // B connects only after the raid has begun: a welcome on the way.
  loop.begin();
  for (let i = 1; i <= 240; i++) {
    if (i === 20) loop.connection(B, true);
    // A's inputs come twice over (both sockets) with the last few resent. Each says what
    // tick it saw and now and then turns faster than allowed: the loop rewrites both in
    // the input it took, which the recording must not follow.
    const recent = [i - 2, i - 1, i]
      .filter((n) => n >= 1)
      .map((n) => ({ ...scenarioInput(n), seen: n - 3, yaw: n % 40 === 0 ? 3 : n / 40 }));
    loop.receive(A, { t: 'input', i: recent });
    loop.receive(A, { t: 'input', i: recent });
    // B stalls for a second, drops out, comes back, and gives up near the end.
    if (i >= 20 && !(i >= 60 && i < 90) && !(i >= 120 && i < 150))
      loop.receive(B, {
        t: 'input',
        i: [{ ...scenarioInput(i), jump: i % 50 === 0, ...(i % 3 ? { lean: 1 } : {}) }],
      });
    if (i === 120) loop.connection(B, false);
    if (i === 150) loop.connection(B, true);
    if (i === 200) loop.receive(B, { t: 'giveUp' });
    sent.push(loop.tick());
  }
  return loop;
}

describe('input deltas', () => {
  it('give the input back, fields that went included', () => {
    const a = { ...scenarioInput(5), lean: 1, door: 3 };
    const b = { ...scenarioInput(6), draw: null };
    const d = inputDelta(a, b);
    expect(d.seed).toBeUndefined();
    expect(d._?.sort()).toEqual(['door', 'lean']);
    expect(applyDelta(a, JSON.parse(JSON.stringify(d)) as typeof d)).toEqual(b);
  });

  it('keep a seed that skipped', () => {
    const d = inputDelta(scenarioInput(5), scenarioInput(9));
    expect(d.seed).toBe(9);
  });
});

describe('a recording', () => {
  it('replays to the same state and the same ticks sent', () => {
    const rec = new Recorder({ how: 'begin', seed: 7, seconds: 600 });
    const sent: Map<string, RaidTick>[] = [];
    const live = messyRaid(rec, sent);
    const r = new Replay(SCENARIO_CONTENT, SCENARIO_MAP, SCENARIO_NAV, stored(rec));
    let n = 0;
    while (r.next()) {
      expect(JSON.stringify([...r.sent]), `tick ${n + 1}`).toBe(JSON.stringify([...sent[n]!]));
      n++;
    }
    expect(n).toBe(240);
    expect(r.drift).toBeNull();
    expect(state(r.loop)).toBe(state(live));
  });

  it('carries on from a snapshot at any tick exactly as it ran, as often as asked', () => {
    const rec = new Recorder({ how: 'begin', seed: 7, seconds: 600 });
    const sent: Map<string, RaidTick>[] = [];
    const live = messyRaid(rec, sent);
    const recording = stored(rec);
    // Snapshots where the raid is at its messiest: B stalled, B gone, B back, B giving up.
    for (const at of [1, 19, 61, 89, 121, 151, 199, 239]) {
      const r = new Replay(SCENARIO_CONTENT, SCENARIO_MAP, SCENARIO_NAV, recording);
      for (let n = 0; n < at; n++) r.next();
      const snap = r.snapshot();
      // The replay it was taken from runs on untouched by the two resumed after it.
      for (const from of [r, 'snap', 'snap'] as const) {
        const on =
          from === 'snap'
            ? new Replay(SCENARIO_CONTENT, SCENARIO_MAP, SCENARIO_NAV, recording, snap)
            : from;
        expect(on.loop.sim.tick).toBe(from === 'snap' ? at : r.loop.sim.tick);
        let n = at;
        while (on.next()) {
          expect(JSON.stringify([...on.sent]), `from ${at}, tick ${n + 1}`).toBe(
            JSON.stringify([...sent[n]!]),
          );
          n++;
        }
        expect(n).toBe(240);
        expect(on.drift).toBeNull();
        expect(state(on.loop)).toBe(state(live));
        expect(on.players).toEqual(r.players);
      }
    }
  });

  it('keeps nothing of a snapshot in a closure, and every field of the loop', () => {
    const rec = new Recorder({ how: 'begin', seed: 7, seconds: 600 });
    messyRaid(rec, []);
    const r = new Replay(SCENARIO_CONTENT, SCENARIO_MAP, SCENARIO_NAV, stored(rec));
    for (let n = 0; n < 100; n++) r.next();
    const snap = r.snapshot();
    // A function among the loop's own state would be shared by every copy, with its state.
    const seen = new Set<unknown>();
    const todo: unknown[] = [snap.loop.held];
    while (todo.length) {
      const o = todo.pop();
      expect(typeof o).not.toBe('function');
      if (typeof o !== 'object' || o === null || seen.has(o) || ArrayBuffer.isView(o)) continue;
      seen.add(o);
      if (o instanceof Map) todo.push(...o.keys(), ...o.values());
      else if (o instanceof Set) todo.push(...o);
      else todo.push(...Object.values(o));
    }
    // A field added to the loop is in the snapshot or named as left out of it.
    const again = new Replay(SCENARIO_CONTENT, SCENARIO_MAP, SCENARIO_NAV, stored(rec), snap);
    expect(Object.keys(again.loop).sort()).toEqual(Object.keys(r.loop).sort());
    // The map's world and nav are pointed at, not copied.
    expect(again.loop.world).toBe(r.loop.world);
    expect(again.loop.nav).toBe(r.loop.nav);
    expect(again.loop.sim).not.toBe(r.loop.sim);
  });

  it('holds the screens players say they have open, and replays the same with them', () => {
    const rec = new Recorder({ how: 'begin', seed: 7, seconds: 600 });
    // Before they join it's no seat's, and must not take one.
    rec.ui(A, NO_UI);
    const ran = messyRaid(rec, []);
    rec.ui(B, { screen: { tab: 'map', target: null }, picker: null });
    ran.tick();
    const r = stored(rec);
    expect(r.ops.filter((op) => op !== 0 && op[0] === 'u')).toEqual([
      ['u', 1, { screen: { tab: 'map', target: null }, picker: null }],
    ]);
    const again = replay(SCENARIO_CONTENT, SCENARIO_MAP, SCENARIO_NAV, r);
    expect(again.drift).toBeNull();
    expect(state(again.loop)).toBe(state(ran));
  });

  it('gives a welcome where a view starts over', () => {
    const rec = new Recorder({ how: 'begin', seed: 7, seconds: 600 });
    messyRaid(rec, []);
    const r = new Replay(SCENARIO_CONTENT, SCENARIO_MAP, SCENARIO_NAV, stored(rec));
    const welcomed: [number, string][] = [];
    do for (const a of r.welcomes.keys()) welcomed.push([r.loop.sim.tick, a]);
    while (r.next());
    // Each is seen on the tick after the ops that made it.
    expect(welcomed).toEqual([
      [1, A],
      [20, B],
      [150, B],
    ]);
  });

  it('carried on from a checkpoint replays from that checkpoint', () => {
    const text = JSON.stringify(scenarioRaid().checkpoint());
    const rec = new Recorder({ how: 'restore', checkpoint: JSON.parse(text) });
    const live = RaidLoop.restore(
      SCENARIO_CONTENT,
      SCENARIO_MAP,
      SCENARIO_NAV,
      JSON.parse(text) as Parameters<typeof RaidLoop.restore>[3],
    );
    live.recordTo(rec);
    for (const p of SCENARIO_PLAYERS) live.connection(p, true);
    live.settled(B);
    for (let i = 91; i <= 180; i++) {
      live.receive(A, { t: 'input', i: [scenarioInput(i)] });
      live.tick();
    }
    const again = replay(SCENARIO_CONTENT, SCENARIO_MAP, SCENARIO_NAV, stored(rec));
    expect(again.drift).toBeNull();
    expect(again.loop.sim.tick).toBe(live.sim.tick);
    expect(state(again.loop)).toBe(state(live));
  });

  it('says where a replay stops matching', () => {
    const rec = new Recorder({ how: 'begin', seed: 7, seconds: 600 });
    messyRaid(rec, []);
    const bad = stored(rec);
    // One input lost from the recording, two seconds in: A stops a tick, and it shows by
    // the next hash.
    let ticks = 0;
    const at = bad.ops.findIndex((op) => {
      if (op === 0) ticks++;
      return ticks >= 60 && op !== 0 && op[0] === 'i' && op[1] === 0;
    });
    // The one after it is a change from the lost one: made whole, so only the loss differs.
    bad.ops.splice(at, 1);
    const again = replay(SCENARIO_CONTENT, SCENARIO_MAP, SCENARIO_NAV, bad);
    expect(again.drift).not.toBeNull();
    expect(again.drift).toBeGreaterThan(60);
  });

  it('is refused on another map', () => {
    const rec = new Recorder({ how: 'begin', seed: 7, seconds: 600 });
    expect(
      () => new Replay(SCENARIO_CONTENT, SCENARIO_MAP, SCENARIO_NAV, stored(rec, 'x')),
    ).toThrow();
  });
});

describe('the state hash', () => {
  it('is the same for the same raid and changes when someone moves', () => {
    const a = scenarioRaid();
    const b = scenarioRaid();
    expect(stateHash(a.sim)).toBe(stateHash(b.sim));
    b.sim.entities[0]!.x += 1e-9;
    expect(stateHash(a.sim)).not.toBe(stateHash(b.sim));
  });
});
