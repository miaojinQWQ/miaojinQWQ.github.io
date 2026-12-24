import { PageScroll } from './page-scroll';
import { clamp } from '../../lib/canvas3d';
import {
  navigateToY,
  notifyActiveNavSection,
  registerRelayNavigationBridge,
} from '../../lib/navigation';
import type { SiteLang, SiteMode } from '../../lib/types';
import { type StageGeometry, StageMotion } from './scroll-feel';
import { createEmptyHandoffState, createThemePalette } from './theme';
import { RelayTimeline } from './timeline';
import type {
  HandoffState,
  RelayFrameState,
  RelayHudBindings,
  RelayScenePlugin,
  SceneLifecycleContext,
  TimelineSnapshot,
} from './types';

/** Cap total 2D canvas backing-store pixels (~15 MP) so 2560x1440@1.5/2.0 & 1080p@2.5 render at full native DPR */
export const MAX_CANVAS_PIXELS = 15_000_000;
/** Quiet time that counts as "scrolling ended" where the `scrollend` event is missing */
const SCROLL_END_FALLBACK_MS = 140;
/** A scroll this long after the last wheel/key event was not caused by it */
const GESTURE_FRESH_MS = 600;
/** Silence after which a swipe that had to be stopped by locking the page is over */
const SCROLL_LOCK_MS = 200;
/** Finger travel before a touch counts as a vertical swipe rather than a tap */
const TOUCH_SLOP_PX = 3;
/** Lift-off speed is measured over this much of the finger's latest movement */
const TOUCH_VELOCITY_WINDOW_MS = 90;

/** +1 / -1 for keys that page through the stage, 0 for everything else. */
function getKeyDirection(e: KeyboardEvent): number {
  if (e.ctrlKey || e.metaKey || e.altKey) return 0;
  if (e.key === 'ArrowDown' || e.key === 'PageDown') return 1;
  if (e.key === 'ArrowUp' || e.key === 'PageUp') return -1;
  if (e.key !== ' ') return 0;
  const onControl = e.target instanceof Element && e.target.closest('a, button, summary');
  return onControl ? 0 : e.shiftKey ? -1 : 1;
}

function isTypingTarget(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || Boolean(target.closest('input, textarea, select')))
  );
}
/** Without a drawn frame for this long, the page (not the hand) has paused */
const FRAME_STALL_MS = 100;
const IDLE_STREAK_THRESHOLD = 30;
const IDLE_FRAME_INTERVAL_MS = 1000 / 24;

/**
 * Resolves the active top-navigation anchor without letting tall 4K viewports
 * falsely highlight `order-dft` at scrollY = 0 when Hero track height < vh * 0.36.
 */
export function resolveTopNavActiveSectionId(
  scrollY: number,
  viewportHeight: number,
  timeline: TimelineSnapshot,
  navSectionTops: readonly { id: string; top: number }[],
): string {
  const vh = Math.max(1, viewportHeight);
  const probe = scrollY + vh * 0.36;
  const readingEntry = navSectionTops.find((entry) => entry.id === 'order-profile');
  const readingStartTop = readingEntry ? readingEntry.top : Number.POSITIVE_INFINITY;

  if (probe < readingStartTop && timeline.scenes.length > 0) {
    return timeline.activeSceneIndex <= 0 ? 'order-hero' : 'order-dft';
  }

  let activeId = navSectionTops[0]?.id ?? 'order-hero';
  for (let i = 0; i < navSectionTops.length; i += 1) {
    if (probe >= navSectionTops[i].top) {
      activeId = navSectionTops[i].id;
    }
  }
  return activeId;
}

/**
 * Computes effective DPR capped at 2.5 and bounded by the pixel budget.
 */
export function computeBudgetedDpr(cssWidth: number, cssHeight: number, rawDpr: number): number {
  const capped = Math.min(Math.max(1, rawDpr || 1), 2.5);
  const pixels = Math.max(1, cssWidth) * Math.max(1, cssHeight);
  if (pixels * capped * capped <= MAX_CANVAS_PIXELS) {
    return capped;
  }
  return clamp(Math.sqrt(MAX_CANVAS_PIXELS / pixels), 1, capped);
}

export interface RelaySiteSnapshot {
  mode: SiteMode;
  isDark: boolean;
  lang: SiteLang;
}

export interface RelayDirectorOptions {
  canvas: HTMLCanvasElement;
  plugins: readonly RelayScenePlugin[];
  getSiteState: () => RelaySiteSnapshot;
  getHudBindings?: () => RelayHudBindings;
  /** Container observed via IntersectionObserver to pause rAF when off-screen */
  tracksContainer?: HTMLElement | null;
  /** Additional reading-zone section IDs combined with plugin navAnchors for top-nav highlighting */
  readingSectionIds?: readonly string[];
  reducedMotion?: boolean;
  root?: ParentNode;
}

/**
 * Central orchestrator for the unified full-viewport 3D relay engine.
 * Owns:
 *  - requestAnimationFrame loop with idle 24fps throttle & offscreen/hidden/context-lost auto-sleep
 *  - Picture-by-picture snapping inside the pinned stage (see scroll-feel.ts); the page below scrolls natively
 *  - Pixel-budgeted DPR scaling (<= 4.2MP) + ResizeObserver on canvas + coarse-pointer URL-bar jitter lock
 *  - Orientation / visualViewport 2-frame delayed re-measure & bfcache pageshow recovery
 *  - Ordered scene lifecycle (reverse onExit -> forward onEnter -> render -> updateHud)
 *  - Data-driven ruler highlight & Cinema Cut navigation bridge + bitmap zeroing on dispose()
 */
