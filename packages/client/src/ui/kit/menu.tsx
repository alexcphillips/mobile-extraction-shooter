import { createContext, useContext, useRef, useState, type ReactNode } from 'react';
import { useDismiss } from './dismiss';

/** The open menu's close, for its items. */
const CloseMenu = createContext<() => void>(() => {});

/**
 * A menu (ui.md, Menu): a button that opens a short list over the page, such as a sort.
 * Not a <select> (CP-2): a pad's cursor can't open a native one. Picking an item, a press
 * outside it or Escape closes it. It opens below its button, lined up at the button's end;
 * `up` opens it above (from a bar along a panel's bottom), `start` lines it up at the start.
 */
export function Menu({
  button,
  label,
  up = false,
  start = false,
  className = '',
  children,
}: {
  /** What the button shows. */
  button: ReactNode;
  /** The button's name for screen readers and its tooltip, when what it shows isn't text. */
  label?: string;
  up?: boolean;
  start?: boolean;
  className?: string;
  /** The menu's `MenuItem`s. */
  children: ReactNode;
}): ReactNode {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLSpanElement>(null);
  const close = (): void => setOpen(false);
  useDismiss(box, open, close);
  const place = `${up ? ' up' : ''}${start ? ' start' : ''}`;
  return (
    <span className={`ui-menu ${className}`} ref={box}>
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={label}
        title={label}
        onClick={() => setOpen(!open)}
      >
        {button}
      </button>
      {open && (
        <span className={`ui-menu-list${place}`} role="menu">
          <CloseMenu.Provider value={close}>{children}</CloseMenu.Provider>
        </span>
      )}
    </span>
  );
}

/**
 * A line in a `Menu`; picking it closes the menu. `checked` makes it one of a set to pick
 * from (a sort, shown in accent), or with `check` an on/off setting (a tick box, empty when
 * off).
 */
export function MenuItem({
  onPick,
  checked,
  check = false,
  split = false,
  className = '',
  children,
}: {
  onPick: () => void;
  checked?: boolean;
  check?: boolean;
  /** A line above it, setting it apart from the lines before. */
  split?: boolean;
  className?: string;
  children: ReactNode;
}): ReactNode {
  const close = useContext(CloseMenu);
  const role = checked === undefined ? 'menuitem' : check ? 'menuitemcheckbox' : 'menuitemradio';
  return (
    <button
      type="button"
      role={role}
      aria-checked={checked}
      className={`ui-menu-item${split ? ' split' : ''} ${className}`}
      onClick={() => {
        onPick();
        close();
      }}
    >
      {check && <span className="ui-menu-tick">{checked ? '✓' : ''}</span>}
      {children}
    </button>
  );
}
