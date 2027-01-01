import {
  SCREEN_ACTIONS,
  keyBindings,
  normalizeKeyCode,
  type Hand,
  type KeyAction,
} from '@mes/shared';
import type { Hud } from '../hud/hud';
import type { ControlId } from '../hud/layout';
import { settings } from '../settings';
import { CursorLock } from './cursor-lock';
import { AUTO_STEADY_MS, lookTouch, moveLookTouch, type LookTouch } from './look-touch';
import { PadDriver, type PadPicker } from './pad-driver';

const STICK_RADIUS = 60;
const LOOK_SPEED = 0.006; // radians per CSS pixel at sensitivity 1
/** Radians per pixel of captured mouse (or trackpad) movement, at mouse sensitivity 1. */
const MOUSE_LOOK_SPEED = 0.0025;
/** A captured mouse move bigger than this is a browser glitch (they happen on locking), not a flick. */
const MOUSE_JUMP = 400;
const PITCH_LIMIT = 1.4;
/**
 * A touch that misses a button by up to this many pixels presses it anyway, so a near-miss
 * doesn't start the move stick or a look drag (2026-11-11).
 */
const BUTTON_SLOP = 12;

/** Dragging this far straight up from where the thumb landed locks sprinting. #sprint-zone in styles/hud.css marks the spot. */
const LOCK_DISTANCE = 110;
/** A touch shorter and smaller than this is a tap (which unlocks sprinting). */
const TAP_MS = 250;
const TAP_SLOP = 12;
/** Holding the heal button this long opens the picker instead of using the default. */
const LONG_PRESS_MS = 400;
/**
 * With fire aims too (a setting), how long aim stays up after the fire button lifts, so
 * tap-firing doesn't zoom in and out on every shot.
 */
const FIRE_AIM_LINGER_MS = 500;
/** Hold-to-crouch's double-tap to prone: each tap this short, the second this soon. */
const DOUBLE_TAP_MS = 300;
/** A key typed into a text field, which the game's bindings leave alone. */
function isTyping(target: EventTarget | null): boolean {
  return target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement;
}

interface MoveTouch {
  id: number;
  originX: number;
  originY: number;
  downAt: number;
  /** Furthest the thumb got from where it landed, to tell taps from drags. */
  maxDist: number;
  /** Sprint was already locked when this touch began, so a tap on it unlocks. */
  startedLocked: boolean;
}

/**
 * Twin-stick touch input. A move stick floats where the left thumb lands; dragging on the
 * right half or on the fire button looks (the fire button only once the press is more than
 * a tap). Pushing the stick to its rim sprints, and
 * dragging it on up into the sprint zone locks sprinting, so the thumb can let go. Pulling
 * the stick back, tapping the left half, aiming, firing or crouching unlocks it. The lean
 * buttons, and Q and E, follow the lean setting: toggled (the default; a held button
 * needs a third thumb), a press leans that way, one on the same side straightens up, and
 * sprinting straightens up too; held, you lean while it's down.
 *
 * Desktop: the mouse is captured (see CursorLock): moving it looks. Keys and mouse buttons
 * are the player's bindings (settings `keys`, DEFAULT_KEYS for the rest; 2026-12-08), all
 * read alike: a mouse button is the code `Mouse<button>`. Prone is a toggle (crouch, jump
 * or sprinting gets up); sprint while aimed holds breath; heal and grenade pick when held;
 * the other sight works only while aimed. 7 and 8 are the debug actions, when unbound.
 * Mouse pointers never drive the touch stick; CSS hides the touch-only buttons.
 *
 * A controller (CP-1) is read once a frame by `pad` (input/pad-driver.ts), which presses
 * these same controls through `press`, so its toggles and long presses match touch's.
 */
