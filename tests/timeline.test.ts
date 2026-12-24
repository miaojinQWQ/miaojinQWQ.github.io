import { describe, expect, it } from 'vitest';
import {
  ADAPTIVE_DELTA_HIGH_PX,
  ADAPTIVE_DELTA_LOW_PX,
  COARSE_SCROLL_LAMBDA_MAX,
  COARSE_SCROLL_LAMBDA_MIN,
  DEFAULT_SCROLL_LAMBDA,
  DESKTOP_SCROLL_LAMBDA_MAX,
  DESKTOP_SCROLL_LAMBDA_MIN,
  MAX_CANVAS_PIXELS,
  MAX_DELTA_TIME_SEC,
  RelayDampingController,
  computeAdaptiveScrollLambda,
  computeBudgetedDpr,
  resolveTopNavActiveSectionId,
  stepExponentialDamping,
} from '../src/engine/core/RelayDirector';
import { computeActiveHoldTextEnvelope } from '../src/engine/core/hud-utils';
import { createThemePalette } from '../src/engine/core/theme';
import {
  RelayTimeline,
  computeTrackMetrics,
  evaluateTimelineMetrics,
} from '../src/engine/core/timeline';
import type {
  MeasuredTrackRect,
  RelayHudBindings,
  SceneTrackConfig,
} from '../src/engine/core/types';
import {
  computeCoinCellLayerZ,
  computeStaggeredCoinCellState,
} from '../src/engine/primitives/coin-cell';
import { RELAY_SCENE_REGISTRY } from '../src/engine/registry';
import { computeCoinCellMicroscopeBlend } from '../src/engine/scenes/01-coin-cell-dft';
import { computePcTurntableYaw } from '../src/engine/scenes/03-pc-assembly';

const VH = 900;

/**
 * Mirrors the exact real DOM layout of the 5 production `[data-relay-scene]` tracks
 * inside the V2.2 unified 00-03 sticky stage on a 1440x900 desktop viewport.
 */
function createCanonicalRects(vh = VH): MeasuredTrackRect[] {
  const heroH = 420; // clamp(420px, 46svh, 500px) -> 420px @ 900p
  const dftH = 2200; // clamp(2200px, 240svh, 2500px) -> 2200px @ 900p
  const agentH = 1500; // clamp(1500px, 162svh, 1700px) -> 1500px @ 900p
  const hwH = vh + 1550; // calc(100svh + clamp(1550px, 170svh, 1800px)) -> 2450px @ 900p
  const profileH = 1200;

  let y = 0;
  const hero = { id: 'hero-orbit', top: y, height: heroH };
  y += heroH;
  const dft = { id: 'coin-cell-dft', top: y, height: dftH };
  y += dftH;
  const agent = { id: 'agent-audit', top: y, height: agentH };
  y += agentH;
  const hw = { id: 'pc-assembly', top: y, height: hwH };
  y += hwH;
  const outro = { id: 'outro-settle', top: y, height: profileH };

  return [hero, dft, agent, hw, outro];
}

function makeMockEl(): HTMLElement {
  return {
    style: {
      opacity: '',
      transform: '',
      filter: '',
      pointerEvents: '',
      visibility: '',
      color: '',
      backgroundColor: '',
    },
    inert: false,
    textContent: '',
  } as unknown as HTMLElement;
}

function makeMockHudBindings(): RelayHudBindings {
  return {
    heroCopy: makeMockEl(),
    dftHeadline: makeMockEl(),
    dftAct2: makeMockEl(),
    dftMatrix: makeMockEl(),
    dftSchematic: makeMockEl(),
    agentHud: makeMockEl(),
    agentTelemetry: makeMockEl(),
    telemetryItems: [makeMockEl(), makeMockEl(), makeMockEl(), makeMockEl(), makeMockEl()],
    telemetryStatus: makeMockEl(),
    telemetryDot: makeMockEl(),
    hwHud: makeMockEl(),
    hwCaption: makeMockEl(),
    ruler: makeMockEl(),
    rulerButtons: [makeMockEl(), makeMockEl(), makeMockEl(), makeMockEl()],
    rulerDots: [makeMockEl(), makeMockEl(), makeMockEl(), makeMockEl()],
  };
}

