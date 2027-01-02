import type { AdminCheats } from '@mes/shared';

/*
 * Admin cheats for testing (2026-10-30, the user's call), set on the admin page and kept
 * on this device. Dev builds only: a production build never reads or sends them. In a raid
 * on the raid server they go with your socket (cheatQuery), and the API passes them on only
 * on the dev server (ADMIN; raid-rooms.ts).
 */

export interface Cheats extends AdminCheats {
  /** Moves much faster, stamina never runs down (AdminCheats.fast). */
  fast: boolean;
  /** Dying or going missing keeps everything, as if you'd extracted. */
  keepGear: boolean;
  /** A health bar over every living enemy, through walls. */
  enemyHealth: boolean;
  /** New raids start with no enemies and none arrive, to look over maps and loose loot. */
  noEnemies: boolean;
  /** Raids start just outside an extraction (the raid server's: RaidCheats). */
  atExtract: boolean;
  /** Raids start with a valuable find on the ground ahead. */
  lootAtFeet: boolean;
  /** Raids last a minute. */
  shortRaid: boolean;
}

const KEY = 'mes.adminCheats';

const OFF: Cheats = {
  infiniteHealth: false,
  infiniteAmmo: false,
  peaceful: false,
  infiniteConsumables: false,
  fast: false,
  keepGear: false,
  enemyHealth: false,
  noEnemies: false,
  atExtract: false,
  lootAtFeet: false,
  shortRaid: false,
};

/** The ones the simulation applies to the player (Character.admin), if any is on. */
export function simCheats(c: Cheats): AdminCheats | null {
  const sim: AdminCheats = {
    infiniteHealth: c.infiniteHealth,
    infiniteAmmo: c.infiniteAmmo,
    peaceful: c.peaceful,
    infiniteConsumables: c.infiniteConsumables,
    fast: c.fast === true,
  };
  return Object.values(sim).some(Boolean) ? sim : null;
}

/** Sets the player's simulation cheats from these, or clears them if none is on. */
export function applySimCheats(player: { admin?: AdminCheats }, c: Cheats): void {
  const sim = simCheats(c);
  if (sim) player.admin = sim;
  else delete player.admin;
}

/** The cheats on now; all off outside dev builds. */
export function readCheats(): Cheats {
  if (!import.meta.env.DEV) return { ...OFF };
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Cheats>;
    return {
      infiniteHealth: saved.infiniteHealth === true,
      infiniteAmmo: saved.infiniteAmmo === true,
      peaceful: saved.peaceful === true,
      infiniteConsumables: saved.infiniteConsumables === true,
      fast: saved.fast === true,
      keepGear: saved.keepGear === true,
      enemyHealth: saved.enemyHealth === true,
      noEnemies: saved.noEnemies === true,
      atExtract: saved.atExtract === true,
      lootAtFeet: saved.lootAtFeet === true,
      shortRaid: saved.shortRaid === true,
    };
  } catch {
    return { ...OFF };
  }
}

export function saveCheats(c: Cheats): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(c));
  } catch {
    // Private mode or full storage: the toggle shows on, but the next raid won't see it.
  }
}

/** The cheats on, for the raid server's socket (`?cheats=a,b`); empty if none or not a dev build. */
export function cheatQuery(c: Cheats): string {
  if (!import.meta.env.DEV) return '';
  const on = Object.entries(c)
    .filter(([, v]) => v === true)
    .map(([k]) => k);
  return on.length ? `?cheats=${on.join(',')}` : '';
}

/** Whether any cheat is on, for a reminder in the menu and the raid. */
export function anyCheat(c: Cheats): boolean {
  return Object.values(c).some(Boolean);
}