export class Controls {
  /** Move input, -1..1 per axis; y is forward. */
  moveX = 0;
  moveY = 0;
  sprint = false;
  jump = false;
  crouch = false;
  prone = false;
  aim = false;
  /**
   * A gun is in hand, set by the game each tick: the knife and empty hands can't aim, so
   * every aim (a button, the mouse, Z, aim on lean) is ignored without one (2026-11-16).
   */
  canAim = true;
  fire = false;
  /** −1 leaning left, 1 right, 0 upright. */
  lean = 0;
  yaw = 0;
  pitch = 0;
  /** Presses, each true for the one tick after its button went down. */
  reload = false;
  /**
   * Check the magazine (MC-1): reload held for LONG_PRESS_MS, so reload itself goes on the
   * lift, as heal and grenade do. Any reload button: the touch one, R or □.
   */
  magCheck = false;
  private pressedMagCheck = false;
  /** Night vision on or off (GZ-5): N on a keyboard. Touch and pads: the helmet's details. */
  nightVision = false;
  private pressedNightVision = false;
  interact = false;
  /** The use button held down (a switch with a use time works while it's held). */
  interactHeld = false;
  private touchInteract = false;
  /** The bag button: opens the inventory. */
  bag = false;
  /** A hand slot's button: take it out. */
  draw: Hand | null = null;
  /** The heal button tapped: use what it shows (or stop using a med). */
  heal = false;
  /** The heal button held: pick which med. */
  healPick = false;
  /** The grenade button tapped: throw the one it shows. */
  throw = false;
  /** The grenade button held: pick which grenade. */
  throwPick = false;
  /** The breath button (BW-2): let a held breath go, or hold again. Shift, L3 or its button, while aimed. */
  breathe = false;
  /** The sight button: switch a two-sight optic's sight (V, D-pad up or its button, while aimed). */
  sight = false;
  /** The laser button: switch the gun's laser or flashlight (L, D-pad down or its button). */
  laser = false;
  /** A debug action (0 or 1), or -1. */
  debug = -1;
  /** Look speed multiplier from aim assist, set by the game while the crosshair is on an enemy. */
  assist = 1;
  /**
   * The same for looking up and down. The game leaves it at 1 during a burst, so assist never
   * slows pulling down against recoil (the user's call, 2026-11-08).
   */
  assistPitch = 1;
  /**
   * Rotational aim assist (pad only): how fast the target under the crosshair crosses the
   * view, times its share, in radians per second; set by the game each tick, applied by the
   * pad while steering (input/aim-follow.ts).
   */
  followYaw = 0;
  followPitch = 0;
  /** Look speed is divided by this, set by the game while looking through a scope. */
  zoom = 1;
  /**
   * Set by the game each tick: the gun in hand fires once per press, so the touch fire button
   * holds the view still until the thumb slides, however long the press. Otherwise it does so
   * only for a tap's length (input/look-touch.ts).
   */
  tapFire = false;
  /** Desktop mouse capture; the game frees the cursor while a screen needs it. */
  readonly cursor: CursorLock;
  /** The controller (CP-1). */
  readonly pad: PadDriver;
  /** △ tapped on a pad: take out the other primary (the game knows which you carry). */
  swapPrimary = false;
  /** Set by the game each tick: the use prompt shows, so the pad's □ uses rather than reloads. */
  canUse = false;
  /** Set by the game: a raid screen (the bag, a container) is open. */
  screenOpen = false;
  /**
   * Set by the game: a raid screen or the results is up, so the pad works the
   * menu cursor (CP-2) rather than playing.
   */
  uiOpen = false;
  /** Set by the game: the heal and grenade picker, which the pad steps through. */
  picker: PadPicker | null = null;
  /** The pad's move stick, and its sprint (L3), merged in update(). */
  padMoveX = 0;
  padMoveY = 0;
  padSprint = false;

  private sprintLocked = false;
  private move: MoveTouch | null = null;
  /** Pointers that turn the view (right-half drags and the fire button), by id. */
  private readonly look = new Map<number, LookTouch>();
  /** What to do when a pointer holding a button lifts. */
  private readonly releases = new Map<number, () => void>();
  private stickX = 0;
  private stickY = 0;
  private touchJump = false;
  /** Crouched by the button or C: toggled, or while held (the crouch setting). */
  private crouchOn = false;
  /** When the crouch button last lifted from a tap, for hold mode's double-tap to prone. */
  private crouchTapAt = -Infinity;
  /** Prone is a toggle on both: X, or holding the crouch button. */
  private proneOn = false;
  /** Last update's wish to crouch, go prone or lean, and to sprint, to tell which came last. */
  private crouchWanted = false;
  private sprintWanted = false;
  /** Crouched or leaned mid-sprint: sprint stays off until it's let go, or you stand up straight. */
  private sprintHeldOff = false;
  private touchAim = false;
  /**
   * The lean that was on when aim was let go (a weapon switch, or no gun): aim on lean
   * doesn't aim again until the lean changes, so a switch keeps the lean but not the aim.
   */
  private leanAimBlocked = 0;
  /** The lean from the buttons, or toggled with Q and E: −1, 0 or 1. */
  private leanOn = 0;
  private touchFire = false;
  /** The touch fire button is down with fire aims too on (the fireAim setting). */
  private touchFireAim = false;
  /**
   * Firing comes from the touch fire button with fire aims too on, so the game holds the
   * trigger until the gun is fully aimed (the user's call: no hip-spread first shots).
   */
  get fireWaitsForAim(): boolean {
    return this.touchFireAim && this.canAim;
  }
  /** With fire aims too, aim holds until this time (performance.now) after the fire button lifts. */
  private fireAimUntil = 0;
  /** The keys and mouse buttons of each action (keyBindings), kept in step with settings. */
  private bindings = keyBindings(settings.current);
  /** Which action each key or mouse button does (a key does at most one). */
  private actionOf = new Map<string, KeyAction>();
  /** Whether Ctrl or Cmd is bound, so closing the tab mid-raid (Ctrl+W) asks first. */
  private modifierBound = false;
  private pressedReload = false;
  private pressedInteract = false;
  private pressedBag = false;
  private pressedDraw: Hand | null = null;
  private pressedSwap = false;
  private pressedHeal = false;
  private pressedHealPick = false;
  private pressedThrow = false;
  private pressedThrowPick = false;
  private pressedBreathe = false;
  private pressedSight = false;
  private pressedLaser = false;
  private pressedDebug = -1;
  private readonly keys = new Set<string>();
  /** H or G while held: called with whether the release is a tap. */
  private readonly keyHolds = new Map<string, (tap?: boolean) => void>();

