import * as THREE from 'three';
import { loadBody, loadItems, loadSkeleton } from '../content';
import { BodyMesh, NO_WORN, bodyGeometry, type WornGear } from '../render/body-model';
import { FIT_KIT, FIT_POSES, kitLayer, type FitKit, type FitPose } from '../render/fit-check';
import { itemMaterial, setSceneLight } from '../render/material';
import { LOBBY_LIGHT } from '../render/lobby-character';
import { FOV } from '../hud/optic';
import { Pose, compileSkeleton } from '../render/skeleton-pose';
import { clipPose, hasClip } from './clip-pose';
import { heldFist, heldGeometry, outfitOf } from './own';

/**
 * /bodies?body=sheet (CH-3e): the body sheet. Kits down the side, the fit poses across;
 * each cell is the body close up from the front left (the look target's angle) and at
 * RANGE as a phone shows it, pixel for pixel. `scripts/body-sheet.mjs` picks the kits from
 * the fit numbers and screenshots the page once `data-sheet="ready"` is on the body.
 * ?kits=[{"label":"…","kit":{"armor":"plate-carrier"}},…] (JSON), ?poses=T,down,rAim (a
 * clip at a part of its length too: walk@0.25),
 * ?outfit=scav-2; ?light=lobby for the lobby's light; ?detail=1 for its surface detail; ?turn=90 turns the figures.
 */
const LABEL_W = 200;
const HEAD_H = 24;
const CLOSE_W = 130;
const RANGE_W = 80;
const CELL_H = 200;
/** Meters to the far view: a mid-range fight. */
const RANGE = 15;
/**
 * A phone's pixels per radian in the raid: an iPhone held sideways, 1,179 pixels tall,
 * at the mobile field of view. The far view's camera matches it, so the body there is
 * as many pixels tall as on the phone.
 */
const PHONE_PX_PER_RAD = 1179 / (2 * Math.tan(((FOV / 2) * Math.PI) / 180));

interface SheetKit {
  label: string;
  kit: FitKit;
}

