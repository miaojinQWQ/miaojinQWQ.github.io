import { flushSync } from 'react-dom';
import type { TransitionOrigin } from './types';

interface ViewTransitionLike {
  ready: Promise<void>;
  finished: Promise<void>;
}

type StartViewTransitionFn = (updateCallback: () => void) => ViewTransitionLike;

function getStartViewTransition(): StartViewTransitionFn | null {
  if (typeof document === 'undefined') return null;
  const doc = document as Document & { startViewTransition?: StartViewTransitionFn };
  return typeof doc.startViewTransition === 'function'
    ? doc.startViewTransition.bind(doc)
    : null;
}

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function runRadialTransition(applyDomUpdate: () => void, origin?: TransitionOrigin): void {
  const startVT = getStartViewTransition();
  if (!startVT || prefersReducedMotion()) {
    applyDomUpdate();
    return;
  }

  const root = document.documentElement;
  const x = origin?.x ?? window.innerWidth / 2;
  const y = origin?.y ?? 40;
  const endRadius = Math.hypot(
    Math.max(x, window.innerWidth - x),
    Math.max(y, window.innerHeight - y),
  );

  root.dataset.vt = 'radial';

  const transition = startVT(() => {
    flushSync(applyDomUpdate);
  });

  transition.ready
    .then(() => {
      root.animate(
        {
          clipPath: [
            `circle(0px at ${x}px ${y}px)`,
            `circle(${endRadius}px at ${x}px ${y}px)`,
          ],
        },
        {
          duration: 580,
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
          pseudoElement: '::view-transition-new(root)',
        },
      );
    })
    .catch(() => {
      // Interrupted or rapid successive transitions can safely abort animation.
    });

  transition.finished.finally(() => {
    if (root.dataset.vt === 'radial') {
      delete root.dataset.vt;
    }
  });
}
