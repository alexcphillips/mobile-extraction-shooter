import {
  sightsOf,
  hasLaser,
  hasLight,
  throwable,
  QUICK_GRIDS,
  carriedGrenade,
  carriedGrenades,
  carriedGrid,
  grenadeDef,
  grenadeEffect,
  heldWeapon,
  itemDef,
  quickChoices,
  timeToUse,
  type Character,
  type Hand,
  type ItemDb,
  type MedRef,
} from '@mes/shared';
import { BodyPicker, choiceName } from './body-picker';
import type { Hud } from './hud';
import type { ControlId } from './layout';

const svg = (path: string): string =>
  `<svg viewBox="0 0 24 24" width="26" height="26"><path fill="currentColor" d="${path}"/></svg>`;
const RIFLE = svg('M1 9h14V8h3v1h5v2h-5l-1 1H9l-1 4H5l1-4H4l-2 2H1z');
const PISTOL = svg('M4 8h16v3h-8l-1 5H7l1-5H4z');
const KNIFE = svg('M2 14l2-2h7l11-3-2 3-7 2H4z');
const GRENADE = svg('M10 2h5v2h-1v2.1a7 7 0 1 1-4 0V4h-1zm6 1l4 3-1 1-4-3z');

const HANDS: readonly Hand[] = ['primary1', 'primary2', 'sidearm', 'knife'];
/** What takes each one out on a pad (CP-3), shown in place of 1–4 in gamepad mode. */
const PAD_HANDS = ['△', '△', 'hold △', 'R3'];

/** A picker entry: its name, a line under it, and what picking it does. */
type PickerEntry = [name: string, detail: string, pick: () => void];

/** What a grenade does, for the picker. */
function grenadeDoes(items: ItemDb, id: string): string {
  const def = grenadeDef(items, id);
  switch (grenadeEffect(def)) {
    case 'frag':
      return `blast, ${def.radius} m`;
    case 'smoke':
      return `smoke for ${def.smokeTime ?? 0} s`;
  }
}

/**
 * The hand-slot buttons and the heal button, written straight to the DOM like the rest of
 * the HUD. Each slot shows what's in it, dimmed when empty and outlined when in hand. The
 * heal button shows the med a tap would use (grayed out when nothing helps), and a ring
 * fills while one is being used. A long press opens the body picker (BodyPicker): choose
 * the zone, and the med for it. The fire button says "knife" with the knife out; aim and reload dim without
 * a gun. The grenade button shows the kind a tap throws and how many of it are carried,
 * dimmed with none; a long press picks the kind (2026-10-31). The breath button shows only while aimed (BW-2),
 * saying what a tap does: breathe out while holding, hold while breathing.
 */
export class HandsHud {
  private readonly slotKeys = HANDS.map(() => '');
  private readonly ring: SVGCircleElement;
  private readonly healName: HTMLElement;
  private readonly picker: HTMLElement;
  private readonly body: BodyPicker;
  /** What each picker entry does, and the one a pad has highlighted (CP-1). */
  private picks: (() => void)[] = [];
  private highlight = 0;
  private best: MedRef | null = null;
  private healKey = '';
  private fireKey = '';
  private grenadeKey = '';
  private readonly grenadeCount: HTMLElement;
  private readonly grenadeName: HTMLElement;
  /** The kind of grenade picked, by item id; null throws the first carried. */
  private grenadePick: string | null = null;
  /** The kind a tap throws: the one picked while any are carried, else the first. */
  private grenadeNext: string | null = null;
  /** The breath button's look: '' hidden, else the label it shows. */
  private breathKey = '';
  /** The sight button's look: '' hidden, else the sight a tap goes to. */
  private sightKey = '';
  /** The laser button's label and whether it's lit; '' hidden (nothing on the gun to switch). */
  private laserKey = 'none';
  private ticks = 0;

