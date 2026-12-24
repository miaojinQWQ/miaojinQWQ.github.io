import {
  type Camera3D,
  type ProjectedPoint,
  clamp,
  drawCalloutLeader,
  drawDisc3D,
  drawLine3D,
  drawWaveSpring3D,
  easeOutCubic,
  lerp,
  project3D,
  smoothstep,
} from '../../lib/canvas3d';
import { getDictionary } from '../../lib/i18n';
import type { SiteLang } from '../../lib/types';
import type { ThemePalette } from '../core/types';

export interface CoinCellCameraParams {
  w: number;
  h: number;
  timeSec: number;
  px: number;
  py: number;
  slide: number; // 0 = Hero right, 1 = Centered stage
  explode: number; // 0 = Closed cell, 1 = 5-layer explosion
  dive: number; // 0 = Macro view, 1 = Dived into active cathode
  /** Optional scroll-driven turntable yaw offset (radians) for Active Hold inspection */
  orbitYawOffset?: number;
}

export interface CoinCellCameraResult {
  cam: Camera3D;
  baseScale: number;
  isMobile: boolean;
  isDesktop: boolean;
}

export type CoinCellLayerKey = 'housing' | 'cathode' | 'separator' | 'anode' | 'base';

export interface StaggeredCoinCellState {
  layers: Record<CoinCellLayerKey, number>;
  leaders: Record<CoinCellLayerKey, number>;
  overallExplode: number;
}

export function computeCoinCellLayerSpread(w: number, h: number, explode: number): number {
  const baseSpread = w < 640 ? 42 : 54;
  const isPortraitMobile = h > w && w < 768;
  return explode * (isPortraitMobile ? baseSpread * 1.75 : baseSpread);
}

/**
 * Apple-style staggered physical disassembly curve for the 5 CR2032 layers.
 * Outer shells open first so internal electrodes peel out cleanly with strict
 * zero Z-interpenetration across the entire scroll range:
 * housing [0.00..0.30] -> cathode [0.07..0.39] -> base [0.11..0.45]
 * -> separator [0.13..0.43] -> anode [0.18..0.52].
 * Leaders retract cleanly across [0.70..0.78] prior to the cathode dive.
 */
export function computeStaggeredCoinCellState(tA: number): StaggeredCoinCellState {
  const t = clamp(tA, 0, 1);
  const housing = easeOutCubic(clamp((t - 0.0) / 0.30, 0, 1));
  const cathode = easeOutCubic(clamp((t - 0.07) / 0.32, 0, 1));
  const base = easeOutCubic(clamp((t - 0.11) / 0.34, 0, 1));
  const separator = easeOutCubic(clamp((t - 0.13) / 0.30, 0, 1));
  const anode = easeOutCubic(clamp((t - 0.18) / 0.34, 0, 1));

  const layers: Record<CoinCellLayerKey, number> = {
    housing,
    cathode,
    separator,
    anode,
    base,
  };

  const leaderExit = 1 - smoothstep(0.70, 0.78, t);
  const leaders: Record<CoinCellLayerKey, number> = {
    housing: smoothstep(0.55, 0.95, housing) * leaderExit,
    cathode: smoothstep(0.55, 0.95, cathode) * leaderExit,
    separator: smoothstep(0.55, 0.95, separator) * leaderExit,
    anode: smoothstep(0.55, 0.95, anode) * leaderExit,
    base: smoothstep(0.55, 0.95, base) * leaderExit,
  };

  const overallExplode = (housing + cathode + separator + anode + base) / 5;
  return { layers, leaders, overallExplode };
}

export function computeCoinCellLayerZ(
  w: number,
  h: number,
  layers: Record<CoinCellLayerKey, number>,
  dive: number,
): Record<CoinCellLayerKey, number> {
  const fly = dive * dive * 360;
  const sBase = computeCoinCellLayerSpread(w, h, layers.base);
  const sAnode = computeCoinCellLayerSpread(w, h, layers.anode);
  const sSep = computeCoinCellLayerSpread(w, h, layers.separator);
  const sCathode = computeCoinCellLayerSpread(w, h, layers.cathode);
  const sHousing = computeCoinCellLayerSpread(w, h, layers.housing);
  return {
    base: -2.0 * sBase - fly * 1.12 - (1 - layers.base) * 14,
    anode: -1.0 * sAnode - fly * 0.72 - (1 - layers.anode) * 7,
    separator: -0.02 * sSep + 0.08 - fly * 0.35 - (1 - layers.separator) * 2,
    cathode: 0.92 * sCathode * (1 - dive) + (1 - layers.cathode) * 5,
    housing: 1.9 * sHousing + fly * 1.18 + (1 - layers.housing) * 13,
  };
}

