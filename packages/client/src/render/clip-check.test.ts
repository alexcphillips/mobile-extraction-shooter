import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { loadBody, loadClips, loadSkeleton } from '../content';
import { CLIP_LIMITS, clipCheck, jointDegrees, jointOrder, jointRotation } from './clip-check';
import { compileSkeleton } from './skeleton-pose';

describe('clip check (CH-4a)', () => {
  const skeleton = compileSkeleton(loadSkeleton());
  const body = loadBody();

  it('holds every clip to CLIP_LIMITS', () => {
    // Failing: `node scripts/anim-check.mjs --clips` says what and where; a generated clip
    // is fixed in its generator (scripts/gen-gait.mjs), not by hand.
    const clips = [...loadClips().values()];
    expect(clips.length).toBeGreaterThan(0);
    for (const def of clips) {
      const over = def.layer === 'lower' ? loadClips().get(`${def.id}-upper`) : undefined;
      const r = clipCheck(def, skeleton, body, over);
      expect(r.slide ?? 0, `${def.id} slide`).toBeLessThanOrEqual(CLIP_LIMITS.slide);
      expect(r.floor ?? 0, `${def.id} floor`).toBeLessThanOrEqual(CLIP_LIMITS.floor);
      expect(r.limit, `${def.id} past ${r.limitBone}'s limits`).toBeLessThanOrEqual(
        CLIP_LIMITS.limit,
      );
      expect(r.arms ?? 0, `${def.id} arms`).toBeLessThanOrEqual(CLIP_LIMITS.arms);
      expect(r.seam ?? 0, `${def.id} seam`).toBeLessThanOrEqual(CLIP_LIMITS.seam);
    }
  }, 60_000);

  it('finds a planted foot sliding and a knee past its limit', () => {
    const walk = loadClips().get('walk')!;
    // Played as if the body went twice as fast, a planted foot skates back over the ground.
    expect(clipCheck({ ...walk, speed: walk.speed! * 2 }, skeleton, body).slide).toBeGreaterThan(
      0.1,
    );
    // A knee bent forward, the wrong way.
    const bent = {
      ...walk,
      keys: { ...walk.keys, shinR: [[0, 40, 0, 0] as [number, number, number, number]] },
    };
    const r = clipCheck(bent, skeleton, body);
    expect([r.limitBone, r.limit > 30]).toEqual(['shinR', true]);
  });

  it("reads a joint in its own order, so a deep squat's thigh isn't a gimbal fault (CH-5a)", () => {
    const thigh = loadSkeleton().bones.find((b) => b.name === 'thighR')!.limits!;
    // Raised past square, the knee out and turned with the toes: inside the hip's reach.
    const q = jointRotation([110, 30, 25], jointOrder('thighR'), new THREE.Quaternion());
    const read = jointDegrees(q, thigh, jointOrder('thighR'));
    expect(read.past).toBe(0);
    expect(read.deg.map(Math.round)).toEqual([110, 30, 25]);
    // Read as the clips are written (YXZ), the same turn is far past (the lock at x = 90°).
    expect(jointDegrees(q, thigh, 'YXZ').past).toBeGreaterThan(20);
  });
});