  constructor(
    private readonly hud: Hud,
    private readonly onPick: (ref: MedRef) => void,
    /** Told the name of a grenade picked, to say so on screen as well. */
    private readonly onGrenadePick: (name: string) => void,
  ) {
    const heal = hud.button('heal');
    heal.innerHTML =
      '<svg class="ring" viewBox="0 0 36 36"><circle cx="18" cy="18" r="16.5" pathLength="1"/></svg>' +
      `${svg('M9 3h6v6h6v6h-6v6H9v-6H3V9h6z')}<span class="heal-name"></span>`;
    this.ring = heal.querySelector('circle')!;
    this.healName = heal.querySelector('.heal-name')!;
    const grenade = hud.button('grenade');
    grenade.innerHTML = `<span class="slot-num"></span>${GRENADE}<span class="heal-name"></span>`;
    this.grenadeCount = grenade.querySelector('.slot-num')!;
    this.grenadeName = grenade.querySelector('.heal-name')!;
    hud.button('breathe').classList.add('unaimed');
    hud.button('sight').classList.add('unaimed');
    hud.button('laser').classList.add('unarmed');
    hud.button('reload').innerHTML = '<span>reload</span>';
    this.picker = document.createElement('div');
    this.picker.className = 'heal-picker';
    this.picker.hidden = true;
    hud.container.append(this.picker);
    this.body = new BodyPicker(hud.container, onPick);
    // A tap anywhere else closes the picker.
    window.addEventListener(
      'pointerdown',
      (e) => {
        if (!this.picker.contains(e.target as Node)) this.hidePicker();
        if (!this.body.el.contains(e.target as Node)) this.body.hide();
      },
      true,
    );
  }

  get pickerOpen(): boolean {
    return !this.picker.hidden || this.body.open;
  }

  /** Which picker is open, for those watching (net/raid-ui.ts): the body's, or the grenades'. */
  get pickerKind(): 'heal' | 'grenade' | null {
    return this.body.open ? 'heal' : this.picker.hidden ? null : 'grenade';
  }

  /** Shuts whichever picker is open. */
  closePickers(): void {
    this.hidePicker();
    this.body.hide();
  }

  /** The med a tap on the heal button uses, or null when nothing would help. */
  get choice(): MedRef | null {
    return this.best;
  }

  /** The grenade a tap on the grenade button throws, by item id, or null for any. */
  get grenadeChoice(): string | null {
    return this.grenadeNext;
  }

