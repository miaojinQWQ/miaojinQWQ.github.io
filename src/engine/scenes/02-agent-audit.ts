import {
  CANVAS_MONO_FONT_FAMILY,
  type Camera3D,
  type ProjectedPoint,
  type Vec3,
  clamp,
  drawCubicBezier3D,
  drawLine3D,
  drawPolyline3D,
  drawTiltedPlane3D,
  easeInOutCubic,
  easeOutCubic,
  evalCubicBezier3D,
  getCanvasMonoFontSize,
  lerp,
  project3D,
  smoothstep,
} from '../../lib/canvas3d';
import { getDictionary } from '../../lib/i18n';
import { computeActiveHoldTextEnvelope, setLayerVisual } from '../core/hud-utils';
import type {
  CpuCoreHandoff,
  HandoffState,
  RelayFrameState,
  RelayHudBindings,
  RelayScenePlugin,
} from '../core/types';
import { drawFlagshipCpu3D } from '../primitives/flagship-cpu';

const TRIAD_POS: Vec3 = [-212, 0, 14];
const GUARD_X = -114;
const GATE_XS: [number, number, number, number, number] = [-82, -46, -10, 26, 62];
const CPU_WORLD_POS: Vec3 = [190, 0, 6];
const CPU_WORLD_SIZE: Vec3 = [110, 120, 12];

// Zero-gap continuous pre-entry weight matched to 0.16 * 2200 / 1500 (~1:1 pixel velocity)
const PRE_WEIGHT = 0.24;

function drawLockBracket3D(
  ctx: CanvasRenderingContext2D,
  pt: ProjectedPoint,
  half: number,
  color: string,
  lineWidth: number,
  withCrosshair = false,
): void {
  const c = half * 0.38;
  const x0 = pt.x - half;
  const x1 = pt.x + half;
  const y0 = pt.y - half;
  const y1 = pt.y + half;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.beginPath();
  ctx.moveTo(x0, y0 + c); ctx.lineTo(x0, y0); ctx.lineTo(x0 + c, y0);
  ctx.moveTo(x1 - c, y0); ctx.lineTo(x1, y0); ctx.lineTo(x1, y0 + c);
  ctx.moveTo(x1, y1 - c); ctx.lineTo(x1, y1); ctx.lineTo(x1 - c, y1);
  ctx.moveTo(x0 + c, y1); ctx.lineTo(x0, y1); ctx.lineTo(x0, y1 - c);
  if (withCrosshair) {
    const gap = half * 0.34;
    const ext = half * 1.28;
    ctx.moveTo(pt.x - ext, pt.y); ctx.lineTo(pt.x - gap, pt.y);
    ctx.moveTo(pt.x + gap, pt.y); ctx.lineTo(pt.x + ext, pt.y);
    ctx.moveTo(pt.x, pt.y - ext); ctx.lineTo(pt.x, pt.y - gap);
    ctx.moveTo(pt.x, pt.y + gap); ctx.lineTo(pt.x, pt.y + ext);
  }
  ctx.stroke();
  ctx.restore();
}

function rotTiltedOrbit(r: number, angle: number, tiltX: number, tiltY: number): Vec3 {
  const lx = Math.cos(angle) * r;
  const ly = Math.sin(angle) * r;
  const cx = Math.cos(tiltX);
  const sx = Math.sin(tiltX);
  const y1 = ly * cx;
  const z1 = ly * sx;
  const cy = Math.cos(tiltY);
  const sy = Math.sin(tiltY);
  const x2 = lx * cy + z1 * sy;
  const z2 = -lx * sy + z1 * cy;
  return [x2, y1, z2];
}

function drawHeterogeneousAgentGlyph(
  ctx: CanvasRenderingContext2D,
  pt: ProjectedPoint,
  kind: 0 | 1 | 2,
  radius: number,
  stroke: string,
  accent: string,
  fill: string,
): void {
  ctx.save();
  ctx.translate(pt.x, pt.y);

  if (kind === 0) {
    ctx.beginPath();
    ctx.arc(0, 0, radius * 1.15, 0, Math.PI * 2);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 0.9;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, -radius * 0.78);
    ctx.lineTo(radius * 0.78, 0);
    ctx.lineTo(0, radius * 0.78);
    ctx.lineTo(-radius * 0.78, 0);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(1.8, radius * 0.28), 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 1) {
    ctx.beginPath();
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2 - Math.PI / 6;
      const hx = Math.cos(a) * radius * 0.95;
      const hy = Math.sin(a) * radius * 0.95;
      if (i === 0) ctx.moveTo(hx, hy);
      else ctx.lineTo(hx, hy);
    }
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.15;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.42, 0, Math.PI * 2);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 0.95;
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.96, 0.25, Math.PI - 0.25);
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.25;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.96, Math.PI + 0.25, Math.PI * 2 - 0.25);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.25;
    ctx.stroke();

    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.56, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 0.9;
    ctx.stroke();

    ctx.fillStyle = stroke;
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(1.5, radius * 0.22), 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

export function computeAgentStageCamera(
  w: number,
  h: number,
  px: number,
  py: number,
): Camera3D {
  const isMobile = w < 640;
  const k0 = 820 / 760;
  const targetFracW = isMobile ? 0.90 : w < 1024 ? 0.84 : 0.79;
  const targetFracH = isMobile ? 0.42 : 0.58;
  const scaleByW = (w * targetFracW) / (517 * 0.98 * k0);
  const scaleByH = (h * targetFracH) / (215 * k0);
  // No upper pixel cap so 2K/4K viewports render the full corridor at ~77%-82% width
  const stageScale = Math.max(0.45, Math.min(scaleByW, scaleByH));

  return {
    cx: w * 0.5,
    cy: h * (isMobile ? 0.63 : 0.625),
    scale: stageScale,
    yaw: -0.20 + px * 0.09,
    pitch: 1.02 + py * 0.06,
    fov: 820,
    camZ: 760,
  };
}

function computeLocalCursor(scene: RelayFrameState['scene']): number {
  return (scene.preEntryProgress - 1) * PRE_WEIGHT + scene.localProgress;
}

let lastTelemetryKey = '';
let cachedAgentGlowKey = '';
let cachedAgentGlow: CanvasGradient | null = null;

