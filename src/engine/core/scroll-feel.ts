import type { Passage, PassageFeel, StageBeat } from './scroll-pacing';
import { STREAM_GAP_MS, WheelIntent } from './wheel-intent';

export const MAX_DELTA_TIME_SEC = 0.05;
export const POINTER_LAMBDA = 7.2;

/** Crisp-Cream continuous C¹ desktop damping (11.5 -> 26.0) for stepless mouse-wheel scrolling */
export const DESKTOP_FREE_LAMBDA_MIN = 11.5;
export const DESKTOP_FREE_LAMBDA_MAX = 26.0;
export const ADAPTIVE_DELTA_LOW_PX = 64;
export const ADAPTIVE_DELTA_HIGH_PX = 420;

export interface WheelInputMeta {
  deltaMode?: number;
  deltaX?: number;
}

/** Smooth C¹ desktop adaptive damping (11.5 -> 26.0) used in stepless mouse-wheel mode. */
export function computeFreeWheelLambda(deltaPx: number): number {
  const u = clamp(
    (Math.abs(deltaPx) - ADAPTIVE_DELTA_LOW_PX) /
      (ADAPTIVE_DELTA_HIGH_PX - ADAPTIVE_DELTA_LOW_PX),
    0,
    1,
  );
  const s = u * u * (3 - 2 * u);
  return DESKTOP_FREE_LAMBDA_MIN + (DESKTOP_FREE_LAMBDA_MAX - DESKTOP_FREE_LAMBDA_MIN) * s;
}

/**
 * Distinguishes discrete notched desktop mouse wheels from continuous trackpad streams:
 * - Non-pixel deltaMode (LINE / PAGE) is always a mouse wheel.
 * - Pure-vertical pixel ticks (>= 80px, standard mechanical step multiples: 100 / 120 / 125)
 *   separated by >= 42ms (trackpad streams fire every 8-32ms with continuous magnitudes).
 */
export function isDiscreteMouseWheel(
  deltaY: number,
  gapMs: number,
  meta?: WheelInputMeta,
): boolean {
  const mode = meta?.deltaMode ?? 0;
  if (mode !== 0) return true;
  if (Math.abs(meta?.deltaX ?? 0) > 0.5) return false;
  const absY = Math.abs(deltaY);
  if (absY < 80 || gapMs < 42) return false;
  return absY % 100 === 0 || absY % 120 === 0 || absY % 125 === 0;
}

/**
 * Critically damped spring stiffness (rad/s) for ordinary scrolling and finger drags: the
 * picture trails the hand by `2 / omega` seconds (~55ms with a mouse, ~36ms on touch).
 */
export const FOLLOW_OMEGA = 36;
export const COARSE_FOLLOW_OMEGA = 56;

/** Wheel travel that commits to the next picture; anything less falls back into place */
export const WHEEL_COMMIT_PX = 24;
/** Share of the way to the next picture that commits a slow finger drag */
export const DRAG_COMMIT_RATIO = 0.18;
/** Lift-off speed (px/s) that commits a finger drag regardless of distance */
export const FLICK_SPEED = 250;
/** Quiet time after which an uncommitted wheel nudge falls back */
const NUDGE_RELEASE_SEC = 0.14;
/** A picture stays at least this long before a hand that never let go moves on to the next */
export const BEAT_DWELL_SEC = 0.3;
/** From this point on, deliberate follow-up pushes are queued and played cleanly in sequence */
const QUEUE_FROM = 0.2;
/** Maximum queued extra beats when swiping or tapping keys rapidly */
const MAX_QUEUED_STEPS = 4;
/** Tiered fast-through speed multiplier by queued depth (0 = 1.0x full unhurried original speed) */
function getHurryRate(queuedDepth: number): number {
  if (queuedDepth >= 3) return 2.9;
  if (queuedDepth === 2) return 2.3;
  if (queuedDepth === 1) return 1.7;
  return 1;
}
/** Pictures seen before come back a little quicker */
const REWIND_RATIO = 0.8;
/** Leaving the stage for the page below */
const EXIT_PASSAGE: Passage = { sec: 1, feel: 'settle' };

