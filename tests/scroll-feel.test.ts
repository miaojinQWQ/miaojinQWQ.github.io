import { describe, expect, it } from 'vitest';
import {
  BEAT_DWELL_SEC,
  StageMotion,
  computeFreeWheelLambda,
  evaluateClip,
  isDiscreteMouseWheel,
  stepCriticalSpring,
} from '../src/engine/core/scroll-feel';
import {
  MOBILE_PACING_SCALE,
  createPacingCurve,
  getPacingDistancePx,
} from '../src/engine/core/scroll-pacing';
import { PageScroll } from '../src/engine/core/page-scroll';
import { RelayTimeline } from '../src/engine/core/timeline';
import type { MeasuredTrackRect } from '../src/engine/core/types';
import { RELAY_SCENE_REGISTRY } from '../src/engine/registry';

const VH = 900;
const NAV = 56;
const FRAME = 1000 / 60;
const paced = RELAY_SCENE_REGISTRY.filter((scene) => scene.pacing);

function createTimeline(scale = 1): RelayTimeline {
  let top = 0;
  const rects: MeasuredTrackRect[] = paced.map((scene) => {
    const travel = getPacingDistancePx(scene.pacing!) * scale;
    const height = scene.trackMode === 'sticky' ? travel + VH : travel;
    const rect = { id: scene.id, top, height };
    top += height;
    return rect;
  });
  rects.push({ id: 'outro-settle', top, height: 1200 });
  const timeline = new RelayTimeline(RELAY_SCENE_REGISTRY);
  timeline.setMeasuredRects(rects, VH);
  return timeline;
}

/** Index of the stop after the last picture: the page below */
const EXIT = createTimeline().getStageGeometry().beats.length;

/** A page with a browser-like scroll position: unprevented wheel deltas scroll it. */
class FakePage {
  public readonly motion: StageMotion;
  public readonly stops: number[];
  public readonly visited: number[] = [];
  public t = 0;

  constructor(startStop = 0) {
    const timeline = createTimeline();
    const geometry = timeline.getStageGeometry();
    const stage = { beats: geometry.beats, exitY: geometry.exitY! - NAV };
    this.stops = [...stage.beats.map((b) => b.rest), stage.exitY];
    this.motion = new StageMotion(0, () => stage);
    this.motion.syncImmediate(this.stops[startStop]);
    this.visited.push(startStop);
  }

  public get y(): number {
    return this.motion.smoothScrollY;
  }

  /** Index of the picture being shown, or -1 in between */
  public get stop(): number {
    return this.stops.findIndex((s) => Math.abs(s - this.y) < 1);
  }

  public frame(delta = 0): void {
    this.t += FRAME;
    if (delta !== 0 && !this.motion.wheel(delta, this.t)) {
      this.motion.setTargetScrollY(Math.max(0, this.motion.targetScrollY + delta));
    }
    this.motion.step(FRAME / 1000);
    if (this.stop >= 0 && this.visited[this.visited.length - 1] !== this.stop) {
      this.visited.push(this.stop);
    }
  }

  public wait(ms: number): void {
    for (let i = 0; i < ms / FRAME; i += 1) this.frame();
  }

  /** macOS-style swipe: quick ramp to `peak` px/event, then ~1.5s of decaying momentum. */
  public swipe(peak: number, options: { stopAfterMs?: number; jitter?: boolean } = {}): void {
    const sign = Math.sign(peak);
    const top = Math.abs(peak);
    const deltas = [0.15, 0.4, 0.7, 0.9, 1, 1].map((k) => k * top);
    for (let ms = 0; ; ms += FRAME) {
      const d = top * Math.exp(-ms / 325);
      if (d < 1) break;
      deltas.push(d);
    }
    const limit = options.stopAfterMs ? options.stopAfterMs / FRAME : deltas.length;
    for (let i = 0; i < Math.min(limit, deltas.length); i += 1) {
      const wobble = options.jitter ? 1 + 0.25 * Math.sin(i * 2.4) : 1;
      this.frame(sign * Math.max(1, Math.round(deltas[i] * wobble)));
    }
  }
}

