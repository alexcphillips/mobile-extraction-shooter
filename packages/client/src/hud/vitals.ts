import {
  chestArmor,
  HEALTH,
  ZONE_COUNT,
  LEFT_ARM,
  LEFT_LEG,
  RIGHT_ARM,
  RIGHT_LEG,
  isBleeding,
  stomachBlacked,
  isBroken,
  createWeaponStats,
  weaponStats,
  type Character,
  type ItemDb,
  heldWeapon,
  roundOf,
  loadedAmmo,
} from '@mes/shared';
import { levelColor } from '../ui/levels';

const HELMET_ICON =
  '<svg viewBox="0 0 24 24" width="22" height="22"><path fill="currentColor" d="M3 15a9 9 0 0 1 18 0v2H3z M2 17h20v2H2z"/></svg>';
const stats = createWeaponStats();

/**
 * A front-on body, one shape per zone in Health's order (head, chest, left arm, right arm,
 * left leg, right leg, stomach), facing you, so its left side is on your right. Colors only,
 * no HP (UI-11, the user's call): the numbers are in the raid screen. Shapes are matched to
 * zones by their order here, not their attributes.
 */
const BODY_ICON = `<svg viewBox="16 0 32 60" width="32" height="60">
  <circle data-zone="0" cx="32" cy="6" r="5"/>
  <rect data-zone="1" x="26" y="13" width="12" height="11.5" rx="1.5"/>
  <rect data-zone="2" x="39.5" y="13" width="4.5" height="19" rx="1.5"/>
  <rect data-zone="3" x="20" y="13" width="4.5" height="19" rx="1.5"/>
  <rect data-zone="4" x="32.5" y="33.5" width="5.5" height="26" rx="1.5"/>
  <rect data-zone="5" x="26" y="33.5" width="5.5" height="26" rx="1.5"/>
  <rect data-zone="6" x="26" y="25" width="12" height="7" rx="1.5"/>
</svg>`;

/** Zone colors by HP left: full, hurt, badly hurt, nearly gone, and 0 (broken, or dead). */
export const ZONE_COLORS = [
  'var(--zone-ok)',
  'var(--zone-hurt)',
  'var(--zone-bad)',
  'var(--zone-critical)',
  'var(--zone-gone)',
];

export function zoneColor(hp: number, max: number): number {
  if (hp <= 0) return 4;
  const f = hp / max;
  return f > 0.75 ? 0 : f > 0.5 ? 1 : f > 0.25 ? 2 : 3;
}

const VEST_ICON =
  '<svg viewBox="0 0 24 24" width="22" height="22"><path fill="currentColor" d="M7 2h3l2 3 2-3h3l2 4v15H5V6z"/></svg>';

/** How long the loaded round's name shows, in ms. */
const ROUND_MS = 2500;

function setHidden(el: HTMLElement, hidden: boolean): void {
  if (el.hidden !== hidden) el.hidden = hidden;
}

/**
 * The player's status, written straight to the DOM (never through React), by the raid HUD's
 * rule (docs/ui.md → Raid HUD): a body with each zone colored by its HP, bleeding zones
 * pulsing (no numbers and no total: the head or chest decides death), chips for broken limbs,
 * bleeding and a blacked stomach, and an icon for each armor worn (not its condition). Dimmed
 * while you're unhurt. The ammo readout never counts rounds (UI-11): it names the round
 * loaded for a moment when a gun comes to hand or finishes a reload, and shows the reload's
 * progress; how full the magazine is comes only from a magazine check. Also a red flash when
 * hurt. No crosshair or hit marker (the user's call, as in Tarkov).
 */
export class Vitals {
  private readonly root: HTMLElement;
  private readonly zones: SVGElement[];
  /** What each zone shows: its color index, plus 8 when bleeding. */
  private readonly zoneShown = Array<number>(ZONE_COUNT).fill(-1);
  private readonly chips: HTMLElement;
  private readonly helmet: HTMLElement;
  private readonly vest: HTMLElement;
  private readonly round: HTMLElement;
  private readonly reload: HTMLElement;
  private readonly reloadFill: HTMLElement;
  private chipKey = '';
  private fine: boolean | null = null;
  /** The gun in hand (slot, item and round loaded), and whether it was reloading, when last seen. */
  private gunHand: string | null = null;
  private gunItem = '';
  private gunRound = '';
  private wasReloading = false;
  /** When the round's name stops showing, in ms (performance.now), or 0 hidden. */
  private roundUntil = 0;

