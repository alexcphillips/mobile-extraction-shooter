import {
  GUN_STATS,
  fits,
  isStockKit,
  type AttachmentDef,
  type ItemDb,
  type WeaponClass,
  type WeaponDef,
} from '@mes/shared';
import { STAT_NAMES, helps, signed, signedShare } from '../../stat-bars';
import { dropButton, sellButton } from '../buttons';
import { EFFECT_BARS, EffectRows, type EffectRow } from '../pieces/effect-rows';
import { SLOT_NAMES } from '../pieces/gun-parts';
import { GunList } from '../pieces/gun-list';
import { StatLines, type StatLine } from '../pieces/stat-lines';
import { SourceList } from '../pieces/usage-source';
import type { PanelContext, Section } from '../section';
import { sourceOf } from '../sources';

/*
 * Attachments (features/item-details/attachments.md): Sell and Source, Drop in a raid; the
 * effect rows, good first, each a bar stack sized against the biggest change of that stat
 * on any part; then Fits (the broadest true description, the guns in its tip) and an
 * optic's Zoom. Its type is the top block's Category. No equip button: a part goes on a gun by dragging it there.
 */

/** The platforms by name, as Fits says them. */
const PLATFORM_NAMES: Readonly<Record<string, string>> = {
  ar15: 'AR-15',
  ak: 'AK',
  'as-val': 'AS VAL',
  uzi: 'Uzi',
  glock: 'Glock',
};

/** The gun classes as Fits says them, plural. */
const CLASS_NAMES: Readonly<Record<WeaponClass, string>> = {
  assault: 'Assault rifles',
  smg: 'SMGs',
  shotgun: 'Shotguns',
  dmr: 'DMRs',
  sniper: 'Sniper rifles',
  lmg: 'LMGs',
  pistol: 'Pistols',
  special: 'Special guns',
};

/** At most this many guns are named one by one; more are counted. */
const NAMED_GUNS = 3;

/** "a, b and c". */
function and(parts: readonly string[]): string {
  return parts.length < 2
    ? (parts[0] ?? '')
    : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;
}

/** Lowercased to sit mid-sentence, unless it starts with an acronym ("SMGs"). */
const lower = (s: string): string => (/^[A-Z][a-z]/.test(s) ? s[0]!.toLowerCase() + s.slice(1) : s);

/** Class names as a list: the first capitalized, the rest mid-sentence. */
const classList = (cs: readonly WeaponClass[]): string =>
  and(cs.map((c, i) => (i ? lower(CLASS_NAMES[c]) : CLASS_NAMES[c])));

/** Guns players can hold (not the AI's own). */
function playerGuns(items: ItemDb): WeaponDef[] {
  return [...items.values()].filter((g): g is WeaponDef => g.type === 'weapon' && !g.spawns);
}

/** Every gun the part fits, by name. */
export function gunsFor(items: ItemDb, a: AttachmentDef): WeaponDef[] {
  return playerGuns(items)
    .filter((g) => fits(items, g, a))
    .sort((x, y) => x.name.localeCompare(y.name));
}

/** The broadest true description of the guns a part fits (attachments.md → Fits). */
export function fitsText(items: ItemDb, a: AttachmentDef): string {
  const slot = lower(SLOT_NAMES[a.slot as keyof typeof SLOT_NAMES] ?? a.slot);
  const any = `Any gun with ${/^[aeiou]/.test(slot) ? 'an' : 'a'} ${slot} slot`;
  const fitting = gunsFor(items, a);
  if (!fitting.length) return 'No gun yet';
  if (fitting.length <= NAMED_GUNS) return and(fitting.map((g) => g.name));
  const open = { ...a, weapons: undefined, platforms: undefined, classes: undefined };
  const withSlot = playerGuns(items).filter((g) => fits(items, g, open));
  const takes = new Set(fitting.map((g) => g.id));
  const left = withSlot.filter((g) => !takes.has(g.id));
  if (!left.length) return any;
  // By the classes it mostly fits, naming at most a few guns either way: "SMGs but the
  // K10", "Any gun with an optic slot but sniper rifles and the SVT-40".
  const kinds = [...new Set(withSlot.map((g) => g.class))].filter((c): c is WeaponClass => !!c);
  const most = kinds.filter((c) => {
    const all = withSlot.filter((g) => g.class === c);
    return all.filter((g) => takes.has(g.id)).length * 2 > all.length;
  });
  const missing = withSlot.filter((g) => !takes.has(g.id) && most.includes(g.class!));
  const extra = fitting.filter((g) => !most.includes(g.class!));
  if (most.length && missing.length + extra.length <= NAMED_GUNS) {
    const the = (gs: readonly WeaponDef[]) => `the ${and(gs.map((g) => g.name))}`;
    const rest = kinds.filter((c) => !most.includes(c));
    if (rest.length < most.length) {
      const but = [
        ...rest.map((c) => lower(CLASS_NAMES[c])),
        ...(missing.length ? [the(missing)] : []),
      ];
      return `${any}${but.length ? ` but ${and(but)}` : ''}${extra.length ? `, and ${the(extra)}` : ''}`;
    }
    return `${classList(most)}${missing.length ? ` but ${the(missing)}` : ''}${extra.length ? `, and ${the(extra)}` : ''}`;
  }
  const phrases: string[] = [];
  if (a.platforms) {
    const names = a.platforms.map((p) => PLATFORM_NAMES[p] ?? p.toUpperCase());
    phrases.push(`${and(names)} platform${names.length > 1 ? 's' : ''}`);
  }
  if (a.classes) phrases.push(...a.classes.map((c) => CLASS_NAMES[c]));
  const named = (a.weapons ?? []).map((id) => items.get(id)?.name ?? id);
  if (named.length) {
    if (named.length <= NAMED_GUNS) phrases.push(...named);
    else phrases.push(phrases.length ? `${named.length} more guns` : `${named.length} guns`);
  }
  return phrases.length > 1 && named.length > NAMED_GUNS
    ? `${phrases.slice(0, -1).join(', ')}, and ${phrases[phrases.length - 1]}`
    : and(phrases);
}

