import type { KeyAction } from '@mes/shared';

/** What each rebindable action is called in the controls screen, in its groups. */
export const KEY_ACTION_GROUPS: readonly {
  title: string;
  actions: readonly (readonly [KeyAction, string])[];
}[] = [
  {
    title: 'Movement',
    actions: [
      ['forward', 'Forward'],
      ['back', 'Back'],
      ['left', 'Left'],
      ['right', 'Right'],
      ['sprint', 'Sprint (hold breath while aimed)'],
      ['jump', 'Jump or vault'],
      ['crouch', 'Crouch'],
      ['prone', 'Prone'],
      ['leanLeft', 'Lean left'],
      ['leanRight', 'Lean right'],
    ],
  },
  {
    title: 'Combat',
    actions: [
      ['fire', 'Fire'],
      ['aim', 'Aim'],
      ['reload', 'Reload (twice quickly: fast reload; hold: check magazine)'],
      ['heal', 'Heal (hold to pick)'],
      ['grenade', 'Grenade (hold to pick)'],
      ['primary1', 'Primary 1'],
      ['primary2', 'Primary 2'],
      ['sidearm', 'Sidearm'],
      ['knife', 'Knife'],
    ],
  },
  {
    title: 'Gear',
    actions: [
      ['use', 'Use, loot or open'],
      ['bag', 'Inventory'],
      ['sight', 'Other sight (while aimed)'],
      ['laser', 'Laser on or off'],
      ['nightVision', 'Night vision'],
      ['rotate', 'Rotate item (while dragging)'],
      ['quickDrop', 'Drop item (hold and click it, or a mouse button)'],
    ],
  },
];

export const IS_MAC = navigator.platform.startsWith('Mac');

const NAMED: Record<string, string> = {
  Mouse0: 'Left click',
  Mouse1: 'Middle click',
  Mouse2: 'Right click',
  Mouse3: 'Mouse 4',
  Mouse4: 'Mouse 5',
  ShiftLeft: 'Shift',
  ControlLeft: 'Ctrl',
  AltLeft: 'Alt',
  Mod: IS_MAC ? 'Cmd' : 'Ctrl',
  MetaLeft: IS_MAC ? 'Cmd' : 'Win',
  Space: 'Space',
  Tab: 'Tab',
  CapsLock: 'Caps Lock',
  Enter: 'Enter',
  Backspace: 'Backspace',
  Backquote: '`',
  Minus: '-',
  Equal: '=',
  BracketLeft: '[',
  BracketRight: ']',
  Backslash: '\\',
  Semicolon: ';',
  Quote: "'",
  Comma: ',',
  Period: '.',
  Slash: '/',
  ArrowUp: '↑',
  ArrowDown: '↓',
  ArrowLeft: '←',
  ArrowRight: '→',
};

/** A key code or mouse button as the player knows it: `KeyF` is F, `Mouse2` Right click. */
export function keyLabel(code: string): string {
  const named = NAMED[code];
  if (named) return named;
  const m = /^(?:Key|Digit)(.+)$/.exec(code) ?? /^Numpad(.+)$/.exec(code);
  if (m) return code.startsWith('Numpad') ? `Num ${m[1]}` : m[1]!;
  const mouse = /^Mouse(\d+)$/.exec(code);
  if (mouse) return `Mouse ${Number(mouse[1]) + 1}`;
  return code;
}

/** An action's keys joined for a hint ("Right click or V"); `unbound` when it has none. */
export function keysText(codes: readonly string[], unbound = 'unbound'): string {
  return codes.length ? codes.map(keyLabel).join(' or ') : unbound;
}