  constructor(
    vitals: HTMLElement,
    private readonly ammo: HTMLElement,
    private readonly hurt: HTMLElement,
    /** The faint pain edge while the stomach is blacked (PS-1). */
    private readonly pain?: HTMLElement,
  ) {
    this.root = vitals;
    vitals.innerHTML = `
      <div class="vitals-row">
        <span class="body">${BODY_ICON}</span>
        <div class="armor-icons">
          <span class="armor helmet">${HELMET_ICON}</span>
          <span class="armor vest">${VEST_ICON}</span>
        </div>
      </div>
      <div class="chips"></div>`;
    const q = (sel: string): HTMLElement => vitals.querySelector<HTMLElement>(sel)!;
    this.zones = [...vitals.querySelectorAll<SVGElement>('[data-zone]')];
    this.chips = q('.chips');
    this.helmet = q('.helmet');
    this.vest = q('.vest');
    ammo.innerHTML = '<span class="round"></span><div class="reload"><div></div></div>';
    this.round = ammo.querySelector<HTMLElement>('.round')!;
    this.reload = ammo.querySelector<HTMLElement>('.reload')!;
    this.reloadFill = this.reload.firstElementChild as HTMLElement;
  }

  /** Call once per tick. `now`: performance.now(), in ms. */
  update(c: Character, items: ItemDb, now: number): void {
    const h = c.health;
    let hurt = false;
    for (let zone = 0; zone < ZONE_COUNT; zone++) {
      const color = zoneColor(h.hp[zone]!, HEALTH.maxHp[zone]!);
      if (h.hp[zone]! < HEALTH.maxHp[zone]!) hurt = true;
      const shown = color + (h.bleeding[zone] ? 8 : 0);
      if (shown === this.zoneShown[zone]) continue;
      this.zoneShown[zone] = shown;
      const el = this.zones[zone]!;
      el.style.fill = ZONE_COLORS[color]!;
      el.classList.toggle('bleed', h.bleeding[zone]!);
    }

    // Chips change rarely, so rebuild them only when the set changes.
    const legs = (isBroken(h, LEFT_LEG) ? 1 : 0) + (isBroken(h, RIGHT_LEG) ? 1 : 0);
    const arms = (isBroken(h, LEFT_ARM) ? 1 : 0) + (isBroken(h, RIGHT_ARM) ? 1 : 0);
    const bleeding = isBleeding(h);
    const stomach = stomachBlacked(h);
    const key = `${legs}${arms}${bleeding ? 1 : 0}${stomach ? 1 : 0}`;
    if (key !== this.chipKey) {
      this.chipKey = key;
      const chips: string[] = [];
      if (bleeding) chips.push('<span class="chip bleed">Bleeding</span>');
      if (legs) chips.push(`<span class="chip">${legs === 2 ? 'Both legs' : 'Leg'} broken</span>`);
      if (arms) chips.push(`<span class="chip">${arms === 2 ? 'Both arms' : 'Arm'} broken</span>`);
      if (stomach) chips.push('<span class="chip">Stomach</span>');
      this.chips.innerHTML = chips.join('');
      this.pain?.classList.toggle('on', stomach);
    }
    // Faded back while nothing's wrong, so a hurt body stands out (UI-11).
    const fine = !hurt && key === '0000';
    if (fine !== this.fine) {
      this.fine = fine;
      this.root.classList.toggle('fine', fine);
    }

    setHidden(this.helmet, !c.gear.helmet);
    // Body armor, or an armored rig (2026-11-11).
    setHidden(this.vest, !chestArmor(items, c.gear));

    const w = heldWeapon(c);
    const id = w ? loadedAmmo(items, w) : '';
    const hand = w ? c.gear.hand : null;
    const item = w ? w.item : '';
    const reloading = !!w && w.reloading > 0;
    // The round's name, for a moment: a gun to hand (or another round in it), or a reload done.
    // Compared part by part, not as one key, so a tick allocates nothing.
    const changed = hand !== this.gunHand || item !== this.gunItem || id !== this.gunRound;
    if (changed || (this.wasReloading && !reloading)) {
      this.gunHand = hand;
      this.gunItem = item;
      this.gunRound = id;
      const def = w ? roundOf(items, id) : null;
      this.roundUntil = def ? now + ROUND_MS : 0;
      if (def) {
        this.round.textContent = def.name;
        this.round.style.borderColor = levelColor(def.level);
      }
    }
    this.wasReloading = reloading;
    if (this.roundUntil && now >= this.roundUntil) this.roundUntil = 0;
    setHidden(this.round, !this.roundUntil);
    setHidden(this.reload, !reloading);
    setHidden(this.ammo, !w || (!reloading && !this.roundUntil));
    if (w && reloading) {
      const done = 1 - w.reloading / weaponStats(items, w, stats).reloadTime;
      this.reloadFill.style.transform = `scaleX(${done})`;
    }
  }

  /** A red flash at the screen edges when you're hurt. */
  hurtFlash(): void {
    this.hurt.classList.remove('flash');
    // Restart the CSS animation.
    void this.hurt.offsetWidth;
    this.hurt.classList.add('flash');
  }
}
