import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { loadItems } from '../content';
import { handPose, runCarry, runPump } from './run-pose';
import { Viewmodel } from './viewmodel';

describe('the running carry', () => {
  it('repeats every two steps, and moves without a jump in between', () => {
    const elbow = new THREE.Vector3();
    const pose = {
      rifle: (s: number) => runCarry('rifle', s, handPose()),
      pistol: (s: number) => runCarry('pistol', s, handPose()),
      knife: (s: number) => runPump(s, handPose(), elbow),
    };
    for (const at of Object.values(pose)) {
      expect(at(2).at.distanceTo(at(0).at)).toBeLessThan(1e-9);
      expect(at(2).turn.angleTo(at(0).turn)).toBeLessThan(1e-6);
      let most = 0;
      let moved = 0;
      for (let s = 0; s < 2; s += 0.02) {
        const step = at(s + 0.02).at.distanceTo(at(s).at);
        most = Math.max(most, step);
        moved += step;
      }
      expect(most).toBeLessThan(0.02);
      expect(moved).toBeGreaterThan(0.05);
    }
  });

  it('leaves the knife where it is until the run starts, then pumps it and the left arm', () => {
    const items = loadItems();
    const id = [...items.values()].find((d) => d.type === 'melee')!.id;
    const vm = new Viewmodel();
    vm.setKnife(id, items);
    const camera = new THREE.PerspectiveCamera();
    const at = (running: number, steps: number) => {
      vm.running = running;
      vm.steps = steps;
      vm.update(camera, 0, 16, 0, 0, 0, 1, 0);
      return vm.muzzleWorld(new THREE.Vector3());
    };
    expect(at(0, 0.5).distanceTo(at(0, 1.5))).toBeLessThan(1e-9);
    expect(at(1, 0.5).distanceTo(at(1, 1.5))).toBeGreaterThan(0.1);
  });
});
