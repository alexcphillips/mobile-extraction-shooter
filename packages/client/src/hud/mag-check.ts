import {
  createWeaponStats,
  heldWeapon,
  loadedAmmo,
  magLevel,
  roundOf,
  weaponStats,
  type Character,
  type ItemDb,
} from '@mes/shared';
import { levelColor } from '../ui/levels';

/** What a magazine check tells, by magLevel: never the count. */
export const MAG_LEVEL_TEXT = [
  'Empty',
  'Almost empty',
  'Less than half',
  'About half',
  'Nearly full',
  'Full',
] as const;

/** How long a finding stays up before it fades, in ms. */
const SHOW_MS = 3500;

const stats = createWeaponStats();

/**
 * A magazine check's finding (MC-1), under the ammo readout: the round's level tag and
 * name, then how full it is in words. It shows once when a check of the gun in hand
 * finishes (the gun's `checks` going up), then fades.
 */
export class MagCheckReadout {
  private readonly tag: HTMLElement;
  private readonly name: HTMLElement;
  private readonly level: HTMLElement;
  /** The gun in hand (slot and item) and its checks when last seen, so each shows once. */
  private gun = '';
  private checks = 0;
  private hideAt = 0;

  constructor(private readonly el: HTMLElement) {
    el.innerHTML =
      '<div class="mag-round"><i class="level-tag"></i><span></span></div><div class="mag-level"></div>';
    this.tag = el.querySelector<HTMLElement>('.level-tag')!;
    this.name = el.querySelector<HTMLElement>('.mag-round span')!;
    this.level = el.querySelector<HTMLElement>('.mag-level')!;
  }

  /** Call once per tick. */
  update(c: Character, items: ItemDb, now: number): void {
    const w = heldWeapon(c);
    const gun = w ? `${c.gear.hand} ${w.item}` : '';
    const checks = w?.checks ?? 0;
    if (gun !== this.gun) {
      // Another gun in hand: its old checks aren't news, and the last finding was another gun's.
      this.gun = gun;
      this.checks = checks;
      this.hide();
      return;
    }
    if (w && checks > this.checks) {
      this.checks = checks;
      this.show(
        w.loaded ? roundOf(items, w.loaded) : null,
        magLevel(w.mag, weaponStats(items, w, stats).magazine),
        now,
      );
    } else if (this.hideAt && now >= this.hideAt) this.hide();
  }

  private show(round: ReturnType<typeof roundOf>, level: number, now: number): void {
    if (round) {
      this.tag.textContent = String(round.level);
      this.tag.style.background = levelColor(round.level);
    }
    this.tag.hidden = !round;
    this.name.textContent = round?.name ?? '';
    this.level.textContent = MAG_LEVEL_TEXT[level] ?? '';
    this.el.classList.add('on');
    this.hideAt = now + SHOW_MS;
  }

  private hide(): void {
    this.hideAt = 0;
    this.el.classList.remove('on');
  }
}
