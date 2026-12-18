import type { PanelContext, Section } from '../section';
import { ammoSection } from './ammo';
import { armorSection } from './armor';
import { attachmentSection } from './attachment';
import { bagSection } from './bag';
import { grenadeSection } from './grenade';
import { gunSection } from './gun';
import { headsetSection } from './headset';
import { nightVisionSection, visorSection } from './helmet-parts';
import { keySection } from './key';
import { materialSection } from './material';
import { medSection } from './med';
import { meleeSection } from './melee';
import { moneySection } from './money';
import { plainSection } from './plain';
import { questSection } from './quest';
import { repairSection } from './repair';

/** Material items: loot with a category, the hangar's and barters' inputs (not money). */
export function isMaterial(ctx: PanelContext): boolean {
  const d = ctx.def;
  return d.type === 'loot' && !d.money && !!d.category;
}

/**
 * The section for an item's type. Every type has its own: a new item type fails to compile
 * here until it gets one, so no item falls back to an older style of panel.
 */
export function sectionFor(ctx: PanelContext): Section {
  const d = ctx.def;
  switch (d.type) {
    case 'loot':
      if (d.money) return moneySection(ctx);
      return isMaterial(ctx) ? materialSection(ctx) : plainSection(ctx);
    case 'weapon':
      return gunSection(ctx);
    case 'ammo':
      return ammoSection(ctx);
    case 'armor':
      return armorSection(ctx);
    case 'attachment':
      return attachmentSection(ctx);
    case 'med':
      return medSection(ctx);
    case 'repair':
      return repairSection(ctx);
    case 'container':
      return bagSection(ctx);
    case 'grenade':
      return grenadeSection(ctx);
    case 'melee':
      return meleeSection(ctx);
    case 'key':
      return keySection(ctx);
    case 'headset':
      return headsetSection(ctx);
    case 'visor':
      return visorSection(ctx);
    case 'nightVision':
      return nightVisionSection(ctx);
    case 'quest':
      return questSection(ctx);
    default: {
      const none: never = d;
      throw new Error(`No item panel section for ${(none as { type: string }).type}`);
    }
  }
}
