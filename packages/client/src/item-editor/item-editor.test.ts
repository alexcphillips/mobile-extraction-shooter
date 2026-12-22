import { ITEM_FORMAT, loadContent, modelShapes, type ItemDef, type ModelPart } from '@mes/shared';
import { describe, expect, it } from 'vitest';
import { itemContentProblem, itemUses, loadItems } from '../content';
import { reticleMarkup } from '../hud/optic';
import { TriangleBuilder } from '../render/geometry';
import { budgetOf, triangleCount } from './budget';
import { fillRarity } from './editor';
import {
  appendParts,
  duplicateParts,
  groupsOf,
  mirrorPart,
  partLabel,
  removeParts,
  setSlots,
  type Axis,
} from './model-edit';
import { colorsOf } from './palette';
import { dragged, mirrored, repeated } from './reticle-edit';
import { storageRisks } from './risk';
import { ITEM_KINDS, blankItem, kindOf, retype } from './templates';

/** The content items with one changed, as a fresh database. */
function edited(id: string, change: (d: Record<string, unknown>) => void): Map<string, ItemDef> {
  const items = new Map(loadItems());
  const doc = structuredClone(items.get(id)) as unknown as Record<string, unknown>;
  change(doc);
  items.set(id, loadContent(ITEM_FORMAT, doc, id));
  return items;
}

