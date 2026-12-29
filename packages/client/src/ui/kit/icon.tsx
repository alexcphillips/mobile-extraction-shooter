import type { ReactNode } from 'react';

/** Icons: 24-unit line drawings in the current text color (the lobby's set). */
const ICONS = {
  stash: 'M3 8l9-5 9 5v8l-9 5-9-5zM3 8l9 5 9-5M12 13v8',
  vendors: 'M4 5h16l-1.5 9H6zM4 5L3 2H1M8 19a1.5 1.5 0 1 0 0.01 0M17 19a1.5 1.5 0 1 0 0.01 0',
  quests: 'M6 3h9l4 4v14H6zM15 3v4h4M9 12h7M9 16h5',
  hangar: 'M2 20V11a10 7 0 0 1 20 0v9M2 20h20M7 20v-6h10v6M12 14v6',
  market: 'M3 12V3h9l9 9-9 9zM7.5 6a1.5 1.5 0 1 0 0.01 0',
  mail: 'M3 5h18v14H3zM3 5l9 7 9-7',
  friends:
    'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20a6.5 6.5 0 0 1 13 0M16 4.3a3.5 3.5 0 0 1 0 6.4M18 14.5a6.5 6.5 0 0 1 3.5 5.5',
  leaderboards: 'M3 21h18M5 21v-6h4v6M10 21V9h4v12M15 21v-9h4v9',
  admin: 'M14.5 5.5a4 4 0 0 0-5 5L3 17l4 4 6.5-6.5a4 4 0 0 0 5-5l-2.5 2.5-3-1-1-3z',
  settings:
    'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 13.5l1.6 1.2-2 3.4-1.9-.7a7 7 0 0 1-2 1.2L14.8 21h-4l-.3-2.2a7 7 0 0 1-2-1.2l-1.9.8-2-3.5 1.6-1.2a7 7 0 0 1 0-2.4L4.6 10l2-3.4 1.9.7a7 7 0 0 1 2-1.2L10.8 3h4l.3 2.2a7 7 0 0 1 2 1.2l1.9-.8 2 3.5-1.6 1.2a7 7 0 0 1 0 2.4z',
  party: 'M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM2 20a6 6 0 0 1 12 0M18 8v6M15 11h6',
  modes: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  power: 'M13 3L5 14h6l-1 7 8-11h-6z',
  lock: 'M7 11V8a5 5 0 0 1 10 0v3M5 11h14v10H5z',
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4',
  sort: 'M7 4v16M3 16l4 4 4-4M17 20V4M13 8l4-4 4 4',
  close: 'M6 6l12 12M18 6L6 18',
  back: 'M19 12H5M11 5l-7 7 7 7',
  chevron: 'M9 5l7 7-7 7',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2',
  exit: 'M14 4h6v16h-6M10 8l-4 4 4 4M6 12h10',
  skull: 'M12 3a8 8 0 0 0-5 14v3h10v-3a8 8 0 0 0-5-14zM9 12h.01M15 12h.01M10 20v-2M14 20v-2',
  squad: 'M12 8a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6 22v-4a6 6 0 0 1 12 0v4',
  list: 'M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01',
  split: 'M12 3v6M12 9l-6 6v6M12 9l6 6v6M3 18l3 3 3-3M15 18l3 3 3-3',
  drop: 'M12 3v12M7 10l5 5 5-5M4 21h16',
  source: 'M12 21s-7-6.2-7-12a7 7 0 0 1 14 0c0 5.8-7 12-7 12zM12 12a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  usage: 'M14.5 5.5a4 4 0 0 0-5 5L3 17l4 4 6.5-6.5a4 4 0 0 0 5-5l-2.5 2.5-3-1-1-3z',
  star: 'M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 16.8 6.6 19.7l1.1-6.1-4.5-4.2 6.1-.8z',
  /** An empty round: a gun with nothing loaded. */
  bullet: 'M10 21h4V9c0-3-2-6-2-6s-2 3-2 6zM10 9h4M9 21h6',
  cart: 'M3 4h2l2.4 11h11l2-8H6.2M9 20a1 1 0 1 0 0-.1M18 20a1 1 0 1 0 0-.1',
  details: 'M4 6h16M4 12h16M4 18h10',
  equip: 'M12 3v12M7 10l5 5 5-5M5 21h14',
  gain: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 8v8M8 12h8',
  blocked: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM5.6 5.6l12.8 12.8',
  repair: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6zM12 9v6M9 12h6',
  eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
} as const;

export type IconName = keyof typeof ICONS;

export function Icon({ name, size = 18 }: { name: IconName; size?: number }): ReactNode {
  return (
    <svg
      className="lobby-icon"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={ICONS[name]} />
    </svg>
  );
}