  constructor(
    private readonly target: HTMLElement,
    private readonly hud: Hud,
  ) {
    for (const [id, button] of hud.buttons) {
      button.addEventListener('pointerdown', (e) => this.onButton(id, button, e));
    }
    target.addEventListener('pointerdown', this.onDown);
    window.addEventListener('pointermove', this.onMove);
    window.addEventListener('pointerup', this.onUp);
    window.addEventListener('pointercancel', this.onUp);
    window.addEventListener('keydown', this.onKey);
    window.addEventListener('keyup', (e) => this.release(normalizeKeyCode(e.code)));
    window.addEventListener('blur', () => {
      this.keys.clear();
      // Let go without a tap: a key released while away never sends its keyup.
      for (const [code, release] of this.keyHolds) {
        this.keyHolds.delete(code);
        release(false);
      }
    });
    window.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mouseup', this.onMouseUp);
    window.addEventListener('mousemove', this.onMouseMove);
    target.addEventListener('contextmenu', (e) => e.preventDefault());
    this.cursor = new CursorLock(target, hud.settingsButton, (locked) => {
      if (!locked) for (const code of this.keys) if (code.startsWith('Mouse')) this.release(code);
    });
    // Ctrl+W closes the tab and the page can't stop it: with Ctrl bound (crouch, say) it
    // would end a raid mid-fight, so leaving the page asks first while playing.
    window.addEventListener('beforeunload', (e) => {
      if (this.modifierBound && this.cursor.locked) e.preventDefault();
    });
    this.rebind();
    this.pad = new PadDriver(this, hud.settingsButton);
    // Toggled aim would stay on with no way to turn it off once switched to hold.
    settings.subscribe((s) => {
      this.rebind();
      if (s.aim === 'hold' && this.touchAim) this.setTouchAim(false);
      if (s.lean === 'hold' && this.leanOn) this.setLean(0);
    });
  }

