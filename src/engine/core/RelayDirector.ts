import { clamp } from '../../lib/canvas3d';
import {
  navigateToY,
  notifyActiveNavSection,
  registerRelayNavigationBridge,
} from '../../lib/navigation';
import type { SiteLang, SiteMode } from '../../lib/types';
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

export const MAX_DELTA_TIME_SEC = 0.05;
export const DEFAULT_SCROLL_LAMBDA = 8.5;
export const NAV_BOOST_SCROLL_LAMBDA = 22.0;
export const POINTER_LAMBDA = 7.2;

/**
 * Frame-rate independent exponential damping step with strict dt upper-bound guard.
 */
export function stepExponentialDamping(
  current: number,
  target: number,
  lambda: number,
  rawDtSec: number,
): number {
  const dt = clamp(rawDtSec, 0.0001, MAX_DELTA_TIME_SEC);
  const alpha = 1 - Math.exp(-lambda * dt);
  return current + (target - current) * alpha;
}

/**
 * Headless scroll & pointer damping controller shared by RelayDirector and unit tests.
 * Supports smooth exponential tracking, boosted short-span nav tracking, and
 * instantaneous zero-lag synchronization after long-distance Cinema Cut jumps.
 */
export class RelayDampingController {
  public targetScrollY: number;
  public smoothScrollY: number;
  public scrollVelocity = 0;
  public targetPx = 0;
  public targetPy = 0;
  public px = 0;
  public py = 0;
  public navBoost = false;
  public suppressTransientFrames = 0;

  constructor(initialScrollY = 0) {
    this.targetScrollY = initialScrollY;
    this.smoothScrollY = initialScrollY;
  }

  public setTargetScrollY(y: number): void {
    this.targetScrollY = y;
  }

  public setTargetPointer(nx: number, ny: number): void {
    this.targetPx = clamp(nx, -1, 1);
    this.targetPy = clamp(ny, -1, 1);
  }

  public syncImmediate(scrollY: number, clearTransients = false): void {
    this.targetScrollY = scrollY;
    this.smoothScrollY = scrollY;
    this.scrollVelocity = 0;
    if (clearTransients) {
      this.suppressTransientFrames = 2;
    }
  }

  public step(rawDtSec: number): { dt: number; suppressTransients: boolean } {
    const dt = clamp(rawDtSec, 0.0001, MAX_DELTA_TIME_SEC);
    const prevY = this.smoothScrollY;
    const lambda = this.navBoost ? NAV_BOOST_SCROLL_LAMBDA : DEFAULT_SCROLL_LAMBDA;
    this.smoothScrollY = stepExponentialDamping(this.smoothScrollY, this.targetScrollY, lambda, dt);
    this.scrollVelocity = (this.smoothScrollY - prevY) / dt;

    this.px = stepExponentialDamping(this.px, this.targetPx, POINTER_LAMBDA, dt);
    this.py = stepExponentialDamping(this.py, this.targetPy, POINTER_LAMBDA, dt);

    const suppress = this.suppressTransientFrames > 0;
    if (this.suppressTransientFrames > 0) {
      this.suppressTransientFrames -= 1;
    }

    return { dt, suppressTransients: suppress };
  }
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
  /** Optional container observed for `contentvisibilityautostatechange` background pausing */
  contentVisibilityTarget?: HTMLElement | null;
  /** Ordered top-level nav section IDs used to highlight MinimalTopNav */
  topNavSectionIds?: readonly string[];
  root?: ParentNode;
}

/**
 * Central orchestrator for the unified full-viewport 3D relay engine.
 * Owns:
 *  - requestAnimationFrame loop & auto-sleep when hidden, off-mode, content-skipped, or past end
 *  - Frame-rate independent exponential damping with dt <= 50ms protection
 *  - DPR scaling (capped at 2) with mobile URL-bar vertical-jitter lock
 *  - Mouse parallax damping & monotonic idle/fan clocks
 *  - Cached DOM track timeline via ResizeObserver (zero per-frame layout reflow)
 *  - Sequential plugin lifecycle (init / onEnter / onExit / render / updateHud / dispose)
 *  - Cinema Cut navigation bridge & stage jump controller
 */
export class RelayDirector {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly plugins: readonly RelayScenePlugin[];
  private readonly timeline: RelayTimeline;
  private readonly damping: RelayDampingController;
  private readonly getSiteState: () => RelaySiteSnapshot;
  private readonly getHudBindings?: () => RelayHudBindings;
  private readonly contentVisibilityTarget: HTMLElement | null;
  private readonly topNavSectionIds: readonly string[];
  private readonly root: ParentNode;