export class RelayDirector {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly plugins: readonly RelayScenePlugin[];
  private readonly timeline: RelayTimeline;
  private readonly damping: StageMotion;
  private readonly getSiteState: () => RelaySiteSnapshot;
  private readonly getHudBindings?: () => RelayHudBindings;
  private readonly tracksContainer: HTMLElement | null;
  private readonly topNavSectionIds: readonly string[];
  private readonly reducedMotion: boolean;
  private readonly root: ParentNode;

  private w = 1;
  private h = 1;
  private idleTime = 0;
  private fanTime = 0;
  private rafId = 0;
  private settleRaf1 = 0;
  private settleRaf2 = 0;
  private lastNow = 0;
  private lastIdleDrawNow = 0;
  private idleStreakFrames = 0;
  private isRunning = false;
  private isDisposed = false;
  private isTracksOffscreen = false;
  private isContextLost = false;

  private activePluginIds = new Set<string>();
  private lastHudScrollY = Number.NaN;
  private lastHudLang: SiteLang | '' = '';
  private lastHudDark: boolean | null = null;
  private lastRulerStage = -1;

  private scrollEndTimer = 0;
  private lastGestureAt = Number.NEGATIVE_INFINITY;
  private lastWheelAt = Number.NEGATIVE_INFINITY;
  private lastStallAt = Number.NEGATIVE_INFINITY;
  private readonly page = new PageScroll({
    read: () => window.scrollY,
    write: (y) => window.scrollTo({ top: y, behavior: 'instant' }),
  });
  private scrollLockTimer = 0;
  private navHeaderHeight = 0;
  private isTouching = false;
  /** Set from touchstart until its momentum has died out (which sends no input events) */
  private isTouchScroll = false;

  private navSectionTops: { id: string; top: number }[] = [];
  private mutationObserver: MutationObserver | null = null;
  private canvasResizeObserver: ResizeObserver | null = null;
  private tracksIntersectionObserver: IntersectionObserver | null = null;
  private unregisterNavBridge: (() => void) | null = null;
  private cleanupListeners: (() => void)[] = [];

  constructor(options: RelayDirectorOptions) {
    this.canvas = options.canvas;
    const ctx = this.canvas.getContext('2d');
    if (!ctx) {
      throw new Error('RelayDirector: Unable to initialize 2D canvas context.');
    }
    this.ctx = ctx;
    this.plugins = options.plugins;
    this.getSiteState = options.getSiteState;
    this.getHudBindings = options.getHudBindings;
    this.tracksContainer = options.tracksContainer ?? null;
    this.reducedMotion = Boolean(options.reducedMotion);
    this.root = options.root ?? document;

    // Derive top-nav section IDs dynamically from plugin navAnchors + reading-zone anchors
    const readingIds = options.readingSectionIds ?? [
      'order-profile',
      'order-index',
      'order-connect',
    ];
    const derivedTopNav: string[] = [];
    const seen = new Set<string>();
    const addUnique = (id: string) => {
      if (id && !seen.has(id)) {
        seen.add(id);
        derivedTopNav.push(id);
      }
    };
    // First two scene navAnchors (Hero + Research/DFT track) + reading anchors
    for (let i = 0; i < Math.min(2, this.plugins.length); i += 1) {
      addUnique(this.plugins[i].navAnchor);
    }
    for (let i = 0; i < readingIds.length; i += 1) {
      addUnique(readingIds[i]);
    }
    this.topNavSectionIds = derivedTopNav;

    this.timeline = new RelayTimeline(this.plugins);
    const initialY = typeof window !== 'undefined' ? window.scrollY : 0;
    this.damping = new StageMotion(initialY, () => this.getStage());
  }

