import {
  OBJECTIVE_KINDS,
  objectiveMap,
  stackSize,
  XP,
  type ObjectiveKind,
  type VendorDef,
} from '@mes/shared';
import { useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { Num, Text } from '../editor/fields';
import { SearchPicker, type PickerEntry } from '../editor/search-picker';
import { ItemChip, ItemPicker } from '../loot-editor/item-picker';
import {
  ancestors,
  canRequire,
  descendants,
  layoutChains,
  rewireForDelete,
  unlocks,
} from './chain';
import type { QuestDoc, QuestEditor, QuestEditorState } from './editor';
import { ItemList, KIND_LABELS, ObjectiveCard, questItems, safeText } from './objective-card';

/*
 * The quest editor's page (2026-11-11): the chains as a lane per vendor, left to right in
 * the order they open, an arrow from each quest to those it unlocks (in the giving vendor's
 * color when it crosses to another vendor). Dragging from a card's right-hand dot onto
 * another card makes that one need it. The open quest's form is on the right; picking a
 * quest lights up everything before and after it in its chains.
 */

const CARD_W = 210;
const CARD_H = 74;
const COL_GAP = 56;
const ROW_GAP = 12;
const LANE_PAD = 14;
const HEAD_W = 150;

/** When a link drag last ended: the click that follows it isn't a click on the background. */
let droppedAt = 0;

/** A click on the background closes the open quest, unless it ends a drag. */
const deselect = (editor: QuestEditor, e: React.MouseEvent): void => {
  if (e.target === e.currentTarget && performance.now() - droppedAt > 250) editor.select('');
};

const money = (n: number): string => `$${Math.round(n).toLocaleString('en-US')}`;
const GRAY = '#8a939e';

export function QuestEditorPanel({ editor }: { editor: QuestEditor }) {
  const s = useSyncExternalStore(editor.subscribe, editor.getState);
  const [filter, setFilter] = useState('');
  const open = s.quests.get(s.current);
  const firstVendor = [...editor.world.vendors.keys()][0] ?? '';
  const status = s.message ?? (s.problem ? `Problem: ${s.problem}` : null);
  return (
    <div className="qe">
      <header className="qe-bar">
        <button
          className={s.unsaved.length ? 'ed-save ed-dirty' : 'ed-save'}
          disabled={s.saving}
          onClick={() => void editor.save()}
          title={s.unsaved.length ? `⌘S: ${s.unsaved.join(', ')}` : '⌘S'}
        >
          {s.saving
            ? 'Saving…'
            : s.unsaved.length
              ? `Save ${s.unsaved.length} quest${s.unsaved.length === 1 ? '' : 's'}`
              : 'Saved'}
        </button>
        <button onClick={() => editor.undo()} disabled={!s.canUndo} title="⌘Z">
          Undo
        </button>
        <button onClick={() => editor.redo()} disabled={!s.canRedo} title="⇧⌘Z">
          Redo
        </button>
        <button onClick={() => editor.create({ vendor: open?.vendor ?? firstVendor })}>
          + New quest
        </button>
        <input
          className="qe-filter"
          placeholder="Find a quest, item or map"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        />
        <span className="qe-count">{s.quests.size} quests</span>
        <nav className="qe-nav">
          <a className="ie-link" href="/editor">
            Map editor
          </a>
          <a className="ie-link" href="/item-editor">
            Item editor
          </a>
          <a className="ie-link" href="/loot-editor">
            Loot editor
          </a>
        </nav>
      </header>
      <div className="qe-body">
        <ChainView editor={editor} state={s} filter={filter} />
        {open && <QuestForm key={s.current} editor={editor} state={s} quest={open} />}
      </div>
      <div className={s.problem && !s.message ? 'ed-status ed-problem' : 'ed-status'}>
        {status ??
          'Click a quest to edit it. The + on either side makes a quest before or after it. Drag a quest onto the left or right half of another to move it there, or into another vendor’s row to give it to them. Drag a right-hand + onto a quest to add a requirement. ⌘S saves.'}
      </div>
    </div>
  );
}

/** A vendor's color, or gray. */
const colorOfVendor = (v: VendorDef | undefined): string => v?.color ?? GRAY;

/** A drag from a card's right-hand +: a click makes a quest after it, a drag links. */
interface LinkDrag {
  from: string;
  x: number;
  y: number;
  moved: boolean;
}

/** A card's body being dragged: onto a card's half (before or after it), or into a lane. */
interface MoveDrag {
  id: string;
  x: number;
  y: number;
  /** Where on the card it was picked up. */
  dx: number;
  dy: number;
  started: boolean;
  target:
    | { kind: 'card'; id: string; side: 'before' | 'after' }
    | { kind: 'lane'; vendor: string }
    | null;
}

function ChainView(props: { editor: QuestEditor; state: QuestEditorState; filter: string }) {
  const { editor, state: s } = props;
  const { vendors, items } = editor.world;
  const layout = useMemo(() => layoutChains(s.quests, [...vendors.keys()]), [s.quests, vendors]);
  const box = useRef<HTMLDivElement>(null);
  const [link, setLink] = useState<LinkDrag | null>(null);
  const [move, setMove] = useState<MoveDrag | null>(null);
  const [hover, setHover] = useState<string | null>(null);

  // Lane tops in pixels.
  const laneTop = new Map<string, number>();
  let y = 0;
  for (const lane of layout.lanes) {
    laneTop.set(lane.vendor, y);
    y += lane.rows * (CARD_H + ROW_GAP) - ROW_GAP + LANE_PAD * 2;
  }
  const height = y;
  // One spare column, so there's room to drop after the last quest.
  const width = HEAD_W + LANE_PAD + (layout.cols + 1) * (CARD_W + COL_GAP);
  const pos = new Map<string, { x: number; y: number }>();
  for (const c of layout.cards) {
    const q = s.quests.get(c.id)!;
    const lane = layout.lanes.find((l) => l.vendor === q.vendor)!;
    pos.set(c.id, {
      x: HEAD_W + LANE_PAD + c.col * (CARD_W + COL_GAP),
      y: laneTop.get(q.vendor)! + LANE_PAD + (c.row - lane.row) * (CARD_H + ROW_GAP),
    });
  }

  // What lights up: the open quest's chains.
  const focus = move?.started ? null : s.current || hover;
  const lit = useMemo(() => {
    if (!focus || !s.quests.has(focus)) return null;
    return new Set([focus, ...ancestors(s.quests, focus), ...descendants(s.quests, focus)]);
  }, [focus, s.quests]);
  const f = props.filter.trim().toLowerCase();
  const matches = (q: QuestDoc): boolean =>
    !f ||
    q.name.toLowerCase().includes(f) ||
    q.id.includes(f) ||
    q.description.toLowerCase().includes(f) ||
    q.objectives.some(
      (o) =>
        ('item' in o && !!o.item && (items.get(o.item)?.name.toLowerCase().includes(f) ?? false)) ||
        (objectiveMap(o)?.includes(f) ?? false) ||
        safeText(editor, o).toLowerCase().includes(f),
    );

  const local = (e: { clientX: number; clientY: number }) => {
    const r = box.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  /** What's under the pointer for a moved card. */
  const targetAt = (e: React.PointerEvent, id: string): MoveDrag['target'] => {
    const under = document.elementFromPoint(e.clientX, e.clientY);
    const card = under?.closest('[data-quest]');
    const other = card?.getAttribute('data-quest');
    if (card && other && other !== id) {
      const r = card.getBoundingClientRect();
      return {
        kind: 'card',
        id: other,
        side: e.clientX < r.left + r.width / 2 ? 'before' : 'after',
      };
    }
    if (card) return null;
    const vendor = under?.closest('[data-lane]')?.getAttribute('data-lane');
    return vendor && vendor !== s.quests.get(id)?.vendor && vendors.has(vendor)
      ? { kind: 'lane', vendor }
      : null;
  };
  const pointerMove = (e: React.PointerEvent) => {
    if (link) {
      const p = local(e);
      const moved = link.moved || Math.hypot(p.x - link.x, p.y - link.y) > 4;
      setLink({ from: link.from, ...p, moved });
    } else if (move) {
      const p = local(e);
      const started = move.started || Math.hypot(p.x - move.x, p.y - move.y) > 5;
      setMove({
        ...move,
        ...(started && p),
        started,
        target: started ? targetAt(e, move.id) : null,
      });
    }
  };
  const pointerUp = (e: React.PointerEvent) => {
    if (link) {
      setLink(null);
      droppedAt = performance.now();
      const from = s.quests.get(link.from);
      if (!link.moved) {
        if (from) editor.create({ vendor: from.vendor, after: link.from });
        return;
      }
      const el = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-quest]');
      const to = el?.getAttribute('data-quest');
      if (to && to !== link.from) editor.require(to, link.from);
    } else if (move) {
      setMove(null);
      if (!move.started) return;
      droppedAt = performance.now();
      const t = move.target;
      if (t?.kind === 'card') editor.move(move.id, t.id, t.side);
      else if (t?.kind === 'lane') editor.setVendor(move.id, t.vendor);
    }
  };
  const cancel = () => {
    setLink(null);
    setMove(null);
  };

  const edges: ReactNode[] = [];
  for (const q of s.quests.values()) {
    const to = pos.get(q.id);
    if (!to) continue;
    for (const r of q.requires ?? []) {
      const from = pos.get(r);
      const req = s.quests.get(r);
      if (!from || !req) continue;
      const cross = req.vendor !== q.vendor;
      const on = lit?.has(q.id) && lit.has(r);
      const x1 = from.x + CARD_W;
      const y1 = from.y + CARD_H / 2;
      const x2 = to.x - 6;
      const y2 = to.y + CARD_H / 2;
      const bend = Math.max(30, (x2 - x1) / 2);
      const color = on ? '#ff8c00' : cross ? colorOfVendor(vendors.get(req.vendor)) : GRAY;
      edges.push(
        <g key={`${r}>${q.id}`} opacity={lit && !on ? 0.18 : 1}>
          <path
            d={`M${x1},${y1} C${x1 + bend},${y1} ${x2 - bend},${y2} ${x2},${y2}`}
            fill="none"
            stroke={color}
            strokeWidth={cross || on ? 2.5 : 1.5}
            strokeDasharray={cross ? '6 4' : undefined}
          >
            <title>
              {req.name} unlocks {q.name}
            </title>
          </path>
          <path d={`M${x2},${y2 - 5} L${x2 + 6},${y2} L${x2},${y2 + 5} Z`} fill={color} />
        </g>,
      );
    }
  }

  const moving = move?.started ? s.quests.get(move.id) : undefined;
  return (
    <div
      className={moving ? 'qe-chains qe-dragging' : 'qe-chains'}
      onPointerMove={pointerMove}
      onPointerUp={pointerUp}
      onPointerLeave={cancel}
      onClick={(e) => deselect(editor, e)}
    >
      <div
        className="qe-canvas"
        ref={box}
        style={{ width, height }}
        onClick={(e) => deselect(editor, e)}
      >
        {layout.lanes.map((lane, i) => (
          <Lane
            key={lane.vendor}
            editor={editor}
            state={s}
            vendor={lane.vendor}
            top={laneTop.get(lane.vendor)!}
            height={lane.rows * (CARD_H + ROW_GAP) - ROW_GAP + LANE_PAD * 2}
            width={width}
            odd={i % 2 === 1}
            dropping={
              move?.target?.kind === 'lane' && move.target.vendor === lane.vendor
                ? moving?.name
                : undefined
            }
          />
        ))}
        <svg className="qe-edges" width={width} height={height}>
          {edges}
          {link?.moved && pos.get(link.from) && (
            <line
              x1={pos.get(link.from)!.x + CARD_W}
              y1={pos.get(link.from)!.y + CARD_H / 2}
              x2={link.x}
              y2={link.y}
              stroke="#ff8c00"
              strokeWidth={2}
              strokeDasharray="4 3"
            />
          )}
        </svg>
        {layout.cards.map((c) => {
          const q = s.quests.get(c.id)!;
          const p = pos.get(c.id)!;
          const linking = link?.moved ? link : null;
          const dropOk = linking ? canRequire(s.quests, c.id, linking.from) : null;
          const t = move?.target?.kind === 'card' && move.target.id === c.id ? move.target : null;
          const cls = [
            'qe-card',
            c.id === s.current && 'qe-open',
            lit && !lit.has(c.id) && 'qe-dim',
            f && !matches(q) && 'qe-dim',
            f && matches(q) && 'qe-match',
            s.problems.has(c.id) && 'qe-bad',
            linking && c.id !== linking.from && (dropOk ? 'qe-drop-ok' : 'qe-drop-no'),
            moving && move!.id === c.id && 'qe-moving',
            t && `qe-drop-${t.side}`,
          ]
            .filter(Boolean)
            .join(' ');
          return (
            <div
              key={c.id}
              data-quest={c.id}
              className={cls}
              style={{
                left: p.x,
                top: p.y,
                width: CARD_W,
                height: CARD_H,
                borderLeftColor: colorOfVendor(vendors.get(q.vendor)),
              }}
              onClick={() => performance.now() - droppedAt > 250 && editor.select(c.id)}
              onPointerDown={(e) => {
                if (e.button !== 0) return;
                e.preventDefault();
                const at = local(e);
                setMove({
                  id: c.id,
                  ...at,
                  dx: at.x - p.x,
                  dy: at.y - p.y,
                  started: false,
                  target: null,
                });
              }}
              onPointerEnter={() => setHover(c.id)}
              onPointerLeave={() => setHover((h) => (h === c.id ? null : h))}
              title={s.problems.get(c.id) ?? q.description}
            >
              <CardBody editor={editor} state={s} quest={q} />
              {t && <span className={`qe-drop-label qe-drop-label-${t.side}`}>{t.side}</span>}
              <button
                className="qe-plus qe-plus-before"
                title="New quest before this one (it takes this one's requirements)"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  editor.create({ vendor: q.vendor, before: c.id });
                }}
              >
                +
              </button>
              <button
                className="qe-plus qe-plus-after"
                title="Click: new quest after this one. Drag onto a quest: this one unlocks it too."
                onClick={(e) => e.stopPropagation()}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  e.preventDefault();
                  setLink({ from: c.id, ...local(e), moved: false });
                }}
              >
                +
              </button>
            </div>
          );
        })}
        {moving && move && (
          <div
            className="qe-card qe-ghost"
            style={{
              left: move.x - move.dx,
              top: move.y - move.dy,
              width: CARD_W,
              height: CARD_H,
              borderLeftColor: colorOfVendor(vendors.get(moving.vendor)),
            }}
          >
            <CardBody editor={editor} state={s} quest={moving} />
          </div>
        )}
      </div>
    </div>
  );
}