/**
 * Speed over a passage: ramps from the launch speed to cruising by `cruiseFrom`, holds until
 * `cruiseTo`, then slows down to rest. `launch` is how fast it starts after a gentle and after
 * a hard swipe (1 = average speed): every passage answers the hand at once, yet even the
 * hardest swipe cannot flatten a dive.
 */
const FEELS: Record<
  PassageFeel,
  { cruiseFrom: number; cruiseTo: number; launch: readonly [number, number] }
> = {
  settle: { cruiseFrom: 0.14, cruiseTo: 0.26, launch: [0.9, 1.6] },
  dive: { cruiseFrom: 0.42, cruiseTo: 0.52, launch: [0.35, 0.7] },
  steady: { cruiseFrom: 0.16, cruiseTo: 0.6, launch: [0.6, 1.1] },
};
/** What is already moving on screen may carry over at up to this speed */
const MAX_LAUNCH = 1.8;

export interface StageGeometry {
  beats: readonly StageBeat[];
  /** Scroll position of the first screen after the stage, or null if nothing follows it */
  exitY: number | null;
}

interface Clip {
  from: number;
  to: number;
  feel: PassageFeel;
  /** Launch speed relative to the clip's average speed */
  launch: number;
  duration: number;
  t: number;
  rate: number;
}

const EMPTY_STAGE: StageGeometry = { beats: [], exitY: null };

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

/** Frame-rate independent exponential damping with a strict dt guard. */
export function stepExponentialDamping(
  current: number,
  target: number,
  lambda: number,
  rawDtSec: number,
): number {
  const dt = clamp(rawDtSec, 0.0001, MAX_DELTA_TIME_SEC);
  return current + (target - current) * (1 - Math.exp(-lambda * dt));
}

/** Exact critically damped spring step: stable at any dt, keeps velocity across re-targets. */
export function stepCriticalSpring(
  y: number,
  v: number,
  goal: number,
  omega: number,
  dt: number,
): { y: number; v: number } {
  const x = y - goal;
  const c = v + omega * x;
  const decay = Math.exp(-omega * dt);
  return {
    y: goal + (x + c * dt) * decay,
    v: (v - omega * c * dt) * decay,
  };
}

/**
 * Position (0 to 1) and speed at time `u` (0 to 1) of a passage. Starts at `launch` times the
 * average speed, never overshoots, and arrives at rest.
 */
export function evaluateClip(
  feel: PassageFeel,
  launch: number,
  u: number,
): { s: number; ds: number } {
  const { cruiseFrom: a, cruiseTo: b } = FEELS[feel];
  // Whatever the launch covers, the cruise makes up for, so that the distance is always 1
  const cruise = (1 - (launch * a) / 2) / (a / 2 + (b - a) + (1 - b) / 2);
  // Integral of smoothstep from 0 to x
  const area = (x: number) => x * x * x - (x * x * x * x) / 2;
  const ramp = (x: number) => x * x * (3 - 2 * x);
  if (u < a) {
    const x = u / a;
    return {
      s: launch * u + (cruise - launch) * a * area(x),
      ds: launch + (cruise - launch) * ramp(x),
    };
  }
  const atCruise = ((launch + cruise) * a) / 2;
  if (u < b) return { s: atCruise + cruise * (u - a), ds: cruise };
  const x = Math.min(1, (u - b) / (1 - b));
  return {
    s: atCruise + cruise * (b - a) + cruise * (1 - b) * (x - area(x)),
    ds: cruise * (1 - ramp(x)),
  };
}

/**
 * Headless stage motion shared by RelayDirector and unit tests.
 *
 * Inside the pinned stage one gesture moves at most one picture. The hand is followed until
 * it commits, then the passage plays and the rest of the gesture, momentum included, is
 * absorbed. Outside the stage the browser scrolls normally and this class just follows.
 */
