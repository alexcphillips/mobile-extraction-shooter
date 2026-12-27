import { describe, expect, it } from 'vitest';
import { addItem, countOf, createItem, xpForLevel } from '@mes/shared';
import { loadItems, questDef } from './content';
import { testEnv } from './test/d1';
import { TestClient } from './test/client';

const items = loadItems();

async function signedIn() {
  const client = new TestClient(testEnv());
  await client.register();
  // field-dressing needs PMC level 3.
  await client.editProfile((p) => (p.xp = xpForLevel(3)));
  return client;
}

describe('quests', () => {
  it('accept, hand over from the stash and complete, once per version', async () => {
    const client = await signedIn();
    expect(questDef('field-dressing')).toBeDefined();
    let me = await client.ok('GET', '/profile');
    const locked = await client.fails('POST', '/quests/test-notes/accept', { version: me.version });
    expect(locked.message).toMatch(/first/);
    me = await client.ok('POST', '/quests/field-dressing/accept', { version: me.version });
    expect(me.profile.quests['field-dressing']).toEqual({ status: 'active', progress: {} });
    const retry = await client.fails('POST', '/quests/field-dressing/accept', {
      version: me.version - 1,
    });
    expect(retry.error).toBe('stale');

    const kitPacks = countOf(me.profile.stash[0]!, 'sterile-dressing-pack');
    const kitMedkits = countOf(me.profile.stash[0]!, 'field-first-aid-kit');
    await client.editProfile((p) => {
      for (let i = 0; i < 2; i++)
        addItem(items, p.stash[0]!, createItem(items, 'sterile-dressing-pack'));
    });
    me = await client.ok('GET', '/profile');
    const notYet = await client.fails('POST', '/quests/field-dressing/complete', {
      version: me.version,
    });
    expect(notYet.message).toMatch(/isn't finished/);
    const give = { version: me.version, objective: 'sterile-dressing-pack' };
    me = await client.ok('POST', '/quests/field-dressing/hand-over', give);
    // It wants one: one of the two is left.
    expect(countOf(me.profile.stash[0]!, 'sterile-dressing-pack')).toBe(kitPacks + 1);
    expect((await client.fails('POST', '/quests/field-dressing/hand-over', give)).error).toBe(
      'stale',
    );
    const money = me.profile.money;
    me = await client.ok('POST', '/quests/field-dressing/complete', { version: me.version });
    expect(me.profile.quests['field-dressing']).toEqual({ status: 'done' });
    expect(me.profile.money).toBe(money + questDef('field-dressing')!.rewards.money);
    expect(countOf(me.profile.stash[0]!, 'field-first-aid-kit')).toBe(kitMedkits + 1);
    // The next in the chain opens.
    me = await client.ok('POST', '/quests/test-notes/accept', { version: me.version });
    expect(me.profile.quests['test-notes']?.status).toBe('active');
  });

  it('refuse unknown quests and actions, and edits in a raid', async () => {
    const client = await signedIn();
    const me = await client.ok('GET', '/profile');
    const v = { version: me.version };
    expect((await client.fails('POST', '/quests/nobody/accept', v)).error).toBe('not-found');
    expect((await client.fails('POST', '/quests/field-dressing/steal', v)).error).toBe('not-found');
    expect((await client.fails('POST', '/quests/field-dressing/toString', v)).error).toBe(
      'not-found',
    );
    expect((await client.fails('POST', '/quests/field-dressing/accept', {})).error).toBe(
      'bad-request',
    );
    const bad = { version: me.version, objective: 'nope' };
    await client.ok('POST', '/quests/field-dressing/accept', v);
    const after = await client.ok('GET', '/profile');
    expect(
      (
        await client.fails('POST', '/quests/field-dressing/hand-over', {
          ...bad,
          version: after.version,
        })
      ).message,
    ).toMatch(/no such/);
    await client.ok('POST', '/raids', { raid: 'calder' });
    const inRaid = { version: (await client.ok('GET', '/profile')).version };
    expect((await client.fails('POST', '/quests/test-radio/accept', inRaid)).error).toBe('in-raid');
  });

  it('are kept through a raid, and PUT refuses changing them', async () => {
    const client = await signedIn();
    let me = await client.ok('GET', '/profile');
    me = await client.ok('POST', '/quests/test-radio/accept', { version: me.version });
    const forged = structuredClone(me.profile);
    forged.quests['test-radio'] = { status: 'active', progress: { 'find-radio': 1 } };
    const put = await client.fails('PUT', '/profile', { version: me.version, profile: forged });
    expect(put.message).toMatch(/quests only change/);
    const done = structuredClone(me.profile);
    done.quests['test-radio'] = { status: 'done' };
    expect(
      (await client.fails('PUT', '/profile', { version: me.version, profile: done })).error,
    ).toBe('invalid');
    // A stash edit that leaves quests alone still saves.
    await client.ok('PUT', '/profile', { version: me.version, profile: me.profile });
    const raid = await client.ok('POST', '/raids', { raid: 'calder' });
    me = await client.ok('POST', `/raids/${raid.raid!.id}/end`, {
      how: 'killed',
      gear: raid.profile.gear,
      seconds: 60,
      kills: 0,
    });
    expect(me.profile.quests['test-radio']?.status).toBe('active');
  });

  it('progress with a raid: markers investigated even after dying, quest items got out with', async () => {
    const client = await signedIn();
    await client.editProfile((p) => {
      p.quests['test-radio'] = { status: 'active', progress: {} };
      p.quests['test-notes'] = { status: 'active', progress: {} };
    });
    let raid = await client.ok('POST', '/raids', { raid: 'calder' });
    // Died with the notes in the quest pouch: the radio counts, the notes are lost.
    let gear = structuredClone(raid.profile.gear);
    gear.quest = [{ item: 'test-notes-item', count: 1 }];
    let me = await client.ok('POST', `/raids/${raid.raid!.id}/end`, {
      how: 'killed',
      gear,
      seconds: 60,
      kills: 0,
      investigated: ['test-radio', 'not-a-marker'],
    });
    expect(me.profile.quests['test-radio']).toEqual({
      status: 'active',
      progress: { 'find-radio': 1 },
    });
    expect(me.profile.quests['test-notes']).toEqual({ status: 'active', progress: {} });
    expect(me.profile.gear.quest).toBeUndefined();
    // A quest item in a grid (the vault, say) is refused: they live in the pouch.
    raid = await client.ok('POST', '/raids', { raid: 'calder' });
    gear = structuredClone(raid.profile.gear);
    gear.vault!.items.length = 0;
    addItem(items, gear.vault!, createItem(items, 'test-notes-item'));
    const bad = await client.fails('POST', `/raids/${raid.raid!.id}/end`, {
      how: 'mia',
      gear,
      seconds: 60,
      kills: 0,
    });
    expect(bad.error).toBe('invalid');
    // Got out with them (padded to five by the phone: trimmed to the one the raid put out):
    // they count, and with nothing more needing them, they go to the vendor.
    gear = structuredClone(raid.profile.gear);
    gear.quest = [{ item: 'test-notes-item', count: 5 }];
    me = await client.ok('POST', `/raids/${raid.raid!.id}/end`, {
      how: 'extracted',
      gear,
      seconds: 60,
      kills: 0,
    });
    expect(me.profile.quests['test-notes']).toEqual({
      status: 'active',
      progress: { notes: 1 },
    });
    expect(me.profile.gear.quest).toBeUndefined();
  });

  it('refuse malformed investigated lists', async () => {
    const client = await signedIn();
    const raid = await client.ok('POST', '/raids', { raid: 'calder' });
    const end = { how: 'extracted', gear: raid.profile.gear, seconds: 60, kills: 0 };
    for (const investigated of ['test-radio', [1], Array(51).fill('x')]) {
      const res = await client.fails('POST', `/raids/${raid.raid!.id}/end`, {
        ...end,
        investigated,
      });
      expect(res.error).toBe('bad-request');
    }
  });
});
