import { prefersReducedMotion } from './view-transition';

export function clamp01(value: number): number {
  if (value <= 0) return 0;
  if (value >= 1) return 1;
  return value;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  if (edge0 === edge1) return x < edge0 ? 0 : 1;
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

export function easeOutCubic(t: number): number {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 3);
}

export function easeInOutCubic(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

/**
 * Compute normalized progress [0, 1] for a sticky scrollytelling chapter track
 * spanning from viewport entry to exit.
 */
export function getStickyTrackProgress(track: HTMLElement, vh: number): number {
  const rect = track.getBoundingClientRect();
  const scrollable = Math.max(track.offsetHeight - vh, 1);
  return clamp01(-rect.top / scrollable);
}

/**
 * Batches scroll and resize listeners into a single requestAnimationFrame pass.
 * Returns a cleanup function that cancels any pending frame and detaches listeners.
 */
export function createRafScrollLoop(callback: () => void): () => void {
  if (typeof window === 'undefined') {
    return () => {};
  }

  let rafId: number | null = null;
  let disposed = false;

  const run = () => {
    rafId = null;
    if (!disposed) {
      callback();
    }
  };

  const schedule = () => {
    if (rafId !== null || disposed) return;
    rafId = window.requestAnimationFrame(run);
  };

  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule, { passive: true });

  // Run initial measurement immediately.
  run();

  return () => {
    disposed = true;
    window.removeEventListener('scroll', schedule);
    window.removeEventListener('resize', schedule);
    if (rafId !== null) {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
  };
}

export function shouldAnimateScroll(): boolean {
  return !prefersReducedMotion();
}