export class StageMotion {
  public targetScrollY: number;
  public smoothScrollY: number;
  public scrollVelocity = 0;
  public targetPx = 0;
  public targetPy = 0;
  public px = 0;
  public py = 0;
  public coarsePointer = false;
  /** Programmatic navigation in progress: follow it exactly */
  public navBoost = false;
  /** Scrollbar drags, Home/End, find-in-page: the user asked for a position, not a passage */
  public directJump = false;
  /** Latest wheel input was a discrete notched desktop mouse wheel -> stepless scrolling + C¹ pacing */
  public freeWheel = false;
  public suppressTransientFrames = 0;

  private readonly getStage: () => StageGeometry;
  private readonly intent = new WheelIntent();
  private clip: Clip | null = null;
  private queuedSteps = 0;
  /** The story has been in the page below and not yet come to rest on a picture again */
  private isBelowStage = false;
  private dwellSec = BEAT_DWELL_SEC;
  /** The current wheel stream belongs to the stage and must not scroll the page */
  private wheelCaptured = false;
  private nudge: { base: number; quietSec: number } | null = null;
  private drag: { base: number; lower: number; upper: number } | null = null;

  constructor(initialScrollY = 0, getStage: () => StageGeometry = () => EMPTY_STAGE) {
    this.targetScrollY = initialScrollY;
    this.smoothScrollY = initialScrollY;
    this.getStage = getStage;
  }

  /** While true, this class decides the page's scroll position rather than following it. */
  public get ownsPage(): boolean {
    return this.clip !== null || this.nudge !== null || this.drag !== null;
  }

  public setTargetScrollY(y: number): void {
    const { exitY } = this.getStage();
    if (exitY !== null && y > exitY + 1) this.isBelowStage = true;
    this.targetScrollY = y;
  }

  public setTargetPointer(nx: number, ny: number): void {
    this.targetPx = clamp(nx, -1, 1);
    this.targetPy = clamp(ny, -1, 1);
  }

  public syncImmediate(scrollY: number, clearTransients = false): void {
    this.cancel();
    this.freeWheel = false;
    this.targetScrollY = scrollY;
    this.smoothScrollY = scrollY;
    this.scrollVelocity = 0;
    this.isBelowStage = false;
    if (clearTransients) {
      this.suppressTransientFrames = 2;
    }
  }

  /** Hands the page back, e.g. to the scrollbar or a nav jump. */
  public cancel(): void {
    this.clip = null;
    this.nudge = null;
    this.drag = null;
    this.queuedSteps = 0;
  }

  public isSettled(): boolean {
    return !this.ownsPage && Math.abs(this.targetScrollY - this.smoothScrollY) < 0.5;
  }

  // --- Input. Each returns true when the browser must not scroll. ---

  /** Whether events arriving at `t` still belong to a swipe the stage has taken. */
  public isWheelHeld(t: number): boolean {
    return this.wheelCaptured && t - this.intent.lastT <= STREAM_GAP_MS;
  }

  private queueStep(dir: number): void {
    this.queuedSteps = clamp(this.queuedSteps + dir, -MAX_QUEUED_STEPS, MAX_QUEUED_STEPS);
  }