/**
 * Scene 02 — Molecular Bezier Reassembly -> Multi-Agent Adversarial Debate Triad ->
 * submit_guard -> 5-Step Periodic Physics Audit Corridor -> 3D Flagship Compute Core.
 *
 * Receives molecular vertices from `handoff.particles` and passes the live 3D Compute
 * Core baton (`handoff.cpuCore`) cleanly to Scene 03.
 */
export const agentAuditScene: RelayScenePlugin = {
  id: 'agent-audit',
  navAnchor: 'order-agent',
  trackSelector: '[data-relay-scene="agent-audit"]',
  trackMode: 'continuous',
  rulerIndex: 2,
  rulerHandoff: (scene) => scene.preEntryProgress >= 0.50,
  preEntryFraction: 0.16,
  defaultJumpProgress: 0.42,
  pacing: {
    // Spaced by how much the picture changes: busy moments get more distance, still ones less
    knots: [
      [0, 0], [44, 0.058], [124, 0.096], [204, 0.144], [284, 0.212], [384, 0.254],
      [484, 0.308], [584, 0.364], [684, 0.42], [794, 0.485], [904, 0.545], [1014, 0.598],
      [1124, 0.667], [1206, 0.739], [1289, 0.818], [1372, 0.866], [1454, 0.944], [1536, 0.967],
      [1619, 0.992], [1640, 1],
    ],
    beats: [
      // Debate settled: spec frozen, guard passed, nothing wrong yet
      { from: 272, to: 296, enter: { sec: 1.7, feel: 'steady' } },
      // Audit intercepts the bad result
      { from: 672, to: 696, enter: { sec: 1.2, feel: 'steady' } },
      // Every gate verified, just before the text leaves at 0.68
      { from: 1112, to: 1136, enter: { sec: 1.4, feel: 'steady' } },
    ],
  },

  dispose(): void {
    lastTelemetryKey = '';
    cachedAgentGlowKey = '';
    cachedAgentGlow = null;
  },

  render(ctx: CanvasRenderingContext2D, frameState: RelayFrameState, handoff: HandoffState): void {
    const { w, h, timeSec, px, py, palette, lang, scene, suppressTransients } = frameState;
    const baseCam = computeAgentStageCamera(w, h, px, py);
    const s = computeLocalCursor(scene);
    const handoffOut = Math.max(scene.outgoingProgress, frameState.nextScene?.preEntryProgress ?? 0);

    const cpuWaveP = smoothstep(0.48, 0.70, s);
    const cpuPulse = smoothstep(0.52, 0.70, s);
    const isOutHandoff = handoffOut > 0;

    const cpuHandoff: CpuCoreHandoff = {
      cam: baseCam,
      worldCenter: CPU_WORLD_POS,
      size: CPU_WORLD_SIZE,
      screenAnchor: project3D(CPU_WORLD_POS, baseCam),
      waveP: Math.max(cpuWaveP, isOutHandoff ? 1 : 0),
      pulseStrength: Math.max(cpuPulse, isOutHandoff ? 0.88 : 0),
    };
    // Always publish live Compute Core baton so downstream Scene 03 tracks live parallax & resize
    handoff.cpuCore = cpuHandoff;

    // Completely idle before pre-entry or once zero-gap handoff finishes
    if ((scene.preEntryProgress <= 0 && scene.incomingProgress <= 0) || scene.outgoingProgress >= 0.999) {
      return;
    }

    const isNarrow = w < 640;
    const dict = getDictionary(lang).order.agentStage;
    const stageScale = baseCam.scale;
    const monoFontPx = getCanvasMonoFontSize(w);
    const monoFont = `500 ${monoFontPx}px ${CANVAS_MONO_FONT_FAMILY}`;
    const clampCenterX = (rawX: number, label: string, edgePad = isNarrow ? 16 : 24): number => {
      const halfW = ctx.measureText(label).width * 0.5;
      return Math.round(clamp(rawX, edgePad + halfW, Math.max(edgePad + halfW, w - edgePad - halfW)));
    };
    ctx.shadowBlur = 0;
    ctx.shadowColor = 'transparent';

    handoff.activeAnchor3D = CPU_WORLD_POS;
    handoff.activeScreenAnchor = cpuHandoff.screenAnchor;

    // Pure text-free morph reveal: corridor emerges smoothly AFTER particles converge
    const revealRaw = smoothstep(-0.14, 0.06, s);
    const frameReveal = easeOutCubic(clamp(revealRaw / 0.65, 0, 1));
    const laserIgnite = easeInOutCubic(smoothstep(0.55, 0.92, revealRaw));

    // Outgoing leftward retreat synced seamlessly with Scene 03 preEntryProgress (0.24)
    const retreatP = easeInOutCubic(smoothstep(0.0, 0.70, handoffOut));
    const retreatAlpha = 1 - retreatP;
    const sceneAlpha = frameReveal * retreatAlpha;

    const retreatCam: Camera3D = {
      ...baseCam,
      cx: baseCam.cx - retreatP * w * 0.14,
      scale: baseCam.scale * lerp(1, 0.76, retreatP),
      camZ: baseCam.camZ + retreatP * 180,
    };

    // --- Relay 01 -> 02: Pure 3.5-4 Tick Molecular Bezier Convergence into Debate Triad ---
    const morphT = smoothstep(-0.24, -0.03, s);
    const sourceMolPoints = handoff.particles;
    if (!suppressTransients && s >= -0.24 && s < 0 && sourceMolPoints.length > 0) {
      const trailFade = 1 - smoothstep(-0.06, 0.0, s);
      const triadScreen = project3D(TRIAD_POS, baseCam);
      if (triadScreen) {
        ctx.save();
        for (let i = 0; i < sourceMolPoints.length; i += 1) {
          const sp = sourceMolPoints[i];
          const delay = (i % 9) * 0.025;
          const p = easeInOutCubic(clamp((morphT - delay) / (1 - delay * 0.5), 0, 1));
          const ang = (i / sourceMolPoints.length) * Math.PI * 2;
          const targetX = triadScreen.x + Math.cos(ang) * 42 * stageScale;
          const targetY = triadScreen.y + Math.sin(ang) * 30 * stageScale;

          const ctrl1X = lerp(sp.screenX, targetX, 0.32);
          const ctrl1Y = sp.screenY - (i % 2 === 0 ? 1 : -1) * 90;
          const ctrl2X = lerp(sp.screenX, targetX, 0.72);
          const ctrl2Y = targetY + (i % 2 === 0 ? -42 : 42);

          const posAt = (u: number): [number, number] => {
            const v = 1 - u;
            return [
              v * v * v * sp.screenX +
                3 * v * v * u * ctrl1X +
                3 * v * u * u * ctrl2X +
                u * u * u * targetX,
              v * v * v * sp.screenY +
                3 * v * v * u * ctrl1Y +
                3 * v * u * u * ctrl2Y +
                u * u * u * targetY,
            ];
          };

          const head = posAt(p);
          const tail = posAt(Math.max(0, p - 0.14));
          ctx.globalAlpha = trailFade * (sp.accent ? 0.88 : 0.52);
          ctx.strokeStyle = sp.accent ? palette.accent : palette.strokeMid;
          ctx.lineWidth = sp.accent ? 1.2 : 0.85;
          ctx.beginPath();
          ctx.moveTo(tail[0], tail[1]);
          ctx.lineTo(head[0], head[1]);
          ctx.stroke();

          ctx.fillStyle = sp.accent ? palette.accent : palette.textPrimary;
          ctx.beginPath();
          ctx.arc(head[0], head[1], sp.accent ? 2.1 : 1.5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    // Synthetic convergence fallback if jumped directly into incoming handoff
    if (!suppressTransients && s >= -0.20 && s < 0 && sourceMolPoints.length === 0) {
      const triadScreen = project3D(TRIAD_POS, baseCam);
      if (triadScreen) {
        ctx.save();
        const fade = 1 - smoothstep(-0.06, 0.0, s);
        for (let i = 0; i < 24; i += 1) {
          const a = (i / 24) * Math.PI * 2;
          const r = lerp(250, 42, easeOutCubic(morphT)) * stageScale;
          ctx.globalAlpha = fade * (i % 3 === 0 ? 0.75 : 0.42);
          ctx.fillStyle = i % 3 === 0 ? palette.accent : palette.strokePrimary;
          ctx.beginPath();
          ctx.arc(
            triadScreen.x + Math.cos(a) * r,
            triadScreen.y + Math.sin(a) * r * 0.65,
            1.8,
            0,
            Math.PI * 2,
          );
          ctx.fill();
        }
        ctx.restore();
      }
    }

    if (sceneAlpha > 0.008) {
      // Reversible scroll-driven 5-step audit storyline across [0.02, 0.70] (~10.5-11.5 wheel ticks)
      const auditP = clamp((s - 0.02) / 0.68, 0, 1);
      const specFreezeP = easeInOutCubic(smoothstep(0.12, 0.26, auditP));
      const guardPassP = smoothstep(0.18, 0.30, auditP);
      const defectEnv =
        smoothstep(0.30, 0.36, auditP) * (1 - smoothstep(0.64, 0.70, auditP));
      const defectActive = defectEnv > 0.008;
      const returnLoopP = clamp((auditP - 0.42) / 0.26, 0, 1);
      const reConsensusFlare =
        smoothstep(0.62, 0.68, auditP) * (1 - smoothstep(0.68, 0.78, auditP));
      const verifiedP = smoothstep(0.76, 0.88, auditP);
      const arbitrationP = smoothstep(0.74, 0.88, auditP);

      const frameStroke = palette.strokes.agentFrame;
      const gridStroke = palette.strokes.agentGrid;
      const gateBaseFill = palette.fills.gateBase;

      ctx.save();
      ctx.globalAlpha = sceneAlpha;

      // 1. LEFT: MULTI-AGENT ADVERSARIAL DEBATE TRIAD
      const orbitSpecs: {
        tiltX: number;
        tiltY: number;
        baseAngle: number;
        kind: 0 | 1 | 2;
        labelAlign: 'left' | 'center' | 'right';
        labelOff: [number, number];
      }[] = [
        {
          tiltX: lerp(0.56, 0.16, specFreezeP),
          tiltY: lerp(-0.32, -0.06, specFreezeP),
          baseAngle: 0.12,
          kind: 0,
          labelAlign: 'center',
          labelOff: [10, 30],
        },
        {
          tiltX: lerp(-0.66, -0.16, specFreezeP),
          tiltY: lerp(0.44, 0.08, specFreezeP),
          baseAngle: 2.34,
          kind: 1,
          labelAlign: 'center',
          labelOff: [-10, 20],
        },
        {
          tiltX: lerp(0.32, 0.08, specFreezeP),
          tiltY: lerp(0.76, 0.18, specFreezeP),
          baseAngle: 4.18,
          kind: 2,
          labelAlign: 'center',
          labelOff: [-10, -18],
        },
      ];

      const orbitR = lerp(60, 49, specFreezeP);
      const orbitPhase = timeSec * 0.28 + s * 6.2;
      const nodeWorlds: Vec3[] = [];
      const nodeScreens: (ProjectedPoint | null)[] = [];

      orbitSpecs.forEach((orb, idx) => {
        const pts: Vec3[] = [];
        const segs = 44;
        for (let i = 0; i <= segs; i += 1) {
          const a = (i / segs) * Math.PI * 2;
          const rel = rotTiltedOrbit(orbitR, a, orb.tiltX, orb.tiltY);
          pts.push([TRIAD_POS[0] + rel[0], TRIAD_POS[1] + rel[1], TRIAD_POS[2] + rel[2]]);
        }

        const ringColor =
          specFreezeP > 0.45 && idx === 0
            ? palette.accent
            : reConsensusFlare > 0.1
              ? palette.accent
              : idx === 0
                ? frameStroke
                : gridStroke;

        drawPolyline3D(
          ctx,
          retreatCam,
          pts,
          ringColor,
          idx === 0 ? 1.05 : 0.85,
          true,
          undefined,
          idx === 2 ? [4, 5] : undefined,
        );

        const nodeAngle = orb.baseAngle + s * 3.4 + Math.sin(orbitPhase + idx * 2.094) * 0.14;
        const nRel = rotTiltedOrbit(orbitR, nodeAngle, orb.tiltX, orb.tiltY);
        const nWorld: Vec3 = [
          TRIAD_POS[0] + nRel[0],
          TRIAD_POS[1] + nRel[1],
          TRIAD_POS[2] + nRel[2],
        ];
        nodeWorlds.push(nWorld);
        nodeScreens.push(project3D(nWorld, retreatCam));
      });

      const pairs: [number, number][] = [
        [0, 1],
        [1, 2],
        [2, 0],
      ];
      pairs.forEach(([ia, ib], pi) => {
        const a = nodeWorlds[ia];
        const b = nodeWorlds[ib];
        const mid: Vec3 = [(a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5, (a[2] + b[2]) * 0.5];
        const bow = lerp(24, 13, specFreezeP);

        const cHigh1: Vec3 = [
          lerp(a[0], mid[0], 0.55),
          lerp(a[1], mid[1], 0.55),
          lerp(a[2], mid[2], 0.55) + bow,
        ];
        const cHigh2: Vec3 = [
          lerp(b[0], mid[0], 0.55),
          lerp(b[1], mid[1], 0.55),
          lerp(b[2], mid[2], 0.55) + bow,
        ];
        const cLow1: Vec3 = [
          lerp(a[0], mid[0], 0.55),
          lerp(a[1], mid[1], 0.55),
          lerp(a[2], mid[2], 0.55) - bow * 0.72,
        ];
        const cLow2: Vec3 = [
          lerp(b[0], mid[0], 0.55),
          lerp(b[1], mid[1], 0.55),
          lerp(b[2], mid[2], 0.55) - bow * 0.72,
        ];

        const arcStroke =
          reConsensusFlare > 0.15 || specFreezeP > 0.65 ? palette.accentSoft : gridStroke;
        drawCubicBezier3D(ctx, retreatCam, a, cHigh1, cHigh2, b, 18, arcStroke, 0.9);
        drawCubicBezier3D(ctx, retreatCam, b, cLow2, cLow1, a, 18, gridStroke, 0.72, [2, 3]);

        if (laserIgnite > 0.05) {
          const uFwd = (((s * 2.2 + timeSec * 0.42 + pi * 0.31) % 1) + 1) % 1;
          const uRev = (((s * 1.9 + timeSec * 0.36 + pi * 0.47 + 0.5) % 1) + 1) % 1;
          const pFwd = project3D(evalCubicBezier3D(a, cHigh1, cHigh2, b, uFwd), retreatCam);
          const pRev = project3D(evalCubicBezier3D(b, cLow2, cLow1, a, uRev), retreatCam);

          ctx.save();
          ctx.globalAlpha = sceneAlpha * laserIgnite;
          if (pFwd) {
            ctx.fillStyle = palette.accent;
            ctx.beginPath();
            ctx.arc(pFwd.x, pFwd.y, 2.2, 0, Math.PI * 2);
            ctx.fill();
          }
          if (pRev) {
            ctx.fillStyle =
              specFreezeP < 0.45 && pi === 1 ? palette.danger : palette.textPrimary;
            ctx.beginPath();
            ctx.arc(pRev.x, pRev.y, 1.8, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }
      });

      const triadPt = project3D(TRIAD_POS, retreatCam);
      const triadFooterY = triadPt
        ? Math.round(triadPt.y + (isNarrow ? 64 : 86) * retreatCam.scale)
        : 0;
      if (triadPt) {
        const baseR = 12 * retreatCam.scale;
        ctx.fillStyle = specFreezeP > 0.3 ? palette.accent : frameStroke;
        ctx.beginPath();
        ctx.arc(triadPt.x, triadPt.y, 3.4 * retreatCam.scale, 0, Math.PI * 2);
        ctx.fill();

        if (specFreezeP > 0.05 && laserIgnite > 0.05) {
          const freezeAlpha = sceneAlpha * specFreezeP * laserIgnite;
          ctx.save();
          ctx.globalAlpha = freezeAlpha;
          ctx.strokeStyle = palette.accent;
          ctx.lineWidth = 1.45;
          ctx.beginPath();
          ctx.arc(triadPt.x, triadPt.y, baseR, 0, Math.PI * 2);
          ctx.stroke();

          ctx.globalAlpha = freezeAlpha * 0.6;
          ctx.lineWidth = 0.85;
          ctx.setLineDash([3, 3]);
          ctx.beginPath();
          ctx.arc(triadPt.x, triadPt.y, baseR * 1.48, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);

          const pulseTrig = Math.max(
            smoothstep(0.18, 0.24, auditP) * (1 - smoothstep(0.24, 0.36, auditP)),
            reConsensusFlare,
          );
          if (pulseTrig > 0.02) {
            ctx.globalAlpha = sceneAlpha * pulseTrig * 0.82;
            ctx.strokeStyle = palette.accent;
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.arc(
              triadPt.x,
              triadPt.y,
              baseR * (1.2 + (1 - pulseTrig) * 2.6),
              0,
              Math.PI * 2,
            );
            ctx.stroke();
          }
          ctx.restore();
        }

        ctx.save();
        ctx.font = monoFont;
        ctx.textAlign = 'center';
        ctx.fillStyle = isNarrow
          ? palette.textMuted
          : specFreezeP > 0.5
            ? palette.accent
            : palette.textMuted;
        const triadLbl = isNarrow ? 'TRIAD' : specFreezeP > 0.5 ? dict.specFreezeTag : dict.local;
        const clampedTriadX = clampCenterX(triadPt.x, triadLbl);
        ctx.fillText(triadLbl, clampedTriadX, triadFooterY);
        ctx.restore();
      }

      const placedNodeLabels: {
        idx: number;
        text: string;
        width: number;
        lx: number;
        ly: number;
        align: 'left' | 'center' | 'right';
      }[] = [];

      orbitSpecs.forEach((orb, idx) => {
        const pt = nodeScreens[idx];
        if (!pt) return;
        const glyphR = Math.max(5.5, 8.2 * retreatCam.scale);
        drawHeterogeneousAgentGlyph(
          ctx,
          pt,
          orb.kind,
          glyphR,
          palette.strokePrimary,
          palette.accent,
          palette.surfaceFill,
        );

        if (!isNarrow) {
          const labelText = dict.triadNodes[idx];
          ctx.font = monoFont;
          const labelW = ctx.measureText(labelText).width;
          const rawLx = pt.x + orb.labelOff[0] * retreatCam.scale;
          const lx = clampCenterX(rawLx, labelText);
          const dirY = triadPt && pt.y < triadPt.y ? -18 : 18;
          const rawLy = Math.round(pt.y + dirY * retreatCam.scale);
          const maxNodeY = triadPt ? triadFooterY - (monoFontPx + 12) : rawLy;
          placedNodeLabels.push({
            idx,
            text: labelText,
            width: labelW,
            lx,
            ly: Math.min(rawLy, maxNodeY),
            align: orb.labelAlign,
          });
        }
      });

      // Vertical de-collision pass so orbiting agent labels never overlap each other or the Triad footer
      if (!isNarrow && placedNodeLabels.length > 1) {
        const minGapY = monoFontPx + 6;
        placedNodeLabels.sort((a, b) => a.ly - b.ly);
        for (let i = 1; i < placedNodeLabels.length; i += 1) {
          const prev = placedNodeLabels[i - 1];
          const curr = placedNodeLabels[i];
          const horizOverlap =
            Math.abs(curr.lx - prev.lx) < (curr.width + prev.width) * 0.5 + 10;
          if (horizOverlap && curr.ly - prev.ly < minGapY) {
            curr.ly = prev.ly + minGapY;
          }
        }
        if (triadPt) {
          const ceilingY = triadFooterY - (monoFontPx + 12);
          for (let i = placedNodeLabels.length - 1; i >= 0; i -= 1) {
            if (placedNodeLabels[i].ly > ceilingY) {
              placedNodeLabels[i].ly = ceilingY;
              for (let j = i - 1; j >= 0; j -= 1) {
                const lower = placedNodeLabels[j + 1];
                const upper = placedNodeLabels[j];
                const horizOverlap =
                  Math.abs(lower.lx - upper.lx) < (lower.width + upper.width) * 0.5 + 10;
                if (horizOverlap && lower.ly - upper.ly < minGapY) {
                  upper.ly = lower.ly - minGapY;
                }
              }
            }
          }
        }
        placedNodeLabels.forEach((lbl) => {
          ctx.save();
          ctx.font = monoFont;
          ctx.textAlign = lbl.align;
          ctx.fillStyle = lbl.idx === 0 && specFreezeP > 0.45 ? palette.accent : palette.textMuted;
          ctx.fillText(lbl.text, lbl.lx, Math.round(lbl.ly));
          ctx.restore();
        });
      }

      // 2. MULTI-LANE JOB STREAMS: Triad -> submit_guard -> 5-Step Audit Corridor
      const laneYs = [-42, -21, 0, 21, 42];
      laneYs.forEach((ly, li) => {
        const isHeroLane = li === 2;
        const p0: Vec3 = [TRIAD_POS[0] + 46, ly * 0.36, 14];
        const p1: Vec3 = [GUARD_X - 4, ly * 0.96, 26 + (li - 2) * 4];
        const p2: Vec3 = [GATE_XS[1], ly * 0.96, 20 - (li - 2) * 3];
        const p3: Vec3 = [GATE_XS[4], ly * 0.88, 14];

        const arcColor =
          isHeroLane && defectActive
            ? palette.danger
            : isHeroLane && verifiedP > 0.2
              ? palette.accent
              : specFreezeP > 0.45 && Math.abs(li - 2) <= 1
                ? palette.accentSoft
                : gridStroke;

        drawCubicBezier3D(
          ctx,
          retreatCam,
          p0,
          p1,
          p2,
          p3,
          28,
          arcColor,
          isHeroLane ? 1.35 : 0.85,
        );

        if (laserIgnite > 0.08 && specFreezeP > 0.15) {
          const pktT = (((s * 2.1 + timeSec * 0.22 + li * 0.19) % 1) + 1) % 1;
          const cappedT = isHeroLane && defectActive ? Math.min(pktT, 0.78) : pktT;
          const pktPos = evalCubicBezier3D(p0, p1, p2, p3, cappedT);
          const pktPt = project3D(pktPos, retreatCam);
          if (pktPt) {
            ctx.save();
            ctx.globalAlpha = sceneAlpha * laserIgnite * clamp(specFreezeP * 1.4, 0, 1);
            ctx.fillStyle = isHeroLane
              ? defectActive
                ? palette.danger
                : palette.accent
              : li % 2 === 0
                ? palette.accent
                : palette.textPrimary;
            ctx.beginPath();
            ctx.arc(pktPt.x, pktPt.y, isHeroLane ? 2.9 : 1.9, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        }
      });

      // 3. PRE-FLIGHT GUARDRAIL: submit_guard
      {
        const gTopA: Vec3 = [GUARD_X, -58, 64];
        const gTopB: Vec3 = [GUARD_X, 58, 64];
        const gBotA: Vec3 = [GUARD_X, -58, -28];
        const gBotB: Vec3 = [GUARD_X, 58, -28];

        const guardLit = guardPassP > 0.15 && laserIgnite > 0.08;
        const guardStroke = guardLit ? palette.accent : frameStroke;

        ctx.save();
        ctx.globalAlpha = sceneAlpha * (guardLit ? 0.22 : 0.08);
        drawPolyline3D(
          ctx,
          retreatCam,
          [gTopA, gTopB, gBotB, gBotA],
          guardStroke,
          0.7,
          true,
          guardLit ? palette.accentSoft : gateBaseFill,
        );
        ctx.restore();

        drawLine3D(ctx, retreatCam, gTopA, gBotA, guardStroke, 1.05, [4, 3]);
        drawLine3D(ctx, retreatCam, gTopB, gBotB, guardStroke, 1.05, [4, 3]);
        if (laserIgnite > 0.05) {
          ctx.save();
          ctx.globalAlpha = sceneAlpha * laserIgnite * (guardLit ? 0.92 : 0.45);
          drawLine3D(
            ctx,
            retreatCam,
            [GUARD_X, 0, 64],
            [GUARD_X, 0, -28],
            palette.accent,
            guardLit ? 1.35 : 0.85,
          );
          ctx.restore();
        }

        const gLbl = !isNarrow ? project3D([GUARD_X, 58, -28], retreatCam) : null;
        if (gLbl) {
          ctx.save();
          ctx.font = monoFont;
          ctx.textAlign = 'center';
          ctx.fillStyle = guardLit ? palette.accent : palette.textMuted;
          ctx.fillText(
            dict.guardLabel,
            clampCenterX(gLbl.x, dict.guardLabel),
            Math.round(gLbl.y + 18 * retreatCam.scale),
          );
          ctx.restore();
        }
      }

      // 4. DENSE 7-STRAND [5/5 VERIFIED] BUS: 05 ARCHIVE -> Right Compute CPU Gold Fingers
      const cpuLeftEdgeX = CPU_WORLD_POS[0] - CPU_WORLD_SIZE[0] * 0.5 + 0.5;
      const cpuHalfH = CPU_WORLD_SIZE[1] * 0.5;
      const busZPad = CPU_WORLD_POS[2] + 0.8;
      const busCount = 7;

      for (let bi = 0; bi < busCount; bi += 1) {
        const f = (bi / (busCount - 1)) * 2 - 1;
        const yPad = f * cpuHalfH * 0.68;
        const yGate = f * 44;
        const zGate = 14 + (1 - Math.abs(f)) * 7;
        const midX1 = lerp(GATE_XS[4], cpuLeftEdgeX, 0.34);
        const midX2 = lerp(GATE_XS[4], cpuLeftEdgeX, 0.66);

        const pts: Vec3[] = [
          [GATE_XS[4], yGate, zGate],
          [midX1, yGate, lerp(zGate, busZPad, 0.45)],
          [midX2, yPad, lerp(zGate, busZPad, 0.85)],
          [cpuLeftEdgeX, yPad, busZPad],
        ];

        const isCenterBundle = Math.abs(f) <= 0.35;
        const busLit = verifiedP > 0.08;
        const stroke = busLit
          ? isCenterBundle
            ? palette.accent
            : palette.strokes.busOuterLit
          : gridStroke;

        ctx.save();
        ctx.globalAlpha = sceneAlpha * (busLit ? lerp(0.45, 0.96, verifiedP) : 0.72);
        drawPolyline3D(
          ctx,
          retreatCam,
          pts,
          stroke,
          busLit ? (isCenterBundle ? 1.55 : 1.05) : 0.78,
        );
        ctx.restore();

        if (verifiedP > 0.12) {
          const speed = 0.78 + (bi % 3) * 0.14;
          const u = (((s * 2.8 + timeSec * speed * 0.54 + bi * 0.17) % 1) + 1) % 1;
          const segF = u * 3;
          const segIdx = Math.min(2, Math.floor(segF));
          const loc = segF - segIdx;
          const pA = pts[segIdx];
          const pB = pts[segIdx + 1];
          const pktPt = project3D(
            [lerp(pA[0], pB[0], loc), lerp(pA[1], pB[1], loc), lerp(pA[2], pB[2], loc)],
            retreatCam,
          );
          if (pktPt) {
            ctx.save();
            ctx.globalAlpha = sceneAlpha * verifiedP;
            ctx.fillStyle = palette.accent;
            ctx.beginPath();
            ctx.arc(pktPt.x, pktPt.y, isCenterBundle ? 2.5 : 1.85, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        }
      }

      // 5. CENTER: 5-STEP PERIODIC PHYSICS AUDIT CORRIDOR (01 SPEC -> 05 ARCHIVE)
      GATE_XS.forEach((gx, gi) => {
        const isGeomGate = gi === 2;
        const isPhysGate = gi === 3;
        const gateAlertHard = isPhysGate && defectActive;
        const gateAlertWarn = isGeomGate && defectActive;
        const gatePassP = smoothstep(0.62 + gi * 0.042, 0.71 + gi * 0.042, auditP);
        const gatePass = gatePassP > 0.25;

        const gateStroke = gateAlertHard
          ? palette.danger
          : gateAlertWarn
            ? palette.strokes.gateAlertWarn
            : gatePass
              ? palette.accent
              : frameStroke;

        const gateFill = gateAlertHard
          ? palette.fills.gateAlertHard
          : gateAlertWarn
            ? palette.fills.gateAlertWarn
            : gatePass
              ? palette.fills.gatePass
              : gateBaseFill;

        const corners: [Vec3, Vec3, Vec3, Vec3] = [
          [gx, -62, 60],
          [gx, 62, 60],
          [gx, 62, -26],
          [gx, -62, -26],
        ];
        const laserT = (((s * 2.8 - gi * 0.14 + timeSec * 0.28) % 1) + 1) % 1;

        drawTiltedPlane3D(ctx, retreatCam, corners, {
          stroke: gateStroke,
          fill: gateFill,
          gridCols: 4,
          gridRows: 4,
          gridStroke: gateAlertHard || gateAlertWarn ? palette.dangerSoft : gridStroke,
          lineWidth: gateAlertHard || gatePass ? 1.3 : 0.98,
          laserT,
          laserColor: gateAlertHard || gateAlertWarn ? palette.danger : palette.accent,
          laserAlpha: laserIgnite,
          laserSpan: laserIgnite,
        });

        const isElevated = gi % 2 === 1;
        const hdrZ = isNarrow ? (gi % 2 === 0 ? 74 : 98) : isElevated ? 92 : 74;
        drawLine3D(
          ctx,
          retreatCam,
          [gx, 0, 60],
          [gx, 0, hdrZ - 4],
          gateAlertHard ? palette.dangerSoft : gatePass ? palette.accentSoft : gridStroke,
          0.7,
        );

        const hdr = project3D([gx, 0, hdrZ], retreatCam);
        if (hdr) {
          const gateLabel = isNarrow ? `0${gi + 1}` : dict.gates[gi];
          ctx.save();
          ctx.font = monoFont;
          ctx.textAlign = 'center';
          ctx.fillStyle =
            gateAlertHard || gateAlertWarn
              ? palette.danger
              : gatePass
                ? palette.accent
                : palette.textMuted;
          ctx.fillText(gateLabel, clampCenterX(hdr.x, gateLabel), Math.round(hdr.y));
          ctx.restore();
        }
      });

      // 6. HIGH-IMPACT INTERCEPTION + PARABOLIC RETURN + [5/5 VERIFIED]
      const impactWorld: Vec3 = [GATE_XS[3], 0, 18];
      const impactPt = project3D(impactWorld, retreatCam);

      if (impactPt && defectActive && laserIgnite > 0.22 && !suppressTransients) {
        const burstAlpha = sceneAlpha * laserIgnite * defectEnv;
        ctx.save();
        ctx.globalAlpha = burstAlpha;
        const burstLoop = (timeSec * 0.88) % 1;
        for (let r = 0; r < 3; r += 1) {
          const rp = (burstLoop + r * 0.33) % 1;
          ctx.save();
          ctx.strokeStyle = palette.danger;
          ctx.globalAlpha = burstAlpha * (1 - rp) * 0.78;
          ctx.lineWidth = 1.45 - rp * 0.6;
          ctx.beginPath();
          ctx.arc(impactPt.x, impactPt.y, (10 + rp * 42) * retreatCam.scale, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        const fragGeom: Vec3 = [GATE_XS[2] - 8, -32, 46];
        const fragPhys: Vec3 = [GATE_XS[3] + 22, 34, -8];
        const pGeom = project3D(fragGeom, retreatCam);
        const pPhys = project3D(fragPhys, retreatCam);
        if (pGeom) {
          drawLine3D(ctx, retreatCam, [GATE_XS[2], 0, 16], fragGeom, palette.danger, 0.9, [3, 3]);
          ctx.fillStyle = palette.danger;
          ctx.beginPath();
          ctx.arc(pGeom.x, pGeom.y, 2.6, 0, Math.PI * 2);
          ctx.fill();
        }
        if (pPhys) {
          drawLine3D(ctx, retreatCam, impactWorld, fragPhys, palette.danger, 0.9, [3, 3]);
          ctx.fillStyle = palette.danger;
          ctx.beginPath();
          ctx.arc(pPhys.x, pPhys.y, 2.6, 0, Math.PI * 2);
          ctx.fill();
        }

        drawLockBracket3D(
          ctx,
          impactPt,
          (16 + Math.sin(timeSec * 7.5) * 2.1) * retreatCam.scale,
          palette.danger,
          1.5,
          true,
        );

        const defectFoot = !isNarrow ? project3D([GATE_XS[3], 62, -26], retreatCam) : null;
        if (defectFoot) {
          const tagY = defectFoot.y + 22 * retreatCam.scale;
          const defectText = dict.defectTag;
          ctx.save();
          ctx.strokeStyle = palette.dangerSoft;
          ctx.lineWidth = 0.85;
          ctx.beginPath();
          ctx.moveTo(defectFoot.x, defectFoot.y + 2);
          ctx.lineTo(defectFoot.x, tagY - 12);
          ctx.stroke();

          ctx.font = monoFont;
          ctx.textAlign = 'center';
          ctx.fillStyle = palette.danger;
          ctx.fillText(defectText, clampCenterX(defectFoot.x, defectText), Math.round(tagY));
          ctx.restore();
        }
        ctx.restore();
      }

      if (returnLoopP > 0.01 && verifiedP < 0.85) {
        const loopAlpha = sceneAlpha * (1 - verifiedP * 0.72);
        const rp0: Vec3 = [GATE_XS[3], 0, 20];
        const rp1: Vec3 = [-10, -18, 136];
        const rp2: Vec3 = [-156, -14, 140];
        const rp3: Vec3 = [TRIAD_POS[0], 0, 20];

        ctx.save();
        ctx.globalAlpha = loopAlpha * 0.94;
        drawCubicBezier3D(ctx, retreatCam, rp0, rp1, rp2, rp3, 38, palette.danger, 1.38, [5, 4]);

        const backPos = evalCubicBezier3D(rp0, rp1, rp2, rp3, clamp(returnLoopP, 0, 1));
        const backPt = project3D(backPos, retreatCam);
        if (backPt) {
          ctx.fillStyle = returnLoopP > 0.76 ? palette.accent : palette.danger;
          ctx.beginPath();
          ctx.arc(backPt.x, backPt.y, 4.1, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = palette.textPrimary;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(backPt.x, backPt.y, 7.4, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }

      const exitWorld: Vec3 = [GATE_XS[4], 0, 18];
      const exitPt = project3D(exitWorld, retreatCam);
      if (exitPt && verifiedP > 0.08) {
        ctx.save();
        const vRing = (timeSec * 0.76) % 1;
        ctx.strokeStyle = palette.accent;
        ctx.globalAlpha = sceneAlpha * verifiedP * (1 - vRing) * 0.78;
        ctx.lineWidth = 1.65;
        ctx.beginPath();
        ctx.arc(exitPt.x, exitPt.y, (10 + vRing * 36) * retreatCam.scale, 0, Math.PI * 2);
        ctx.stroke();

        ctx.globalAlpha = sceneAlpha * verifiedP;
        drawLockBracket3D(ctx, exitPt, 13.5 * retreatCam.scale, palette.accent, 1.5, false);

        const verFoot = !isNarrow ? project3D([GATE_XS[4], 62, -26], retreatCam) : null;
        if (verFoot) {
          const vTagY = verFoot.y + 22 * retreatCam.scale;
          ctx.strokeStyle = palette.accentSoft;
          ctx.lineWidth = 0.85;
          ctx.beginPath();
          ctx.moveTo(verFoot.x, verFoot.y + 2);
          ctx.lineTo(verFoot.x, vTagY - 12);
          ctx.stroke();

          ctx.font = monoFont;
          ctx.textAlign = 'center';
          ctx.fillStyle = palette.accent;
          ctx.fillText(dict.verifiedTag, clampCenterX(verFoot.x, dict.verifiedTag), Math.round(vTagY));
        }
        ctx.restore();
      }

      // 7. CROSS-ENGINE ARBITRATION FALLBACK BYPASS
      if (arbitrationP > 0.05) {
        const a0: Vec3 = [GATE_XS[3], -14, 60];
        const a1: Vec3 = [GATE_XS[4] - 2, -20, 118];
        const a2: Vec3 = [118, -22, 108];
        const a3: Vec3 = [cpuLeftEdgeX + 8, -28, 22];

        ctx.save();
        ctx.globalAlpha = sceneAlpha * arbitrationP * (palette.isDark ? 0.56 : 0.68);
        drawCubicBezier3D(ctx, retreatCam, a0, a1, a2, a3, 28, palette.accent, 0.9, [3, 5]);

        const crestPos = evalCubicBezier3D(a0, a1, a2, a3, 0.52);
        const crestPt = project3D(crestPos, retreatCam);
        if (crestPt && !isNarrow) {
          ctx.globalAlpha = sceneAlpha * arbitrationP * (palette.isDark ? 0.84 : 0.92);
          ctx.fillStyle = palette.accent;
          ctx.beginPath();
          ctx.arc(crestPt.x, crestPt.y, 2.0, 0, Math.PI * 2);
          ctx.fill();

          ctx.font = monoFont;
          ctx.textAlign = 'center';
          ctx.fillStyle = palette.textMuted;
          ctx.fillText(
            dict.arbitrationTag,
            clampCenterX(crestPt.x, dict.arbitrationTag),
            Math.round(crestPt.y - 12),
          );
        }
        ctx.restore();
      }

      ctx.restore();
    }

    // 8. RIGHT: ULTRA-PRECISION 3D COMPUTE CPU CORE (owned here until outgoingProgress > 0!)
    if (!isOutHandoff && frameReveal > 0.008) {
      ctx.save();
      ctx.globalAlpha = frameReveal;

      if (cpuHandoff.screenAnchor && cpuWaveP > 0.05) {
        ctx.save();
        const glowR = 115 * stageScale;
        const gx = Math.round(cpuHandoff.screenAnchor.x);
        const gy = Math.round(cpuHandoff.screenAnchor.y);
        const gr = Math.round(glowR);
        const glowKey = `${gx}|${gy}|${gr}|${palette.isDark ? 1 : 0}`;
        if (!cachedAgentGlow || cachedAgentGlowKey !== glowKey) {
          const grd = ctx.createRadialGradient(gx, gy, 6, gx, gy, gr);
          grd.addColorStop(0, palette.accentGlow);
          grd.addColorStop(1, 'rgba(0,0,0,0)');
          cachedAgentGlow = grd;
          cachedAgentGlowKey = glowKey;
        }
        ctx.globalAlpha = frameReveal * cpuWaveP;
        ctx.fillStyle = cachedAgentGlow;
        ctx.fillRect(
          cpuHandoff.screenAnchor.x - glowR,
          cpuHandoff.screenAnchor.y - glowR,
          glowR * 2,
          glowR * 2,
        );
        ctx.restore();
      }

      drawFlagshipCpu3D(ctx, baseCam, CPU_WORLD_POS, CPU_WORLD_SIZE, palette, {
        waveP: cpuWaveP,
        pulseStrength: cpuPulse,
        timeSec,
        detailLevel: 'hero',
        showLeftBusPads: true,
      });

      const cpuLabelFade = 1 - smoothstep(0.72, 0.76, s);
      if (cpuLabelFade > 0.01) {
        const lblPt = project3D(
          [CPU_WORLD_POS[0], CPU_WORLD_POS[1] + CPU_WORLD_SIZE[1] * 0.56, -12],
          baseCam,
        );
        if (lblPt) {
          ctx.save();
          ctx.globalAlpha = frameReveal * cpuLabelFade;
          ctx.font = monoFont;
          ctx.fillStyle = cpuWaveP > 0.45 ? palette.accent : palette.textMuted;
          if (isNarrow) {
            const rx = Math.round(Math.min(w - 14, lblPt.x + 28));
            const ry = Math.round(lblPt.y + 18 * stageScale);
            ctx.textAlign = 'right';
            ctx.fillText('COMPUTE CORE', rx, ry);
          } else {
            ctx.textAlign = 'center';
            ctx.fillText(
              dict.hpc,
              clampCenterX(lblPt.x, dict.hpc),
              Math.round(lblPt.y + 20 * stageScale),
            );
          }
          ctx.restore();
        }
      }

      ctx.restore();
    }
  },

  updateHud(frameState: RelayFrameState, hud: RelayHudBindings, force: boolean): void {
    const { scene, lang, palette } = frameState;
    const p = scene.localProgress;

    // Pure Exit -> Morph -> Enter: enters after 01->02 morph settles, exits at p = 0.76 BEFORE 03 pre-entry!
    const env = computeActiveHoldTextEnvelope(p, 0.04, 0.12, 0.68, 0.76);
    const agAlpha = scene.incomingProgress >= 1 ? env.alpha : 0;

    setLayerVisual(
      hud.agentHud,
      agAlpha,
      (1 - env.inP) * 18 - env.outP * 18,
      (1 - env.inP) * 4 + env.outP * 4,
    );
    setLayerVisual(hud.agentTelemetry, agAlpha, (1 - env.inP) * 8, 0);

    if (agAlpha > 0.01) {
      const stepIdx = p < 0.18 ? 0 : p < 0.28 ? 1 : p < 0.38 ? 2 : p < 0.56 ? 3 : 4;
      const isInterceptFlash = p >= 0.38 && p <= 0.52 && stepIdx === 3;
      const nextKey = `${stepIdx}|${isInterceptFlash ? 1 : 0}|${lang}|${palette.isDark ? 1 : 0}`;

      if (force || nextKey !== lastTelemetryKey) {
        lastTelemetryKey = nextKey;
        const agDict = getDictionary(lang).order.agentStage;
        const accentColor = isInterceptFlash ? palette.danger : 'var(--accent)';

        for (let i = 0; i < 5; i += 1) {
          const itemEl = hud.telemetryItems[i];
          if (!itemEl) continue;
          if (i === stepIdx) {
            itemEl.style.color = accentColor;
          } else if (i < stepIdx) {
            itemEl.style.color = 'var(--text-secondary)';
          } else {
            itemEl.style.color = 'var(--text-tertiary)';
          }
        }

        if (hud.telemetryStatus) {
          hud.telemetryStatus.textContent = agDict.telemetryStatuses[stepIdx];
          hud.telemetryStatus.style.color =
            stepIdx === 4 || isInterceptFlash ? accentColor : 'var(--text-secondary)';
        }
        if (hud.telemetryDot) {
          hud.telemetryDot.style.backgroundColor = accentColor;
        }
      }
    }
  },
};
