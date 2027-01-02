import type {
  AdminGiveRequest,
  BuyRequest,
  HangarRequest,
  TurnInRequest,
  ItemRef,
  MarketBuyRequest,
  MarketPoolBuyRequest,
  MarketFillRequest,
  MarketOrderRequest,
  MarketCollectRequest,
  MailTakeResponse,
  MarketCollectResponse,
  MarketListRequest,
  ProfileResponse,
  QuestCompleteRequest,
  QuestHandOverRequest,
  QuestRequest,
  SaveProfileRequest,
  SellRequest,
} from '@mes/shared';
import { AccountError, call } from './account';
import { readCheats } from './admin-cheats';
import { GAME_SOUNDS } from './audio/sound-ids';
import { sounds } from './audio/sounds';

/*
 * Saving the stash (session 13). Every change is applied here at once and saved a moment
 * later as the whole profile (PUT /api/profile), one save at a time, so a burst of moves
 * is one request. The server checks it (design.md → Trust model). Leaving the stash or
 * starting a raid waits for the save first.
 */

/** How long after the last change the profile is sent. */
const SAVE_DELAY_MS = 800;

export type StashSaveStatus =
  | { kind: 'saved' }
  | { kind: 'unsaved' }
  | { kind: 'saving' }
  /** Not sent: the message says why (no connection, signed out, refused). */
  | { kind: 'failed'; message: string; code: AccountError['code'] | null };

export class StashSaver {
  status: StashSaveStatus = { kind: 'saved' };
  private timer = 0;
  private running: Promise<void> | null = null;
  private dirty = false;
  /** How many times the server's copy replaced the one being edited. */
  private reloads = 0;
  /** The server's changes, one after another: each names the version the last one left. */
  private posts: Promise<unknown> = Promise.resolve();
  /** How many changes that can move items have landed (all but reading Mail). */
  private moves = 0;

  /**
   * @param me the profile as last read; its profile object is the one being edited.
   * @param onChange called when the status or `me` changes.
   * @param onReload called with the profile read afresh, and why, when the server's copy
   *   wins: another device changed it, or the server refused the change.
   */
  constructor(
    public me: ProfileResponse,
    private readonly onChange: () => void,
    private readonly onReload: (me: ProfileResponse, why: string) => void,
  ) {}

  /** The profile was changed: save it soon. */
  changed(): void {
    this.dirty = true;
    this.set({ kind: 'unsaved' });
    clearTimeout(this.timer);
    this.timer = window.setTimeout(() => void this.flush(), SAVE_DELAY_MS);
  }

  /** Saves now if there's anything unsaved, and resolves when the server has it all. */
  async flush(): Promise<StashSaveStatus> {
    // Not while the server is changing the profile: one of the two would name an old version.
    await this.posts;
    return this.saveNow();
  }

  private async saveNow(): Promise<StashSaveStatus> {
    clearTimeout(this.timer);
    while (this.running) await this.running;
    if (this.dirty) {
      this.running = this.save();
      await this.running;
      this.running = null;
    }
    return this.status;
  }

  /** Buys a vendor's offer into the stash (session 13b), like upgradeModule. */
  buy(vendor: string, offer: number, page: number, times = 1): Promise<ProfileResponse> {
    return this.post(`/vendors/${encodeURIComponent(vendor)}/buy`, {
      version: this.me.version,
      offer,
      page,
      times,
    } satisfies BuyRequest);
  }

  /** Sells items from the gear or the stash, all or none (session 13b), like upgradeModule. */
  sell(from: ItemRef[], count?: number): Promise<ProfileResponse> {
    return this.post('/vendors/sell', {
      version: this.me.version,
      from,
      ...(count === undefined ? {} : { count }),
    } satisfies SellRequest);
  }

  /** Lists an item on the player market at `price` each, paying the fee, like upgradeModule. */
  listOnMarket(from: ItemRef, price: number, count: number): Promise<ProfileResponse> {
    return this.post('/market/list', {
      version: this.me.version,
      from,
      price,
      count,
    } satisfies MarketListRequest);
  }

