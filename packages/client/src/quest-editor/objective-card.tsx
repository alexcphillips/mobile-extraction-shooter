import {
  CONDITIONS_FOR,
  FACTIONS,
  GUN_STATS,
  HIT_PARTS,
  OBJECTIVE_KINDS,
  STATUSES,
  USE_ACTIONS,
  KNIFE_ID,
  objectiveText,
  type ItemDb,
  type ObjectiveKind,
  type QuestConditions,
  type QuestObjective,
  type QuestZoneRef,
} from '@mes/shared';
import { useState, type ReactNode } from 'react';
import { Num, Text } from '../editor/fields';
import { ItemChip, ItemPicker } from '../loot-editor/item-picker';
import type { QuestEditor } from './editor';

/*
 * One objective in the quest editor's form: its kind, its step, the fields its kind
 * needs, and for raid kinds the modifiers (get out alive, in one raid, no kills of) and
 * the conditions that kind can use (CONDITIONS_FOR). The rules are in
 * features/vendors-and-quests.md → Objectives.
 */

type Objective = QuestObjective;

export const KIND_LABELS: Record<ObjectiveKind, string> = {
  eliminate: 'Eliminate',
  discover: 'Discover',
  investigate: 'Investigate',
  use: 'Place / mark / use',
  extract: 'Extract quest item',
  survive: 'Survive / extract',
  handOver: 'Hand over',
  pay: 'Pay money',
  build: 'Gun build',
  vendorLevel: 'Vendor level',
};

const STAT_LABELS: Record<string, string> = {
  recoilUp: 'Vertical recoil',
  recoilSide: 'Horizontal recoil',
  stability: 'Stability',
  handling: 'Handling',
  hipFire: 'Hip-fire',
  accuracy: 'Accuracy',
  range: 'Range',
  loudness: 'Loudness',
};

const STATUS_LABELS: Record<string, string> = {
  brokenLimb: 'Broken limb',
  bleeding: 'Bleeding',
};

// Filtered item lists, made once per item db.
const filtered = new WeakMap<object, Map<string, ItemDb>>();
export function itemsOf(items: ItemDb, key: string, keep: (t: string, v: number) => boolean) {
  let m = filtered.get(items);
  if (!m) filtered.set(items, (m = new Map()));
  let out = m.get(key);
  if (!out) m.set(key, (out = new Map([...items].filter(([, d]) => keep(d.type, d.value)))));
  return out;
}
const handable = (items: ItemDb) => itemsOf(items, 'hand', (t) => t !== 'quest');
export const questItems = (items: ItemDb) => itemsOf(items, 'quest', (t) => t === 'quest');
const guns = (items: ItemDb) => itemsOf(items, 'gun', (t) => t === 'weapon');
/** The knife, which kills but isn't an item (shared sim/knife.ts). */
const KNIFE_CHOICE = { id: KNIFE_ID, name: 'Knife' };
const parts = (items: ItemDb) => itemsOf(items, 'parts', (t) => t === 'attachment');
const wearable = (items: ItemDb) =>
  itemsOf(items, 'wear', (t) =>
    ['armor', 'container', 'headset', 'nightVision', 'visor', 'attachment', 'weapon'].includes(t),
  );

/** An objective's line, or what's wrong with it (a missing item). */
export function safeText(editor: QuestEditor, o: Objective): string {
  try {
    return objectiveText(editor.world.items, o);
  } catch {
    return o.type === 'investigate' ? o.text : `(missing item)`;
  }
}

