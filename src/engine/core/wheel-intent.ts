/**
 * Tells deliberate pushes apart from trackpad momentum.
 *
 * macOS keeps sending wheel events for over a second after the fingers lift, and never says
 * which ones are momentum. But momentum only ever slows down, so within one unbroken stream:
 *  - speeding up again after a clear slow-down is a new push
 *  - staying near peak speed means the hand (or a mouse wheel) is still pushing
 */
export type WheelPhase = 'start' | 'push' | 'coast';

/** Silence longer than this separates two gestures */
export const STREAM_GAP_MS = 150;
/**
 * Speed is averaged over this long. Events arrive unevenly (two at once, then none for two
 * frames), and single events would look like sudden bursts of speed.
 */
const SPEED_WINDOW_MS = 60;
/** Below this share of its peak speed, a stream is coasting */
const COAST_RATIO = 0.6;
/** Speed-up over the slowest recent moment that counts as a new push */
const REPUSH_RATIO = 1.6;
const REPUSH_MIN_SPEED = 0.35;
/** Travel against the stream before it counts as turning around; lifting fingers wobble */
const TURN_PX = 4;

export class WheelIntent {
  /** Signed recent speed, px/ms */
  public speed = 0;
  public lastT = Number.NEGATIVE_INFINITY;
  private direction = 0;
  private samples: { t: number; size: number }[] = [];
  private turned = 0;
  private peak = 0;
  private valley = 0;
  private coasting = false;
  private risingEvents = 0;

  /**
   * @param stalled the page itself froze since the last event, so a gap proves nothing:
   *   the events in between were merged into this one.
   */
  public feed(delta: number, t: number, stalled = false): WheelPhase {
    const gap = t - this.lastT;
    this.lastT = t;
    const sign = Math.sign(delta);
    const size = Math.abs(delta);

    this.turned = sign === this.direction ? 0 : this.turned + size;
    if ((gap > STREAM_GAP_MS && !stalled) || this.direction === 0 || this.turned >= TURN_PX) {
      this.samples = [{ t, size }];
      this.speed = (sign * size) / Math.min(64, Math.max(8, gap));
      return this.begin(sign);
    }
    if (sign !== this.direction) return this.coasting ? 'coast' : 'push';

    this.samples.push({ t, size });
    while (this.samples.length > 2 && t - this.samples[1].t >= SPEED_WINDOW_MS) {
      this.samples.shift();
    }
    const magnitude = this.measureSpeed();
    this.speed = sign * magnitude;

    if (!this.coasting) {
      this.peak = Math.max(this.peak, magnitude);
      if (magnitude < this.peak * COAST_RATIO) {
        this.coasting = true;
        this.valley = magnitude;
        this.risingEvents = 0;
      }
      return this.coasting ? 'coast' : 'push';
    }

    this.valley = Math.min(this.valley, magnitude);
    const rising = magnitude > this.valley * REPUSH_RATIO + REPUSH_MIN_SPEED;
    this.risingEvents = rising ? this.risingEvents + 1 : 0;
    // Two in a row, so one uneven event cannot fake a push
    return this.risingEvents >= 2 ? this.begin(sign) : 'coast';
  }

  /** The first sample only marks where the window opens: its travel happened before that. */
  private measureSpeed(): number {
    const { samples } = this;
    let travel = 0;
    for (let i = 1; i < samples.length; i += 1) travel += samples[i].size;
    const elapsed = samples[samples.length - 1].t - samples[0].t;
    return travel / Math.max(elapsed, (samples.length - 1) * 8);
  }

  private begin(sign: number): WheelPhase {
    this.direction = sign;
    this.turned = 0;
    // Not known yet: one event says nothing reliable about speed
    this.peak = 0;
    this.valley = 0;
    this.coasting = false;
    this.risingEvents = 0;
    return 'start';
  }
}