describe('Scroll pacing', () => {
  it('passes through every knot, never runs backwards, and inverts cleanly', () => {
    for (const scene of paced) {
      const total = getPacingDistancePx(scene.pacing!);
      const curve = createPacingCurve(scene.pacing!);
      for (const [px, p] of scene.pacing!.knots) {
        expect(curve.toProgress(px / total)).toBeCloseTo(p, 6);
      }
      let prev = 0;
      for (let i = 1; i <= 2000; i += 1) {
        const p = curve.toProgress(i / 2000);
        expect(p).toBeGreaterThanOrEqual(prev - 1e-12);
        expect(p).toBeLessThanOrEqual(1);
        prev = p;
      }
      for (const p of [0.1, 0.33, 0.5, 0.76, 0.95]) {
        expect(curve.toProgress(curve.toRaw(p))).toBeCloseTo(p, 6);
      }
    }
  });

  it('spaces the pictures evenly, on desktop and on phones', () => {
    for (const scale of [1, MOBILE_PACING_SCALE]) {
      const { beats } = createTimeline(scale).getStageGeometry();
      expect(beats).toHaveLength(13);
      for (let i = 1; i < beats.length; i += 1) {
        const travel = beats[i].rest - beats[i - 1].rest;
        expect(travel).toBeGreaterThan(250);
        expect(travel).toBeLessThanOrEqual(660);
      }
    }
  });

  it('lands nav jumps on a picture', () => {
    const timeline = createTimeline();
    const { beats } = timeline.getStageGeometry();
    const jumps = paced.map((scene) => timeline.getSceneJumpY(scene.id)!);
    jumps.push(timeline.getSceneJumpY('coin-cell-dft', 0.68)!); // command palette
    for (const y of jumps) {
      expect(beats.some((b) => y >= b.lo - 1 && y <= b.hi + 1)).toBe(true);
    }
  });
});

