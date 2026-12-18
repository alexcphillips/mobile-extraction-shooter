import { legacySection } from '../legacy';
import type { PanelContext, Section } from '../section';
import { ammoSection } from './ammo';
import { armorSection } from './armor';
import { attachmentSection } from './attachment';
import { bagSection } from './bag';
import { gunSection } from './gun';
import { materialSection } from './material';
import { medSection } from './med';
import { repairSection } from './repair';

/** Material items: loot with a category, the hangar's and barters' inputs (not money). */
export function isMaterial(ctx: PanelContext): boolean {
  const d = ctx.def;
  return d.type === 'loot' && !d.money && !!d.category;
}

/** The section for an item's type; a type without its own yet keeps today's rows. */
export function sectionFor(ctx: PanelContext): Section {
  if (isMaterial(ctx)) return materialSection(ctx);
  if (ctx.def.type === 'weapon') return gunSection(ctx);
  if (ctx.def.type === 'ammo') return ammoSection(ctx);
  if (ctx.def.type === 'armor') return armorSection(ctx);
  if (ctx.def.type === 'attachment') return attachmentSection(ctx);
  if (ctx.def.type === 'med') return medSection(ctx);
  if (ctx.def.type === 'repair') return repairSection(ctx);
  if (ctx.def.type === 'container' && ctx.def.slot !== 'vault') return bagSection(ctx);
  return legacySection(ctx);
}