/** A card's name, first objective and rewards. */
function CardBody(props: { editor: QuestEditor; state: QuestEditorState; quest: QuestDoc }) {
  const { editor, state: s, quest: q } = props;
  const rep = q.rewards?.rep ?? 0;
  const rewardItems = q.rewards?.items?.length ?? 0;
  return (
    <>
      <div className="qe-card-name">
        {s.problems.has(q.id) && <span className="qe-warn">⚠ </span>}
        {s.unsaved.includes(q.id) && <span className="ie-dot">● </span>}
        {q.name}
      </div>
      <div className="qe-card-line">
        {q.objectives.length === 1
          ? safeText(editor, q.objectives[0]!)
          : `${q.objectives.length} objectives`}
      </div>
      <div className="qe-card-line qe-card-reward">
        {[
          (q.rewards?.money ?? 0) > 0 && money(q.rewards!.money!),
          rep > 0 && `+${rep} rep`,
          (q.rewards?.xp ?? 0) > 0 && `${q.rewards!.xp!.toLocaleString()} XP`,
          (q.minLevel ?? 1) > 1 && `lvl ${q.minLevel}+`,
          rewardItems > 0 && `${rewardItems} item${rewardItems === 1 ? '' : 's'}`,
        ]
          .filter(Boolean)
          .join(' · ') || 'no reward'}
      </div>
    </>
  );
}

