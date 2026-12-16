import {
  MOVEMENT,
  createHealth,
  itemDef,
  type Character,
  type CompiledMap,
  type GearSlot,
  type Item,
  type ItemDb,
} from '@mes/shared';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { itemPortrait } from '../render/item-portrait';
import { LobbyCharacter } from '../render/lobby-character';
import { MapOverview } from './map-overview';
import { IconButton } from './kit';
import { Icon, type IconName } from './kit/icon';
import { formatMoney } from './money';
import { colorOf, tileName } from './raid-screen';
import { RegionMap, type RegionSpot } from './region-map';

/*
 * The main menu as a lobby (2026-11-09, the user's request): your character in the middle
 * in the gear you're wearing, small buttons down the left, your loadout and Deploy on the
 * right, the mode switch top left. Deploy opens the map screen: pick a map, see it from
 * above with its extractions, then go. The menu's state and actions stay in main-menu.tsx;
 * these are the pieces it's drawn with.
 */

/** The mode's color, in CSS and for the plinth's ring. */
export const ACCENT = { extraction: 0xe3a33a } as const;

// Icons: the kit's (ui/kit/icon.tsx), named here for the pages that take them from the lobby.
export { Icon, type IconName };

// ---------------------------------------------------------------------------------------
// The character on its plinth.

/** A character standing still, for the lobby to show in some gear. */
function standing(gear: Character['gear']): Character {
  return {
    id: 1,
    kind: 'character',
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: 0,
    pitch: 0,
    mode: 'ground',
    height: MOVEMENT.standHeight,
    ladder: -1,
    vaulting: null,
    jumpHeld: false,
    landingSpeed: 0,
    health: createHealth(),
    gear,
    marked: false,
    aim: 0,
    draw: 0,
    swing: 0,
    using: null,
    extracting: 0,
    recoilPitch: 0,
    recoilYaw: 0,
    ai: null,
  };
}

/**
 * You as the lobby shows you: your gear as it is, but with something in your hands if
 * the slot in hand is empty (the first gun you carry, else the knife), as you'd go in.
 */
export function lobbyLook(player: Character): Character {
  const g = player.gear;
  const hand =
    g.hand !== 'knife' && !g[g.hand]
      ? ((['primary1', 'primary2', 'sidearm'] as const).find((s) => g[s]) ?? 'knife')
      : g.hand;
  return standing({ ...g, hand });
}