export function startBodySheet(
  canvas: HTMLCanvasElement,
  status: HTMLElement,
  q: URLSearchParams,
): void {
  const items = loadItems();
  const skeleton = compileSkeleton(loadSkeleton());
  const body = loadBody();
  const outfit = outfitOf(q.get('outfit'));
  // ?light=lobby draws the sheet in the lobby's light, not the studio's
  if (q.get('light') === 'lobby') setSceneLight(LOBBY_LIGHT);
  // ?detail=1 adds the body's lobby-only surface detail
  const detail = q.get('detail') === '1';
  // ?turn=<degrees> turns every figure on the spot, as dragging the lobby's does, while the
  // light and the cameras stay
  const turn = (Number(q.get('turn') ?? 0) * Math.PI) / 180;
  const kits: SheetKit[] = q.has('kits')
    ? (JSON.parse(q.get('kits')!) as SheetKit[])
    : [
        { label: 'bare', kit: {} },
        { label: 'test kit', kit: FIT_KIT },
      ];
  const wanted = q.get('poses')?.split(',');
  // A fit pose by name, or a clip at a part of its length: walk@0.25 (CH-4a).
  const poses: FitPose[] = wanted
    ? wanted.flatMap((name): FitPose[] => {
        const fit = FIT_POSES.find((p) => p.name === name);
        if (fit) return [fit];
        const [id, part] = name.split('@');
        if (!id || !hasClip(id)) return [];
        return [{ name, set: (p, _, layer) => clipPose(p, id, Number(part ?? 0), layer) }];
      })
    : [...FIT_POSES];

  const cellW = CLOSE_W + RANGE_W;
  const width = poses.length * cellW;
  const height = kits.length * CELL_H;
  document.body.style.background = '#1d2126';
  document.body.style.overflow = 'auto';
  status.textContent = '';
  // The HUD's stats and server lines would sit over the labels.
  const hud = document.getElementById('hud');
  if (hud) hud.style.display = 'none';
  Object.assign(canvas.style, {
    position: 'absolute',
    left: `${LABEL_W}px`,
    top: `${HEAD_H}px`,
    width: `${width}px`,
    height: `${height}px`,
  });

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    preserveDrawingBuffer: true,
  });
  renderer.setPixelRatio(window.devicePixelRatio); // body-sheet.mjs --scale sets it
  renderer.setSize(width, height, false);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x9fb4c4);
  scene.add(
    new THREE.Mesh(
      new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0x7d8a6a }),
    ),
  );

  // Every body stands at the origin; each cell shows only its own.
  const gunMaterial = itemMaterial();
  const guns = new Map<string, THREE.BufferGeometry>();
  const meshes = kits.map(({ kit }) => {
    const worn: WornGear = { ...NO_WORN, ...kit };
    const look = (fist: ReturnType<typeof heldFist>): THREE.BufferGeometry =>
      bodyGeometry(body, skeleton, outfit, worn, items, null, null, [], detail, fist);
    const geometry = look(null);
    return poses.map((fp) => {
      const pose = new Pose(skeleton);
      fp.set(pose, items, kitLayer(kit));
      pose.update();
      const fist = heldFist(items, fp.holds, outfit, skeleton);
      const mesh = new BodyMesh(fist ? look(fist) : geometry, skeleton);
      mesh.pose(pose);
      if (fp.holds) {
        let g = guns.get(fp.holds);
        if (!g) guns.set(fp.holds, (g = heldGeometry(items, fp.holds)));
        const gun = new THREE.Mesh(g, gunMaterial);
        gun.matrixAutoUpdate = false;
        gun.matrix.fromArray(pose.weapon);
        mesh.mesh.add(gun);
      }
      mesh.mesh.rotation.y = turn;
      mesh.mesh.visible = false;
      scene.add(mesh.mesh);
      return mesh.mesh;
    });
  });

  // Close: from the front left and a little above, as the look target is drawn.
  const close = new THREE.PerspectiveCamera(40, CLOSE_W / CELL_H, 0.05, 50);
  close.position
    .set(-0.7, 0.3, -0.75)
    .normalize()
    .multiplyScalar(2.9)
    .add(new THREE.Vector3(0, 1.05, 0));
  close.lookAt(0, 1.05, 0);
  // Far: from a standing eye, a little to the front left.
  const farFov = (2 * Math.atan(CELL_H / 2 / PHONE_PX_PER_RAD) * 180) / Math.PI;
  const far = new THREE.PerspectiveCamera(farFov, RANGE_W / CELL_H, 0.5, 200);
  far.position.set(-0.35 * RANGE, 1.6, -0.94 * RANGE);
  far.lookAt(0, 1.0, 0);

  renderer.setScissorTest(true);
  const draw = (cam: THREE.Camera, x: number, y: number, w: number): void => {
    renderer.setViewport(x, y, w, CELL_H);
    renderer.setScissor(x, y, w, CELL_H);
    renderer.render(scene, cam);
  };
  meshes.forEach((row, r) =>
    row.forEach((mesh, c) => {
      mesh.visible = true;
      const x = c * cellW;
      const y = height - (r + 1) * CELL_H; // viewports count from the bottom
      draw(close, x, y, CLOSE_W);
      draw(far, x + CLOSE_W, y, RANGE_W);
      mesh.visible = false;
    }),
  );

  const label = (text: string, css: Partial<CSSStyleDeclaration>): void => {
    const el = document.createElement('div');
    el.textContent = text;
    Object.assign(el.style, {
      position: 'absolute',
      color: '#d8dde3',
      font: '11px/1.35 ui-monospace, Menlo, monospace',
      whiteSpace: 'pre-wrap',
      ...css,
    });
    document.body.appendChild(el);
  };
  label(`close | ${RANGE} m, phone size`, { left: '4px', top: '5px', width: `${LABEL_W - 8}px` });
  poses.forEach((p, c) =>
    label(`${p.name}${p.holds ? ` (${p.holds})` : ''}`, {
      left: `${LABEL_W + c * cellW}px`,
      top: '5px',
      width: `${cellW}px`,
      textAlign: 'center',
    }),
  );
  kits.forEach((k, r) =>
    label(k.label, {
      left: '6px',
      top: `${HEAD_H + r * CELL_H + 6}px`,
      width: `${LABEL_W - 12}px`,
    }),
  );
  document.body.dataset.sheet = 'ready';
}
