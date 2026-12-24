/**
 * Scroll pacing: maps "how far the hand has travelled" to "how far the story has played".
 *
 * A linear mapping spends as much scroll distance on in-between frames as on the frames
 * worth reading. A pacing curve instead lists `[scrollPx, localProgress]` knots, so each
 * scene can linger on its finished frames (beats) and move quickly between them.
 */
export interface ScenePacing {
  /** Monotone `[scrollPx, localProgress]` knots, from `[0, 0]` to `[total, 1]` (desktop px) */
  knots: readonly (readonly [number, number])[];
  /** Finished frames, as `[fromPx, toPx]` ranges on the same px axis as `knots` */
  beats: readonly SceneBeat[];
}

export interface SceneBeat {
  from: number;
  to: number;
  /** Resting point; defaults to the middle of the range */
  rest?: number;
  /** How the passage from the previous beat to this one plays */
  enter?: Passage;
}

/**
 * The shape of a passage's speed over time:
 *  - `settle`: quick off the mark, then a long soft landing. Things unfolding, text arriving.
 *  - `dive`: gathers speed, rushes through the middle, eases out. Camera moves.
 *  - `steady`: even pace with a soft landing. Several things happening one after another.
 */
export type PassageFeel = 'settle' | 'dive' | 'steady';

export interface Passage {
  sec: number;
  feel: PassageFeel;
}

/** A beat resolved to absolute document scroll positions */
export interface StageBeat {
  lo: number;
  rest: number;
  hi: number;
  enter?: Passage;
}

export interface PacingCurve {
  toProgress: (rawFraction: number) => number;
  toRaw: (progress: number) => number;
}

/** Phones flick shorter distances than trackpads, so every track shrinks by this factor */
export const MOBILE_PACING_SCALE = 0.85;

export function getPacingDistancePx(pacing: ScenePacing): number {
  return pacing.knots[pacing.knots.length - 1][0];
}

/**
 * Builds a C¹ monotone cubic (Fritsch–Carlson) through the knots: no overshoot, no
 * reversal, and speed eases in and out of beats instead of switching at each knot.
 */
export function createPacingCurve(pacing: ScenePacing): PacingCurve {
  const total = getPacingDistancePx(pacing);
  const xs = pacing.knots.map(([px]) => px / total);
  const ys = pacing.knots.map(([, p]) => p);
  const n = xs.length;

  const slopes: number[] = [];
  for (let i = 0; i < n - 1; i += 1) {
    slopes.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]));
  }

  const tangents: number[] = [slopes[0]];
  for (let i = 1; i < n - 1; i += 1) {
    const a = slopes[i - 1];
    const b = slopes[i];
    tangents.push(a <= 0 || b <= 0 ? 0 : (2 * a * b) / (a + b));
  }
  tangents.push(slopes[n - 2]);

  const toProgress = (raw: number): number => {
    if (raw <= 0) return 0;
    if (raw >= 1) return 1;
    let i = 0;
    while (i < n - 2 && raw > xs[i + 1]) i += 1;
    const h = xs[i + 1] - xs[i];
    const t = (raw - xs[i]) / h;
    const t2 = t * t;
    const t3 = t2 * t;
    return (
      (2 * t3 - 3 * t2 + 1) * ys[i] +
      (t3 - 2 * t2 + t) * h * tangents[i] +
      (-2 * t3 + 3 * t2) * ys[i + 1] +
      (t3 - t2) * h * tangents[i + 1]
    );
  };

  const toRaw = (progress: number): number => {
    if (progress <= 0) return 0;
    if (progress >= 1) return 1;
    let lo = 0;
    let hi = 1;
    for (let k = 0; k < 40; k += 1) {
      const mid = (lo + hi) * 0.5;
      if (toProgress(mid) < progress) lo = mid;
      else hi = mid;
    }
    return hi;
  };

  return { toProgress, toRaw };
}
