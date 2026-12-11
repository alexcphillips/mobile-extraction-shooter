import {
  VAULT_ITEM,
  createItem,
  isMoney,
  isMagazine,
  isQuestItem,
  itemHeight,
  itemSize,
  itemWidth,
  sellPrice,
  stackSize,
  type GearSlot,
  type Grid,
  type Item,
  type ItemDef,
  type Profile,
} from '@mes/shared';
import { useMemo, useState, type ReactNode } from 'react';
import type { Edit, ItemPath } from '../../../server/src/board-types';
import { itemPortrait } from '../render/item-portrait';
import { colorOf, tileName } from '../ui/levels';
import { cash, useBoard } from './api';

/* A player's gear and stash, laid out as the game has them, and giving and taking items. */

const CELL = 40;

/** What's in a tile's corner: a stack's count, a magazine's rounds, how worn or used it is. */
function corner(item: Item, def: ItemDef): string {
  if (def.type === 'weapon' || isMagazine(def)) return item.mag ? `${item.mag}` : '';
  if (item.durability !== undefined) return `${Math.round(item.durability)}`;
  if (item.left !== undefined) return `${Math.floor(item.left)}`;
  return item.count > 1 ? `${item.count}` : '';
}

export function ItemPicture({ item }: { item: Item }): ReactNode {
  const { items } = useBoard();
  const url = items.has(item.item) ? itemPortrait(items, item, itemSize(items, item)) : null;
  return url ? <img src={url} alt="" draggable={false} /> : null;
}

function Tile({
  item,
  width,
  height,
  rotated = false,
  selected,
  dim,
  onClick,
  x,
  y,
}: {
  item: Item;
  width: number;
  height: number;
  rotated?: boolean;
  selected: boolean;
  dim: boolean;
  onClick?: (() => void) | undefined;
  x?: number;
  y?: number;
}): ReactNode {
  const { items } = useBoard();
  const def = items.get(item.item);
  const picture = rotated
    ? { width: height, height: width, transform: 'translate(-50%, -50%) rotate(90deg)' }
    : { width, height, transform: 'translate(-50%, -50%)' };
  return (
    <button
      className={`tile${selected ? ' selected' : ''}${dim ? ' dim' : ''}`}
      style={{
        width,
        height,
        ...(x !== undefined && { position: 'absolute', left: x, top: y }),
        ['--rarity' as string]: def ? colorOf(def) : '#b8423a',
      }}
      title={def?.name ?? `Unknown item "${item.item}"`}
      onClick={onClick}
    >
      <span className="tile-art" style={picture}>
        <ItemPicture item={item} />
      </span>
      <span className="tile-name">{def ? tileName(def) : item.item}</span>
      {def && <span className="tile-corner">{corner(item, def)}</span>}
      {item.found && <span className="tile-found" title="Found in raid" />}
    </button>
  );
}

export interface Picked {
  at: ItemPath;
  item: Item;
}

interface GridProps {
  grid: Grid;
  at: ItemPath;
  picked: Picked | null;
  onPick: ((p: Picked) => void) | null;
  find?: string;
  cell?: number;
}

const samePath = (a: ItemPath, b: ItemPath): boolean =>
  a.in === b.in && a.path.join() === b.path.join();

/** Whether an item, or anything in it, matches what's typed. */
function matches(item: Item, find: string, name: (id: string) => string): boolean {
  if (name(item.item).toLowerCase().includes(find)) return true;
  return item.grid?.items.some((g) => matches(g.item, find, name)) ?? false;
}