  public wheel(
    delta: number,
    t: number,
    stalled = false,
    meta?: WheelInputMeta,
  ): boolean {
    if (this.navBoost) return false;
    const gap = t - this.intent.lastT;
    // Plan B+: discrete mechanical mouse wheels scroll freely along the shared C¹ pacing spline
    if (!stalled && isDiscreteMouseWheel(delta, gap, meta)) {
      this.intent.lastT = t;
      this.cancel();
      this.wheelCaptured = false;
      this.freeWheel = true;
      return false;
    }

    this.freeWheel = false;
    const phase = this.intent.feed(delta, t, stalled);
    const dir = Math.sign(delta);
    if (phase === 'start') {
      this.wheelCaptured = this.clip !== null || this.canMove(dir);
    }
    if (!this.wheelCaptured) return false;

    if (this.clip) {
      const heading = Math.sign(this.clip.to - this.clip.from);
      if (phase === 'start' && dir !== heading) this.moveBy(dir);
      else if (phase === 'start' && this.clip.t / this.clip.duration >= QUEUE_FROM) {
        this.queueStep(dir);
      }
      return true;
    }

    // Momentum left over from the swipe that brought us here
    if (phase === 'coast' && !this.nudge) return true;
    if (phase === 'push' && !this.nudge && this.dwellSec < BEAT_DWELL_SEC) return true;
    if (!this.canMove(dir)) {
      // Still pushing past the last stop: let the page have it
      this.wheelCaptured = false;
      return false;
    }

    this.nudge ??= { base: this.targetScrollY, quietSec: 0 };
    this.nudge.quietSec = 0;
    this.targetScrollY += delta;
    if (Math.abs(this.targetScrollY - this.nudge.base) >= WHEEL_COMMIT_PX) {
      this.moveBy(dir, this.intent.speed * 1000);
    }
    return true;
  }

  /** One key press, one picture (re-engages 13-beat cinema snapping). */
  public key(dir: number, isRepeat = false): boolean {
    this.freeWheel = false;
    if (!this.canMove(dir)) return false;
    const busy = this.clip !== null || this.dwellSec < BEAT_DWELL_SEC;
    if (!busy || (!isRepeat && !this.isHeading(dir))) this.moveBy(dir);
    else if (!isRepeat && this.clip && this.clip.t / this.clip.duration >= QUEUE_FROM) {
      this.queueStep(dir);
    }
    return true;
  }

  /** `dir` is where the content is being pulled: +1 = finger moving up. */
  public beginDrag(dir: number): boolean {
    this.freeWheel = false;
    if (!this.canMove(dir)) return false;
    const y = this.smoothScrollY;
    const stops = this.getStops();
    // Grabbing mid-passage holds the picture right where it is
    this.cancel();
    this.targetScrollY = y;
    this.drag = {
      base: y,
      lower: this.findStop(stops, y, -1) ?? stops[0],
      upper: this.findStop(stops, y, 1) ?? stops[stops.length - 1],
    };
    return true;
  }

  public moveDrag(offset: number): void {
    if (!this.drag) return;
    this.targetScrollY = clamp(this.drag.base + offset, this.drag.lower, this.drag.upper);
  }

  public endDrag(velocity: number): void {
    const { drag } = this;
    if (!drag) return;
    this.drag = null;
    const moved = this.targetScrollY - drag.base;
    const heading = Math.abs(velocity) >= FLICK_SPEED ? Math.sign(velocity) : Math.sign(moved);
    const goal = heading > 0 ? drag.upper : drag.lower;
    const commits =
      Math.abs(velocity) >= FLICK_SPEED ||
      Math.abs(moved) >= Math.abs(goal - drag.base) * DRAG_COMMIT_RATIO;
    // Falling back from a drag that started mid-passage still has to end on a picture
    const back = this.nearestStop(drag.base);
    this.playTo(heading !== 0 && commits ? goal : back, velocity);
  }

  /**
   * Browser-driven scrolling has ended (scrollbar, or momentum arriving from below the
   * stage). If it stopped between two pictures, glide to the right one.
   */
  public release(): void {
    const stops = this.getStops();
    const y = this.targetScrollY;
    const { beats, exitY } = this.getStage();
    if (this.ownsPage || this.navBoost || this.freeWheel || stops.length === 0) return;
    if (y >= stops[stops.length - 1] - 1) return;
    const lastRest = beats[beats.length - 1].rest;
    const cameFromBelow = this.isHeldAtLastBeat();
    if (!cameFromBelow && beats.some((b) => y >= b.lo - 1 && y <= b.hi + 1)) return;
    if (cameFromBelow || (exitY !== null && y > lastRest && !this.directJump)) {
      this.playTo(lastRest);
    } else {
      this.playTo(this.nearestStop(y));
    }
  }

