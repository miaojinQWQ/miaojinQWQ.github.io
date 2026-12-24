import type { Camera3D, OrderCanvasPalette, ProjectedPoint, Vec3 } from '../../lib/canvas3d';
import type { SiteLang } from '../../lib/types';
import type { PacingCurve, ScenePacing } from './scroll-pacing';

/**
 * Unified pure-black / gallery-ivory live theme palette for the 3D relay engine.
 * Extends OrderCanvasPalette so all low-level canvas3d helpers work seamlessly
 * while eliminating every hardcoded dark/light rgba() literal inside scene plugins.
 */
export interface ThemePalette extends OrderCanvasPalette {
  /** Ambient radial readability scrim base RGB triplet ("0,0,0" | "250,249,245") */
  scrimRgb: string;
  /** Semi-transparent dark/light fills used across 3D assemblies */
  fills: {
    separatorMembrane: string;
    cathodeActive: string;
    moleculeAccent: string;
    moleculeNeutral: string;
    tetraFaceTint: string;
    cpuSubstrate: string;
    cpuIhs: string;
    cpuDieDim: string;
    cpuDieLit: string;
    chassisCover: string;
    gateBase: string;
    gatePass: string;
    gateAlertHard: string;
    gateAlertWarn: string;
  };
  /** Balanced dark/light structural wireframes & warning strokes */
  strokes: {
    agentFrame: string;
    agentGrid: string;
    gateAlertWarn: string;
    busOuterLit: string;
  };
}

/**
 * Scroll-track geometry mode for a `[data-relay-scene]` DOM element:
 * - `viewport`: single-screen opening track (e.g. Hero) spanning `[top, nextTrack.top]`
 * - `continuous`: zero-gap scrollytelling track inside a shared sticky stage spanning `[top, nextTrack.top]`
 * - `sticky`: tall scrollytelling container spanning `[top, top + height - vh]` with a natural handoff gap to the next track
 * - `exit-handoff`: terminal reading section whose entry into the viewport (`[top - vh, top - vh + settleSpan]`) drives graceful settle
 */
export type RelayTrackMode = 'viewport' | 'continuous' | 'sticky' | 'exit-handoff';

export interface SceneTrackConfig {
  id: string;
  navAnchor: string;
  trackSelector: string;
  trackMode: RelayTrackMode;
  /** Optional fraction of previous track's localProgress where incoming pre-entry starts (0..0.5) */
  preEntryFraction?: number;
  /** For exit-handoff tracks, fraction of viewport height over which the outro settles (default 0.78) */
  settleViewportFraction?: number;
  /** Normalized progress within this scene when jumping directly via ruler / nav (default 0) */
  defaultJumpProgress?: number;
  /** Optional scroll pacing (linear when omitted): how far to scroll per passage, where to linger */
  pacing?: ScenePacing;
}

export interface MeasuredTrackRect {
  id: string;
  top: number;
  height: number;
}

export interface ComputedTrackMetrics extends MeasuredTrackRect {
  index: number;
  navAnchor: string;
  trackMode: RelayTrackMode;
  startY: number;
  endY: number;
  /** Scroll gap immediately preceding this scene's active startY */
  inGapStartY: number;
  inGapEndY: number;
  /** Scroll gap immediately following this scene's active endY */
  outGapStartY: number;
  outGapEndY: number;
  preEntryFraction: number;
  defaultJumpProgress: number;
  /** Pacing curve between raw scroll fraction and localProgress (null = linear) */
  curve: PacingCurve | null;
}

export interface SceneTimelineState {
  id: string;
  index: number;
  navAnchor: string;
  /** Scene's own normalized progress strictly clamped to [0, 1] */
  localProgress: number;
  /** Optional overlap lead-in progress [0, 1] during the tail of the immediately preceding scene */
  preEntryProgress: number;
  /** Cross-scene incoming handoff progress [0, 1] across the gap from previous scene into this scene */
  incomingProgress: number;
  /** Cross-scene outgoing handoff progress [0, 1] across the gap from this scene into next scene */
  outgoingProgress: number;
  /** Smooth visibility / handoff weight in [0, 1] (satisfies partition of unity across inter-scene gaps) */
  transitionAlpha: number;
  /** True while the scene is active, pre-entering, or participating in an adjacent handoff */
  isActive: boolean;
}

export interface TimelineTransitionState {
  fromSceneId: string | null;
  toSceneId: string | null;
  /** 0 = fully fromScene, 1 = fully toScene */
  alpha: number;
}

export interface TimelineSnapshot {
  scrollY: number;
  viewportHeight: number;
  minY: number;
  maxY: number;
  /** Overall normalized progress across all registered DOM tracks in [0, 1] */
  globalProgress: number;
  activeSceneIndex: number;
  activeSceneId: string;
  transition: TimelineTransitionState;
  scenes: SceneTimelineState[];
  byId: Record<string, SceneTimelineState>;
  /** True once scrollY has passed the end of the final scene track */
  isPastEnd: boolean;
}

/**
 * Projected molecular vertex passed from Scene 01 (Coin Cell -> DFT Cosmos)
 * to Scene 02 (Agent Audit Debate Triad) for magnetic Bezier reassembly.
 */
export interface MoleculeHandoffPoint {
  world: Vec3;
  screenX: number;
  screenY: number;
  accent: boolean;
}

export interface CoinCellHandoff {
  cam: Camera3D;
  center: Vec3;
  scale: number;
  settled: boolean;
}

export interface CpuCoreHandoff {
  cam: Camera3D;
  worldCenter: Vec3;
  size: Vec3;
  screenAnchor: ProjectedPoint | null;
  waveP: number;
  pulseStrength: number;
}

