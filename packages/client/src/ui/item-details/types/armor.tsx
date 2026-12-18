import {
  bodyArmorOf,
  createItem,
  itemDef,
  mountsOn,
  type ArmorDef,
  type ContainerDef,
  type ItemDb,
  type ItemDef,
} from '@mes/shared';
import { itemPortrait } from '../../../render/item-portrait';
import { colorOf } from '../../levels';
import { dropButton, repairButton, sellButton } from '../buttons';
import { DurabilityValue, durabilityTip } from '../pieces/durability-bar';
import { EFFECT_BARS, EffectRows, type EffectRow } from '../pieces/effect-rows';
import { LevelTag } from '../pieces/gun-details';
import { PartTiles } from '../pieces/gun-parts';
import { ProtectionTip } from '../pieces/level-tip';
import { MountPanel, type MountPart } from '../pieces/mount-panel';
import { StatLines, type StatLine } from '../pieces/stat-lines';
import { SourceList } from '../pieces/usage-source';
import type { PanelButton, PanelContext, Section } from '../section';
import { sourceOf } from '../sources';

/*
 * Armor (features/item-details/armor.md): Equip or Swap (or Unequip), Sell, Source, night
 * vision and Drop in a raid; durability, protection level and what it protects, its effects,
 * and a helmet's mount tile with its attached panel.
 */

const pct = (f: number): string => `${Math.round(f * 100)}%`;
const signed = (f: number): string => `${f > 0 ? '+' : '−'}${pct(Math.abs(f))}`;

const ZONE_NAMES: Record<string, string> = { thorax: 'Chest', stomach: 'Stomach' };

/** The number penalties armor can have, each as how bad it is (0: none). */
const PENALTIES = {
  moveSpeed: (a: ArmorDef) => 1 - (a.moveSpeed ?? 1),
  aimTime: (a: ArmorDef) => (a.aimTime ?? 1) - 1,
  hearing: (a: ArmorDef) => Math.max(0, -(a.hearing ?? 0)),
  noise: (a: ArmorDef) => (a.noise ?? 1) - 1,
  edge: (a: ArmorDef) => a.mask?.edge ?? 0,
  vignette: (a: ArmorDef) => (a.vision?.shape ? 0 : (a.vision?.vignette ?? 0)),
};
type Penalty = keyof typeof PENALTIES;

/**
 * A bag or rig as the armor rows read it (ID-9): its burden, and an armored rig's armor as
 * body armor. Never shown as armor itself.
 */
export function asArmor(c: ContainerDef): ArmorDef {
  return {
    ...c,
    ...c.armor,
    type: 'armor',
    slot: 'body',
    level: c.armor?.level ?? 0,
    durability: c.armor?.durability ?? 0,
  } as unknown as ArmorDef;
}

// The worst of each penalty on any worn gear, per item db: a bar stack scales against it.
const worstCache = new WeakMap<ItemDb, Record<Penalty, number>>();
function worst(items: ItemDb): Record<Penalty, number> {
  let w = worstCache.get(items);
  if (w) return w;
  w = { moveSpeed: 0, aimTime: 0, hearing: 0, noise: 0, edge: 0, vignette: 0 };
  for (const d of items.values())
    if (d.type === 'armor' || (d.type === 'container' && d.slot !== 'vault'))
      for (const k of Object.keys(PENALTIES) as Penalty[])
        w[k] = Math.max(w[k], PENALTIES[k](d.type === 'armor' ? d : asArmor(d)));
  worstCache.set(items, w);
  return w;
}

/** A visor's or goggles' short details. */
function mountFacts(def: ItemDef, durability?: number): string {
  if (def.type === 'visor') {
    const view = def.vision.shape ? 'narrows the view' : 'darkens the edges';
    return `Lv.${def.level} · ${Math.ceil(durability ?? def.durability)}/${def.durability} · ${view}`;
  }
  if (def.type === 'nightVision')
    return `${def.gain}× brighter · ${def.shape === 'dual' ? 'two tubes' : 'one tube'}`;
  return '';
}

export function effects(items: ItemDb, a: ArmorDef, fitted: ItemDef | null): EffectRow[] {
  const w = worst(items);
  const bars = (k: Penalty): number =>
    Math.max(1, Math.round((PENALTIES[k](a) / (w[k] || 1)) * EFFECT_BARS));
  const out: EffectRow[] = [];
  if ((a.hearing ?? 0) > 0) out.push({ label: 'Hearing', value: signed(a.hearing!), tone: 'gain' });
  const number: [Penalty, string, string][] = [
    ['moveSpeed', 'Move speed', signed((a.moveSpeed ?? 1) - 1)],
    ['aimTime', 'Aim time', signed((a.aimTime ?? 1) - 1)],
    ['hearing', 'Hearing', signed(a.hearing ?? 0)],
    ['noise', 'Footsteps heard further', signed((a.noise ?? 1) - 1)],
    ['edge', 'View hidden each side', pct(a.mask?.edge ?? 0)],
    ['vignette', 'Darker at the edges', pct(a.vision?.vignette ?? 0)],
  ];
  for (const [k, label, value] of number)
    if (PENALTIES[k](a) > 0) out.push({ label, value, tone: 'danger', bars: bars(k) });
  if (a.vision?.shape)
    out.push({
      label: a.vision.shape === 'slit' ? 'A narrow visor slit' : 'Cheek guards in view',
      tone: 'danger',
    });
  if (a.blocksHeadset) out.push({ label: 'No headset with it', tone: 'danger' });
  if (a.blocksRig) out.push({ label: 'No chest rig over it', tone: 'danger' });
  if (a.mask?.muffle) out.push({ label: 'Muffles sound', tone: 'danger' });
  if (fitted?.type === 'visor')
    out.push({
      label: fitted.vision.shape ? 'Visor narrows the view' : 'Visor darkens the edges',
      tone: 'danger',
    });
  return out;
}