  /** Combine the stick, buttons and keys; call once per tick. */
  update(): void {
    this.jump = this.touchJump || this.held('jump');
    const holdAim = settings.current.aim === 'hold' && this.held('aim');
    const fireAim = this.touchFireAim || performance.now() < this.fireAimUntil;
    this.aim = this.canAim && (this.touchAim || holdAim || fireAim);
    this.fire = this.touchFire || this.held('fire');
    this.reload = this.pressedReload;
    this.magCheck = this.pressedMagCheck;
    this.pressedMagCheck = false;
    this.interact = this.pressedInteract;
    this.interactHeld = this.touchInteract || this.held('use');
    this.bag = this.pressedBag;
    this.draw = this.pressedDraw;
    this.swapPrimary = this.pressedSwap;
    this.heal = this.pressedHeal;
    this.healPick = this.pressedHealPick;
    this.throw = this.pressedThrow;
    this.throwPick = this.pressedThrowPick;
    this.breathe = this.pressedBreathe;
    this.sight = this.pressedSight;
    this.laser = this.pressedLaser;
    this.nightVision = this.pressedNightVision;
    this.debug = this.pressedDebug;
    this.pressedReload = this.pressedInteract = this.pressedBag = false;
    this.pressedHeal = this.pressedHealPick = false;
    this.pressedThrow = this.pressedThrowPick = false;
    this.pressedBreathe = false;
    this.pressedSight = false;
    this.pressedLaser = false;
    this.pressedNightVision = false;
    this.pressedDraw = null;
    this.pressedSwap = false;
    this.pressedDebug = -1;

    const kx = (this.held('right') ? 1 : 0) - (this.held('left') ? 1 : 0);
    const ky = (this.held('forward') ? 1 : 0) - (this.held('back') ? 1 : 0);
    if (kx !== 0 || ky !== 0) {
      const len = Math.hypot(kx, ky);
      this.moveX = kx / len;
      this.moveY = ky / len;
      this.sprint = this.held('sprint');
    } else if (this.padMoveX !== 0 || this.padMoveY !== 0) {
      // A partial push walks; L3 sprints (forwards only, as in the sim).
      this.moveX = this.padMoveX;
      this.moveY = this.padMoveY;
      this.sprint = this.padSprint && this.padMoveY > 0;
    } else if (this.sprintLocked) {
      // Locked: run forwards, steering with the stick if a thumb is on it.
      this.moveX = this.stickX;
      this.moveY = 1;
      this.sprint = true;
    } else {
      this.moveX = this.stickX;
      this.moveY = this.stickY;
      // Pushing the stick to the rim sprints (forwards only, as in the sim).
      this.sprint = this.stickY > 0 && Math.hypot(this.stickX, this.stickY) > 0.95;
    }
    const keyLean = (this.held('leanRight') ? 1 : 0) - (this.held('leanLeft') ? 1 : 0);
    const leanWanted = this.leanOn !== 0 || (settings.current.lean === 'hold' && keyLean !== 0);
    // Aim on lean (a setting): leaning aims for as long as it lasts, and so doesn't sprint.
    // Checked before sprinting, which would straighten up and drop the aim (2026-11-11).
    const leanNow = settings.current.lean === 'hold' ? keyLean || this.leanOn : this.leanOn;
    if (leanNow !== this.leanAimBlocked) this.leanAimBlocked = 0;
    if (settings.current.leanAim && leanWanted && this.canAim && this.leanAimBlocked === 0)
      this.aim = true;
    if (this.aim || this.fire) this.sprint = false;
    // Firing ends sprint lock, as aiming does.
    if (this.fire && this.sprintLocked) this.setSprintLock(false);
    // Whichever came last of sprinting and crouching (or leaning) wins (2026-11-10, the
    // user's call): starting to sprint stands you up straight; crouching, going prone or
    // leaning mid-sprint stops the sprint until sprint is let go or you stand straight again.
    const crouchWanted =
      this.crouchOn ||
      this.proneOn ||
      leanWanted ||
      (settings.current.crouch === 'hold' && this.held('crouch'));
    const sprintWanted = this.sprint && this.moveY > 0;
    if (crouchWanted && !this.crouchWanted && sprintWanted) this.sprintHeldOff = true;
    else if (sprintWanted && !this.sprintWanted) this.sprintHeldOff = false;
    if (!sprintWanted || !crouchWanted) this.sprintHeldOff = false;
    this.crouchWanted = crouchWanted;
    this.sprintWanted = sprintWanted;
    if (this.sprintHeldOff) this.sprint = false;
    // Sprinting turns the crouch and lean toggles off (the sim only sprints forwards).
    if (this.sprint && this.moveY > 0) {
      if (this.crouchOn) this.setCrouch(false);
      if (this.proneOn) this.setProne(false);
      if (this.leanOn) this.setLean(0);
    }
    this.crouch = this.crouchOn || (settings.current.crouch === 'hold' && this.held('crouch'));
    this.prone = this.proneOn;
    // Held: Q and E while down, else a button held. Toggled: what was last pressed.
    this.lean = settings.current.lean === 'hold' ? keyLean || this.leanOn : this.leanOn;
  }

  /** Ends sprint lock, for things outside the controls (letting go of a ladder). */
  unlockSprint(): void {
    this.setSprintLock(false);
  }

  /** Takes out a hand slot, as its key does. */
  drawHand(hand: Hand): void {
    this.pressedDraw = hand;
  }

  /** Takes out the other primary next tick (the pad's △). */
  pressSwap(): void {
    this.pressedSwap = true;
  }

  /** Call once a frame, before the ticks: reads the pad and turns the view with its stick. */
  frame(dtMs: number): void {
    this.pad.frame(dtMs);
  }