export function CharacterStage({
  items,
  character,
  accent,
}: {
  items: ItemDb;
  character: Character;
  accent: number;
}): ReactNode {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const view = useRef<LobbyCharacter | null>(null);
  useEffect(() => {
    const v = new LobbyCharacter(canvasRef.current!, items, accent);
    view.current = v;
    return () => {
      v.dispose();
      view.current = null;
    };
    // The accent and character are passed on below; a new view only for new items.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items]);
  useEffect(() => {
    view.current?.show(character);
  }, [character]);
  useEffect(() => {
    view.current?.setAccent(accent);
  }, [accent]);
  return (
    <div className="lobby-stage" aria-hidden="true">
      <canvas ref={canvasRef} className="lobby-canvas" />
    </div>
  );
}

// ---------------------------------------------------------------------------------------
// The buttons down the left.

export interface NavItem {
  id: string;
  label: string;
  icon: IconName;
  onClick: () => void;
  /** A count in a red pill (new quests, friend requests). */
  badge?: number;
  /** Shown but not ready yet: a lock and a "Soon" tag (the Hangar). */
  soon?: boolean;
  disabled?: boolean;
  title?: string;
}

export function LobbyNav({ items }: { items: readonly NavItem[] }): ReactNode {
  return (
    <nav className="lobby-nav" aria-label="Menu">
      {items.map((n) => (
        <button
          key={n.id}
          data-nav={n.id}
          className={n.soon ? 'soon' : undefined}
          disabled={n.disabled}
          title={n.title}
          onClick={n.onClick}
        >
          <Icon name={n.icon} />
          <span className="lobby-nav-label">{n.label}</span>
          {n.soon && (
            <span className="lobby-soon">
              <Icon name="lock" size={11} /> Soon
            </span>
          )}
          {!!n.badge && <b className="lobby-badge">{n.badge}</b>}
        </button>
      ))}
    </nav>
  );
}

// ---------------------------------------------------------------------------------------
// The loadout card: what you're taking in, by slot.

const LOADOUT: readonly { slot: GearSlot; label: string; wide?: boolean }[] = [
  { slot: 'primary1', label: 'Primary', wide: true },
  { slot: 'helmet', label: 'Helmet' },
  { slot: 'primary2', label: 'Secondary', wide: true },
  { slot: 'bodyArmor', label: 'Armor' },
  { slot: 'sidearm', label: 'Sidearm' },
  { slot: 'rig', label: 'Rig' },
  { slot: 'backpack', label: 'Backpack' },
];

function LoadoutSlot({
  items,
  item,
  label,
  wide,
}: {
  items: ItemDb;
  item: Item | null;
  label: string;
  wide?: boolean | undefined;
}): ReactNode {
  if (!item) {
    return (
      <span className={`lobby-slot empty${wide ? ' wide' : ''}`}>
        <span className="lobby-slot-name">{label}</span>
      </span>
    );
  }
  const def = itemDef(items, item.item);
  const url = itemPortrait(items, item, wide ? [2, 1] : [1, 1]);
  return (
    <span
      className={`lobby-slot${wide ? ' wide' : ''}`}
      style={{ ['--rarity' as string]: colorOf(def) }}
      title={def.name}
    >
      {url && <img src={url} alt="" draggable={false} />}
      <span className="lobby-slot-name">{tileName(def)}</span>
    </span>
  );
}

export function LoadoutCard({
  items,
  player,
  worth,
  onOpen,
}: {
  items: ItemDb;
  player: Character;
  /** What it would all sell for. */
  worth: number;
  onOpen: () => void;
}): ReactNode {
  const gear = player.gear as unknown as Record<GearSlot, Item | null>;
  return (
    <button className="lobby-card lobby-loadout" onClick={onOpen} aria-label="Loadout: open stash">
      <span className="lobby-card-head">
        <span>Loadout</span>
        <span className="lobby-worth">{formatMoney(worth, { compact: true })}</span>
      </span>
      <span className="lobby-slots">
        {LOADOUT.map((s) => (
          <LoadoutSlot
            key={s.slot}
            items={items}
            item={gear[s.slot]}
            label={s.label}
            wide={s.wide}
          />
        ))}
      </span>
    </button>
  );
}

// ---------------------------------------------------------------------------------------
// Drawers (modes, party) and the deploy screen.

export function Drawer({
  side,
  title,
  onClose,
  children,
}: {
  side: 'left' | 'right';
  title: string;
  onClose: () => void;
  children: ReactNode;
}): ReactNode {
  useEscape(onClose);
  return (
    <div
      className="lobby-drawer-wrap"
      onPointerDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <aside className={`lobby-drawer ${side}`} role="dialog" aria-label={title}>
        <header>
          <h2>{title}</h2>
          <span className="raid-spacer" />
          <IconButton icon="close" label="Close" onClick={onClose} />
        </header>
        <div className="lobby-drawer-body">{children}</div>
      </aside>
    </div>
  );
}

export function useEscape(onClose: () => void): void {
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.code === 'Escape') {
        e.stopPropagation();
        close.current();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}

/** A mode in the mode drawer. */
export interface ModeCard {
  id: string;
  name: string;
  line: string;
  tags: string[];
}

export function ModeList({
  modes,
  current,
  disabled,
  onPick,
}: {
  modes: readonly ModeCard[];
  current: string;
  disabled: boolean;
  onPick: (id: string) => void;
}): ReactNode {
  return (
    <div className="lobby-modes" role="radiogroup" aria-label="Game mode">
      {modes.map((m) => (
        <button
          key={m.id}
          role="radio"
          aria-checked={m.id === current}
          data-mode={m.id}
          className={m.id === current ? 'active' : undefined}
          disabled={disabled}
          onClick={() => onPick(m.id)}
        >
          <span className="lobby-mode-name">{m.name}</span>
          <span className="lobby-mode-line">{m.line}</span>
          <span className="lobby-mode-tags">
            {m.tags.map((t) => (
              <span key={t}>{t}</span>
            ))}
          </span>
        </button>
      ))}
    </div>
  );
}

/** A map on the deploy screen's list. */
export interface DeployEntry {
  id: string;
  name: string;
  /** Under the name: "20 min", "Solo · endless". */
  line: string;
  /** Beside the line: "starter". */
  tags?: readonly string[] | undefined;
  /** Its spot on the region map; with every entry placed, the region map stands in for the list. */
  at?: { x: number; y: number } | undefined;
  /** Why it can't be picked yet ("Level 2"), or null. */
  needs?: string | null | undefined;
}

/** The button that goes in: the raid button from main-menu.tsx. */
export interface DeployAction {
  label: string;
  primary: boolean;
  disabled: boolean;
  onClick: () => void;
  /** Under it: who's ready, or why it's off. */
  status?: string | undefined;
}

export function DeployScreen({
  title,
  entries,
  selected,
  onSelect,
  locked,
  map,
  info,
  action,
  onClose,
}: {
  title: string;
  entries: readonly DeployEntry[];
  selected: string;
  onSelect: (id: string) => void;
  /** Why the pick can't change (in someone else's party), or null. */
  locked: string | null;
  map: CompiledMap | null;
  info: ReactNode;
  action: DeployAction;
  onClose: () => void;
}): ReactNode {
  useEscape(onClose);
  // The region map (2026-11-11) when every entry has a spot on it; Layout shows the picked
  // map from above (its extracts), as the middle pane did before.
  const spots: RegionSpot[] | null = entries.every((e) => e.at)
    ? entries.map((e) => ({
        id: e.id,
        name: e.name,
        line: [e.line, ...(e.tags ?? [])].join(' · '),
        x: e.at!.x,
        y: e.at!.y,
        needs: e.needs ?? null,
      }))
    : null;
  const [view, setView] = useState<'region' | 'layout'>('region');
  const overview = map ? (
    <MapOverview map={map} />
  ) : (
    <p className="lobby-no-map">No overview yet</p>
  );
  return (
    <div className="lobby-deploy" role="dialog" aria-label={title}>
      <header className="lobby-deploy-top">
        <button className="lobby-back" aria-label="Back" onClick={onClose}>
          <Icon name="back" size={22} />
        </button>
        <h2>{title}</h2>
        <span className="raid-spacer" />
        {locked && <span className="lobby-locked">{locked}</span>}
      </header>
      <div className="lobby-deploy-body">
        {spots ? (
          <div className="lobby-overview lobby-region">
            {view === 'region' ? (
              <RegionMap spots={spots} selected={selected} onSelect={onSelect} frozen={!!locked} />
            ) : (
              overview
            )}
            <div className="lobby-view-toggle" role="radiogroup" aria-label="View">
              {(['region', 'layout'] as const).map((v) => (
                <button
                  key={v}
                  role="radio"
                  aria-checked={view === v}
                  className={view === v ? 'on' : undefined}
                  onClick={() => setView(v)}
                >
                  {v === 'region' ? 'Region' : 'Layout'}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <>
            <div className="lobby-maps" role="radiogroup" aria-label="Map">
              {entries.map((e, i) => (
                <button
                  key={e.id}
                  role="radio"
                  aria-checked={e.id === selected}
                  className={e.id === selected ? 'active' : undefined}
                  disabled={(!!locked && e.id !== selected) || !!e.needs}
                  onClick={() => onSelect(e.id)}
                >
                  <span className="lobby-map-index">{String(i + 1).padStart(2, '0')}</span>
                  <span className="lobby-map-name">{e.name}</span>
                  <span className="lobby-map-line">
                    {e.line}
                    {e.tags?.map((t) => (
                      <span key={t} className="lobby-map-tag">
                        {t}
                      </span>
                    ))}
                  </span>
                </button>
              ))}
            </div>
            <div className="lobby-overview">{overview}</div>
          </>
        )}
        <div className="lobby-deploy-side">
          <div className="lobby-intel">{info}</div>
          <button
            className={`lobby-go${action.primary ? ' primary' : ''}`}
            disabled={action.disabled}
            onClick={action.onClick}
          >
            {action.label}
          </button>
          {action.status && <p className="lobby-go-status">{action.status}</p>}
        </div>
      </div>
    </div>
  );
}

/** A line of the deploy screen's intel: an icon, a label and its value. */
export function Fact({
  icon,
  label,
  children,
}: {
  icon: IconName;
  label: string;
  children: ReactNode;
}): ReactNode {
  return (
    <div className="lobby-fact">
      <Icon name={icon} size={15} />
      <span className="lobby-fact-label">{label}</span>
      <span className="lobby-fact-value">{children}</span>
    </div>
  );
}