/** What it protects: "Chest, Stomach"; a helmet "Head, Face (visor Lv.3)". */
export function protects(a: ArmorDef, fitted: ItemDef | null): string {
  if (a.slot === 'body') return (bodyArmorOf(a)?.zones ?? []).map((z) => ZONE_NAMES[z]).join(', ');
  if (fitted?.type === 'visor') return `Head, Face (visor Lv.${fitted.level})`;
  return a.coversFace ? 'Head, Face' : 'Head';
}

export function armorSection(ctx: PanelContext): Section {
  const { items, item, inRaid, own, player } = ctx;
  const a = ctx.def as ArmorDef;
  const actions = own?.armor;
  const goItems = inRaid ? undefined : player?.goItems;
  const fitted = item.fitted ? itemDef(items, item.fitted.item) : null;
  const hasMount = a.slot === 'helmet' && (!!a.visor || !!a.nightVision);
  const now = item.durability ?? a.durability;
  const max = item.max ?? a.durability;
  const wear = actions?.wear;

  const buttons: (PanelButton | null)[] = [
    wear
      ? {
          id: 'wear',
          label: wear.label,
          icon: 'equip',
          outOfRaid: true,
          why: wear.why,
          note: wear.off.length ? `Takes off ${wear.off.join(', ')}` : undefined,
          onPress: wear.run,
        }
      : null,
    sellButton(ctx),
    { id: 'source', label: 'Source', icon: 'source', onPress: () => ctx.open('source') },
    repairButton(own),
    actions?.nightVision
      ? {
          id: 'nv',
          label: actions.nightVision.on ? 'Night vision off' : 'Night vision on',
          icon: 'eye',
          inRaid: true,
          onPress: actions.nightVision.run,
        }
      : null,
    dropButton(own),
  ];

  const lines: StatLine[] = [
    {
      label: 'Durability',
      value: <DurabilityValue now={now} max={max} start={a.durability} />,
      tip: durabilityTip(max, a.durability),
    },
    {
      label: 'Protection level',
      value: <LevelTag level={a.level} />,
      tip: <ProtectionTip level={a.level} />,
    },
    { label: 'Protects', value: protects(a, fitted) },
  ];
  const mountLabel = [a.visor && 'Visor', a.nightVision && 'NVG'].filter(Boolean).join(' / ');
  const mountMarket =
    a.visor && a.nightVision ? 'Visors and night vision' : a.visor ? 'Visors' : 'Night vision';
  const fits = hasMount ? [...items.values()].filter((d) => mountsOn(a, d)).map((d) => d.id) : [];
  const fittedPart: MountPart | null =
    item.fitted && fitted
      ? {
          id: fitted.id,
          name: fitted.name,
          facts: mountFacts(fitted, item.fitted.durability),
          picture: itemPortrait(items, createItem(items, fitted.id)),
          color: colorOf(fitted),
        }
      : null;

  return {
    buttons,
    rows: (
      <>
        <StatLines lines={lines} />
        <EffectRows title="Effects" rows={effects(items, a, fitted)} />
        {hasMount && (
          <PartTiles
            title="Mounts"
            tiles={[
              {
                key: 'mount',
                label: mountLabel,
                part:
                  item.fitted && fitted
                    ? {
                        id: fitted.id,
                        name: fitted.name,
                        picture: itemPortrait(items, createItem(items, fitted.id)),
                        color: colorOf(fitted),
                      }
                    : null,
                blocked: false,
                open: ctx.view === 'mount',
              },
            ]}
            onOpen={() => ctx.open('mount')}
            onTakeOff={
              actions
                ? (_k, part) => {
                    actions.takeOff(part, actions.stashOpen);
                    ctx.close();
                  }
                : undefined
            }
          />
        )}
      </>
    ),
    attached: (view) => {
      if (view === 'source')
        return {
          title: 'Source',
          body: (
            <SourceList
              id={a.id}
              source={sourceOf(items, a.id, false, player)}
              inRaid={inRaid}
              onMarket={player?.goMarket && (() => player.goMarket!(a.id))}
            />
          ),
        };
      if (view !== 'mount' || !hasMount) return null;
      return {
        title: mountLabel,
        body: (
          <MountPanel
            fitted={fittedPart}
            choices={(actions?.mountChoices ?? []).map((c) => {
              const d = itemDef(items, c.id);
              return {
                ...c,
                name: d.name,
                facts: mountFacts(d),
                picture: itemPortrait(items, createItem(items, d.id)),
                color: colorOf(d),
              };
            })}
            onUnequip={
              fittedPart && actions
                ? () => {
                    actions.takeOff(fittedPart.id, false);
                    ctx.close();
                  }
                : undefined
            }
            repair={
              fittedPart && own?.repair && fitted?.type === 'visor'
                ? {
                    why: own.repair.why('fitted'),
                    run: () => {
                      own.repair!.run('fitted');
                      ctx.close();
                    },
                  }
                : undefined
            }
            market={mountMarket}
            onMarket={goItems && fits.length ? () => goItems(fits, mountMarket) : undefined}
          />
        ),
      };
    },
  };
}
