import { clamp, smoothstep } from '../../lib/canvas3d';

/**
 * Shared Active-Hold DOM text envelope:
 * crisp fade-in [fadeInStart -> fadeInEnd], razor-sharp static hold [fadeInEnd -> fadeOutStart] (opacity 1),
 * crisp fade-out [fadeOutStart -> fadeOutEnd].
 */
export function computeActiveHoldTextEnvelope(
  t: number,
  fadeInStart = 0.04,
  fadeInEnd = 0.12,
  fadeOutStart = 0.88,
  fadeOutEnd = 0.96,
): {
  alpha: number;
  inP: number;
  outP: number;
} {
  const inP = smoothstep(fadeInStart, fadeInEnd, t);
  const outP = smoothstep(fadeOutStart, fadeOutEnd, t);
  return { alpha: inP * (1 - outP), inP, outP };
}

interface CachedVisualState {
  opacity: string;
  transform: string;
  filter: string;
  pointerEvents: string;
  hidden: boolean;
}

const layerVisualCache = new WeakMap<HTMLElement, CachedVisualState>();

function isCoarsePointer(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;
}

/**
 * Imperatively updates a sticky HUD overlay layer with zero React re-renders.
 * Caches previously written CSS values to eliminate redundant DOM mutations,
 * disables expensive blur rasterization on coarse touch devices, and sets
 * `inert` + `visibility: hidden` when invisible so hidden controls leave the Tab order.
 */
export function setLayerVisual(
  el: HTMLElement | null,
  alpha: number,
  yPx = 0,
  blurPx = 0,
): void {
  if (!el) return;
  const a = clamp(alpha, 0, 1);
  const hidden = a < 0.01;
  const isSettledVisible = a >= 0.992 && Math.abs(yPx) < 0.45 && blurPx <= 0.3;

  const opacity = isSettledVisible ? '1' : a.toFixed(3);
  const transform =
    isSettledVisible || Math.abs(yPx) < 0.45
      ? 'none'
      : `translate3d(0, ${Math.round(yPx)}px, 0)`;
  const filter =
    isSettledVisible || isCoarsePointer() || blurPx <= 0.3
      ? 'none'
      : `blur(${blurPx.toFixed(1)}px)`;
  const pointerEvents = a > 0.4 ? 'auto' : 'none';

  const prev = layerVisualCache.get(el);
  if (!prev || prev.opacity !== opacity) {
    el.style.opacity = opacity;
  }
  if (!prev || prev.transform !== transform) {
    el.style.transform = transform;
  }
  if (!prev || prev.filter !== filter) {
    el.style.filter = filter;
  }
  if (!prev || prev.pointerEvents !== pointerEvents) {
    el.style.pointerEvents = pointerEvents;
  }
  if (!prev || prev.hidden !== hidden) {
    el.style.visibility = hidden ? 'hidden' : '';
    el.inert = hidden;
  }

  layerVisualCache.set(el, { opacity, transform, filter, pointerEvents, hidden });
}
