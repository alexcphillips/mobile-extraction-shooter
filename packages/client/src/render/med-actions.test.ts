import { LAYERS, MED_ACTION_KINDS, medActionSchema, medArms, type MedActionDef } from '@mes/shared';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { loadItems, loadMedActions, loadSkeleton } from '../content';
import { itemInHandGeometry } from './body-model';
import {
  MED_PLACE_POSE,
  createMedFrame,
  medActionFor,
  medKindOf,
  sampleMedAction,
} from './med-actions';
import { HAND_TARGETS, Pose, armsInside, compileSkeleton, holdMed } from './skeleton-pose';
import { medArmJoints } from './zone-table';

const skeleton = compileSkeleton(loadSkeleton());
const items = loadItems();
const actions = loadMedActions();
const SHARES = Array.from({ length: 81 }, (_, i) => i / 80);

/** Poses a med action at share, standing (the clips' rest, as the zone table does). */
function posed(a: MedActionDef, share: number): Pose {
  const pose = new Pose(skeleton);
  pose.update();
  const f = createMedFrame();
  sampleMedAction(a, share, f);
  holdMed(pose, f, null);
  pose.update();
  return pose;
}

describe('med actions (CH-6b)', () => {
  it('has one for every kind and every med, repair kit and plate', () => {
    for (const kind of MED_ACTION_KINDS)
      expect(
        [...actions.values()].some((a) => a.kind === kind && !a.items),
        kind,
      ).toBe(true);
    for (const id of items.keys())
      if (medKindOf(items, id)) {
        expect(medActionFor(actions, items, id), id).not.toBeNull();
        expect(itemInHandGeometry(items, id), id).not.toBeNull();
      }
    // An action naming items names real ones of its kind.
    for (const a of actions.values())
      for (const id of a.items ?? []) expect(medKindOf(items, id), `${a.id}: ${id}`).toBe(a.kind);
  });

  it('keeps both hands on their places through every action', () => {
    const v = new THREE.Vector3();
    let worst = { d: 0, at: '' };
    for (const a of actions.values())
      for (const share of SHARES) {
        const pose = posed(a, share);
        const left = pose.position(skeleton.index.handL, v).distanceTo(HAND_TARGETS.left);
        const right = pose.position(skeleton.index.handR, v).distanceTo(HAND_TARGETS.right);
        const d = Math.max(left, right);
        if (d > worst.d)
          worst = { d, at: `${a.id} at ${share}, ${left > right ? 'left' : 'right'}` };
      }
    expect(worst.d, worst.at).toBeLessThan(0.01);
  });

  it('keeps the arms out of the torso and gear', () => {
    // But on the way onto the gear (a pouch, a plate): the hand goes there on purpose.
    const f = createMedFrame();
    let worst = { d: 0, at: '' };
    for (const a of actions.values())
      for (const share of SHARES) {
        sampleMedAction(a, share, f);
        if (MED_PLACE_POSE[f.from].onGear || MED_PLACE_POSE[f.to].onGear) continue;
        const pose = posed(a, share);
        for (const layer of LAYERS) {
          const [l, r] = armsInside(pose, layer);
          const d = Math.max(l, r);
          if (d > worst.d)
            worst = { d, at: `${a.id} at ${share} ${layer}, ${l > r ? 'left' : 'right'}` };
        }
      }
    expect(worst.d, worst.at).toBeLessThan(MED_INSIDE);
  });

  it("keeps the sim's arm zones on the drawn arms", () => {
    // The sim's arms (sim/zone-table.ts → MED_ARMS) are the drawn ones at its shares, blended
    // between. Out of date (an action or the hold changed): `node scripts/anim-check.mjs --zones`.
    const got = new Float64Array(18);
    let worst = { d: 0, at: '' };
    for (const id of items.keys()) {
      const a = medKindOf(items, id) ? medActionFor(actions, items, id) : null;
      if (!a) continue;
      for (const share of SHARES) {
        const want = medArmJoints(skeleton, a, share);
        const full = 4;
        expect(
          medArms({ grid: 0, index: 0, item: id, left: full * (1 - share), full }, got),
          id,
        ).toBe(true);
        for (let o = 0; o < 18; o += 3) {
          const d = Math.hypot(
            got[o]! - want[o]!,
            got[o + 1]! - want[o + 1]!,
            got[o + 2]! - want[o + 2]!,
          );
          if (d > worst.d) worst = { d, at: `${a.id} (${id}) at ${share}, joint ${o / 3}` };
        }
      }
    }
    expect(worst.d, worst.at).toBeLessThan(MED_ZONE_LIMIT);
  });

  it('eases between keys and shows the item only while in hand', () => {
    const a = actions.get('bandage')!;
    const f = createMedFrame();
    sampleMedAction(a, 0, f);
    expect([f.from, f.item]).toEqual(['side', 'hidden']);
    sampleMedAction(a, 0.5, f);
    expect(f.item).toBe('hand');
    expect(f.blend).toBeGreaterThanOrEqual(0);
    expect(f.blend).toBeLessThanOrEqual(1);
    sampleMedAction(a, 1, f);
    expect([f.to, f.item]).toEqual(['side', 'hidden']);
  });

  it('rejects actions that do not start and end at the side with nothing in hand', () => {
    const base = {
      formatVersion: 1,
      id: 'x',
      kind: 'bandage',
      left: [
        [0, 'side', 0, 0, 0],
        [0.5, 'belly', 0, 0, 0],
        [1, 'side', 0, 0, 0],
      ],
      item: [
        [0, 'hidden'],
        [0.2, 'hand'],
        [0.8, 'hidden'],
      ],
    };
    expect(medActionSchema.safeParse(base).success).toBe(true);
    const endsOut = { ...base, left: base.left.slice(0, 2) };
    expect(medActionSchema.safeParse(endsOut).success).toBe(false);
    const keepsItem = { ...base, item: base.item.slice(0, 2) };
    expect(medActionSchema.safeParse(keepsItem).success).toBe(false);
  });
});

/** How deep an arm may go into the torso or gear during a med action (m). */
const MED_INSIDE = 0.03;
/** How far the sim's arm zones may be from the drawn arms through a med action (m). */
const MED_ZONE_LIMIT = 0.03;
