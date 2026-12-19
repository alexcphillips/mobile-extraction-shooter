import { useRef, useState, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { ChipRow, type Chip } from './chips';
import { Menu, MenuItem } from './menu';
import { Icon } from './icon';

/** A toggle the toolbar carries: a button on a PC, a line in the sort menu on touch. */
export interface ToolToggle {
  on: boolean;
  onChange: (on: boolean) => void;
  /** The sort menu's line on touch, ticked when on ("Show locked"). */
  label: string;
  /** The PC button's label for the current state ("Hide locked"). */
  button: string;
  title?: string;
}

/**
 * The toolbar over a list (ui.md, Chip row): search, filter chips, a sort menu and an
 * optional toggle. On touch the chips get the row: search folds into an icon that opens the
 * field across it (a close button puts the chips back), sort is an icon, and the toggle
 * moves into the sort menu. A PC keeps the field and the buttons in the row. Each part is
 * optional; it stays in view while the list scrolls.
 */
export function Tools<S extends string>({
  search,
  chips,
  sort,
  toggle,
}: {
  search?: { value: string; onChange: (text: string) => void; label: string };
  chips?: { chips: readonly Chip[]; on: string; onPick: (id: string) => void; label: string };
  sort?: { options: readonly (readonly [S, string])[]; value: S; onChange: (sort: S) => void };
  toggle?: ToolToggle;
}): ReactNode {
  const [searching, setSearching] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  const sortLabel = sort?.options.find(([s]) => s === sort.value)?.[1] ?? '';
  return (
    <div className={`ui-tools${searching ? ' searching' : ''}`}>
      {search && (
        <>
          <button
            type="button"
            className="ui-icon-btn ui-tools-search-open"
            aria-label="Search"
            title="Search"
            onClick={() => {
              // Synchronously, so the focus is inside the tap and iOS opens the keyboard.
              flushSync(() => setSearching(true));
              field.current?.focus();
            }}
          >
            <Icon name="search" />
          </button>
          <input
            ref={field}
            type="search"
            enterKeyHint="search"
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck={false}
            placeholder="Search"
            aria-label={search.label}
            value={search.value}
            onChange={(e) => search.onChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape' && search.value) {
                e.stopPropagation();
                search.onChange('');
              }
              if (e.key === 'Enter') e.currentTarget.blur();
            }}
          />
          <button
            type="button"
            className="ui-icon-btn ui-tools-search-close"
            aria-label="Close search"
            title="Close search"
            onClick={() => {
              search.onChange('');
              setSearching(false);
            }}
          >
            <Icon name="close" />
          </button>
        </>
      )}
      {chips && <ChipRow {...chips} />}
      {sort && (
        <Menu
          className="ui-tools-sort"
          label={`Sort: ${sortLabel}`}
          button={
            <>
              <Icon name="sort" />
              <span className="ui-tools-sort-label">Sort: {sortLabel}</span>
            </>
          }
        >
          {sort.options.map(([s, label]) => (
            <MenuItem key={s} checked={s === sort.value} onPick={() => sort.onChange(s)}>
              {label}
            </MenuItem>
          ))}
          {toggle && (
            <MenuItem
              check
              split
              checked={toggle.on}
              className="ui-tools-menu-toggle"
              onPick={() => toggle.onChange(!toggle.on)}
            >
              {toggle.label}
            </MenuItem>
          )}
        </Menu>
      )}
      {toggle && (
        <button
          type="button"
          className={`ui-tools-toggle${toggle.on ? '' : ' active'}`}
          aria-pressed={!toggle.on}
          title={toggle.title}
          onClick={() => toggle.onChange(!toggle.on)}
        >
          {toggle.button}
        </button>
      )}
    </div>
  );
}
