import {
  itemDef,
  type Character,
  type GearSlot,
  type Item,
  type ItemDb,
} from '@mes/shared';
import type { MapOverviewDef } from 'virtual:map-index';
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { itemPortrait } from '../render/item-portrait';
import { LobbyCharacter, type LobbyRect } from '../render/lobby-character';
import { MapOverview } from './map-overview';
import { IconButton, Overlay, Segmented } from './kit';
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
// The character on its plinth (drawn as lobby-look.ts makes it).
export { lobbyLook, standing } from './lobby-look';


/** A party member's or the invite's figure beside you, as the stage draws and labels it. */
export interface StageFigure {
  key: string;
  /** Who stands on its plinth; null for a bare one. */
  character: Character | null;
  /** A dark stand-in (friends free to invite), not a lit body. */
  silhouette: boolean;
  /** The ring: ready (gain), not ready, or the invite plinth. */
  ring: 'ready' | 'waiting' | 'invite';
  /** The tag under the plinth. */
  tag: ReactNode;
  /** What tapping it does, for screen readers. */
  label: string;
  onClick: () => void;
}

/** The rings' colors: gain for ready (ui.md, Color roles), neutrals otherwise. */
const RINGS: Record<StageFigure['ring'], number> = {
  ready: 0x6fbf5a,
  waiting: 0x5d6872,
  invite: 0x3a4650,
};

