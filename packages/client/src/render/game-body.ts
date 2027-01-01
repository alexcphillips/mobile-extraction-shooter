import type { Character, ItemDb, Outfit } from '@mes/shared';
import type * as THREE from 'three';
import type { StandingLight } from './light-bake';

/**
 * A character as the game draws it (CH-5b): the pack's CharacterBody or our OwnBody, the
 * same to the raid, the lobby and /bodies. `?body=own` picks ours until it's the default.
 */
export interface GameBody {
  readonly root: THREE.Object3D;
  /** After each tick: where the character is now, to interpolate from the last. */
  tick(ch: Character): void;
  /** Places it between the last two ticks (alpha 0–1) and animates it. */
  update(
    ch: Character,
    items: ItemDb,
    alpha: number,
    dt: number,
    camera: THREE.Camera,
    frustum: THREE.Frustum,
  ): void;
  /** Drawn as dark as where it stands. */
  light(standing: StandingLight, dt: number): void;
  readonly laserCount: number;
  laserRay(i: number, from: THREE.Vector3, dir: THREE.Vector3): void;
  /** Its flashlight's lens in the world, as its gun was last drawn; false without one. */
  lightLens(out: THREE.Vector3): boolean;
  readonly suppressed: boolean;
  fired(): void;
  hit(): void;
  swung(): void;
  dispose(): void;
}

/** Makes a body for a character in an outfit. */
export type BodyMaker = (outfit: Outfit, c: Character) => GameBody;

/** Whether the page draws our own body: the default (CH-5c), the pack's only for comparing
 * (`?body=pack`). */
export function wantsOwnBody(search = location.search): boolean {
  return new URLSearchParams(search).get('body') !== 'pack';
}
