import * as THREE from 'three';
import { createWeapon } from '@mes/shared';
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
    const vm = new Viewmodel();
    vm.setKnife();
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

  it('keeps the knife hand in line with its forearm: held, through a swing and at a run', () => {
    const vm = new Viewmodel();
    vm.setKnife();
    const camera = new THREE.PerspectiveCamera();
    let most = 0;
    const bend = (now: number, running: number, steps: number, drawn = 1): void => {
      vm.running = running;
      vm.steps = steps;
      vm.update(camera, now, 16, 0, 0, 0, drawn, 0);
      most = Math.max(most, vm.knifeWristBend);
    };
    bend(0, 0, 0);
    for (let drawn = 0; drawn <= 1; drawn += 0.1) bend(0, 0, 0, drawn);
    vm.swung(1000, 1);
    for (let ms = 0; ms <= 400; ms += 10) bend(1000 + ms, 0, 0);
    for (let s = 0; s < 2; s += 0.05) bend(5000, 1, s);
    // into and out of a run
    for (let r = 0; r <= 1; r += 0.1) bend(5000, r, 0.5);
    // a swing started at a run
    vm.swung(6000, 1);
    for (let ms = 0; ms <= 400; ms += 10) bend(6000 + ms, 1, 0.5);
    expect(most).toBeLessThan(0.55);
  });

  it("runs a carried gun's sleeves down and back to the body, each on its own side", () => {
    const items = loadItems();
    const camera = new THREE.PerspectiveCamera();
    const toElbow = new THREE.Vector3();
    for (const id of ['akm', 'm9a3']) {
      const vm = new Viewmodel();
      vm.setGun(createWeapon(items, id), items);
      vm.running = 1;
      for (let s = 0; s < 2; s += 0.25) {
        vm.steps = s;
        vm.update(camera, 0, 16, 0, 0, 0, 1, 0);
        for (const [name, side] of [
          ['right sleeve', 1],
          ['left sleeve', -1],
        ] as const) {
          const sleeve = vm.scene.getObjectByName(name)!;
          toElbow.set(0, 0, 1).applyQuaternion(sleeve.quaternion);
          expect(toElbow.y, `${id} ${name}`).toBeLessThan(-0.3);
          expect(toElbow.z, `${id} ${name}`).toBeGreaterThan(0);
          expect(toElbow.x * side, `${id} ${name}`).toBeGreaterThan(0);
        }
      }
    }
  });
});