  private w = 1;
  private h = 1;
  private dpr = 1;
  private idleTime = 0;
  private fanTime = 0;
  private rafId = 0;
  private lastNow = 0;
  private isRunning = false;
  private isDisposed = false;
  private isContentSkipped = false;

  private activePluginIds = new Set<string>();
  private lastHudScrollY = Number.NaN;
  private lastHudLang: SiteLang | '' = '';
  private lastHudDark: boolean | null = null;
  private lastRulerStage = -1;

  private navSectionTops: { id: string; top: number }[] = [];
  private mutationObserver: MutationObserver | null = null;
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
    this.contentVisibilityTarget = options.contentVisibilityTarget ?? null;
    this.topNavSectionIds = options.topNavSectionIds ?? [
      'order-hero',
      'order-dft',
      'order-profile',
      'order-index',
      'order-connect',
    ];
    this.root = options.root ?? document;

    this.timeline = new RelayTimeline(this.plugins);
    const initialY = typeof window !== 'undefined' ? window.scrollY : 0;
    this.damping = new RelayDampingController(initialY);
  }

  public start(): void {
    if (this.isDisposed) return;

    this.resize(true);
    this.timeline.observeDOM(
      this.root,
      () => {
        this.measureTopNavSections();
        this.damping.setTargetScrollY(window.scrollY);
        this.syncTopNavActiveSection();
        this.ensureRunning();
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
        this.damping.syncImmediate(window.scrollY, Boolean(opts?.clearTransients));
        this.syncTopNavActiveSection();
        this.renderCurrentFrame(0.016, Boolean(opts?.clearTransients), true);
        this.ensureRunning();
      },
      setNavBoost: (active) => {
        this.damping.navBoost = active;
        if (active) this.ensureRunning();
      },
    });

    const onScroll = () => {
      this.damping.setTargetScrollY(window.scrollY);
      this.syncTopNavActiveSection();
      this.ensureRunning();
    };

    const onPointerMove = (e: PointerEvent) => {
      const nx = (e.clientX / Math.max(1, this.w)) * 2 - 1;
      const ny = (e.clientY / Math.max(1, this.h)) * 2 - 1;
      this.damping.setTargetPointer(nx, ny);
      this.ensureRunning();
    };

    const onResize = () => {
      this.resize(false);
      this.timeline.measureFromDOM(this.root, this.h);
      this.measureTopNavSections();
      this.damping.setTargetScrollY(window.scrollY);
      this.syncTopNavActiveSection();
      this.ensureRunning();
    };

    const onVisibilityChange = () => {
      if (!document.hidden) {
        this.lastNow = performance.now();
        this.ensureRunning();
      }
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('resize', onResize, { passive: true });
    document.addEventListener('visibilitychange', onVisibilityChange);

    this.cleanupListeners.push(() => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    });

    // Efficient Background Processing: pause rAF if browser skips rendering via content-visibility
    if (this.contentVisibilityTarget) {
      const onContentVisibility = (event: Event) => {
        const skipped = Boolean((event as Event & { skipped?: boolean }).skipped);
        this.isContentSkipped = skipped;
        if (!skipped) {
          this.lastNow = performance.now();
          this.ensureRunning();
        }
      };
      this.contentVisibilityTarget.addEventListener(
        'contentvisibilityautostatechange',
        onContentVisibility,
      );
      this.cleanupListeners.push(() => {
        this.contentVisibilityTarget?.removeEventListener(
          'contentvisibilityautostatechange',
          onContentVisibility,
        );
      });
    }

    // Immediate canvas & HUD redraw on data-mode / data-theme / data-lang mutations
    this.mutationObserver = new MutationObserver(() => {
      this.lastHudLang = '';
      this.lastHudDark = null;
      this.syncTopNavActiveSection();
      this.renderCurrentFrame(0.016, false, true);
      this.ensureRunning();
    });
    this.mutationObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-mode', 'data-theme', 'data-lang'],
    });

    this.damping.syncImmediate(window.scrollY, false);
    this.syncTopNavActiveSection();
    this.renderCurrentFrame(0.016, false, true);
    this.ensureRunning();
  }

  /**
   * Jumps cleanly to a registered scene ID (or index) using the cached DOM timeline
   * and the cinematic `navigateToY` controller.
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

  public getTimeline(): RelayTimeline {
    return this.timeline;
  }

  public dispose(): void {
    if (this.isDisposed) return;
    this.isDisposed = true;
    this.isRunning = false;
    cancelAnimationFrame(this.rafId);

    this.unregisterNavBridge?.();
    this.unregisterNavBridge = null;

    this.mutationObserver?.disconnect();
    this.mutationObserver = null;

    this.timeline.disconnectObserver();

    for (let i = 0; i < this.cleanupListeners.length; i += 1) {
      this.cleanupListeners[i]();
    }
    this.cleanupListeners = [];

    for (let i = 0; i < this.plugins.length; i += 1) {
      this.plugins[i].dispose?.();
    }
    this.activePluginIds.clear();
  }

  private resize(force = false): void {
    const nextW = Math.max(1, Math.round(this.canvas.clientWidth || window.innerWidth));
    const nextH = Math.max(1, Math.round(this.canvas.clientHeight || window.innerHeight));

    // Lock mobile viewport height against iOS Safari / WeChat URL-bar collapse jitter
    if (!force && nextW < 768 && nextW === this.w && Math.abs(nextH - this.h) < 120) {
      return;
    }

    this.w = nextW;
    this.h = nextH;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(this.w * this.dpr);
    this.canvas.height = Math.round(this.h * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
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
  }

  private syncTopNavActiveSection(): void {
    if (this.getSiteState().mode !== 'order' || this.navSectionTops.length === 0) return;
    const vh = window.innerHeight || this.h || 1;
    const probe = window.scrollY + vh * 0.36;

    let activeId = this.navSectionTops[0].id;
    for (let i = 0; i < this.navSectionTops.length; i += 1) {
      if (probe >= this.navSectionTops[i].top) {
        activeId = this.navSectionTops[i].id;
      }
    }
    notifyActiveNavSection(activeId);
  }

  private createLifecycleContext(): SceneLifecycleContext {
    const { isDark, lang } = this.getSiteState();
    return {
      w: this.w,
      h: this.h,
      lang,
      palette: createThemePalette(isDark),
      reducedMotion: false,
    };
  }

  private ensureRunning(): void {
    if (
      this.isDisposed ||
      this.isRunning ||
      this.isContentSkipped ||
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
      this.isContentSkipped ||
      document.hidden ||
      this.getSiteState().mode !== 'order'
    ) {
      this.isRunning = false;
      return;
    }

    const rawDt = (now - this.lastNow) / 1000;
    this.lastNow = now;

    this.damping.setTargetScrollY(window.scrollY);
    const { dt, suppressTransients } = this.damping.step(rawDt);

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

    const keepRunning = this.renderCurrentFrame(dt, suppressTransients, false, snap);
    if (!keepRunning) {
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
    const targetTimeline = this.timeline.evaluate(this.damping.targetScrollY);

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
      reducedMotion: false,
    };

    // Execute every registered plugin in strict order, carrying the HandoffState baton forward
    for (let i = 0; i < this.plugins.length; i += 1) {
      const plugin = this.plugins[i];
      const sceneState = timeline.byId[plugin.id];
      if (!sceneState) continue;

      const wasActive = this.activePluginIds.has(plugin.id);
      if (sceneState.isActive && !wasActive) {
        this.activePluginIds.add(plugin.id);
        plugin.onEnter?.(lifecycleCtx, handoff);
      } else if (!sceneState.isActive && wasActive) {
        this.activePluginIds.delete(plugin.id);
        plugin.onExit?.(lifecycleCtx, handoff);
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
        reducedMotion: false,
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
          reducedMotion: false,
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

    // Derive discrete active ruler index strictly from DOM timeline states
    let stageNow = Math.min(rulerCount - 1, Math.max(0, timeline.activeSceneIndex));
    const s0 = timeline.scenes[0];
    if (stageNow === 0 && s0 && s0.localProgress >= 0.857 && rulerCount > 1) {
      stageNow = 1;
    }
    const s2 = timeline.scenes[2];
    if (stageNow === 1 && s2 && s2.preEntryProgress >= 0.57 && rulerCount > 2) {
      stageNow = 2;
    }
    const s3 = timeline.scenes[3];
    if (stageNow === 2 && s3 && s3.incomingProgress >= 0.58 && rulerCount > 3) {
      stageNow = 3;
    }

    if (force || stageNow !== this.lastRulerStage) {
      this.lastRulerStage = stageNow;
      for (let i = 0; i < rulerCount; i += 1) {
        const btn = hud.rulerButtons[i];
        const dot = hud.rulerDots[i];
        const isCurrent = i === stageNow;
        if (btn) {
          btn.style.color = isCurrent ? 'var(--accent)' : 'var(--text-tertiary)';
          btn.style.opacity = isCurrent ? '1' : '0.62';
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
  const w = Math.max(1, Math.round(rect.width));
  const h = Math.max(1, Math.round(rect.height));
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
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
