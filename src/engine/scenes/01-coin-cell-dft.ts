import {
  type Camera3D,
  type Vec3,
  clamp,
  drawLine3D,
  drawPolyline3D,
  drawSphere3D,
  easeInOutCubic,
  easeOutCubic,
  lerp,
  project3D,
  smoothstep,
} from '../../lib/canvas3d';
import { computeActiveHoldTextEnvelope, setLayerVisual } from '../core/hud-utils';
import type {
  HandoffState,
  RelayFrameState,
  RelayHudBindings,
  RelayScenePlugin,
} from '../core/types';
import {
  computeCoinCellCamera,
  computeStaggeredCoinCellState,
  drawCoinCellAssembly3D,
} from '../primitives/coin-cell';

export type DftMolKind = 'cluster' | 'ring6' | 'poly3' | 'poly5' | 'octa' | 'tetra' | 'hexshard';

export interface DftMolSpec {
  id: number;
  kind: DftMolKind;
  angle: number;
  lane: number; // Normalized radial placement inside [innerExclusion, outerSafeZone]
  zDepth: number;
  scale: number;
  rotSpeedX: number;
  rotSpeedY: number;
  phase: number;
  accent: boolean;
}

// Conservative maximum 3D bounding-sphere multiplier (in units of `s`) across all rotation angles
export const MOL_BOUNDING_MULT: Record<DftMolKind, number> = {
  cluster: 1.68,
  ring6: 1.38,
  poly3: 1.62,
  poly5: 1.95,
  octa: 1.36,
  tetra: 1.62,
  hexshard: 1.75,
};

// 12 deterministic 3D structures framing the viewport periphery cleanly around the 2x3 matrix
export const MOL_SPECS: readonly DftMolSpec[] = [
  { id: 0, kind: 'cluster', angle: 2.86, lane: 0.50, zDepth: 75, scale: 1.08, rotSpeedX: 0.16, rotSpeedY: 0.24, phase: 0.2, accent: true },
  { id: 1, kind: 'hexshard', angle: 3.38, lane: 0.72, zDepth: -60, scale: 1.0, rotSpeedX: 0.08, rotSpeedY: 0.14, phase: 1.1, accent: true },
  { id: 2, kind: 'octa', angle: 0.24, lane: 0.52, zDepth: 90, scale: 1.06, rotSpeedX: -0.18, rotSpeedY: 0.22, phase: 2.0, accent: false },
  { id: 3, kind: 'poly5', angle: -0.34, lane: 0.68, zDepth: -40, scale: 1.02, rotSpeedX: 0.14, rotSpeedY: -0.2, phase: 0.6, accent: true },
  { id: 4, kind: 'ring6', angle: -1.96, lane: 0.54, zDepth: -110, scale: 0.92, rotSpeedX: 0.12, rotSpeedY: 0.18, phase: 3.4, accent: false },
  { id: 5, kind: 'poly3', angle: -1.16, lane: 0.50, zDepth: 55, scale: 0.95, rotSpeedX: -0.14, rotSpeedY: 0.16, phase: 4.1, accent: true },
  { id: 6, kind: 'tetra', angle: 2.18, lane: 0.62, zDepth: 110, scale: 0.96, rotSpeedX: 0.22, rotSpeedY: -0.15, phase: 2.8, accent: false },
  { id: 7, kind: 'cluster', angle: 0.92, lane: 0.58, zDepth: -75, scale: 0.92, rotSpeedX: -0.15, rotSpeedY: -0.21, phase: 5.0, accent: false },
  { id: 8, kind: 'octa', angle: -2.62, lane: 0.78, zDepth: -145, scale: 0.78, rotSpeedX: 0.11, rotSpeedY: 0.14, phase: 1.7, accent: false },
  { id: 9, kind: 'poly3', angle: 0.54, lane: 0.76, zDepth: -130, scale: 0.8, rotSpeedX: 0.19, rotSpeedY: -0.12, phase: 3.9, accent: true },
  { id: 10, kind: 'hexshard', angle: 2.38, lane: 0.44, zDepth: -90, scale: 0.84, rotSpeedX: 0.06, rotSpeedY: 0.11, phase: 0.9, accent: false },
  { id: 11, kind: 'ring6', angle: -0.68, lane: 0.74, zDepth: 65, scale: 0.86, rotSpeedX: -0.12, rotSpeedY: 0.2, phase: 2.5, accent: false },
];

export interface DftSafeZoneParams {
  w: number;
  h: number;
  px: number;
  py: number;
  timeSec: number;
  burst: number;
  cam: Camera3D;
  /** Optional normalized scroll drift phase [0, 1] for Active Hold molecular parallax */
  scrollDrift?: number;
}

