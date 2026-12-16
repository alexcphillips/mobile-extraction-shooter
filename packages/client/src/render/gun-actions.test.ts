import {
  ACTION_SHARES,
  ARM_PITCHES,
  LAYERS,
  actionArms,
  createWeapon,
  type ActionDef,
  actionSchema,
} from '@mes/shared';
import { describe, expect, it } from 'vitest';
import { loadActions, loadItems, loadSkeleton } from '../content';
import { actionFor } from './action-content';
import { ACTION_LIMITS, actionCheck, actionGuns } from './clip-check';
import { createActionFrame, DROP, sampleAction } from './gun-actions';
import { gunModel } from './gun-model';
import { compileSkeleton } from './skeleton-pose';
import { actionArmJoints } from './zone-table';

describe('gun actions (CH-6a)', () => {
  const skeleton = compileSkeleton(loadSkeleton());
  const items = loadItems();
  const actions = loadActions();

  it('has a reload, a fast reload and a check for each hold, and a round-by-round reload', () => {
    for (const hold of ['rifle', 'pistol'] as const)
      for (const kind of ['reload', 'quick', 'check'] as const)
        expect(actionFor(kind, hold)?.kind, `${kind} ${hold}`).toBe(kind);
    expect(actionFor('loose', 'rifle')).not.toBeNull();
  });

  it('keeps both hands on their places and the magazine in hand, on every gun', () => {
    // Failing: `node scripts/anim-check.mjs --actions --each` says which gun and where.
    for (const def of actions.values()) {
      const guns = actionGuns(def, items);
      expect(guns.length, def.id).toBeGreaterThan(0);
      for (const gun of guns)
        for (const layer of ['bare', 'rig'] as const) {
          const r = actionCheck(def, skeleton, items, gun, layer);
          const name = `${def.id} on ${gun} (${layer})`;
          expect(r.right, `${name}: right hand`).toBeLessThanOrEqual(ACTION_LIMITS.right);
          expect(r.left, `${name}: left hand at ${r.leftAt.share}`).toBeLessThanOrEqual(
            ACTION_LIMITS.left,
          );
          expect(r.jump, `${name}: magazine`).toBeLessThanOrEqual(ACTION_LIMITS.jump);
        }
    }
  }, 300_000);

  it("catches a hand that can't reach and a magazine taken away from the hand", () => {
    const base = actions.get('reload-rifle')!;
    // The hand sent a meter out from the magazine.
    const far: ActionDef = {
      ...base,
      left: base.left.map((k) => (k[1] === 'pouch' ? [k[0], k[1], 0, 0, -1] : k)),
    };
    expect(actionCheck(far, skeleton, items, 'akm').left).toBeGreaterThan(0.1);
    // The magazine in the hand while the hand is still on the handguard.
    const early: ActionDef = {
      ...base,
      mag: [
        [0, 'in'],
        [0.05, 'hand'],
        [0.9, 'in'],
      ],
    };
    expect(actionCheck(early, skeleton, items, 'akm').jump).toBeGreaterThan(0.05);
  });

  it('eases between keys and lets a magazine fall for its time', () => {
    const quick = actions.get('quick-rifle')!;
    const f = createActionFrame();
    sampleAction(quick, 0, 2, f);
    expect(f.from).toBe('support');
    expect(f.mag).toBe('in');
    const drop = quick.mag.find((k) => k[1] === 'drop')![0];
    sampleAction(quick, drop + 0.1, 2, f);
    expect(f.mag).toBe('drop');
    expect(f.dropped).toBeCloseTo(0.2);
    expect(DROP.seen).toBeGreaterThan(0);
    // Halfway between two keys is eased to halfway; a quarter, less than a quarter.
    const [a, b] = [quick.left[1]!, quick.left[2]!];
    sampleAction(quick, a[0] + (b[0] - a[0]) / 4, 2, f);
    expect(f.blend).toBeLessThan(0.25);
    sampleAction(quick, (a[0] + b[0]) / 2, 2, f);
    expect(f.blend).toBeCloseTo(0.5);
  });

  it('turns down an action that starts off the handguard or leaves the magazine out', () => {
    const base = actions.get('reload-rifle')!;
    const offStart = { ...base, left: [[0, 'mag', 0, 0, 0], ...base.left.slice(1)] };
    expect(actionSchema.safeParse(offStart).success).toBe(false);
    const leftOut = {
      ...base,
      mag: [
        [0, 'in'],
        [0.3, 'hand'],
      ],
    };
    expect(actionSchema.safeParse(leftOut).success).toBe(false);
    expect(actionSchema.safeParse(base).success).toBe(true);
  });

  it("keeps the sim's arm zones on the drawn arms through every action, at any look", () => {
    // The sim's arms (sim/zone-table.ts → ACTION_ARMS) are the drawn ones at its shares and
    // pitches, blended between. Out of date (an action, a gun or a hold changed): run
    // `node scripts/anim-check.mjs --zones`.
    const got = new Float64Array(18);
    let worst = { d: 0, at: '' };
    const all: number[] = [];
    const shares = Array.from(
      { length: 2 * ACTION_SHARES - 1 },
      (_, i) => i / (2 * ACTION_SHARES - 2),
    );
    for (const def of actions.values())
      for (const id of actionGuns(def, items)) {
        const gun = gunModel(createWeapon(items, id), items);
        for (const layer of LAYERS)
          for (const share of shares)
            for (const pitch of PITCHES) {
              const want = actionArmJoints(skeleton, gun, def, share, pitch, layer);
              expect(actionArms(id, gun.hold, layer, def.kind, share, pitch, got), id).toBe(true);
              // Elbow and wrist, left then right: the 18's 3–8 and 12–17.
              [3, 6, 12, 15].forEach((o, j) => {
                const d = Math.hypot(
                  got[o]! - want[o]!,
                  got[o + 1]! - want[o + 1]!,
                  got[o + 2]! - want[o + 2]!,
                );
                all.push(d);
                if (d > worst.d)
                  worst = {
                    d,
                    at: `${def.id} on ${id} ${layer} at ${share.toFixed(3)}, pitch ${pitch}, joint ${j}`,
                  };
              });
            }
      }
    // Most samples hold close; a fast hand move between two of the table's shares may stray
    // further (the user's call: five pitches, not a bigger table).
    all.sort((a, b) => a - b);
    expect(all[Math.floor(0.99 * (all.length - 1))]!, 'the 99th percentile').toBeLessThan(
      ACTION_ZONE_LIMIT,
    );
    expect(worst.d, worst.at).toBeLessThan(ACTION_ZONE_WORST);
  }, 300_000);
});

/** How far the sim's arm zones may be from the drawn arms through an action (m): 99 in 100. */
const ACTION_ZONE_LIMIT = 0.03;
/** …and at worst. */
const ACTION_ZONE_WORST = 0.075;
/** The whole look, the table's pitches and the halves between them. */
const PITCHES = ARM_PITCHES.flatMap((p, i) => (i ? [(ARM_PITCHES[i - 1]! + p) / 2, p] : [p]));
