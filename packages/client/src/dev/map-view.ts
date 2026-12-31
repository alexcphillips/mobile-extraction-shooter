import * as THREE from 'three';
import { CollisionWorld } from '@mes/shared';
import { loadItems, loadMap } from '../content';
import { characterMaterial, cloneCharacter, loadCharacter } from '../render/character';
import { FLASH, Flashes } from '../render/flashes';
import { GrenadeViews } from '../render/grenades';
import { StandingLight, indoorLight } from '../render/light-bake';
import { buildMap, cullChunks, showDetail, type MapView } from '../render/map';

/*
 * /map-view?map=<id> (dev only, LT-2): a map drawn as the raid draws it (buildMap, the scene
 * light, the baked shadows) and nothing else, for screenshots: scripts/map-shot.mjs --game.
 * The map editor builds its own ground and never shows the bake. ?bake=0 leaves it out;
 * ?free drops the chunks' JS arrays once uploaded, as a build's raid does (PF-5).
 * ?bodies=x,y,z;x,y,z stands the mannequin at each point (its feet), as dark as a raid
 * draws a character standing there (LT-2b). ?flashes=x,y,z;… holds a shot's flash at its
 * brightest at each point (LT-4); ?flashes=boom:x,y,z an explosion's, with a frag's
 * fireball and shockwave nearly full grown. Far chunks are drawn
 * without their small detail, as the raid draws them (PF-6, showDetail); ?detail=all keeps it.
 * window.mapView.look(cx, cy, cz, tx, ty, tz) puts the camera there and draws a frame.
 */

declare global {
  interface Window {
    mapView?: {
      baked: boolean;
      look(...p: number[]): void;
      /** For poking at from the console or a script. */
      scene: THREE.Scene;
      camera: THREE.PerspectiveCamera;
      view: MapView;
      /** The last frame's draw calls and triangles. */
      info(): { calls: number; triangles: number };
    };
  }
}

export async function startMapView(canvas: HTMLCanvasElement): Promise<void> {
  const q = new URLSearchParams(location.search);
  const map = loadMap(q.get('map') ?? 'calder');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(1);
  const { sky, fogNear, fogFar } = map.environment;
  const scene = new THREE.Scene();
  renderer.setClearColor(sky);
  scene.fog = new THREE.Fog(sky, fogNear, fogFar);
  const view = buildMap(map, { bake: q.get('bake') !== '0', free: q.has('free') });
  canvas.addEventListener('webglcontextrestored', () => {
    renderer.setClearColor(sky);
    view.restoreChunks();
  });
  scene.add(view.root);
  const camera = new THREE.PerspectiveCamera(70, 1, 0.1, fogFar);
  const baked = await view.baked;
  const allDetail = q.get('detail') === 'all';
  const bodies = (q.get('bodies') ?? '').split(';').filter(Boolean);
  if (bodies.length) {
    const template = await loadCharacter('/characters/mannequin.glb');
    const standing = new StandingLight(
      new CollisionWorld(map.world),
      map.environment.light,
      indoorLight(map),
    );
    standing.on = baked;
    for (const b of bodies) {
      const [x, y, z] = b.split(',').map(Number) as [number, number, number];
      const { root, mesh } = cloneCharacter(template);
      const material = characterMaterial();
      // as CharacterBody.light: from the chest
      material.color.setScalar(standing.at(x, y + 1.2, z));
      mesh.material = material;
      root.position.set(x, y, z);
      scene.add(root);
    }
  }
  const world = new CollisionWorld(map.world);
  const flashes = new Flashes(world);
  const blasts = new GrenadeViews(loadItems(), world);
  scene.add(blasts.root);
  for (const f of (q.get('flashes') ?? '').split(';').filter(Boolean)) {
    const boom = f.startsWith('boom:');
    const [x, y, z] = (boom ? f.slice(5) : f).split(',').map(Number) as [number, number, number];
    // started a hair from now, so it's at its brightest when drawn
    flashes.add(1e12, x, y, z, boom ? FLASH.explosion : FLASH.shot);
    if (boom) blasts.explode(1e12, x, y, z, 8, 'frag');
  }
  flashes.update(1e12, camera.position);
  blasts.update(1e12 + 250, 1);
  window.mapView = {
    baked,
    scene,
    camera,
    view,
    info: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles }),
    look(cx, cy, cz, tx, ty, tz) {
      renderer.setSize(window.innerWidth, window.innerHeight, false);
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      camera.position.set(cx!, cy!, cz!);
      camera.lookAt(tx!, ty!, tz!);
      if (!allDetail) showDetail(view, camera.position);
      camera.updateMatrixWorld();
      cullChunks(view, camera);
      renderer.render(scene, camera);
    },
  };
}
