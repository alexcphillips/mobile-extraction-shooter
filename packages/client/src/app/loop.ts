import type * as THREE from 'three';
import type { Controls } from '../input/controls';
import { pause } from './pause';

/**
 * Runs the frame loop until paused (a party raid's until it ends). While paused nothing ticks or draws, every touch is
 * let go, and the first frame after resuming counts as a normal frame, not the time away.
 */
export function startLoop(
  renderer: THREE.WebGLRenderer,
  controls: Controls,
  frame: (time: number, dtMs: number) => void,
): void {
  let last = -1;
  const run = (): void => {
    last = -1;
    renderer.setAnimationLoop((time) => {
      if (pause.stopped) return void renderer.setAnimationLoop(null);
      const dtMs = last < 0 ? 16.7 : time - last;
      last = time;
      frame(time, dtMs);
    });
  };
  pause.subscribe((paused) => {
    if (paused) {
      if (pause.stopped) renderer.setAnimationLoop(null);
      controls.reset();
    } else run();
  });
  if (!pause.paused) run();
}

/**
 * Calls `fn` about 30 times a second while the page is hidden, with the seconds since the
 * last call. Frames stop then, and a page's own timers slow to one a second; a worker's
 * don't (on a PC: iOS stops the lot).
 */
export function tickWhileHidden(fn: (seconds: number) => void): void {
  const code =
    'let t;onmessage=(e)=>{clearInterval(t);if(e.data)t=setInterval(()=>postMessage(0),33)}';
  const worker = new Worker(URL.createObjectURL(new Blob([code], { type: 'text/javascript' })));
  let last = 0;
  worker.onmessage = () => {
    if (!document.hidden) return;
    const now = performance.now();
    fn((now - last) / 1000);
    last = now;
  };
  const check = (): void => {
    last = performance.now();
    worker.postMessage(document.hidden);
  };
  document.addEventListener('visibilitychange', check);
  check();
}
