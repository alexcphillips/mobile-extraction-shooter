import type { NightVisionDef, VisionShape } from '@mes/shared';

/*
 * What a helmet takes of the view (GZ-2, 2026-11-12): drawn over the screen as one
 * element, never a narrower field of view (too costly on a phone). A soft vignette is the
 * element's CSS (--vignette); a hard shape is one of these SVGs, stretched to the screen.
 */

/** Each hard shape: dark where the helmet is, with its holes cut out (even-odd). */
const SHAPES: Record<VisionShape, string> = {
  // An angular T-shaped slit: a band across the eyes, a stem below the nose.
  slit: "<path fill='rgb(5,5,5)' fill-opacity='0.94' fill-rule='evenodd' d='M0 0H100V100H0Z M3 24H97V54H62V88H38V54H3Z'/>",
  // Cheek guards closing in at the bottom corners.
  cheeks:
    "<path fill='rgb(5,5,5)' fill-opacity='0.92' d='M0 100V58Q10 78 26 100Z M100 100V58Q90 78 74 100Z'/>",
};

/** A shape as a CSS background, stretched over the element; '' for none. */
export function visionBackground(shape: VisionShape | undefined): string {
  if (!shape) return '';
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100' preserveAspectRatio='none'>${SHAPES[shape]}</svg>`;
  return `url("data:image/svg+xml;utf8,${encodeURIComponent(svg)}") center / 100% 100% no-repeat`;
}

/** What a helmet draws over the view. */
export interface View {
  vignette?: number | undefined;
  shape?: VisionShape | undefined;
}

/** Sets an overlay element to a view: shown with a shape or a vignette, else hidden. */
export function showVision(el: HTMLElement, view: View | undefined): void {
  const shape = visionBackground(view?.shape);
  el.classList.toggle('on', !!(shape || view?.vignette));
  el.style.setProperty('--vignette', String(view?.vignette ?? 0));
  // Over the CSS vignette (its own background-image, kept last).
  el.style.background = shape ? `${shape}, var(--vignette-image)` : '';
}

/**
 * Night vision (GZ-5) as one overlay over the screen: the tube's dark mask, grain and the
 * tint, blended over the picture (styles/hud.css, #nv-view); brightness and softness are set on
 * the canvas and the renderer by the caller. Null hides it.
 */
export function showNightVision(el: HTMLElement, nv: NightVisionDef | null): void {
  el.classList.toggle('on', !!nv);
  if (!nv) return;
  el.style.setProperty('--nv-tint', nv.tint);
  el.style.setProperty('--nv-noise', String(nv.noise));
  el.classList.toggle('dual', nv.shape === 'dual');
}