  /** Call once per tick. Works out the heal and grenade buttons' choices about 10 times a second. */
  update(c: Character, items: ItemDb): void {
    const g = c.gear;
    HANDS.forEach((hand, i) => {
      const it = hand === 'knife' ? null : g[hand];
      const has = hand === 'knife' || !!it;
      const key = `${it?.item ?? ''} ${g.hand === hand}`;
      if (key === this.slotKeys[i]) return;
      this.slotKeys[i] = key;
      const b = this.hud.button(hand);
      const def = it ? itemDef(items, it.item) : null;
      const icon =
        hand === 'knife'
          ? KNIFE
          : !def
            ? ''
            : def.type === 'weapon' && def.hold === 'pistol'
              ? PISTOL
              : RIFLE;
      b.innerHTML = `<span class="slot-num" data-pad="${PAD_HANDS[i]}">${i + 1}</span>${icon}`;
      b.classList.toggle('idle', !has);
      b.classList.toggle('in-hand', has && g.hand === hand);
    });

    if (this.ticks++ % 3 === 0 || c.using) {
      this.best = c.health.dead ? null : (quickChoices(c, items)[0] ?? null);
    }
    if (this.body.open && this.ticks % 6 === 0) {
      if (c.health.dead) this.body.hide();
      else this.body.refresh(c, items);
    }
    // The kind of grenade a tap throws and how many of it are carried, dimmed with none.
    if (this.ticks % 3 === 1) {
      const picked = this.grenadePick && carriedGrenades(c, items, this.grenadePick) > 0;
      const ref = picked ? null : carriedGrenade(c, items);
      this.grenadeNext = picked
        ? this.grenadePick
        : ref
          ? carriedGrid(c.gear, ref.grid)!.items[ref.index]!.item.item
          : null;
      const n = this.grenadeNext ? carriedGrenades(c, items, this.grenadeNext) : 0;
      const name = this.grenadeNext ? grenadeEffect(grenadeDef(items, this.grenadeNext)) : '';
      const key = `${name} ${n}`;
      if (key !== this.grenadeKey) {
        this.grenadeKey = key;
        this.grenadeCount.textContent = n ? String(n) : '';
        this.grenadeName.textContent = name;
        this.hud.button('grenade').classList.toggle('idle', n === 0);
      }
    }
    const aimed = !c.health.dead && c.aim >= 0.5;
    const breathKey = !aimed ? '' : c.breathOut ? 'hold' : 'breathe';
    if (breathKey !== this.breathKey) {
      this.breathKey = breathKey;
      const b = this.hud.button('breathe');
      b.classList.toggle('unaimed', !aimed);
      if (aimed) b.textContent = breathKey;
    }
    // The sight button: while aimed with a gun that has more than one sight, saying which a
    // tap goes to next.
    const held = aimed ? heldWeapon(c) : null;
    const sights = held ? sightsOf(held, items) : [];
    const next = sights.length > 1 ? sights[((held!.sight ?? 0) + 1) % sights.length]! : null;
    const sightKey = !next
      ? ''
      : !next.look
        ? 'irons'
        : next.look.zoom > 1
          ? `${next.look.zoom}×`
          : 'dot';
    if (sightKey !== this.sightKey) {
      this.sightKey = sightKey;
      const b = this.hud.button('sight');
      b.classList.toggle('unaimed', !sightKey);
      if (sightKey) b.textContent = sightKey;
    }
    // The laser button: with a laser or a flashlight on the gun in hand, lit while one's on.
    // With both it says which are.
    const inHand = c.health.dead ? null : heldWeapon(c);
    const laser = !!inHand && hasLaser(inHand, items);
    const light = !!inHand && hasLight(inHand, items);
    const laserOn = laser && !inHand!.laserOff;
    const lightOn = light && !!inHand!.lightOn;
    const both = laser && light && laserOn === lightOn;
    const laserName = both ? (laserOn ? 'both' : 'off') : lightOn || !laser ? 'light' : 'laser';
    const laserKey = !laser && !light ? '' : `${laserName}${laserOn || lightOn ? '+' : ''}`;
    if (laserKey !== this.laserKey) {
      this.laserKey = laserKey;
      const b = this.hud.button('laser');
      b.classList.toggle('unarmed', !laserKey);
      b.classList.toggle('active', laserKey.endsWith('+'));
      if (laserKey) b.textContent = laserName;
    }
    const name = c.using
      ? itemDef(items, c.using.item).name
      : this.best
        ? choiceName(items, this.best)
        : '';
    const healKey = `${name} ${!!c.using} ${!this.best && !c.using}`;
    if (healKey !== this.healKey) {
      this.healKey = healKey;
      this.healName.textContent = name.toLowerCase();
      const heal = this.hud.button('heal');
      heal.classList.toggle('idle', !this.best && !c.using);
      heal.classList.toggle('using', !!c.using);
    }
    if (c.using) {
      const done = 1 - c.using.left / timeToUse(items, c.using.item);
      this.ring.style.strokeDashoffset = String(1 - done);
    }

    const gun = !!heldWeapon(c);
    const knife = g.hand === 'knife';
    const fireKey = `${gun} ${knife}`;
    if (fireKey !== this.fireKey) {
      this.fireKey = fireKey;
      this.hud.button('fire').textContent = knife ? 'knife' : 'fire';
      // The knife and empty hands can't aim, so the aim button goes (2026-11-16).
      this.hud.button('aim').classList.toggle('unarmed', !gun);
      this.hud.button('reload').classList.toggle('idle', !gun);
    }
  }

