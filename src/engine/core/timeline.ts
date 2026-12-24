import { clamp, smoothstep } from '../../lib/canvas3d';
import { createPacingCurve, getPacingDistancePx, type StageBeat } from './scroll-pacing';
import type { StageGeometry } from './scroll-feel';
import type {
  ComputedTrackMetrics,
  MeasuredTrackRect,
  SceneTimelineState,
  SceneTrackConfig,
  TimelineSnapshot,
  TimelineTransitionState,
} from './types';

/**
 * Computes scroll ranges and inter-scene handoff spans purely from measured DOM
 * `[data-relay-scene]` rectangles and viewport height. Zero global hardcoded
 * scroll percentages: adding, removing, reordering, or stretching any HTML
 * section automatically recomputes every scene's localProgress and handoff gap.
 */
export function computeTrackMetrics(
  configs: readonly SceneTrackConfig[],
  measured: readonly MeasuredTrackRect[],
  viewportHeight: number,
): ComputedTrackMetrics[] {
  const vh = Math.max(1, viewportHeight);
  const rectById = new Map<string, MeasuredTrackRect>();
  for (let i = 0; i < measured.length; i += 1) {
    rectById.set(measured[i].id, measured[i]);
  }

  // Keep only scenes that have a measured DOM element, preserving config order
  const present: { cfg: SceneTrackConfig; rect: MeasuredTrackRect }[] = [];
  for (let i = 0; i < configs.length; i += 1) {
    const cfg = configs[i];
    const rect = rectById.get(cfg.id);
    if (rect) {
      present.push({ cfg, rect });
    }
  }

  if (present.length === 0) return [];

  // Pass 1: Compute intrinsic active [startY, endY] per track
  const prelim: ComputedTrackMetrics[] = [];
  for (let i = 0; i < present.length; i += 1) {
    const { cfg, rect } = present[i];
    const nextRect = i + 1 < present.length ? present[i + 1].rect : null;
    const prev = i > 0 ? prelim[i - 1] : null;

    let startY: number;
    let endY: number;

    if (cfg.trackMode === 'exit-handoff') {
      // Begins when the preceding track finishes pinning or when this section enters viewport bottom
      const naturalEntry = Math.max(0, rect.top - vh);
      startY = prev ? Math.max(prev.endY, naturalEntry) : naturalEntry;
      const settleRatio = cfg.settleViewportFraction ?? 0.78;
      endY = startY + Math.max(1, vh * settleRatio);
    } else if (cfg.trackMode === 'viewport' || cfg.trackMode === 'continuous' || rect.height <= vh) {
      startY = Math.max(0, rect.top);
      // Viewport & continuous tracks span cleanly from their own top to the start of the next DOM track (zero wasted gap)
      const naturalEnd = nextRect ? nextRect.top : rect.top + Math.max(1, rect.height);
      endY = Math.max(startY + 1, naturalEnd);
    } else {
      // Sticky scrollytelling track: pinned from `top` until `top + height - vh`
      startY = Math.max(0, rect.top);
      endY = startY + Math.max(1, rect.height - vh);
    }

    // Ensure non-overlapping monotonic ordering even if DOM layout has unusual margins
    if (prev && startY < prev.endY) {
      startY = prev.endY;
      endY = Math.max(startY + 1, endY);
    }

    prelim.push({
      id: cfg.id,
      index: i,
      navAnchor: cfg.navAnchor,
      trackMode: cfg.trackMode,
      top: rect.top,
      height: rect.height,
      startY,
      endY,
      inGapStartY: startY,
      inGapEndY: startY,
      outGapStartY: endY,
      outGapEndY: endY,
      preEntryFraction: clamp(cfg.preEntryFraction ?? 0, 0, 0.5),
      defaultJumpProgress: clamp(cfg.defaultJumpProgress ?? 0, 0, 1),
      curve: cfg.pacing ? createPacingCurve(cfg.pacing) : null,
    });
  }

  // Pass 2: Bind adjacent handoff gaps [prev.endY, curr.startY]
  for (let i = 0; i < prelim.length; i += 1) {
    const curr = prelim[i];
    if (i > 0) {
      const prev = prelim[i - 1];
      curr.inGapStartY = prev.endY;
      curr.inGapEndY = curr.startY;
      prev.outGapStartY = prev.endY;
      prev.outGapEndY = curr.startY;
    }
  }

  return prelim;
}

