import { clamp } from '../../lib/canvas3d';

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
  const opacity = a.toFixed(3);
  const transform = `translate3d(0, ${yPx.toFixed(1)}px, 0)`;
  const filter = !isCoarsePointer() && blurPx > 0.25 ? `blur(${blurPx.toFixed(1)}px)` : 'none';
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
