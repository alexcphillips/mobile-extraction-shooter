import { keyBindings, normalizeKeyCode } from '@mes/shared';
import { settings } from '../settings';
import { IS_MAC, keyLabel } from './key-labels';

type Press = Pick<
  PointerEvent,
  'pointerType' | 'button' | 'shiftKey' | 'ctrlKey' | 'altKey' | 'metaKey'
>;

/**
 * Whether a mouse press is a quick drop, with these keys bound to it: a mouse button alone,
 * or a left click with a key held. Modifiers are read off the press itself, so one whose
 * keyup went missing never sticks; any other key is looked up in `held`.
 */
export function quickDropPress(
  codes: readonly string[],
  e: Press,
  held: ReadonlySet<string>,
  mac: boolean,
): boolean {
  if (e.pointerType !== 'mouse') return false;
  return codes.some((code) => {
    // Never a plain left click: it selects and drags.
    if (code.startsWith('Mouse')) return code === `Mouse${e.button}` && e.button !== 0;
    if (e.button !== 0) return false;
    if (code === 'Mod') return mac ? e.metaKey : e.ctrlKey;
    if (code === 'MetaLeft') return e.metaKey;
    if (code === 'ControlLeft') return e.ctrlKey;
    if (code === 'AltLeft') return e.altKey;
    if (code === 'ShiftLeft') return e.shiftKey;
    return held.has(code);
  });
}

/** The ordinary keys held down. */
const held = new Set<string>();

if (typeof window !== 'undefined') {
  window.addEventListener(
    'keydown',
    (e) => {
      if (!e.repeat) held.add(normalizeKeyCode(e.code));
    },
    true,
  );
  window.addEventListener(
    'keyup',
    (e) => {
      const code = normalizeKeyCode(e.code);
      held.delete(code);
      // A Mac sends no keyup for a key let go while Cmd is down.
      if (code === 'MetaLeft') held.clear();
    },
    true,
  );
  window.addEventListener('blur', () => held.clear());
}

/** Whether a press on an item is a quick drop, as the player has it bound. */
export function isQuickDrop(e: PointerEvent): boolean {
  return quickDropPress(keyBindings(settings.current).quickDrop, e, held, IS_MAC);
}

/**
 * Eats the menu the press may also bring (a right-click, or Ctrl+click on a Mac), which
 * would open the details of an item that's gone. Lets go once the button is released.
 */
export function swallowMenu(): void {
  const swallow = (e: Event): void => {
    e.preventDefault();
    e.stopPropagation();
  };
  const done = (): void => {
    window.removeEventListener('pointerup', done, true);
    window.removeEventListener('pointercancel', done, true);
    // Windows opens the menu after the button comes up.
    setTimeout(() => window.removeEventListener('contextmenu', swallow, true));
  };
  window.addEventListener('contextmenu', swallow, true);
  window.addEventListener('pointerup', done, true);
  window.addEventListener('pointercancel', done, true);
}

/** How to quick drop, for the help ("Cmd+click"); null when it's unbound. */
export function quickDropText(): string | null {
  const codes = keyBindings(settings.current).quickDrop;
  if (!codes.length) return null;
  return codes
    .map((c) => (c.startsWith('Mouse') ? keyLabel(c) : `${keyLabel(c)}+click`))
    .join(' or ');
}