/** Several items as chips, each removable, and a + to add more. */
export function ItemList(props: {
  label: string;
  items: ItemDb;
  /** Something to pick that isn't an item, with a button of its own. */
  also?: { id: string; name: string };
  value: readonly string[] | undefined;
  onChange: (ids: string[] | undefined) => void;
}) {
  const [open, setOpen] = useState(false);
  const { also } = props;
  const value = props.value ?? [];
  const set = (ids: string[]) => props.onChange(ids.length ? ids : undefined);
  return (
    <div className="ed-field">
      {props.label}
      <div className="qe-chips">
        {value.map((id) => (
          <button key={id} onClick={() => set(value.filter((x) => x !== id))} title="Remove">
            {id === also?.id ? also.name : (props.items.get(id)?.name ?? `${id} ⚠`)} ×
          </button>
        ))}
        <span className="le-chip-wrap">
          <button className="qe-add" onClick={() => setOpen(true)}>
            + item
          </button>
          {open && (
            <ItemPicker
              items={props.items}
              multi
              onPick={(ids) => set([...new Set([...value, ...ids])])}
              close={() => setOpen(false)}
            />
          )}
        </span>
        {also && !value.includes(also.id) && (
          <button className="qe-add" onClick={() => set([...value, also.id])}>
            + {also.name.toLowerCase()}
          </button>
        )}
      </div>
    </div>
  );
}

/** A "+ item" button that picks one item. */
function AddOne(props: { items: ItemDb; onPick: (id: string) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <span className="le-chip-wrap">
      <button className="qe-add" onClick={() => setOpen(true)}>
        + item
      </button>
      {open && (
        <ItemPicker
          items={props.items}
          onPick={([id]) => id && props.onPick(id)}
          close={() => setOpen(false)}
        />
      )}
    </span>
  );
}

/** Toggle chips over a fixed list. */
function ChipSet(props: {
  label: string;
  options: readonly string[];
  names?: (id: string) => string;
  value: readonly string[] | undefined;
  onChange: (v: string[] | undefined) => void;
  /** What none ticked means. */
  none?: string;
}) {
  const value = props.value ?? [];
  const all = [...new Set([...props.options, ...value])];
  return (
    <div className="ed-field">
      {props.label}
      <div className="qe-chips">
        {all.map((o) => (
          <button
            key={o}
            className={value.includes(o) ? 'ed-on' : undefined}
            title={props.options.includes(o) ? undefined : 'Not in content'}
            onClick={() => {
              const next = value.includes(o) ? value.filter((x) => x !== o) : [...value, o];
              props.onChange(next.length ? next : undefined);
            }}
          >
            {props.names?.(o) ?? o}
            {!props.options.includes(o) && ' ⚠'}
          </button>
        ))}
        {!value.length && props.none && <span className="ed-note">{props.none}</span>}
      </div>
    </div>
  );
}

/** Enemy types and factions, as target chips. */
function Targets(props: {
  editor: QuestEditor;
  label: string;
  value: readonly string[] | undefined;
  none?: string;
  onChange: (v: string[] | undefined) => void;
}) {
  const { enemies } = props.editor.world;
  const options = [
    ...FACTIONS,
    ...[...enemies.keys()].filter((id) => !FACTIONS.includes(id as never)),
  ];
  const names = (id: string) =>
    (FACTIONS as readonly string[]).includes(id) ? `Any ${id}` : (enemies.get(id)?.name ?? id);
  return <ChipSet {...props} options={options} names={names} />;
}

/** A map picker from the maps with quest markers or zones. */
function MapPick(props: { editor: QuestEditor; value: string; onChange: (m: string) => void }) {
  const { markers, zones } = props.editor.world;
  const maps = [...markers.keys()];
  return (
    <label className="ed-field">
      Map
      <select value={props.value} onChange={(e) => props.onChange(e.target.value)}>
        {!maps.includes(props.value) && (
          <option value={props.value}>{props.value || '—'} (missing)</option>
        )}
        {maps.map((m) => (
          <option key={m} value={m}>
            {m} ({markers.get(m)!.length} markers, {zones.get(m)?.length ?? 0} zones)
          </option>
        ))}
      </select>
    </label>
  );
}

function MarkerPick(props: {
  editor: QuestEditor;
  map: string;
  value: string;
  onChange: (m: string) => void;
}) {
  const onMap = props.editor.world.markers.get(props.map) ?? [];
  return (
    <label className="ed-field">
      Quest marker (placed in the map editor)
      <select value={props.value} onChange={(e) => props.onChange(e.target.value)}>
        {!onMap.includes(props.value) && (
          <option value={props.value}>{props.value || '—'} (missing)</option>
        )}
        {onMap.map((m) => (
          <option key={m}>{m}</option>
        ))}
      </select>
    </label>
  );
}

