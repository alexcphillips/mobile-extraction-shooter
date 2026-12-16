import { loadClips } from '../content';
import {
  armsDown,
  clearArms,
  compileClip,
  type Clip,
  type Pose,
  type Skeleton,
} from '../render/skeleton-pose';
import type { Layer } from '@mes/shared';

const compiled = new Map<string, Clip>();
function clip(id: string, skeleton: Skeleton): Clip | undefined {
  let c = compiled.get(id);
  if (!c) {
    const def = loadClips().get(id);
    if (!def) return undefined;
    compiled.set(id, (c = compileClip(def, skeleton)));
  }
  return c;
}

/** Whether there's a clip by this id in content/animations. */
export function hasClip(id: string): boolean {
  return loadClips().has(id);
}

/**
 * Poses a body from a clip at a part of its length (0–1), for the pages that show clips
 * (the filmstrip, the body sheet). A legs clip takes its `<id>-upper` clip over it when
 * there is one (the spine and head that go with its stance, and the arms for empty hands),
 * its arms then cleared of the worn layer (clearArms), else hangs the arms down; an upper-body clip goes over the rest pose's legs. Leaves the pose updated.
 */
export function clipPose(pose: Pose, id: string, part: number, layer: Layer = 'bare'): void {
  const { skeleton } = pose;
  const main = clip(id, skeleton);
  if (!main) throw new Error(`no clip ${id}`);
  const t = part * main.length;
  pose.reset();
  pose.applyClip(main, t, 1);
  const arms = main.layer === 'lower' ? clip(`${id}-upper`, skeleton) : undefined;
  if (arms) pose.applyClip(arms, part * arms.length, 1);
  pose.update();
  // Arms clips are made for the bare body; worn layers are cleared as the hanging arms are.
  if (arms) clearArms(pose, layer, true);
  else if (main.layer === 'lower') armsDown(pose, layer);
}
