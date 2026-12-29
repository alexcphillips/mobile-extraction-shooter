import { describe, expect, it } from 'vitest';
import {
  addItem,
  createHealth,
  createItem,
  type EndRaidRequest,
  type Gear,
  type RaidBody,
  xpForLevel,
} from '@mes/shared';
import { endFromServer } from './raids';
import { loadItems } from './content';
import { testEnv } from './test/d1';
import { TestClient } from './test/client';

const items = loadItems();

async function signedIn(admin = false) {
  const env = { ...testEnv(), ...(admin ? { ADMIN: '1' } : {}) };
  const client = new TestClient(env);
  await client.register();
  return client;
}

/** The raid's gear at the end: what went in, plus a gold watch in the backpack and one in the vault. */
function looted(gear: Gear): Gear {
  const g = structuredClone(gear);
  addItem(items, g.backpack!.grid!, createItem(items, 'gold-watch'));
  addItem(items, g.vault!, createItem(items, 'gold-watch'));
  return g;
}

function end(gear: Gear, how: EndRaidRequest['how'] = 'extracted'): EndRaidRequest {
  return { how, gear, seconds: 300, kills: 2, detail: 'Pond dock' };
}

describe('raids', () => {
  it('opens a raid and locks the profile until it ends', async () => {
    const client = await signedIn();
    const started = await client.ok('POST', '/raids', { raid: 'calder' });
    expect(started.raid?.raid).toBe('calder');
    expect(started.version).toBe(2);
    const put = await client.fails('PUT', '/profile', {
      version: started.version,
      profile: started.profile,
    });
    expect(put.error).toBe('in-raid');
  });

  it('keeps everything after extracting', async () => {
    const client = await signedIn();
    const { raid, profile } = await client.ok('POST', '/raids', { raid: 'calder' });
    const after = await client.ok('POST', `/raids/${raid!.id}/end`, end(looted(profile.gear)));
    expect(after.raid).toBeNull();
    expect(after.profile.gear.primary1?.item).toBe(profile.gear.primary1!.item); // the kit's gun, kept
    expect(after.profile.gear.backpack?.grid?.items.some((g) => g.item.item === 'gold-watch')).toBe(
      true,
    );
    expect(after.profile.gear.vault?.items.map((g) => g.item.item)).toEqual(['gold-watch']);
  });

  it('keeps only the vault after dying or going missing', async () => {
    for (const how of ['killed', 'mia'] as const) {
      const client = await signedIn();
      const { raid, profile } = await client.ok('POST', '/raids', { raid: 'calder' });
      const after = await client.ok(
        'POST',
        `/raids/${raid!.id}/end`,
        end(looted(profile.gear), how),
      );
      const gear = after.profile.gear;
      expect(gear.primary1).toBeNull();
      expect(gear.backpack).toBeNull();
      expect(gear.pockets.items).toEqual([]);
      expect(gear.vault?.items.map((g) => g.item.item)).toEqual(['gold-watch']);
    }
  });

  it('keeps the vault when an item in the gear has a field of the sim’s left on it', async () => {
    const client = await signedIn();
    const { raid, profile } = await client.ok('POST', '/raids', { raid: 'calder' });
    const gear = looted(profile.gear);
    // An enemy's gun taken mid-reload, and a spare visor fitted to a helmet in the raid.
    Object.assign(gear.primary1!, { reloadLoose: true });
    const visor = { ...createItem(items, 'clearguard-riot-visor'), brought: true as const };
    Object.assign(gear, { helmet: { ...createItem(items, 'gold-watch'), fitted: visor } });
    const after = await client.ok('POST', `/raids/${raid!.id}/end`, end(gear, 'killed'));
    expect(after.profile.gear.vault?.items.map((g) => g.item.item)).toEqual(['gold-watch']);
    const row = JSON.stringify(after.profile);
    expect(row).not.toMatch(/reloadLoose|brought/);
  });

  it('brings nothing new out found in raid after a death, the vault included', async () => {
    for (const how of ['extracted', 'killed', 'mia'] as const) {
      const client = await signedIn();
      const { raid, profile } = await client.ok('POST', '/raids', { raid: 'calder' });
      const gear = looted(profile.gear);
      // A phone that marks the vaulted watch found anyway.
      for (const g of gear.vault!.items) if (g.item.item === 'gold-watch') g.item.found = true;
      const after = await client.ok('POST', `/raids/${raid!.id}/end`, end(gear, how));
      const watch = after.profile.gear.vault?.items.find((g) => g.item.item === 'gold-watch');
      expect(watch?.item.found, how).toBe(how === 'extracted' ? true : undefined);
    }
  });

  it('keeps everything after a death with the keep-gear cheat, on the dev server only', async () => {
    for (const admin of [true, false]) {
      const client = await signedIn(admin);
      const { raid, profile } = await client.ok('POST', '/raids', { raid: 'calder' });
      const after = await client.ok('POST', `/raids/${raid!.id}/end`, {
        ...end(looted(profile.gear), 'killed'),
        keepGear: true,
      });
      expect(after.profile.gear.primary1 === null).toBe(!admin);
    }
  });

  it('gives the gear back as it went in after a raid server fault, and nothing the raid gave', async () => {
    const client = await signedIn();
    const before = await client.ok('GET', '/profile');
    const { raid, profile } = await client.ok('POST', '/raids', { raid: 'calder' });
    // Whatever gear the result holds is never read: here, loot and nothing else.
    const stripped = { ...looted(profile.gear), primary1: null };
    const result = { ...end(stripped, 'fault'), kills: 0, detail: 'Raid server fault' };
    const after = await client.ok('POST', `/raids/${raid!.id}/end`, result);
    expect(after.raid).toBeNull();
    expect(after.profile.gear).toEqual(profile.gear);
    expect(after.profile.xp).toBe(before.profile.xp);
    expect(after.profile.money).toBe(before.profile.money);
    expect(after.profile.quests).toEqual(before.profile.quests);
    // Sent again (the raid server retries), it's taken once.
    const again = await client.ok('POST', `/raids/${raid!.id}/end`, result);
    expect(again.version).toBe(after.version);
    // No one's loss or survival: the record counts no raid.
    const row = await client.env.DB.prepare('SELECT outcome, gained FROM raids WHERE id = ?')
      .bind(raid!.id)
      .first<{ outcome: string; gained: number }>();
    expect(row).toEqual({ outcome: 'fault', gained: 0 });
  });

  it('settles a result it finds wrong as our fault, and keeps it for the board', async () => {
    const client = await signedIn();
    const before = await client.ok('GET', '/profile');
    const { raid, profile } = await client.ok('POST', '/raids', { raid: 'calder' });
    const account = (await client.env.DB.prepare('SELECT id FROM accounts').first<{
      id: string;
    }>())!.id;
    // An extraction with more kills than a raid can have: refused by the checks.
    const wrong = { ...end(looted(profile.gear)), kills: 100_000 };
    expect((await client.fails('POST', `/raids/${raid!.id}/end`, wrong)).error).toBe('invalid');
    // As the raid server sends it: taken, the raid over, the gear as it went in.
    expect(await endFromServer(client.env, account, raid!.id, wrong)).toBeNull();
    const after = await client.ok('GET', '/profile');
    expect(after.raid).toBeNull();
    expect(after.profile.gear).toEqual(profile.gear);
    expect(after.profile.xp).toBe(before.profile.xp);
    const row = await client.env.DB.prepare('SELECT outcome FROM raids WHERE id = ?')
      .bind(raid!.id)
      .first<{ outcome: string }>();
    expect(row?.outcome).toBe('fault');
    // Sent again (the reply was lost): nothing more to settle, and still one record.
    expect((await endFromServer(client.env, account, raid!.id, wrong))?.[0]).toBe('raid-over');
    const kept = await client.env.DB.prepare(
      "SELECT account_id, message, stack FROM client_errors WHERE screen = 'raid-server'",
    ).all<{ account_id: string; message: string; stack: string }>();
    expect(kept.results).toHaveLength(1);
    expect(kept.results[0]!.account_id).toBe(account);
    expect(kept.results[0]!.message).toMatch(/^Raid result refused \(invalid\)/);
    expect(kept.results[0]!.stack).toContain('"kills":100000');
  });

  it("settles a result that isn't one at all the same way", async () => {
    const client = await signedIn();
    const { raid, profile } = await client.ok('POST', '/raids', { raid: 'calder' });
    const account = (await client.env.DB.prepare('SELECT id FROM accounts').first<{
      id: string;
    }>())!.id;
    expect(await endFromServer(client.env, account, raid!.id, { how: 'won' })).toBeNull();
    const after = await client.ok('GET', '/profile');
    expect(after.raid).toBeNull();
    expect(after.profile.gear).toEqual(profile.gear);
  });

  it('takes the same result twice, but not a different one', async () => {
    const client = await signedIn();
    const { raid, profile } = await client.ok('POST', '/raids', { raid: 'calder' });
    const result = end(looted(profile.gear));
    const first = await client.ok('POST', `/raids/${raid!.id}/end`, result);
    const again = await client.ok('POST', `/raids/${raid!.id}/end`, result);
    expect(again.version).toBe(first.version);
    const other = await client.fails('POST', `/raids/${raid!.id}/end`, {
      ...result,
      how: 'killed',
    });
    expect(other.error).toBe('raid-over');
  });

  it('counts a raid that never reported as missing when the next one starts', async () => {
    const client = await signedIn();
    const first = await client.ok('POST', '/raids', { raid: 'calder' });
    const second = await client.ok('POST', '/raids', { raid: 'calder' });
    expect(second.raid?.id).not.toBe(first.raid?.id);
    expect(second.profile.gear.primary1).toBeNull();
    // The first raid's result turning up late (say, from another phone) is refused.
    const late = await client.fails(
      'POST',
      `/raids/${first.raid!.id}/end`,
      end(first.profile.gear),
    );
    expect(late.error).toBe('raid-over');
  });

  it('counts a raid that never reported as missing when asked, unlocking the profile', async () => {
    const client = await signedIn();
    const { raid } = await client.ok('POST', '/raids', { raid: 'calder' });
    const after = await client.ok('POST', `/raids/${raid!.id}/abandon`);
    expect(after.raid).toBeNull();
    expect(after.profile.gear.primary1).toBeNull();
    // Asking again changes nothing; the stash can be edited; the late result is refused.
    expect((await client.ok('POST', `/raids/${raid!.id}/abandon`)).version).toBe(after.version);
    await client.ok('PUT', '/profile', { version: after.version, profile: after.profile });
    const late = await client.fails('POST', `/raids/${raid!.id}/end`, end(after.profile.gear));
    expect(late.error).toBe('raid-over');
    expect((await client.fails('POST', '/raids/nope/abandon')).error).toBe('not-found');
  });

  describe('a raid the raid server runs (C26)', () => {
    /** A raid let into a room, as the room route records it; started `ago` ms back. */
    async function inRoom(ago = 0) {
      const client = await signedIn();
      const before = await client.ok('GET', '/profile');
      const { raid, profile } = await client.ok('POST', '/raids', { raid: 'calder' });
      await client.env.DB.prepare(
        'UPDATE raids SET on_server = 1, room = ?, started_at = started_at - ? WHERE id = ?',
      )
        .bind('match:x', ago, raid!.id)
        .run();
      return { client, raid: raid!, profile, before };
    }

    it("can't be abandoned while it's on: alive in the grace, the player is back in later", async () => {
      const { client, raid, profile } = await inRoom();
      const refused = await client.fails('POST', `/raids/${raid.id}/abandon`);
      expect(refused.error).toBe('in-raid');
      // Nothing changed: still open, in its room, the gear as it went in.
      const now = await client.ok('GET', '/profile');
      expect(now.raid?.room).toBe('match:x');
      expect(now.profile.gear).toEqual(profile.gear);
    });

    it('keeps an extraction whose result comes after an abandon was tried', async () => {
      const { client, raid, profile } = await inRoom();
      // The page reloaded and couldn't get back in; the raid server is still sending.
      expect((await client.fails('POST', `/raids/${raid.id}/abandon`)).error).toBe('in-raid');
      const after = await client.ok('POST', `/raids/${raid.id}/end`, end(looted(profile.gear)));
      expect(after.raid).toBeNull();
      expect(after.profile.gear.primary1?.item).toBe(profile.gear.primary1!.item);
      expect(after.profile.gear.vault?.items.map((g) => g.item.item)).toEqual(['gold-watch']);
    });

    it("isn't ended by starting another raid", async () => {
      const { client, raid } = await inRoom();
      expect((await client.fails('POST', '/raids', { raid: 'calder' })).error).toBe('in-raid');
      expect((await client.ok('GET', '/profile')).raid?.id).toBe(raid.id);
    });

    it('is settled as our fault once the raid server has lost it, gear as it went in', async () => {
      for (const by of ['abandon', 'start'] as const) {
        // Long past when it could still be on, and no result.
        const { client, raid, profile, before } = await inRoom(3 * 3_600_000);
        const after =
          by === 'abandon'
            ? await client.ok('POST', `/raids/${raid.id}/abandon`)
            : await client.ok('POST', '/raids', { raid: 'calder' });
        expect(after.profile.gear).toEqual(profile.gear);
        expect(after.profile.xp).toBe(before.profile.xp);
        expect(after.raid?.id ?? null).toBe(by === 'abandon' ? null : after.raid!.id);
        expect(after.raid?.id).not.toBe(raid.id);
        const row = await client.env.DB.prepare('SELECT outcome FROM raids WHERE id = ?')
          .bind(raid.id)
          .first<{ outcome: string }>();
        expect(row?.outcome).toBe('fault');
      }
    });
  });

  it('applies sanity limits to results', async () => {
    const client = await signedIn();
    const { raid, profile } = await client.ok('POST', '/raids', { raid: 'calder' });
    const path = `/raids/${raid!.id}/end`;

    const forged = looted(profile.gear);
    forged.vault!.items[0]!.item.item = 'no-such-item';
    expect((await client.fails('POST', path, end(forged))).message).toMatch(
      /no item "no-such-item"/,
    );

    const stacked = looted(profile.gear);
    stacked.pockets.items[0]!.item.count = 1e9;
    expect((await client.fails('POST', path, end(stacked))).message).toMatch(/more than a stack/);

    expect((await client.fails('POST', path, { ...end(profile.gear), seconds: 9e9 })).error).toBe(
      'invalid',
    );
    expect((await client.fails('POST', path, { ...end(profile.gear), gear: 'lots' })).status).toBe(
      400,
    );
    expect((await client.fails('POST', path, { ...end(profile.gear), how: 'won' })).status).toBe(
      400,
    );
    // None of that ended it.
    expect((await client.ok('GET', '/profile')).raid?.id).toBe(raid!.id);
  });

  it('gives PMC XP for the kills and searches reported (2026-11-11)', async () => {
    const client = await signedIn();
    const { raid, profile } = await client.ok('POST', '/raids', { raid: 'calder' });
    expect(profile.xp).toBe(0);
    const after = await client.ok('POST', `/raids/${raid!.id}/end`, {
      ...end(profile.gear),
      killed: [{ enemy: 'scav' }, { enemy: 'pmc', head: true }],
      searched: 3,
    });
    // 40 + 100 + 50 for the head + 3 × 10, × 1.3 for getting out.
    expect(after.profile.xp).toBe(Math.round(220 * 1.3));
  });

  it('gives a real player killed the XP of an AI PMC, and keeps the headshot', async () => {
    const client = await signedIn();
    const { raid, profile } = await client.ok('POST', '/raids', { raid: 'calder' });
    const path = `/raids/${raid!.id}/end`;
    expect(
      (await client.fails('POST', path, { ...end(profile.gear), players: 1, playerHeads: 2 }))
        .message,
    ).toMatch(/playerHeads/);
    const after = await client.ok('POST', path, {
      ...end(profile.gear),
      players: 1,
      playerHeads: 1,
    });
    expect(after.profile.xp).toBe(Math.round(150 * 1.3));
  });

  it('refuses XP reports past the limits', async () => {
    const client = await signedIn();
    const { raid, profile } = await client.ok('POST', '/raids', { raid: 'calder' });
    const path = `/raids/${raid!.id}/end`;
    const three = [{ enemy: 'scav' }, { enemy: 'scav' }, { enemy: 'scav' }];
    expect(
      (await client.fails('POST', path, { ...end(profile.gear), killed: three })).message,
    ).toMatch(/at most the kills/);
    expect(
      (
        await client.fails('POST', path, {
          ...end(profile.gear),
          killed: [{ enemy: 'scav', head: 1 }],
        })
      ).message,
    ).toMatch(/enemy, head/);
    expect(
      (await client.fails('POST', path, { ...end(profile.gear), searched: 1e6 })).message,
    ).toMatch(/searched/);
    expect((await client.ok('GET', '/profile')).raid?.id).toBe(raid!.id);
  });

  it("refuses unknown raids, and a result for someone else's", async () => {
    const client = await signedIn();
    expect((await client.fails('POST', '/raids', { raid: 'moon' })).error).toBe('invalid');
    const { raid, profile } = await client.ok('POST', '/raids', { raid: 'calder' });
    // A result for someone else's raid: the raid server names the account, never the phone.
    expect((await endFromServer(client.env, 'someone', raid!.id, end(profile.gear)))?.[0]).toBe(
      'not-found',
    );
  });
});