/**
 * Pure, deterministic evaluation of all scenes' `localProgress ∈ [0, 1]` and
 * adjacent cross-scene `transitionAlpha ∈ [0, 1]` at an arbitrary scrollY.
 * Guaranteed continuous, monotonic, and bidirectionally reversible.
 */
export function evaluateTimelineMetrics(
  tracks: readonly ComputedTrackMetrics[],
  scrollY: number,
  viewportHeight: number,
): TimelineSnapshot {
  const vh = Math.max(1, viewportHeight);

  if (tracks.length === 0) {
    return {
      scrollY,
      viewportHeight: vh,
      minY: 0,
      maxY: 0,
      globalProgress: 0,
      activeSceneIndex: -1,
      activeSceneId: '',
      transition: { fromSceneId: null, toSceneId: null, alpha: 0 },
      scenes: [],
      byId: {},
      isPastEnd: false,
    };
  }

  const minY = tracks[0].startY;
  const maxY = tracks[tracks.length - 1].endY;
  const clampedY = clamp(scrollY, minY, maxY);
  const globalProgress = clamp((scrollY - minY) / Math.max(1, maxY - minY), 0, 1);

  // Pass 1: Local progress & incoming/outgoing gap progress per track
  const scenes: SceneTimelineState[] = new Array(tracks.length);
  const byId: Record<string, SceneTimelineState> = {};

  for (let i = 0; i < tracks.length; i += 1) {
    const tr = tracks[i];
    const span = Math.max(1, tr.endY - tr.startY);
    const rawProgress = clamp((scrollY - tr.startY) / span, 0, 1);
    const localProgress = tr.curve ? tr.curve.toProgress(rawProgress) : rawProgress;

    const inGapLen = tr.inGapEndY - tr.inGapStartY;
    const incomingProgress =
      i === 0
        ? 1
        : inGapLen > 0.5
          ? clamp((scrollY - tr.inGapStartY) / inGapLen, 0, 1)
          : scrollY >= tr.startY
            ? 1
            : 0;

    const outGapLen = tr.outGapEndY - tr.outGapStartY;
    const outgoingProgress =
      i === tracks.length - 1
        ? scrollY > tr.endY
          ? 1
          : 0
        : outGapLen > 0.5
          ? clamp((scrollY - tr.outGapStartY) / outGapLen, 0, 1)
          : scrollY >= tr.endY
            ? 1
            : 0;

    // Smooth cross-scene transitionAlpha satisfying partition of unity across gaps
    let transitionAlpha = 0;
    if (scrollY < tr.inGapStartY) {
      transitionAlpha = i === 0 ? 1 : 0;
    } else if (scrollY < tr.startY) {
      transitionAlpha = inGapLen > 0.5 ? smoothstep(0, 1, incomingProgress) : 0;
    } else if (scrollY <= tr.endY) {
      // At exact zero-gap boundary between prev and curr, prefer curr for clean single ownership
      if (i < tracks.length - 1 && outGapLen <= 0.5 && scrollY === tr.endY) {
        transitionAlpha = 0;
      } else {
        transitionAlpha = 1;
      }
    } else if (scrollY < tr.outGapEndY) {
      transitionAlpha = outGapLen > 0.5 ? 1 - smoothstep(0, 1, outgoingProgress) : 0;
    } else {
      // Past outgoing gap (or past last track endY)
      transitionAlpha = i === tracks.length - 1 && tr.trackMode !== 'exit-handoff' ? 1 : 0;
    }

    const state: SceneTimelineState = {
      id: tr.id,
      index: i,
      navAnchor: tr.navAnchor,
      localProgress,
      preEntryProgress: 0,
      incomingProgress,
      outgoingProgress,
      transitionAlpha,
      isActive: transitionAlpha > 0,
    };

    scenes[i] = state;
    byId[tr.id] = state;
  }

  // Pass 2: Populate optional preEntryProgress from preceding track's localProgress tail
  for (let i = 1; i < tracks.length; i += 1) {
    const frac = tracks[i].preEntryFraction;
    if (frac > 0) {
      const prevLocal = scenes[i - 1].localProgress;
      const preStart = 1 - frac;
      const pre = prevLocal <= preStart ? 0 : clamp((prevLocal - preStart) / frac, 0, 1);
      scenes[i].preEntryProgress = pre;
      if (pre > 0 && scenes[i].outgoingProgress < 1) {
        scenes[i].isActive = true;
      }
    }
  }

  // Determine dominant active scene & cross-scene transition descriptor
  let activeSceneIndex = 0;
  let transition: TimelineTransitionState = {
    fromSceneId: tracks[0].id,
    toSceneId: null,
    alpha: 0,
  };

  if (clampedY <= tracks[0].startY) {
    activeSceneIndex = 0;
  } else if (clampedY >= tracks[tracks.length - 1].endY) {
    activeSceneIndex = tracks.length - 1;
    transition = {
      fromSceneId: tracks[activeSceneIndex].id,
      toSceneId: null,
      alpha: 0,
    };
  } else {
    let resolved = false;
    for (let i = 0; i < tracks.length; i += 1) {
      const tr = tracks[i];
      if (clampedY >= tr.startY && clampedY < tr.endY) {
        activeSceneIndex = i;
        const nextScene = i + 1 < scenes.length ? scenes[i + 1] : null;
        if (nextScene && nextScene.preEntryProgress > 0) {
          transition = {
            fromSceneId: tr.id,
            toSceneId: nextScene.id,
            alpha: smoothstep(0, 1, nextScene.preEntryProgress) * 0.5,
          };
        } else {
          transition = {
            fromSceneId: tr.id,
            toSceneId: null,
            alpha: 0,
          };
        }
        resolved = true;
        break;
      }

      if (i + 1 < tracks.length && clampedY >= tr.endY && clampedY < tracks[i + 1].startY) {
        const u = clamp(
          (clampedY - tr.endY) / Math.max(1, tracks[i + 1].startY - tr.endY),
          0,
          1,
        );
        const alpha = smoothstep(0, 1, u);
        activeSceneIndex = alpha < 0.5 ? i : i + 1;
        transition = {
          fromSceneId: tr.id,
          toSceneId: tracks[i + 1].id,
          alpha,
        };
        resolved = true;
        break;
      }
    }

    if (!resolved) {
      activeSceneIndex = tracks.length - 1;
    }
  }

  return {
    scrollY,
    viewportHeight: vh,
    minY,
    maxY,
    globalProgress,
    activeSceneIndex,
    activeSceneId: tracks[activeSceneIndex]?.id ?? '',
    transition,
    scenes,
    byId,
    isPastEnd: scrollY >= maxY - 0.5,
  };
}

