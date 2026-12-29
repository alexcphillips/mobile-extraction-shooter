import { MARKET, levelProgress } from '@mes/shared';
import type { ReactNode } from 'react';
import { IconButton } from './button';
import { Money } from './money';

export type QuickLink = 'stash' | 'vendors' | 'quests' | 'market' | 'mail';
const LINKS: readonly { id: QuickLink; label: string }[] = [
  { id: 'stash', label: 'Stash' },
  { id: 'vendors', label: 'Vendors' },
  { id: 'quests', label: 'Quests' },
  { id: 'market', label: 'Market' },
  { id: 'mail', label: 'Mail' },
];

/** What every page's bar shares, handed down by the menu: the money, the level and where the quick links go. */
export interface PageBar {
  money: number;
  xp: number;
  /** Mail messages unread or holding something (shared mailWaiting), on the Mail link. */
  mail: number;
  onLink: (to: QuickLink) => void;
}

/**
 * The top bar of every page but the main menu and the raid (ui.md, Top bar): back on the
 * left, the title with an optional overline, then the money, the player's level (neutral)
 * and the quick links, the current page's in accent. A hairline under it.
 */
export function TopBar({
  title,
  overline,
  onBack,
  money,
  xp,
  current,
  mail = 0,
  onLink,
}: {
  title: string;
  overline?: string;
  onBack: () => void;
  money: number;
  xp: number;
  current?: QuickLink;
  mail?: number;
  onLink: (to: QuickLink) => void;
}): ReactNode {
  const { level } = levelProgress(xp);
  // Below its level the market is shut, as the server refuses it (shared marketLocked).
  const marketShut = level < MARKET.level;
  return (
    <header className="ui-topbar">
      <IconButton icon="back" label="Back" onClick={onBack} />
      <span className="ui-topbar-title">
        {overline && <span className="ui-overline">{overline}</span>}
        <h1>{title}</h1>
      </span>
      <span className="ui-topbar-end">
        <span className="ui-topbar-money">
          <Money amount={money} />
        </span>
        <span className="ui-level" title={`PMC level ${level}`}>
          {level}
        </span>
        {LINKS.map((l) => (
          <IconButton
            key={l.id}
            icon={l.id}
            label={
              l.id === 'market' && marketShut ? `Market: needs PMC level ${MARKET.level}` : l.label
            }
            on={l.id === current}
            badge={l.id === 'mail' ? mail : 0}
            disabled={l.id === 'market' && marketShut}
            onClick={() => onLink(l.id)}
          />
        ))}
      </span>
    </header>
  );
}
