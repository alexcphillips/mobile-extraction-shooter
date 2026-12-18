import {
  ATTACHMENT_SLOTS,
  blockedBy,
  builtIn,
  caliberOf,
  createItem,
  createWeaponStats,
  firesRound,
  fitsIn,
  itemDef,
  loadedAmmo,
  magLevel,
  roundOf,
  weaponDef,
  weaponStats,
  type AttachmentDef,
  type AttachmentSlot,
  type WeaponState,
} from '@mes/shared';
import { itemPortrait } from '../../../render/item-portrait';
import { colorOf } from '../../levels';
import { dropButton, sellButton } from '../buttons';
import { AmmoRow } from '../pieces/ammo-row';
import { GunDetails } from '../pieces/gun-details';
import { PartTiles, SLOT_NAMES, SlotPanel, type SlotTile } from '../pieces/gun-parts';
import type { PanelButton, PanelContext, Section } from '../section';

/*
 * Guns (features/item-details/guns.md): Ammo, Equip or Unequip, Details and Sell, Fold for
 * a folding stock and Drop in a raid; the ammo row and the attachment tiles under them,
 * and a slot's attached panel.
 */

// Scratch for a gun's stats with its attachments.
const stats = createWeaponStats();

const tileOf = (ctx: PanelContext, id: string) => ({
  id,
  name: itemDef(ctx.items, id).name,
  picture: itemPortrait(ctx.items, createItem(ctx.items, id)),
  color: colorOf(itemDef(ctx.items, id)),
});

export function gunSection(ctx: PanelContext): Section {
  const { items, item, inRaid, own, player } = ctx;
  const gun = item as WeaponState;
  const def = weaponDef(items, gun.item);
  const caliber = caliberOf(items, def);
  const actions = own?.gun;
  const goItems = inRaid ? undefined : player?.goItems;
  const rounds = [...items.values()]
    .filter((d) => d.type === 'ammo' && firesRound(items, def, d.id))
    .map((d) => d.id);
  const view = ctx.view;

  const buttons: (PanelButton | null)[] = [
    goItems
      ? {
          id: 'ammo',
          label: 'Ammo',
          icon: 'cart',
          outOfRaid: true,
          ...(!rounds.length && { why: 'Nothing fires from it' }),
          onPress: () => goItems(rounds, `${caliber} rounds`),
        }
      : null,
    actions?.wear
      ? {
          id: 'wear',
          label: actions.wear.label,
          icon: 'equip',
          outOfRaid: true,
          why: actions.wear.why,
          onPress: actions.wear.run,
        }
      : null,
    { id: 'details', label: 'Details', icon: 'details', onPress: () => ctx.open('details') },
    sellButton(ctx),
    actions?.fold
      ? {
          id: 'fold',
          label: actions.fold.folded ? 'Unfold' : 'Fold',
          icon: 'split',
          onPress: actions.fold.run,
        }
      : null,
    dropButton(own),
  ];

  const capacity = weaponStats(items, gun, stats).magazine;
  const loaded = gun.mag > 0 ? roundOf(items, loadedAmmo(items, gun)) : null;
  const slots = ATTACHMENT_SLOTS.filter((s) => def.slots?.includes(s));
  const tiles: SlotTile<AttachmentSlot>[] = slots.map((slot) => {
    const part = gun.attachments?.[slot] ?? null;
    return {
      key: slot,
      label: SLOT_NAMES[slot],
      part: part ? tileOf(ctx, part) : null,
      blocked: !part && !!blockedBy(items, gun, slot),
      open: view === `part:${slot}`,
    };
  });
  // The gun's own magazine is part of it (ID-10): it never comes off.
  const takeOff = actions
    ? (slot: AttachmentSlot, part: string) => {
        if (builtIn(items, part)) return;
        actions.detach(slot, part, actions.stashOpen);
        ctx.close();
      }
    : undefined;

  return {
    buttons,
    rows: (
      <>
        <AmmoRow
          round={
            loaded
              ? {
                  name: loaded.name,
                  level: loaded.level,
                  picture: itemPortrait(items, createItem(items, loaded.id)),
                }
              : null
          }
          rounds={gun.mag}
          capacity={capacity}
          band={inRaid ? magLevel(gun.mag, capacity) : undefined}
          caliber={caliber}
          onUnload={actions?.unload ?? undefined}
        />
        <PartTiles
          title="Attachments"
          tiles={tiles}
          onOpen={(s) => ctx.open(`part:${s}`)}
          onTakeOff={takeOff}
        />
      </>
    ),
    attached: (v) => {
      if (!v.startsWith('part:')) return null;
      const slot = v.slice(5) as AttachmentSlot;
      const part = gun.attachments?.[slot] ?? null;
      const by = blockedBy(items, gun, slot);
      const fits = [...items.values()]
        .filter(
          (d): d is AttachmentDef =>
            d.type === 'attachment' && !d.factory && fitsIn(items, def, d, slot),
        )
        .map((d) => d.id);
      return {
        title: SLOT_NAMES[slot],
        body: (
          <SlotPanel
            items={items}
            gun={gun}
            slot={slot}
            fitted={part ? tileOf(ctx, part) : null}
            blockedBy={by && itemDef(items, by).name}
            choices={(actions?.choices(slot) ?? []).map((c) => ({ ...c, ...tileOf(ctx, c.id) }))}
            onUnequip={
              part && actions && !builtIn(items, part)
                ? () => {
                    actions.detach(slot, part, false);
                    ctx.close();
                  }
                : undefined
            }
            onMarket={
              goItems && fits.length ? () => goItems(fits, `${SLOT_NAMES[slot]} parts`) : undefined
            }
          />
        ),
      };
    },
    details: () => ({ title: def.name, body: <GunDetails items={items} item={gun} /> }),
  };
}