/** A part's changes, each as its size and whether it helps. */
interface Change {
  key: string;
  label: string;
  value: string;
  size: number;
  good: boolean;
}

/** The rounds a magazine part holds over the smallest own magazine of the guns it fits. */
function extraRounds(items: ItemDb, a: AttachmentDef): number {
  if (a.capacity === undefined) return 0;
  const own = gunsFor(items, a).map((g) => g.magazine);
  return own.length ? a.capacity - Math.min(...own) : 0;
}

function changesOf(items: ItemDb, a: AttachmentDef): Change[] {
  const m = a.mods ?? {};
  const out: Change[] = [];
  for (const stat of GUN_STATS) {
    const by = m[stat];
    if (by)
      out.push({
        key: stat,
        label: STAT_NAMES[stat],
        value: signed(by),
        size: Math.abs(by),
        good: helps(stat, by),
      });
  }
  const rounds = (m.magazine ?? 0) + extraRounds(items, a);
  if (rounds)
    out.push({
      key: 'magazine',
      label: 'Rounds',
      value: signed(rounds),
      size: Math.abs(rounds),
      good: rounds > 0,
    });
  if (m.aimTime && m.aimTime !== 1)
    out.push({
      key: 'aimTime',
      label: 'Aim time',
      value: signedShare(m.aimTime),
      size: Math.abs(m.aimTime - 1),
      good: m.aimTime < 1,
    });
  if (m.reloadTime && m.reloadTime !== 1)
    out.push({
      key: 'reloadTime',
      label: 'Reload',
      value: signedShare(m.reloadTime),
      size: Math.abs(m.reloadTime - 1),
      good: m.reloadTime < 1,
    });
  return out;
}

/** The biggest change of each stat on any part a player can find, worked out once per item set. */
const biggestBy = new WeakMap<ItemDb, ReadonlyMap<string, number>>();
function biggest(items: ItemDb): ReadonlyMap<string, number> {
  const known = biggestBy.get(items);
  if (known) return known;
  const map = new Map<string, number>();
  for (const d of items.values())
    if (d.type === 'attachment')
      for (const c of changesOf(items, d)) map.set(c.key, Math.max(map.get(c.key) ?? 0, c.size));
  biggestBy.set(items, map);
  return map;
}

/** The effect rows: one per stat the part changes, good first, bars against the biggest. */
export function effects(items: ItemDb, a: AttachmentDef): EffectRow[] {
  const top = biggest(items);
  return changesOf(items, a)
    .map((c) => ({
      label: c.label,
      value: c.value,
      tone: c.good ? ('gain' as const) : ('danger' as const),
      bars: Math.max(1, Math.round((c.size / (top.get(c.key) || c.size)) * EFFECT_BARS)),
    }))
    .sort((x, y) => (x.tone === y.tone ? 0 : x.tone === 'gain' ? -1 : 1));
}

export function attachmentSection(ctx: PanelContext): Section {
  const { items, player } = ctx;
  const a = ctx.def as AttachmentDef;
  const guns = gunsFor(items, a);
  const lines: StatLine[] = [
    {
      label: 'Fits',
      value: fitsText(items, a),
      tip: (
        <GunList
          guns={guns.map((g) => ({ id: g.id, name: g.name }))}
          onOpen={ctx.show}
          empty="No gun takes it yet."
        />
      ),
    },
  ];
  if (a.optic) lines.push({ label: 'Zoom', value: `${a.optic.zoom}×` });
  if (a.model.light)
    lines.push({ label: 'Light', value: 'Lights the dark and dazzles, but shows where you are' });
  if (a.capacity !== undefined) lines.push({ label: 'Holds', value: `${a.capacity} rounds` });
  if (a.stock)
    lines.push({
      label: 'Length',
      value: `+${a.stock.length} cell${a.stock.length === 1 ? '' : 's'}${a.stock.foldedLength ? ` (${a.stock.foldedLength} folded)` : ''}`,
    });
  if (a.columns)
    lines.push({ label: 'Length', value: `+${a.columns} cell${a.columns === 1 ? '' : 's'}` });
  if (a.rows) lines.push({ label: 'Height', value: `+${a.rows} row${a.rows === 1 ? '' : 's'}` });
  if (isStockKit(a)) lines.push({ label: 'Foregrip', value: 'Built in: takes the foregrip slot' });
  return {
    buttons: [
      sellButton(ctx),
      { id: 'source', label: 'Source', icon: 'source', onPress: () => ctx.open('source') },
      dropButton(ctx.own),
    ],
    rows: (
      <>
        <EffectRows title="Effects" rows={effects(items, a)} />
        <StatLines lines={lines} />
      </>
    ),
    attached: (view) =>
      view === 'source'
        ? {
            title: 'Source',
            body: (
              <SourceList
                id={a.id}
                source={sourceOf(items, a.id, false, player)}
                inRaid={ctx.inRaid}
                onMarket={player?.goMarket && (() => player.goMarket!(a.id))}
              />
            ),
          }
        : null,
  };
}
