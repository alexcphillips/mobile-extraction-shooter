import type { ItemRef, ProfileResponse } from '@mes/shared';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { StashSaver } from './stash';

vi.mock('./admin-cheats', () => ({ readCheats: () => ({}) }));
vi.mock('./audio/sounds', () => ({ sounds: () => ({ play: () => {} }) }));

const FROM: ItemRef = {
  owner: { kind: 'container', id: 'stash-0' },
  grid: 'loot',
  index: 0,
  item: 'm416',
};
const me = (version: number): ProfileResponse => ({ version, profile: {} }) as ProfileResponse;

describe('StashSaver', () => {
  const calls: string[] = [];
  let stale = false;
  beforeEach(() => {
    calls.length = 0;
    vi.stubGlobal('window', { setTimeout });
    vi.stubGlobal('fetch', async (url: string, init: { method: string }) => {
      calls.push(`${init.method} ${url}`);
      if (init.method === 'PUT' && stale) return Response.json({ error: 'stale' }, { status: 409 });
      return Response.json(me(2));
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("lists nothing when the save first swaps in the server's stash, where another gun can be in that place", async () => {
    stale = true;
    const reloaded = vi.fn();
    const saver = new StashSaver(me(1), () => {}, reloaded);
    saver.changed();
    await expect(saver.listOnMarket(FROM, 70_000, 1)).rejects.toMatchObject({ code: 'stale' });
    expect(reloaded).toHaveBeenCalledOnce();
    expect(calls).toEqual(['PUT /api/profile', 'GET /api/profile']);
  });

  it('takes from a message while it is still being marked read, at the version that leaves', async () => {
    const versions: number[] = [];
    let version = 1;
    vi.stubGlobal('fetch', async (_url: string, init: { body: string }) => {
      const sent = (JSON.parse(init.body) as { version: number }).version;
      versions.push(sent);
      await Promise.resolve();
      if (sent !== version) return Response.json({ error: 'stale' }, { status: 409 });
      return Response.json(me(++version));
    });
    const saver = new StashSaver(me(1), () => {}, vi.fn());
    await Promise.all([saver.readMail('m1'), saver.takeMail('m1', 0, 0)]);
    expect(versions).toEqual([1, 2]);
  });

  it("doesn't save in the middle of a change the server is making", async () => {
    stale = false;
    const saver = new StashSaver(me(1), () => {}, vi.fn());
    const read = saver.readMail('m1');
    saver.changed();
    await Promise.all([read, saver.flush()]);
    expect(calls).toHaveLength(2);
    expect(calls.sort()).toEqual(['POST /api/mail/read', 'PUT /api/profile']);
  });

  it('refuses a second change naming an item by its place once the first may have moved it', async () => {
    stale = false;
    const saver = new StashSaver(me(1), () => {}, vi.fn());
    const first = saver.sell([FROM]);
    const second = saver.sell([FROM]);
    await first;
    await expect(second).rejects.toMatchObject({ code: 'stale' });
    expect(calls).toEqual(['POST /api/vendors/sell']);
  });

  it('saves, then lists', async () => {
    stale = false;
    const saver = new StashSaver(me(1), () => {}, vi.fn());
    saver.changed();
    await saver.listOnMarket(FROM, 70_000, 1);
    expect(calls).toEqual(['PUT /api/profile', 'POST /api/market/list']);
  });
});