  public start(): void {
    if (this.isDisposed) return;

    const coarseMq = window.matchMedia('(pointer: coarse)');
    this.damping.coarsePointer = coarseMq.matches;
    const onCoarseChange = (e: MediaQueryListEvent) => {
      this.damping.coarsePointer = e.matches;
    };
    coarseMq.addEventListener('change', onCoarseChange);
    this.cleanupListeners.push(() => coarseMq.removeEventListener('change', onCoarseChange));

    this.resize(true);
    this.timeline.observeDOM(
      this.root,
      () => {
        this.measureTopNavSections();
        this.followPage();
        this.syncTopNavActiveSection();
        this.wakeFromIdle();
      },
      () => this.h,
    );
    this.measureTopNavSections();

    const lifecycleCtx = this.createLifecycleContext();
    for (let i = 0; i < this.plugins.length; i += 1) {
      this.plugins[i].init?.(lifecycleCtx);
    }

    this.unregisterNavBridge = registerRelayNavigationBridge({
      syncImmediate: (opts) => {
        this.timeline.measureFromDOM(this.root, this.h);
        this.measureTopNavSections();
        this.page.release();
        this.damping.syncImmediate(window.scrollY, Boolean(opts?.clearTransients));
        this.syncTopNavActiveSection();
        this.idleStreakFrames = 0;
        this.renderCurrentFrame(0.016, Boolean(opts?.clearTransients), true);
        this.ensureRunning();
      },
      setNavBoost: (active) => {
        this.damping.navBoost = active;
        if (active) {
          this.damping.cancel();
          this.page.release();
          this.unlockScroll();
        }
        if (active) this.wakeFromIdle();
      },
      resolveSceneJumpY: (anchorOrSceneId, localProgress) => {
        this.timeline.measureFromDOM(this.root, this.h);
        const plugin = this.plugins.find(
          (p) => p.navAnchor === anchorOrSceneId || p.id === anchorOrSceneId,
        );
        if (!plugin || plugin.trackMode === 'exit-handoff') return null;
        return this.timeline.getSceneJumpY(plugin.id, localProgress);
      },
    });

    const hasScrollEnd = 'onscrollend' in window;

    const isStageInputBlocked = () =>
      this.getSiteState().mode !== 'order' || document.querySelector('dialog[open]') !== null;

    const onScroll = () => {
      const y = window.scrollY;
      if (this.damping.ownsPage || this.page.isHolding) {
        // Our own scrollTo() echoing back; anything else (scrollbar, find-in-page) takes over
        if (this.scrollLockTimer !== 0 || this.page.isEcho(y)) return;
        this.damping.cancel();
        this.page.release();
      }
      this.damping.directJump =
        !this.isTouchScroll && performance.now() - this.lastGestureAt >= GESTURE_FRESH_MS;
      this.damping.setTargetScrollY(y);
      this.syncTopNavActiveSection();
      this.wakeFromIdle();
      // Momentum after lift-off keeps pushing a pending timer back until it has died out
      if (!hasScrollEnd || this.scrollEndTimer !== 0) scheduleScrollEnd();
    };

    const cancelScrollEndTimer = () => {
      window.clearTimeout(this.scrollEndTimer);
      this.scrollEndTimer = 0;
    };

    const onScrollEnd = () => {
      cancelScrollEndTimer();
      if (this.isDisposed || this.isTouching || this.damping.ownsPage || this.page.isHolding) return;
      this.isTouchScroll = false;
      if (isStageInputBlocked()) return;
      this.damping.setTargetScrollY(window.scrollY);
      this.damping.release();
      // Already showing the right picture: no passage to play, but the page itself ran ahead
      if (
        !this.damping.ownsPage &&
        Math.abs(this.damping.targetScrollY - window.scrollY) > 1
      ) {
        this.page.write(this.damping.targetScrollY, performance.now());
      }
      this.wakeFromIdle();
    };

    const scheduleScrollEnd = () => {
      cancelScrollEndTimer();
      this.scrollEndTimer = window.setTimeout(onScrollEnd, SCROLL_END_FALLBACK_MS);
    };

    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || isStageInputBlocked()) return;
      const held = this.damping.isWheelHeld(e.timeStamp);
      // A clearly sideways swipe stays the browser's (back / forward)
      if (!held && (e.deltaY === 0 || Math.abs(e.deltaX) > Math.abs(e.deltaY) * 2)) return;
      const now = performance.now();
      this.lastGestureAt = now;
      let taken = held;
      if (e.deltaY !== 0) {
        const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? this.h : 1;
        // Frozen right now, or thawed since the previous wheel event
        const stalled =
          this.isRunning &&
          (now - this.lastNow > FRAME_STALL_MS || this.lastStallAt > this.lastWheelAt);
        this.lastWheelAt = now;
        taken = this.damping.wheel(e.deltaY * unit, e.timeStamp, stalled, {
          deltaMode: e.deltaMode,
          deltaX: e.deltaX,
        });
      }
      if (!taken) {
        this.unlockScroll();
        if (this.damping.freeWheel) this.page.release();
        return;
      }
      // Browsers decide on a swipe's very first event, sideways wobble included. If that one
      // got through, the rest of the swipe can only be stopped by locking the page.
      if (e.cancelable) e.preventDefault();
      else this.lockScroll();
      this.wakeFromIdle();
    };

    const onStageKey = (e: KeyboardEvent) => {
      // These ask for a place, not a passage, even right after a swipe
      if (e.key === 'Home' || e.key === 'End') this.lastGestureAt = Number.NEGATIVE_INFINITY;
      const dir = getKeyDirection(e);
      if (dir === 0 || e.defaultPrevented || isTypingTarget(e.target) || isStageInputBlocked()) {
        return;
      }
      this.lastGestureAt = performance.now();
      if (this.damping.key(dir, e.repeat)) {
        e.preventDefault();
        this.wakeFromIdle();
      }
    };

    // null = undecided, false = the browser's (tap, pinch, sideways, or outside the stage)
    let touchCaptured: boolean | null = null;
    let touchStart = { x: 0, y: 0 };
    let touchTrail: { t: number; y: number }[] = [];

    const onTouchStart = (e: TouchEvent) => {
      cancelScrollEndTimer();
      this.isTouching = true;
      this.isTouchScroll = true;
      this.damping.freeWheel = false;
      if (e.target instanceof Element && e.target.closest('a, button, input, textarea, select')) {
        touchCaptured = false;
        return;
      }
      if (e.touches.length > 1) {
        if (touchCaptured) this.damping.endDrag(0);
        touchCaptured = false;
        return;
      }
      const touch = e.touches[0];
      const zoomed = (window.visualViewport?.scale ?? 1) > 1.01;
      touchCaptured = zoomed || isStageInputBlocked() ? false : null;
      touchStart = { x: touch.clientX, y: touch.clientY };
      touchTrail = [{ t: e.timeStamp, y: touch.clientY }];
    };

    const onTouchMove = (e: TouchEvent) => {
      if (touchCaptured === false) return;
      const touch = e.touches[0];
      const pulled = touchStart.y - touch.clientY;
      if (touchCaptured === null) {
        const sideways = Math.abs(touch.clientX - touchStart.x);
        if (Math.max(sideways, Math.abs(pulled)) < TOUCH_SLOP_PX) {
          // iOS starts scrolling for good unless the very first move is claimed
          if (e.cancelable && this.damping.canMove(1) && this.damping.canMove(-1)) {
            e.preventDefault();
          }
          return;
        }
        touchCaptured =
          e.cancelable && Math.abs(pulled) >= sideways && this.damping.beginDrag(Math.sign(pulled));
        if (!touchCaptured) return;
      }
      e.preventDefault();
      touchTrail.push({ t: e.timeStamp, y: touch.clientY });
      while (e.timeStamp - touchTrail[0].t > TOUCH_VELOCITY_WINDOW_MS) touchTrail.shift();
      this.damping.moveDrag(pulled);
      this.wakeFromIdle();
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (e.touches.length > 0) return;
      this.isTouching = false;
      if (touchCaptured) {
        const first = touchTrail[0];
        const last = touchTrail[touchTrail.length - 1];
        // A finger that paused before lifting is not flicking
        const paused = e.timeStamp - last.t > TOUCH_VELOCITY_WINDOW_MS;
        const elapsed = Math.max(8, last.t - first.t);
        this.damping.endDrag(paused ? 0 : ((first.y - last.y) / elapsed) * 1000);
        this.isTouchScroll = false;
        this.wakeFromIdle();
      } else {
        // Lifting without a flick may produce no further scroll events at all
        scheduleScrollEnd();
      }
      touchCaptured = false;
    };

    // Only track real mouse hover parallax; ignore touch taps so canvas never jolts
    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType && e.pointerType !== 'mouse') return;
      const nx = (e.clientX / Math.max(1, this.w)) * 2 - 1;
      const ny = (e.clientY / Math.max(1, this.h)) * 2 - 1;
      this.damping.setTargetPointer(nx, ny);
      this.wakeFromIdle();
    };

    const onResize = () => {
      this.damping.coarsePointer = window.matchMedia('(pointer: coarse)').matches;
      this.resize(false);
      this.timeline.measureFromDOM(this.root, this.h);
      this.measureTopNavSections();
      this.followPage();
      this.syncTopNavActiveSection();
      this.wakeFromIdle();
    };

    const scheduleDelayedRemeasure = () => {
      cancelAnimationFrame(this.settleRaf1);
      cancelAnimationFrame(this.settleRaf2);
      this.settleRaf1 = requestAnimationFrame(() => {
        this.settleRaf2 = requestAnimationFrame(() => {
          if (this.isDisposed) return;
          this.resize(true);
          this.timeline.measureFromDOM(this.root, this.h);
          this.measureTopNavSections();
          this.followPage();
          this.syncTopNavActiveSection();
          this.idleStreakFrames = 0;
          this.renderCurrentFrame(0.016, false, true);
          this.ensureRunning();
        });
      });
    };

    const onOrientationChange = () => {
      scheduleDelayedRemeasure();
    };

    const onVisualViewportResize = () => {
      // Handle zoom / iPad split-view / landscape toolbar settles cleanly
      const isCoarse = window.matchMedia('(pointer: coarse)').matches;
      const nextW = Math.max(1, Math.round(this.canvas.clientWidth || window.innerWidth));
      if (!isCoarse || nextW !== this.w) {
        scheduleDelayedRemeasure();
      }
    };

    const onPageShow = (event: PageTransitionEvent) => {
      if (!event.persisted) return;
      this.resize(true);
      this.timeline.measureFromDOM(this.root, this.h);
      this.measureTopNavSections();
      this.page.release();
      this.damping.syncImmediate(window.scrollY, true);
      this.syncTopNavActiveSection();
      this.idleStreakFrames = 0;
      this.renderCurrentFrame(0.016, true, true);
      this.ensureRunning();
    };

    const onVisibilityChange = () => {
      if (!document.hidden) {
        this.lastNow = performance.now();
        this.ensureRunning();
      }
    };

    const onContextLost = (e: Event) => {
      e.preventDefault();
      this.isContextLost = true;
      this.isRunning = false;
      cancelAnimationFrame(this.rafId);
    };

    const onContextRestored = () => {
      this.isContextLost = false;
      this.resize(true);
      this.idleStreakFrames = 0;
      this.renderCurrentFrame(0.016, false, true);
      this.ensureRunning();
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('scrollend', onScrollEnd);
    window.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('keydown', onStageKey);
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: false });
    window.addEventListener('touchend', onTouchEnd, { passive: true });
    window.addEventListener('touchcancel', onTouchEnd, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('resize', onResize, { passive: true });
    window.addEventListener('orientationchange', onOrientationChange, { passive: true });
    window.addEventListener('pageshow', onPageShow);
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.visualViewport?.addEventListener('resize', onVisualViewportResize);
    this.canvas.addEventListener('contextlost', onContextLost);
    this.canvas.addEventListener('contextrestored', onContextRestored);

    this.cleanupListeners.push(() => {
      cancelScrollEndTimer();
      this.unlockScroll();
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('scrollend', onScrollEnd);
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onStageKey);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('touchcancel', onTouchEnd);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onOrientationChange);
      window.removeEventListener('pageshow', onPageShow);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.visualViewport?.removeEventListener('resize', onVisualViewportResize);
      this.canvas.removeEventListener('contextlost', onContextLost);
      this.canvas.removeEventListener('contextrestored', onContextRestored);
    });

    // Observe canvas directly via ResizeObserver (preferring devicePixelContentBoxSize for DPR changes)
    if (typeof ResizeObserver !== 'undefined') {
      this.canvasResizeObserver = new ResizeObserver((entries) => {
        const entry = entries[0];
        if (!entry) return;
        const dpBox = entry.devicePixelContentBoxSize?.[0];
        const nextCssW = Math.max(1, Math.round(entry.contentRect.width || this.canvas.clientWidth || window.innerWidth));
        const nextCssH = Math.max(1, Math.round(entry.contentRect.height || this.canvas.clientHeight || window.innerHeight));
        const rawDpr = window.devicePixelRatio || 1;
        const boxDpr = dpBox && nextCssW > 0 ? dpBox.inlineSize / nextCssW : rawDpr;
        // Prefer exact devicePixelRatio when close to avoid 1px rounding drift (e.g. 1.50019)
        const observedDpr = Math.abs(boxDpr - rawDpr) < 0.02 ? rawDpr : boxDpr;
        this.resize(false, nextCssW, nextCssH, observedDpr);
        this.timeline.measureFromDOM(this.root, this.h);
        this.measureTopNavSections();
        this.wakeFromIdle();
      });
      try {
        this.canvasResizeObserver.observe(this.canvas, { box: 'device-pixel-content-box' });
      } catch {
        this.canvasResizeObserver.observe(this.canvas);
      }
    }

    // Pause rAF cleanly whenever the entire 3D relay tracks container scrolls off-screen
    if (this.tracksContainer && typeof IntersectionObserver !== 'undefined') {
      this.tracksIntersectionObserver = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          if (!entry) return;
          const offscreen = !entry.isIntersecting;
          this.isTracksOffscreen = offscreen;
          if (offscreen) {
            // If user scrolled rapidly past the tracks into the reading zone (#order-index/#order-connect),
            // clear any stale PC/callout frame and hide the stage ruler immediately instead of freezing it.
            const liveSnap = this.timeline.evaluate(window.scrollY);
            if (liveSnap.isPastEnd || window.scrollY > liveSnap.maxY - this.h * 0.25) {
              this.page.release();
              this.damping.syncImmediate(window.scrollY, true);
              this.ctx.clearRect(0, 0, this.w, this.h);
              const hud = this.getHudBindings?.();
              if (hud) {
                const { isDark, lang } = this.getSiteState();
                this.syncAllHuds(
                  liveSnap,
                  0.016,
                  createThemePalette(isDark),
                  lang,
                  true,
                  hud,
                  true,
                );
              }
            }
          } else {
            this.lastNow = performance.now();
            this.ensureRunning();
          }
        },
        { rootMargin: '160px 0px' },
      );
      this.tracksIntersectionObserver.observe(this.tracksContainer);
    }

    // Immediate canvas & HUD redraw on data-mode / data-theme / data-lang mutations
    this.mutationObserver = new MutationObserver(() => {
      this.refreshHud();
    });
    this.mutationObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-mode', 'data-theme', 'data-lang'],
    });

    this.page.release();
    this.damping.syncImmediate(window.scrollY, false);
    this.syncTopNavActiveSection();
    this.renderCurrentFrame(0.016, false, true);
    this.ensureRunning();
  }

  /**
   * Forces synchronous HUD + Canvas re-evaluation (invoked after React lang/theme commit
   * to prevent dual-write races on imperative HUD labels).
   */
  public refreshHud(): void {
    if (this.isDisposed) return;
    this.lastHudLang = '';
    this.lastHudDark = null;
    this.syncTopNavActiveSection();
    this.idleStreakFrames = 0;
    this.renderCurrentFrame(0.016, false, true);
    this.ensureRunning();
  }

  /**
   * Jumps cleanly to a registered scene ID using the cached DOM timeline.
   */
  public jumpToScene(sceneIdOrIndex: string | number, localProgress?: number): void {
    const plugin =
      typeof sceneIdOrIndex === 'number'
        ? this.plugins[sceneIdOrIndex]
        : this.plugins.find((p) => p.id === sceneIdOrIndex);
    if (!plugin) return;

    this.timeline.measureFromDOM(this.root, this.h);
    const targetY = this.timeline.getSceneJumpY(plugin.id, localProgress);
    if (targetY !== null) {
      navigateToY(targetY);
    }
  }

  /**
   * Jumps cleanly by declarative `rulerIndex`, decoupled from plugin array ordering.
   */
  public jumpToRulerIndex(rulerIdx: number): void {
    const plugin = this.plugins.find((p) => p.rulerIndex === rulerIdx) ?? this.plugins[rulerIdx];
    if (!plugin) return;
    this.jumpToScene(plugin.id);
  }

  public getTimeline(): RelayTimeline {
    return this.timeline;
  }

  public dispose(): void {
    if (this.isDisposed) return;
    this.isDisposed = true;
    this.isRunning = false;
    cancelAnimationFrame(this.rafId);
    cancelAnimationFrame(this.settleRaf1);
    cancelAnimationFrame(this.settleRaf2);

    this.unregisterNavBridge?.();
    this.unregisterNavBridge = null;

    this.mutationObserver?.disconnect();
    this.mutationObserver = null;

    this.canvasResizeObserver?.disconnect();
    this.canvasResizeObserver = null;

    this.tracksIntersectionObserver?.disconnect();
    this.tracksIntersectionObserver = null;

    this.timeline.disconnectObserver();

    for (let i = 0; i < this.cleanupListeners.length; i += 1) {
      this.cleanupListeners[i]();
    }
    this.cleanupListeners = [];

    for (let i = 0; i < this.plugins.length; i += 1) {
      this.plugins[i].dispose?.();
    }
    this.activePluginIds.clear();

    // Release 2D backing store memory immediately on unmount
    this.canvas.width = 0;
    this.canvas.height = 0;
  }

  private wakeFromIdle(): void {
    this.idleStreakFrames = 0;
    this.ensureRunning();
  }

  private resize(
    force = false,
    overrideW?: number,
    overrideH?: number,
    overrideDpr?: number,
  ): void {
    const rect = this.canvas.getBoundingClientRect();
    const nextW = Math.max(1, Math.round(overrideW ?? (rect.width || this.canvas.clientWidth || window.innerWidth)));
    const nextH = Math.max(1, Math.round(overrideH ?? (rect.height || this.canvas.clientHeight || window.innerHeight)));
    const isCoarse = window.matchMedia('(pointer: coarse)').matches;

    // Coarse-pointer (phone portrait/landscape & iPad) URL-bar collapse jitter lock
    if (!force && isCoarse && nextW === this.w && Math.abs(nextH - this.h) < 160) {
      return;
    }

    const nextDpr = computeBudgetedDpr(nextW, nextH, overrideDpr ?? (window.devicePixelRatio || 1));
    const backingW = Math.max(1, Math.round(nextW * nextDpr));
    const backingH = Math.max(1, Math.round(nextH * nextDpr));

    this.w = nextW;
    this.h = nextH;

    // Avoid redundant backing-store reallocation & canvas clear when physical dimensions match
    if (this.canvas.width !== backingW || this.canvas.height !== backingH) {
      this.canvas.width = backingW;
      this.canvas.height = backingH;
    }
    this.ctx.setTransform(backingW / nextW, 0, 0, backingH / nextH, 0, 0);
  }

  private measureTopNavSections(): void {
    const sy = typeof window !== 'undefined' ? window.scrollY : 0;
    const entries: { id: string; top: number }[] = [];
    for (let i = 0; i < this.topNavSectionIds.length; i += 1) {
      const id = this.topNavSectionIds[i];
      const el = document.getElementById(id);
      if (!el) continue;
      entries.push({ id, top: el.getBoundingClientRect().top + sy });
    }
    entries.sort((a, b) => a.top - b.top);
    this.navSectionTops = entries;
    this.navHeaderHeight =
      document.querySelector('header.minimal-topnav')?.getBoundingClientRect().height ?? 0;
  }

  private syncTopNavActiveSection(): void {
    if (this.getSiteState().mode !== 'order' || this.navSectionTops.length === 0) return;
    const vh = window.innerHeight || this.h || 1;
    const y = this.page.y;
    const activeId = resolveTopNavActiveSectionId(
      y,
      vh,
      this.timeline.evaluate(y),
      this.navSectionTops,
    );
    notifyActiveNavSection(activeId);
  }

  private getStage(): StageGeometry {
    const { beats, exitY } = this.timeline.getStageGeometry();
    return { beats, exitY: exitY === null ? null : exitY - this.navHeaderHeight };
  }

  /** Keeps the real scroll position (and so the pinned layout and scrollbar) with the story. */
  private writePageScroll(): void {
    this.page.write(this.damping.smoothScrollY, performance.now());
    this.syncTopNavActiveSection();
  }

  private followPage(): void {
    if (!this.damping.ownsPage) this.damping.setTargetScrollY(this.page.y);
  }

  /** Stops a swipe that can no longer be cancelled; scrollTo() keeps working. */
  private lockScroll(): void {
    const { style, clientWidth } = document.documentElement;
    if (this.scrollLockTimer === 0) {
      if (window.innerWidth > clientWidth) style.scrollbarGutter = 'stable';
      style.overflowY = 'hidden';
    }
    window.clearTimeout(this.scrollLockTimer);
    this.scrollLockTimer = window.setTimeout(() => this.unlockScroll(), SCROLL_LOCK_MS);
  }

  private unlockScroll(): void {
    if (this.scrollLockTimer === 0) return;
    window.clearTimeout(this.scrollLockTimer);
    this.scrollLockTimer = 0;
    const { style } = document.documentElement;
    style.removeProperty('overflow-y');
    style.removeProperty('scrollbar-gutter');
  }

  private createLifecycleContext(): SceneLifecycleContext {
    const { isDark, lang } = this.getSiteState();
    return {
      w: this.w,
      h: this.h,
      lang,
      palette: createThemePalette(isDark),
      reducedMotion: this.reducedMotion,
    };
  }

  private ensureRunning(): void {
    if (
      this.isDisposed ||
      this.isRunning ||
      this.isContextLost ||
      this.isTracksOffscreen ||
      document.hidden ||
      this.getSiteState().mode !== 'order'
    ) {
      return;
    }
    this.isRunning = true;
    this.lastNow = performance.now();
    this.rafId = requestAnimationFrame(this.tick);
  }

  private readonly tick = (now: number): void => {
    if (
      this.isDisposed ||
      this.isContextLost ||
      this.isTracksOffscreen ||
      document.hidden ||
      this.getSiteState().mode !== 'order'
    ) {
      this.isRunning = false;
      return;
    }

    if (!this.damping.ownsPage) {
      this.page.settle(performance.now(), this.damping.coarsePointer ? 3 : 0);
      this.followPage();
    }

    const scrollSettled = this.damping.isSettled();
    const pointerSettled =
      Math.abs(this.damping.targetPx - this.damping.px) +
        Math.abs(this.damping.targetPy - this.damping.py) <
      0.002;

    // Throttle resting ambient loop to <= 24fps after 30 settled frames to save mobile battery
    if (this.idleStreakFrames >= IDLE_STREAK_THRESHOLD && scrollSettled && pointerSettled) {
      const saveData = Boolean(
        (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData,
      );
      if (saveData) {
        this.isRunning = false;
        return;
      }
      if (now - this.lastIdleDrawNow < IDLE_FRAME_INTERVAL_MS) {
        this.rafId = requestAnimationFrame(this.tick);
        return;
      }
      this.lastIdleDrawNow = now;
    }

    if (now - this.lastNow > FRAME_STALL_MS) this.lastStallAt = performance.now();
    const rawDt = (now - this.lastNow) / 1000;
    this.lastNow = now;

    const wasOwner = this.damping.ownsPage;
    const { dt, suppressTransients } = this.damping.step(rawDt);
    if (wasOwner) this.writePageScroll();

    // Strictly monotonic idle clock (decoupled from scroll jumps)
    this.idleTime += dt;

    // Monotonic integrated fan phase driven declaratively by plugins
    const snap = this.timeline.evaluate(this.damping.smoothScrollY);
    let maxFanDrive = 0;
    for (let i = 0; i < this.plugins.length; i += 1) {
      const plugin = this.plugins[i];
      const scState = snap.byId[plugin.id];
      if (scState && plugin.getFanDriveRate) {
        const rate = plugin.getFanDriveRate(scState);
        if (rate > maxFanDrive) maxFanDrive = rate;
      }
    }
    this.fanTime += dt * maxFanDrive;

    if (scrollSettled && pointerSettled && maxFanDrive < 0.01 && !this.damping.navBoost) {
      this.idleStreakFrames += 1;
    } else {
      this.idleStreakFrames = 0;
    }

    const keepRunning = this.renderCurrentFrame(dt, suppressTransients, false, snap);
    if (!keepRunning && !this.damping.ownsPage && !this.page.isHolding) {
      this.isRunning = false;
      return;
    }

    this.rafId = requestAnimationFrame(this.tick);
  };

  private renderCurrentFrame(
    dt: number,
    suppressTransients: boolean,
    forceHud: boolean,
    preEvaluated?: TimelineSnapshot,
  ): boolean {
    const { isDark, lang } = this.getSiteState();
    const palette = createThemePalette(isDark);
    const timeline = preEvaluated ?? this.timeline.evaluate(this.damping.smoothScrollY);
    const targetTimeline =
      Math.abs(this.damping.targetScrollY - this.damping.smoothScrollY) >= 0.5
        ? this.timeline.evaluate(this.damping.targetScrollY)
        : timeline;

    this.ctx.clearRect(0, 0, this.w, this.h);

    const hud = this.getHudBindings?.();
    const shouldUpdateHud =
      Boolean(hud) &&
      (forceHud ||
        Math.abs(timeline.scrollY - this.lastHudScrollY) >= 0.05 ||
        lang !== this.lastHudLang ||
        isDark !== this.lastHudDark);

    // If smoothly settled past the final outro track, update HUD once and put rAF to sleep
    if (timeline.isPastEnd && targetTimeline.isPastEnd) {
      if (shouldUpdateHud && hud) {
        this.syncAllHuds(timeline, dt, palette, lang, suppressTransients, hud, forceHud);
      }
      return false;
    }

    const handoff: HandoffState = createEmptyHandoffState();
    handoff.velocity = [0, this.damping.scrollVelocity, 0];

    const lifecycleCtx: SceneLifecycleContext = {
      w: this.w,
      h: this.h,
      lang,
      palette,
      reducedMotion: this.reducedMotion,
    };

    // Lifecycle Pass 1 (reverse order): fire all onExit hooks cleanly before any onEnter
    for (let i = this.plugins.length - 1; i >= 0; i -= 1) {
      const plugin = this.plugins[i];
      const sceneState = timeline.byId[plugin.id];
      if (!sceneState) continue;
      if (!sceneState.isActive && this.activePluginIds.has(plugin.id)) {
        this.activePluginIds.delete(plugin.id);
        plugin.onExit?.(lifecycleCtx, handoff);
      }
    }

    // Lifecycle Pass 2 (forward order): fire onEnter, execute render pass & HUD sync
    for (let i = 0; i < this.plugins.length; i += 1) {
      const plugin = this.plugins[i];
      const sceneState = timeline.byId[plugin.id];
      if (!sceneState) continue;

      if (sceneState.isActive && !this.activePluginIds.has(plugin.id)) {
        this.activePluginIds.add(plugin.id);
        plugin.onEnter?.(lifecycleCtx, handoff);
      }

      const prevScene = i > 0 ? (timeline.byId[this.plugins[i - 1].id] ?? null) : null;
      const nextScene =
        i + 1 < this.plugins.length ? (timeline.byId[this.plugins[i + 1].id] ?? null) : null;

      const frameState: RelayFrameState = {
        w: this.w,
        h: this.h,
        dt,
        timeSec: this.idleTime,
        fanTime: this.fanTime,
        px: this.damping.px,
        py: this.damping.py,
        palette,
        lang,
        reducedMotion: this.reducedMotion,
        suppressTransients,
        scene: sceneState,
        prevScene,
        nextScene,
        timeline,
      };

      plugin.render(this.ctx, frameState, handoff);

      if (shouldUpdateHud && hud && plugin.updateHud) {
        plugin.updateHud(frameState, hud, forceHud);
      }
    }

    if (shouldUpdateHud && hud) {
      this.syncRulerHighlight(timeline, hud, forceHud);
      this.lastHudScrollY = timeline.scrollY;
      this.lastHudLang = lang;
      this.lastHudDark = isDark;
    }

    return true;
  }

  private syncAllHuds(
    timeline: TimelineSnapshot,
    dt: number,
    palette: ReturnType<typeof createThemePalette>,
    lang: SiteLang,
    suppressTransients: boolean,
    hud: RelayHudBindings,
    forceHud: boolean,
  ): void {
    for (let i = 0; i < this.plugins.length; i += 1) {
      const plugin = this.plugins[i];
      const sceneState = timeline.byId[plugin.id];
      if (!sceneState || !plugin.updateHud) continue;

      const prevScene = i > 0 ? (timeline.byId[this.plugins[i - 1].id] ?? null) : null;
      const nextScene =
        i + 1 < this.plugins.length ? (timeline.byId[this.plugins[i + 1].id] ?? null) : null;

      plugin.updateHud(
        {
          w: this.w,
          h: this.h,
          dt,
          timeSec: this.idleTime,
          fanTime: this.fanTime,
          px: this.damping.px,
          py: this.damping.py,
          palette,
          lang,
          reducedMotion: this.reducedMotion,
          suppressTransients,
          scene: sceneState,
          prevScene,
          nextScene,
          timeline,
        },
        hud,
        forceHud,
      );
    }

    this.syncRulerHighlight(timeline, hud, forceHud);
    this.lastHudScrollY = timeline.scrollY;
    this.lastHudLang = lang;
    this.lastHudDark = palette.isDark;
  }

  private syncRulerHighlight(
    timeline: TimelineSnapshot,
    hud: RelayHudBindings,
    force: boolean,
  ): void {
    const rulerCount = hud.rulerButtons.length;
    if (rulerCount === 0) return;

    // Data-driven active ruler index derived from plugins' rulerIndex & rulerHandoff
    let stageNow = 0;
    const activePlugin = this.plugins[timeline.activeSceneIndex];
    if (activePlugin && typeof activePlugin.rulerIndex === 'number') {
      stageNow = activePlugin.rulerIndex;
    } else if (timeline.activeSceneIndex >= 0) {
      // Fallback to nearest preceding plugin with a rulerIndex (e.g. outro-settle -> last stage)
      for (let i = Math.min(timeline.activeSceneIndex, this.plugins.length - 1); i >= 0; i -= 1) {
        const ri = this.plugins[i].rulerIndex;
        if (typeof ri === 'number') {
          stageNow = ri;
          break;
        }
      }
    }

    // Apply declarative early handoff thresholds from plugins
    for (let i = 0; i < this.plugins.length; i += 1) {
      const plugin = this.plugins[i];
      if (typeof plugin.rulerIndex !== 'number' || !plugin.rulerHandoff) continue;
      const sceneState = timeline.byId[plugin.id];
      if (!sceneState) continue;
      const prevState = i > 0 ? (timeline.byId[this.plugins[i - 1].id] ?? null) : null;
      if (plugin.rulerHandoff(sceneState, prevState) && plugin.rulerIndex > stageNow) {
        stageNow = plugin.rulerIndex;
      }
    }

    stageNow = clamp(stageNow, 0, rulerCount - 1);

    if (force || stageNow !== this.lastRulerStage) {
      this.lastRulerStage = stageNow;
      for (let i = 0; i < rulerCount; i += 1) {
        const btn = hud.rulerButtons[i];
        const dot = hud.rulerDots[i];
        const isCurrent = i === stageNow;
        if (btn) {
          btn.style.color = isCurrent ? 'var(--accent)' : 'var(--text-tertiary)';
        }
        if (dot) {
          dot.style.backgroundColor = isCurrent ? 'var(--accent)' : 'var(--anchor-dot)';
        }
      }
    }
  }
}