  public step(rawDtSec: number): { dt: number; suppressTransients: boolean } {
    const dt = clamp(rawDtSec, 0.0001, MAX_DELTA_TIME_SEC);

    if (this.clip) {
      this.stepClip(this.clip, dt);
    } else {
      this.dwellSec += dt;
      if (this.nudge) {
        this.nudge.quietSec += dt;
        if (this.nudge.quietSec > NUDGE_RELEASE_SEC) this.playTo(this.nudge.base);
      }
      const goal = this.isHeldAtLastBeat()
        ? Math.max(this.targetScrollY, this.lastBeatRest())
        : this.targetScrollY;
      if (this.freeWheel && !this.navBoost && !this.ownsPage) {
        const prevY = this.smoothScrollY;
        const lambda = computeFreeWheelLambda(goal - this.smoothScrollY);
        const nextY = stepExponentialDamping(this.smoothScrollY, goal, lambda, dt);
        const arrived = Math.abs(nextY - goal) < 0.05;
        this.smoothScrollY = arrived ? goal : nextY;
        this.scrollVelocity = arrived ? 0 : (this.smoothScrollY - prevY) / dt;
      } else {
        const omega = this.coarsePointer || this.navBoost ? COARSE_FOLLOW_OMEGA : FOLLOW_OMEGA;
        const next = stepCriticalSpring(this.smoothScrollY, this.scrollVelocity, goal, omega, dt);
        const arrived = Math.abs(next.y - goal) < 0.05 && Math.abs(next.v) < 1;
        this.smoothScrollY = arrived ? goal : next.y;
        this.scrollVelocity = arrived ? 0 : next.v;
      }
    }

    this.px = stepExponentialDamping(this.px, this.targetPx, POINTER_LAMBDA, dt);
    this.py = stepExponentialDamping(this.py, this.targetPy, POINTER_LAMBDA, dt);

    const suppressTransients = this.suppressTransientFrames > 0;
    if (suppressTransients) this.suppressTransientFrames -= 1;
    return { dt, suppressTransients };
  }

  // --- Stops ---

  private getStops(): number[] {
    const { beats, exitY } = this.getStage();
    const stops = beats.map((b) => b.rest);
    if (exitY !== null && stops.length > 0) stops.push(exitY);
    return stops;
  }

  /** Whether a gesture in this direction belongs to the stage (else the page scrolls). */
  public canMove(dir: number): boolean {
    if (dir === 0 || this.navBoost) return false;
    const stops = this.getStops();
    const y = this.clip?.to ?? this.targetScrollY;
    if (stops.length === 0 || y > stops[stops.length - 1] + 1) return false;
    // Turning around mid-passage is always possible
    if (this.clip && !this.isHeading(dir)) return true;
    return this.findStop(stops, y, dir) !== null;
  }

  private findStop(stops: readonly number[], y: number, dir: number): number | null {
    const { beats } = this.getStage();
    // Anywhere inside a beat counts as being on it, so nav jumps never cost a wasted step
    const on = beats.find((b) => y >= b.lo - 1 && y <= b.hi + 1);
    const from = on && !this.clip ? on.rest : y;
    if (dir > 0) return stops.find((s) => s > from + 1) ?? null;
    for (let i = stops.length - 1; i >= 0; i -= 1) {
      if (stops[i] < from - 1) return stops[i];
    }
    return null;
  }

  private nearestStop(y: number): number {
    return this.getStops().reduce((a, b) => (Math.abs(b - y) < Math.abs(a - y) ? b : a));
  }

  private lastBeatRest(): number {
    const { beats } = this.getStage();
    return beats.length > 0 ? beats[beats.length - 1].rest : 0;
  }