  /** Lets go of every touch and key, for pausing. Toggles (crouch, prone, toggled aim) stay. */
  reset(): void {
    this.pad.reset();
    this.move = null;
    this.stickX = this.stickY = 0;
    this.hud.stick.hidden = true;
    this.look.clear();
    for (const release of this.releases.values()) release();
    this.releases.clear();
    this.fireAimUntil = 0;
    // Letting go of the heal or grenade button isn't a tap when it's the game letting go.
    this.pressedHeal = this.pressedThrow = false;
    this.keys.clear();
    this.setSprintLock(false);
  }

  private onButton(id: ControlId, button: HTMLButtonElement, e: PointerEvent): void {
    e.preventDefault();
    button.setPointerCapture(e.pointerId);
    // The fire button also looks, so the thumb can track a target while shooting.
    // A tap's roll mustn't move the aim, so it's steady at first.
    if (id === 'fire') {
      const steadyUntil = this.tapFire ? Infinity : e.timeStamp + AUTO_STEADY_MS;
      this.look.set(e.pointerId, lookTouch(e.clientX, e.clientY, steadyUntil));
    }
    const release = this.press(id);
    // Fire aims too (a setting) is the touch button's alone: a pad aims with L2.
    if (id !== 'fire' || !settings.current.fireAim) {
      this.releases.set(e.pointerId, release);
      return;
    }
    this.touchFireAim = true;
    this.fireAimUntil = 0;
    this.releases.set(e.pointerId, () => {
      release();
      if (!this.touchFireAim) return; // Dropped meanwhile (a magazine check, a switch).
      this.touchFireAim = false;
      this.fireAimUntil = performance.now() + FIRE_AIM_LINGER_MS;
    });
  }

  /**
   * Presses a control, as its touch button does (the pad presses them too, CP-1). Returns
   * what to call when it's let go.
   */
  press(id: ControlId): () => void {
    const button = this.hud.button(id);
    let release = (): void => {};
    const held = (onRelease: () => void): void => {
      button.classList.add('active');
      release = () => {
        button.classList.remove('active');
        onRelease();
      };
    };
    switch (id) {
      case 'fire':
        this.touchFire = true;
        held(() => (this.touchFire = false));
        break;
      case 'aim':
        this.setSprintLock(false);
        if (settings.current.aim === 'toggle') {
          this.toggleAim();
        } else {
          this.straightenToAim();
          this.touchAim = true;
          held(() => (this.touchAim = false));
        }
        break;
      case 'jump':
        // Jumping from prone gets up instead.
        if (this.proneOn) this.setProne(false);
        else this.touchJump = true;
        held(() => (this.touchJump = false));
        break;
      case 'crouch': {
        // A tap crouches (or stands, or gets up from prone to a crouch) when it lifts;
        // holding it goes prone, or gets up from prone.
        this.setSprintLock(false);
        if (settings.current.crouch === 'hold') {
          // Hold: crouched while down. Prone can't be a long press here, so a quick
          // double-tap goes prone; from prone, a press gets up (crouched while held).
          const now = performance.now();
          if (this.proneOn) this.setProne(false);
          else if (now - this.crouchTapAt < DOUBLE_TAP_MS) {
            this.crouchTapAt = -Infinity;
            this.setProne(true);
            held(() => {});
            break;
          }
          this.setCrouch(true);
          held(() => {
            if (performance.now() - now < DOUBLE_TAP_MS) this.crouchTapAt = performance.now();
            if (!this.proneOn) this.setCrouch(false);
          });
          break;
        }
        let long = false;
        const timer = setTimeout(() => {
          long = true;
          this.setProne(!this.proneOn);
        }, LONG_PRESS_MS);
        held(() => {
          clearTimeout(timer);
          if (long) return;
          if (this.proneOn) {
            this.setProne(false);
            this.setCrouch(true);
          } else this.setCrouch(!this.crouchOn);
        });
        break;
      }
      case 'leanLeft':
      case 'leanRight': {
        // On the press, not the lift, so a peek is quick. Ends sprint lock, as crouch does.
        this.setSprintLock(false);
        const side = id === 'leanLeft' ? -1 : 1;
        if (settings.current.lean === 'toggle') {
          this.setLean(this.leanOn === side ? 0 : side);
          held(() => this.setLean(this.leanOn));
        } else {
          this.setLean(side);
          // Unless the other button took over meanwhile.
          held(() => this.setLean(this.leanOn === side ? 0 : this.leanOn));
        }
        break;
      }
      case 'reload': {
        // A tap reloads when it lifts; holding checks the magazine instead (MC-1).
        let checked = false;
        const timer = setTimeout(() => {
          checked = true;
          this.checkMag();
        }, LONG_PRESS_MS);
        held(() => {
          clearTimeout(timer);
          if (!checked) this.pressedReload = true;
        });
        break;
      }
      case 'interact':
        this.pressedInteract = true;
        this.touchInteract = true;
        held(() => (this.touchInteract = false));
        break;
      case 'bag':
        this.pressedBag = true;
        held(() => {});
        break;
      case 'breathe':
        this.pressedBreathe = true;
        held(() => {});
        break;
      case 'sight':
        this.pressedSight = true;
        held(() => {});
        break;
      case 'laser':
        this.pressedLaser = true;
        held(() => {});
        break;
      case 'grenade':
      case 'heal': {
        // A tap uses (or throws) the default when it lifts; holding opens the picker instead.
        const grenade = id === 'grenade';
        let picked = false;
        const timer = setTimeout(() => {
          picked = true;
          if (grenade) this.pressedThrowPick = true;
          else this.pressedHealPick = true;
        }, LONG_PRESS_MS);
        held(() => {
          clearTimeout(timer);
          if (picked) return;
          if (grenade) this.pressedThrow = true;
          else this.pressedHeal = true;
        });
        break;
      }
      default:
        this.pressedDraw = id;
        held(() => {});
    }
    return () => release();
  }

