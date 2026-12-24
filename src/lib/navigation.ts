import { ENABLE_AETHER_MODE } from '../config/features';
import { clamp, easeInOutCubic } from './canvas3d';
import { prefersReducedMotion } from './view-transition';

export interface RelayNavigationBridge {
  syncImmediate: (options?: { clearTransients?: boolean }) => void;
  setNavBoost: (active: boolean) => void;
  resolveSceneJumpY?: (anchorOrSceneId: string, localProgress?: number) => number | null;
}

export function resolveRelaySceneTargetY(
  anchorOrSceneId: string,
  localProgress?: number,
): number | null {
  return relayBridge?.resolveSceneJumpY?.(anchorOrSceneId, localProgress) ?? null;
}

let relayBridge: RelayNavigationBridge | null = null;
let activeNavSectionId: string | null = null;
const navSectionListeners = new Set<(id: string | null) => void>();

// Active programmatic navigation cancellation handle
let cancelCurrentNav: (() => void) | null = null;

export function registerRelayNavigationBridge(bridge: RelayNavigationBridge | null): () => void {
  relayBridge = bridge;
  return () => {
    if (relayBridge === bridge) {
      relayBridge = null;
    }
  };
}

export function notifyActiveNavSection(sectionId: string | null): void {
  if (activeNavSectionId === sectionId) return;
  activeNavSectionId = sectionId;
  navSectionListeners.forEach((fn) => fn(sectionId));
}

export function getActiveNavSection(): string | null {
  return activeNavSectionId;
}

export function subscribeActiveNavSection(listener: (id: string | null) => void): () => void {
  navSectionListeners.add(listener);
  return () => {
    navSectionListeners.delete(listener);
  };
}

function getCinemaFadeTargets(): HTMLElement[] {
  if (typeof document === 'undefined') return [];
  const mode =
    ENABLE_AETHER_MODE && document.documentElement.dataset.mode === 'aether'
      ? 'aether'
      : 'order';
  const scope = document.querySelector(`[data-mode-view="${mode}"]`);
  if (!scope) return [];
  const targets = Array.from(scope.querySelectorAll<HTMLElement>('[data-cinema-fade]'));
  if (targets.length > 0) return targets;
  return [scope as HTMLElement];
}

function clearCinemaFadeStyles(targets: HTMLElement[]): void {
  for (let i = 0; i < targets.length; i += 1) {
    const el = targets[i];
    el.style.transition = '';
    el.style.opacity = '';
    el.style.filter = '';
  }
}

function getMaxScrollY(): number {
  const doc = document.documentElement;
  const body = document.body;
  const scrollH = Math.max(doc?.scrollHeight ?? 0, body?.scrollHeight ?? 0);
  return Math.max(0, scrollH - (window.innerHeight || 0));
}

function attachUserInterruptListeners(onInterrupt: () => void): () => void {
  const navKeys = new Set([
    'ArrowUp',
    'ArrowDown',
    'PageUp',
    'PageDown',
    'Space',
    ' ',
    'Home',
    'End',
  ]);

  const onWheel = () => onInterrupt();
  const onTouch = () => onInterrupt();
  const onPointerDown = (e: PointerEvent) => {
    // Middle mouse button or scrollbar track drag (works with overlay scrollbars & zoom)
    if (e.button === 1 || e.clientX >= document.documentElement.clientWidth) {
      onInterrupt();
    }
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (navKeys.has(e.key) || navKeys.has(e.code)) {
      onInterrupt();
    }
  };

  window.addEventListener('wheel', onWheel, { passive: true });
  window.addEventListener('touchstart', onTouch, { passive: true });
  window.addEventListener('pointerdown', onPointerDown, { passive: true });
  window.addEventListener('keydown', onKeyDown, { passive: true });

  return () => {
    window.removeEventListener('wheel', onWheel);
    window.removeEventListener('touchstart', onTouch);
    window.removeEventListener('pointerdown', onPointerDown);
    window.removeEventListener('keydown', onKeyDown);
  };
}

export function cancelActiveNavigation(): void {
  if (cancelCurrentNav) {
    const fn = cancelCurrentNav;
    cancelCurrentNav = null;
    fn();
  }
}

/**
 * Unified cinema navigation controller:
 * - Short span (<= 1.2 * vh): controllable rAF easeInOutCubic scroll (~520ms) with boosted Canvas tracking
 * - Long span  (>  1.2 * vh): 420ms Cinema Cross-Fade Cut (fade out -> instant scroll & engine sync -> fade in)
 * - Always yields immediately on user wheel / touch / keyboard input.
 */
