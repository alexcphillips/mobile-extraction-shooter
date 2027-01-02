import type { Item, ProfileResponse, SimState } from '../packages/shared/src/index';
import { readFileSync } from 'node:fs';
import { expect, test as base, type Page, type WebSocketRoute } from 'playwright/test';

/*
 * The game as the tests drive it. Pages are worked as a player works them (clicks and keys);
 * two things go round that: cheats are set in storage before the page loads, and the raid's
 * own state is read from `__raid` (play/index.ts, dev builds only), which also turns the view.
 */

interface RaidHook {
  sim: SimState;
  controls: { yaw: number; pitch: number };
}
const PASSWORD = 'e2e-password';
let made = 0;

export type Cheat = 'noEnemies' | 'atExtract' | 'lootAtFeet' | 'shortRaid' | 'keepGear' | 'fast';

export class Game {
  /** The raid's open sockets, page side and server side, once holdConnection is on. */
  private readonly sockets = new Set<{ page: WebSocketRoute; server: WebSocketRoute }>();
  private down = false;

  constructor(readonly page: Page) {}

  /** Runs the raid's sockets through the test, which can then cut them. Call before deploying. */
  async holdConnection(): Promise<void> {
    await this.page.routeWebSocket(/\/api\/raid-room\//, (ws) => {
      if (this.down) return void ws.close({ code: 1001 });
      this.sockets.add({ page: ws, server: ws.connectToServer() });
    });
  }

  /** Cuts every raid socket at once and refuses new ones, until `restore`. */
  async cut(): Promise<void> {
    this.down = true;
    const open = [...this.sockets];
    this.sockets.clear();
    // Two a raid (net/raid-link.ts): with fewer, a loss of both isn't what's tested.
    expect(open.length).toBe(2);
    await Promise.all(open.flatMap((s) => [s.server.close(), s.page.close({ code: 1001 })]));
  }

  restore(): void {
    this.down = false;
  }

  /** Cheats for this browser's raids, and the tutorial passed over. Call before signing up. */
  async prepare(cheats: readonly Cheat[]): Promise<void> {
    await this.page.addInitScript(
      (on) => {
        localStorage.setItem('mes.tutorialSeen', '1');
        localStorage.setItem('mes.adminCheats', JSON.stringify(on));
      },
      Object.fromEntries(cheats.map((c) => [c, true])),
    );
  }

  /** Makes a new account through the sign-up form; ends on the main menu. */
  async signUp(): Promise<string> {
    const { page } = this;
    const name = `e2e-${Date.now().toString(36)}-${made++}`;
    await page.goto('/');
    await page.getByRole('button', { name: 'Create an account' }).click();
    await page.getByLabel('Username').fill(name);
    await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
    await page.getByLabel('Password again').fill(PASSWORD);
    await page.getByRole('button', { name: 'Create account' }).click();
    await expect(this.deployButton).toBeVisible();
    return name;
  }

  get deployButton() {
    return this.page.getByRole('button', { name: /^Deploy/ });
  }

  /** The account as the server has it. */
  async profile(): Promise<ProfileResponse> {
    const res = await this.page.request.get('/api/profile');
    expect(res.ok()).toBe(true);
    return (await res.json()) as ProfileResponse;
  }

  /** From the main menu into a raid, until the player stands in it. */
  async deploy(): Promise<void> {
    await this.deployButton.click();
    await this.page.getByRole('button', { name: 'Start raid' }).click();
    await this.inRaid();
  }

  /** Waits until the player stands in the raid. */
  async inRaid(): Promise<void> {
    await this.page.waitForFunction(
      () => {
        const raid = (globalThis as unknown as { __raid?: RaidHook }).__raid;
        return !!raid?.sim.raid && raid.sim.entities.some((e) => !e.ai);
      },
      undefined,
      { timeout: 45_000 },
    );
  }

  async me(): Promise<Me> {
    return this.page.evaluate(() => {
      const { sim } = (globalThis as unknown as { __raid: RaidHook }).__raid;
      const { id, x, z, gear } = sim.entities.find((e) => !e.ai)!;
      return { id, x, z, gear, tick: sim.tick };
    });
  }

  /** Takes the find the lootAtFeet cheat leaves, and returns its id and name. */
  async takeFind(): Promise<{ id: string; name: string }> {
    const prompt = this.page.locator('#prompt');
    const id = await this.lookAtLoot();
    await expect(prompt).toContainText('Take');
    const name = (await prompt.innerText()).replace(/^.*Take /s, '');
    await this.page.keyboard.press('f');
    await expect(prompt).not.toContainText('Take');
    return { id, name };
  }

  /** Opens the inventory, drags an item from wherever it's carried into the vault, and shuts it. */
  async putInVault(item: string): Promise<void> {
    const { page } = this;
    const screen = page.locator('#raid');
    await page.keyboard.press('i');
    const tile = screen
      .locator('.inv-item')
      .filter({ hasText: names(item).short })
      .first();
    const vault = screen.locator('.inv-grid[data-drop*="\\"vault\\""]');
    const cell = Number(await vault.getAttribute('data-cell'));
    // Its first cell: a new player's vault is small, and later cells can be locked.
    await tile.dragTo(vault, { targetPosition: { x: cell / 2, y: cell / 2 } });
    await expect(vault.locator('.inv-item')).toHaveCount(1);
    await page.keyboard.press('i');
    await expect(screen).toBeHidden();
  }

  /** Dies on the spot, by Give up in Settings. */
  async giveUp(): Promise<void> {
    await this.page.keyboard.press('Escape');
    const button = this.page.getByRole('button', { name: 'Give up' });
    await button.click();
    await expect(this.page.getByText('Die here and lose what you carry?')).toBeVisible();
    await button.click();
    await expect(this.results.getByRole('heading', { name: 'Extraction failed' })).toBeVisible();
  }

  /** From where the atExtract cheat starts you, walks in and waits out the count. */
  async walkOut(): Promise<void> {
    await this.faceExtract();
    await this.page.keyboard.down('w');
    await expect(this.page.locator('#extract')).toBeVisible();
    await this.page.keyboard.up('w');
    await expect(this.results.getByRole('heading', { name: 'Extracted' })).toBeVisible();
  }

  get results() {
    return this.page.locator('#results');
  }

  /** The profile once the raid server has reported and the API has settled it. */
  async settled(): Promise<ProfileResponse> {
    await expect.poll(async () => (await this.profile()).raid).toBeNull();
    return this.profile();
  }

  /** Looks at the nearest item on the ground and returns its id. */
  async lookAtLoot(): Promise<string> {
    return this.page.evaluate(() => {
      const { sim, controls } = (globalThis as unknown as { __raid: RaidHook }).__raid;
      const me = sim.entities.find((e) => !e.ai)!;
      const away = (g: { x: number; z: number }) => Math.hypot(g.x - me.x, g.z - me.z);
      const near = [...sim.ground].sort((a, b) => away(a) - away(b))[0];
      if (!near) throw new Error('nothing on the ground');
      controls.yaw = Math.atan2(me.x - near.x, me.z - near.z);
      controls.pitch = -Math.atan2(me.y + me.height * 0.9 - near.y, away(near));
      return near.item.item;
    });
  }

  /** Looks level at the middle of the nearest extraction the player can use. */
  async faceExtract(): Promise<void> {
    await this.page.evaluate(() => {
      const { sim, controls } = (globalThis as unknown as { __raid: RaidHook }).__raid;
      const me = sim.entities.find((e) => !e.ai)!;
      const open = sim.raid!.open?.[me.id];
      const away = (p: { x: number; z: number }) => Math.hypot(p.x - me.x, p.z - me.z);
      const near = sim
        .raid!.extractions.filter((p) => !open || open.includes(p.id))
        .sort((a, b) => away(a) - away(b))[0]!;
      controls.yaw = Math.atan2(me.x - near.x, me.z - near.z);
      controls.pitch = 0;
    });
  }
}

/** What the player's own copy of the raid says of them. */
export interface Me {
  id: number;
  x: number;
  z: number;
  gear: unknown;
  /** The raid's tick, which only the raid server moves on. */
  tick: number;
}

/** An item's name, and its short one, which a tile one cell wide shows. */
export function names(item: string): { name: string; short: string } {
  const file = new URL(`../content/items/${item}.json`, import.meta.url);
  const def = JSON.parse(readFileSync(file, 'utf8')) as { name: string; shortName?: string };
  return { name: def.name, short: def.shortName ?? def.name };
}

/** How many of an item are anywhere in this (gear, a stash): bags inside bags included. */
export function countOf(where: unknown, item: string): number {
  if (!where || typeof where !== 'object') return 0;
  const it = where as Partial<Item>;
  const own = it.item === item && typeof it.count === 'number' ? it.count : 0;
  return Object.values(where).reduce<number>((n, v) => n + countOf(v, item), own);
}

/** A test with the game in it, failed by any error the page throws. */
export const test = base.extend<{ game: Game }>({
  game: async ({ page }, use) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.stack ?? e.message));
    await use(new Game(page));
    expect(errors, 'errors thrown in the page').toEqual([]);
  },
});
export { expect };