  /**
   * With aim on lean, aiming while leaning straightens up into a plain aim instead of
   * stacking a second aim on the lean (2026-11-11, the user's call).
   */
  private straightenToAim(): boolean {
    if (!this.canAim || !settings.current.leanAim || this.leanOn === 0) return false;
    this.setLean(0);
    return true;
  }

  /** A magazine check (MC-1): the gun comes down for it, so a toggled aim lets go. */
  private checkMag(): void {
    this.pressedMagCheck = true;
    this.dropAim();
  }

  /**
   * Lets go of a toggled aim (MG-2): packing magazines starts with the gun down, else a
   * toggled aim would stop it the moment the inventory closes. A weapon switch lets go too,
   * and stops aim on lean until the lean changes: the lean stays, the aim doesn't.
   */
  dropAim(): void {
    if (this.touchAim) this.setTouchAim(false);
    this.touchFireAim = false;
    this.fireAimUntil = 0;
    this.leanAimBlocked = this.lean;
  }

  private toggleAim(): void {
    if (!this.canAim) return;
    this.setTouchAim(this.straightenToAim() || !this.touchAim);
  }

  private setTouchAim(on: boolean): void {
    this.touchAim = on;
    this.hud.button('aim').classList.toggle('active', on);
  }

  private setCrouch(on: boolean): void {
    this.crouchOn = on;
    this.hud.button('crouch').classList.toggle('active', on);
  }

  /** Prone on turns the crouch toggle off, so getting up stands. */
  private setProne(on: boolean): void {
    this.proneOn = on;
    if (on) this.setCrouch(false);
    const button = this.hud.button('crouch');
    button.textContent = on ? 'prone' : 'crouch';
    button.classList.toggle('active', on || this.crouchOn);
  }

  /** Leans from a button or toggle; its button stays lit while it's on. */
  private setLean(side: number): void {
    this.leanOn = side;
    this.hud.button('leanLeft').classList.toggle('active', side < 0);
    this.hud.button('leanRight').classList.toggle('active', side > 0);
  }

  private setSprintLock(on: boolean): void {
    this.sprintLocked = on;
    this.hud.sprintZone.classList.toggle('active', on);
    this.hud.sprintLock.hidden = !on || this.move !== null;
  }

  /** Whether any key or mouse button of an action is down. */
  private held(action: KeyAction): boolean {
    for (const code of this.bindings[action]) if (this.keys.has(code)) return true;
    return false;
  }

  private rebind(): void {
    this.bindings = keyBindings(settings.current);
    this.actionOf.clear();
    this.modifierBound = false;
    for (const [action, codes] of Object.entries(this.bindings) as [KeyAction, string[]][]) {
      if (SCREEN_ACTIONS.has(action)) continue;
      for (const code of codes) {
        if (!this.actionOf.has(code)) this.actionOf.set(code, action);
        if (code === 'ControlLeft' || code === 'MetaLeft') this.modifierBound = true;
      }
    }
  }