describe('Trackpad snapping', () => {
  it('moves exactly one picture per swipe, from the lightest to the hardest', () => {
    for (const peak of [6, 20, 60, 150, 400]) {
      for (const jitter of [false, true]) {
        const page = new FakePage(1);
        page.swipe(peak, { jitter });
        page.wait(1500);
        expect(page.stop, `down, peak ${peak}, jitter ${jitter}`).toBe(2);
        page.swipe(-peak, { jitter });
        page.wait(1500);
        expect(page.stop, `up, peak ${peak}, jitter ${jitter}`).toBe(1);
      }
    }
  });

  it('cannot be flung out of the stage from any picture before the last', () => {
    for (let i = 0; i < EXIT - 1; i += 1) {
      const page = new FakePage(i);
      page.swipe(500);
      page.wait(2200);
      expect(page.stop).toBe(i + 1);
    }
  });

  it('takes one more swipe to leave the stage, landing on the next section', () => {
    const page = new FakePage(EXIT - 1);
    page.swipe(400);
    page.wait(1500);
    expect(page.stop).toBe(EXIT);
    page.swipe(40); // the page below scrolls freely again
    page.wait(500);
    expect(page.y).toBeGreaterThan(page.stops[EXIT] + 300);
  });

  it('answers a second swipe made while momentum is still running', () => {
    const page = new FakePage(1);
    page.swipe(80, { stopAfterMs: 1100 });
    page.swipe(80);
    page.wait(1500);
    expect(page.stop).toBe(3);
  });

  it('shows every picture in turn when swiping impatiently', () => {
    const page = new FakePage(0);
    for (let i = 0; i < 6; i += 1) page.swipe(120, { stopAfterMs: 450 });
    page.wait(2500);
    expect(page.stop).toBeGreaterThanOrEqual(3);
    expect(page.stop).toBeLessThan(8);
    expect(page.visited).toEqual(Array.from({ length: page.stop + 1 }, (_, i) => i));
  });

  it('turns around at once when the hand changes its mind', () => {
    const page = new FakePage(2);
    page.swipe(80, { stopAfterMs: 300 });
    expect(page.stop).toBe(-1);
    page.swipe(-80);
    page.wait(1500);
    expect(page.stop).toBe(2);
  });

  it('is not fooled by events that arrive in clumps', () => {
    for (const peak of [40, 150, 300]) {
      for (const pattern of [[2, 2, 28], [1, 31], [4, 12, 20], [16, 1, 30]]) {
        const page = new FakePage(1);
        let sent = 0;
        let ms = 0;
        for (let i = 0; ; i += 1) {
          const k = i < 6 ? [0.15, 0.4, 0.7, 0.9, 1, 1][i] : Math.exp(-(i - 6) * 0.036);
          if (peak * k < 1) break;
          sent += pattern[i % pattern.length];
          page.motion.wheel(Math.round(peak * k), page.t + sent);
          for (; ms + FRAME <= sent; ms += FRAME) page.motion.step(FRAME / 1000);
        }
        for (let i = 0; i < 90; i += 1) page.motion.step(FRAME / 1000);
        expect(page.stop, `peak ${peak}, gaps ${pattern}`).toBe(2);
      }
    }
  });

  it('does not mistake a frozen page for a second swipe', () => {
    for (const freezeAtMs of [150, 400, 700]) {
      const page = new FakePage(1);
      page.swipe(150, { stopAfterMs: freezeAtMs });
      // 500ms freeze: the momentum in between arrives as one big merged event
      page.t += 500;
      page.motion.wheel(1200, page.t, true);
      page.motion.step(0.5);
      for (let d = 30; d >= 1; d *= 0.95) page.frame(Math.round(d));
      page.wait(1500);
      expect(page.stop, `frozen at ${freezeAtMs}ms`).toBe(2);
    }
  });

  it('starts moving within 100ms of a light swipe', () => {
    const page = new FakePage(1);
    page.swipe(12, { stopAfterMs: 100 });
    expect(page.y - page.stops[1]).toBeGreaterThan(20);
  });

  it('lets an accidental nudge fall back into place', () => {
    const page = new FakePage(3);
    for (let i = 0; i < 4; i += 1) page.frame(3);
    page.wait(1000);
    expect(page.stop).toBe(3);
  });

  it('lets discrete notched mouse wheels scroll steplessly along the C¹ spline while trackpads stay snapped', () => {
    // Classifier distinguishes mechanical mouse wheels from continuous trackpad streams
    expect(isDiscreteMouseWheel(100, 100)).toBe(true);
    expect(isDiscreteMouseWheel(-120, 80)).toBe(true);
    expect(isDiscreteMouseWheel(48, 120, { deltaMode: 1 })).toBe(true);
    expect(isDiscreteMouseWheel(100, 16)).toBe(false);
    expect(isDiscreteMouseWheel(100, 120, { deltaX: 4 })).toBe(false);
    expect(isDiscreteMouseWheel(24, 120)).toBe(false);

    // Smooth C¹ adaptive damping bounds (11.5 -> 26.0)
    expect(computeFreeWheelLambda(0)).toBe(11.5);
    expect(computeFreeWheelLambda(420)).toBe(26.0);

    // Mouse wheel scrolls freely, can pause mid-transition without snap-back
    const page = new FakePage(0);
    const taken = page.motion.wheel(100, 100);
    expect(taken).toBe(false);
    expect(page.motion.freeWheel).toBe(true);
    page.motion.setTargetScrollY(150);
    page.wait(400);
    page.motion.release();
    page.wait(600);
    expect(page.y).toBeCloseTo(150, 0);
    expect(page.stop).toBe(-1); // freely parked between beat 0 and beat 1

    // Scrolling UP from below the stage with a mouse wheel glides past beat 13 without catching
    const fromBelow = new FakePage(EXIT);
    fromBelow.motion.syncImmediate(fromBelow.stops[EXIT] + 500);
    fromBelow.motion.setTargetScrollY(fromBelow.stops[EXIT] + 500);
    fromBelow.motion.wheel(-100, 100);
    fromBelow.motion.setTargetScrollY(fromBelow.stops[EXIT - 2]);
    fromBelow.wait(800);
    expect(fromBelow.y).toBeCloseTo(fromBelow.stops[EXIT - 2], 0);

    // Switching back to keyboard or trackpad immediately re-engages 13-beat snapping
    expect(page.motion.key(1)).toBe(true);
    expect(page.motion.freeWheel).toBe(false);
    page.wait(1500);
    expect(page.stop).toBe(1);
  });
});