describe('item editor', () => {
  it.each(ITEM_KINDS)('a new %s passes the item schema', (kind) => {
    const doc = blankItem(kind, 'new-thing', 'New thing', 'ammo-9mm');
    expect(() => loadContent(ITEM_FORMAT, structuredClone(doc), 'new')).not.toThrow();
    expect(Object.keys(doc).slice(0, 4)).toEqual(['formatVersion', 'id', 'name', 'type']);
    expect(kindOf(doc)).toBe(kind);
  });

  it('gives a new rig the shared rig model, worn on the chest', () => {
    const armored = loadItems().get('armored-chest-rig')!;
    for (const kind of ['rig', 'armored rig'] as const) {
      expect(blankItem(kind, 'r', 'R').model).toEqual(armored.model);
    }
  });

  it('turns a backpack into an armored rig, keeping its inside', () => {
    const bag = blankItem('backpack', 'b', 'B');
    const rig = retype(bag, 'armored rig');
    expect(() => loadContent(ITEM_FORMAT, structuredClone(rig), 'r')).not.toThrow();
    expect(rig).toMatchObject({ slot: 'rig', grid: [4, 4], model: bag.model });
    expect(kindOf(retype(rig, 'backpack'))).toBe('backpack');
    expect(retype(rig, 'backpack')).not.toHaveProperty('armor');
  });

  it('turns loot into a med, keeping what every type has and its model', () => {
    const kit = loadItems().get('basic-surgery-kit')!;
    const med = retype({ ...kit, type: 'loot' } as typeof kit, 'med');
    expect(() => loadContent(ITEM_FORMAT, structuredClone(med), 'med')).not.toThrow();
    expect(med).toMatchObject({ type: 'med', name: kit.name, value: kit.value, model: kit.model });
    expect(med).toHaveProperty('effect');
  });

  it("fills in a rig's or backpack's rarity when its cells change, and lets it be set by hand", () => {
    type D = Record<string, unknown>;
    const bag = (): D => ({ type: 'container', slot: 'rig', rarity: 'common', grid: [4, 2] });
    const before = bag();
    // 8 cells (4 × 2) is uncommon; sections count only their own cells.
    const after: D = { ...bag(), grid: [4, 3], sections: [{ at: [0, 0], size: [1, 2] }] };
    fillRarity(before, after);
    expect(after.rarity).toBe('common');
    const big: D = { ...bag(), grid: [7, 3] };
    fillRarity(before, big);
    expect(big.rarity).toBe('mythic');
    // Set by hand, it stays while the cells don't change.
    const picked: D = { ...bag(), rarity: 'epic' };
    fillRarity(bag(), picked);
    expect(picked.rarity).toBe('epic');
    // The vault keeps its own.
    const vault: D = { ...bag(), slot: 'vault', grid: [9, 9] };
    fillRarity(null, vault);
    expect(vault.rarity).toBe('common');
  });

  it('gives backpacks their own scale: a 30-cell pack is epic, not mythic as a rig would be', () => {
    type D = Record<string, unknown>;
    const pack = (grid: [number, number]): D => ({
      type: 'container',
      slot: 'backpack',
      rarity: 'common',
      grid,
    });
    const atlas = pack([5, 6]);
    fillRarity(pack([3, 2]), atlas);
    expect(atlas.rarity).toBe('epic');
    const mule = pack([6, 6]);
    fillRarity(pack([3, 2]), mule);
    expect(mule.rarity).toBe('legendary');
    // A rig turned into a backpack of the same size takes the backpack's rarity.
    const rig: D = { type: 'container', slot: 'rig', rarity: 'mythic', grid: [5, 6] };
    const asPack: D = { ...rig, slot: 'backpack' };
    fillRarity(rig, asPack);
    expect(asPack.rarity).toBe('epic');
  });

  it("fills in an armored rig's rarity, and armor's, from the armor level", () => {
    type D = Record<string, unknown>;
    const rig = (level: number): D => ({
      type: 'container',
      slot: 'rig',
      rarity: 'common',
      grid: [7, 3],
      armor: { level, durability: 40 },
    });
    // Its room doesn't count once it has armor: 21 cells, but level 3 is rare.
    const plain: D = { ...rig(3) };
    delete plain.armor;
    const armored = rig(3);
    fillRarity(plain, armored);
    expect(armored.rarity).toBe('rare');
    const up = rig(5);
    fillRarity(rig(3), up);
    expect(up.rarity).toBe('legendary');
    const vest: D = { type: 'armor', slot: 'body', rarity: 'common', level: 2 };
    fillRarity({ ...vest, level: 1 }, vest);
    expect(vest.rarity).toBe('uncommon');
  });

  it('finds nothing wrong with the content as it is', () => {
    expect(itemContentProblem(loadItems())).toBeNull();
  });

  it('finds what an edit breaks elsewhere in content/', () => {
    // An attachment lists the gun it fits; a loadout puts a suppressor on a PMC style's rifle.
    const noMags = edited('akm', (d) => {
      setSlots(d, ['optic', 'muzzle', 'grip', 'stock']);
      delete d.feed; // loaded round by round: no magazine of its own (ID-10)
    });
    expect(itemContentProblem(noMags)).toMatch(/mag-762x39/);
    const noMuzzle = edited('akm', (d) => setSlots(d, ['optic', 'magazine', 'grip', 'stock']));
    expect(itemContentProblem(noMuzzle)).toMatch(/loadouts\/pmc-standard-kit.*suppressor/);
    // The tutorial's front door needs a key item.
    const notAKey = edited('front-door-key', (d) => {
      d.type = 'loot';
      d.value = 1000; // a common loot item's worth, so only the door check fails
      delete d.uses;
    });
    expect(itemContentProblem(notAKey)).toMatch(/door .* not a key item/);
    // A new player carries a field first aid kit.
    const hugeMedkit = edited('field-first-aid-kit', (d) => (d.size = [5, 5]));
    expect(itemContentProblem(hugeMedkit)).toMatch(
      /kit new-player: no room to carry "field-first-aid-kit"/,
    );
  });

  it('lists where content names an item', () => {
    const items = loadItems();
    expect(itemUses('front-door-key', items)).toContain('door front-door on tutorial');
    expect(itemUses('ammo-9mm', items)).toEqual(
      expect.arrayContaining([
        'm9a3 fires it',
        'vendor guns-ammo-vendor',
        'starting kit new-player',
      ]),
    );
    expect(itemUses('akm', items)).toEqual(
      expect.arrayContaining(['scope-4x fits it', 'loadout pmc-standard-kit']),
    );
    expect(itemUses('ak-74m', items)).toEqual(
      expect.arrayContaining(['scope-4x fits it', 'starting kit new-player']),
    );
    expect(itemUses('smartphone', items)).toContain('quest shiny-stock');
  });

  it('warns about changes that can break saved stashes, and only those', () => {
    const items = loadItems();
    const risks = (id: string, change: (d: Record<string, unknown>) => void): string[] =>
      storageRisks(items.get(id)!, edited(id, change).get(id)!);
    expect(risks('m9a3', (d) => (d.size = [2, 2]))).toHaveLength(1);
    expect(risks('mp-133', (d) => (d.magazine = 4))).toHaveLength(1);
    // Its magazine slot stays: a magazine-fed gun draws its own there (ID-10).
    expect(risks('m9a3', (d) => setSlots(d, ['optic', 'magazine']))).toEqual([
      expect.stringMatching(/muzzle and rightRail/),
    ]);
    expect(
      risks('m12-patrol-rig', (d) => {
        d.grid = [3, 2];
        delete d.sections;
      }),
    ).toHaveLength(1);
    expect(
      risks('m12-patrol-rig', (d) => (d.sections = [{ at: [0, 0], size: [4, 2] }])),
    ).toHaveLength(1);
    expect(risks('steel-helmet', (d) => (d.durability = 30))).toHaveLength(1);
    expect(risks('cash', (d) => (d.stack = 100))).toHaveLength(1);
    expect(risks('field-first-aid-kit', (d) => (d.hp = 150))).toHaveLength(1);
    expect(
      risks('mag-mp133-8', (d) => ((d.mods as { magazine: number }).magazine = 1)),
    ).toHaveLength(1);
    expect(risks('mag-9mm-24', (d) => (d.capacity = 20))).toHaveLength(1);
    expect(risks('laser-sight', (d) => (d.weapons = ['m9a3']))).toHaveLength(1);
    // Classes (AT-3): one dropped from a part narrows it.
    expect(risks('field-suppressor', (d) => (d.classes = ['pistol']))).toHaveLength(1);
    expect(risks('front-door-key', (d) => (d.uses = 5))).toHaveLength(1);
    // Platforms (AT-1): one dropped from a part, or a gun moved off its platform.
    expect(risks('mag-545x39-45', (d) => (d.platforms = ['ar15']))).toHaveLength(1);
    expect(risks('m416', (d) => (d.platform = 'ak'))).toHaveLength(1);
    expect(risks('mag-glock-33', (d) => (d.weapons = ['m9a3']))).toEqual([]);
    // Making things bigger, or changing what doesn't limit saved items, is safe.
    expect(risks('mp-133', (d) => (d.magazine = 8))).toEqual([]);
    expect(risks('mag-9mm-24', (d) => (d.capacity = 30))).toEqual([]);
    expect(risks('m9a3', (d) => (d.rpm = 300))).toEqual([]);
    expect(risks('m12-patrol-rig', (d) => (d.grid = [5, 3]))).toEqual([]);
    expect(risks('scope-4x', (d) => (d.weapons = [...(d.weapons as string[]), 'm9a3']))).toEqual(
      [],
    );
    expect(risks('steel-helmet', (d) => (d.level = 5))).toEqual([]);
  });

  it("keeps a gun's mounts and hidden parts in step with its slots", () => {
    const rifle = structuredClone(loadItems().get('akm')) as unknown as Record<string, unknown>;
    setSlots(rifle, ['muzzle']);
    const model = rifle.model as { mounts: object; parts: { hiddenBy?: string }[] };
    expect(Object.keys(model.mounts)).toEqual(['muzzle']);
    // Only the muzzle brake, hidden by the slot that's kept, is still hidden by anything.
    expect(model.parts.every((p) => !p.hiddenBy || p.hiddenBy === 'muzzle')).toBe(true);
    // A slot coming back gets the placeholder's mount, in the file's order; the kept slot
    // keeps the gun's own.
    const muzzle = (model.mounts as { muzzle: number[] }).muzzle;
    setSlots(rifle, ['magazine', 'optic', 'muzzle']);
    expect(model.mounts).toEqual({
      optic: [0, 0.045, 0],
      muzzle,
      magazine: [0, -0.045, -0.06],
    });
    expect(() => loadContent(ITEM_FORMAT, rifle, 'r')).not.toThrow();
  });

  it('mirrors a part across the middle', () => {
    const p = {
      type: 'box' as const,
      pos: [0.1, 0, -0.2] as [number, number, number],
      size: [1, 1, 1] as [number, number, number],
      yaw: 20,
      pitch: 10,
      color: '#000000',
    };
    expect(mirrorPart(p)).toMatchObject({ pos: [-0.1, 0, -0.2], yaw: -20, pitch: 10 });
  });
  it('names, groups, duplicates, removes and pastes parts (IE-1)', () => {
    const box = (x: number, extra: Partial<ModelPart> = {}): ModelPart =>
      ({
        type: 'box',
        pos: [x, 0, 0],
        size: [0.1, 0.1, 0.1],
        color: '#000000',
        ...extra,
      }) as ModelPart;
    const parts = [
      box(0, { group: 'stock', name: 'butt' }),
      box(1),
      box(2, { group: 'barrel' }),
      box(3, { group: 'stock' }),
    ];
    expect(groupsOf(parts)).toEqual(['stock', 'barrel']);
    expect(partLabel(parts[0]!, 0)).toBe('butt');
    expect(partLabel(parts[1]!, 1)).toBe('box 2');
    // One part's copy goes after it; several go to the end, mirrored left for right.
    expect(duplicateParts(parts, [1], false)).toEqual([2]);
    expect(parts).toHaveLength(5);
    expect(duplicateParts(parts, [4, 0], true)).toEqual([5, 6]);
    expect(parts[5]!.pos[0]).toBe(0);
    expect(parts[6]).toMatchObject({ pos: [-3, 0, 0], group: 'stock' });
    // Removing keeps at least one part.
    expect(
      removeParts(
        parts,
        parts.map((_, i) => i),
      ),
    ).toBe(false);
    expect(parts).toHaveLength(7);
    expect(removeParts(parts, [0, 2, 6])).toBe(true);
    expect(parts.map((p) => p.pos[0])).toEqual([1, 2, 3, 0]);
    // Pasted parts are copies, at the end.
    const clip = [box(9)];
    expect(appendParts(parts, clip)).toEqual([4]);
    parts[4]!.pos[0] = 8;
    expect(clip[0]!.pos[0]).toBe(9);
    // A part's name and group pass the item schema, and the game ignores them.
    const rifle = structuredClone(loadItems().get('akm')) as unknown as {
      model: { parts: ModelPart[] };
    };
    const before = modelShapes(rifle.model);
    rifle.model.parts[0]!.name = 'receiver';
    rifle.model.parts[0]!.group = 'body';
    expect(() => loadContent(ITEM_FORMAT, structuredClone(rifle), 'r')).not.toThrow();
    expect(modelShapes(rifle.model)).toEqual(before);
  });

  it('counts triangles against a budget by kind, and content is within it', () => {
    const items = loadItems();
    expect(budgetOf(items.get('m416')!)).toEqual({ triangles: 3800, kind: 'long gun' });
    expect(budgetOf(items.get('m9a3')!).kind).toBe('pistol');
    expect(budgetOf(items.get('red-dot')!).kind).toBe('optic');
    expect(budgetOf(items.get('portrait-of-the-regent')!)).toEqual({
      triangles: 1250,
      kind: 'mythic painting',
    });
    expect(budgetOf(items.get('waterfall-painting')!).kind).toBe('loot');
    const cube = modelShapes({
      parts: [{ type: 'box', pos: [0, 0, 0], size: [1, 1, 1], color: '#000000' }],
    });
    expect(triangleCount(cube)).toBe(12);
    // A panel is only its face: a rectangle is 2 triangles, a pentagon 3.
    const flat = (p: Partial<ModelPart>): number =>
      triangleCount(
        modelShapes({
          parts: [{ type: 'panel', pos: [0, 0, 0], color: '#000000', ...p } as ModelPart],
        }),
      );
    expect(flat({ size: [1, 1] })).toBe(2);
    expect(
      flat({
        points: [
          [0, -1],
          [1, 0],
          [0.5, 1],
          [-0.5, 1],
          [-1, 0],
        ],
      }),
    ).toBe(3);
    for (const d of items.values())
      expect(triangleCount(modelShapes(d.model)), d.id).toBeLessThanOrEqual(budgetOf(d).triangles);
  });

  it('mirrors parts across y and z into true mirror images (IE-2)', () => {
    /** A part's corners where the game draws them, rounded, as a sorted list. */
    const corners = (p: ModelPart, flip?: Axis): string[] => {
      const b = new TriangleBuilder(false);
      for (const sh of modelShapes({ parts: [p] })) b.shape(sh);
      const pos = b.build().getAttribute('position');
      const out = new Set<string>();
      for (let i = 0; i < pos.count; i++) {
        const v = [pos.getX(i), pos.getY(i), pos.getZ(i)];
        if (flip) v['xyz'.indexOf(flip)]! *= -1;
        out.add(v.map((n) => (Math.round(n * 1e4) / 1e4 || 0).toFixed(4)).join(' '));
      }
      return [...out].sort();
    };
    const parts: ModelPart[] = [
      {
        type: 'wedge',
        pos: [0.1, 0.2, -0.3],
        size: [0.1, 0.2, 0.3],
        yaw: 20,
        pitch: 30,
        roll: 10,
        color: '#000000',
      },
      {
        type: 'cylinder',
        pos: [0.05, -0.1, 0.2],
        radius: 0.05,
        radiusTop: 0.01,
        height: 0.2,
        sides: 5,
        yaw: 15,
        pitch: 70,
        color: '#000000',
      },
      {
        type: 'slab',
        pos: [0, 0.1, 0.1],
        size: [0.2, 0.05, 0.3],
        corners: [0.01, 0.02, 0.05, 0.08],
        roll: 25,
        color: '#000000',
      },
      {
        type: 'box',
        pos: [0.2, 0.1, 0.1],
        size: [0.2, 0.05, 0.3],
        yaw: 40,
        pitch: -10,
        color: '#000000',
      },
      {
        type: 'panel',
        pos: [0.1, 0.05, -0.2],
        points: [
          [0, -0.1],
          [0.08, 0.02],
          [-0.03, 0.06],
        ],
        yaw: 25,
        roll: 15,
        color: '#000000',
      },
    ];
    for (const p of parts)
      for (const axis of ['x', 'y', 'z'] as const)
        expect(corners(mirrorPart(p, axis)), `${p.type} across ${axis}`).toEqual(corners(p, axis));
    // A plain box keeps its angles' signs simple, and its copies go after it.
    expect(mirrorPart(parts[3]!, 'y')).toMatchObject({ pos: [0.2, -0.1, 0.1], yaw: 40, pitch: 10 });
    expect(mirrorPart(parts[3]!, 'z')).toMatchObject({
      pos: [0.2, 0.1, -0.1],
      yaw: -40,
      pitch: 10,
    });
    const list = [structuredClone(parts[3]!)];
    expect(duplicateParts(list, [0], 'z')).toEqual([1]);
    expect(list[1]!.pos[2]).toBe(-0.1);
  });

  it('lists an item’s colors by use (IE-2)', () => {
    const p = (color: string): ModelPart =>
      ({ type: 'box', pos: [0, 0, 0], size: [1, 1, 1], color }) as ModelPart;
    expect(colorsOf([p('#111111'), p('#222222'), p('#222222'), p('#AABBCC')])).toEqual([
      '#222222',
      '#111111',
      '#aabbcc',
    ]);
  });

  it('draws and edits arcs, triangles and shape colors in reticles (IE-2)', () => {
    const scope = structuredClone(
      [...loadItems().values()].find((d) => d.type === 'attachment' && d.optic && d.optic.zoom > 1),
    ) as unknown as { optic: { zoom: number; reticle: { color: string; shapes: object[] } } };
    const arc = { type: 'arc', x: 0, y: 0, r: 10, width: 0.3, from: -45, to: 45 } as const;
    const chevron = {
      type: 'triangle',
      x1: 0,
      y1: 0,
      x2: 1.5,
      y2: 2.5,
      x3: -1.5,
      y3: 2.5,
      color: '#ff0000',
    } as const;
    scope.optic.reticle.shapes.push(arc, chevron, {
      type: 'dot',
      x: 0,
      y: 0,
      r: 0.5,
      color: '#ff0000',
    });
    const def = loadContent(ITEM_FORMAT, structuredClone(scope), 's');
    if (def.type !== 'attachment' || !def.optic) throw new Error('not an optic');
    const svg = reticleMarkup(def.optic);
    expect(svg).toContain('<path d="M-7.071 -7.071A10 10 0 0 1 7.071 -7.071"');
    expect(svg).toContain('<polygon points="0,0 1.5,2.5 -1.5,2.5" stroke="none" fill="#ff0000"');
    expect(svg).toContain('r="0.5" stroke="none" fill="#ff0000"');
    // An arc runs clockwise, more than nothing and no more than a full turn.
    for (const bad of [{ to: -45 }, { from: 0, to: 361 }]) {
      scope.optic.reticle.shapes = [{ ...arc, ...bad }];
      expect(() => loadContent(ITEM_FORMAT, structuredClone(scope), 's')).toThrow(/clockwise/);
    }
    // Mirrored left for right, an arc on the right comes out on the left, running clockwise.
    const right = { ...arc, from: 45, to: 135 };
    expect(mirrored(right, 'x')).toMatchObject({ from: -135, to: -45 });
    expect(mirrored(right, 'y')).toMatchObject({ from: 45, to: 135 });
    expect(mirrored(chevron, 'y')).toMatchObject({ y1: 0, y2: -2.5, y3: -2.5 });
    // Dragging an arc's end to straight down sets it to 180°, staying above the start.
    const snap = (v: number): number => v;
    expect(dragged(arc, 'to', 0, 0, snap, { x: 0, y: 10 }, true)).toMatchObject({
      from: -45,
      to: 180,
    });
    expect(dragged(arc, 'from', 0, 0, snap, { x: 10, y: 1 }, true)).toMatchObject({ from: -265 });
    expect(dragged(chevron, 'c', 1, 1, snap, { x: 0, y: 0 }, false)).toMatchObject({
      x1: 0,
      x3: -0.5,
      y3: 3.5,
    });
    // Repeated: plain shapes, each a step on.
    expect(
      repeated({ type: 'line', x1: 0, y1: 2, x2: 1, y2: 2, width: 0.2 }, 3, 0, 2).map(
        (l) => l.type === 'line' && l.y1,
      ),
    ).toEqual([4, 6, 8]);
  });
});

