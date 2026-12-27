import { POWER_GRID, powerNeeded, type HangarModuleDef } from './content/hangar';
import type { ItemDb } from './content/items';
import { settleHangarSpace, type Profile } from './profile';
import { stashCount, takeFromStash } from './stash';

/*
 * The Hangar between raids (session H1; design in docs/hangar.md): upgrading a module a
 * level, paid for with plain items from the stash, and money where the level asks it. Only the server changes a module's
 * level (PUT /api/profile refuses it), as for quests and vendor standing.
 */

/** A module's level in a profile: 0 until it's built. */
export function moduleLevel(profile: Profile, module: string): number {
  return profile.hangar[module] ?? 0;
}

/** How many of an item have been turned in towards a module's next level. */
export function turnedIn(profile: Profile, module: string, item: string): number {
  return profile.turnedIn?.[module]?.[item] ?? 0;
}

/**
 * For each item of a module's next level: how many the stash has, how many are turned in
 * and how many it takes. Only the next level's: later levels' costs aren't shown or taken
 * (the user's call, 2026-12-12).
 */
export function upgradeCost(
  profile: Profile,
  module: HangarModuleDef,
): { item: string; have: number; turned: number; need: number }[] | null {
  const next = module.levels[moduleLevel(profile, module.id)];
  if (!next) return null;
  return next.cost.map((c) => ({
    item: c.item,
    have: stashCount(profile, (i) => i.item === c.item),
    turned: Math.min(turnedIn(profile, module.id, c.item), c.count),
    need: c.count,
  }));
}

/** Why a module can't go up a level now, or null if it can. */
export function cantUpgrade(
  profile: Profile,
  items: ItemDb,
  module: HangarModuleDef,
): string | null {
  const level = moduleLevel(profile, module.id);
  if (level >= module.levels.length) return `the ${module.name} is at its top level`;
  const power = powerNeeded(module, level + 1);
  if (moduleLevel(profile, POWER_GRID) < power) return `it needs the Power grid at level ${power}`;
  const short = upgradeCost(profile, module)!.find((c) => c.turned + c.have < c.need);
  if (short) return `not enough ${items.get(short.item)?.name ?? short.item} in your stash`;
  if (profile.money < (module.levels[level]!.money ?? 0)) return "you haven't enough money";
  return null;
}

/**
 * Turns in as many of one item as the stash has towards a module's next level, up to what
 * it still needs (2026-12-12), so big or rare items needn't wait in the stash. Allowed
 * before the Power grid is high enough; never for a later level. Returns why it can't, or null.
 */
export function turnIn(
  profile: Profile,
  items: ItemDb,
  module: HangarModuleDef,
  item: string,
): string | null {
  const cost = upgradeCost(profile, module);
  if (!cost) return `the ${module.name} is at its top level`;
  const c = cost.find((x) => x.item === item);
  const name = items.get(item)?.name ?? item;
  if (!c) return `the next level doesn't take ${name}`;
  if (c.turned >= c.need) return `all the ${name} it needs is in`;
  const take = Math.min(c.need - c.turned, c.have);
  if (!take) return `no ${name} in your stash`;
  takeFromStash(profile, (i) => i.item === item, take);
  profile.turnedIn = { ...profile.turnedIn };
  profile.turnedIn[module.id] = { ...profile.turnedIn[module.id], [item]: c.turned + take };
  return null;
}

/**
 * The items in the stash that Turn in would take now, each once: those a module's next
 * level still needs. For the menu's Hangar badge. A level waiting on the Power grid counts,
 * as its items can go in already.
 */
export function turnInReady(profile: Profile, modules: readonly HangarModuleDef[]): string[] {
  const ready = new Set<string>();
  for (const m of modules)
    for (const c of upgradeCost(profile, m) ?? [])
      if (c.have > 0 && c.turned < c.need) ready.add(c.item);
  return [...ready];
}

/**
 * Upgrades a module a level, taking what isn't turned in yet out of the stash (all or
 * nothing). Instant. What the level gives in stash space (the Stash module's rows, the
 * Secure locker's vault: H4) comes with it. Returns why it can't, or null.
 */
export function upgradeModule(
  profile: Profile,
  items: ItemDb,
  module: HangarModuleDef,
): string | null {
  const bad = cantUpgrade(profile, items, module);
  if (bad) return bad;
  const level = moduleLevel(profile, module.id);
  const next = module.levels[level]!;
  for (const c of upgradeCost(profile, module)!)
    if (c.need > c.turned) takeFromStash(profile, (i) => i.item === c.item, c.need - c.turned);
  profile.money -= next.money ?? 0;
  profile.hangar[module.id] = level + 1;
  if (profile.turnedIn?.[module.id]) {
    const { [module.id]: _done, ...rest } = profile.turnedIn;
    if (Object.keys(rest).length) profile.turnedIn = rest;
    else delete profile.turnedIn;
  }
  settleHangarSpace(items, profile);
  return null;
}

/** Whether two profiles' Hangars (module levels and turned-in items) are the same: only the server's Hangar routes change them. */
export function sameHangar(a: Profile, b: Profile): boolean {
  const ka = Object.keys(a.hangar).filter((k) => a.hangar[k]);
  const kb = Object.keys(b.hangar).filter((k) => b.hangar[k]);
  return (
    ka.length === kb.length &&
    ka.every((k) => a.hangar[k] === b.hangar[k]) &&
    turnedKey(a) === turnedKey(b)
  );
}

/** A profile's turned-in items as a string to compare, the same whatever the key order. */
function turnedKey(p: Profile): string {
  const all: string[] = [];
  for (const [m, byItem] of Object.entries(p.turnedIn ?? {}))
    for (const [i, n] of Object.entries(byItem)) if (n) all.push(`${m}/${i}=${n}`);
  return all.sort().join(',');
}