export interface DftMoleculeSafeState {
  screenX: number;
  screenY: number;
  baseSx: number;
  baseSy: number;
  zPos: number;
  s: number;
  rScreen: number;
  depthNorm: number;
  worldOrigin: Vec3;
  marginX: number;
  marginTop: number;
  marginBottom: number;
  innerHalfW: number;
  innerHalfH: number;
}

function rayDistToBox(
  cx: number,
  cy: number,
  dx: number,
  dy: number,
  minX: number,
  maxX: number,
  minY: number,
  maxY: number,
): number {
  let tx = Number.POSITIVE_INFINITY;
  let ty = Number.POSITIVE_INFINITY;
  if (dx > 1e-6) tx = (maxX - cx) / dx;
  else if (dx < -1e-6) tx = (minX - cx) / dx;
  if (dy > 1e-6) ty = (maxY - cy) / dy;
  else if (dy < -1e-6) ty = (minY - cy) / dy;
  return Math.max(0, Math.min(tx, ty));
}

/**
 * Dual-Boundary Safe Zone solver for DFT peripheral molecular structures:
 *  - Inner boundary keeps the centered 2x3 capability matrix and headline clear.
 *  - Outer boundary strictly clamps (molecule radius + max parallax + drift + margins)
 *    inside the visible viewport so zero structures clip at edges during readable states.
 */
export function computeDftMoleculeSafeState(
  m: DftMolSpec,
  params: DftSafeZoneParams,
): DftMoleculeSafeState {
  const { w, h, px, py, timeSec, burst, cam } = params;
  const isMobile = w < 640;

  const steadyMolSizeScale = isMobile ? 0.64 : clamp(Math.min(w, h) / 760, 0.88, 1.48);
  const sSteady = 26 * m.scale * steadyMolSizeScale;
  // Microscope zoom-in optics: start small on the enlarging cathode lattice and magnify to 1.0x
  const s = sSteady * lerp(0.38, 1.0, burst);

  // Conservative worst-case projected screen radius across arbitrary 3D rotation & Z-breathing
  const r3d = sSteady * MOL_BOUNDING_MULT[m.kind];
  const pkMax = cam.fov / Math.max(40, cam.camZ - (m.zDepth + 28) - r3d);
  const rScreen = r3d * pkMax + 4;

  // Outer safe-zone margins respecting navbar height, E(z) potential curve & progress ruler
  const navH = w >= 2300 ? 70 : w >= 1920 ? 63 : 56;
  const marginX = isMobile ? 20 : Math.max(48, w * 0.04);
  const marginTop = navH + (isMobile ? 16 : 24);
  const marginBottom = isMobile ? 92 : h >= 1200 ? 148 : 112;

  const depthNorm = clamp((m.zDepth + 150) / 260, 0, 1);
  const parMaxX = isMobile ? 0 : 14 + depthNorm * 20;
  const parMaxY = isMobile ? 0 : 10 + depthNorm * 14;
  const driftMaxX = isMobile ? 4 : 7;
  const driftMaxY = isMobile ? 4 : 6;

  const minBaseX = marginX + rScreen + parMaxX + driftMaxX;
  const maxBaseX = w - marginX - rScreen - parMaxX - driftMaxX;
  const minBaseY = marginTop + rScreen + parMaxY + driftMaxY;
  const maxBaseY = h - marginBottom - rScreen - parMaxY - driftMaxY;

  // Inner exclusion box matching the centered 2x3 capability matrix widths
  const matrixW =
    w >= 2300 ? 1160 : w >= 1920 ? 1044 : w >= 1536 ? 928 : w >= 1280 ? 832 : Math.min(w - 48, 768);
  const innerHalfW = isMobile ? 0 : matrixW * 0.5 + 24 + rScreen * 0.45;
  const innerHalfH = isMobile
    ? Math.min(h * 0.21, 175)
    : Math.min(h * 0.22, 220) + rScreen * 0.25;

  const cx = cam.cx;
  const cy = cam.cy;
  const dx = Math.cos(m.angle);
  const dy = Math.sin(m.angle);

  const safeMinX = Math.min(minBaseX, cx);
  const safeMaxX = Math.max(maxBaseX, cx);
  const safeMinY = Math.min(minBaseY, cy);
  const safeMaxY = Math.max(maxBaseY, cy);

  const tOuter = rayDistToBox(cx, cy, dx, dy, safeMinX, safeMaxX, safeMinY, safeMaxY);
  const tInner = rayDistToBox(
    cx,
    cy,
    dx,
    dy,
    cx - innerHalfW,
    cx + innerHalfW,
    cy - innerHalfH,
    cy + innerHalfH,
  );

  // Outer boundary always wins over inner exclusion when a compact viewport squeezes the gap
  const tSteady = tOuter > tInner ? lerp(tInner, tOuter, m.lane) : tOuter;

  const baseSxRaw = cx + dx * tSteady;
  const baseSyRaw = cy + dy * tSteady;
  const baseSx = minBaseX <= maxBaseX ? clamp(baseSxRaw, minBaseX, maxBaseX) : cx;
  const baseSy = minBaseY <= maxBaseY ? clamp(baseSyRaw, minBaseY, maxBaseY) : cy;

  const radFactor = lerp(0.14, 1.0, burst);
  const animSx = lerp(cx, baseSx, radFactor);
  const animSy = lerp(cy, baseSy, radFactor);

  const parX = clamp(px, -1, 1) * parMaxX * radFactor;
  const parY = clamp(py, -1, 1) * parMaxY * radFactor;
  const scrollDrift = params.scrollDrift ?? 0;
  const driftPhase = timeSec * 0.35 + scrollDrift * (m.id % 2 === 0 ? 4.2 : -3.8);
  const driftX = Math.sin(driftPhase + m.phase) * driftMaxX * radFactor;
  const driftY = Math.cos(driftPhase * 0.92 + m.phase) * driftMaxY * radFactor;

  const zBreath = Math.sin(scrollDrift * Math.PI * 2 + m.phase) * 28 * burst;
  // Rise forward out of the cathode surface plane toward the viewer as the lens zooms in
  const zPos = m.zDepth + zBreath - (1 - burst) * 140;
  const r3dNow = s * MOL_BOUNDING_MULT[m.kind];
  const pkNow = cam.fov / Math.max(40, cam.camZ - zPos - r3dNow);
  const rClamp = Math.max(rScreen, r3dNow * pkNow + 4);

  const hardMinX = Math.min(marginX + rClamp, w * 0.5);
  const hardMaxX = Math.max(w - marginX - rClamp, w * 0.5);
  const hardMinY = Math.min(marginTop + rClamp, h * 0.5);
  const hardMaxY = Math.max(h - marginBottom - rClamp, h * 0.5);

  const screenX = clamp(animSx + parX + driftX, hardMinX, hardMaxX);
  const screenY = clamp(animSy + parY + driftY, hardMinY, hardMaxY);

  const invPk = (cam.camZ - zPos) / cam.fov;
  const worldOrigin: Vec3 = [(screenX - cx) * invPk, (screenY - cy) * invPk, zPos];

  return {
    screenX,
    screenY,
    baseSx,
    baseSy,
    zPos,
    s,
    rScreen,
    depthNorm,
    worldOrigin,
    marginX,
    marginTop,
    marginBottom,
    innerHalfW,
    innerHalfH,
  };
}

