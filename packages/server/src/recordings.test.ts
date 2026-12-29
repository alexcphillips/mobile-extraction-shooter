import { describe, expect, it } from 'vitest';
import { makeBoard } from './board';
import type { FactsMaps, RecordedRaid, StoredFacts, StoredRecordings } from './board-types';
import { RECORDINGS, keepRecordingPart, recordingParts } from './recordings';
import { TestClient } from './test/client';
import { testEnv } from './test/d1';

const bytes = (...n: number[]) => new Uint8Array(n);

describe("raids' recordings", () => {
  it('keeps parts in order, each once', async () => {
    const env = await testEnv();
    expect(await keepRecordingPart(env, 'match:a', 0, 1, bytes(2))).toBeNull();
    expect(await keepRecordingPart(env, 'match:a', 0, 0, bytes(1))).toBeNull();
    expect(await keepRecordingPart(env, 'match:a', 1, 0, bytes(3))).toBeNull();
    // Sent again (the raid server never heard): kept as it was.
    expect(await keepRecordingPart(env, 'match:a', 0, 1, bytes(9))).toBeNull();
    expect(await keepRecordingPart(env, 'match:b', 0, 0, bytes(7))).toBeNull();
    const parts = await recordingParts(env.DB, 'match:a');
    expect(parts.map((p) => [p.seg, p.seq, [...p.data]])).toEqual([
      [0, 0, [1]],
      [0, 1, [2]],
      [1, 0, [3]],
    ]);
  });

  it('refuses what is not a part, and one too big', async () => {
    const env = await testEnv();
    expect(await keepRecordingPart(env, '', 0, 0, bytes(1))).toEqual({ error: 'invalid' });
    expect(await keepRecordingPart(env, 'match:a', -1, 0, bytes(1))).toEqual({ error: 'invalid' });
    expect(await keepRecordingPart(env, 'match:a', 0, 0.5, bytes(1))).toEqual({ error: 'invalid' });
    expect(await keepRecordingPart(env, 'match:a', 0, 0, 'text')).toEqual({ error: 'invalid' });
    const big = new Uint8Array(RECORDINGS.mostBytes + 1);
    expect(await keepRecordingPart(env, 'match:a', 0, 0, big)).toEqual({ error: 'too-big' });
    expect(await recordingParts(env.DB, 'match:a')).toEqual([]);
  });

  it('drops old recordings as new parts come', async () => {
    const env = await testEnv();
    const day = 86_400_000;
    await keepRecordingPart(env, 'match:old', 0, 0, bytes(1), 1_000);
    await keepRecordingPart(
      env,
      'match:new',
      0,
      0,
      bytes(2),
      1_000 + RECORDINGS.keepDays * day + 1,
    );
    expect(await recordingParts(env.DB, 'match:old')).toEqual([]);
    expect(await recordingParts(env.DB, 'match:new')).toHaveLength(1);
  });

  it('are listed on the board with who played, and handed over part by part', async () => {
    const env = testEnv();
    const ana = new TestClient(env);
    await ana.register();
    const account = await env.DB.prepare('SELECT id, username FROM accounts').first<{
      id: string;
      username: string;
    }>();
    await env.DB.prepare(
      `INSERT INTO raids (id, account_id, raid, started_at, ended_at, outcome, result, room)
       VALUES ('r1', ?, 'calder', 1, 2, 'killed', '{"detail":"Gave up"}', 'match:a')`,
    )
      .bind(account!.id)
      .run();
    await keepRecordingPart(env, 'match:a', 0, 0, bytes(1, 2), 5_000);
    // Part 1 never came: the gap is kept, so part 2 stays in its place.
    await keepRecordingPart(env, 'match:a', 0, 2, bytes(3), 6_000);
    await keepRecordingPart(env, 'match:a', 1, 0, bytes(4), 7_000);
    await keepRecordingPart(env, 'match:gone', 0, 0, bytes(5), 4_000);
    const app = makeBoard({
      db: env.DB,
      place: 'local',
      log: { add: () => {}, all: () => [] },
      unreleased: () => false,
    });
    const list = (await (await app.request('/recordings')).json()) as RecordedRaid[];
    expect(list.map((r) => r.room)).toEqual(['match:a', 'match:gone']);
    expect(list[0]).toMatchObject({
      at: 7_000,
      recordings: 2,
      bytes: 4,
      raid: 'calder',
      players: [{ name: account!.username, outcome: 'killed', detail: 'Gave up', tester: false }],
    });
    expect(list[1]).toMatchObject({ raid: null, players: [] });
    const got = (await (await app.request('/recordings/match:a')).json()) as StoredRecordings;
    expect(got.recordings).toEqual([
      { seg: 0, at: 5_000, parts: [btoa('\x01\x02'), '', btoa('\x03')] },
      { seg: 1, at: 7_000, parts: [btoa('\x04')] },
    ]);
    expect((await app.request('/recordings/match:none')).ok).toBe(false);
  });

  it('gives the board the maps with raids’ facts and one map’s facts, with who is a tester', async () => {
    const env = await testEnv();
    const client = new TestClient(env);
    await client.register('ana');
    await client.register('bot');
    await env.DB.prepare("UPDATE accounts SET tester = 1 WHERE username = 'bot'").run();
    const bot = await env.DB.prepare("SELECT id FROM accounts WHERE username = 'bot'").first<{
      id: string;
    }>();
    const put = (room: string, map: string, at: number, data: Uint8Array): Promise<unknown> =>
      env.DB.prepare(
        'INSERT INTO raid_facts (room, map, build, at, made, v, data) VALUES (?, ?, ?, ?, ?, 1, ?)',
      )
        .bind(room, map, 'b1', at, at + 1, data)
        .run();
    await put('match:a', 'calder', 10, bytes(1, 2));
    await put('match:b', 'calder', 20, bytes(3));
    await put('match:c', 'blackwater', 30, bytes(4));
    const app = makeBoard({
      db: env.DB,
      place: 'local',
      log: { add: () => {}, all: () => [] },
      unreleased: () => false,
    });
    const maps = (await (await app.request('/facts')).json()) as FactsMaps;
    expect(maps.maps).toEqual([
      { map: 'blackwater', raids: 1 },
      { map: 'calder', raids: 2 },
    ]);
    const got = (await (await app.request('/facts/calder')).json()) as StoredFacts;
    // Newest first, as stored.
    expect(got.raids).toEqual([
      { room: 'match:b', at: 20, build: 'b1', data: btoa('\x03') },
      { room: 'match:a', at: 10, build: 'b1', data: btoa('\x01\x02') },
    ]);
    expect(got.testers).toEqual([bot!.id]);
  });
});
