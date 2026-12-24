import {
  type Camera3D,
  type ProjectedPoint,
  clamp,
  drawCalloutLeader,
  drawDisc3D,
  drawLine3D,
  drawWaveSpring3D,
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
}

export interface CoinCellCameraResult {
  cam: Camera3D;
  baseScale: number;
  isMobile: boolean;
  isDesktop: boolean;
}

/**
 * Shared CR2032 Coin Cell camera solver ensuring sub-pixel continuity
 * across the Scene 00 (Hero Orbit) -> Scene 01 (Coin Cell DFT) handoff seam.
 */
export function computeCoinCellCamera(params: CoinCellCameraParams): CoinCellCameraResult {
  const { w, h, timeSec, px, py, slide, explode, dive } = params;
  const isMobile = w < 640;
  const isDesktop = w >= 1024;

  const cx0 = isDesktop ? w * lerp(0.755, 0.745, smoothstep(1600, 2400, w)) : w * 0.5;
  const cy0 = isDesktop ? h * 0.51 : h * (isMobile ? 0.78 : 0.72);
  const mobileShiftLeft = isMobile ? explode * (1 - dive) * w * (w < 440 ? 0.18 : 0.15) : 0;
  const cx1 = w * 0.5 - mobileShiftLeft;
  const cy1 = isMobile ? h * 0.46 : h * 0.52;

  const cx = lerp(cx0, cx1, slide);
  const cy = lerp(cy0, cy1, slide);

  const largeBoost = lerp(1, 1.11, smoothstep(1560, 2400, w));
  const baseScale = Math.min(w, h) / (isMobile ? 540 : isDesktop ? 590 : 620);
  const heroScale = isDesktop ? 1.16 : isMobile ? (w < 420 ? 0.72 : 0.80) : 0.96;
  const centerScale = isMobile ? lerp(0.92, 0.76, explode * (1 - dive)) : 1.24;
  const zoomScale = lerp(1, 5.9, dive * dive);
  const scale = lerp(heroScale, centerScale, slide) * zoomScale * baseScale * largeBoost;

  const yaw =
    lerp(timeSec * 0.22, -0.44 + timeSec * 0.07, slide) +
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
  const spread = explode * (isMobile ? 42 : 54);
  const fly = dive * dive * 360;

  interface LayerDef {
    key: keyof typeof dict.layers;
    r: number;
    z: number;
    thickness: number;
    isCathode?: boolean;
  }

  const layers: LayerDef[] = [
    { key: 'base', r: 96, z: -2.0 * spread - fly * 1.12 - (1 - explode) * 14, thickness: 15 },
    { key: 'anode', r: 80, z: -1.0 * spread - fly * 0.72 - (1 - explode) * 7, thickness: 6 },
    {
      key: 'separator',
      r: 86,
      z: -0.02 * spread + 0.08 - fly * 0.35 - (1 - explode) * 2,
      thickness: 2.5,
    },
    {
      key: 'cathode',
      r: 83,
      z: 0.92 * spread * (1 - dive) + (1 - explode) * 5,
      thickness: 6.5,
      isCathode: true,
    },
    { key: 'housing', r: 101, z: 1.9 * spread + fly * 1.18 + (1 - explode) * 13, thickness: 18 },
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
        3.4 * (0.45 + 0.55 * explode),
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
      drawDisc3D(ctx, cam, ly.z, ly.r, 60, {
        thickness: ly.thickness,
        stroke: palette.accent,
        sideStroke: palette.accent,
        fill: palette.fills.cathodeActive,
        lineWidth: lerp(1.35, 1.85, dive),
        innerRingRatio: 0.78,
        hatchLines: dive > 0.15 ? 11 : 8,
        highlightArc: palette.accent,
      });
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

  // Real-Time 3D-Projected Leader Lines (ZERO Drift!)
  if (leaderAlpha > 0.01) {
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
      const minGap = isMobile ? 40 : w >= 1920 ? 60 : 50;
      const labelYs = projected.map((item) => item.pt.y);
      for (let i = 1; i < labelYs.length; i += 1) {
        if (labelYs[i] - labelYs[i - 1] < minGap) {
          labelYs[i] = labelYs[i - 1] + minGap;
        }
      }
      const rawMid = (projected[0].pt.y + projected[projected.length - 1].pt.y) * 0.5;
      const adjMid = (labelYs[0] + labelYs[labelYs.length - 1]) * 0.5;
      const shift = clamp(rawMid - adjMid, -24, 24);
      const maxAnchorX = Math.max(...projected.map((p) => p.pt.x));

      const elbowX = isMobile
        ? Math.min(w - 148, maxAnchorX + 10)
        : Math.min(w - 280, maxAnchorX + 38);
      const labelX = isMobile
        ? Math.min(w - 138, maxAnchorX + 18)
        : Math.min(w - 245, maxAnchorX + 74);

      for (let i = 0; i < projected.length; i += 1) {
        const item = projected[i];
        const ly = item.ly;
        drawCalloutLeader(
          ctx,
          item.pt.x,
          item.pt.y,
          elbowX,
          labelX,
          labelYs[i] + shift,
          'left',
          dict.layers[ly.key],
          isMobile ? undefined : dict.layersSub[ly.key],
          palette,
          leaderAlpha,
          Boolean(ly.isCathode),
          w,
          'inline',
        );
      }
    }
  }
}
