import { useCallback, useRef, useState, type CSSProperties, type PointerEvent } from 'react';

/*
 * The inventory's item panel as a window (the user's call): narrow, and moved by its title
 * row as a bag's window is. Until it's moved it opens across the middle of the screen, at
 * the top of the inventory (the user's call); once moved it stays where it was put, for
 * every item, while the app runs.
 */

/** Where the panel was last put, shared by every panel (the one shown in another's place too). */
let placed: { x: number; y: number } | null = null;

/** The panel that opens beside it (styles/item-details.css → .idp-attached): width, gap. */
const BESIDE = (): number => Math.min(320, window.innerWidth * 0.6) + 6;

/** Never dragged further off the screen than this keeps showing, in px. */
const KEEP = 40;

export interface Dock {
  /** On the panel: measures where it opens until it has been moved. */
  ref: (el: HTMLElement | null) => void;
  style: CSSProperties | undefined;
  /** Past the screen's middle: what opens beside it goes on its left. */
  right: boolean;
  onPointerDown: (e: PointerEvent<HTMLElement>) => void;
  onPointerMove: (e: PointerEvent<HTMLElement>) => void;
  onPointerUp: (e: PointerEvent<HTMLElement>) => void;
}

export function useDock(): Dock {
  const [at, setAt] = useState(placed);
  // Where it opens when not yet moved: centered across the screen, or as near it as leaves
  // room on its right for what opens beside it (a phone); its top where the stylesheet
  // puts it (the inventory's top).
  const [home, setHome] = useState<{ x: number; y: number } | null>(null);
  const ref = useCallback((el: HTMLElement | null) => {
    if (!el || placed) return;
    const r = el.getBoundingClientRect();
    const w = window.innerWidth;
    const x = Math.min((w - r.width) / 2, w - r.width - BESIDE());
    setHome((h) => h ?? { x: Math.max(0, x), y: r.top });
  }, []);
  const spot = at ?? home;
  const grab = useRef<{ id: number; dx: number; dy: number; w: number } | null>(null);
  const move = (x: number, y: number, w: number): void => {
    placed = {
      x: Math.min(Math.max(0, x), Math.max(0, window.innerWidth - w)),
      y: Math.min(Math.max(0, y), Math.max(0, window.innerHeight - KEEP)),
    };
    setAt(placed);
  };
  return {
    ref,
    style: spot
      ? {
          position: 'fixed',
          left: spot.x,
          top: spot.y,
          maxHeight: `calc(100dvh - ${spot.y}px - 8px)`,
        }
      : undefined,
    right: !!at && at.x > window.innerWidth / 2 - 160,
    onPointerDown: (e) => {
      const head = (e.target as HTMLElement).closest('.idp-top-head');
      if (!head || (e.target as HTMLElement).closest('button')) return;
      const r = e.currentTarget.getBoundingClientRect();
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      grab.current = { id: e.pointerId, dx: e.clientX - r.left, dy: e.clientY - r.top, w: r.width };
      move(r.left, r.top, r.width);
    },
    onPointerMove: (e) => {
      const g = grab.current;
      if (g?.id === e.pointerId) move(e.clientX - g.dx, e.clientY - g.dy, g.w);
    },
    onPointerUp: (e) => {
      if (grab.current?.id === e.pointerId) grab.current = null;
    },
  };
}