/** A vendor's lane: its name, how many quests and how much rep they give, and a + button. */
function Lane(props: {
  editor: QuestEditor;
  state: QuestEditorState;
  vendor: string;
  top: number;
  height: number;
  width: number;
  odd: boolean;
  /** The name of a quest being dragged into this lane. */
  dropping?: string | undefined;
}) {
  const { editor, vendor } = props;
  const v = editor.world.vendors.get(vendor);
  const mine = [...props.state.quests.values()].filter((q) => q.vendor === vendor);
  const rep = Math.round(mine.reduce((n, q) => n + (q.rewards?.rep ?? 0), 0) * 1000) / 1000;
  const top = v?.levels.at(-1)?.rep;
  return (
    <div
      data-lane={vendor}
      className={['qe-lane', props.odd && 'qe-odd', props.dropping && 'qe-lane-drop']
        .filter(Boolean)
        .join(' ')}
      style={{ top: props.top, height: props.height, width: props.width }}
      onClick={(e) => deselect(editor, e)}
    >
      <div className="qe-lane-head" style={{ borderLeftColor: colorOfVendor(v) }}>
        <div className="qe-lane-name" style={{ color: colorOfVendor(v) }}>
          {v?.name ?? `${vendor} (no such vendor)`}
        </div>
        <div className="qe-lane-sub">
          {mine.length} quest{mine.length === 1 ? '' : 's'}
        </div>
        <div
          className={top !== undefined && rep < top ? 'qe-lane-sub qe-short' : 'qe-lane-sub'}
          title={top !== undefined ? `Level IV needs ${top} rep` : undefined}
        >
          {rep} rep{top !== undefined && ` / ${top} for IV`}
        </div>
        {v && (
          <button className="qe-lane-add" onClick={() => editor.create({ vendor })}>
            + quest
          </button>
        )}
      </div>
      {props.dropping && (
        <div className="qe-lane-hint">
          Give {props.dropping} to {v?.name ?? vendor}
        </div>
      )}
    </div>
  );
}