describe('panels (2026-11-17)', () => {
  /** The face's normal where the game draws it. */
  const normal = (p: ModelPart): number[] => {
    const b = new TriangleBuilder(false);
    for (const sh of modelShapes({ parts: [p] })) b.shape(sh);
    const n = b.build().getAttribute('normal');
    return [n.getX(0), n.getY(0), n.getZ(0)].map((v) => Math.round(v * 1e4) / 1e4 || 0);
  };
  const panel = (points: [number, number][]): ModelPart => ({
    type: 'panel',
    pos: [0, 0, 0],
    points,
    color: '#000000',
  });

  it('faces up its own y whichever way its corners go round, and down once mirrored across y', () => {
    const square: [number, number][] = [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ];
    expect(normal(panel(square))).toEqual([0, 1, 0]);
    expect(normal(panel([...square].reverse()))).toEqual([0, 1, 0]);
    expect(normal(mirrorPart(panel(square), 'y'))).toEqual([0, -1, 0]);
    expect(normal(mirrorPart(panel(square), 'x'))).toEqual([0, 1, 0]);
  });

  it('takes a size or convex points, not both or neither', () => {
    const check = (p: object): boolean => {
      const doc = { ...blankItem('loot', 'p', 'P'), model: { parts: [p] } };
      try {
        loadContent(ITEM_FORMAT, doc, 'p');
        return true;
      } catch {
        return false;
      }
    };
    const base = { type: 'panel', pos: [0, 0, 0], color: '#000000' };
    expect(check({ ...base, size: [0.1, 0.1] })).toBe(true);
    expect(
      check({
        ...base,
        points: [
          [0, 0],
          [1, 0],
          [0, 1],
        ],
      }),
    ).toBe(true);
    expect(check(base)).toBe(false);
    expect(
      check({
        ...base,
        size: [0.1, 0.1],
        points: [
          [0, 0],
          [1, 0],
          [0, 1],
        ],
      }),
    ).toBe(false);
    // A dart (not convex) and three points in a line.
    expect(
      check({
        ...base,
        points: [
          [0, 0],
          [1, 1],
          [0, 0.4],
          [-1, 1],
        ],
      }),
    ).toBe(false);
    expect(
      check({
        ...base,
        points: [
          [0, 0],
          [1, 0],
          [2, 0],
        ],
      }),
    ).toBe(false);
  });
});
