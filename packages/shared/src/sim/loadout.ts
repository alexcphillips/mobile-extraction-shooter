import {
  placeParts,
  isArmoredRig,
  itemDef,
  roundOf,
  weaponDef,
  type ItemDb,
} from '../content/items';
import {
  spareKind,
  type ArmorOption,
  type ContainerOption,
  type GrenadeOption,
  type LoadoutDef,
  type MedOption,
} from '../content/enemies';
import { byWeight, nextFloat, nextRange, type Rng } from '../rng';
import { createItem } from './create-item';
import { createGear, equip, gearConflict, stow, type GearSlot } from './gear';
import { createArmor } from './health';
import type { Character } from './state';
import { giveWeapon } from './weapons';

/**
 * Rolls a loadout and equips a character with it, each part picked by weight on its own:
 * a gun with its attachments and a full load of its round (picked by weight, if it
 * lists rounds), taken out; armor, a rig and a backpack
 * (or none) in each slot; grenades (AI-6), stowed first so they're in reach to throw; and
 * spare rounds (the loadout's spares, by gun kind and round level) stowed in pockets, rig
 * and backpack (what doesn't fit is left out). What it
 * always carries (`carried`, TU-2) is stowed before the grenades.
 * Replaces everything it had except the vault.
 */
export function equipLoadout(c: Character, items: ItemDb, loadout: LoadoutDef, rng: Rng): void {
  const vault = c.gear.vault;
  c.gear = createGear(false);
  c.gear.vault = vault;

  const w = byWeight(rng, loadout.weapons);
  const attachments: string[] = [];
  const gunDef = weaponDef(items, w.item);
  for (const a of w.attachments ?? []) {
    // One per slot: a part with no slot of its kind left (a second optic) is skipped.
    if (nextFloat(rng) >= (a.chance ?? 1)) continue;
    if (placeParts(gunDef, items, [...attachments, a.item]).at(-1) === null) continue;
    attachments.push(a.item);
  }
  const ammo = byWeight(rng, w.ammo).item;
  // Spares are loot only, as its reloads never run out (features/reloading.md → Enemies).
  const [lo, hi] = loadout.spares[spareKind(gunDef)];
  const level = roundOf(items, ammo)?.level ?? 1;
  const share = loadout.spares.byLevel[Math.min(6, Math.max(1, level)) - 1]!;
  const spare = Math.round(nextRange(rng, lo, hi) * share);
  giveWeapon(c, items, w.item, attachments, ammo);
  // A sidearm beside a long gun (AI-35): loaded, holstered, with no spares.
  if (loadout.sidearms?.length && gunDef.hold !== 'pistol') {
    const s = byWeight(rng, loadout.sidearms);
    if (s.item !== null) {
      const hand = c.gear.hand;
      giveWeapon(c, items, s.item, [], byWeight(rng, s.ammo!).item);
      c.gear.hand = hand;
    }
  }
  c.gear.helmet = rollArmor(items, loadout.helmets, rng);
  // GZ-2: a headset, kept off under a helmet that covers the ears (the helmet wins).
  rollContainer(c, items, 'headset', loadout.headsets, rng);
  const headset = c.gear.headset;
  if (headset && gearConflict(items, c.gear, 'headset', headset)) c.gear.headset = null;
  c.gear.bodyArmor = rollArmor(items, loadout.bodyArmor, rng);
  rollContainer(c, items, 'rig', loadout.rigs, rng);
  // An armored rig is its chest armor (2026-11-11): body armor rolled too comes off. A
  // bulky carrier (GZ-4) keeps its place and the rig comes off instead.
  const rig = c.gear.rig;
  if (rig && gearConflict(items, c.gear, 'rig', rig)) {
    if (isArmoredRig(itemDef(items, rig.item))) c.gear.bodyArmor = null;
    else c.gear.rig = null;
  }
  rollContainer(c, items, 'backpack', loadout.backpacks, rng);
  for (const k of loadout.carried ?? []) {
    if (k.chance !== undefined && nextFloat(rng) >= k.chance) continue;
    for (let i = 0; i < (k.count ?? 1); i++) {
      const item = createItem(items, k.item, 1, rng);
      if (k.left !== undefined && item.left !== undefined) item.left = Math.min(item.left, k.left);
      stow(c, items, item);
    }
  }
  rollGrenades(c, items, loadout.grenades, rng);
  for (const group of loadout.meds ?? []) rollGrenades(c, items, group, rng);
  if (spare > 0) stow(c, items, { item: ammo, count: spare });
}

function rollArmor(
  items: ItemDb,
  options: readonly ArmorOption[] | undefined,
  rng: Rng,
): Character['gear']['helmet'] {
  if (!options?.length) return null;
  const o = byWeight(rng, options);
  if (o.item === null) return null;
  const [min, max] = o.condition ?? [1, 1];
  const condition = nextRange(rng, min, max);
  const armor = createArmor(items, o.item, condition);
  // GZ-5: a visor or goggles on the helmet; a visor as worn as the helmet.
  if (o.fitted?.length) {
    const f = byWeight(rng, o.fitted);
    if (f.item !== null)
      armor.fitted =
        itemDef(items, f.item).type === 'visor'
          ? createArmor(items, f.item, condition)
          : createItem(items, f.item, 1, rng);
  }
  return armor;
}

function rollContainer(
  c: Character,
  items: ItemDb,
  slot: GearSlot,
  options: readonly ContainerOption[] | undefined,
  rng: Rng,
): void {
  if (!options?.length) return;
  const o = byWeight(rng, options);
  if (o.item !== null) equip(c, items, slot, createItem(items, o.item, 1, rng));
}

/** One of options by weight, stowed: grenades, or a group of meds (the same shape). */
function rollGrenades(
  c: Character,
  items: ItemDb,
  options: readonly (GrenadeOption | MedOption)[] | undefined,
  rng: Rng,
): void {
  if (!options?.length) return;
  const o = byWeight(rng, options);
  if (o.item === null) return;
  const [min, max] = o.count ?? [1, 1];
  const n = min + Math.floor(nextFloat(rng) * (max - min + 1));
  for (let i = 0; i < n; i++) stow(c, items, createItem(items, o.item, 1, rng));
}
