import { useEffect, useRef, type ReactNode } from 'react';
import { Notice } from './notice';
import { TopBar, type PageBar, type QuickLink } from './top-bar';

/**
 * A page outside the raid (ui.md, Page anatomy): the root, the top bar, the page's notice
 * under it, then the page's own body. Escape goes back, as the bar's back button does,
 * unless something is open over the page (a modal closes itself first) or the player is
 * typing in a field.
 */
export function Page({
  title,
  overline,
  label,
  className = '',
  onBack,
  current,
  bar,
  notice,
  escape = true,
  children,
}: {
  title: string;
  overline?: string;
  /** The page's name for screen readers, when it isn't the title. */
  label?: string;
  /** The page's own class, for its layout: "market", "vendors traders". */
  className?: string;
  /** Up a level inside the page, or out of it from its top level. */
  onBack: () => void;
  current?: QuickLink;
  bar: PageBar;
  /** What just happened or why something didn't, under the bar. */
  notice?: ReactNode;
  /** False while the page has its own use for Escape. */
  escape?: boolean;
  children: ReactNode;
}): ReactNode {
  // The latest back, so a new function each render doesn't re-add the listener.
  const back = useRef(onBack);
  back.current = onBack;
  useEffect(() => {
    if (!escape) return;
    const onKey = (e: KeyboardEvent): void => {
      if (e.code !== 'Escape' || e.defaultPrevented) return;
      const typing =
        e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement;
      if (typing || document.querySelector('[aria-modal="true"]')) return;
      back.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [escape]);
  return (
    <div className={`raid stash ${className}`} role="dialog" aria-label={label ?? title}>
      <TopBar
        title={title}
        {...(overline ? { overline } : {})}
        onBack={onBack}
        {...(current ? { current } : {})}
        {...bar}
      />
      {notice && <Notice className="menu-notice">{notice}</Notice>}
      {children}
    </div>
  );
}