/** A zone on a map, with optional floor and ceiling heights. */
function ZonePick(props: {
  editor: QuestEditor;
  map: string;
  label: string;
  value: QuestZoneRef | undefined;
  /** Offer "none", clearing it. */
  optional?: boolean;
  onChange: (z: QuestZoneRef | undefined) => void;
}) {
  const onMap = props.editor.world.zones.get(props.map) ?? [];
  const v = props.value;
  const ids = onMap.map((z) => z.id);
  return (
    <div className="ed-row qe-obj-row">
      <label className="ed-field">
        {props.label}
        <select
          value={v?.zone ?? ''}
          onChange={(e) =>
            props.onChange(e.target.value ? { ...v, zone: e.target.value } : undefined)
          }
        >
          {props.optional && <option value="">Anywhere</option>}
          {v && !ids.includes(v.zone) && <option value={v.zone}>{v.zone} (missing)</option>}
          {onMap.map((z) => (
            <option key={z.id} value={z.id}>
              {z.name}
              {z.extraction ? ' (extraction)' : ''}
            </option>
          ))}
        </select>
      </label>
      {v && (
        <>
          <Num
            label="Floor (m)"
            value={v.floor}
            placeholder="any"
            onChange={(n) => {
              const next = { ...v };
              if (n === undefined) delete next.floor;
              else next.floor = n;
              props.onChange(next);
            }}
          />
          <Num
            label="Ceiling (m)"
            value={v.ceiling}
            placeholder="any"
            onChange={(n) => {
              const next = { ...v };
              if (n === undefined) delete next.ceiling;
              else next.ceiling = n;
              props.onChange(next);
            }}
          />
        </>
      )}
    </div>
  );
}

/** The conditions a raid kind can use. */
function Conditions(props: {
  editor: QuestEditor;
  o: Objective;
  set: (c: (o: Objective) => void) => void;
}) {
  const { editor, o, set } = props;
  const { items } = editor.world;
  const allowed = CONDITIONS_FOR[o.type] ?? [];
  if (!allowed.length) return null;
  const c: QuestConditions = ('conditions' in o ? o.conditions : undefined) ?? {};
  const change = <K extends keyof QuestConditions>(k: K, v: QuestConditions[K] | undefined) =>
    set((x) => {
      const r = x as { conditions?: QuestConditions };
      const next = { ...(r.conditions ?? {}) };
      if (v === undefined) delete next[k];
      else next[k] = v;
      // A zone is on the condition's map: dropping the map drops it.
      if (k === 'map' && v === undefined) delete next.zone;
      if (Object.keys(next).length) r.conditions = next;
      else delete r.conditions;
    });
  const has = (k: keyof QuestConditions) => allowed.includes(k);
  const maps = [...editor.world.markers.keys()];
  return (
    <details className="qe-conditions" open={Object.keys(c).length > 0}>
      <summary>
        Conditions (all must hold){Object.keys(c).length ? ` · ${Object.keys(c).length}` : ''}
      </summary>
      {has('map') && (
        <label className="ed-field">
          On map
          <select value={c.map ?? ''} onChange={(e) => change('map', e.target.value || undefined)}>
            <option value="">Any map</option>
            {maps.map((m) => (
              <option key={m}>{m}</option>
            ))}
          </select>
        </label>
      )}
      {has('zone') && c.map && (
        <ZonePick
          editor={editor}
          map={c.map}
          label="Standing in zone"
          optional
          value={c.zone}
          onChange={(z) => change('zone', z)}
        />
      )}
      {has('weapons') && (
        <ItemList
          label="With any of these weapons"
          items={guns(items)}
          also={KNIFE_CHOICE}
          value={c.weapons}
          onChange={(v) => change('weapons', v)}
        />
      )}
      {has('attachments') && (
        <ItemList
          label="With all these fitted to the gun"
          items={parts(items)}
          value={c.attachments}
          onChange={(v) => change('attachments', v)}
        />
      )}
      {has('zoom') && (
        <div className="ed-row qe-obj-row">
          <Num
            label="Scope zoom at least (×)"
            value={c.zoom}
            min={1}
            placeholder="any"
            onChange={(n) => change('zoom', n)}
          />
        </div>
      )}
      {has('distance') && (
        <div className="ed-row qe-obj-row">
          <Num
            label="Min range (m)"
            value={c.distance?.min}
            min={0}
            placeholder="any"
            onChange={(n) => {
              const d = { ...c.distance };
              if (n === undefined) delete d.min;
              else d.min = n;
              change('distance', Object.keys(d).length ? d : undefined);
            }}
          />
          <Num
            label="Max range (m)"
            value={c.distance?.max}
            min={0}
            placeholder="any"
            onChange={(n) => {
              const d = { ...c.distance };
              if (n === undefined) delete d.max;
              else d.max = n;
              change('distance', Object.keys(d).length ? d : undefined);
            }}
          />
        </div>
      )}
      {has('hit') && (
        <ChipSet
          label="Killing hit to"
          options={HIT_PARTS}
          value={c.hit}
          none="anywhere"
          onChange={(v) => change('hit', v as QuestConditions['hit'])}
        />
      )}
      {has('wearing') && (
        <ItemList
          label="Wearing all of these"
          items={wearable(items)}
          value={c.wearing}
          onChange={(v) => change('wearing', v)}
        />
      )}
      {has('armorLevel') && (
        <div className="ed-row qe-obj-row">
          <Num
            label="Body armor level at least"
            value={c.armorLevel}
            min={1}
            placeholder="any"
            onChange={(n) =>
              change('armorLevel', n === undefined ? n : Math.min(6, Math.max(1, Math.round(n))))
            }
          />
        </div>
      )}
      {has('status') && (
        <ChipSet
          label="While you are"
          options={STATUSES}
          names={(s) => STATUS_LABELS[s] ?? s}
          value={c.status}
          none="any state"
          onChange={(v) => change('status', v as QuestConditions['status'])}
        />
      )}
    </details>
  );
}

