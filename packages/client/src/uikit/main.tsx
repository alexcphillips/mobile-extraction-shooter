import { RARITIES, createItem, itemSize, type ItemDef } from '@mes/shared';
import { useState, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { loadItems } from '../content';
import { itemPortrait } from '../render/item-portrait';
import {
  Button,
  ChipRow,
  CountBadge,
  Empty,
  IconButton,
  InventoryTile,
  ItemCard,
  ListRow,
  Locked,
  Modal,
  Money,
  Panel,
  TabBar,
  Tag,
  TopBar,
} from '../ui/kit';
import { colorOf } from '../ui/levels';
import './uikit.css';

/*
 * The UI kit's proving page (UI-3): every shared piece (docs/ui.md) on real items, inside
 * the `.raid` page class the screens use, so the old blanket rules are in play too. Dev
 * only, at /uikit.html; not part of the game's build. `?modal` opens the modal on load.
 */

const items = loadItems();

/** The first item that passes, for showing a kind of tile. */
function find(test: (d: ItemDef, size: readonly [number, number]) => boolean): ItemDef {
  for (const d of items.values()) if (test(d, d.size)) return d;
  throw new Error('no item for the proving page');
}

/** An item's picture: square for a card, its own shape for a tile. */
function art(def: ItemDef, tile = false): string | null {
  const item = createItem(items, def.id, 1);
  return itemPortrait(items, item, tile ? itemSize(items, item) : undefined);
}

const ammo = find((d) => d.type === 'ammo' && !!d.shortName);
const wide = find((d, [w, h]) => w === 2 && h === 1 && d.type !== 'ammo');
const tall = find((d, [w, h]) => w === 1 && h === 2);
const gun = find((d, [w, h]) => d.type === 'weapon' && w >= 4 && h === 2);
const big = find((d, [w, h]) => w === 2 && h === 2);
const longName = find((d, [w]) => w === 1 && d.name.length > 18 && !!d.shortName);
const byRarity = RARITIES.map((r) => find((d) => d.rarity === r && d.type !== 'ammo'));

const CHIPS = [
  'All',
  'Weapons',
  'Ammo',
  'Magazines',
  'Armor',
  'Rigs',
  'Backpacks',
  'Meds',
  'Food',
  'Keys',
  'Barter goods',
  'Attachments',
].map((label) => ({ id: label.toLowerCase(), label }));

function Proof(): ReactNode {
  const [tab, setTab] = useState('browse');
  const [chip, setChip] = useState('all');
  const [busy, setBusy] = useState(false);
  const [modal, setModal] = useState<null | 'plain' | 'destructive'>(
    new URLSearchParams(location.search).has('modal') ? 'plain' : null,
  );
  const tile = (def: ItemDef, extra: { count?: number; favorite?: boolean } = {}): ReactNode => (
    <InventoryTile
      name={def.name}
      shortName={def.shortName}
      w={def.size[0]}
      h={def.size[1]}
      rarity={colorOf(def)}
      art={art(def, true)}
      {...extra}
    />
  );
  return (
    <div className="raid">
      <TopBar
        overline="Vendor"
        title="UI kit"
        onBack={() => {}}
        money={1_284_500}
        xp={4200}
        current="market"
        onLink={() => {}}
      />
      <TabBar
        tabs={[
          { id: 'browse', label: 'Browse' },
          { id: 'sell', label: 'Sell' },
          { id: 'mine', label: 'My listings', count: 3 },
        ]}
        value={tab}
        onChange={setTab}
      />
      <ChipRow chips={CHIPS} on={chip} onPick={setChip} label="Item kinds" />
      <div className="proof-grid">
        <Panel
          title="Buttons and badges"
          meta={
            <>
              Slots <b>3</b> / 5
            </>
          }
          foot={
            <>
              <Button>Cancel</Button>
              <Button kind="main" busy={busy} onClick={() => setBusy(true)}>
                Buy
              </Button>
            </>
          }
        >
          <div className="proof-line">
            <Button>Sell</Button>
            <Button disabled>Repair</Button>
            <Button busy>Saving</Button>
            <Button kind="danger" onClick={() => setModal('destructive')}>
              Discard
            </Button>
          </div>
          <div className="proof-line">
            <IconButton icon="stash" label="Stash" />
            <IconButton icon="vendors" label="Vendors" on />
            <IconButton icon="settings" label="Settings" disabled />
            <Button onClick={() => setModal('plain')}>Open modal</Button>
          </div>
          <div className="proof-line">
            <Tag kind="new">New</Tag>
            <Tag kind="lock">LV II</Tag>
            <span>
              Quests
              <CountBadge n={4} />
            </span>
          </div>
        </Panel>
        <Panel title="List rows" meta="Market">
          <ListRow
            name={gun.name}
            meta="3 listed · cheapest"
            value={<Money amount={48_250} />}
            onClick={() => {}}
          />
          <ListRow
            name={ammo.name}
            meta="×60"
            value={<Money amount={9_400} />}
            onClick={() => {}}
          />
          <ListRow
            name={big.name}
            meta="More than you have"
            value={<Money amount={1_240_000} short />}
            onClick={() => {}}
          />
          <ListRow
            name="Raid total"
            meta="Compact, a summary"
            value={<Money amount={168_120} compact />}
          />
          <ListRow name="Repairs" meta="A loss" value={<Money amount={-2_500} />} />
        </Panel>
        <Panel title="Item cards" meta="Each rarity">
          <div className="proof-cards">
            {byRarity.map((d, i) => (
              <ItemCard
                key={d.id}
                name={d.name}
                amount={i === 0 ? 30 : undefined}
                rarity={colorOf(d)}
                art={art(d)}
                price={<Money amount={1200 * (i + 1) ** 3} short={i === byRarity.length - 1} />}
                onClick={() => {}}
              />
            ))}
          </div>
        </Panel>
        <Panel title="Inventory tiles" meta="Fixed corners">
          <div className="proof-tiles">
            {tile(ammo, { count: 60 })}
            {tile(longName, { count: 2 })}
            {tile(ammo, { count: 7, favorite: true })}
            {tile(tall)}
            {tile(wide, { favorite: true })}
            {tile(big, { count: 3 })}
            {tile(gun)}
          </div>
        </Panel>
        <Panel
          title="Empty"
          meta={
            <>
              Listings <b>0</b>
            </>
          }
        >
          <Empty>Items you list on the market show here.</Empty>
        </Panel>
        <Panel title="Locked">
          <Locked requirement="Opens at level 3">
            <div className="proof-cards">
              {byRarity.slice(0, 3).map((d) => (
                <ItemCard
                  key={d.id}
                  name={d.name}
                  rarity={colorOf(d)}
                  art={art(d)}
                  price={<Money amount={5000} />}
                />
              ))}
            </div>
          </Locked>
        </Panel>
      </div>
      {modal && (
        <Modal
          title={modal === 'destructive' ? 'Discard item' : 'Sell 3 items'}
          destructive={modal === 'destructive'}
          onCancel={() => setModal(null)}
          actions={
            <>
              <Button onClick={() => setModal(null)}>Cancel</Button>
              {modal === 'destructive' ? (
                <Button kind="danger" onClick={() => setModal(null)}>
                  Discard
                </Button>
              ) : (
                <Button kind="main" onClick={() => setModal(null)}>
                  Sell
                </Button>
              )}
            </>
          }
        >
          {modal === 'destructive' ? (
            <p>The item is gone for good. Tapping outside doesn't close this.</p>
          ) : (
            <ListRow name={ammo.name} meta="×60" value={<Money amount={9_400} />} />
          )}
        </Modal>
      )}
    </div>
  );
}

createRoot(document.getElementById('uikit')!).render(<Proof />);