/**
 * Shared CR2032 Coin Cell camera solver ensuring sub-pixel continuity
 * across the Scene 00 (Hero Orbit) -> Scene 01 (Coin Cell DFT) handoff seam.
 */
export function computeCoinCellCamera(params: CoinCellCameraParams): CoinCellCameraResult {
  const { w, h, timeSec, px, py, slide, explode, dive } = params;
  const isMobile = w < 640;
  const isPortraitMobile = h > w && w < 768;
  const isDesktop = w >= 1024;

  const cx0 = isDesktop ? w * lerp(0.755, 0.745, smoothstep(1600, 2400, w)) : w * 0.5;
  const cy0 = isDesktop ? h * 0.51 : h * (isMobile ? 0.78 : 0.72);
  const mobileShiftLeft = isMobile
    ? explode * (1 - dive) * w * (w < 440 ? 0.18 : 0.15)
    : isPortraitMobile
      ? explode * (1 - dive) * w * 0.08
      : 0;
  const cx1 = w * 0.5 - mobileShiftLeft;
  const cy1 = isPortraitMobile
    ? h * lerp(0.45, 0.39, explode * (1 - dive))
    : isMobile
      ? h * 0.46
      : h * 0.52;

  const cx = lerp(cx0, cx1, slide);
  const cy = lerp(cy0, cy1, slide);

  const largeBoost = lerp(1, 1.15, smoothstep(1560, 2400, w));
  const baseScale = Math.min(w, h) / (isMobile ? 540 : isDesktop ? 590 : 620);
  const heroScale = isDesktop ? 1.16 : isMobile ? (w < 420 ? 0.72 : 0.80) : 0.96;
  const centerScale = isMobile ? lerp(0.92, 0.76, explode * (1 - dive)) : 1.24;
  const zoomScale = lerp(1, 5.9, dive * dive);
  const scale = lerp(heroScale, centerScale, slide) * zoomScale * baseScale * largeBoost;

  const yaw =
    lerp(timeSec * 0.22, -0.44 + timeSec * 0.05, slide) +
    (params.orbitYawOffset ?? 0) +
    px * lerp(0.24, 0.16, slide);
  const pitch =
    lerp(1.06, 1.14, explode) * (1 - dive * 0.78) + py * lerp(0.14, 0.08, slide);

  return {
    cam: {
      cx,
      cy,
      scale,
      yaw,
      pitch,
      fov: 720,
      camZ: 640,
    },
    baseScale,
    isMobile,
    isDesktop,
  };
}

export interface CoinCellRenderOptions {
  w: number;
  h: number;
  explode: number;
  dive: number;
  coinAlpha: number;
  leaderAlpha: number;
  palette: ThemePalette;
  lang: SiteLang;
  /** Optional normalized scroll phase driving subtle cathode grid shimmer */
  scrollPhase?: number;
  /** Optional per-layer explode factors (defaults to scalar `explode`) */
  layerExplodes?: Record<CoinCellLayerKey, number>;
  /** Optional per-layer leader alphas & progressive extension (defaults to scalar `leaderAlpha`) */
  layerLeaders?: Record<CoinCellLayerKey, number>;
}

let cachedCoinGlowKey = '';
let cachedCoinGlow: CanvasGradient | null = null;

/**
 * Renders the open-frame 5-layer CR2032 electrochemical coin cell
 * (Structural Base + Wave Spring, Anode & Collector, Porous Separator,
 * Ice-Blue Active Cathode, Outer Housing + Gasket + "+" Stamp),
 * ambient backlight glow, and real-time 3D-projected leader lines.
 */
