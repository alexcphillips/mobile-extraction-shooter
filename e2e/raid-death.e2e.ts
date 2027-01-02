import { countOf, expect, names, test } from './game';

test('dying keeps the vault, loses the rest, and lets you deploy again', async ({ game }) => {
  await game.prepare(['noEnemies', 'lootAtFeet']);
  await game.signUp();
  const start = (await game.profile()).profile;
  const gun = start.gear.primary1!.item;
  let find = { id: '', name: '' };
  let first = '';

  await test.step('deploy and put the find in the vault', async () => {
    await game.deploy();
    first = (await game.profile()).raid!.id;
    find = await game.takeFind();
    await game.putInVault(find.id);
    // The raid server's word, not only the screen's: a refused move is put back by its next tick.
    const ticks = (await game.me()).tick + 30;
    await expect.poll(async () => (await game.me()).tick).toBeGreaterThan(ticks);
    const { gear } = await game.me();
    expect(countOf((gear as typeof start.gear).vault, find.id)).toBe(1);
  });

  await test.step('die', async () => {
    await game.giveUp();
    await game.results.getByRole('tab', { name: /^Loot kept/ }).click();
    await expect(game.results.getByTitle(find.name)).toBeVisible();
    await game.results.getByRole('tab', { name: /^Lost/ }).click();
    await expect(game.results.getByTitle(names(gun).name)).toBeVisible();
    await expect(game.results.getByTitle(find.name)).toBeHidden();
  });

  await test.step('the server keeps the vault and nothing else', async () => {
    const { profile } = await game.settled();
    const { vault, pockets, ...worn } = profile.gear;
    expect(vault?.items.map((g) => g.item.item)).toEqual([find.id]);
    expect(pockets.items).toEqual([]);
    const slots = Object.entries(worn).filter(([, v]) => v && typeof v === 'object');
    expect(slots, 'gear still worn').toEqual([]);
    // What wasn't taken in is untouched.
    expect(profile.stash).toEqual(start.stash);
    expect(profile.money).toBe(start.money);
  });

  await test.step('deploy again', async () => {
    await game.results.getByRole('button', { name: 'Continue' }).click();
    await game.deploy();
    const { raid } = await game.profile();
    expect(raid).not.toBeNull();
    expect(raid!.id).not.toBe(first);
    expect(countOf((await game.me()).gear, find.id)).toBe(1);
  });
});
