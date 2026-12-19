/*
 * The round each gun came loaded with, from when a gun had a round of its own (item format
 * 16, WeaponDef.ammo). A stored gun holding that round didn't name it (Item.loaded left
 * out). Guns have no round of their own now (the user's call), so profile migration 29
 * names it. Frozen here, as the guns' content no longer says.
 */

export const OWN_ROUNDS_29: Readonly<Record<string, string>> = {
  'aa-12': 'buckshot',
  adar: 'ammo-556x45',
  'ak-74m': 'ammo-545x39',
  akm: 'ammo-762x39',
  'aks-74u': 'ammo-545x39',
  'as-val': 'ammo-9x39',
  'aug-a3': 'ammo-556x45',
  awm: 'ammo-338',
  'desert-eagle': 'ammo-357',
  'five-seven': 'ammo-57x28-ss197sr',
  g18c: 'ammo-9mm',
  g3: 'ammo-762',
  'glock-17': 'ammo-9mm',
  k10: 'ammo-45acp',
  m1911a1: 'ammo-45acp',
  m250: 'ammo-68x51-fmj',
  m416: 'ammo-556x45',
  m9a3: 'ammo-9mm',
  'mcx-spear': 'ammo-68x51-fmj',
  'mp-133': 'buckshot',
  mp5: 'ammo-9mm',
  mp7: 'ammo-46x30',
  mpx: 'ammo-9mm',
  p226: 'ammo-9mm',
  p90: 'ammo-57x28',
  pkm: 'ammo-762x54r',
  python: 'ammo-357',
  r93: 'ammo-762-tcw',
  'rpk-16': 'ammo-545x39',
  'saiga-12': 'buckshot',
  'scar-h': 'ammo-762',
  sks: 'ammo-762x39',
  'sv-98': 'ammo-762x54r-hpbt',
  'svt-40': 'ammo-762x54r-hpbt',
  ump45: 'ammo-45acp',
  'uzi-pro': 'ammo-9mm',
  uzi: 'ammo-9mm',
  vss: 'ammo-9x39',
};
