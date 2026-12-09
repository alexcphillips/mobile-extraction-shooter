import {
  DEFAULT_KEYS,
  KEYS_PER_ACTION,
  SCREEN_ACTIONS,
  keyBindings,
  normalizeKeyCode,
  type KeyAction,
  type Settings,
} from '@mes/shared';
import { useEffect, useState, type ReactNode } from 'react';
import { inputMode } from '../input/mode';
import { KEY_ACTION_GROUPS, keyLabel } from '../input/key-labels';
import { settings } from '../settings';
import { LayoutSettings } from './layout-settings';

interface Props {
  s: Settings;
  onBack: () => void;
  onEditLayout: () => void;
}

/**
 * The Controls screen from settings (2026-12-08): one button, two screens. On a phone or
 * tablet it holds the touch button layouts; with a keyboard and mouse (or a pad, which has
 * its own section in settings) the key bindings.
 */
export function ControlsPanel({ s, onBack, onEditLayout }: Props): ReactNode {
  const touch = inputMode.touch;
  return (
    <div className="panel controls-panel" role="dialog" aria-label="Controls">
      <header>
        <h1>{touch ? 'Buttons' : 'Key bindings'}</h1>
        <button className="primary" onClick={onBack}>
          Back
        </button>
      </header>
      <div className="panel-body">
        {touch ? (
          <section>
            <h2>Layouts</h2>
            <LayoutSettings s={s} onEdit={onEditLayout} />
          </section>
        ) : (
          <KeyBindings s={s} />
        )}
      </div>
    </div>
  );
}

const sameKeys = (a: readonly string[], b: readonly string[]): boolean =>
  a.length === b.length && a.every((c, i) => c === b[i]);

const ACTION_NAMES = new Map(KEY_ACTION_GROUPS.flatMap((g) => g.actions));

/** Puts a key on an action's slot, taking it off whatever action had it. */
function bind(action: KeyAction, slot: number, code: string | null): string | null {
  if (action === 'quickDrop' && code === 'Mouse0')
    return 'Left click alone selects and drags items: hold a key with it instead.';
  let note: string | null = null;
  settings.update((d) => {
    const current = keyBindings(d);
    const set = (a: KeyAction, codes: string[]): void => {
      if (sameKeys(codes, DEFAULT_KEYS[a])) delete d.keys[a];
      else d.keys[a] = codes;
    };
    if (code) {
      for (const [other, codes] of Object.entries(current) as [KeyAction, string[]][]) {
        if (other === action || !codes.includes(code)) continue;
        // A screen action (rotate) and a raid one can share a key: they never meet.
        if (SCREEN_ACTIONS.has(other) !== SCREEN_ACTIONS.has(action)) continue;
        set(
          other,
          codes.filter((c) => c !== code),
        );
        note = `${keyLabel(code)} was on ${ACTION_NAMES.get(other)}: it's off that now.`;
      }
    }
    const mine = [...current[action]];
    if (code === null) mine.splice(slot, 1);
    else if (slot < mine.length) mine[slot] = code;
    else mine.push(code);
    set(action, [...new Set(mine)].slice(0, KEYS_PER_ACTION));
  });
  return note;
}

/**
 * Eats the click and menu that follow a mouse button that was just bound, so binding the
 * left button over another slot doesn't press that slot too. Lets go once it's released.
 */
function swallowClickAfter(): void {
  const swallow = (e: Event): void => {
    e.preventDefault();
    e.stopPropagation();
  };
  const up = (): void => {
    window.removeEventListener('mouseup', up, true);
    // The click comes after mouseup.
    setTimeout(() => {
      window.removeEventListener('click', swallow, true);
      window.removeEventListener('contextmenu', swallow, true);
    }, 0);
  };
  window.addEventListener('click', swallow, true);
  window.addEventListener('contextmenu', swallow, true);
  window.addEventListener('mouseup', up, true);
}

function KeyBindings({ s }: { s: Settings }): ReactNode {
  const keys = keyBindings(s);
  const [listening, setListening] = useState<{ action: KeyAction; slot: number } | null>(null);
  const [note, setNote] = useState<string | null>(null);

  // While listening, the next key or mouse button is the binding, before anything else
  // sees it (the game's own controls, Esc closing settings). Esc cancels, Backspace clears.
  useEffect(() => {
    if (!listening) return;
    const done = (code: string | null, clear = false): void => {
      setListening(null);
      if (code || clear) setNote(bind(listening.action, listening.slot, code));
    };
    const onKey = (e: KeyboardEvent): void => {
      e.preventDefault();
      e.stopPropagation();
      if (e.repeat) return;
      if (e.code === 'Escape') done(null);
      else if (e.code === 'Backspace' || e.code === 'Delete') done(null, true);
      else if (e.code) done(normalizeKeyCode(e.code));
    };
    const onMouse = (e: MouseEvent): void => {
      e.preventDefault();
      e.stopPropagation();
      swallowClickAfter();
      done(`Mouse${e.button}`);
    };
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('mousedown', onMouse, true);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('mousedown', onMouse, true);
    };
  }, [listening]);

  // Not a screen's own keys: they're held only with the inventory open.
  const ctrlBound = (Object.entries(keys) as [KeyAction, readonly string[]][]).some(
    ([action, codes]) =>
      !SCREEN_ACTIONS.has(action) && codes.some((c) => c === 'ControlLeft' || c === 'MetaLeft'),
  );

  return (
    <>
      <section className="keybind-help">
        <p className="hint">
          Click a slot, then press a key or mouse button. Esc cancels; Backspace clears the slot. A
          key on another action moves here.
        </p>
        {note && <p className="hint">{note}</p>}
        {ctrlBound && (
          <p className="hint bad">
            Ctrl+W (Cmd+W on a Mac) closes the browser tab, and the game can't block it. In a raid
            the browser asks before leaving, so say Stay.
          </p>
        )}
        <div className="row">
          <button
            disabled={Object.keys(s.keys).length === 0}
            onClick={() => {
              setNote(null);
              settings.update((d) => {
                d.keys = {};
              });
            }}
          >
            Reset keys to defaults
          </button>
        </div>
      </section>
      {KEY_ACTION_GROUPS.map((group) => (
        <section key={group.title}>
          <h2>{group.title}</h2>
          <table className="keybinds">
            <tbody>
              {group.actions.map(([action, name]) => (
                <tr key={action}>
                  <th scope="row">{name}</th>
                  {Array.from({ length: KEYS_PER_ACTION }, (_, slot) => {
                    const code = keys[action][slot];
                    const on = listening?.action === action && listening.slot === slot;
                    // A second slot shows only once the first has a key.
                    if (slot > keys[action].length) return <td key={slot} />;
                    return (
                      <td key={slot}>
                        <button
                          className={on ? 'listening' : code ? undefined : 'empty'}
                          onClick={() => {
                            setNote(null);
                            setListening({ action, slot });
                          }}
                        >
                          {on ? 'Press a key…' : code ? keyLabel(code) : '+'}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ))}
    </>
  );
}