describe('Entering, touch, keyboard and direct jumps', () => {
  it('catches momentum coming up from the page below at the last picture', () => {
    const page = new FakePage(EXIT);
    page.motion.syncImmediate(page.stops[EXIT] + 800);
    page.motion.setTargetScrollY(page.stops[EXIT] + 800);
    page.swipe(-150);
    expect(page.y).toBeGreaterThanOrEqual(page.stops[EXIT - 1] - 1);
    page.motion.release();
    page.wait(1500);
    expect(page.stop).toBe(EXIT - 1);
  });

  it('lets a jump to the top through, even straight after a swipe', () => {
    const page = new FakePage(EXIT - 1);
    page.motion.setTargetScrollY(0);
    page.wait(600);
    page.motion.release();
    page.wait(1200);
    expect(page.stop).toBe(0);
  });

  it('asks for the last picture even when it is already showing', () => {
    const page = new FakePage(EXIT);
    page.motion.setTargetScrollY(page.stops[EXIT] + 800);
    page.wait(600);
    page.motion.setTargetScrollY(page.stops[5]); // momentum ran far into the stage
    page.wait(1500);
    expect(page.stop).toBe(EXIT - 1);
    page.motion.release();
    expect(page.motion.targetScrollY).toBe(page.stops[EXIT - 1]);
  });

  it('follows the finger 1:1, then flicks at most one picture', () => {
    const page = new FakePage(2);
    expect(page.motion.beginDrag(1)).toBe(true);
    page.motion.moveDrag(120);
    page.wait(300);
    expect(page.y).toBeCloseTo(page.stops[2] + 120, 0);
    page.motion.moveDrag(5000);
    page.motion.endDrag(9000);
    page.wait(1500);
    expect(page.stop).toBe(3);
  });

  it('returns a short slow drag, and completes a longer one', () => {
    const short = new FakePage(2);
    short.motion.beginDrag(1);
    short.motion.moveDrag(40);
    short.motion.endDrag(0);
    short.wait(1200);
    expect(short.stop).toBe(2);

    const long = new FakePage(2);
    long.motion.beginDrag(1);
    long.motion.moveDrag(180);
    long.motion.endDrag(0);
    long.wait(1500);
    expect(long.stop).toBe(3);
  });

  it('moves one picture per key press and leaves the edges to the browser', () => {
    const page = new FakePage(0);
    expect(page.motion.key(-1)).toBe(false);
    expect(page.motion.key(1)).toBe(true);
    page.wait(1500);
    expect(page.stop).toBe(1);
    const below = new FakePage(EXIT);
    expect(below.motion.key(1)).toBe(false);
  });

  it('never fights nav jumps, and tidies up after the scrollbar', () => {
    const page = new FakePage(1);
    page.motion.navBoost = true;
    expect(page.motion.wheel(100, 0)).toBe(false);
    page.motion.navBoost = false;

    page.motion.directJump = true;
    page.motion.setTargetScrollY(page.stops[4] + 120);
    page.wait(500);
    page.motion.release();
    page.wait(1500);
    expect(page.stop).toBe(4);
  });
});