  /** Buys `count` of a market listing at the price seen into the stash, like upgradeModule. */
  buyListing(id: string, count: number, price: number, page: number): Promise<ProfileResponse> {
    return this.post(`/market/${encodeURIComponent(id)}/buy`, {
      version: this.me.version,
      count,
      price,
      page,
    } satisfies MarketBuyRequest);
  }

  /** Buys `count` of a stackable item from the market's pool, for no more than `total`, like upgradeModule. */
  buyPool(item: string, count: number, total: number, page: number): Promise<ProfileResponse> {
    return this.post(`/market/pool/${encodeURIComponent(item)}/buy`, {
      version: this.me.version,
      count,
      total,
      page,
    } satisfies MarketPoolBuyRequest);
  }

  /** Places a buy order for `count` of an item at `price` each, paying it and the fee, like upgradeModule. */
  placeOrder(item: string, price: number, count: number): Promise<ProfileResponse> {
    return this.post('/market/orders', {
      version: this.me.version,
      item,
      price,
      count,
    } satisfies MarketOrderRequest);
  }

  /** Sells `count` of an item from the stash into its buy orders, for no less than `total`, like upgradeModule. */
  fillOrders(item: string, count: number, total: number): Promise<ProfileResponse> {
    return this.post(`/market/wanted/${encodeURIComponent(item)}/fill`, {
      version: this.me.version,
      count,
      total,
    } satisfies MarketFillRequest);
  }

  /** Collects market sale money and returned items into the profile, like upgradeModule. */
  collectMarket(page: number): Promise<MarketCollectResponse> {
    return this.post('/market/collect', {
      version: this.me.version,
      page,
    } satisfies MarketCollectRequest) as Promise<MarketCollectResponse>;
  }

  /** Takes a Mail message's item `index`, or everything in it, into the stash, page `page` first, like upgradeModule. */
  takeMail(id: string, index: number | undefined, page: number): Promise<MailTakeResponse> {
    return this.post('/mail/take', {
      version: this.me.version,
      id,
      ...(index !== undefined && { index }),
      page,
    }) as Promise<MailTakeResponse>;
  }

  /** Marks a Mail message read, like upgradeModule. */
  readMail(id: string): Promise<ProfileResponse> {
    return this.post('/mail/read', { version: this.me.version, id }, true);
  }

  /** Deletes an empty Mail message, like upgradeModule. */
  deleteMail(id: string): Promise<ProfileResponse> {
    return this.post('/mail/delete', { version: this.me.version, id });
  }

  /** Gives new items into the stash, free (dev server only), like upgradeModule. */
  give(item: string, count: number, page: number): Promise<ProfileResponse> {
    return this.post('/admin/give', {
      version: this.me.version,
      item,
      count,
      page,
    } satisfies AdminGiveRequest);
  }

  /** Accepts a quest (session 14), like upgradeModule. */
  acceptQuest(quest: string): Promise<ProfileResponse> {
    return this.post(`/quests/${encodeURIComponent(quest)}/accept`, {
      version: this.me.version,
    } satisfies QuestRequest);
  }

  /** Hands over an objective's items from the stash, like upgradeModule. */
  handOver(quest: string, objective: string): Promise<ProfileResponse> {
    return this.post(`/quests/${encodeURIComponent(quest)}/hand-over`, {
      version: this.me.version,
      objective,
    } satisfies QuestHandOverRequest);
  }

  /** Claims a finished quest's rewards into the stash, page `page` first, like upgradeModule. */
  completeQuest(quest: string, page: number): Promise<ProfileResponse> {
    return this.post(`/quests/${encodeURIComponent(quest)}/complete`, {
      version: this.me.version,
      page,
    } satisfies QuestCompleteRequest);
  }

