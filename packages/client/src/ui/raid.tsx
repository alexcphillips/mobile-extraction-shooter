import type {
  Character,
  CollisionWorld,
  CompiledMap,
  InventoryAction,
  ItemDb,
  ItemRef,
  MedRef,
  Owner,
  Profile,
  QuestDef,
  SimState,
} from '@mes/shared';
import type { RaidTab } from '@mes/shared';
import { createRoot, type Root } from 'react-dom/client';
import { InventoryController } from './inventory-controller';
import { RaidScreen } from './raid-screen';
import type { PlayerView } from './item-details/sources';

/**
 * What the inventory needs: the state to draw (it never changes it) and where to send
 * actions. The raid's, or the stash's between raids.
 */
export interface InventoryContext {
  sim: SimState;
  player: Character;
  items: ItemDb;
  /** In a raid: so items on the ground behind a wall aren't in reach. */
  world?: CollisionWorld;
  /** Queues an inventory action for the next tick (in the stash, applies it). */
  send: (action: InventoryAction) => void;
  /** A body's or container's name (or the ground's). */
  nameOf: (owner: Owner) => string;
  close: () => void;
  /** Between raids: the stash is open, and nothing can be dropped on the ground. */
  stash?: boolean;
  /** Between raids: sells items to the vendors (session 13b), or `count` of one stack; resolves when done or refused. */
  sell?: (refs: ItemRef[], count?: number) => Promise<void>;
  /** Between raids: lists `count` of an item on the market at `price` each; resolves when done or refused. */
  list?: (ref: ItemRef, price: number, count: number) => Promise<void>;
  /** Sells `count` of an item in the stash into its buy orders, for no less than `total`. */
  fill?: (item: string, count: number, total: number) => Promise<void>;
  /** Between raids: the money there is for a listing's fee, and why the market is shut, if it is. */
  market?: () => { money: number; locked: string | null };
  /** Between raids: the player, for an item's Usage and Source. */
  account?: PlayerView;
  /** In a raid: starts using a carried med, or stops the med or repair being used. */
  use?: (use: MedRef | 'cancel') => void;
  /** Every quest, for the item details to name the quests that want an item. */
  quests?: readonly QuestDef[];
}

/** What the raid screen needs from the game. */
export interface RaidContext extends InventoryContext {
  /** For the map tab. */
  map: CompiledMap;
  /** For the quests tab: the profile as the raid started, and every quest. */
  profile: Profile;
  quests: readonly QuestDef[];
  /**
   * Watching someone's raid (docs/coop.md, Phase 7): the tab they're on, set by the raid as
   * it hears of it. Left out, the tab is the screen's own.
   */
  tab?: RaidTab;
  /** Playing: told of each tab change, for those watching. */
  onTab?: (tab: RaidTab) => void;
}

export interface RaidScreenHandle {
  /** Redraws from the state: after a tick that changed the inventory, or what's in reach. */
  refresh: () => void;
  /** Opens a body or container beside your inventory (null: just yours). */
  setTarget: (target: Owner | null) => void;
  hide: () => void;
  /** A short message over the screen, which covers the HUD's own (RaidHud.warn). */
  say: (text: string) => void;
}

/** How long a message over the raid screen stays (ms). */
const SAY_MS = 2500;

let root: Root | null = null;

/**
 * Opens the in-raid screen over the game, which keeps running: you stand still while
 * you're in it, and can be shot. Loaded on first use, like the settings screen, so React
 * isn't in the startup bundle.
 */
export function openRaidScreen(
  container: HTMLElement,
  ctx: RaidContext,
  target: Owner | null,
): RaidScreenHandle {
  root ??= createRoot(container);
  const r = root;
  let version = 0;
  let toast: string | null = null;
  let toastTimer = 0;
  const say = (text: string | null): void => {
    window.clearTimeout(toastTimer);
    toast = text;
    if (text) toastTimer = window.setTimeout(() => say(null), SAY_MS);
    render();
  };
  const render = (): void => {
    version++;
    r.render(
      <RaidScreen
        inv={inv}
        version={version}
        ctx={ctx}
        toast={toast}
        onToastDone={() => say(null)}
      />,
    );
  };
  const inv = new InventoryController(ctx, target, render);
  container.hidden = false;
  render();
  return {
    refresh: render,
    setTarget: (t) => inv.setTarget(t),
    say,
    hide: () => {
      window.clearTimeout(toastTimer);
      inv.drag.cancel();
      inv.cancelOpen();
      r.render(null);
      container.hidden = true;
    },
  };
}
