import {
  lerp,
  project3D,
  smoothstep,
} from '../../lib/canvas3d';
import { setLayerVisual } from '../core/hud-utils';
import type {
  HandoffState,
  RelayFrameState,
  RelayHudBindings,
  RelayScenePlugin,
} from '../core/types';
import { computeCoinCellCamera, drawCoinCellAssembly3D } from '../primitives/coin-cell';

function drawMicroOrbitMolecule(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  angle: number,
  stroke: string,
  accent: string,
): void {
  const pts: [number, number][] = [];
  for (let i = 0; i < 4; i += 1) {
    const a = angle + (i * Math.PI * 2) / 3;
    if (i === 0) pts.push([x, y]);
    else pts.push([x + Math.cos(a) * r, y + Math.sin(a) * r * 0.85]);
  }
  ctx.save();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  for (let i = 1; i < 4; i += 1) {
    ctx.moveTo(pts[0][0], pts[0][1]);
    ctx.lineTo(pts[i][0], pts[i][1]);
  }
  ctx.stroke();

  for (let i = 0; i < 4; i += 1) {
    ctx.beginPath();
    ctx.arc(pts[i][0], pts[i][1], i === 0 ? 3.2 : 2.1, 0, Math.PI * 2);
    ctx.fillStyle = i === 0 ? accent : stroke;
    ctx.fill();
  }
  ctx.restore();
}

function drawMicroOrbitChip(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  half: number,
  angle: number,
  stroke: string,
  accent: string,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle * 0.3);
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 0.85;
  ctx.strokeRect(-half, -half, half * 2, half * 2);
  ctx.strokeStyle = accent;
  ctx.strokeRect(-half * 0.45, -half * 0.45, half * 0.9, half * 0.9);
  ctx.strokeStyle = stroke;
  ctx.beginPath();
  for (let i = -1; i <= 1; i += 1) {
    const o = i * half * 0.55;
    ctx.moveTo(o, -half);
    ctx.lineTo(o, -half - 4.5);
    ctx.moveTo(o, half);
    ctx.lineTo(o, half + 4.5);
    ctx.moveTo(-half, o);
    ctx.lineTo(-half - 4.5, o);
    ctx.moveTo(half, o);
    ctx.lineTo(half + 4.5, o);
  }
  ctx.stroke();
  ctx.restore();
}