  /**
   * Upgrades a Hangar module a level (H3), paid from the stash, on the server once
   * everything is saved. Resolves with the profile it replies with, which the stash should
   * be reopened on; throws an AccountError to show (offline, not enough items).
   */
  upgradeModule(module: string): Promise<ProfileResponse> {
    return this.post(`/hangar/${encodeURIComponent(module)}/upgrade`, {
      version: this.me.version,
    } satisfies HangarRequest);
  }

  /**
   * Turns in one item towards a Hangar module's next level (2026-12-12), as many as the
   * stash has up to what it needs, on the server once everything is saved.
   */
  turnIn(module: string, item: string): Promise<ProfileResponse> {
    return this.post(`/hangar/${encodeURIComponent(module)}/turn-in`, {
      version: this.me.version,
      item,
    } satisfies TurnInRequest);
  }

  /**
   * A change only the server makes (it spends or pays money), once everything is saved.
   * It waits its turn behind any other (a tap on Take while the message is being marked
   * read), and its version is set once that and the save are done. Sounds like money
   * changing hands, or a refusal; `quiet` for one the player didn't ask for.
   */
  private post<T extends { version: number }>(
    path: string,
    body: T,
    quiet = false,
  ): Promise<ProfileResponse> {
    const { reloads, moves } = this;
    const done = this.posts.then(() => this.send(path, body, quiet, reloads, moves));
    this.posts = done.catch(() => {});
    return done;
  }

  private async send<T extends { version: number }>(
    path: string,
    body: T,
    quiet: boolean,
    reloads: number,
    moves: number,
  ): Promise<ProfileResponse> {
    try {
      const status = await this.saveNow();
      if (status.kind === 'failed')
        throw new AccountError(status.code ?? 'offline', status.message);
      // The request may name an item by its place, and another copy can be there now.
      if (this.reloads !== reloads || this.moves !== moves)
        throw new AccountError('stale', 'Your stash was reloaded. Check it and try again.');
      body.version = this.me.version;
      this.me = (await (await call('POST', path, body)).json()) as ProfileResponse;
      if (!quiet) this.moves++;
    } catch (err) {
      if (!quiet) sounds().play(GAME_SOUNDS.refuse);
      throw err;
    }
    if (!quiet) sounds().play(GAME_SOUNDS.cash);
    this.onChange();
    return this.me;
  }

  private async save(): Promise<void> {
    this.dirty = false;
    this.set({ kind: 'saving' });
    const body: SaveProfileRequest = {
      version: this.me.version,
      profile: this.me.profile,
      ...(readCheats().infiniteConsumables ? { freeRepairs: true } : {}),
    };
    try {
      const res = await call('PUT', '/profile', body);
      const saved = (await res.json()) as ProfileResponse;
      // Keep editing the same objects: only the version and the rest of the reply move on.
      this.me = { ...saved, profile: this.me.profile };
      this.set(this.dirty ? { kind: 'unsaved' } : { kind: 'saved' });
    } catch (err) {
      if (!(err instanceof AccountError)) throw err;
      if (err.code === 'stale' || err.code === 'invalid' || err.code === 'in-raid') {
        // The server's copy wins (another device changed it, or the change broke a rule),
        // and the stash shows it afresh.
        const why =
          err.code === 'invalid'
            ? `The server refused that change (${err.message}), so your stash was reloaded.`
            : 'Your stash was changed on another device, so it was reloaded.';
        try {
          this.me = (await (await call('GET', '/profile')).json()) as ProfileResponse;
        } catch (e) {
          if (!(e instanceof AccountError)) throw e;
          this.dirty = true;
          this.set({ kind: 'failed', message: e.message, code: e.code });
          return;
        }
        this.dirty = false;
        this.set({ kind: 'saved' });
        this.reloads++;
        this.onReload(this.me, why);
        return;
      }
      this.dirty = true;
      this.set({ kind: 'failed', message: err.message, code: err.code });
    }
  }

  private set(status: StashSaveStatus): void {
    this.status = status;
    this.onChange();
  }
}
