import { countOf, expect, test, type Game } from './game';

/*
 * Leaving a raid without meaning to: iOS unloads the page, or the network goes. Either way
 * you're to be back in the same raid, as the same character, with what you had, and the raid
 * server is to take your inputs again. Your phone shows you moving whether it does or not, so
 * that's proved by extracting, which only the raid server can grant.
 */

/** Into a raid by a way out, with the find picked up: what there is to lose. */
async function raidWithFind(game: Game): Promise<string> {
  await game.prepare(['noEnemies', 'atExtract', 'lootAtFeet']);
  await game.signUp();
  await game.deploy();
  return (await game.takeFind()).id;
}

/** Runs `lose` mid-raid, then checks it's the same raid, and gets out with everything. */
async function survives(game: Game, lose: () => Promise<void>): Promise<void> {
  const find = await test.step('deploy and take the find', () => raidWithFind(game));
  const raid = (await game.profile()).raid;
  expect(raid?.room).toBeTruthy();
  // Taken on the raid server too, not only on this screen, before anything is lost.
  await expect.poll(async () => countOf((await game.me()).gear, find)).toBe(1);
  const before = await game.me();

  await test.step('lose the raid and get back', lose);

  await test.step('same raid, character, place and gear', async () => {
    const now = (await game.profile()).raid;
    expect([now?.id, now?.room]).toEqual([raid!.id, raid!.room]);
    const after = await game.me();
    expect(after.id).toBe(before.id);
    expect(Math.hypot(after.x - before.x, after.z - before.z)).toBeLessThan(0.5);
    expect(after.gear).toEqual(before.gear);
  });

  await test.step('walk out with it', async () => {
    await game.walkOut();
    expect(countOf((await game.settled()).profile.gear, find)).toBe(1);
  });
}

test('a page reloaded mid-raid goes back into it', async ({ game, page }) => {
  await survives(game, async () => {
    // A reloaded page counts its inputs from 1 again. If the raid server failed to start the
    // count over, it would ignore you for as long as you'd been in: so be in for longer than
    // walking out is given (15 s), or the fault would pass unseen.
    await expect.poll(async () => (await game.me()).tick, { timeout: 60_000 }).toBeGreaterThan(700);
    await page.reload();
    const news = page.getByRole('alertdialog', { name: 'Your raid is still on' });
    await news.getByRole('button', { name: 'Back to the raid' }).click();
    await game.inRaid();
  });
});

test('a raid whose connection drops carries on when it returns', async ({ game, page }) => {
  await game.holdConnection();
  await survives(game, async () => {
    await game.cut();
    const lost = (await game.me()).tick;
    // Long enough for the first few tries to dial again to be refused.
    await page.waitForTimeout(3_000);
    // Nothing got through: the raid's clock on this screen has all but stopped.
    expect((await game.me()).tick - lost).toBeLessThan(30);
    game.restore();
    await expect.poll(async () => (await game.me()).tick - lost).toBeGreaterThan(90);
  });
});