export function drawCoinCellAssembly3D(
  ctx: CanvasRenderingContext2D,
  cam: Camera3D,
  opts: CoinCellRenderOptions,
): void {
  const { w, h, explode, dive, coinAlpha, leaderAlpha, palette, lang } = opts;
  if (coinAlpha <= 0.01) return;

  const isMobile = w < 640;
  const isPortraitMobile = h > w && w < 768;
  const dict = getDictionary(lang).order.oneShot;

  // Subtle single-point cold backlight behind coin cell (cached by position/radius/theme)
  if (dive < 0.7) {
    ctx.save();
    const glowR = Math.max(120, Math.min(w, h) * 0.36);
    const gx = Math.round(cam.cx);
    const gy = Math.round(cam.cy);
    const gr = Math.round(glowR);
    const glowKey = `${gx}|${gy}|${gr}|${palette.isDark ? 1 : 0}`;
    if (!cachedCoinGlow || cachedCoinGlowKey !== glowKey) {
      const grd = ctx.createRadialGradient(gx, gy, 4, gx, gy, gr);
      grd.addColorStop(0, palette.accentGlow);
      grd.addColorStop(1, 'rgba(0,0,0,0)');
      cachedCoinGlow = grd;
      cachedCoinGlowKey = glowKey;
    }
    ctx.globalAlpha = coinAlpha * (1 - dive * 0.9);
    ctx.fillStyle = cachedCoinGlow;
    ctx.fillRect(cam.cx - glowR, cam.cy - glowR, glowR * 2, glowR * 2);
    ctx.restore();
  }

  // 5 macro electrochemical assemblies along Z (bottom -> top)
  const resolvedLayers: Record<CoinCellLayerKey, number> = opts.layerExplodes ?? {
    housing: explode,
    cathode: explode,
    separator: explode,
    anode: explode,
    base: explode,
  };
  const resolvedLeaders: Record<CoinCellLayerKey, number> = opts.layerLeaders ?? {
    housing: leaderAlpha,
    cathode: leaderAlpha,
    separator: leaderAlpha,
    anode: leaderAlpha,
    base: leaderAlpha,
  };
  const zByKey = computeCoinCellLayerZ(w, h, resolvedLayers, dive);

  interface LayerDef {
    key: keyof typeof dict.layers;
    r: number;
    z: number;
    thickness: number;
    isCathode?: boolean;
  }

  const layers: LayerDef[] = [
    { key: 'base', r: 96, z: zByKey.base, thickness: 15 },
    { key: 'anode', r: 80, z: zByKey.anode, thickness: 6 },
    { key: 'separator', r: 86, z: zByKey.separator, thickness: 2.5 },
    { key: 'cathode', r: 83, z: zByKey.cathode, thickness: 6.5, isCathode: true },
    { key: 'housing', r: 101, z: zByKey.housing, thickness: 18 },
  ];

  ctx.save();
  ctx.globalAlpha = coinAlpha;

  if (explode > 0.12 && dive < 0.2) {
    drawLine3D(
      ctx,
      cam,
      [0, 0, layers[0].z - 12],
      [0, 0, layers[4].z + 12],
      palette.strokeFaint,
      0.75,
      [3, 5],
    );
  }

  for (let i = 0; i < layers.length; i += 1) {
    const ly = layers[i];
    const layerFade = ly.isCathode ? 1 : 1 - smoothstep(0.18, 0.78, dive);
    if (layerFade <= 0.02) continue;

    ctx.save();
    ctx.globalAlpha = coinAlpha * layerFade;

    if (ly.key === 'base') {
      drawDisc3D(ctx, cam, ly.z, ly.r, 56, {
        thickness: ly.thickness,
        stroke: palette.strokePrimary,
        sideStroke: palette.strokeMid,
        fill: palette.surfaceFill,
        lineWidth: 1.1,
        innerRingRatio: 0.84,
      });
      drawWaveSpring3D(
        ctx,
        cam,
        ly.z + ly.thickness * 0.52,
        70,
        3.4 * (0.45 + 0.55 * resolvedLayers.base),
        6,
        72,
        palette.strokeMid,
        1.0,
      );
    } else if (ly.key === 'anode') {
      drawDisc3D(ctx, cam, ly.z, ly.r, 52, {
        thickness: ly.thickness,
        stroke: palette.strokePrimary,
        sideStroke: palette.strokeMid,
        fill: palette.surfaceFill,
        lineWidth: 0.95,
        innerRingRatio: 0.62,
        highlightArc: palette.strokePrimary,
      });
    } else if (ly.key === 'separator') {
      drawDisc3D(ctx, cam, ly.z, ly.r, 52, {
        thickness: ly.thickness,
        stroke: palette.strokeMid,
        sideStroke: palette.strokeFaint,
        fill: palette.fills.separatorMembrane,
        lineWidth: 0.85,
        dashed: [4, 3],
        porousDots: true,
        hatchLines: 7,
      });
    } else if (ly.key === 'cathode') {
      const shimmer = 0.5 + 0.5 * Math.sin((opts.scrollPhase ?? 0) * Math.PI * 6 + 0.6);
      drawDisc3D(ctx, cam, ly.z, ly.r, 60, {
        thickness: ly.thickness,
        stroke: palette.accent,
        sideStroke: palette.accent,
        fill: palette.fills.cathodeActive,
        lineWidth: lerp(1.35, 1.85, dive) + (resolvedLayers.cathode > 0.5 ? shimmer * 0.25 : 0),
        innerRingRatio: 0.72 + shimmer * 0.08,
        hatchLines: dive > 0.15 ? 11 : 8,
        highlightArc: palette.accent,
      });
      if (resolvedLayers.cathode > 0.5 && dive < 0.4) {
        const sweepU = ((opts.scrollPhase ?? 0) * 2.2) % 1;
        const ySweep = (sweepU * 2 - 1) * ly.r * 0.72;
        const halfChord = Math.sqrt(Math.max(0, ly.r * ly.r - ySweep * ySweep)) * 0.9;
        if (halfChord > 6) {
          ctx.save();
          ctx.globalAlpha *= (1 - Math.abs(sweepU - 0.5) * 1.6) * 0.68;
          drawLine3D(
            ctx,
            cam,
            [-halfChord, ySweep, ly.z + ly.thickness * 0.54],
            [halfChord, ySweep, ly.z + ly.thickness * 0.54],
            palette.accent,
            1.4,
          );
          ctx.restore();
        }
      }
    } else if (ly.key === 'housing') {
      drawDisc3D(ctx, cam, ly.z - ly.thickness * 0.52, ly.r * 0.93, 56, {
        thickness: 2.5,
        stroke: palette.strokeMid,
        sideStroke: palette.strokeFaint,
        lineWidth: 0.8,
        dashed: [2, 3],
      });
      drawDisc3D(ctx, cam, ly.z, ly.r, 64, {
        thickness: ly.thickness,
        stroke: palette.strokePrimary,
        sideStroke: palette.strokeMid,
        fill: palette.surfaceFill,
        lineWidth: 1.25,
        innerRingRatio: 0.88,
        highlightArc: palette.strokePrimary,
      });
      const zTop = ly.z + ly.thickness * 0.52;
      drawDisc3D(ctx, cam, zTop, ly.r * 0.72, 48, {
        stroke: palette.strokeFaint,
        lineWidth: 0.75,
      });
      drawLine3D(ctx, cam, [-13, 0, zTop], [13, 0, zTop], palette.strokeMid, 1.15);
      drawLine3D(ctx, cam, [0, -13, zTop], [0, 13, zTop], palette.strokeMid, 1.15);
    }

    ctx.restore();
  }
  ctx.restore();

  // Real-Time 3D-Projected Leader Lines (ZERO Drift, Progressive Per-Layer Extension!)
  const maxLeader = Math.max(
    leaderAlpha,
    resolvedLeaders.housing,
    resolvedLeaders.cathode,
    resolvedLeaders.separator,
    resolvedLeaders.anode,
    resolvedLeaders.base,
  );
  if (maxLeader > 0.01) {
    const rightTheta = -cam.yaw;
    const cosR = Math.cos(rightTheta);
    const sinR = Math.sin(rightTheta);

    const projected = layers
      .map((ly) => {
        const pt = project3D([cosR * ly.r, sinR * ly.r, ly.z], cam);
        return pt ? { ly, pt } : null;
      })
      .filter((x): x is { ly: LayerDef; pt: ProjectedPoint } => x !== null)
      .sort((a, b) => a.pt.y - b.pt.y);

    if (projected.length > 0) {
      const minGap = isPortraitMobile ? 58 : isMobile ? 42 : w >= 2300 ? 74 : w >= 1920 ? 66 : 54;
      const labelYs = projected.map((item) => item.pt.y);
      for (let i = 1; i < labelYs.length; i += 1) {
        if (labelYs[i] - labelYs[i - 1] < minGap) {
          labelYs[i] = labelYs[i - 1] + minGap;
        }
      }
      const rawMid = (projected[0].pt.y + projected[projected.length - 1].pt.y) * 0.5;
      const adjMid = (labelYs[0] + labelYs[labelYs.length - 1]) * 0.5;
      const shiftCap = isPortraitMobile ? 60 : 24;
      const shift = clamp(rawMid - adjMid, -shiftCap, shiftCap);
      const maxAnchorX = Math.max(...projected.map((p) => p.pt.x));

      const elbowX = isMobile
        ? Math.min(w - 160, maxAnchorX + 10)
        : Math.min(w - 320, maxAnchorX + 42);
      const labelX = isMobile
        ? Math.min(w - 148, maxAnchorX + 18)
        : Math.min(w - 280, maxAnchorX + 80);

      for (let i = 0; i < projected.length; i += 1) {
        const item = projected[i];
        const ly = item.ly;
        const lAlpha = resolvedLeaders[ly.key];
        if (lAlpha <= 0.01) continue;
        const ext = lerp(0.55, 1.0, easeOutCubic(clamp(lAlpha, 0, 1)));
        drawCalloutLeader(
          ctx,
          item.pt.x,
          item.pt.y,
          lerp(item.pt.x, elbowX, ext),
          lerp(item.pt.x, labelX, ext),
          labelYs[i] + shift,
          'left',
          dict.layers[ly.key],
          isMobile ? undefined : dict.layersSub[ly.key],
          palette,
          lAlpha,
          Boolean(ly.isCathode),
          w,
          'inline',
        );
      }
    }
  }
}