describe("a player's body at the end", () => {
  const kept = async (body: unknown) => {
    const env = testEnv();
    const client = new TestClient(env);
    await client.register();
    const { raid, profile } = await client.ok('POST', '/raids', { raid: 'calder' });
    await client.ok('POST', `/raids/${raid!.id}/end`, {
      ...end(profile.gear),
      body: body as RaidBody,
    });
    const row = await env.DB.prepare('SELECT outcome, result FROM raids WHERE id = ?')
      .bind(raid!.id)
      .first<{ outcome: string; result: string }>();
    expect(row!.outcome).toBe('extracted');
    return (JSON.parse(row!.result) as EndRaidRequest).body;
  };

  it('is kept with the result', async () => {
    const { hp, bleeding } = createHealth();
    hp[4] = 0;
    bleeding[1] = true;
    expect(await kept({ hp, bleeding })).toEqual({ hp, bleeding });
  });

  it('is dropped when malformed, and the raid still counts', async () => {
    const { hp, bleeding } = createHealth();
    expect(await kept({ hp: hp.map((n) => n + 1), bleeding })).toBeUndefined();
    expect(await kept({ hp: hp.slice(1), bleeding })).toBeUndefined();
    expect(await kept({ hp })).toBeUndefined();
  });
});

describe('a map locked to a PMC level', () => {
  it('is refused below the level, and starts at it', async () => {
    const client = new TestClient(testEnv());
    await client.register();
    const refused = await client.fails('POST', '/raids', { raid: 'test-locked' });
    expect(refused.message).toBe('that map opens at level 2');
    expect((await client.ok('GET', '/profile')).raid).toBeNull();
    await client.editProfile((p) => (p.xp = xpForLevel(2)));
    expect((await client.ok('POST', '/raids', { raid: 'test-locked' })).raid?.raid).toBe(
      'test-locked',
    );
  });
});