/**
 * Resolves every scene's beats to absolute scroll positions, plus where the first section
 * after the stage begins (the exit-handoff track).
 */
export function computeStageGeometry(
  configs: readonly SceneTrackConfig[],
  metrics: readonly ComputedTrackMetrics[],
): StageGeometry {
  const beats: StageBeat[] = [];
  let exitY: number | null = null;
  for (let i = 0; i < metrics.length; i += 1) {
    const tr = metrics[i];
    if (tr.trackMode === 'exit-handoff') exitY = tr.top;
    const pacing = configs.find((cfg) => cfg.id === tr.id)?.pacing;
    if (!pacing) continue;
    const scale = (tr.endY - tr.startY) / getPacingDistancePx(pacing);
    for (const beat of pacing.beats) {
      beats.push({
        lo: tr.startY + beat.from * scale,
        rest: tr.startY + (beat.rest ?? (beat.from + beat.to) * 0.5) * scale,
        hi: tr.startY + beat.to * scale,
        enter: beat.enter,
      });
    }
  }
  return { beats, exitY };
}

/**
 * DOM-backed & pure-state Timeline Manager.
 * Caches DOM track layout metrics and refreshes them strictly via ResizeObserver
 * or explicit `measureFromDOM()`, preventing per-frame layout reflows in rAF.
 */
