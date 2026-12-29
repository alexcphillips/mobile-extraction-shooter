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

  it('saves, then lists', async () => {
    stale = false;
    const saver = new StashSaver(me(1), () => {}, vi.fn());
    saver.changed();
    await saver.listOnMarket(FROM, 70_000, 1);
    expect(calls).toEqual(['PUT /api/profile', 'POST /api/market/list']);
  });
});