/** Get out alive, in one raid, no kills of. */
function Modifiers(props: {
  editor: QuestEditor;
  o: Objective;
  set: (c: (o: Objective) => void) => void;
}) {
  const { editor, o, set } = props;
  if (!('survive' in o) && !CONDITIONS_FOR[o.type]) return null;
  const raid = o as Objective & { survive?: true; noKills?: string[]; oneRaid?: true };
  const flag = (k: 'survive' | 'oneRaid', on: boolean) =>
    set((x) => {
      const r = x as Record<string, unknown>;
      if (on) r[k] = true;
      else delete r[k];
    });
  return (
    <>
      <div className="ed-row qe-obj-row">
        {o.type !== 'survive' && o.type !== 'extract' && (
          <label className="qe-check">
            <input
              type="checkbox"
              checked={raid.survive === true}
              onChange={(e) => flag('survive', e.target.checked)}
            />
            Counts only if you get out alive
          </label>
        )}
        {o.type === 'eliminate' && (
          <label className="qe-check">
            <input
              type="checkbox"
              checked={raid.oneRaid === true}
              onChange={(e) => flag('oneRaid', e.target.checked)}
            />
            All in one raid
          </label>
        )}
      </div>
      <Targets
        editor={editor}
        label="Spoiled by killing (that raid counts nothing)"
        value={raid.noKills}
        none="nothing spoils it"
        onChange={(v) =>
          set((x) => {
            const r = x as { noKills?: string[] };
            if (v) r.noKills = v;
            else delete r.noKills;
          })
        }
      />
    </>
  );
}