  private readonly onKey = (e: KeyboardEvent): void => {
    const code = normalizeKeyCode(e.code);
    const action = this.actionOf.get(code);
    // Bound keys are the game's while playing (Tab always): not Ctrl+S saving the page.
    if (action && (this.cursor.locked || code === 'Tab') && !isTyping(e.target)) e.preventDefault();
    this.down(code, e.repeat);
  };

  /** A key or mouse button went down (`repeat`: the key's auto-repeat). */
  private down(code: string, repeat = false): void {
    this.keys.add(code);
    if (repeat) return;
    const action = this.actionOf.get(code);
    if (action) this.pressAction(action, code);
    else if (/^Digit[78]$/.test(code)) this.pressedDebug = Number(code.slice(5)) - 7;
  }

  private release(code: string): void {
    this.keys.delete(code);
    this.keyHolds.get(code)?.();
  }

  private pressAction(action: KeyAction, code: string): void {
    const s = settings.current;
    switch (action) {
      case 'reload':
        this.holdKey(
          code,
          () => (this.pressedReload = true),
          () => this.checkMag(),
        );
        break;
      // Sprint, which aiming stops, is the breath button while aimed (BW-2).
      case 'sprint':
        if (this.aim) this.pressedBreathe = true;
        break;
      // Heal and grenade as their touch buttons: a tap uses when it lifts, holding picks.
      case 'heal':
        this.holdKey(
          code,
          () => (this.pressedHeal = true),
          () => (this.pressedHealPick = true),
        );
        break;
      case 'grenade':
        this.holdKey(
          code,
          () => (this.pressedThrow = true),
          () => (this.pressedThrowPick = true),
        );
        break;
      case 'aim':
        if (s.aim === 'toggle') this.toggleAim();
        else this.straightenToAim();
        break;
      case 'use':
        this.pressedInteract = true;
        break;
      case 'leanLeft':
      case 'leanRight':
        if (s.lean === 'toggle') {
          const side = action === 'leanLeft' ? -1 : 1;
          this.setLean(this.leanOn === side ? 0 : side);
        }
        break;
      case 'prone':
        this.setProne(!this.proneOn);
        break;
      case 'crouch':
        // As the touch button's tap: from prone it gets up to a crouch.
        if (s.crouch === 'toggle') {
          if (this.proneOn) {
            this.setProne(false);
            this.setCrouch(true);
          } else this.setCrouch(!this.crouchOn);
        } else if (this.proneOn) this.setProne(false);
        break;
      case 'jump':
        if (this.proneOn) this.setProne(false);
        break;
      case 'nightVision':
        this.pressedNightVision = true;
        break;
      case 'sight':
        if (this.aim) this.pressedSight = true;
        break;
      case 'laser':
        this.pressedLaser = true;
        break;
      case 'bag':
        this.pressedBag = true;
        break;
      case 'primary1':
      case 'primary2':
      case 'sidearm':
      case 'knife':
        this.pressedDraw = action; // The hand slots share the actions' names.
        break;
      // Held ones, read in update.
      case 'forward':
      case 'back':
      case 'left':
      case 'right':
      case 'fire':
      case 'rotate':
        break;
    }
  }

  private holdKey(code: string, tap: () => void, hold: () => void): void {
    let held = false;
    const timer = setTimeout(() => {
      held = true;
      hold();
    }, LONG_PRESS_MS);
    this.keyHolds.set(code, (isTap = true) => {
      this.keyHolds.delete(code);
      clearTimeout(timer);
      if (!held && isTap) tap();
    });
  }

  /** A debug action from an on-screen button, as if its key was pressed. */
  pressDebug(i: number): void {
    this.pressedDebug = i;
  }

  /**
   * The closest shown button whose edge is within BUTTON_SLOP of a touch that missed every
   * button, so a near-miss presses it instead of starting the stick or a look drag.
   */
  private nearButton(x: number, y: number): [ControlId, HTMLButtonElement] | null {
    if (this.hud.container.classList.contains('editing')) return null;
    let best: [ControlId, HTMLButtonElement] | null = null;
    let bestGap = BUTTON_SLOP;
    for (const entry of this.hud.buttons) {
      const r = entry[1].getBoundingClientRect();
      if (r.width === 0) continue; // hidden (display: none)
      const gap = Math.hypot(x - (r.left + r.width / 2), y - (r.top + r.height / 2)) - r.width / 2;
      if (gap <= bestGap) {
        bestGap = gap;
        best = entry;
      }
    }
    return best;
  }