export function GridView({
  grid,
  at,
  picked,
  onPick,
  find = '',
  cell = CELL,
}: GridProps): ReactNode {
  const { items } = useBoard();
  const sections = grid.sections ?? [{ x: 0, y: 0, w: grid.w, h: grid.h }];
  const q = find.trim().toLowerCase();
  return (
    <div className="grid" style={{ width: grid.w * cell, height: grid.h * cell }}>
      {sections.map((s) => (
        <div
          key={`${s.x},${s.y}`}
          className="grid-section"
          style={{
            left: s.x * cell,
            top: s.y * cell,
            width: s.w * cell,
            height: s.h * cell,
            backgroundSize: `${cell}px ${cell}px`,
          }}
        />
      ))}
      {grid.items.map((g, i) => {
        const here = { in: at.in, path: [...at.path, i] };
        const known = items.has(g.item.item);
        const w = known ? itemWidth(items, g.item, g.rotated) : 1;
        const h = known ? itemHeight(items, g.item, g.rotated) : 1;
        return (
          <Tile
            key={i}
            item={g.item}
            x={g.x * cell}
            y={g.y * cell}
            width={w * cell}
            height={h * cell}
            rotated={g.rotated}
            selected={!!picked && samePath(picked.at, here)}
            dim={!!q && !matches(g.item, q, (id) => items.get(id)?.name ?? id)}
            onClick={onPick ? () => onPick({ at: here, item: g.item }) : undefined}
          />
        );
      })}
    </div>
  );
}

const SLOTS: readonly { slot: GearSlot; name: string; w: number; h: number }[] = [
  { slot: 'primary1', name: 'Primary', w: 5, h: 2 },
  { slot: 'primary2', name: 'Second', w: 5, h: 2 },
  { slot: 'helmet', name: 'Helmet', w: 2, h: 2 },
  { slot: 'headset', name: 'Headset', w: 2, h: 2 },
  { slot: 'sidearm', name: 'Sidearm', w: 3, h: 2 },
  { slot: 'knife', name: 'Knife', w: 2, h: 2 },
  { slot: 'bodyArmor', name: 'Armor', w: 3, h: 3 },
  { slot: 'rig', name: 'Rig', w: 3, h: 3 },
  { slot: 'backpack', name: 'Backpack', w: 3, h: 3 },
];