describe('RelayTimeline — DOM-driven scroll mapping', () => {
  it('validates canonical registry integrity (unique IDs & data-relay-scene selectors)', () => {
    const ids = RELAY_SCENE_REGISTRY.map((scene) => scene.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toEqual([
      'hero-orbit',
      'coin-cell-dft',
      'agent-audit',
      'pc-assembly',
      'outro-settle',
    ]);
    for (const scene of RELAY_SCENE_REGISTRY) {
      expect(scene.trackSelector).toBe(`[data-relay-scene="${scene.id}"]`);
    }
  });

  it('handles top (0), bottom (1), overscroll, and empty track boundaries cleanly', () => {
    const emptyTimeline = new RelayTimeline(RELAY_SCENE_REGISTRY);
    const emptySnap = emptyTimeline.evaluate(500);
    expect(emptySnap.globalProgress).toBe(0);
    expect(emptySnap.scenes).toHaveLength(0);

    const timeline = new RelayTimeline(RELAY_SCENE_REGISTRY);
    timeline.setMeasuredRects(createCanonicalRects(), VH);

    // Exact top (0) and negative iOS bounce overscroll
    for (const sy of [0, -240]) {
      const topSnap = timeline.evaluate(sy);
      expect(topSnap.globalProgress).toBe(0);
      expect(topSnap.activeSceneId).toBe('hero-orbit');
      expect(topSnap.isPastEnd).toBe(false);
      expect(topSnap.byId['hero-orbit'].localProgress).toBe(0);
      expect(topSnap.byId['hero-orbit'].transitionAlpha).toBe(1);
      expect(topSnap.byId['coin-cell-dft'].localProgress).toBe(0);
      expect(topSnap.byId['coin-cell-dft'].transitionAlpha).toBe(0);
      expect(topSnap.byId['outro-settle'].localProgress).toBe(0);
    }

    // Exact bottom (maxY) and deep reading-zone overscroll
    const maxY = timeline.evaluate(0).maxY;
    for (const sy of [maxY, maxY + 3500]) {
      const botSnap = timeline.evaluate(sy);
      expect(botSnap.globalProgress).toBe(1);
      expect(botSnap.isPastEnd).toBe(true);
      expect(botSnap.activeSceneId).toBe('outro-settle');
      for (const sc of botSnap.scenes) {
        expect(sc.localProgress).toBe(1);
      }
    }
  });

  it('maintains strict continuity, monotonicity, and partition of unity across all scene boundaries', () => {
    const timeline = new RelayTimeline(RELAY_SCENE_REGISTRY);
    timeline.setMeasuredRects(createCanonicalRects(), VH);
    const { minY, maxY } = timeline.evaluate(0);

    const stepPx = 10;
    let prevSnap = timeline.evaluate(minY);

    for (let sy = minY + stepPx; sy <= maxY; sy += stepPx) {
      const snap = timeline.evaluate(sy);

      // Global progress is strictly non-decreasing and continuous
      expect(snap.globalProgress).toBeGreaterThanOrEqual(prevSnap.globalProgress);
      expect(snap.globalProgress - prevSnap.globalProgress).toBeLessThan(0.01);

      // Every scene's local, incoming, outgoing, and preEntry progress are strictly monotonic in [0, 1]
      for (let i = 0; i < snap.scenes.length; i += 1) {
        const cur = snap.scenes[i];
        const prev = prevSnap.scenes[i];
        expect(cur.localProgress).toBeGreaterThanOrEqual(0);
        expect(cur.localProgress).toBeLessThanOrEqual(1);
        expect(cur.localProgress).toBeGreaterThanOrEqual(prev.localProgress);
        expect(cur.incomingProgress).toBeGreaterThanOrEqual(prev.incomingProgress);
        expect(cur.outgoingProgress).toBeGreaterThanOrEqual(prev.outgoingProgress);
        expect(cur.transitionAlpha).toBeGreaterThanOrEqual(0);
        expect(cur.transitionAlpha).toBeLessThanOrEqual(1);
      }

      prevSnap = snap;
    }

    // Verify exact partition of unity across every non-zero inter-scene handoff gap
    const metrics = timeline.getMetrics();
    for (let i = 0; i < metrics.length - 1; i += 1) {
      const curr = metrics[i];
      const next = metrics[i + 1];
      const gapLen = next.startY - curr.endY;
      if (gapLen > 1) {
        for (const frac of [0.1, 0.25, 0.5, 0.75, 0.9]) {
          const gapY = curr.endY + gapLen * frac;
          const gapSnap = timeline.evaluate(gapY);
          const sumAlpha =
            gapSnap.byId[curr.id].transitionAlpha + gapSnap.byId[next.id].transitionAlpha;
          expect(sumAlpha).toBeCloseTo(1, 10);
          expect(gapSnap.transition.fromSceneId).toBe(curr.id);
          expect(gapSnap.transition.toSceneId).toBe(next.id);
        }
      }
    }

    // Verify exact zero-gap continuity & single-owner handoff across ALL 4 seams
    const dftStart = timeline.getTrackMetric('coin-cell-dft')!.startY;
    const heroEnd = timeline.getTrackMetric('hero-orbit')!.endY;
    expect(dftStart).toBe(heroEnd);
    const atHeroDftSeam = timeline.evaluate(dftStart);
    expect(atHeroDftSeam.byId['hero-orbit'].transitionAlpha).toBe(0);
    expect(atHeroDftSeam.byId['coin-cell-dft'].transitionAlpha).toBe(1);
    expect(atHeroDftSeam.byId['coin-cell-dft'].incomingProgress).toBe(1);
    expect(atHeroDftSeam.byId['coin-cell-dft'].localProgress).toBe(0);

    const agentStart = timeline.getTrackMetric('agent-audit')!.startY;
    const dftEnd = timeline.getTrackMetric('coin-cell-dft')!.endY;
    expect(agentStart).toBe(dftEnd);
    const atDftAgentSeam = timeline.evaluate(agentStart);
    expect(atDftAgentSeam.byId['coin-cell-dft'].transitionAlpha).toBe(0);
    expect(atDftAgentSeam.byId['agent-audit'].transitionAlpha).toBe(1);
    expect(atDftAgentSeam.byId['agent-audit'].incomingProgress).toBe(1);
    expect(atDftAgentSeam.byId['agent-audit'].localProgress).toBe(0);

    const hwStart = timeline.getTrackMetric('pc-assembly')!.startY;
    const agentEnd = timeline.getTrackMetric('agent-audit')!.endY;
    expect(hwStart).toBe(agentEnd);
    const atAgentHwSeam = timeline.evaluate(hwStart);
    expect(atAgentHwSeam.byId['agent-audit'].transitionAlpha).toBe(0);
    expect(atAgentHwSeam.byId['pc-assembly'].transitionAlpha).toBe(1);
    expect(atAgentHwSeam.byId['pc-assembly'].incomingProgress).toBe(1);
    expect(atAgentHwSeam.byId['pc-assembly'].localProgress).toBe(0);

    const outroStart = timeline.getTrackMetric('outro-settle')!.startY;
    const hwEnd = timeline.getTrackMetric('pc-assembly')!.endY;
    expect(outroStart).toBe(hwEnd);
    const atHwOutroSeam = timeline.evaluate(outroStart);
    expect(atHwOutroSeam.byId['pc-assembly'].outgoingProgress).toBe(1);
    expect(atHwOutroSeam.byId['outro-settle'].incomingProgress).toBe(1);
    expect(atHwOutroSeam.byId['outro-settle'].localProgress).toBe(0);
  });

  it('is 100% bidirectionally reversible when scrolling forward and backward', () => {
    const timeline = new RelayTimeline(RELAY_SCENE_REGISTRY);
    timeline.setMeasuredRects(createCanonicalRects(), VH);
    const { maxY } = timeline.evaluate(0);

    const samplePoints = [
      0,
      120,
      420,
      900,
      1500,
      2260,
      2620,
      3050,
      3760,
      4120,
      4600,
      5100,
      5670,
      6000,
      maxY,
    ];

    const forwardSnapshots = samplePoints.map((y) => timeline.evaluate(y));
    const backwardSnapshots = [...samplePoints].reverse().map((y) => timeline.evaluate(y)).reverse();

    expect(backwardSnapshots).toEqual(forwardSnapshots);
  });

  it('auto-recomputes cleanly when tracks are stretched, inserted, or removed', () => {
    // 1. Stretching coin-cell-dft from 420vh to 750vh shifts downstream tracks with zero drift
    const stretchedRects = createCanonicalRects();
    const extraHeight = VH * 3.3;
    stretchedRects[1].height += extraHeight;
    for (let i = 2; i < stretchedRects.length; i += 1) {
      stretchedRects[i].top += extraHeight;
    }

    const stretchedTimeline = new RelayTimeline(RELAY_SCENE_REGISTRY);
    stretchedTimeline.setMeasuredRects(stretchedRects, VH);

    const hwMetric = stretchedTimeline.getTrackMetric('pc-assembly')!;
    const hwMidY = (hwMetric.startY + hwMetric.endY) * 0.5;
    const hwMidSnap = stretchedTimeline.evaluate(hwMidY);
    expect(hwMidSnap.activeSceneId).toBe('pc-assembly');
    expect(hwMidSnap.byId['pc-assembly'].localProgress).toBeCloseTo(0.5, 6);
    expect(hwMidSnap.byId['agent-audit'].localProgress).toBe(1);
    expect(hwMidSnap.byId['outro-settle'].localProgress).toBe(0);

    // 2. Inserting a brand-new 3D scene plugin between 02-agent-audit and 03-pc-assembly
    const customSceneCfg: SceneTrackConfig = {
      id: 'quantum-interlude',
      navAnchor: 'order-quantum',
      trackSelector: '[data-relay-scene="quantum-interlude"]',
      trackMode: 'sticky',
      defaultJumpProgress: 0.5,
    };
    const extendedConfigs: SceneTrackConfig[] = [
      RELAY_SCENE_REGISTRY[0],
      RELAY_SCENE_REGISTRY[1],
      RELAY_SCENE_REGISTRY[2],
      customSceneCfg,
      RELAY_SCENE_REGISTRY[3],
      RELAY_SCENE_REGISTRY[4],
    ];

    const extendedRects: MeasuredTrackRect[] = [
      { id: 'hero-orbit', top: 0, height: VH },
      { id: 'coin-cell-dft', top: VH, height: VH * 4 },
      { id: 'agent-audit', top: VH * 5, height: VH * 3 },
      { id: 'quantum-interlude', top: VH * 8, height: VH * 3.5 },
      { id: 'pc-assembly', top: VH * 11.5, height: VH * 4.5 },
      { id: 'outro-settle', top: VH * 16, height: 1200 },
    ];

    const metrics = computeTrackMetrics(extendedConfigs, extendedRects, VH);
    expect(metrics).toHaveLength(6);

    const quantumMetric = metrics.find((m) => m.id === 'quantum-interlude')!;
    const snapMidQuantum = evaluateTimelineMetrics(
      metrics,
      (quantumMetric.startY + quantumMetric.endY) * 0.5,
      VH,
    );
    expect(snapMidQuantum.activeSceneId).toBe('quantum-interlude');
    expect(snapMidQuantum.byId['agent-audit'].localProgress).toBe(1);
    expect(snapMidQuantum.byId['quantum-interlude'].localProgress).toBeCloseTo(0.5, 6);
    expect(snapMidQuantum.byId['pc-assembly'].localProgress).toBe(0);
  });

  it('supports large-span instant jump synchronization and caps delta-time spikes', () => {
    const timeline = new RelayTimeline(RELAY_SCENE_REGISTRY);
    timeline.setMeasuredRects(createCanonicalRects(), VH);

    const hwJumpY = timeline.getSceneJumpY('pc-assembly');
    expect(hwJumpY).not.toBeNull();

    // Jump straight from top (0) -> pc-assembly (~8000px+) via syncImmediate
    const damping = new RelayDampingController(0);
    damping.syncImmediate(hwJumpY!, true);

    expect(damping.smoothScrollY).toBe(hwJumpY);
    expect(damping.targetScrollY).toBe(hwJumpY);
    expect(damping.scrollVelocity).toBe(0);

    const landedSnap = timeline.evaluate(damping.smoothScrollY);
    expect(landedSnap.activeSceneId).toBe('pc-assembly');
    expect(landedSnap.byId['pc-assembly'].localProgress).toBeCloseTo(0.17, 4);

    // Transient particle trails are suppressed for exactly 2 frames after Cinema Cut
    const f1 = damping.step(0.016);
    const f2 = damping.step(0.016);
    const f3 = damping.step(0.016);
    expect(f1.suppressTransients).toBe(true);
    expect(f2.suppressTransients).toBe(true);
    expect(f3.suppressTransients).toBe(false);

    // Instant jump all the way back to top (0)
    const heroJumpY = timeline.getSceneJumpY('hero-orbit');
    damping.syncImmediate(heroJumpY!, true);
    const backTopSnap = timeline.evaluate(damping.smoothScrollY);
    expect(backTopSnap.globalProgress).toBe(0);
    expect(backTopSnap.activeSceneId).toBe('hero-orbit');

    // Delta-time upper-bound guard: 5.0s tab-switch pause clamps identically to MAX_DELTA_TIME_SEC (50ms)
    const clampedStep = stepExponentialDamping(0, 1000, DEFAULT_SCROLL_LAMBDA, 5.0);
    const exactMaxStep = stepExponentialDamping(0, 1000, DEFAULT_SCROLL_LAMBDA, MAX_DELTA_TIME_SEC);
    expect(clampedStep).toBeCloseTo(exactMaxStep, 10);
    expect(clampedStep).toBeLessThan(1000);
  });

  it('preserves full DPR up to 2.5 within the 15MP pixel budget and keeps declarative rulerIndex order', () => {
    // 2560x1440 at DPR 1.5 = 3840x2160 native 4K (8.29MP) -> exact 1.5x
    expect(computeBudgetedDpr(2560, 1440, 1.5)).toBe(1.5);

    // 2560x1440 at DPR 2 = 14.75MP -> full 2.0x under 15MP budget
    expect(computeBudgetedDpr(2560, 1440, 2)).toBe(2);

    // 1440x900 at DPR 2.5 = 8.1MP -> full 2.5x
    expect(computeBudgetedDpr(1440, 900, 2.5)).toBe(2.5);

    // 390x844 mobile at DPR 3 -> capped to 2.5
    expect(computeBudgetedDpr(390, 844, 3)).toBe(2.5);

    // 3840x2160 at DPR 2.5 -> gracefully bounded to <= MAX_CANVAS_PIXELS
    const dpr4k = computeBudgetedDpr(3840, 2160, 2.5);
    expect(3840 * 2160 * dpr4k * dpr4k).toBeLessThanOrEqual(MAX_CANVAS_PIXELS + 1);
    expect(dpr4k).toBeGreaterThanOrEqual(1);

    // Declarative rulerIndex mapping covers stages 0..3 cleanly
    const rulerIndices = RELAY_SCENE_REGISTRY.map((p) => p.rulerIndex).filter(
      (n): n is number => typeof n === 'number',
    );
    expect(rulerIndices).toEqual([0, 1, 2, 3]);
  });

  it('rebalances 100px/notch scroll budget (4K shorter, transitions wider) and keeps C¹ smoothstep adaptive damping', () => {
    const desktop900ActivePx = 420 + 2200 + 1500 + 1550; // 5670px (~56.7 ticks)
    const desktop1440ActivePx = 500 + 2500 + 1700 + 1800; // 6500px (~65 ticks; V2.1 was ~7704px active / 9144px total!)
    expect(desktop900ActivePx).toBe(5670);
    expect(desktop1440ActivePx).toBeLessThan(7000);
    expect(desktop1440ActivePx).toBeGreaterThan(5500);

    // Hero is compact (~4-5 ticks) while 01->02 and 02->03 pure morph corridors get 3.5-5 ticks each
    const dftPre02Px = 2200 * 0.16; // 352px (~3.5 ticks)
    const agentPre03Px = 1500 * 0.24; // 360px (~3.6 ticks) + 03 relay opening (~140px) = ~500px (~5 ticks)
    expect(dftPre02Px).toBeGreaterThanOrEqual(350);
    expect(agentPre03Px).toBeGreaterThanOrEqual(350);

    // Exact endpoint bounds for Crisp-Cream smoothstep damping
    expect(DESKTOP_SCROLL_LAMBDA_MIN).toBe(11.5);
    expect(DESKTOP_SCROLL_LAMBDA_MAX).toBe(26.0);
    expect(COARSE_SCROLL_LAMBDA_MIN).toBe(26.0);
    expect(COARSE_SCROLL_LAMBDA_MAX).toBe(32.0);
    expect(computeAdaptiveScrollLambda(0, false)).toBe(11.5);
    expect(computeAdaptiveScrollLambda(ADAPTIVE_DELTA_LOW_PX, false)).toBe(11.5);
    expect(computeAdaptiveScrollLambda(ADAPTIVE_DELTA_HIGH_PX, false)).toBe(26.0);
    expect(computeAdaptiveScrollLambda(1200, false)).toBe(26.0);
    expect(computeAdaptiveScrollLambda(0, true)).toBe(26.0);
    expect(computeAdaptiveScrollLambda(ADAPTIVE_DELTA_HIGH_PX, true)).toBe(32.0);

    // 1px-stepped sweep proves strict monotonicity & zero discrete threshold jumps
    for (const isCoarse of [false, true]) {
      let prev = computeAdaptiveScrollLambda(0, isCoarse);
      for (let d = 1; d <= 500; d += 1) {
        const cur = computeAdaptiveScrollLambda(d, isCoarse);
        expect(cur).toBeGreaterThanOrEqual(prev);
        expect(cur - prev).toBeLessThan(0.15);
        prev = cur;
      }
    }

    const desktop = new RelayDampingController(0);
    const touch = new RelayDampingController(0);
    touch.coarsePointer = true;

    desktop.setTargetScrollY(500);
    touch.setTargetScrollY(500);
    desktop.step(0.016);
    touch.step(0.016);

    expect(touch.smoothScrollY).toBeGreaterThan(desktop.smoothScrollY);
    expect(touch.smoothScrollY).toBeLessThan(500);
  });

  it('produces physically staggered coin-cell disassembly with strict zero Z-interpenetration', () => {
    const start = computeStaggeredCoinCellState(0);
    expect(start.overallExplode).toBe(0);
    expect(Object.values(start.layers).every((v) => v === 0)).toBe(true);
    expect(Object.values(start.leaders).every((v) => v === 0)).toBe(true);

    // Mid-explosion ordering: housing lifts first -> cathode -> base -> anode
    const mid = computeStaggeredCoinCellState(0.25);
    expect(mid.layers.housing).toBeGreaterThan(mid.layers.cathode);
    expect(mid.layers.cathode).toBeGreaterThan(mid.layers.base);
    expect(mid.layers.base).toBeGreaterThan(mid.layers.anode);

    // Settled showcase: all 5 layers and leaders fully deployed by tA = 0.52
    const open = computeStaggeredCoinCellState(0.52);
    expect(open.overallExplode).toBeCloseTo(1, 6);
    expect(Object.values(open.layers).every((v) => Math.abs(v - 1) < 1e-6)).toBe(true);
    expect(Object.values(open.leaders).every((v) => Math.abs(v - 1) < 1e-6)).toBe(true);

    // Strict zero Z-interpenetration across 50 samples on both desktop and portrait mobile
    for (const [vw, vh] of [
      [1440, 900],
      [375, 812],
    ]) {
      for (let i = 0; i <= 50; i += 1) {
        const st = computeStaggeredCoinCellState(i / 50);
        const z = computeCoinCellLayerZ(vw, vh, st.layers, 0);
        expect(z.housing).toBeGreaterThan(z.cathode);
        expect(z.cathode).toBeGreaterThan(z.separator);
        expect(z.separator).toBeGreaterThan(z.anode);
        expect(z.anode).toBeGreaterThan(z.base);
      }
    }

    // Microscope zoom-in overlap: molecules bloom directly atop the full-brightness cathode grid (no scrim/gap)
    const overlap = computeCoinCellMicroscopeBlend(0.45);
    expect(overlap.coinAlpha).toBeGreaterThanOrEqual(0.95);
    expect(overlap.dive).toBeGreaterThan(0.7);
    expect(overlap.cosmosIn).toBeGreaterThan(0.45);
    expect(overlap.burst).toBeGreaterThan(0.5);
    expect(overlap.scrimAndCurveAlpha).toBe(0);

    const settled = computeCoinCellMicroscopeBlend(0.56);
    expect(settled.coinAlpha).toBe(0);
    expect(settled.cosmosIn).toBe(1);
    expect(settled.burst).toBe(1);

    // Matrix clears cleanly before 02 pre-entry corridor starts at p = 0.84
    expect(computeCoinCellMicroscopeBlend(0.84).matrixEnv.alpha).toBe(0);
  });

  it('keeps calibrated nav jumps crisp (opacity=1) and isolates inactive shared-stage HUDs', () => {
    for (const t of [0.12, 0.25, 0.5, 0.75, 0.88]) {
      const env = computeActiveHoldTextEnvelope(t);
      expect(env.alpha).toBe(1);
      expect(env.inP).toBe(1);
      expect(env.outP).toBe(0);
    }
    expect(computeActiveHoldTextEnvelope(0.04).alpha).toBe(0);
    expect(computeActiveHoldTextEnvelope(0.96).alpha).toBe(0);

    const timeline = new RelayTimeline(RELAY_SCENE_REGISTRY);
    timeline.setMeasuredRects(createCanonicalRects(), VH);
    const palette = createThemePalette(true);
    const hud = makeMockHudBindings();

    const evalAllHudsAtY = (y: number) => {
      const snap = timeline.evaluate(y);
      for (let idx = 0; idx < RELAY_SCENE_REGISTRY.length; idx += 1) {
        const plugin = RELAY_SCENE_REGISTRY[idx];
        plugin.updateHud?.(
          {
            w: 1440,
            h: VH,
            dt: 0.016,
            timeSec: 0,
            fanTime: 0,
            px: 0,
            py: 0,
            palette,
            lang: 'zh',
            reducedMotion: false,
            suppressTransients: false,
            scene: snap.byId[plugin.id],
            prevScene: idx > 0 ? snap.byId[RELAY_SCENE_REGISTRY[idx - 1].id] : null,
            nextScene:
              idx + 1 < RELAY_SCENE_REGISTRY.length
                ? snap.byId[RELAY_SCENE_REGISTRY[idx + 1].id]
                : null,
            timeline: snap,
          },
          hud,
          true,
        );
      }
    };

    // 0. At scrollY = 0: Hero personal copy is interactive & visible; 4K 1440p top-nav stays on 'order-hero'
    evalAllHudsAtY(0);
    expect(hud.heroCopy!.style.opacity).toBe('1');
    expect(hud.heroCopy!.style.pointerEvents).toBe('auto');
    expect(hud.heroCopy!.style.visibility).toBe('');
    expect(hud.heroCopy!.inert).toBe(false);

    const timeline4k = new RelayTimeline(RELAY_SCENE_REGISTRY);
    const rects4k: MeasuredTrackRect[] = [
      { id: 'hero-orbit', top: 0, height: 500 },
      { id: 'coin-cell-dft', top: 500, height: 2500 },
      { id: 'agent-audit', top: 3000, height: 1700 },
      { id: 'pc-assembly', top: 4700, height: 1440 + 1800 },
      { id: 'outro-settle', top: 7940, height: 1200 },
    ];
    timeline4k.setMeasuredRects(rects4k, 1440);
    const navTops4k = [
      { id: 'order-hero', top: 0 },
      { id: 'order-dft', top: 500 },
      { id: 'order-profile', top: 7940 },
    ];
    expect(resolveTopNavActiveSectionId(0, 1440, timeline4k.evaluate(0), navTops4k)).toBe('order-hero');
    expect(resolveTopNavActiveSectionId(600, 1440, timeline4k.evaluate(600), navTops4k)).toBe('order-dft');
    expect(resolveTopNavActiveSectionId(7600, 1440, timeline4k.evaluate(7600), navTops4k)).toBe('order-profile');

    // 1. Default jump to 01-A (coin-cell-dft defaultJumpProgress = 0.28)
    evalAllHudsAtY(timeline.getSceneJumpY('coin-cell-dft')!);
    expect(hud.heroCopy!.style.visibility).toBe('hidden');
    expect(hud.heroCopy!.style.pointerEvents).toBe('none');
    expect(hud.heroCopy!.inert).toBe(true);
    expect(hud.dftAct2!.style.opacity).toBe('1');
    expect(hud.dftAct2!.style.transform).toBe('none');
    expect(hud.dftAct2!.style.filter).toBe('none');
    expect(hud.dftAct2!.style.pointerEvents).toBe('auto');
    expect(hud.dftMatrix!.style.visibility).toBe('hidden');
    expect(hud.dftMatrix!.style.pointerEvents).toBe('none');
    expect(hud.agentHud!.style.visibility).toBe('hidden');
    expect(hud.agentHud!.inert).toBe(true);
    expect(hud.hwHud!.style.visibility).toBe('hidden');
    expect(hud.hwHud!.inert).toBe(true);

    // 2. CommandPalette jump to 01-B (coin-cell-dft @ 0.68)
    evalAllHudsAtY(timeline.getSceneJumpY('coin-cell-dft', 0.68)!);
    expect(hud.dftMatrix!.style.opacity).toBe('1');
    expect(hud.dftMatrix!.style.transform).toBe('none');
    expect(hud.dftMatrix!.style.filter).toBe('none');
    expect(hud.dftSchematic!.style.opacity).toBe('1');
    expect(hud.dftAct2!.style.visibility).toBe('hidden');
    expect(hud.agentHud!.style.visibility).toBe('hidden');
    expect(hud.hwHud!.style.visibility).toBe('hidden');

    // 2b. Pure Exit -> Morph -> Enter corridor (01 -> 02): ZERO overlapping DOM HUDs!
    const dftTr = timeline.getTrackMetric('coin-cell-dft')!;
    for (const frac of [0.1, 0.5, 0.9]) {
      const corridorP = (1 - 0.16) + 0.16 * frac;
      evalAllHudsAtY(dftTr.startY + (dftTr.endY - dftTr.startY) * corridorP);
      expect(hud.dftMatrix!.style.visibility).toBe('hidden');
      expect(hud.dftMatrix!.style.pointerEvents).toBe('none');
      expect(hud.dftSchematic!.style.visibility).toBe('hidden');
      expect(hud.agentHud!.style.visibility).toBe('hidden');
      expect(hud.agentTelemetry!.style.visibility).toBe('hidden');
      expect(hud.hwHud!.style.visibility).toBe('hidden');
      expect(hud.hwCaption!.style.visibility).toBe('hidden');
    }

    // 3. Default jump to 02 (agent-audit defaultJumpProgress = 0.42)
    evalAllHudsAtY(timeline.getSceneJumpY('agent-audit')!);
    expect(hud.agentHud!.style.opacity).toBe('1');
    expect(hud.agentHud!.style.transform).toBe('none');
    expect(hud.agentHud!.style.filter).toBe('none');
    expect(hud.agentTelemetry!.style.opacity).toBe('1');
    expect(hud.dftAct2!.style.visibility).toBe('hidden');
    expect(hud.dftMatrix!.style.visibility).toBe('hidden');
    expect(hud.hwHud!.style.visibility).toBe('hidden');

    // 3b. Pure Exit -> Morph -> Enter corridor (02 -> 03): ZERO overlapping DOM HUDs!
    const agentTr = timeline.getTrackMetric('agent-audit')!;
    for (const frac of [0.1, 0.5, 0.9]) {
      const corridorP = (1 - 0.24) + 0.24 * frac;
      evalAllHudsAtY(agentTr.startY + (agentTr.endY - agentTr.startY) * corridorP);
      expect(hud.dftMatrix!.style.visibility).toBe('hidden');
      expect(hud.agentHud!.style.visibility).toBe('hidden');
      expect(hud.agentHud!.style.pointerEvents).toBe('none');
      expect(hud.agentTelemetry!.style.visibility).toBe('hidden');
      expect(hud.hwHud!.style.visibility).toBe('hidden');
      expect(hud.hwCaption!.style.visibility).toBe('hidden');
    }

    // 4. Default jump to 03 (pc-assembly defaultJumpProgress = 0.17)
    evalAllHudsAtY(timeline.getSceneJumpY('pc-assembly')!);
    expect(hud.hwHud!.style.opacity).toBe('1');
    expect(hud.hwHud!.style.transform).toBe('none');
    expect(hud.hwHud!.style.filter).toBe('none');
    expect(hud.hwCaption!.style.opacity).toBe('1');
    expect(hud.dftAct2!.style.visibility).toBe('hidden');
    expect(hud.dftMatrix!.style.visibility).toBe('hidden');
    expect(hud.agentHud!.style.visibility).toBe('hidden');

    // 5. Before shared sticky stage unpins into #order-profile (pc-assembly @ 0.96), hwHud is cleanly hidden
    evalAllHudsAtY(timeline.getSceneJumpY('pc-assembly', 0.96)!);
    expect(hud.hwHud!.style.visibility).toBe('hidden');
    expect(hud.hwHud!.style.pointerEvents).toBe('none');
    expect(hud.hwHud!.inert).toBe(true);
    expect(hud.hwCaption!.style.visibility).toBe('hidden');
    expect(hud.hwCaption!.style.pointerEvents).toBe('none');

    // Continuous monotonic PC turntable motion (~±20°) inside Active Hold
    let prevYaw = computePcTurntableYaw(0.12);
    for (const t of [0.25, 0.4, 0.55, 0.7, 0.88]) {
      const nextYaw = computePcTurntableYaw(t);
      expect(nextYaw).toBeGreaterThan(prevYaw);
      prevYaw = nextYaw;
    }
    expect(computePcTurntableYaw(1) - computePcTurntableYaw(0)).toBeCloseTo(0.7, 4);
  });
});