describe('extraction needs', () => {
  const leave = (gear: Gear, at: string): EndRaidRequest => ({
    ...end(gear),
    record: { zones: [], kills: [], used: [], exit: { at, worn: [], status: [] } },
  });

  it('a paid exit comes out of the balance, and is refused without enough', async () => {
    const client = await signedIn();
    await client.setMoney(400);
    let raid = await client.ok('POST', '/raids', { raid: 'test-exits' });
    const broke = await client.fails(
      'POST',
      `/raids/${raid.raid!.id}/end`,
      leave(raid.profile.gear, 'toll'),
    );
    expect(broke.error).toBe('invalid');
    // A free exit on the same map costs nothing.
    let after = await client.ok(
      'POST',
      `/raids/${raid.raid!.id}/end`,
      leave(raid.profile.gear, 'road'),
    );
    expect(after.profile.money).toBe(400);
    await client.setMoney(1500);
    raid = await client.ok('POST', '/raids', { raid: 'test-exits' });
    after = await client.ok(
      'POST',
      `/raids/${raid.raid!.id}/end`,
      leave(raid.profile.gear, 'toll'),
    );
    expect(after.profile.money).toBe(1000);
  });

  it('a no-backpack exit refuses a result with one worn', async () => {
    const client = await signedIn();
    const raid = await client.ok('POST', '/raids', { raid: 'test-exits' });
    const gear = raid.profile.gear;
    expect(gear.backpack).not.toBeNull();
    const res = await client.fails('POST', `/raids/${raid.raid!.id}/end`, leave(gear, 'hatch'));
    expect(res.error).toBe('invalid');
    const bare = { ...gear, backpack: null };
    const ok = await client.ok('POST', `/raids/${raid.raid!.id}/end`, leave(bare, 'hatch'));
    expect(ok.profile.gear.backpack).toBeNull();
  });
});

