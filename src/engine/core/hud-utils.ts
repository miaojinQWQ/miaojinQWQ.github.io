import { clamp } from '../../lib/canvas3d';

/**
 * Imperatively updates a sticky HUD overlay layer with zero React re-renders.
 * Uses GPU-composited opacity + translate3d + conditional blur.
 */
export function setLayerVisual(
  el: HTMLElement | null,
  alpha: number,
  yPx = 0,
  blurPx = 0,
): void {
  if (!el) return;
  const a = clamp(alpha, 0, 1);
  el.style.opacity = a.toFixed(3);
  el.style.transform = `translate3d(0, ${yPx.toFixed(1)}px, 0)`;
  el.style.filter = blurPx > 0.25 ? `blur(${blurPx.toFixed(1)}px)` : 'none';
  el.style.pointerEvents = a > 0.4 ? 'auto' : 'none';
}