function Card(props: {
  title: string;
  extra?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section className={`ie-card qe-section ${props.className ?? ''}`}>
      <h4>
        {props.title}
        {props.extra && <span className="qe-h-extra">{props.extra}</span>}
      </h4>
      {props.children}
    </section>
  );
}

function QuestForm(props: { editor: QuestEditor; state: QuestEditorState; quest: QuestDoc }) {
  const { editor, state: s, quest: q } = props;
  const { vendors, items } = editor.world;
  const [confirming, setConfirming] = useState(false);
  const [adding, setAdding] = useState(false);
  const problem = s.problems.get(q.id);
  const requires = q.requires ?? [];
  const unlocked = unlocks(s.quests, q.id);
  const rewards = { money: 0, items: [], rep: 0, ...q.rewards };
  const vendorName = (id: string) => vendors.get(id)?.name ?? id;

  const QuestChip = ({ id, onRemove }: { id: string; onRemove?: () => void }) => {
    const other = s.quests.get(id);
    return (
      <span
        className="qe-qchip"
        style={{ borderColor: colorOfVendor(vendors.get(other?.vendor ?? '')) }}
      >
        <button className="qe-qchip-name" onClick={() => editor.select(id)} title="Open it">
          {other?.name ?? `${id} (missing)`}
          <span className="qe-qchip-vendor">{vendorName(other?.vendor ?? '')}</span>
        </button>
        {onRemove && (
          <button className="qe-x" onClick={onRemove} title="Remove">
            ×
          </button>
        )}
      </span>
    );
  };

  const rewired = confirming ? rewireForDelete(s.quests, q.id) : null;
  return (
    <aside className="qe-form ie-form">
      <div className="ie-head">
        <div className="ie-head-name">
          <Text
            label="Name"
            value={q.name}
            onChange={(v) => v && editor.edit((d) => (d.name = v))}
          />
          <div
            className="ed-note"
            title="Quests are linked and saved by this id, so it never changes"
          >
            id {q.id} · fixed, so renaming is safe
          </div>
        </div>
        <button onClick={() => editor.select('')} title="Close (Esc)">
          ×
        </button>
      </div>
      {problem && <div className="qe-problem">{problem}</div>}

      <div className="qe-actions">
        <button onClick={() => editor.create({ vendor: q.vendor, before: q.id })}>
          + Quest before
        </button>
        <button onClick={() => editor.create({ vendor: q.vendor, after: q.id })}>
          + Quest after
        </button>
        <button onClick={() => editor.create({ vendor: q.vendor, from: q.id })}>Copy</button>
        <button className="qe-danger" onClick={() => setConfirming(true)}>
          Delete…
        </button>
      </div>
      {confirming && rewired && (
        <div className="qe-confirm">
          <div>
            Delete <b>{q.name}</b>?
            {rewired.size > 0 ? (
              <>
                {' '}
                {[...rewired.keys()].map((d) => editor.name(d)).join(', ')} will open{' '}
                {requires.length
                  ? `after ${requires.map((r) => editor.name(r)).join(' and ')} instead`
                  : 'from the start instead'}
                , so the chain stays in order.
              </>
            ) : (
              ' Nothing needs it.'
            )}{' '}
            Players’ progress on it is just ignored. You can undo this until you save.
          </div>
          <div className="qe-actions">
            <button className="qe-danger" onClick={() => editor.remove(q.id)}>
              Delete
            </button>
            <button onClick={() => setConfirming(false)}>Cancel</button>
          </div>
        </div>
      )}

      <Card title="Given by">
        <div className="qe-seg">
          {[...vendors.values()].map((v) => (
            <button
              key={v.id}
              className={q.vendor === v.id ? 'ed-on' : undefined}
              style={
                q.vendor === v.id
                  ? { borderColor: colorOfVendor(v), color: colorOfVendor(v) }
                  : undefined
              }
              onClick={() => editor.setVendor(q.id, v.id)}
            >
              <span className="qe-dot" style={{ background: colorOfVendor(v) }} />
              {v.name}
            </button>
          ))}
        </div>
        <TextArea
          label="Description (what they say)"
          value={q.description}
          onChange={(v) => v && editor.edit((d) => (d.description = v))}
        />
      </Card>

      <Card title="Chain" className="qe-chain-card">
        <div className="qe-label">Opens after</div>
        <div className="qe-chips">
          {requires.map((r) => (
            <QuestChip key={r} id={r} onRemove={() => editor.unrequire(q.id, r)} />
          ))}
          {!requires.length && <span className="ed-note">Open from the start</span>}
          <span>
            <button className="qe-add" onClick={() => setAdding(true)}>
              + requirement
            </button>
            {adding && (
              <RequirementPicker
                editor={editor}
                state={s}
                quest={q}
                close={() => setAdding(false)}
              />
            )}
          </span>
        </div>
        <div className="qe-label">Unlocks</div>
        <div className="qe-chips">
          {unlocked.map((d) => (
            <QuestChip key={d} id={d} onRemove={() => editor.unrequire(d, q.id)} />
          ))}
          {!unlocked.length && <span className="ed-note">Nothing yet</span>}
        </div>
        <div className="ed-row">
          <Num
            label="PMC level needed (hidden below it)"
            value={q.minLevel}
            min={1}
            placeholder="any"
            onChange={(v) =>
              editor.edit((d) => {
                const level =
                  v === undefined ? 1 : Math.min(XP.maxLevel, Math.max(1, Math.round(v)));
                if (level > 1) d.minLevel = level;
                else delete d.minLevel;
              })
            }
          />
        </div>
      </Card>

      <Card title="Hands over on accepting">
        <ItemList
          label="Quest items given at once, banked in the quest pouch (an objective must use each)"
          items={questItems(items)}
          value={q.gives?.map((g) => g.item)}
          onChange={(ids) =>
            editor.edit((d) => {
              if (ids)
                d.gives = ids.map((item) => d.gives?.find((g) => g.item === item) ?? { item });
              else delete d.gives;
            })
          }
        />
      </Card>

      <Card
        title="Objectives"
        extra={
          <select
            className="qe-add"
            value=""
            onChange={(e) => e.target.value && editor.addObjective(e.target.value as ObjectiveKind)}
          >
            <option value="">+ Add objective</option>
            {OBJECTIVE_KINDS.map((k) => (
              <option key={k} value={k}>
                {KIND_LABELS[k]}
              </option>
            ))}
          </select>
        }
      >
        {q.objectives.map((o, i) => (
          <ObjectiveCard key={o.id} editor={editor} o={o} index={i} count={q.objectives.length} />
        ))}
      </Card>

      <Card title="Rewards">
        <div className="ed-row qe-rewards">
          <Num
            label="Money ($)"
            value={rewards.money}
            min={0}
            onChange={(v) =>
              editor.edit((d) => (d.rewards = { ...rewards, money: Math.round(v ?? 0) }))
            }
          />
          <Num
            label={`Rep with ${vendorName(q.vendor)}`}
            value={rewards.rep}
            min={0}
            onChange={(v) => editor.edit((d) => (d.rewards = { ...rewards, rep: v ?? 0 }))}
          />
          <Num
            label="PMC XP"
            value={rewards.xp ?? 0}
            min={0}
            onChange={(v) =>
              editor.edit((d) => (d.rewards = { ...rewards, xp: Math.max(0, Math.round(v ?? 0)) }))
            }
          />
        </div>
        <RepHint editor={editor} state={s} quest={q} />
        <div className="qe-label">Rep taken from other vendors (a level reached stays)</div>
        {(rewards.repLoss ?? []).map((l, i) => {
          const setLoss = (next: NonNullable<typeof rewards.repLoss>) =>
            editor.edit((d) => {
              const r = { ...rewards };
              if (next.length) r.repLoss = next;
              else delete r.repLoss;
              d.rewards = r;
            });
          const all = rewards.repLoss!;
          return (
            <div key={`${l.vendor}-${i}`} className="qe-reward-row">
              <select
                value={l.vendor}
                onChange={(e) =>
                  setLoss(all.map((x, j) => (j === i ? { ...x, vendor: e.target.value } : x)))
                }
              >
                {[...vendors.values()].map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name}
                  </option>
                ))}
              </select>
              <Num
                label="−rep"
                value={l.rep}
                min={0}
                onChange={(v) =>
                  setLoss(
                    all.map((x, j) => (j === i ? { ...x, rep: Math.max(0.01, v ?? 0.01) } : x)),
                  )
                }
              />
              <button className="qe-x" onClick={() => setLoss(all.filter((_, j) => j !== i))}>
                ×
              </button>
            </div>
          );
        })}
        <button
          className="qe-add"
          onClick={() => {
            const other = [...vendors.keys()].find((v) => v !== q.vendor);
            if (!other) return;
            editor.edit(
              (d) =>
                (d.rewards = {
                  ...rewards,
                  repLoss: [...(rewards.repLoss ?? []), { vendor: other, rep: 0.05 }],
                }),
            );
          }}
        >
          + rep loss
        </button>
        <div className="qe-label">Items</div>
        {rewards.items.map((r, i) => {
          const def = items.get(r.item);
          const max = def ? stackSize(def) : 1;
          const setItems = (next: typeof rewards.items) =>
            editor.edit((d) => (d.rewards = { ...rewards, items: next }));
          return (
            <div key={`${r.item}-${i}`} className="qe-reward-row">
              <ItemChip
                items={rewardable(items)}
                value={r.item}
                onPick={(id) =>
                  setItems(
                    // Uses left are the old key's own.
                    rewards.items.map((x, j) =>
                      j === i ? { ...x, item: id, left: undefined } : x,
                    ),
                  )
                }
              />
              {max > 1 && (
                <Num
                  label="×"
                  value={r.count ?? 1}
                  min={1}
                  onChange={(v) =>
                    setItems(
                      rewards.items.map((x, j) => {
                        if (j !== i) return x;
                        const count = Math.min(max, Math.max(1, Math.round(v ?? 1)));
                        return count === 1 ? { item: x.item } : { ...x, count };
                      }),
                    )
                  }
                />
              )}
              {def?.type === 'key' && def.uses !== undefined && (
                <Num
                  label="Uses"
                  value={r.left ?? def.uses}
                  min={1}
                  onChange={(v) =>
                    setItems(
                      rewards.items.map((x, j) => {
                        if (j !== i) return x;
                        const { left: _left, ...rest } = x;
                        const left = Math.min(def.uses!, Math.max(1, Math.round(v ?? def.uses!)));
                        return left === def.uses ? rest : { ...rest, left };
                      }),
                    )
                  }
                />
              )}
              <button
                className="qe-x"
                onClick={() => setItems(rewards.items.filter((_, j) => j !== i))}
              >
                ×
              </button>
            </div>
          );
        })}
        <AddItems
          items={rewardable(items)}
          onPick={(ids) =>
            editor.edit(
              (d) =>
                (d.rewards = {
                  ...rewards,
                  items: [...rewards.items, ...ids.map((item) => ({ item }))],
                }),
            )
          }
        />
      </Card>
    </aside>
  );
}

