import { createItem, gearItems, newProfile, TICK_RATE } from '@mes/shared';
import { loadItems, loadRaid, loadStartingKit } from '../content';
import { showResults, type RaidResult } from './results';

/**
 * Dev only (`?victory`): the victory screen with made-up results, to check its layout without
 * playing a raid out (npm run look -- --base "http://localhost:5180/?victory").
 */
export function previewVictory(container: HTMLElement): void {
  // Over the main menu, which a real raid has taken down.
  container.style.zIndex = '50';
  const items = loadItems();
  const found = (id: string, count = 1) => ({ ...createItem(items, id), count });
  const kept = [
    found('graphics-card', 2),
    found('gold-bar'),
    found('gold-watch'),
    found('cash', 48000),
    found('malachite-money-frog'),
  ];
  const killList = ['Scav', 'Scav', 'PMC', 'Scav', 'Mill guard', 'Foreman'].map((name, i) => ({
    name,
    tick: (90 + i * 75) * TICK_RATE,
  }));
  showResults(
    container,
    {
      how: 'extracted',
      detail: 'at North gate',
      seconds: 1234,
      kills: killList.length,
      killList: killList.reverse(),
      map: loadRaid('calder').name,
      place: 'North gate',
      kept,
      lost: [],
      quests: [],
      keptAll: true,
      xp: {
        kills: 900,
        headshots: 150,
        searching: 240,
        base: 1290,
        multiplier: 1.3,
        runThrough: false,
        total: 1677,
        before: 3200,
      },
    },
    items,
    () => location.reload(),
  );
}

/**
 * Dev only (`?defeat`): the defeat screen with a made-up last fight against two enemies
 * (npm run look -- --path "/?defeat"); `?defeat=bleed` and `?defeat=fall` for a death with no
 * enemy's hit in it.
 */
export function previewDefeat(container: HTMLElement): void {
  container.style.zIndex = '50';
  const items = loadItems();
  const profile = newProfile(items, loadStartingKit('new-player'));
  const found = (id: string, count = 1) => ({ ...createItem(items, id), count });
  const t = (s: number): number => s * TICK_RATE;
  const hit = (
    s: number,
    name: string,
    dealt: boolean,
    zones: string[],
    damage: number,
    wear: number,
    distance: number,
    more: object = {},
  ) => ({
    tick: t(s),
    other: name === 'PMC' ? 7 : 9,
    name,
    dealt,
    cause: 'shot' as const,
    zones,
    hits: 1,
    damage,
    absorbed: wear * 8,
    wear,
    distance,
    ...more,
  });
  const combat: NonNullable<RaidResult['combat']> = [
    hit(611, 'PMC', false, ['stomach'], 69, 0, 38, {
      killing: true,
      spill: { from: 'stomach', to: 'head' },
      weapon: 'm416',
      ammo: 'ammo-556x45',
    }),
    hit(610, 'PMC', false, ['chest'], 18, 4.8, 38),
    hit(609, 'PMC', true, ['left arm'], 31, 0, 38),
    hit(606, 'Scav', true, ['chest', 'right leg'], 64, 0, 12, { hits: 3 }),
    hit(604, 'Scav', false, ['left leg'], 22, 0, 12),
    hit(603, 'Scav', true, ['head'], 40, 12.6, 12),
  ];
  const own = new URLSearchParams(location.search).get('defeat');
  if (own === 'bleed' || own === 'fall') {
    const bled = own === 'bleed';
    const from = bled ? 'left leg' : 'right leg';
    combat[0] = {
      ...hit(611, bled ? 'Bleeding' : 'Fall', false, [from], bled ? 14 : 52, 0, 0),
      other: 0,
      cause: own,
      killing: true,
      spill: { from, to: 'head' },
    };
  }
  const killedBy = own === 'bleed' ? 'Bled out' : own === 'fall' ? 'From a fall' : 'PMC';
  showResults(
    container,
    {
      how: 'killed',
      detail: killedBy,
      killedBy,
      seconds: 611,
      kills: 2,
      killList: [
        { name: 'Scav', tick: t(420) },
        { name: 'Scav', tick: t(188) },
      ],
      map: loadRaid('calder').name,
      kept: [found('gold-watch'), found('cash', 12000)],
      // Everything the new player's kit carries in, which a death leaves behind.
      lost: gearItems(profile.gear),
      quests: [{ quest: 'Street sweep', text: 'Kill 3 Scavs on Calder' }],
      combat,
      keptAll: false,
      xp: {
        kills: 300,
        headshots: 50,
        searching: 60,
        base: 410,
        multiplier: 1,
        runThrough: false,
        total: 410,
        before: 3200,
      },
    },
    items,
    () => location.reload(),
  );
}