  /** Momentum from the page below may enter the stage, but not run through it. */
  private isHeldAtLastBeat(): boolean {
    return (
      this.isBelowStage &&
      !this.directJump &&
      !this.navBoost &&
      !this.freeWheel &&
      !this.ownsPage &&
      this.getStage().beats.length > 0 &&
      this.smoothScrollY >= this.lastBeatRest() - 1 &&
      this.targetScrollY < this.lastBeatRest() - 1
    );
  }

  // --- Passages ---

  private isHeading(dir: number): boolean {
    return this.clip !== null && Math.sign(this.clip.to - this.clip.from) === dir;
  }

  private moveBy(dir: number, handSpeed = 0): void {
    const stops = this.getStops();
    const from = this.nudge?.base ?? this.smoothScrollY;
    let goal: number | null;
    if (this.clip && !this.isHeading(dir)) {
      goal = this.findStop(stops, this.smoothScrollY, dir);
    } else {
      goal = this.findStop(stops, from, dir);
    }
    if (goal !== null) this.playTo(goal, handSpeed);
  }

  private playTo(goal: number, handSpeed = 0): void {
    const from = this.smoothScrollY;
    const distance = goal - from;
    const dir = Math.sign(distance);
    this.cancel();
    if (Math.abs(distance) < 1) {
      this.targetScrollY = goal;
      return;
    }
    const { sec, feel, length } = this.getPassage(from, goal);
    // Starting halfway takes less time, though not half: short hops must not look rushed
    const share = clamp(Math.sqrt(Math.abs(distance) / length), 0.45, 1);
    const duration = sec * share * (dir < 0 ? REWIND_RATIO : 1);
    // Carry on at the speed seen on screen; when turning around, even backwards for a moment
    const perSec = duration / Math.abs(distance);
    const current = clamp(this.scrollVelocity * dir * perSec, -1, MAX_LAUNCH);
    const [gentle, hard] = FEELS[feel].launch;
    const launch = current < 0 ? current : Math.max(current, clamp(handSpeed * dir * perSec, gentle, hard));
    this.clip = {
      from,
      to: goal,
      feel,
      launch,
      duration,
      t: 0,
      rate: 1,
    };
    this.targetScrollY = goal;
  }

  /** The passage between two pictures that `from` and `goal` belong to. */
  private getPassage(from: number, goal: number): Passage & { length: number } {
    const stops = this.getStops();
    const { beats } = this.getStage();
    const middle = (from + goal) * 0.5;
    const next = stops.findIndex((s) => s > middle);
    const i = clamp(next < 0 ? stops.length - 1 : next, 1, Math.max(1, stops.length - 1));
    const length = Math.max(1, Math.abs(stops[i] - stops[i - 1]) || Math.abs(goal - from));
    return { ...(beats[i]?.enter ?? EXIT_PASSAGE), length };
  }

  private stepClip(clip: Clip, dt: number): void {
    const rate = getHurryRate(Math.abs(this.queuedSteps));
    clip.rate = stepExponentialDamping(clip.rate, rate, 12, dt);
    clip.t += dt * clip.rate;
    if (clip.t < clip.duration) {
      const { s, ds } = evaluateClip(clip.feel, clip.launch, clip.t / clip.duration);
      this.smoothScrollY = clip.from + (clip.to - clip.from) * s;
      this.scrollVelocity = (((clip.to - clip.from) * ds) / clip.duration) * clip.rate;
      return;
    }
    const pending = this.queuedSteps;
    const carrySpeed = this.scrollVelocity;
    this.cancel();
    this.smoothScrollY = clip.to;
    this.dwellSec = 0;
    this.isBelowStage = false;
    if (pending !== 0) {
      const nextDir = Math.sign(pending);
      const remaining = pending - nextDir;
      if (this.canMove(nextDir)) {
        this.moveBy(nextDir, carrySpeed);
        this.queuedSteps = remaining;
        return;
      }
    }
    this.scrollVelocity = 0;
  }
}