/**
 * Picks everything a quest requires, ticked from what it has: searched by name, filtered by
 * vendor. Quests that need this one (however far on) aren't offered, as they'd loop.
 */
function RequirementPicker(props: {
  editor: QuestEditor;
  state: QuestEditorState;
  quest: QuestDoc;
  close: () => void;
}) {
  const { editor, state: s, quest: q } = props;
  const { vendors } = editor.world;
  const order = [...vendors.keys()];
  const entries = useMemo(() => {
    const after = descendants(s.quests, q.id);
    return [...s.quests.values()]
      .filter((o) => o.id !== q.id && !after.has(o.id))
      .sort(
        (a, b) => order.indexOf(a.vendor) - order.indexOf(b.vendor) || a.name.localeCompare(b.name),
      )
      .map((o): PickerEntry => ({
        id: o.id,
        name: o.name,
        group: o.vendor,
        swatch: (
          <span className="qe-dot" style={{ background: colorOfVendor(vendors.get(o.vendor)) }} />
        ),
        tag: vendors.get(o.vendor)?.name ?? o.vendor,
        right: `${o.objectives.length} obj.`,
      }));
    // The order is fixed while it's open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.quests, q.id, vendors]);
  return (
    <SearchPicker
      entries={entries}
      filters={[...vendors.values()].map((v) => ({
        id: v.id,
        label: v.name,
        color: colorOfVendor(v),
      }))}
      placeholder="Find quests it needs done first"
      empty="No quests match (quests that need this one aren't offered)."
      multi
      initial={q.requires ?? []}
      doneLabel={(t) =>
        t.length
          ? `Needs ${t.length} quest${t.length === 1 ? '' : 's'} done`
          : 'Open from the start'
      }
      onPick={(ids) => editor.setRequires(q.id, ids)}
      close={props.close}
    />
  );
}

/** How the vendor's quests add up toward its levels. */
function RepHint(props: { editor: QuestEditor; state: QuestEditorState; quest: QuestDoc }) {
  const v = props.editor.world.vendors.get(props.quest.vendor);
  if (!v) return null;
  const total =
    Math.round(
      [...props.state.quests.values()]
        .filter((q) => q.vendor === v.id)
        .reduce((n, q) => n + (q.rewards?.rep ?? 0), 0) * 1000,
    ) / 1000;
  return (
    <div className="ed-note">
      {v.name}’s quests give {total} rep in all; levels II–IV need{' '}
      {v.levels.map((l) => l.rep).join(' / ')}.
    </div>
  );
}

// Filtered item lists, made once per item db.
const filtered = new WeakMap<object, Map<string, ReturnType<typeof filterItems>>>();
function filterItems(
  items: QuestEditor['world']['items'],
  keep: (t: string, value: number) => boolean,
) {
  return new Map([...items].filter(([, d]) => keep(d.type, d.value)));
}
function cachedFilter(
  items: QuestEditor['world']['items'],
  key: string,
  keep: (t: string, v: number) => boolean,
) {
  let m = filtered.get(items);
  if (!m) filtered.set(items, (m = new Map()));
  let out = m.get(key);
  if (!out) m.set(key, (out = filterItems(items, keep)));
  return out;
}
const rewardable = (items: QuestEditor['world']['items']) =>
  cachedFilter(items, 'reward', (t) => t !== 'quest');

function AddItems(props: {
  items: QuestEditor['world']['items'];
  onPick: (ids: string[]) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <span className="le-chip-wrap">
      <button className="qe-add" onClick={() => setOpen(true)}>
        + item
      </button>
      {open && (
        <ItemPicker items={props.items} multi onPick={props.onPick} close={() => setOpen(false)} />
      )}
    </span>
  );
}

/** A text box over several lines, committed when it's left. */
function TextArea(props: { label: string; value: string; onChange: (v: string) => void }) {
  return <TextAreaInput key={props.value} {...props} />;
}

function TextAreaInput(props: { label: string; value: string; onChange: (v: string) => void }) {
  const [text, setText] = useState(props.value);
  return (
    <label className="ed-field qe-textarea">
      {props.label}
      <textarea
        rows={4}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={() => text.trim() !== props.value && props.onChange(text.trim())}
      />
    </label>
  );
}
