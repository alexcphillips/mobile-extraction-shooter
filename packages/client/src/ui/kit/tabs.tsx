import type { ReactNode } from 'react';
import { CountBadge } from './badge';

export interface Tab {
  id: string;
  label: string;
  /** New things behind the tab, as a count badge. */
  count?: number;
  /** A badge of the page's own in the count's place, for more than new things. */
  badge?: ReactNode;
}

/** A tab bar (ui.md, Tab bar): uppercase labels, the open tab in text with an accent underline. */
export function TabBar({
  tabs,
  value,
  onChange,
}: {
  tabs: readonly Tab[];
  value: string;
  onChange: (id: string) => void;
}): ReactNode {
  return (
    <div className="ui-tabs" role="tablist">
      {tabs.map((t) => (
        <button
          key={t.id}
          type="button"
          role="tab"
          aria-selected={t.id === value}
          className={`ui-tab${t.id === value ? ' on' : ''}`}
          onClick={() => onChange(t.id)}
        >
          {t.label}
          {t.badge ?? <CountBadge n={t.count ?? 0} />}
        </button>
      ))}
    </div>
  );
}
