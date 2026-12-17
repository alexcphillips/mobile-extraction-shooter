import { itemDef, type ItemDb, type ItemDef } from '@mes/shared';
import { describe, expect, it } from 'vitest';
import { loadBody, loadItems, loadSkeleton } from '../content';
import {
  ARM_SPREAD_LIMIT,
  FIT_KIT,
  FIT_POSES,
  armSpread,
  envelopeFit,
  fitCheck,
} from './fit-check';
import * as THREE from 'three';
import { Pose, compileSkeleton } from './skeleton-pose';
import { LAYERS } from '@mes/shared';

const skeleton = compileSkeleton(loadSkeleton());
const body = loadBody();
const items = loadItems();

/** The item database with one more item in it. */
function plus(def: ItemDef): ItemDb {
  return new Map([...items, [def.id, def]]);
}

describe('fit check', () => {
  it('finds the head poking through a helmet too small for it', () => {
    const small = {
      ...itemDef(items, 'combat-helmet'),
      id: 'small-helmet',
      // A shell that sits low on the skull and is narrower than it.
      model: {
        parts: [
          {
            type: 'cylinder' as const,
            pos: [0, 1.7, -0.025] as [number, number, number],
            radius: 0.07,
            height: 0.08,
            sides: 8,
            color: '#5d6266',
          },
        ],
      },
    } as ItemDef;
    const [, row] = fitCheck(
      body,
      skeleton,
      { helmet: 'small-helmet' },
      plus(small),
      FIT_POSES.slice(0, 1),
    );
    expect(row!.item).toBe('small-helmet');
    expect(row!.cells[0]!.through).toBeGreaterThan(0.01);
    expect(row!.cells[0]!.throughBy).toBe('head');
  });

  it('finds hair standing out through the front of a shell that sits low', () => {
    // The steel helmet's placeholder: a pot below the brow, centered behind the face, its
    // 8 sides falling back from a front edge so the hair stands out on either side of it.
    const pot = {
      ...itemDef(items, 'combat-helmet'),
      id: 'low-pot',
      model: {
        parts: [
          {
            type: 'cylinder' as const,
            pos: [0, 1.719, 0] as [number, number, number],
            radius: 0.138,
            radiusTop: 0.113,
            height: 0.118,
            color: '#56603f',
          },
          {
            type: 'cylinder' as const,
            pos: [0, 1.793, 0] as [number, number, number],
            radius: 0.113,
            radiusTop: 0.059,
            height: 0.035,
            color: '#56603f',
          },
        ],
      },
    } as ItemDef;
    const [, row] = fitCheck(
      body,
      skeleton,
      { helmet: 'low-pot' },
      plus(pot),
      FIT_POSES.slice(0, 1),
    );
    expect(row!.cells[0]!.through).toBeGreaterThan(0);
    expect(row!.cells[0]!.throughBy).toBe('head');
  });

  it('fits every helmet worn alone: no hair, brow or skull shows through it', () => {
    // Placeholders awaiting their rebuild to the reference helmet (docs/props.md → Helmets);
    // a helmet leaves this list when it is rebuilt, and the list goes when it's empty.
    const helmets = [...items.values()].filter(
      (d) => d.type === 'armor' && d.slot === 'helmet' && !d.hidesHead,
    );
    expect(helmets.length).toBeGreaterThanOrEqual(10);
    for (const d of helmets) {
      const [, row] = fitCheck(body, skeleton, { helmet: d.id }, items, FIT_POSES.slice(0, 1));
      expect(row!.cells[0]!.through, `${d.id}: ${row!.cells[0]!.throughBy}`).toBeLessThan(0.001);
    }
  }, 90_000);

  it("fits CH-3's test kit: nothing shows through any piece in any test pose", () => {
    const rows = fitCheck(body, skeleton, FIT_KIT, items);
    expect(rows.map((r) => r.item)).toEqual([
      '(chest)',
      'plate-carrier',
      'm12-patrol-rig',
      'tactical-headset',
      'combat-helmet',
      'heavy-visor',
    ]);
    for (const row of rows)
      row.cells.forEach((cell, i) =>
        expect(cell.through, `${row.item} in ${FIT_POSES[i]!.name}`).toBeLessThan(0.01),
      );
    // The head gear clears the head and each other in every pose.
    for (const row of rows.filter((r) => ['tactical-headset', 'combat-helmet'].includes(r.item)))
      for (const cell of row.cells) expect(cell.into).toBeLessThan(0.005);
    // A couple of seconds alone; much slower with the whole suite running.
  }, 90_000);

  it('hangs arms clear of the torso and a carrier, and finds an arm forced into them', () => {
    const down = FIT_POSES.filter((p) => p.name === 'down');
    const [chest, carrier] = fitCheck(body, skeleton, { armor: 'plate-carrier' }, items, down);
    expect(chest!.cells[0]!.into).toBe(0);
    expect(carrier!.cells[0]!.into).toBeLessThan(0.01);
    // The right arm swung down and in, past where clearArms would let it: caught.
    const forced = [
      {
        name: 'in',
        set: (p: Pose) => {
          p.turnLocal(skeleton.index.upperArmR, new THREE.Vector3(0, 0, 1), -1.75);
          p.update();
        },
      },
    ];
    const [c2, a2] = fitCheck(body, skeleton, { armor: 'plate-carrier' }, items, forced);
    expect(c2!.cells[0]!.into).toBeGreaterThan(0.01);
    expect(c2!.cells[0]!.intoBy).toMatch(/^(upperArm|forearm|hand)R$/);
    expect(a2!.cells[0]!.into).toBeGreaterThan(0.005);
    expect(a2!.cells[0]!.intoArea).toBeGreaterThan(0);
  });

  it('keeps the arms within their spread for each layer, in every pose (CH-3g)', () => {
    // Over the limit: the layer's room is too wide for the arms, or the hold must change.
    for (const layer of LAYERS) {
      const limit = ARM_SPREAD_LIMIT[layer];
      armSpread(skeleton, items, layer).forEach((s, i) => {
        const what = `${layer} in ${FIT_POSES[i]!.name}`;
        if (FIT_POSES[i]!.name === 'T') return;
        for (const side of [0, 1]) {
          expect(s.raise[side], `${what}: raised out`).toBeLessThanOrEqual(limit.raise);
          expect(s.elbowOut[side], `${what}: elbow out`).toBeLessThanOrEqual(limit.elbowOut);
          expect(s.inside[side], `${what}: still in`).toBeLessThanOrEqual(limit.inside);
        }
      });
    }
  });

  it('keeps every armor and rig inside its layer, where the arms keep out (CH-3c)', () => {
    for (const r of envelopeFit(items)) expect(r.out, `${r.item}: ${r.part}`).toBeLessThan(0.005);
  });
});
