import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SCROLL_LAMBDA,
  MAX_CANVAS_PIXELS,
  MAX_DELTA_TIME_SEC,
  RelayDampingController,
  computeBudgetedDpr,
  stepExponentialDamping,
} from '../src/engine/core/RelayDirector';
import {
  RelayTimeline,
  computeTrackMetrics,
  evaluateTimelineMetrics,
} from '../src/engine/core/timeline';
import type { MeasuredTrackRect, SceneTrackConfig } from '../src/engine/core/types';
import { RELAY_SCENE_REGISTRY } from '../src/engine/registry';

const VH = 900;

/**
 * Mirrors the exact real DOM layout of the 5 production `[data-relay-scene]` tracks
 * on a 1440x900 desktop viewport.
 */
function createCanonicalRects(vh = VH): MeasuredTrackRect[] {
  const heroH = vh; // 100vh
  const dftH = Math.round(vh * 4.2); // 420vh
  const agentH = Math.round(vh * 3.1); // 310vh
  const hwH = Math.round(vh * 4.6); // 460vh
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

    // Verify exact single-owner handoff at zero-gap boundaries (zero 1-frame empty seam!)
    const dftStart = timeline.getTrackMetric('coin-cell-dft')!.startY;
    const atHeroDftSeam = timeline.evaluate(dftStart);
    expect(atHeroDftSeam.byId['hero-orbit'].transitionAlpha).toBe(0);
    expect(atHeroDftSeam.byId['coin-cell-dft'].transitionAlpha).toBe(1);
    expect(atHeroDftSeam.byId['coin-cell-dft'].incomingProgress).toBe(1);
    expect(atHeroDftSeam.byId['coin-cell-dft'].localProgress).toBe(0);

    const outroStart = timeline.getTrackMetric('outro-settle')!.startY;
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
      250,
      900,
      1800,
      3780,
      4230,
      4680,
      5900,
      6570,
      7020,
      7470,
      9600,
      10710,
      11050,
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
    expect(landedSnap.byId['pc-assembly'].localProgress).toBeCloseTo(0.16, 4);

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

  it('preserves native 4K (2560x1440@1.5) DPR while bounding extreme pixel budgets and declarative rulerIndex order', () => {
    // 2560x1440 at DPR 1.5 = 3840x2160 native 4K (8.29MP) -> MUST preserve exact 1.5 DPR for crisp lines & text
    expect(computeBudgetedDpr(2560, 1440, 1.5)).toBe(1.5);

    // 2560x1440 at DPR 2 = 14.7MP -> automatically downscales DPR so w*h*dpr^2 <= MAX_CANVAS_PIXELS
    const dprQhd2x = computeBudgetedDpr(2560, 1440, 2);
    expect(2560 * 1440 * dprQhd2x * dprQhd2x).toBeLessThanOrEqual(MAX_CANVAS_PIXELS + 1);
    expect(dprQhd2x).toBeGreaterThanOrEqual(1.5);

    // 1440x900 at DPR 2 = 5.18MP -> preserves crisp full 2.0x DPR under 8.5MP budget
    expect(computeBudgetedDpr(1440, 900, 2)).toBe(2);

    // 390x844 mobile at DPR 3 -> capped to 2
    expect(computeBudgetedDpr(390, 844, 3)).toBe(2);

    // Declarative rulerIndex mapping covers stages 0..3 cleanly
    const rulerIndices = RELAY_SCENE_REGISTRY.map((p) => p.rulerIndex).filter(
      (n): n is number => typeof n === 'number',
    );
    expect(rulerIndices).toEqual([0, 1, 2, 3]);
  });
});