describe('PUT /profile', () => {
  it('saves things moved around, and needs the current version', async () => {
    const client = await signedIn();
    const me = await client.ok('GET', '/profile');
    const { profile } = me;
    // A bandage from the pockets into the vault.
    const pockets = profile.gear.pockets;
    const i = pockets.items.findIndex((g) => g.item.item === 'bandage');
    expect(i).toBeGreaterThanOrEqual(0);
    const [bandage] = pockets.items.splice(i, 1);
    profile.gear.vault!.items.push({ ...bandage!, x: 0, y: 0 });

    const saved = await client.ok('PUT', '/profile', { version: me.version, profile });
    expect(saved.version).toBe(me.version + 1);
    expect(saved.profile.gear.vault?.items[0]?.item.item).toBe('bandage');
    const stale = await client.fails('PUT', '/profile', { version: me.version, profile });
    expect(stale.error).toBe('stale');
  });

  it('refuses items from nothing and money changing', async () => {
    const client = await signedIn();
    const { version, profile } = await client.ok('GET', '/profile');
    addItem(items, profile.stash[0]!, createItem(items, 'gold-watch'));
    expect((await client.fails('PUT', '/profile', { version, profile })).message).toMatch(
      /more "gold-watch"/,
    );
    profile.stash[0]!.items = [];
    profile.money += 1000;
    expect((await client.fails('PUT', '/profile', { version, profile })).message).toMatch(/money/);
    profile.money -= 1000;
    profile.stash.push(structuredClone(profile.stash[0]!));
    expect((await client.fails('PUT', '/profile', { version, profile })).message).toMatch(
      /stash pages/,
    );
    profile.stash.pop();
    profile.xp += 1000;
    expect((await client.fails('PUT', '/profile', { version, profile })).message).toMatch(/XP/);
  });

  it("refuses an item's state made better: found in raid, uses refilled (T1)", async () => {
    const client = await signedIn();
    const me = await client.ok('GET', '/profile');
    const bandageOf = (p: typeof me.profile) =>
      p.gear.pockets.items.find((g) => g.item.item === 'bandage')!.item;
    // A bandage with a use spent, saved.
    bandageOf(me.profile).left = 1;
    const { version, profile } = await client.ok('PUT', '/profile', me);
    const bandage = bandageOf(profile);
    bandage.found = true;
    expect((await client.fails('PUT', '/profile', { version, profile })).message).toMatch(
      /"bandage" found in raid/,
    );
    delete bandage.found;
    bandage.left = 2;
    expect((await client.fails('PUT', '/profile', { version, profile })).message).toMatch(
      /"bandage" has more uses/,
    );
  });
});
