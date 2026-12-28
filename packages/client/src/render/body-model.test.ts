import { SKELETON_BONES, type ModelPart, type Outfit } from '@mes/shared';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { loadBody, loadItems, loadSkeleton } from '../content';
import { NO_WORN, bodyGeometry } from './body-model';
import { TriangleBuilder } from './geometry';
import { fistInRest } from './knife-hold';
import { compileSkeleton } from './skeleton-pose';

const skeleton = compileSkeleton(loadSkeleton());
const body = loadBody();
const items = loadItems();
const outfit: Outfit = { ...body.colors };

describe('our body (CH-2)', () => {
  it('is one mesh, every vertex on one bone, inside its budget', () => {
    const g = bodyGeometry(body, skeleton, outfit, NO_WORN, items);
    const n = g.getAttribute('position').count;
    expect(n / 3).toBeLessThanOrEqual(2200);
    const index = g.getAttribute('skinIndex');
    const weight = g.getAttribute('skinWeight');
    const bones = new Set<number>();
    for (let i = 0; i < n; i++) {
      expect(weight.getX(i)).toBe(1);
      bones.add(index.getX(i));
    }
    // Every bone has a piece.
    expect(bones.size).toBe(SKELETON_BONES.length);
  });

  it('keeps each piece near its bone, and the head inside the head volume', () => {
    const g = bodyGeometry(body, skeleton, outfit, NO_WORN, items);
    const pos = g.getAttribute('position');
    const index = g.getAttribute('skinIndex');
    // The head volume is in the head bone's frame (CH-3g: the volume the head and head
    // gear are built round; the sim's head zone is fitted to the skull inside it).
    const head = skeleton.def.headVolume;
    const headAt = new THREE.Vector3().fromArray(skeleton.rest, skeleton.index.head * 3);
    const axis = new THREE.Line3(
      new THREE.Vector3(...head.a).add(headAt),
      new THREE.Vector3(...head.b).add(headAt),
    );
    const p = new THREE.Vector3();
    const near = new THREE.Vector3();
    const at = (i: number) => new THREE.Vector3().fromArray(skeleton.rest, i * 3);
    const bones = SKELETON_BONES.map((_, i) => {
      const child = [...skeleton.parent].indexOf(i);
      return new THREE.Line3(at(i), at(child < 0 ? i : child));
    });
    for (let i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i);
      const bone = index.getX(i);
      // No vertex is more than 0.22 m from its bone: the segment from its joint to its
      // child's (the joint alone for a hand, foot or head; a foot reaches its toe).
      expect(bones[bone]!.closestPointToPoint(p, true, near).distanceTo(p)).toBeLessThan(0.22);
      if (bone === skeleton.index.head)
        expect(axis.closestPointToPoint(p, true, near).distanceTo(p)).toBeLessThan(head.radius);
    }
  });

  it('tints each piece by its outfit slot, keeping its shades', () => {
    const red: Outfit = { ...outfit, top: '#c0392b' };
    const plain = bodyGeometry(body, skeleton, outfit, NO_WORN, items).getAttribute('color');
    const g = bodyGeometry(body, skeleton, red, NO_WORN, items);
    const color = g.getAttribute('color');
    const index = g.getAttribute('skinIndex');
    const k = new THREE.Color('#c0392b');
    const was = new THREE.Color(body.colors.top);
    let chest = 0;
    for (let i = 0; i < color.count; i++) {
      const bone = index.getX(i);
      if (bone === skeleton.index.chest) {
        expect(color.getX(i)).toBeCloseTo(Math.min(1, (plain.getX(i) * k.r) / was.r), 5);
        chest++;
      } else if (bone === skeleton.index.head) {
        expect(color.getX(i)).toBe(plain.getX(i));
      }
    }
    expect(chest).toBeGreaterThan(0);
  });

  it('leaves the head out under a helmet that hides it', () => {
    const full = [...items.values()].find((d) => d.type === 'armor' && d.hidesHead)!;
    expect(full).toBeDefined();
    // The same helmet without the flag: the difference on the head bone is the body's head.
    const open = new Map(items).set(full.id, { ...full, hidesHead: undefined } as typeof full);
    const onHead = (db: typeof items) => {
      const g = bodyGeometry(body, skeleton, outfit, { ...NO_WORN, helmet: full.id }, db);
      const index = g.getAttribute('skinIndex');
      let n = 0;
      for (let i = 0; i < index.count; i++) if (index.getX(i) === skeleton.index.head) n++;
      return n;
    };
    const headParts = body.model.parts.filter((p) => p.group === 'head').length;
    expect(headParts).toBeGreaterThan(0);
    const bare = bodyGeometry(body, skeleton, outfit, NO_WORN, items).getAttribute('skinIndex');
    let headVerts = 0;
    for (let i = 0; i < bare.count; i++) if (bare.getX(i) === skeleton.index.head) headVerts++;
    expect(onHead(open) - onHead(items)).toBe(headVerts);
  });

  it("hangs an outfit's collarbone plating on the collarbones, mirrored to both (CH-3d)", () => {
    const pad: ModelPart = {
      type: 'box',
      pos: [-0.16, 1.5, 0],
      size: [0.08, 0.02, 0.1],
      color: '#445544',
    };
    const plated: Outfit = {
      ...outfit,
      plating: [{ bone: 'clavicleL', mirror: true, parts: [pad] }],
    };
    const count = (o: Outfit) => {
      const index = bodyGeometry(body, skeleton, o, NO_WORN, items).getAttribute('skinIndex');
      const n = new Map<number, number>();
      for (let i = 0; i < index.count; i++) n.set(index.getX(i), (n.get(index.getX(i)) ?? 0) + 1);
      return n;
    };
    const bare = count(outfit);
    const with_ = count(plated);
    const { clavicleL, clavicleR, chest } = skeleton.index;
    const added = (bone: number) => (with_.get(bone) ?? 0) - (bare.get(bone) ?? 0);
    expect(added(clavicleL)).toBeGreaterThan(0);
    expect(added(clavicleR)).toBe(added(clavicleL));
    expect(added(chest)).toBe(0);
  });

  it("hangs an armor's shoulder pieces on the collarbones, the rest on its mount (CH-3f)", () => {
    const armor = items.get('plate-carrier')!;
    const parts = armor.model!.parts;
    const padded = {
      ...armor,
      model: {
        ...armor.model!,
        parts: [
          ...parts,
          { ...parts[0]!, group: 'clavicleR' },
          { ...parts[0]!, group: 'clavicleL' },
        ],
      },
    } as typeof armor;
    const db = new Map(items).set(armor.id, padded);
    const on = (bone: number, d: typeof items) => {
      const index = bodyGeometry(
        body,
        skeleton,
        outfit,
        { ...NO_WORN, armor: armor.id },
        d,
      ).getAttribute('skinIndex');
      let n = 0;
      for (let i = 0; i < index.count; i++) if (index.getX(i) === bone) n++;
      return n;
    };
    const { clavicleL, clavicleR, chest } = skeleton.index;
    expect(on(clavicleR, db) - on(clavicleR, items)).toBeGreaterThan(0);
    expect(on(clavicleL, db) - on(clavicleL, items)).toBe(on(clavicleR, db) - on(clavicleR, items));
    expect(on(chest, db)).toBe(on(chest, items));
  });

  it('leaves out a piece that cannot be built and names it, the rest still drawn', () => {
    const whole = bodyGeometry(body, skeleton, outfit, NO_WORN, items);
    // A loft whose ring isn't a ring: what a phone once threw on, leaving an enemy undrawn.
    const broken = {
      kind: 'loft',
      x: 0,
      y: 0,
      z: 0,
      yaw: 0,
      pitch: 0,
      roll: 0,
      color: 0,
      sides: 6,
      rings: [5, 6],
    } as unknown as Parameters<TriangleBuilder['shape']>[0];
    const g = bodyGeometry(body, skeleton, outfit, NO_WORN, items, [broken]);
    expect(g.getAttribute('position').count).toBe(whole.getAttribute('position').count);
    expect(g.userData.failed).toHaveLength(1);
    expect(g.userData.failed[0]).toContain('"rings":[5,6]');
    expect(whole.userData.failed).toBeUndefined();
  });

  it('draws the fist round a knife in place of the open right hand', () => {
    const { rest, index } = skeleton;
    const fist = fistInRest([0, 0, 0], outfit.hands, rest, index.handR);
    const count = (f: typeof fist | null, bone: number): number => {
      const g = bodyGeometry(body, skeleton, outfit, NO_WORN, items, null, null, [], false, f);
      const at = g.getAttribute('skinIndex');
      let n = 0;
      for (let i = 0; i < at.count; i++) if (at.getX(i) === bone) n++;
      return n;
    };
    const b = new TriangleBuilder(false);
    for (const s of fist.shapes) b.shape(s);
    const drawn = b.build().getAttribute('position').count;
    expect(count(fist, index.handR)).toBe(drawn);
    expect(count(null, index.handR)).not.toBe(drawn);
    expect(count(fist, index.handL)).toBe(count(null, index.handL));
    // Every fist is in every knife holder's draw, so it stays cheap.
    expect(drawn / 3).toBeLessThanOrEqual(320);
  });
});
