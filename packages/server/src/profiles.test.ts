import { describe, expect, it } from 'vitest';
import type { Profile } from '@mes/shared';
import { stashSaved } from './profiles';
import { testEnv } from './test/d1';
import { TestClient } from './test/client';

async function signedIn() {
  const client = new TestClient(testEnv());
  await client.register();
  return client;
}

describe('the stash save', () => {
  it('writes only the gear and stash the phone sent, and the stored profile for the rest', async () => {
    const client = await signedIn();
    const { profile } = await client.ok('GET', '/profile');
    const stored = structuredClone(profile);
    // What a phone might send: its gear and stash, and everything else changed, one field
    // of them unknown to every check.
    const sent = {
      ...structuredClone(profile),
      money: profile.money + 1_000_000,
      xp: profile.xp + 5000,
      quests: { made: { up: true } },
      vendors: {},
      hangar: { stash: 9 },
      turnedIn: { stash: { 'gold-watch': 99 } },
      mail: [],
      later: 'a field added some day',
    } as unknown as Profile;
    sent.gear.primary1 = null;
    sent.stash[0]!.items.length = 0;
    const saved = stashSaved(stored, sent);
    expect(saved.gear).toEqual(sent.gear);
    expect(saved.stash).toEqual(sent.stash);
    const { gear: _g, stash: _s, ...rest } = saved;
    const { gear: _g2, stash: _s2, ...was } = stored;
    expect(rest).toEqual(was);
  });

  it('still saves an ordinary change, and still refuses one to the money', async () => {
    const client = await signedIn();
    const { profile, version } = await client.ok('GET', '/profile');
    const next = structuredClone(profile);
    // Take the gun off: fewer items than before is always allowed.
    next.gear.primary1 = null;
    const after = await client.ok('PUT', '/profile', { version, profile: next });
    expect(after.profile.gear.primary1).toBeNull();
    expect(after.profile.money).toBe(profile.money);
    const richer = { ...after.profile, money: after.profile.money + 1 };
    const refused = await client.fails('PUT', '/profile', {
      version: after.version,
      profile: richer,
    });
    expect(refused.error).toBe('invalid');
  });
});