function drawMicroLogicRing(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  angle: number,
  stroke: string,
  accent: string,
): void {
  ctx.save();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y, r * 0.58, angle, angle + Math.PI * 1.45);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1.05;
  ctx.stroke();

  const p1x = x + Math.cos(angle) * r;
  const p1y = y + Math.sin(angle) * r;
  const p2x = x + Math.cos(angle + Math.PI) * r * 0.58;
  const p2y = y + Math.sin(angle + Math.PI) * r * 0.58;
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.arc(p1x, p1y, 2, 0, Math.PI * 2);
  ctx.arc(p2x, p2y, 1.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * Scene 00 — Hero Floating CR2032 Coin Cell & Preview Mini-Wireframe Orbit.
 * Owns localProgress [0, 1]: rests on the right half of the opening viewport,
 * glides smoothly to dead-center while dispersing its preview orbit, and hands
 * off the centered coin cell pose cleanly into Scene 01 via `handoff.coinCell`.
 */
export const heroOrbitScene: RelayScenePlugin = {
  id: 'hero-orbit',
  navAnchor: 'order-hero',
  trackSelector: '[data-relay-scene="hero-orbit"]',
  trackMode: 'viewport',
  rulerIndex: 0,
  defaultJumpProgress: 0,
  pacing: {
    // Spaced by how much the picture changes: busy moments get more distance, still ones less
    knots: [
      [0, 0], [75, 0.215], [150, 0.391], [225, 0.67], [300, 0.985], [328, 1],
    ],
    beats: [
      // Opening screen
      { from: 0, to: 10, rest: 0 },
      // Chapter title over the closed battery
      { from: 288, to: 312, enter: { sec: 1.0, feel: 'settle' } },
    ],
  },

  render(ctx: CanvasRenderingContext2D, frameState: RelayFrameState, handoff: HandoffState): void {
    const { w, h, timeSec, px, py, palette, lang, scene } = frameState;
    const p = scene.localProgress;
    const slide = smoothstep(0.02, 0.96, p);

    const { cam, baseScale, isMobile, isDesktop } = computeCoinCellCamera({
      w,
      h,
      timeSec,
      px,
      py,
      slide,
      explode: 0,
      dive: 0,
    });

    // Always publish latest coin cell baton pose for Scene 01
    handoff.coinCell = {
      cam,
      center: [0, 0, 0],
      scale: cam.scale,
      settled: p >= 0.96,
    };

    // Once Scene 01 begins (transitionAlpha === 0), Scene 01 takes sole render ownership
    if (scene.transitionAlpha <= 0.001) return;

    handoff.activeAnchor3D = [0, 0, 0];
    handoff.activeScreenAnchor = project3D([0, 0, 0], cam);

    // Hero orbiting mini-wireframes (ultra-low opacity, wide orbit, disperse on slide)
    const heroOrbAlpha = (1 - smoothstep(0.0536, 0.6429, p)) * (isMobile ? 0.72 : 1);
    if (heroOrbAlpha > 0.01) {
      const largeOrbBoost = lerp(1, 1.1, smoothstep(1560, 2400, w));
      const rx =
        (isDesktop ? 195 : isMobile ? 132 : 165) *
        baseScale *
        largeOrbBoost *
        lerp(1, 1.65, slide);
      const ry = rx * 0.62;
      ctx.save();
      ctx.globalAlpha = heroOrbAlpha * 0.18;
      ctx.strokeStyle = palette.strokeMid;
      ctx.lineWidth = 0.75;
      ctx.setLineDash([3, 6]);
      ctx.beginPath();
      ctx.ellipse(cam.cx, cam.cy, rx, ry, -0.18, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      const orbBase = timeSec * 0.16;
      const orbPt = (ang: number): [number, number] => {
        const lx = Math.cos(ang) * rx;
        const ly = Math.sin(ang) * ry;
        const ca = Math.cos(-0.18);
        const sa = Math.sin(-0.18);
        return [cam.cx + lx * ca - ly * sa, cam.cy + lx * sa + ly * ca];
      };

      ctx.save();
      ctx.globalAlpha = heroOrbAlpha * 0.34;
      const pMol = orbPt(orbBase - 0.5);
      drawMicroOrbitMolecule(
        ctx,
        pMol[0],
        pMol[1],
        (isMobile ? 10 : 13) * largeOrbBoost,
        timeSec * 0.35,
        palette.strokePrimary,
        palette.accent,
      );

      const pRing = orbPt(orbBase + 1.62);
      drawMicroLogicRing(
        ctx,
        pRing[0],
        pRing[1],
        (isMobile ? 11 : 14) * largeOrbBoost,
        -timeSec * 0.45,
        palette.strokePrimary,
        palette.accent,
      );

      const pChip = orbPt(orbBase + 3.72);
      drawMicroOrbitChip(
        ctx,
        pChip[0],
        pChip[1],
        (isMobile ? 9 : 11.5) * largeOrbBoost,
        timeSec * 0.25,
        palette.strokePrimary,
        palette.accent,
      );
      ctx.restore();
    }

    drawCoinCellAssembly3D(ctx, cam, {
      w,
      h,
      explode: 0,
      dive: 0,
      coinAlpha: 1,
      leaderAlpha: 0,
      palette,
      lang,
    });
  },

  updateHud(frameState: RelayFrameState, hud: RelayHudBindings): void {
    const p = frameState.scene.localProgress;
    // 00 Hero personal copy smoothly leaves upward as coin cell slides center; pointer-events disabled once hidden
    const heroOut = smoothstep(0.04, 0.56, p);
    setLayerVisual(hud.heroCopy, 1 - heroOut, -heroOut * 54, heroOut * 7);

    // Pre-emerge Scene 01 headline above newly centered coin cell before handoff
    if (frameState.scene.transitionAlpha > 0) {
      const hlIn = smoothstep(0.58, 0.98, p);
      setLayerVisual(hud.dftHeadline, hlIn, (1 - hlIn) * 26, (1 - hlIn) * 6);
    }
  },
};