// Split between 01-A (staggered coin-cell teardown & microscope dive) and 01-B (DFT cosmos + pure 01->02 morph corridor)
const ACT_A_SPLIT = 0.46;

export interface CoinCellMicroscopeBlend {
  dive: number;
  coinAlpha: number;
  cosmosIn: number;
  cosmosOut: number;
  cosmosAlpha: number;
  burst: number;
  scrimAndCurveAlpha: number;
  matrixEnv: { alpha: number; inP: number; outP: number };
}

/**
 * Pure one-shot microscope blend curve bridging the enlarging CR2032 cathode lattice
 * directly into emerging 3D DFT molecules (no blank/grid-only gap):
 * - dive [0.33 -> 0.50]: zooms smoothly into the active cathode surface
 * - coinAlpha [0.45 -> 0.54]: cathode stays 100% lit until molecules bloom on top of it
 * - cosmosIn [0.39 -> 0.51] & burst [0.39 -> 0.56]: molecules magnify outward from the lattice
 * - scrimAndCurveAlpha [0.50 -> 0.57]: center scrim & E(z) curves wait until lattice dissolves
 */
export function computeCoinCellMicroscopeBlend(p: number): CoinCellMicroscopeBlend {
  const pClamped = clamp(p, 0, 1);
  const dive = easeInOutCubic(smoothstep(0.33, 0.50, pClamped));
  const coinAlpha = 1 - smoothstep(0.45, 0.54, pClamped);

  const cosmosIn = smoothstep(0.39, 0.51, pClamped);
  const cosmosOut = 1 - smoothstep(0.84, 1.0, pClamped);
  const cosmosAlpha = cosmosIn * cosmosOut;
  const burst = easeOutCubic(smoothstep(0.39, 0.56, pClamped));

  const scrimAndCurveAlpha = smoothstep(0.50, 0.57, pClamped) * cosmosOut;
  // Clears at 0.835 < 0.84 so 02 pre-entry corridor stays 100% text-free
  const matrixEnv = computeActiveHoldTextEnvelope(pClamped, 0.51, 0.57, 0.78, 0.835);

  return {
    dive,
    coinAlpha,
    cosmosIn,
    cosmosOut,
    cosmosAlpha,
    burst,
    scrimAndCurveAlpha,
    matrixEnv,
  };
}