export function navigateToY(rawTargetY: number): void {
  if (typeof window === 'undefined') return;
  cancelActiveNavigation();

  const targetY = clamp(rawTargetY, 0, getMaxScrollY());
  const startY = window.scrollY;
  const distance = Math.abs(targetY - startY);

  if (distance < 2) {
    relayBridge?.syncImmediate({ clearTransients: false });
    return;
  }

  if (prefersReducedMotion()) {
    window.scrollTo({ top: targetY, behavior: 'instant' });
    relayBridge?.syncImmediate({ clearTransients: true });
    return;
  }

  const vh = Math.max(1, window.innerHeight);
  const shortSpanThreshold = 1.2 * vh;

  // --- Branch 1: Short-Distance Controlled rAF Eased Scroll ---
  if (distance <= shortSpanThreshold) {
    const durationMs = clamp(360 + (distance / shortSpanThreshold) * 200, 360, 560);
    const startTime = performance.now();
    let rafId = 0;
    let finished = false;
    let expectedScrollY = startY;

    relayBridge?.setNavBoost(true);

    const onExternalScroll = () => {
      if (Math.abs(window.scrollY - expectedScrollY) > 10) {
        cleanup();
      }
    };

    const cleanup = () => {
      if (finished) return;
      finished = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onExternalScroll);
      detachInterrupt();
      relayBridge?.setNavBoost(false);
      if (cancelCurrentNav === cleanup) cancelCurrentNav = null;
    };

    const detachInterrupt = attachUserInterruptListeners(cleanup);
    window.addEventListener('scroll', onExternalScroll, { passive: true });
    cancelCurrentNav = cleanup;

    const step = (now: number) => {
      if (finished) return;
      const elapsed = now - startTime;
      const p = clamp(elapsed / durationMs, 0, 1);
      const eased = easeInOutCubic(p);
      const nextY = startY + (targetY - startY) * eased;
      expectedScrollY = nextY;
      window.scrollTo({ top: nextY, behavior: 'instant' });

      if (p < 1) {
        rafId = requestAnimationFrame(step);
      } else {
        cleanup();
      }
    };

    rafId = requestAnimationFrame(step);
    return;
  }

  // --- Branch 2: Long-Distance Cinema Cross-Fade Cut (0-160ms out -> instant sync -> 160-420ms in) ---
  const targets = getCinemaFadeTargets();
  let aborted = false;
  let cutTimer = 0;
  let endTimer = 0;
  let rafIn = 0;

  const cleanup = () => {
    if (aborted) return;
    aborted = true;
    window.clearTimeout(cutTimer);
    window.clearTimeout(endTimer);
    cancelAnimationFrame(rafIn);
    detachInterrupt();
    clearCinemaFadeStyles(targets);
    if (cancelCurrentNav === cleanup) cancelCurrentNav = null;
  };

  const detachInterrupt = attachUserInterruptListeners(cleanup);
  cancelCurrentNav = cleanup;

  // Step 1 (0 - 160ms): Soft fade-out (+ subtle 4px defocus on desktop fine-pointer only)
  const useBlur = !window.matchMedia('(pointer: coarse)').matches;
  for (let i = 0; i < targets.length; i += 1) {
    const el = targets[i];
    el.style.transition = useBlur
      ? 'opacity 155ms cubic-bezier(0.4, 0, 0.2, 1), filter 155ms ease-out'
      : 'opacity 155ms cubic-bezier(0.4, 0, 0.2, 1)';
    el.style.opacity = '0.03';
    if (useBlur) el.style.filter = 'blur(4px)';
  }

  // Step 2 (at 160ms): Instant scroll jump + synchronous Canvas progress & transient reset
  cutTimer = window.setTimeout(() => {
    if (aborted) return;
    window.scrollTo({ top: targetY, behavior: 'instant' });
    relayBridge?.syncImmediate({ clearTransients: true });

    // Step 3 (160 - 420ms): Crisp fade-in back to full clarity
    rafIn = requestAnimationFrame(() => {
      if (aborted) return;
      for (let i = 0; i < targets.length; i += 1) {
        const el = targets[i];
        el.style.transition = useBlur
          ? 'opacity 255ms cubic-bezier(0.22, 1, 0.36, 1), filter 255ms cubic-bezier(0.22, 1, 0.36, 1)'
          : 'opacity 255ms cubic-bezier(0.22, 1, 0.36, 1)';
        el.style.opacity = '1';
        if (useBlur) el.style.filter = 'none';
      }

      endTimer = window.setTimeout(() => {
        cleanup();
      }, 270);
    });
  }, 160);
}

export function resolveSectionTargetY(sectionId: string): number | null {
  if (typeof document === 'undefined') return null;
  if (sectionId === 'order-hero' || sectionId === 'aether-opening') return 0;

  const bridgedY = relayBridge?.resolveSceneJumpY?.(sectionId);
  if (bridgedY !== null && bridgedY !== undefined) {
    return Math.max(0, bridgedY);
  }

  const el = document.getElementById(sectionId);
  if (!el) return null;

  // Respect sticky header height dynamically for reading sections; sticky relay tracks start flush at offsetTop
  const relaySceneAttr = el.getAttribute('data-relay-scene');
  const isStickyTrack =
    (Boolean(relaySceneAttr) && relaySceneAttr !== 'outro-settle' && relaySceneAttr !== 'hero-orbit') ||
    sectionId === 'order-dft' ||
    sectionId === 'order-agent' ||
    sectionId === 'order-hardware';

  const rectTop = el.getBoundingClientRect().top + window.scrollY;
  if (isStickyTrack) {
    return Math.max(0, rectTop);
  }
  const navH = document.querySelector<HTMLElement>('header.minimal-topnav')?.getBoundingClientRect().height || 56;
  return Math.max(0, rectTop - navH);
}

export function navigateToSection(
  sectionId: string,
  options?: { fallbackMode?: 'order' | 'aether' },
): void {
  if (typeof window === 'undefined') return;
  const targetY = resolveSectionTargetY(sectionId);
  if (targetY === null) {
    const mode =
      ENABLE_AETHER_MODE
        ? (options?.fallbackMode ??
          (document.documentElement.dataset.mode === 'aether' ? 'aether' : 'order'))
        : 'order';
    if (window.location.pathname !== '/') {
      window.location.href = ENABLE_AETHER_MODE
        ? `/?mode=${mode}#${sectionId}`
        : `/#${sectionId}`;
    }
    return;
  }
  navigateToY(targetY);
}