export function ObjectiveCard(props: {
  editor: QuestEditor;
  o: Objective;
  index: number;
  count: number;
}) {
  const { editor, o, index } = props;
  const { items, vendors } = editor.world;
  const set = (change: (o: Objective) => void) => editor.editObjective(index, change);
  const move = (by: number) =>
    editor.edit((d) => {
      const [x] = d.objectives.splice(index, 1);
      d.objectives.splice(index + by, 0, x!);
    });
  const markers = editor.world.markers;
  const firstMarker = (map: string) => markers.get(map)?.[0] ?? '';

  let fields: ReactNode = null;
  switch (o.type) {
    case 'investigate':
      fields = (
        <>
          <MapPick
            editor={editor}
            value={o.map}
            onChange={(m) =>
              set((x) => x.type === 'investigate' && ((x.map = m), (x.marker = firstMarker(m))))
            }
          />
          <MarkerPick
            editor={editor}
            map={o.map}
            value={o.marker}
            onChange={(m) => set((x) => x.type === 'investigate' && (x.marker = m))}
          />
          <Text
            label="Text (what the quests page says)"
            value={o.text}
            onChange={(v) => v && set((x) => (x.text = v))}
          />
        </>
      );
      break;
    case 'handOver':
      fields = (
        <div className="ed-row qe-obj-row">
          <span className="ed-field">
            Item
            <ItemChip
              items={handable(items)}
              value={o.item}
              onPick={(id) => set((x) => x.type === 'handOver' && (x.item = id))}
            />
          </span>
          <Num
            label="Count"
            value={o.count}
            min={1}
            onChange={(v) =>
              set((x) => x.type === 'handOver' && (x.count = Math.max(1, Math.round(v ?? 1))))
            }
          />
          <label className="qe-check">
            <input
              type="checkbox"
              checked={o.foundInRaid === true}
              onChange={(e) =>
                set((x) => {
                  if (x.type !== 'handOver') return;
                  if (e.target.checked) x.foundInRaid = true;
                  else delete x.foundInRaid;
                })
              }
            />
            Found in raid only
          </label>
        </div>
      );
      break;
    case 'pay':
      fields = (
        <Num
          label="Amount ($)"
          value={o.amount}
          min={1}
          onChange={(v) =>
            set((x) => x.type === 'pay' && (x.amount = Math.max(1, Math.round(v ?? 1))))
          }
        />
      );
      break;
    case 'extract': {
      const onMap = markers.get(o.map) ?? [];
      fields = (
        <>
          <span className="ed-field">
            Quest item (spawns only while the quest is active)
            <ItemChip
              items={questItems(items)}
              value={o.item}
              onPick={(id) => set((x) => x.type === 'extract' && (x.item = id))}
            />
          </span>
          <MapPick
            editor={editor}
            value={o.map}
            onChange={(m) =>
              set((x) => {
                if (x.type !== 'extract') return;
                x.map = m;
                const f = firstMarker(m);
                x.spots = f ? [f] : [];
              })
            }
          />
          <ChipSet
            label="Spots it can spawn at (one picked at random each raid)"
            options={onMap}
            value={o.spots}
            none="No quest markers picked"
            onChange={(v) => set((x) => x.type === 'extract' && (x.spots = v ?? []))}
          />
          <Text
            label="Find step (optional, shown first; ticks while carrying it)"
            value={o.find ?? ''}
            placeholder="none"
            onChange={(v) =>
              set((x) => {
                if (x.type !== 'extract') return;
                if (v) x.find = v;
                else delete x.find;
              })
            }
          />
        </>
      );
      break;
    }
    case 'eliminate':
      fields = (
        <>
          <Num
            label="Count"
            value={o.count}
            min={1}
            onChange={(v) =>
              set((x) => x.type === 'eliminate' && (x.count = Math.max(1, Math.round(v ?? 1))))
            }
          />
          <Targets
            editor={editor}
            label="Targets (any of)"
            value={o.targets}
            none="anyone"
            onChange={(v) =>
              set((x) => {
                if (x.type !== 'eliminate') return;
                if (v) x.targets = v;
                else delete x.targets;
              })
            }
          />
        </>
      );
      break;
    case 'discover':
      fields = (
        <>
          <MapPick
            editor={editor}
            value={o.map}
            onChange={(m) =>
              set((x) => {
                if (x.type !== 'discover') return;
                x.map = m;
                x.where = { zone: editor.world.zones.get(m)?.[0]?.id ?? '' };
              })
            }
          />
          <ZonePick
            editor={editor}
            map={o.map}
            label="Zone (drawn in the map editor)"
            value={o.where}
            onChange={(z) => z && set((x) => x.type === 'discover' && (x.where = z))}
          />
        </>
      );
      break;
    case 'use':
      fields = (
        <>
          <div className="qe-seg">
            {USE_ACTIONS.map((a) => (
              <button
                key={a}
                className={o.action === a ? 'ed-on' : undefined}
                onClick={() => set((x) => x.type === 'use' && (x.action = a))}
              >
                {a}
              </button>
            ))}
          </div>
          <MapPick
            editor={editor}
            value={o.map}
            onChange={(m) =>
              set((x) => x.type === 'use' && ((x.map = m), (x.marker = firstMarker(m))))
            }
          />
          <MarkerPick
            editor={editor}
            map={o.map}
            value={o.marker}
            onChange={(m) => set((x) => x.type === 'use' && (x.marker = m))}
          />
          <div className="ed-row qe-obj-row">
            <Num
              label="Hold (s)"
              value={o.seconds}
              min={0}
              onChange={(v) => set((x) => x.type === 'use' && (x.seconds = Math.min(60, v ?? 0)))}
            />
            <Num
              label="Within (s from start)"
              value={o.within}
              min={1}
              placeholder="any time"
              onChange={(v) =>
                set((x) => {
                  if (x.type !== 'use') return;
                  if (v === undefined) delete x.within;
                  else x.within = Math.max(1, Math.round(v));
                })
              }
            />
          </div>
          <div className="ed-row qe-obj-row">
            <span className="ed-field">
              Item used up from what you carry
              {o.action === 'place' || o.action === 'stash' ? '' : ' (optional)'}
              {o.item ? (
                <span className="qe-chips">
                  <ItemChip
                    items={items}
                    value={o.item}
                    onPick={(id) => set((x) => x.type === 'use' && (x.item = id))}
                  />
                  <button
                    className="qe-x"
                    onClick={() =>
                      set((x) => {
                        if (x.type !== 'use') return;
                        delete x.item;
                        delete x.count;
                      })
                    }
                  >
                    ×
                  </button>
                </span>
              ) : (
                <AddOne
                  items={items}
                  onPick={(id) => set((x) => x.type === 'use' && (x.item = id))}
                />
              )}
            </span>
            {o.item && (
              <Num
                label="Count"
                value={o.count ?? 1}
                min={1}
                onChange={(v) =>
                  set((x) => {
                    if (x.type !== 'use') return;
                    const n = Math.max(1, Math.round(v ?? 1));
                    if (n > 1) x.count = n;
                    else delete x.count;
                  })
                }
              />
            )}
          </div>
        </>
      );
      break;
    case 'survive': {
      const exits = (editor.world.zones.get(o.map) ?? []).filter((z) => z.extraction);
      fields = (
        <>
          <MapPick
            editor={editor}
            value={o.map}
            onChange={(m) =>
              set((x) => {
                if (x.type !== 'survive') return;
                x.map = m;
                delete x.exits;
              })
            }
          />
          <ChipSet
            label="By any of these exits"
            options={exits.map((z) => z.id)}
            names={(id) => exits.find((z) => z.id === id)?.name ?? id}
            value={o.exits}
            none="any exit"
            onChange={(v) =>
              set((x) => {
                if (x.type !== 'survive') return;
                if (v) x.exits = v;
                else delete x.exits;
              })
            }
          />
          <Num
            label="Found-in-raid value brought out ($)"
            value={o.foundValue}
            min={1}
            placeholder="none needed"
            onChange={(v) =>
              set((x) => {
                if (x.type !== 'survive') return;
                if (v === undefined) delete x.foundValue;
                else x.foundValue = Math.max(1, Math.round(v));
              })
            }
          />
        </>
      );
      break;
    }
    case 'build':
      fields = (
        <>
          <span className="ed-field">
            Gun (handed over, with its parts)
            <ItemChip
              items={guns(items)}
              value={o.item}
              onPick={(id) => set((x) => x.type === 'build' && (x.item = id))}
            />
          </span>
          <ItemList
            label="With all these fitted"
            items={parts(items)}
            value={o.attachments}
            onChange={(v) =>
              set((x) => {
                if (x.type !== 'build') return;
                if (v) x.attachments = v;
                else delete x.attachments;
              })
            }
          />
          <div className="qe-label">Stat points (0–100, as the details panel shows)</div>
          <div className="qe-stats">
            {GUN_STATS.map((stat) => {
              const b = o.stats?.[stat];
              const bound = (k: 'min' | 'max', v: number | undefined) =>
                set((x) => {
                  if (x.type !== 'build') return;
                  const stats = { ...x.stats };
                  const next = { ...stats[stat] };
                  if (v === undefined) delete next[k];
                  else next[k] = Math.max(0, Math.min(100, Math.round(v)));
                  if (Object.keys(next).length) stats[stat] = next;
                  else delete stats[stat];
                  if (Object.keys(stats).length) x.stats = stats;
                  else delete x.stats;
                });
              return (
                <div key={stat} className="ed-row qe-obj-row">
                  <span className="qe-stat-name">{STAT_LABELS[stat] ?? stat}</span>
                  <Num
                    label="min"
                    value={b?.min}
                    min={0}
                    placeholder="—"
                    onChange={(v) => bound('min', v)}
                  />
                  <Num
                    label="max"
                    value={b?.max}
                    min={0}
                    placeholder="—"
                    onChange={(v) => bound('max', v)}
                  />
                </div>
              );
            })}
          </div>
        </>
      );
      break;
    case 'vendorLevel':
      fields = (
        <div className="ed-row qe-obj-row">
          <label className="ed-field">
            Vendor
            <select
              value={o.vendor}
              onChange={(e) => set((x) => x.type === 'vendorLevel' && (x.vendor = e.target.value))}
            >
              {!vendors.has(o.vendor) && <option value={o.vendor}>{o.vendor} (missing)</option>}
              {[...vendors.values()].map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name}
                </option>
              ))}
            </select>
          </label>
          <label className="ed-field">
            Level
            <select
              value={o.level}
              onChange={(e) =>
                set((x) => x.type === 'vendorLevel' && (x.level = Number(e.target.value)))
              }
            >
              {[2, 3, 4].map((l) => (
                <option key={l}>{l}</option>
              ))}
            </select>
          </label>
        </div>
      );
      break;
  }

  return (
    <div className="qe-objective">
      <div className="qe-obj-head">
        <select
          className="qe-kind"
          value={o.type}
          onChange={(e) => editor.retypeObjective(index, e.target.value as ObjectiveKind)}
        >
          {OBJECTIVE_KINDS.map((k) => (
            <option key={k} value={k}>
              {KIND_LABELS[k]}
            </option>
          ))}
        </select>
        <Num
          label="Step"
          value={o.step ?? 1}
          min={1}
          onChange={(v) =>
            set((x) => {
              const n = Math.max(1, Math.min(20, Math.round(v ?? 1)));
              if (n > 1) x.step = n;
              else delete x.step;
            })
          }
        />
        <span className="qe-obj-tools">
          <button onClick={() => move(-1)} disabled={index === 0} title="Up">
            ↑
          </button>
          <button onClick={() => move(1)} disabled={index === props.count - 1} title="Down">
            ↓
          </button>
          <button
            className="qe-x"
            onClick={() => editor.edit((d) => d.objectives.splice(index, 1))}
            disabled={props.count === 1}
            title={props.count === 1 ? 'A quest needs at least one objective' : 'Remove'}
          >
            ×
          </button>
        </span>
      </div>
      {fields}
      {CONDITIONS_FOR[o.type] !== undefined && (
        <>
          <Modifiers editor={editor} o={o} set={set} />
          <Conditions editor={editor} o={o} set={set} />
        </>
      )}
      {o.type !== 'investigate' && <OptionalText editor={editor} o={o} set={set} />}
    </div>
  );
}

/** An objective's own text, blank for its default (shown grayed). */
function OptionalText(props: {
  editor: QuestEditor;
  o: Objective;
  set: (c: (o: Objective) => void) => void;
}) {
  const { o } = props;
  const fallback = safeText(props.editor, { ...o, text: undefined } as Objective);
  return (
    <Text
      label="Text"
      value={o.text ?? ''}
      placeholder={fallback}
      onChange={(v) =>
        props.set((x) => {
          if (v) x.text = v;
          else delete x.text;
        })
      }
    />
  );
}