/**
 * Renders a single static canonical frame for `prefers-reduced-motion: reduce`
 * through the exact same plugin registry (zero duplicated rendering logic).
 */
export function renderStaticRelayFrame(
  canvas: HTMLCanvasElement,
  plugins: readonly RelayScenePlugin[],
  targetSceneId: string,
  localProgress: number,
  isDark: boolean,
  lang: SiteLang,
): void {
  const rect = canvas.getBoundingClientRect();
  if (rect.width < 2 || rect.height < 2) return;

  const w = Math.max(1, Math.round(rect.width));
  const h = Math.max(1, Math.round(rect.height));
  const dpr = computeBudgetedDpr(w, h, window.devicePixelRatio || 1);
  const backingW = Math.round(w * dpr);
  const backingH = Math.round(h * dpr);

  if (canvas.width !== backingW || canvas.height !== backingH) {
    canvas.width = backingW;
    canvas.height = backingH;
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.setTransform(backingW / w, 0, 0, backingH / h, 0, 0);
  ctx.clearRect(0, 0, w, h);

  const targetIdx = plugins.findIndex((p) => p.id === targetSceneId);
  if (targetIdx < 0) return;

  const pClamped = clamp(localProgress, 0, 1);
  const scenes = plugins.map((plugin, idx) => {
    const isBefore = idx < targetIdx;
    const isTarget = idx === targetIdx;
    return {
      id: plugin.id,
      index: idx,
      navAnchor: plugin.navAnchor,
      localProgress: isBefore ? 1 : isTarget ? pClamped : 0,
      preEntryProgress: isBefore || isTarget ? 1 : 0,
      incomingProgress: isBefore || isTarget ? 1 : 0,
      outgoingProgress: isBefore ? 1 : 0,
      transitionAlpha: isTarget ? 1 : 0,
      isActive: isTarget,
    };
  });

  const byId = Object.fromEntries(scenes.map((s) => [s.id, s]));
  const timeline: TimelineSnapshot = {
    scrollY: 0,
    viewportHeight: h,
    minY: 0,
    maxY: 1,
    globalProgress: targetIdx / Math.max(1, plugins.length - 1),
    activeSceneIndex: targetIdx,
    activeSceneId: targetSceneId,
    transition: { fromSceneId: targetSceneId, toSceneId: null, alpha: 0 },
    scenes,
    byId,
    isPastEnd: false,
  };

  const palette = createThemePalette(isDark);
  const handoff = createEmptyHandoffState();

  for (let i = 0; i <= targetIdx; i += 1) {
    const plugin = plugins[i];
    const scene = scenes[i];
    const prevScene = i > 0 ? scenes[i - 1] : null;
    const nextScene = i + 1 < scenes.length ? scenes[i + 1] : null;

    plugin.render(
      ctx,
      {
        w,
        h,
        dt: 0,
        timeSec: 0,
        fanTime: 0,
        px: 0,
        py: 0,
        palette,
        lang,
        reducedMotion: true,
        suppressTransients: true,
        scene,
        prevScene,
        nextScene,
        timeline,
      },
      handoff,
    );
  }
}