  /** Opens the body picker over the heal button (the screen's middle when it's hidden). */
  showPicker(c: Character, items: ItemDb): void {
    this.hidePicker();
    const at = this.hud.button('heal').getBoundingClientRect();
    const shown = at.width > 0;
    this.body.show(
      c,
      items,
      shown ? at.left + at.width / 2 : window.innerWidth / 2,
      window.innerHeight - (shown ? at.top : window.innerHeight / 2) + 8,
    );
  }

  /** Opens the picker over the grenade button: each kind of grenade in reach, and how many. */
  showGrenadePicker(c: Character, items: ItemDb): void {
    const counts = new Map<string, number>();
    for (let g = 0; g < QUICK_GRIDS; g++) {
      for (const gi of carriedGrid(c.gear, g)?.items ?? []) {
        const id = gi.item.item;
        if (throwable(items, id)) counts.set(id, (counts.get(id) ?? 0) + 1);
      }
    }
    this.openPicker(
      'grenade',
      [...counts].map(([id, n]): PickerEntry => {
        const name = grenadeDef(items, id).name;
        return [
          name,
          `${grenadeDoes(items, id)} · ${n} carried`,
          () => {
            this.grenadePick = id;
            // Shown straight away, not at the next refresh.
            this.grenadeNext = id;
            this.grenadeKey = '';
            this.onGrenadePick(name);
          },
        ];
      }),
    );
  }

  /**
   * Opens the picker over a button with these entries; none closes it. Over the middle of
   * the screen when the button is hidden.
   */
  private openPicker(anchor: ControlId, entries: PickerEntry[]): void {
    this.picker.replaceChildren();
    this.picks = entries.map((e) => e[2]);
    this.highlight = 0;
    if (!entries.length) {
      this.hidePicker();
      return;
    }
    for (const [name, detail, pick] of entries) {
      const b = document.createElement('button');
      b.innerHTML = `<b>${name}</b><span>${detail}</span>`;
      b.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.hidePicker();
        pick();
      });
      this.picker.append(b);
    }
    this.showHighlight();
    const at = this.hud.button(anchor).getBoundingClientRect();
    const shown = at.width > 0;
    this.picker.style.left = `${shown ? at.left + at.width / 2 : window.innerWidth / 2}px`;
    this.picker.style.bottom = `${window.innerHeight - (shown ? at.top : window.innerHeight / 2) + 8}px`;
    this.picker.hidden = false;
    // Kept on screen: a long list over a button high up would run off the top.
    const top = this.picker.getBoundingClientRect().top;
    if (top < 8) this.picker.style.bottom = `${parseFloat(this.picker.style.bottom) + top - 8}px`;
  }

  hidePicker(): void {
    this.picker.hidden = true;
  }

  /** A pad moves the picker's highlight (−1 up, 1 down), stopping at the ends. */
  stepPick(by: number): void {
    if (this.body.open) return this.body.step(by);
    if (!this.picks.length) return;
    this.highlight = Math.max(0, Math.min(this.picks.length - 1, this.highlight + by));
    this.showHighlight();
  }

  /** A pad moves sideways in the picker: the body picker's meds for the highlighted zone. */
  stepPickSide(by: number): void {
    if (this.body.open) this.body.stepAlt(by);
  }

  /** A pad picks the highlighted entry. */
  choosePick(): void {
    if (this.body.open) return this.body.choose();
    const pick = this.picks[this.highlight];
    this.hidePicker();
    pick?.();
  }

  private showHighlight(): void {
    const buttons = this.picker.children;
    for (let i = 0; i < buttons.length; i++) {
      buttons[i]!.classList.toggle('highlight', i === this.highlight);
    }
  }
}
