import {
  attachmentDef,
  GUN_STATS,
  pointsOf,
  slotsTakenBy,
  type AttachmentSlot,
  type GunStat,
  type Item,
  type ItemDb,
  type WeaponState,
} from '@mes/shared';
import { useRef, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import { Button, Empty, Icon, ListRow } from '../../kit';
import { modChips } from '../../stat-bars';
import { PartPicture } from './part-picture';

/*
 * The slot tile grid (item-details.md → shared pieces): a gun's attachments (guns.md →
 * Attachments) and a helmet's mounts (armor.md → Helmet mounts). A labeled grid of tiles,
 * one a slot, and the attached panel a tile opens. A tile is labeled with its slot, never
 * the part's name; tapping it opens its panel, double-tapping a fitted one takes the part
 * off, and holding a gun's fitted one drags it (attachments.md → Fitting by dragging). A
 * gun's slot panel follows.
 */

export const SLOT_NAMES: Record<AttachmentSlot, string> = {
  optic: 'Optic',
  offsetOptic: 'Offset optic',
  muzzle: 'Muzzle',
  barrel: 'Barrel',
  foregrip: 'Foregrip',
  leftRail: 'Left rail',
  rightRail: 'Right rail',
  grip: 'Grip',
  magazine: 'Magazine',
  stock: 'Stock',
};

/** How long between two taps on a tile makes them a double-tap, in ms. */
const DOUBLE_TAP_MS = 320;

export interface SlotTile<K extends string = string> {
  /** The slot, as the section knows it. */
  key: K;
  /** What the tile says: the slot's name ("Optic", "Visor / NVG"). */
  label: string;
  /** The fitted part, drawn on its rarity. */
  part: { id: string; name: string; picture: string | null; color: string } | null;
  /** Kept empty by another part (a stock kit's own foregrip). */
  blocked: boolean;
  open: boolean;
}

export function PartTiles<K extends string>({
  title,
  tiles,
  onOpen,
  onTakeOff,
  onPress,
}: {
  /** The grid's heading: "Attachments", "Mounts". */
  title: string;
  tiles: readonly SlotTile<K>[];
  onOpen: (key: K) => void;
  /** A double-tap on a fitted tile; left out where parts can't come off. */
  onTakeOff?: ((key: K, part: string) => void) | undefined;
  /** A press on a fitted tile, to drag the part; left out where parts can't be dragged. */
  onPress?: ((key: K, part: string, e: ReactPointerEvent<HTMLElement>) => void) | undefined;
}): ReactNode {
  const last = useRef<{ key: K; at: number } | null>(null);
  if (!tiles.length) return null;
  return (
    <section className="idp-parts" aria-label={title}>
      <h4>{title}</h4>
      <div className="idp-parts-grid">
        {tiles.map((t) => (
          <button
            key={t.key}
            type="button"
            className={`idp-part${t.part ? '' : ' is-empty'}${t.open ? ' is-open' : ''}`}
            style={
              t.part ? { background: `${t.part.color}33`, borderColor: t.part.color } : undefined
            }
            aria-label={`${t.label}: ${t.part ? t.part.name : t.blocked ? 'built into the stock' : 'empty'}`}
            onPointerDown={t.part && onPress ? (e) => onPress(t.key, t.part!.id, e) : undefined}
            onClick={(e) => {
              const now = e.timeStamp;
              const was = last.current;
              last.current = { key: t.key, at: now };
              if (t.part && onTakeOff && was?.key === t.key && now - was.at < DOUBLE_TAP_MS) {
                last.current = null;
                onTakeOff(t.key, t.part.id);
                return;
              }
              onOpen(t.key);
            }}
          >
            {t.part?.picture ? (
              <img src={t.part.picture} alt="" draggable={false} />
            ) : (
              <span className="idp-part-empty" aria-hidden="true">
                {t.blocked ? <Icon name="lock" size={14} /> : '+'}
              </span>
            )}
            <span className="idp-part-slot">{t.label}</span>
          </button>
        ))}
      </div>
    </section>
  );
}

/** What putting `to` (null: taking it off) in a slot does to the gun, as change chips. */
export function PartChanges({
  items,
  gun,
  slot,
  to,
}: {
  items: ItemDb;
  gun: Item;
  slot: AttachmentSlot;
  to: string | null;
}): ReactNode {
  const now = {
    item: gun.item,
    attachments: (gun.attachments ?? {}) as Partial<Record<AttachmentSlot, string | null>>,
    folded: gun.folded,
    laserOff: (gun as Partial<WeaponState>).laserOff,
  };
  const then = { ...now, attachments: { ...now.attachments, [slot]: to } };
  // A stock kit going on takes the foregrip off with it (AT-7b).
  if (to) for (const t of slotsTakenBy(attachmentDef(items, to))) then.attachments[t] = null;
  const points: Partial<Record<GunStat, number>> = {};
  for (const stat of GUN_STATS)
    points[stat] = pointsOf(items, then, stat) - pointsOf(items, now, stat);
  // A folded stock's mods count for nothing either way.
  const counts = !(slot === 'stock' && gun.folded);
  const modsOf = (id: string | null | undefined) =>
    (counts && id ? attachmentDef(items, id).mods : undefined) ?? {};
  const was = modsOf(now.attachments[slot]);
  const will = modsOf(to);
  const chips = modChips(points, {
    aimTime: (will.aimTime ?? 1) / (was.aimTime ?? 1),
    reloadTime: (will.reloadTime ?? 1) / (was.reloadTime ?? 1),
    magazine: (will.magazine ?? 0) - (was.magazine ?? 0),
  });
  if (!chips.length) return null;
  return <span className="idp-part-changes">{chips}</span>;
}

/** A part as a slot panel shows it: its name and picture, on its rarity. */
export interface PartShown {
  id: string;
  name: string;
  picture: string | null;
  color: string;
}

/**
 * A slot's attached panel: the fitted part and what taking it off does, with Unequip; the
 * parts within reach that fit, each with what it would change; and the market's parts.
 */
export function SlotPanel({
  items,
  gun,
  slot,
  fitted,
  blockedBy,
  choices,
  onUnequip,
  onMarket,
}: {
  items: ItemDb;
  gun: Item;
  slot: AttachmentSlot;
  fitted: PartShown | null;
  /** The part keeping this slot empty, by name. */
  blockedBy: string | null;
  choices: readonly (PartShown & { where: string; run: () => void })[];
  onUnequip?: (() => void) | undefined;
  onMarket?: (() => void) | undefined;
}): ReactNode {
  return (
    <>
      {fitted && (
        <section className="idp-slot-fitted">
          <PartPicture picture={fitted.picture} color={fitted.color} />
          <b>{fitted.name}</b>
          <PartChanges items={items} gun={gun} slot={slot} to={null} />
          {onUnequip && <Button onClick={onUnequip}>Unequip</Button>}
        </section>
      )}
      {blockedBy && (
        <Empty>The {blockedBy} has its own foregrip. Take the stock off to fit one.</Empty>
      )}
      {!blockedBy && (
        <section className="idp-group">
          <h4>Fits here</h4>
          {choices.length ? (
            choices.map((c) => (
              <ListRow
                key={c.id}
                lead={<PartPicture picture={c.picture} color={c.color} />}
                name={c.name}
                meta={
                  <>
                    {c.where} <PartChanges items={items} gun={gun} slot={slot} to={c.id} />
                  </>
                }
                onClick={c.run}
              />
            ))
          ) : (
            <Empty>Nothing within reach fits.</Empty>
          )}
        </section>
      )}
      {onMarket && !blockedBy && (
        <section className="idp-group">
          <h4>Market</h4>
          <ListRow
            name={`${SLOT_NAMES[slot]} parts`}
            meta="Every part that fits"
            onClick={onMarket}
          />
        </section>
      )}
    </>
  );
}