export function Worn({
  profile,
  picked,
  onPick,
  find,
}: {
  profile: Profile;
  picked: Picked | null;
  onPick: (p: Picked) => void;
  find: string;
}): ReactNode {
  const { items } = useBoard();
  const g = profile.gear;
  const q = find.trim().toLowerCase();
  const inside = (name: string, at: string, grid: Grid | null | undefined): ReactNode =>
    grid && (
      <section className="bag">
        <h4>{name}</h4>
        <GridView
          grid={grid}
          at={{ in: at, path: [] }}
          picked={picked}
          onPick={onPick}
          find={find}
        />
      </section>
    );
  return (
    <div className="worn">
      <div className="slots">
        {SLOTS.map(({ slot, name, w, h }) => {
          const item = g[slot];
          const at = { in: slot, path: [] };
          return (
            <div key={slot} className="slot" style={{ width: w * CELL, height: h * CELL }}>
              {item ? (
                <Tile
                  item={item}
                  width={w * CELL}
                  height={h * CELL}
                  selected={!!picked && samePath(picked.at, at)}
                  dim={!!q && !matches(item, q, (id) => items.get(id)?.name ?? id)}
                  onClick={() => onPick({ at, item })}
                />
              ) : (
                <span className="slot-empty">{name}</span>
              )}
            </div>
          );
        })}
      </div>
      <div className="bags">
        {inside('Pockets', 'pockets', g.pockets)}
        {inside('Vault', 'vault', g.vault)}
        {inside('In the rig', 'rig', g.rig?.grid)}
        {inside('In the backpack', 'backpack', g.backpack?.grid)}
      </div>
      {!!g.quest?.length && (
        <section className="bag">
          <h4>Quest items</h4>
          <div className="quest-pouch">
            {g.quest.map((s, i) => (
              <Tile
                key={i}
                item={s}
                width={CELL * 2}
                height={CELL}
                selected={!!picked && samePath(picked.at, { in: 'quest', path: [i] })}
                dim={false}
                onClick={() => onPick({ at: { in: 'quest', path: [i] }, item: s })}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

/** What's at a path in a profile now. */
export function itemIn(p: Profile, at: ItemPath): Item | null {
  if (at.in === 'quest') return p.gear.quest?.[at.path[0] ?? -1] ?? null;
  let grid: Grid | null | undefined;
  let item: Item | null = null;
  if (at.in.startsWith('stash:')) grid = p.stash[Number(at.in.slice(6))];
  else if (at.in === 'pockets' || at.in === 'vault') grid = p.gear[at.in];
  else {
    item = p.gear[at.in as GearSlot];
    grid = item?.grid;
  }
  for (const i of at.path) {
    item = grid?.items[i]?.item ?? null;
    grid = item?.grid;
  }
  return item;
}

/** The picked item up close, and taking it. */
export function PickedItem({
  picked,
  onPick,
  onEdit,
  onClose,
}: {
  picked: Picked;
  onPick: (p: Picked) => void;
  onEdit: (e: Edit) => void;
  onClose: () => void;
}): ReactNode {
  const { items, canEdit } = useBoard();
  const { item, at } = picked;
  const [count, setCount] = useState(item.count);
  const def = items.get(item.item);
  const name = (id: string): string => items.get(id)?.name ?? id;
  const parts = [
    ...Object.values(item.attachments ?? {}),
    item.fitted?.item,
    item.plates?.front?.item,
    item.plates?.back?.item,
  ].filter((x): x is string => !!x);
  const full = def && 'durability' in def ? def.durability : undefined;
  const take = (n?: number): void =>
    onEdit({ type: 'take', at, item: item.item, ...(n !== undefined && { count: n }) });
  return (
    <aside className="side">
      <header className="side-head">
        <h3>{def?.name ?? item.item}</h3>
        <button className="quiet" onClick={onClose}>
          Close
        </button>
      </header>
      <div
        className="picked-art"
        style={{ ['--rarity' as string]: def ? colorOf(def) : '#b8423a' }}
      >
        <ItemPicture item={item} />
      </div>
      <dl className="facts">
        <dt>Rarity</dt>
        <dd>{def?.rarity ?? 'unknown item'}</dd>
        {item.count > 1 && (
          <>
            <dt>Count</dt>
            <dd>{item.count}</dd>
          </>
        )}
        {def && (
          <>
            <dt>Sells for</dt>
            <dd>{cash(sellPrice(items, item))}</dd>
          </>
        )}
        {item.durability !== undefined && (
          <>
            <dt>Durability</dt>
            <dd>
              {Math.round(item.durability)}
              {full !== undefined && ` of ${item.max ?? full}`}
            </dd>
          </>
        )}
        {item.left !== undefined && (
          <>
            <dt>Left</dt>
            <dd>{Math.floor(item.left)}</dd>
          </>
        )}
        {!!item.mag && (
          <>
            <dt>Loaded</dt>
            <dd>
              {item.mag}
              {item.loaded && ` × ${name(item.loaded)}`}
            </dd>
          </>
        )}
        {item.found && (
          <>
            <dt>Found in raid</dt>
            <dd>yes</dd>
          </>
        )}
      </dl>
      {parts.length > 0 && (
        <>
          <h4>Fitted</h4>
          <ul className="fitted">
            {parts.map((id, i) => (
              <li key={i}>{name(id)}</li>
            ))}
          </ul>
        </>
      )}
      {item.grid && (
        <>
          <h4>Inside</h4>
          {item.grid.items.length ? (
            <GridView grid={item.grid} at={at} picked={null} onPick={onPick} cell={32} />
          ) : (
            <p className="muted">Empty</p>
          )}
        </>
      )}
      {canEdit && at.in !== 'knife' && (
        <div className="row side-act">
          {item.count > 1 && at.in !== 'quest' && (
            <input
              type="number"
              aria-label="How many to take"
              min={1}
              max={item.count}
              value={count}
              onChange={(e) => setCount(Number(e.target.value))}
            />
          )}
          <button
            className="danger"
            onClick={() => take(item.count > 1 && at.in !== 'quest' ? count : undefined)}
          >
            {item.grid?.items.length ? 'Take it and everything inside' : 'Take from player'}
          </button>
        </div>
      )}
    </aside>
  );
}

const KINDS: readonly { name: string; has: (d: ItemDef) => boolean }[] = [
  { name: 'All', has: () => true },
  { name: 'Guns', has: (d) => ['weapon', 'melee', 'grenade'].includes(d.type) },
  { name: 'Ammo', has: (d) => d.type === 'ammo' },
  { name: 'Parts', has: (d) => d.type === 'attachment' },
  {
    name: 'Armor',
    has: (d) => ['armor', 'plate', 'visor', 'headset', 'nightVision'].includes(d.type),
  },
  { name: 'Bags', has: (d) => d.type === 'container' },
  { name: 'Meds', has: (d) => d.type === 'med' || d.type === 'repair' },
  { name: 'Keys', has: (d) => d.type === 'key' },
  { name: 'Loot', has: (d) => d.type === 'loot' },
];
const SHOWN = 40;

/** Every item there is, to give. */
export function GiveItems({
  onEdit,
  onClose,
}: {
  onEdit: (e: Edit) => void;
  onClose: () => void;
}): ReactNode {
  const { items } = useBoard();
  const [find, setFind] = useState('');
  const [kind, setKind] = useState(KINDS[0]!);
  const [found, setFound] = useState(false);
  const list = useMemo(() => {
    // Those whose name starts with what's typed come first, then those with it in their name.
    const named = (d: ItemDef): number => {
      const at = d.name.toLowerCase().indexOf(find.trim().toLowerCase());
      return at === 0 ? 2 : at > 0 ? 1 : 0;
    };
    const words = find.toLowerCase().split(/\s+/).filter(Boolean);
    return [...items.values()]
      .filter(
        (d) =>
          kind.has(d) &&
          d.id !== VAULT_ITEM &&
          !isQuestItem(items, d.id) &&
          !isMoney(items, d.id) &&
          words.every((w) => d.name.toLowerCase().includes(w) || d.id.includes(w)),
      )
      .sort((a, b) => named(b) - named(a) || a.name.localeCompare(b.name));
  }, [items, find, kind]);
  return (
    <aside className="side">
      <header className="side-head">
        <h3>Give items</h3>
        <button className="quiet" onClick={onClose}>
          Close
        </button>
      </header>
      <input
        autoFocus
        type="search"
        placeholder="Search items"
        value={find}
        onChange={(e) => setFind(e.target.value)}
      />
      <div className="chips">
        {KINDS.map((k) => (
          <button key={k.name} className={k === kind ? 'on' : ''} onClick={() => setKind(k)}>
            {k.name}
          </button>
        ))}
      </div>
      <label className="check">
        <input type="checkbox" checked={found} onChange={(e) => setFound(e.target.checked)} />
        Mark as found in raid
      </label>
      <ul className="give">
        {list.slice(0, SHOWN).map((d) => (
          <GiveRow
            key={d.id}
            def={d}
            onGive={(count) => onEdit({ type: 'give', item: d.id, count, found })}
          />
        ))}
      </ul>
      {list.length > SHOWN && (
        <p className="muted">{list.length - SHOWN} more. Search to narrow it down.</p>
      )}
      {!list.length && <p className="muted">No items match.</p>}
    </aside>
  );
}

function GiveRow({ def, onGive }: { def: ItemDef; onGive: (n: number) => void }): ReactNode {
  const { items } = useBoard();
  const stack = stackSize(def);
  const [count, setCount] = useState(stack);
  return (
    <li>
      <span className="give-art" style={{ ['--rarity' as string]: colorOf(def) }}>
        <ItemPicture item={createItem(items, def.id)} />
      </span>
      <span className="give-name">
        {def.name}
        <small>{cash(def.value)}</small>
      </span>
      <input
        type="number"
        min={1}
        aria-label={`How many ${def.name}`}
        value={count}
        onChange={(e) => setCount(Number(e.target.value))}
      />
      <button onClick={() => onGive(count)}>Give</button>
    </li>
  );
}