export class RelayTimeline {
  private readonly configs: readonly SceneTrackConfig[];
  private metrics: ComputedTrackMetrics[] = [];
  private stage: StageGeometry = { beats: [], exitY: null };
  private viewportHeight = 1;
  private resizeObserver: ResizeObserver | null = null;
  private observedElements = new Set<Element>();

  constructor(configs: readonly SceneTrackConfig[]) {
    this.configs = configs;
  }

  /**
   * Direct metric injection (also used by headless unit tests without DOM).
   */
  public setMeasuredRects(rects: readonly MeasuredTrackRect[], viewportHeight: number): void {
    this.viewportHeight = Math.max(1, viewportHeight);
    this.metrics = computeTrackMetrics(this.configs, rects, this.viewportHeight);
    this.stage = computeStageGeometry(this.configs, this.metrics);
  }

  public getStageGeometry(): StageGeometry {
    return this.stage;
  }

  /**
   * Measures all registered `[data-relay-scene]` tracks from the DOM once and
   * caches their document-relative vertical coordinates.
   */
  public measureFromDOM(root: ParentNode = document, viewportHeight?: number): void {
    const vh = Math.max(
      1,
      viewportHeight ?? (typeof window !== 'undefined' ? window.innerHeight : 1),
    );
    const sy = typeof window !== 'undefined' ? window.scrollY : 0;
    const rects: MeasuredTrackRect[] = [];

    for (let i = 0; i < this.configs.length; i += 1) {
      const cfg = this.configs[i];
      const el = root.querySelector<HTMLElement>(cfg.trackSelector);
      if (!el) continue;
      // Use getBoundingClientRect().top + scrollY so nested relative wrappers never skew offsetTop
      const rect = el.getBoundingClientRect();
      rects.push({
        id: cfg.id,
        top: Math.round(rect.top + sy),
        height: Math.max(1, Math.round(rect.height || el.offsetHeight)),
      });
    }

    this.setMeasuredRects(rects, vh);
  }

  /**
   * Attaches a ResizeObserver to the document root and all matched track sections
   * so cached layout metrics stay automatically synchronized with zero per-frame reflow.
   */
  public observeDOM(
    root: ParentNode = document,
    onLayoutChange?: () => void,
    getViewportHeight?: () => number,
  ): void {
    this.disconnectObserver();
    this.measureFromDOM(root, getViewportHeight?.());

    if (typeof ResizeObserver === 'undefined') return;

    this.resizeObserver = new ResizeObserver(() => {
      this.measureFromDOM(root, getViewportHeight?.());
      onLayoutChange?.();
    });

    if (typeof document !== 'undefined' && document.documentElement) {
      this.resizeObserver.observe(document.documentElement);
      this.observedElements.add(document.documentElement);
    }

    for (let i = 0; i < this.configs.length; i += 1) {
      const el = root.querySelector<HTMLElement>(this.configs[i].trackSelector);
      if (el && !this.observedElements.has(el)) {
        this.resizeObserver.observe(el);
        this.observedElements.add(el);
      }
    }
  }

  public disconnectObserver(): void {
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }
    this.observedElements.clear();
  }

  public getMetrics(): readonly ComputedTrackMetrics[] {
    return this.metrics;
  }

  public getTrackMetric(sceneId: string): ComputedTrackMetrics | undefined {
    return this.metrics.find((m) => m.id === sceneId);
  }

  /**
   * Evaluates every scene's localProgress and transitionAlpha at `scrollY`
   * purely from cached metrics (zero DOM reads / zero reflow).
   */
  public evaluate(scrollY: number): TimelineSnapshot {
    return evaluateTimelineMetrics(this.metrics, scrollY, this.viewportHeight);
  }

  /**
   * Resolves the exact scrollY needed to land at `localProgress ∈ [0, 1]` inside
   * a registered scene (used by stage ruler & programmatic cinema jumps).
   */
  public getSceneJumpY(sceneId: string, localProgress?: number): number | null {
    const tr = this.getTrackMetric(sceneId);
    if (!tr) return null;
    const p = clamp(localProgress ?? tr.defaultJumpProgress, 0, 1);
    const raw = tr.curve ? tr.curve.toRaw(p) : p;
    return Math.max(0, tr.startY + (tr.endY - tr.startY) * raw);
  }
}