export function CharacterStage({
  items,
  character,
  accent,
  figures = [],
}: {
  items: ItemDb;
  character: Character;
  accent: number;
  figures?: readonly StageFigure[];
}): ReactNode {
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const view = useRef<LobbyCharacter | null>(null);
  const [rects, setRects] = useState<readonly LobbyRect[]>([]);
  // The figures last given to the view, so it's told only of changes.
  const shown = useRef<readonly StageFigure[]>([]);
  // The clear band in page pixels, for keeping tags out from under the panels.
  const band = useRef({ left: 0, right: Infinity });
  useEffect(() => {
    const v = new LobbyCharacter(canvasRef.current!, items, accent, (next) =>
      setRects((was) => (JSON.stringify(was) === JSON.stringify(next) ? was : next)),
    );
    view.current = v;
    shown.current = [];
    // The band the figures fit in: clear of the nav on the left and the loadout on the right.
    const lobby = stageRef.current!.parentElement!;
    const measure = (): void => {
      const nav = lobby.querySelector('.lobby-nav')?.getBoundingClientRect();
      const right = lobby.querySelector('.lobby-right')?.getBoundingClientRect();
      const stage = stageRef.current!.getBoundingClientRect();
      band.current = { left: nav?.right ?? stage.left, right: right?.left ?? stage.right };
      v.setBand(band.current.left - stage.left, band.current.right - stage.left);
    };
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(lobby);
    return () => {
      watch.disconnect();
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
  // Only what the 3D needs, so a tag's text changing doesn't redress anyone: passed on
  // when a figure's key, character (by identity), stand-in or ring changes.
  useEffect(() => {
    const same = (a: StageFigure, b: StageFigure | undefined): boolean =>
      !!b &&
      a.key === b.key &&
      a.character === b.character &&
      a.silhouette === b.silhouette &&
      a.ring === b.ring;
    if (
      view.current &&
      (figures.length !== shown.current.length ||
        figures.some((f, i) => !same(f, shown.current[i])))
    ) {
      view.current.setOthers(
        figures.map((f) => ({
          key: f.key,
          character: f.character,
          silhouette: f.silhouette,
          ring: RINGS[f.ring],
        })),
      );
      shown.current = figures;
    }
  });
  // A tag that would reach under the nav or the loadout slides back into the band.
  useLayoutEffect(() => {
    for (const tag of stageRef.current!.querySelectorAll<HTMLElement>('.lobby-figure-tag')) {
      const was = parseFloat(tag.style.getPropertyValue('--nudge')) || 0;
      const r = tag.getBoundingClientRect();
      const left = r.left - was;
      const right = r.right - was;
      const { left: l, right: rr } = band.current;
      const nudge = left < l + 4 ? l + 4 - left : right > rr - 4 ? rr - 4 - right : 0;
      tag.style.setProperty('--nudge', `${Math.round(nudge)}px`);
    }
  });
  return (
    <div ref={stageRef} className="lobby-stage">
      <canvas ref={canvasRef} className="lobby-canvas" aria-hidden="true" />
      {figures.map((f) => {
        const r = rects.find((x) => x.key === f.key);
        if (!r) return null;
        // A tag no wider than the gap to its nearest neighbor in its row, nor than fits
        // centered inside the band, so tags never meet and never need nudging into each other.
        const cx = r.x + r.w / 2;
        const stageLeft = stageRef.current?.getBoundingClientRect().left ?? 0;
        const edge = Math.min(
          cx - (band.current.left - stageLeft),
          band.current.right - stageLeft - cx,
        );
        const gap = Math.min(
          2 * edge - 2,
          ...rects.filter((o) => o !== r && o.far === r.far).map((o) => Math.abs(o.x + o.w / 2 - cx)),
        );
        return (
          <button
            key={f.key}
            type="button"
            className={`lobby-figure ${f.ring}${r.far ? ' far' : ''}`}
            aria-label={f.label}
            style={{
              left: r.x,
              top: r.y,
              width: r.w,
              height: r.h,
              // Never below a short name's width, even if that overhangs a panel a little.
              ['--tag-max' as string]: Number.isFinite(gap)
                ? `${Math.max(72, Math.floor(gap - 6))}px`
                : undefined,
            }}
            onClick={f.onClick}
          >
            <span className="lobby-figure-tag">
              {/* The invite's + sits in its tag, on the plinth with its words. */}
              {f.ring === 'invite' && (
                <span className="lobby-figure-plus" aria-hidden="true">
                  +
                </span>
              )}
              {f.tag}
            </span>
          </button>
        );
      })}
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
  /** A count in a green pill, before the red one: things ready to claim or turn in (quests to hand in, items the Hangar takes). */
  ready?: number;
  /** Shown but not ready yet: a lock and a "Soon" tag (the Hangar). */
  soon?: boolean;
  /** Shown but not open to you yet: a lock and this tag ("PMC level 3"), and it can't be opened. */
  locked?: string | null;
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
          className={n.soon || n.locked ? 'soon' : undefined}
          disabled={n.disabled || !!n.locked}
          title={n.title}
          onClick={n.onClick}
        >
          <Icon name={n.icon} />
          <span className="lobby-nav-label">{n.label}</span>
          {(n.soon || n.locked) && (
            <span className="lobby-soon">
              <Icon name="lock" size={11} /> {n.locked || 'Soon'}
            </span>
          )}
          {!!n.ready && (
            <b className="lobby-badge ready" aria-label={`${n.ready} ready`}>
              {n.ready}
            </b>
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
  return (
    <Overlay side={side} className={`lobby-drawer ${side}`} label={title} onClose={onClose}>
      <header>
        <h2>{title}</h2>
        <span className="raid-spacer" />
        <IconButton icon="close" label="Close" onClick={onClose} />
      </header>
      <div className="lobby-drawer-body">{children}</div>
    </Overlay>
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
  /** Beside the line, such as "new". */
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
  mapLoading = false,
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
  map: MapOverviewDef | null;
  /** The map index, which has the overview, is still being fetched. */
  mapLoading?: boolean;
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
    <p className="lobby-no-map">{mapLoading ? 'Loading the map…' : 'No overview yet'}</p>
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
            <Segmented
              className="lobby-view-toggle"
              label="View"
              value={view}
              onChange={setView}
              options={[
                { id: 'region', label: 'Region' },
                { id: 'layout', label: 'Layout' },
              ]}
            />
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