describe('Motion curves', () => {
  it('never overshoots and arrives at rest for every launch speed', () => {
    for (const feel of ['settle', 'dive', 'steady'] as const) {
      for (const launch of [0, 0.35, 0.9, 1.8]) {
        let prev = 0;
        for (let i = 1; i <= 200; i += 1) {
          const { s } = evaluateClip(feel, launch, i / 200);
          expect(s).toBeGreaterThanOrEqual(prev - 1e-9);
          expect(s).toBeLessThanOrEqual(1 + 1e-9);
          // Reported speed matches actual movement, so passages can take over from each other
          const mid = evaluateClip(feel, launch, (i - 0.5) / 200).ds;
          expect((s - prev) * 200).toBeCloseTo(mid, 1);
          prev = s;
        }
        expect(prev).toBeCloseTo(1, 9);
        expect(evaluateClip(feel, launch, 1).ds).toBeCloseTo(0, 9);
      }
    }
    expect(BEAT_DWELL_SEC).toBeLessThan(0.5);
  });

  it('gives every passage its own unhurried time, less when hurried or rewinding', () => {
    const time = (start: number, dir: number, hurry = false) => {
      const page = new FakePage(start);
      page.wait(400);
      page.motion.key(dir);
      let frames = 0;
      while (page.stop !== start + dir && frames < 300) {
        page.frame();
        frames += 1;
        if (hurry && frames === 40) page.motion.key(dir);
      }
      return (frames * FRAME) / 1000;
    };
    const { beats } = createTimeline().getStageGeometry();
    for (let i = 1; i < beats.length; i += 1) {
      const { sec } = beats[i].enter!;
      expect(sec).toBeGreaterThanOrEqual(0.9);
      expect(sec).toBeLessThanOrEqual(1.8);
      expect(Math.abs(time(i - 1, 1) - sec)).toBeLessThan(0.12);
      expect(time(i, -1)).toBeLessThan(sec * 0.9);
      expect(time(i - 1, 1, true)).toBeLessThan(sec);
    }
  });

  it('follows identically at 30 and 120 fps', () => {
    const run = (fps: number) => {
      let s = { y: 0, v: 0 };
      for (let i = 0; i < fps / 2; i += 1) s = stepCriticalSpring(s.y, s.v, 500, 9, 1 / fps);
      return s.y;
    };
    expect(run(30)).toBeCloseTo(run(120), 6);
  });
});

describe('Page scroll written by the story', () => {
  /** A phone: scrollTo() shows up in scrollY only `lag` ms later. */
  function createPage(lag: number) {
    let y = 0;
    let now = 0;
    const pending: { at: number; y: number }[] = [];
    const page = new PageScroll({
      read: () => y,
      write: (next) => pending.push({ at: now + lag, y: next }),
    });
    const advance = () => {
      now += FRAME;
      while (pending.length > 0 && pending[0].at <= now) y = pending.shift()!.y;
    };
    return { page, advance, read: () => y, now: () => now, moveTo: (v: number) => (y = v) };
  }

  it('recognises late reports of its own positions', () => {
    for (const lag of [0, 40, 120, 250]) {
      const phone = createPage(lag);
      for (let i = 1; i <= 40; i += 1) {
        phone.page.write(i * 15, phone.now());
        phone.advance();
        expect(phone.page.isEcho(phone.read())).toBe(true);
        expect(phone.page.y).toBe(i * 15);
      }
      for (let i = 0; i < 40; i += 1) {
        phone.page.settle(phone.now(), 3);
        expect(phone.page.y).toBe(600);
        phone.advance();
      }
      expect(phone.page.isHolding).toBe(false);
    }
  });

  it('tells the user moving the page apart from its own echo', () => {
    const phone = createPage(0);
    for (let i = 1; i <= 10; i += 1) {
      phone.page.write(i * 15, phone.now());
      phone.advance();
    }
    expect(phone.page.isEcho(155)).toBe(false);
    phone.moveTo(900);
    phone.page.release();
    expect(phone.page.y).toBe(900);
  });
});