  private readonly onDown = (e: PointerEvent): void => {
    // The mouse looks and shoots through the captured cursor instead.
    if (e.pointerType === 'mouse') return;
    const near = this.nearButton(e.clientX, e.clientY);
    if (near) {
      this.onButton(near[0], near[1], e);
      return;
    }
    if (e.clientX < window.innerWidth / 2 && !this.move) {
      this.move = {
        id: e.pointerId,
        originX: e.clientX,
        originY: e.clientY,
        downAt: e.timeStamp,
        maxDist: 0,
        startedLocked: this.sprintLocked,
      };
      this.hud.stick.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
      this.hud.knob.style.transform = 'translate(0px, 0px)';
      this.hud.stick.hidden = false;
      this.hud.sprintLock.hidden = true;
    } else if (e.clientX >= window.innerWidth / 2) {
      this.look.set(e.pointerId, lookTouch(e.clientX, e.clientY));
    } else return;
    (e.target as Element).setPointerCapture(e.pointerId);
  };

  private readonly onMove = (e: PointerEvent): void => {
    const m = this.move;
    if (m && e.pointerId === m.id) {
      const rawX = e.clientX - m.originX;
      const rawY = e.clientY - m.originY;
      const len = Math.hypot(rawX, rawY);
      m.maxDist = Math.max(m.maxDist, len);
      const k = len > STICK_RADIUS ? STICK_RADIUS / len : 1;
      this.stickX = (rawX * k) / STICK_RADIUS;
      this.stickY = (-rawY * k) / STICK_RADIUS;
      this.hud.knob.style.transform = `translate(${rawX * k}px, ${rawY * k}px)`;
      if (this.sprintLocked) {
        if (this.stickY < -0.5) this.setSprintLock(false);
      } else if (-rawY > LOCK_DISTANCE && Math.abs(rawX) < -rawY * 0.6) {
        this.setSprintLock(true);
      }
      return;
    }
    const look = this.look.get(e.pointerId);
    if (!look) return;
    moveLookTouch(look, e.clientX, e.clientY, e.timeStamp);
    this.turn(look.dx, look.dy, LOOK_SPEED * settings.current.lookSensitivity);
  };

  /** Turns the view with the target for `dt` seconds (rotational aim assist). */
  follow(dt: number): void {
    this.yaw += this.followYaw * dt;
    this.pitch += this.followPitch * dt;
    this.pitch = Math.max(-PITCH_LIMIT, Math.min(PITCH_LIMIT, this.pitch));
  }

  /**
   * Turns the view by a pointer's movement in CSS pixels, at `base` radians per pixel (or by
   * a pad's stick: its rate times the frame's seconds, at `base` radians per second).
   */
  turn(dx: number, dy: number, base: number): void {
    const s = settings.current;
    const speed = (base * (this.aim ? s.aimSensitivity : 1)) / this.zoom;
    this.yaw -= dx * speed * this.assist;
    this.pitch -= dy * speed * this.assistPitch * (s.invertY ? -1 : 1);
    this.pitch = Math.max(-PITCH_LIMIT, Math.min(PITCH_LIMIT, this.pitch));
  }

  private readonly onMouseDown = (e: MouseEvent): void => {
    // The click that takes the mouse back after a screen closed fires or aims too.
    if (!this.cursor.locked && !(this.cursor.resuming && e.target === this.target)) return;
    e.preventDefault();
    this.down(`Mouse${e.button}`);
  };

  private readonly onMouseUp = (e: MouseEvent): void => {
    const code = `Mouse${e.button}`;
    if (!this.keys.has(code)) return;
    // The side buttons' back and forward happen on release.
    e.preventDefault();
    this.release(code);
  };

  private readonly onMouseMove = (e: MouseEvent): void => {
    if (!this.cursor.locked) return;
    if (Math.abs(e.movementX) > MOUSE_JUMP || Math.abs(e.movementY) > MOUSE_JUMP) return;
    this.turn(e.movementX, e.movementY, MOUSE_LOOK_SPEED * settings.current.mouseSensitivity);
  };

  private readonly onUp = (e: PointerEvent): void => {
    const m = this.move;
    if (m && e.pointerId === m.id) {
      this.move = null;
      this.stickX = this.stickY = 0;
      this.hud.stick.hidden = true;
      const tap = e.timeStamp - m.downAt < TAP_MS && m.maxDist < TAP_SLOP;
      this.setSprintLock(this.sprintLocked && !(tap && m.startedLocked));
    }
    this.look.delete(e.pointerId);
    const release = this.releases.get(e.pointerId);
    if (release) {
      this.releases.delete(e.pointerId);
      release();
    }
  };
}