function rotLocal(p: Vec3, ax: number, ay: number): Vec3 {
  const cx = Math.cos(ax);
  const sx = Math.sin(ax);
  const y1 = p[1] * cx - p[2] * sx;
  const z1 = p[1] * sx + p[2] * cx;
  const cy = Math.cos(ay);
  const sy = Math.sin(ay);
  const x2 = p[0] * cy + z1 * sy;
  const z2 = -p[0] * sy + z1 * cy;
  return [x2, y1, z2];
}

let cachedDftScrimKey = '';
let cachedDftScrim: CanvasGradient | null = null;

/**
 * Scene 01 — Centered CR2032 Coin Cell 5-Layer Explosion -> Dive-In -> 12-Structure Molecular Cosmos.
 * Consumes `localProgress ∈ [0, 1]` and `outgoingProgress ∈ [0, 1]` purely from its DOM track,
 * and exports projected molecular vertices into `handoff.particles` for Scene 02 Bezier convergence.
 */
export const coinCellDftScene: RelayScenePlugin = {
  id: 'coin-cell-dft',
  navAnchor: 'order-dft',
  trackSelector: '[data-relay-scene="coin-cell-dft"]',
  trackMode: 'continuous',
  rulerIndex: 1,
  rulerHandoff: (_scene, prevScene) => Boolean(prevScene && prevScene.localProgress >= 0.92),
  defaultJumpProgress: 0.28,
  pacing: {
    // Spaced by how much the picture changes: busy moments get more distance, still ones less
    knots: [
      [0, 0], [82, 0.045], [192, 0.092], [302, 0.151], [412, 0.28], [474, 0.378], [537, 0.404],
      [600, 0.415], [662, 0.423], [724, 0.432], [787, 0.448], [850, 0.466], [912, 0.485],
      [988, 0.5], [1064, 0.513], [1140, 0.528], [1216, 0.556], [1292, 0.68], [1372, 0.795],
      [1452, 0.828], [1532, 0.916], [1612, 0.954], [1648, 1],
    ],
    beats: [
      // Battery fully exploded, all five leaders out
      { from: 400, to: 424, enter: { sec: 1.3, feel: 'settle' } },
      // Inside the cathode: molecules appear on the lattice
      { from: 900, to: 924, enter: { sec: 1.5, feel: 'dive' } },
      // Capability matrix over the molecules
      { from: 1280, to: 1304, enter: { sec: 1.1, feel: 'settle' } },
    ],
  },

  dispose(): void {
    cachedDftScrimKey = '';
    cachedDftScrim = null;
  },

  render(ctx: CanvasRenderingContext2D, frameState: RelayFrameState, handoff: HandoffState): void {
    const { w, h, timeSec, px, py, palette, lang, scene, suppressTransients } = frameState;

    // Wait until Scene 00 hands off the centered coin cell; sleep once outgoing handoff finishes
    if (scene.incomingProgress < 1 || scene.outgoingProgress >= 0.999) return;

    const p = scene.localProgress;

    const isMobile = w < 640;
    const tA = clamp(p / ACT_A_SPLIT, 0, 1);
    const blend = computeCoinCellMicroscopeBlend(p);

    const staggered = computeStaggeredCoinCellState(tA);
    const explode = staggered.overallExplode;
    const { dive, coinAlpha, cosmosAlpha, burst, scrimAndCurveAlpha } = blend;
    const maxLeader = Math.max(
      staggered.leaders.housing,
      staggered.leaders.cathode,
      staggered.leaders.separator,
      staggered.leaders.anode,
      staggered.leaders.base,
    );

    // Smooth continuous ~22° (0.38 rad) turntable sweep across [0, 0.74] with zero seam at tA=0
    const orbitYawOffset = easeInOutCubic(clamp(tA / 0.74, 0, 1)) * 0.38 * (1 - dive);

    // --- PART 1: Centered CR2032 5-Layer Staggered Explosion -> Showcase Breath -> Microscope Dive ---
    if (coinAlpha > 0.01) {
      const { cam } = computeCoinCellCamera({
        w,
        h,
        timeSec,
        px,
        py,
        slide: 1,
        explode,
        dive,
        orbitYawOffset,
      });

      handoff.activeAnchor3D = [0, 0, 0];
      handoff.activeScreenAnchor = project3D([0, 0, 0], cam);

      drawCoinCellAssembly3D(ctx, cam, {
        w,
        h,
        explode,
        dive,
        coinAlpha,
        leaderAlpha: maxLeader,
        layerExplodes: staggered.layers,
        layerLeaders: staggered.leaders,
        palette,
        lang,
        scrollPhase: tA,
      });
    }

    // --- PART 2: 12-Structure 3D Molecular Deep Space (blooms directly out of cathode lattice) ---
    if (cosmosAlpha > 0.01) {
      const cosmosScroll = clamp((p - 0.39) / 0.61, 0, 1);
      const scrollSpin = cosmosScroll * 3.6;
      const cam: Camera3D = {
        cx: w * 0.5,
        cy: h * 0.5,
        scale: 1,
        yaw: 0,
        pitch: 0,
        fov: 760,
        camZ: 680,
      };

      // Low-contrast perspective background atomic dot lattice
      ctx.save();
      ctx.globalAlpha = cosmosAlpha * (palette.isDark ? 0.30 : 0.18);
      ctx.fillStyle = palette.strokeMid;
      const cols = isMobile ? 10 : 18;
      const rows = isMobile ? 8 : 11;
      const gxSpread = w * 0.56;
      const gySpread = h * 0.52;
      for (let c = 0; c < cols; c += 1) {
        for (let r = 0; r < rows; r += 1) {
          const u = (c / (cols - 1)) * 2 - 1;
          const v = (r / (rows - 1)) * 2 - 1;
          const zWave =
            Math.sin(u * 2.4 + timeSec * 0.45) * 28 +
            Math.cos(v * 2.1 - timeSec * 0.35) * 24;
          const depth = 680 - zWave + 180;
          const pk = 760 / depth;
          const sx = w * 0.5 + (u * gxSpread - px * 18) * pk;
          const sy = h * 0.5 + (v * gySpread - py * 14) * pk;
          const rad = (u * u + v * v > 0.4 ? 1.35 : 0.9) * Math.min(1.4, pk);
          ctx.beginPath();
          ctx.arc(sx, sy, rad, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();

      const outMorph = smoothstep(0.84, 1.0, p);

      for (let mi = 0; mi < MOL_SPECS.length; mi += 1) {
        const m = MOL_SPECS[mi];
        if (isMobile && mi >= 8) continue;

        const safe = computeDftMoleculeSafeState(m, {
          w,
          h,
          px,
          py,
          timeSec,
          burst,
          cam,
          scrollDrift: cosmosScroll,
        });
        const { depthNorm, worldOrigin, s } = safe;

        const ax = m.phase + timeSec * m.rotSpeedX + scrollSpin * (0.55 + m.rotSpeedX);
        const ay =
          m.phase * 0.7 + timeSec * m.rotSpeedY + scrollSpin * (0.72 + m.rotSpeedY) + px * 0.35;

        const strokeCol = m.accent ? palette.accent : palette.strokePrimary;
        const bondCol = m.accent ? palette.accent : palette.strokeMid;
        const fillCol = m.accent ? palette.fills.moleculeAccent : palette.fills.moleculeNeutral;

        const place = (local: Vec3): Vec3 => {
          const r = rotLocal(local, ax, ay);
          return [worldOrigin[0] + r[0], worldOrigin[1] + r[1], worldOrigin[2] + r[2]];
        };

        const recordHandoff = (local: Vec3, accent: boolean) => {
          if (suppressTransients) return;
          const wp = place(local);
          const sp = project3D(wp, cam);
          if (sp && handoff.particles.length < 76) {
            handoff.particles.push({ world: wp, screenX: sp.x, screenY: sp.y, accent });
          }
        };

        ctx.save();
        ctx.globalAlpha =
          cosmosAlpha *
          (palette.isDark
            ? lerp(isMobile ? 0.48 : 0.68, isMobile ? 0.85 : 1.0, depthNorm)
            : lerp(isMobile ? 0.30 : 0.42, isMobile ? 0.70 : 0.92, depthNorm)) *
          (1 - outMorph * 0.65);

        // Soft ice-blue starfield halo around accent molecules in pure-black mode
        if (palette.isDark && m.accent) {
          const haloPt = project3D(worldOrigin, cam);
          if (haloPt) {
            const haloR = Math.max(26, safe.rScreen * 1.15);
            const halo = ctx.createRadialGradient(
              haloPt.x,
              haloPt.y,
              2,
              haloPt.x,
              haloPt.y,
              haloR,
            );
            halo.addColorStop(0, palette.accentSoft);
            halo.addColorStop(0.45, palette.accentGlow);
            halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
            ctx.fillStyle = halo;
            ctx.fillRect(haloPt.x - haloR, haloPt.y - haloR, haloR * 2, haloR * 2);
          }
        }

        if (m.kind === 'cluster') {
          const center = place([0, 0, 0]);
          const dirs: Vec3[] = [
            [1, 1, 1],
            [1, -1, -1],
            [-1, 1, -1],
            [-1, -1, 1],
          ];
          const ligs = dirs.map((d) => place([d[0] * s * 0.82, d[1] * s * 0.82, d[2] * s * 0.82]));
          ligs.forEach((lg, idx) => {
            drawLine3D(ctx, cam, center, lg, bondCol, palette.isDark && w >= 1920 ? 1.45 : 1.25);
            if (idx % 2 === 0) {
              drawLine3D(ctx, cam, center, [lg[0], lg[1] + 2.5, lg[2]], bondCol, 0.7, [2, 2]);
            }
            drawSphere3D(ctx, cam, lg, s * 0.19, strokeCol, fillCol, m.accent ? palette.accent : undefined);
            recordHandoff(
              [dirs[idx][0] * s * 0.82, dirs[idx][1] * s * 0.82, dirs[idx][2] * s * 0.82],
              m.accent,
            );
          });
          drawSphere3D(ctx, cam, center, s * 0.3, palette.accent, fillCol, palette.textPrimary);
          recordHandoff([0, 0, 0], true);
        } else if (m.kind === 'ring6') {
          const verts: Vec3[] = [];
          for (let k = 0; k < 6; k += 1) {
            const a = (k / 6) * Math.PI * 2;
            verts.push(place([Math.cos(a) * s * 1.15, Math.sin(a) * s * 1.15, 0]));
          }
          for (let k = 0; k < 6; k += 1) {
            const a = verts[k];
            const b = verts[(k + 1) % 6];
            drawLine3D(ctx, cam, a, b, strokeCol, 1.15);
            if (k % 2 === 0) {
              const innerA = place([
                Math.cos((k / 6) * Math.PI * 2) * s * 0.88,
                Math.sin((k / 6) * Math.PI * 2) * s * 0.88,
                0,
              ]);
              const innerB = place([
                Math.cos(((k + 1) / 6) * Math.PI * 2) * s * 0.88,
                Math.sin(((k + 1) / 6) * Math.PI * 2) * s * 0.88,
                0,
              ]);
              drawLine3D(ctx, cam, innerA, innerB, palette.accent, 0.9);
            }
          }
          for (let k = 0; k < 6; k += 1) {
            drawSphere3D(ctx, cam, verts[k], s * 0.16, strokeCol, fillCol);
            recordHandoff(
              [
                Math.cos((k / 6) * Math.PI * 2) * s * 1.15,
                Math.sin((k / 6) * Math.PI * 2) * s * 1.15,
                0,
              ],
              m.accent,
            );
          }
        } else if (m.kind === 'poly3' || m.kind === 'poly5') {
          const n = m.kind === 'poly5' ? 5 : 3;
          const nodes: Vec3[] = [];
          for (let k = 0; k < n; k += 1) {
            const u = k - (n - 1) * 0.5;
            const kink = (k % 2 === 0 ? 1 : -1) * s * 0.22;
            nodes.push(place([u * s * 0.82, kink, Math.sin(u + timeSec) * s * 0.18]));
          }
          for (let k = 0; k < n - 1; k += 1) {
            drawLine3D(
              ctx,
              cam,
              nodes[k],
              nodes[k + 1],
              palette.accent,
              1.05,
              k % 2 === 0 ? [4, 3] : undefined,
            );
          }
          const midPt = project3D(nodes[Math.floor(n / 2)], cam);
          if (midPt) {
            const pulse = (timeSec * 0.65 + m.phase) % 1;
            ctx.save();
            ctx.strokeStyle = palette.accent;
            ctx.globalAlpha *= (1 - pulse) * 0.55;
            ctx.lineWidth = 0.85;
            ctx.beginPath();
            ctx.arc(midPt.x, midPt.y, s * (0.4 + pulse * 1.15) * midPt.k, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }
          for (let k = 0; k < n; k += 1) {
            drawSphere3D(
              ctx,
              cam,
              nodes[k],
              s * (k === Math.floor(n / 2) ? 0.28 : 0.22),
              palette.accent,
              fillCol,
              palette.textPrimary,
            );
            const u = k - (n - 1) * 0.5;
            recordHandoff([u * s * 0.82, (k % 2 === 0 ? 1 : -1) * s * 0.22, 0], true);
          }
        } else if (m.kind === 'octa') {
          const rawV: Vec3[] = [
            [0, 0, s * 1.15],
            [0, 0, -s * 1.15],
            [s * 1.1, 0, 0],
            [-s * 1.1, 0, 0],
            [0, s * 1.1, 0],
            [0, -s * 1.1, 0],
          ];
          const v = rawV.map((rv) => place(rv));
          const edges = [
            [0, 2], [0, 3], [0, 4], [0, 5],
            [1, 2], [1, 3], [1, 4], [1, 5],
            [2, 4], [4, 3], [3, 5], [5, 2],
          ];
          edges.forEach(([a, b]) => drawLine3D(ctx, cam, v[a], v[b], bondCol, 0.95));
          const cPt = place([0, 0, 0]);
          drawSphere3D(ctx, cam, cPt, s * 0.28, palette.accent, fillCol, palette.accent);
          v.forEach((pt, idx) => {
            drawSphere3D(ctx, cam, pt, s * 0.14, strokeCol, fillCol);
            if (idx < 4) recordHandoff(rawV[idx], false);
          });
        } else if (m.kind === 'tetra') {
          const rawV: Vec3[] = [
            [1, 1, 1],
            [1, -1, -1],
            [-1, 1, -1],
            [-1, -1, 1],
          ].map(([x, y, z]) => [x * s * 0.82, y * s * 0.82, z * s * 0.82] as Vec3);
          const v = rawV.map((rv) => place(rv));
          const faces = [
            [0, 1, 2],
            [0, 2, 3],
            [0, 3, 1],
          ];
          faces.forEach((f) => {
            drawPolyline3D(
              ctx,
              cam,
              [v[f[0]], v[f[1]], v[f[2]]],
              bondCol,
              0.9,
              true,
              palette.fills.tetraFaceTint,
            );
          });
          drawSphere3D(ctx, cam, place([0, 0, 0]), s * 0.24, strokeCol, fillCol, palette.accent);
          v.forEach((pt, idx) => {
            drawSphere3D(ctx, cam, pt, s * 0.14, strokeCol, fillCol);
            recordHandoff(rawV[idx], m.accent);
          });
        } else if (m.kind === 'hexshard') {
          const yCenter = 0.537 * s;
          const ringOffs: [number, number][] = [
            [0, -yCenter],
            [1.5 * s * 0.62, 0.866 * s * 0.62 - yCenter],
            [-1.5 * s * 0.62, 0.866 * s * 0.62 - yCenter],
            [0, 1.732 * s * 0.62 - yCenter],
          ];
          const hr = s * 0.56;
          ringOffs.forEach(([ox, oy]) => {
            const hexPts: Vec3[] = [];
            for (let k = 0; k < 6; k += 1) {
              const a = (k / 6) * Math.PI * 2;
              hexPts.push(place([ox + Math.cos(a) * hr, oy + Math.sin(a) * hr, 0]));
            }
            drawPolyline3D(ctx, cam, hexPts, strokeCol, 0.9, true);
          });
          const approach = 0.5 + 0.5 * Math.sin(timeSec * 1.45 + m.phase);
          const adsLocal: Vec3 = [0, 0.55 * s - yCenter, s * (0.28 + approach * 0.72)];
          const adsWorld = place(adsLocal);
          const baseWorld = place([0, 0.55 * s - yCenter, 0]);
          drawLine3D(ctx, cam, adsWorld, baseWorld, palette.accent, 0.85, [2, 3]);
          drawSphere3D(ctx, cam, adsWorld, s * 0.21, palette.accent, fillCol, palette.textPrimary);
          recordHandoff(adsLocal, true);
          recordHandoff([0, -yCenter, 0], m.accent);
          if (approach < 0.35) {
            const ripplePt = project3D(baseWorld, cam);
            if (ripplePt) {
              const rf = (0.35 - approach) / 0.35;
              ctx.save();
              ctx.strokeStyle = palette.accent;
              ctx.globalAlpha *= (1 - rf) * 0.6;
              ctx.lineWidth = 0.9;
              ctx.beginPath();
              ctx.ellipse(
                ripplePt.x,
                ripplePt.y,
                s * (0.3 + rf * 1.2) * ripplePt.k,
                s * (0.18 + rf * 0.7) * ripplePt.k,
                0,
                0,
                Math.PI * 2,
              );
              ctx.stroke();
              ctx.restore();
            }
          }
        }

        ctx.restore();
      }

      // Tight radial readability backing strictly behind centered 2x3 matrix (waits until cathode dissolves)
      if (scrimAndCurveAlpha > 0.01) {
        ctx.save();
        ctx.globalAlpha = scrimAndCurveAlpha;
        const matrixW =
          w >= 2300 ? 1160 : w >= 1920 ? 1044 : w >= 1536 ? 928 : w >= 1280 ? 832 : Math.min(w - 48, 768);
        const scrimKey = `${w}|${h}|${isMobile ? 1 : 0}|${palette.isDark ? 1 : 0}`;
        if (!cachedDftScrim || cachedDftScrimKey !== scrimKey) {
          const scrimR = isMobile ? Math.max(w * 0.42, 220) : Math.min(matrixW * 0.54, h * 0.36);
          const scrim = ctx.createRadialGradient(
            w * 0.5,
            h * 0.5,
            scrimR * 0.14,
            w * 0.5,
            h * 0.5,
            scrimR,
          );
          scrim.addColorStop(0, `rgba(${palette.scrimRgb}, ${isMobile ? 0.92 : 0.84})`);
          scrim.addColorStop(0.62, `rgba(${palette.scrimRgb}, ${isMobile ? 0.62 : 0.44})`);
          scrim.addColorStop(1, `rgba(${palette.scrimRgb}, 0)`);
          cachedDftScrim = scrim;
          cachedDftScrimKey = scrimKey;
        }
        ctx.fillStyle = cachedDftScrim;
        ctx.fillRect(0, 0, w, h);
        ctx.restore();

        // Bottom thin E(z) potential well & SCF convergence trace (caption rendered as crisp native DOM)
        const curveW = Math.min(w - 48, w >= 1920 ? 820 : 640);
        const curveX0 = (w - curveW) * 0.5;
        const curveYBase = h - (isMobile ? 76 : h >= 1200 ? 114 : 92);
        ctx.save();
        ctx.globalAlpha = scrimAndCurveAlpha * 0.72;

        ctx.strokeStyle = palette.strokeFaint;
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(curveX0, curveYBase);
        ctx.lineTo(curveX0 + curveW, curveYBase);
        ctx.stroke();

        const leftW = curveW * 0.46;
        const eNodeU = lerp(0.08, 0.38, easeOutCubic(clamp((p - 0.52) / 0.30, 0, 1)));
        const evalMorseY = (u: number): number => {
          const morse = Math.pow(1 - Math.exp(-3.2 * (u - 0.38)), 2) - 1;
          return curveYBase - 14 - (morse + 0.15) * 18;
        };
        ctx.strokeStyle = palette.accent;
        ctx.lineWidth = 1.15;
        ctx.beginPath();
        for (let i = 0; i <= 48; i += 1) {
          const u = i / 48;
          const sx = curveX0 + u * leftW;
          const sy = evalMorseY(u);
          if (i === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        }
        ctx.stroke();

        const minEx = curveX0 + eNodeU * leftW;
        const minEy = evalMorseY(eNodeU);
        ctx.strokeStyle = palette.accentSoft;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(minEx, minEy, 5.5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = palette.accent;
        ctx.beginPath();
        ctx.arc(minEx, minEy, 2.6, 0, Math.PI * 2);
        ctx.fill();

        const rightX0 = curveX0 + curveW * 0.54;
        const rightW = curveW * 0.46;
        ctx.strokeStyle = palette.strokeMid;
        ctx.lineWidth = 1.05;
        ctx.beginPath();
        for (let i = 0; i <= 36; i += 1) {
          const u = i / 36;
          const sx = rightX0 + u * rightW;
          const val = Math.exp(-u * 4.2) * Math.cos(u * 14) * 18 + Math.exp(-u * 3.1) * 14;
          const sy = curveYBase - 6 - val;
          if (i === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        }
        ctx.stroke();

        const scfU = (((cosmosScroll * 1.35 + timeSec * 0.18) % 1) + 1) % 1;
        const mx = rightX0 + scfU * rightW;
        const mVal = Math.exp(-scfU * 4.2) * Math.cos(scfU * 14) * 18 + Math.exp(-scfU * 3.1) * 14;
        ctx.fillStyle = palette.accent;
        ctx.beginPath();
        ctx.arc(mx, curveYBase - 6 - mVal, 2.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  },

  updateHud(frameState: RelayFrameState, hud: RelayHudBindings): void {
    const { scene } = frameState;
    const p = scene.localProgress;
    const tA = clamp(p / ACT_A_SPLIT, 0, 1);
    const { matrixEnv } = computeCoinCellMicroscopeBlend(p);

    // Headline fade-out gracefully as staggered coin-cell explosion begins
    if (scene.incomingProgress >= 1) {
      const hlOut = smoothstep(0.0, 0.14, tA);
      setLayerVisual(hud.dftHeadline, 1 - hlOut, -hlOut * 26, hlOut * 5);
    }

    // Active Hold Act 2 (01-A): clears cleanly before the microscope dive peaks
    const envA = computeActiveHoldTextEnvelope(tA, 0.08, 0.18, 0.68, 0.76);
    setLayerVisual(
      hud.dftAct2,
      scene.incomingProgress >= 1 && p < 0.38 ? envA.alpha : 0,
      (1 - envA.inP) * 18 - envA.outP * 16,
      (1 - envA.inP) * 4 + envA.outP * 4,
    );

    // Active Hold Act 4 (01-B): rises after cathode dissolves, clears at 0.835 < 0.84 BEFORE 02 pre-entry!
    const matrixAlpha = scene.incomingProgress >= 1 ? matrixEnv.alpha : 0;
    setLayerVisual(
      hud.dftMatrix,
      matrixAlpha,
      (1 - matrixEnv.inP) * 22 - matrixEnv.outP * 20,
      (1 - matrixEnv.inP) * 6 + matrixEnv.outP * 5,
    );

    // Native HTML schematic caption beneath E(z) / SCF curves
    setLayerVisual(hud.dftSchematic ?? null, matrixAlpha, 0, 0);
  },
};
