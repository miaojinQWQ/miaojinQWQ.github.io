/** Browsers may keep reporting positions this old after we have written a newer one */
const TRAIL_MS = 1000;
/** After our last write, the page's own reports are not trusted for this long */
const HOLD_MS = 300;
const TOLERANCE_PX = 2;

export interface ScrollPort {
  read(): number;
  write(y: number): void;
}

/**
 * The page's scroll position, as seen by code that writes it every frame.
 *
 * Phones apply scrollTo() late: for a few frames `scrollY` and scroll events still report
 * earlier positions. Taking those for the user's own scrolling would cancel every passage the
 * moment it starts, so anything along the path we have just written counts as our own echo.
 */
export class PageScroll {
  private readonly port: ScrollPort;
  private trail: { t: number; y: number }[] = [];
  private lastWriteAt = Number.NEGATIVE_INFINITY;
  private retries = 0;

  constructor(port: ScrollPort) {
    this.port = port;
  }

  /** Our own writes have not been confirmed yet. */
  public get isHolding(): boolean {
    return this.trail.length > 0;
  }

  /** Where the page is, or is about to be. */
  public get y(): number {
    return this.isHolding ? this.trail[this.trail.length - 1].y : this.port.read();
  }

  public write(y: number, now: number): void {
    if (!this.isHolding) this.trail.push({ t: now, y: this.port.read() });
    this.trail.push({ t: now, y });
    while (this.trail.length > 2 && now - this.trail[0].t > TRAIL_MS) this.trail.shift();
    this.lastWriteAt = now;
    this.retries = 0;
    this.port.write(y);
  }

  public isEcho(y: number): boolean {
    if (!this.isHolding) return false;
    let lo = Number.POSITIVE_INFINITY;
    let hi = Number.NEGATIVE_INFINITY;
    for (const p of this.trail) {
      lo = Math.min(lo, p.y);
      hi = Math.max(hi, p.y);
    }
    return y >= lo - TOLERANCE_PX && y <= hi + TOLERANCE_PX;
  }

  /** Call every frame once nothing is being written any more. */
  public settle(now: number, maxRetries: number): void {
    if (!this.isHolding || now - this.lastWriteAt < HOLD_MS) return;
    const goal = this.y;
    if (Math.abs(this.port.read() - goal) > TOLERANCE_PX && this.retries < maxRetries) {
      this.retries += 1;
      this.lastWriteAt = now;
      this.port.write(goal);
      return;
    }
    this.release();
  }

  /** Someone else moves the page now; believe what it reports. */
  public release(): void {
    this.trail = [];
    this.retries = 0;
  }
}
