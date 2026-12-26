import { MAG_CHECK, createWeapon } from '@mes/shared';
import * as THREE from 'three';
import { loadItems } from '../content';
import { GUN_FOV } from '../hud/optic';
import { Viewmodel } from '../render/viewmodel';

/**
 * /bodies?body=hands: the first-person hands as the raid draws them, a still per cell, so a
 * hold, a swing or a sprint carry can be looked at without playing (`scripts/hands-shot.mjs`
 * screenshots it once `data-hands="ready"` is on the body). Each row is one thing in the
 * hands: ?rows=knife,rifle,pistol,knife-swing,rifle-check,knife-run,rifle-run,pistol-run (all by
 * default),
 * ?rifle=<id>,<id> and ?pistol=<id> for the guns, ?fit=<id>,<id> for parts on the rifle, ?frames=<n> stills across a swing or two steps,
 * ?cols=<n> of them to a line.
 */
const CELL_W = 390;
const CELL_H = 180;
const LABEL_H = 16;
/** How long the sheet's swing lasts (ms): the viewmodel's own longest. */
const SWING_MS = 400;

interface Cell {
  label: string;
  /** A swing's share (0–1), or none. */
  swing?: number;
  /** Footfalls into a sprint, or not sprinting. */
  steps?: number;
  /** A magazine check's share (0–1), or none. */
  check?: number;
}

interface Row {
  hold: 'knife' | 'rifle' | 'pistol';
  cells: Cell[];
  /** The rifle held, of those asked for. */
  rifle?: string;
}

const across = (n: number, to: number): number[] =>
  Array.from({ length: n }, (_, i) => (i / n) * to);

function rows(frames: number): Record<string, Row> {
  const run = (hold: Row['hold']): Row => ({
    hold,
    cells: across(frames, 2).map((s) => ({
      label: `${hold} sprint, step ${s.toFixed(2)}`,
      steps: s,
    })),
  });
  return {
    knife: { hold: 'knife', cells: [{ label: 'knife held' }] },
    rifle: { hold: 'rifle', cells: [{ label: 'rifle at the hip' }] },
    pistol: { hold: 'pistol', cells: [{ label: 'pistol at the hip' }] },
    'knife-swing': {
      hold: 'knife',
      cells: across(frames, 1).map((p) => ({ label: `knife swing ${p.toFixed(2)}`, swing: p })),
    },
    'rifle-check': {
      hold: 'rifle',
      cells: across(frames, 1).map((p) => ({ label: `magazine check ${p.toFixed(2)}`, check: p })),
    },
    'knife-run': run('knife'),
    'rifle-run': run('rifle'),
    'pistol-run': run('pistol'),
  };
}

export function startHandsSheet(
  canvas: HTMLCanvasElement,
  status: HTMLElement,
  q: URLSearchParams,
): void {
  const items = loadItems();
  const cols = Number(q.get('cols') ?? 4);
  const all = rows(Number(q.get('frames') ?? cols));
  const wanted = (q.get('rows') ?? Object.keys(all).join(',')).split(',');
  // Each row's stills, `cols` to a line.
  const rifles = (q.get('rifle') ?? 'akm').split(',');
  const sheet = wanted.flatMap((name): Row[] => {
    const row = all[name];
    if (!row) return [];
    const lines: Row[] = [];
    // A rifle's row once for each rifle asked for.
    for (const rifle of row.hold === 'rifle' ? rifles : [undefined]) {
      const cells = rifle
        ? row.cells.map((c) => ({ ...c, label: `${rifle}: ${c.label}` }))
        : row.cells;
      for (let i = 0; i < cells.length; i += cols)
        lines.push({
          hold: row.hold,
          cells: cells.slice(i, i + cols),
          ...(rifle ? { rifle } : {}),
        });
    }
    return lines;
  });
  const width = cols * CELL_W;
  const rowH = CELL_H + LABEL_H;
  const height = sheet.length * rowH;
  document.body.style.background = '#1d2126';
  document.body.style.overflow = 'auto';
  status.textContent = '';
  const hud = document.getElementById('hud');
  if (hud) hud.style.display = 'none';
  Object.assign(canvas.style, {
    position: 'absolute',
    left: '0',
    top: '0',
    width: `${width}px`,
    height: `${height}px`,
  });
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    preserveDrawingBuffer: true,
  });
  renderer.setPixelRatio(window.devicePixelRatio);
  renderer.setSize(width, height, false);
  renderer.autoClear = false;
  renderer.setClearColor(0x1d2126);
  renderer.clear();
  const backdrop = new THREE.Scene();
  backdrop.background = new THREE.Color(0x9fb3c6);
  backdrop.add(
    new THREE.Mesh(
      new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2).translate(0, -1.6, 0),
      new THREE.MeshBasicMaterial({ color: 0x6b8a4e }),
    ),
  );
  // The raid's gun camera from the hip, on a phone held sideways.
  const camera = new THREE.PerspectiveCamera(GUN_FOV, CELL_W / CELL_H, 0.005, 400);
  const fit = q.get('fit')?.split(',') ?? [];
  const pistol = createWeapon(items, q.get('pistol') ?? 'm9a3');
  renderer.setScissorTest(true);
  sheet.forEach((row, r) => {
    const vm = new Viewmodel();
    if (row.hold === 'knife') vm.setKnife();
    else vm.setGun(row.rifle ? createWeapon(items, row.rifle, fit) : pistol, items);
    row.cells.forEach((cell, c) => {
      const x = c * CELL_W;
      const y = height - r * rowH - LABEL_H - CELL_H; // viewports count from the bottom
      let now = 1e6;
      if (cell.swing !== undefined) {
        vm.swung(0, SWING_MS / 800);
        now = cell.swing * SWING_MS;
      } else vm.swung(-1e6, 1);
      vm.checking = cell.check === undefined ? 0 : MAG_CHECK.time * (1 - cell.check);
      vm.running = cell.steps === undefined ? 0 : 1;
      vm.steps = cell.steps ?? 0;
      vm.update(camera, now, 16, 0, 0, 0, 1, 0);
      renderer.setViewport(x, y, CELL_W - 2, CELL_H);
      renderer.setScissor(x, y, CELL_W - 2, CELL_H);
      renderer.clear();
      renderer.render(backdrop, camera);
      renderer.clearDepth();
      renderer.render(vm.scene, camera);
      const el = document.createElement('div');
      el.textContent = cell.label;
      Object.assign(el.style, {
        position: 'absolute',
        left: `${x + 4}px`,
        top: `${r * rowH + 1}px`,
        color: '#d8dde3',
        font: '11px/1.35 ui-monospace, Menlo, monospace',
      });
      document.body.appendChild(el);
    });
  });
  document.body.dataset.hands = 'ready';
}