export interface PcAssemblyHandoff {
  cam: Camera3D;
  cadScale: number;
  targetCx: number;
  targetCy: number;
  targetYaw: number;
  targetPitch: number;
  fanPhase: number;
  pulseStrength: number;
  assembled: boolean;
}

/**
 * Standardized cross-scene baton carried sequentially through every active scene
 * on each animation frame. Each scene reads what its predecessor published and
 * writes its own visual subject state for the next scene.
 */
export interface HandoffState {
  /** Active visual subject's 3D world anchor */
  activeAnchor3D: Vec3 | null;
  /** Projected 2D viewport coordinate of the active visual subject */
  activeScreenAnchor: ProjectedPoint | null;
  /** Instantaneous 3D motion / scroll velocity vector */
  velocity: Vec3;
  /** Transition particle swarm (e.g. DFT molecular vertices -> Agent Debate Triad) */
  particles: MoleculeHandoffPoint[];
  /** Scene 00 -> 01 CR2032 Coin Cell handoff pose */
  coinCell: CoinCellHandoff | null;
  /** Scene 02 -> 03 Flagship Compute CPU Core baton */
  cpuCore: CpuCoreHandoff | null;
  /** Scene 03 -> 04 Assembled ATX Workstation baton */
  pcAssembly: PcAssemblyHandoff | null;
  /** Extensible custom slot for future inserted 3D scene plugins */
  meta: Record<string, unknown>;
}

/**
 * Per-frame rendering state passed into every RelayScenePlugin.render().
 * Scenes consume their own `scene` (localProgress, transitionAlpha, etc.)
 * without ever reading hardcoded global scroll percentages.
 */
export interface RelayFrameState {
  w: number;
  h: number;
  /** Delta time in seconds (clamped to <= 0.05s) */
  dt: number;
  /** Strictly monotonic idle clock (decoupled from scroll position) */
  timeSec: number;
  /** Monotonically integrated fan phase (never snaps backward on scroll) */
  fanTime: number;
  /** Smoothed normalized pointer parallax X/Y in [-1, 1] */
  px: number;
  py: number;
  /** Live pure-black / gallery-ivory color palette */
  palette: ThemePalette;
  lang: SiteLang;
  reducedMotion: boolean;
  /** Clears transient in-flight particle trails right after a Cinema Cut jump */
  suppressTransients: boolean;
  /** This specific scene's local timeline state */
  scene: SceneTimelineState;
  /** Adjacent scene timeline states (when a scene needs neighbor transition awareness) */
  prevScene: SceneTimelineState | null;
  nextScene: SceneTimelineState | null;
  /** Full DOM-computed timeline snapshot */
  timeline: TimelineSnapshot;
}

/**
 * Imperative DOM HUD element bindings passed to plugins for zero-React-rerender
 * scroll-synced typography & telemetry updates.
 */
export interface RelayHudBindings {
  heroCopy: HTMLElement | null;
  dftHeadline: HTMLElement | null;
  dftAct2: HTMLElement | null;
  dftMatrix: HTMLElement | null;
  dftSchematic?: HTMLElement | null;
  agentHud: HTMLElement | null;
  agentTelemetry: HTMLElement | null;
  telemetryItems: (HTMLElement | null)[];
  telemetryStatus: HTMLElement | null;
  telemetryDot: HTMLElement | null;
  hwHud: HTMLElement | null;
  hwCaption: HTMLElement | null;
  ruler: HTMLElement | null;
  rulerButtons: (HTMLElement | null)[];
  rulerDots: (HTMLElement | null)[];
}

export interface SceneLifecycleContext {
  w: number;
  h: number;
  lang: SiteLang;
  palette: ThemePalette;
  reducedMotion: boolean;
}

/**
 * Modular 3D Relay Scene Plugin contract.
 * Adding, removing, or reordering a 3D chapter requires ONLY implementing this
 * interface, registering it in `src/engine/registry.ts`, and placing a matching
 * `[data-relay-scene="<id>"]` section in the page DOM.
 */
export interface RelayScenePlugin extends SceneTrackConfig {
  /** Optional bottom-right stage ruler slot index (decouples ruler from registry array index) */
  rulerIndex?: number;
  /** Optional predicate deciding when this scene claims the active ruler highlight early */
  rulerHandoff?: (
    scene: SceneTimelineState,
    prevScene: SceneTimelineState | null,
  ) => boolean;
  /** Optional one-time initialization when attached to RelayDirector */
  init?(ctx: SceneLifecycleContext): void;
  /** Optional lifecycle hook fired when the scene becomes active */
  onEnter?(ctx: SceneLifecycleContext, handoff: HandoffState): void;
  /** Optional lifecycle hook fired when the scene exits active range */
  onExit?(ctx: SceneLifecycleContext, handoff: HandoffState): void;
  /** Core 2D/3D Canvas render pass consuming localProgress [0, 1] & handoff baton */
  render(
    ctx: CanvasRenderingContext2D,
    frameState: RelayFrameState,
    handoff: HandoffState,
  ): void;
  /** Optional zero-rerender DOM HUD update synced with this scene's localProgress */
  updateHud?(
    frameState: RelayFrameState,
    hud: RelayHudBindings,
    force: boolean,
  ): void;
  /** Optional monotonic spin drive rate [0, 1] for continuous fan phase integration */
  getFanDriveRate?(scene: SceneTimelineState): number;
  /** Optional cleanup hook called by RelayDirector.dispose() */
  dispose?(): void;
}
