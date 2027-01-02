import { countOf, expect, names, test } from './game';

test('a new player raids, extracts, and still has the find after a reload', async ({
  game,
  page,
}) => {
  let find = { id: '', name: '' };
  let before = 0;

  await test.step('sign up', async () => {
    await game.prepare(['noEnemies', 'atExtract', 'lootAtFeet']);
    await game.signUp();
  });

  await test.step('deploy', async () => {
    await game.deploy();
    // The gear is in the raid: the profile is locked until the raid server reports.
    expect((await game.profile()).raid).not.toBeNull();
  });

  await test.step('take the find', async () => {
    const { gear } = (await game.profile()).profile;
    find = await game.takeFind();
    before = countOf(gear, find.id);
  });

  await test.step('walk out', async () => {
    await game.walkOut();
    await expect(game.results.getByTitle(find.name)).toBeVisible();
  });

  await test.step('the server keeps it', async () => {
    expect(countOf((await game.settled()).profile.gear, find.id)).toBe(before + 1);
  });

  await test.step('still there after a reload', async () => {
    await game.results.getByRole('button', { name: 'Continue' }).click();
    await expect(game.deployButton).toBeVisible();
    await page.reload();
    await expect(game.deployButton).toBeVisible();
    expect(countOf((await game.profile()).profile.gear, find.id)).toBe(before + 1);
    await page.getByRole('button', { name: 'Loadout: open stash' }).click();
    await expect(
      page
        .locator('.inv-item')
        .filter({ hasText: names(find.id).short })
        .first(),
    ).toBeVisible();
  });
});
