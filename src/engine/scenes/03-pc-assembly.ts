import {
  type Camera3D,
  type Vec3,
  camOffsetToWorld,
  clamp,
  drawLine3D,
  easeInOutCubic,
  easeOutCubic,
  evalCubicBezier3D,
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
  SceneTimelineState,
} from '../core/types';
import {
  DIMM_XS,
  LGA_CENTER,
  M2_X,
  M2_Y,
  PCB_H,
  PCB_W,
  PCIE_Y1,
  Z_PCB_SEAT,
  addVec3,
  WORKSTATION_ASSEMBLED_ZOOM,
  computeWorkstationCadScale,
  drawAtxMotherboard,
  drawDualTowerCooler,
  drawFlagshipTripleFanGpu,
  drawM2NvmeSsd,
  drawPerforatedChassisCover,
  drawSingleDdr5Stick,
  drawWorkstationCallouts,
  drawWorkstationPostEffects,
  lerpVec3,
} from '../primitives/atx-workstation';
import { drawFlagshipCpu3D } from '../primitives/flagship-cpu';
import { computeAgentStageCamera } from './02-agent-audit';

// Zero-gap continuous pre-entry weight matched to 0.24 * 1500 / 1550 (~1:1 pixel velocity)
const PRE_WEIGHT = 0.23;
const RELAY_LOCAL_SPAN = PRE_WEIGHT + 0.09; // ~5-5.8 wheel ticks for CPU baton glide + 7-part fly-in
const ASSEMBLE_START_U = 0.20;
const ASSEMBLE_END_U = 0.78; // ~9-10.5 wheel ticks for 4-phase super assembly

/**
 * Smooth ±20° (±0.35 rad) turntable yaw sweep across localProgress [0, 1]
 * so the exploded and assembled PC responds smoothly to every wheel notch.
 */
export function computePcTurntableYaw(localProgress: number, px = 0): number {
  const t = clamp(localProgress, 0, 1);
  return -0.45 + (easeInOutCubic(t) - 0.5) * 0.70 + px * 0.11;
}

function computeLocalCursor(scene: SceneTimelineState): number {
  return (scene.preEntryProgress - 1) * PRE_WEIGHT + scene.localProgress;
}

function getFallbackCpuHandoff(w: number, h: number, px: number, py: number): CpuCoreHandoff {
  const cam = computeAgentStageCamera(w, h, px, py);
  const worldCenter: Vec3 = [190, 0, 6];
  return {
    cam,
    worldCenter,
    size: [110, 120, 12],
    screenAnchor: project3D(worldCenter, cam),
    waveP: 1,
    pulseStrength: 0.88,
  };
}

/**
 * Scene 03 — Receive Compute Core Baton -> Full-Screen Hyper-Explosion ->
 * 4-Phase Super Assembly (PCB+CPU -> M.2+4xDDR5 -> Dual-Tower+Triple-Fan GPU ->
 * Perforated Cover + POST / BIOS READY & Thermal Airflow).
 *
 * Publishes final assembled workstation pose into `handoff.pcAssembly` for Scene 04.
 */
export const pcAssemblyScene: RelayScenePlugin = {
  id: 'pc-assembly',
  navAnchor: 'order-hardware',
  trackSelector: '[data-relay-scene="pc-assembly"]',
  trackMode: 'sticky',
  rulerIndex: 3,
  preEntryFraction: 0.24,
  rulerHandoff: (scene) => scene.preEntryProgress >= 0.45 || scene.incomingProgress >= 0.58,
  defaultJumpProgress: 0.17,
  pacing: {
    // Spaced by how much the picture changes: busy moments get more distance, still ones less
    knots: [
      [0, 0], [62, 0.025], [144, 0.17], [228, 0.239], [312, 0.26], [396, 0.277], [480, 0.302],
      [564, 0.368], [674, 0.413], [784, 0.452], [894, 0.489], [1004, 0.53], [1088, 0.575],
      [1172, 0.597], [1256, 0.612], [1340, 0.639], [1424, 0.678], [1519, 0.706], [1614, 0.741],
      [1709, 0.766], [1804, 0.82], [1944, 1],
    ],
    beats: [
      // All parts laid out, before assembly starts at 0.20
      { from: 132, to: 156, enter: { sec: 1.7, feel: 'steady' } },
      // Phase A: CPU seated in its socket
      { from: 552, to: 576, enter: { sec: 1.2, feel: 'steady' } },
      // Phase B: SSD and all four DIMMs seated
      { from: 992, to: 1016, enter: { sec: 1.4, feel: 'steady' } },
      // Phase C: cooler and graphics card mounted
      { from: 1412, to: 1436, enter: { sec: 1.3, feel: 'steady' } },
      // Phase D: machine complete, callouts up
      { from: 1792, to: 1816, enter: { sec: 1.2, feel: 'settle' } },
    ],
  },

  getFanDriveRate(scene: SceneTimelineState): number {
    return smoothstep(0.70, 0.78, scene.localProgress);
  },

  render(ctx: CanvasRenderingContext2D, frameState: RelayFrameState, handoff: HandoffState): void {
    const { w, h, timeSec, fanTime, px, py, palette, lang, scene } = frameState;

    const isMobile = w < 640;
    const cpuHandoff = handoff.cpuCore ?? getFallbackCpuHandoff(w, h, px, py);

    const u = computeLocalCursor(scene);
    const relayP = clamp((u + PRE_WEIGHT) / RELAY_LOCAL_SPAN, 0, 1);
    const assembleP = clamp(
      (u - ASSEMBLE_START_U) / (ASSEMBLE_END_U - ASSEMBLE_START_U),
      0,
      1,
    );

    const cadScale = computeWorkstationCadScale(w, h);
    const assembledZoom = lerp(
      1.0,
      WORKSTATION_ASSEMBLED_ZOOM,
      easeInOutCubic(smoothstep(0.68, 0.96, assembleP)),
    );
    const finalCadScale = cadScale * assembledZoom;

    const postInspectP = clamp((u - ASSEMBLE_END_U) / (1 - ASSEMBLE_END_U), 0, 1);

    const targetCx = w * 0.5;
    const targetCy = h * (isMobile ? 0.61 : 0.59);
    const targetYaw = computePcTurntableYaw(u, px);
    const targetPitch = 0.94 - assembleP * 0.04 + py * 0.07;

    // Publish assembled workstation baton so Scene 04 Outro Settle starts from exact sub-pixel pose
    const settledCam: Camera3D = {
      cx: targetCx,
      cy: targetCy,
      scale: cadScale * WORKSTATION_ASSEMBLED_ZOOM,
      yaw: computePcTurntableYaw(1, px),
      pitch: 0.90 + py * 0.07,
      fov: 860,
      camZ: 840,
    };
    handoff.pcAssembly = {
      cam: settledCam,
      cadScale: cadScale * WORKSTATION_ASSEMBLED_ZOOM,
      targetCx,
      targetCy,
      targetYaw: settledCam.yaw,
      targetPitch: settledCam.pitch,
      fanPhase: fanTime + postInspectP * 4.375,
      pulseStrength: 0.95,
      assembled: assembleP >= 0.99,
    };

    // Idle before pre-entry handoff begins, or once Scene 04 Outro Settle takes over (outgoingProgress >= 1)
    if ((scene.preEntryProgress <= 0 && scene.incomingProgress <= 0) || scene.outgoingProgress >= 1) {
      return;
    }

    const batonGlideP = easeInOutCubic(clamp(relayP / 0.48, 0, 1));
    const partsFlyInP = easeOutCubic(smoothstep(0.46, 0.96, relayP));
    const pullbackP = easeInOutCubic(smoothstep(0.46, 0.96, relayP));
    const batonHeroScale = isMobile
      ? Math.min(cpuHandoff.cam.scale * 1.12, 0.92)
      : cpuHandoff.cam.scale * 1.08;
    const currentScale =
      relayP <= 0.48
        ? lerp(cpuHandoff.cam.scale, batonHeroScale, batonGlideP)
        : lerp(batonHeroScale, finalCadScale, pullbackP);

    const cam: Camera3D = {
      cx: lerp(cpuHandoff.cam.cx, targetCx, batonGlideP),
      cy: lerp(cpuHandoff.cam.cy, targetCy, batonGlideP),
      scale: currentScale,
      yaw: lerp(cpuHandoff.cam.yaw, targetYaw, batonGlideP),
      pitch: lerp(cpuHandoff.cam.pitch, targetPitch, batonGlideP),
      fov: lerp(cpuHandoff.cam.fov, 860, batonGlideP),
      camZ: lerp(cpuHandoff.cam.camZ, 840, batonGlideP),
    };

    // --- 4-Phase Super Assembly Progress Curves ---
    const pcbSnap = easeInOutCubic(smoothstep(0.0, 0.22, assembleP));
    const cpuAlignXY = easeInOutCubic(smoothstep(0.08, 0.20, assembleP));
    const cpuDropZ = easeInOutCubic(smoothstep(0.18, 0.30, assembleP));
    const cpuLatchPulse =
      smoothstep(0.27, 0.31, assembleP) * (1 - smoothstep(0.31, 0.44, assembleP));

    const m2Snap = easeInOutCubic(smoothstep(0.30, 0.43, assembleP));
    const dimmSnaps = [0, 1, 2, 3].map((i) =>
      easeInOutCubic(smoothstep(0.34 + i * 0.04, 0.46 + i * 0.04, assembleP)),
    );
    const ddr5LitCount = dimmSnaps.filter((s) => s > 0.85).length;

    const coolerSnap = easeInOutCubic(smoothstep(0.58, 0.78, assembleP));
    const gpuSnap = easeInOutCubic(smoothstep(0.60, 0.82, assembleP));
    const coverSnap = easeInOutCubic(smoothstep(0.82, 0.92, assembleP));
    const postP = smoothstep(0.90, 1.0, assembleP);

    const kApprox = Math.max(0.42, cam.scale * (cam.fov / cam.camZ));
    // Viewport-proportional spread bounds with zero arbitrary pixel cap
    const maxScreenHalfX = Math.max(100, w * 0.5 - (isMobile ? 24 : 56) - 118 * kApprox);
    const spreadX = Math.min(w * (isMobile ? 0.28 : 0.35), maxScreenHalfX) / kApprox;
    const topHudReserve = isMobile ? 210 : h >= 1200 ? 330 : 245;
    const botCaptionReserve = isMobile ? 100 : h >= 1200 ? 130 : 100;
    const safeHalfY = Math.min(targetCy - topHudReserve, h - botCaptionReserve - targetCy);
    const spreadY = Math.max(90, safeHalfY - 92 * kApprox * 0.72) / kApprox;

    const quadOff = (uFrac: number, vFrac: number, wDepth: number, edgeMult = 1): Vec3 =>
      camOffsetToWorld(
        uFrac * spreadX * edgeMult,
        vFrac * spreadY * edgeMult,
        wDepth,
        cam.yaw,
        cam.pitch,
      );

    const entryMult = lerp(1.88, 1.0, partsFlyInP);
    const partsAlpha = smoothstep(0.44, 0.60, relayP);

    // 1. ATX Motherboard PCB
    const pcbExploded = addVec3([0, 0, Z_PCB_SEAT], quadOff(-0.90, 0.74, -40, entryMult));
    const pcbPos = lerpVec3(pcbExploded, [0, 0, Z_PCB_SEAT], pcbSnap);

    // 2. Central Anchor Flagship CPU (Sole Continuous Baton!)
    const cpuBatonCenter = lerpVec3(cpuHandoff.worldCenter, [0, 0, 8], batonGlideP);
    const cpuHoverPos: Vec3 = [LGA_CENTER[0], LGA_CENTER[1], Z_PCB_SEAT + 66];
    const cpuSeatPos: Vec3 = [LGA_CENTER[0], LGA_CENTER[1], Z_PCB_SEAT + 5.8];
    const cpuPreDropPos = lerpVec3(cpuBatonCenter, cpuHoverPos, cpuAlignXY);
    const cpuPos = lerpVec3(cpuPreDropPos, cpuSeatPos, cpuDropZ);

    const cpuMidSize: Vec3 = [
      lerp(cpuHandoff.size[0], 68, pullbackP),
      lerp(cpuHandoff.size[1], 75, pullbackP),
      lerp(cpuHandoff.size[2], 9.5, pullbackP),
    ];
    const cpuSize: Vec3 = [
      lerp(cpuMidSize[0], 46, cpuAlignXY),
      lerp(cpuMidSize[1], 52, cpuAlignXY),
      lerp(cpuMidSize[2], 7.0, cpuAlignXY),
    ];

    handoff.activeAnchor3D = cpuPos;
    handoff.activeScreenAnchor = project3D(cpuPos, cam);

    // 3. M.2 2280 NVMe SSD
    const m2SeatPos: Vec3 = [M2_X, M2_Y, Z_PCB_SEAT + 4.4];
    const m2Exploded = addVec3(
      [0, 0, 0],
      quadOff(isMobile ? -0.52 : -0.56, isMobile ? -0.46 : -0.78, 30, entryMult),
    );
    const m2Ctrl1 = lerpVec3(m2Exploded, [M2_X, M2_Y, Z_PCB_SEAT + 62], 0.5);
    const m2Ctrl2: Vec3 = [M2_X, M2_Y, Z_PCB_SEAT + 44];
    const m2Pos = evalCubicBezier3D(m2Exploded, m2Ctrl1, m2Ctrl2, m2SeatPos, m2Snap);

    // 4. 4x DDR5 Memory Modules
    const dimmBaseExploded = addVec3([0, 0, 0], quadOff(0.90, -0.56, 15, entryMult));
    const dimmPositions: Vec3[] = DIMM_XS.map((dx, i) => {
      const fanOff: Vec3 = [(i - 1.5) * 20, (i - 1.5) * 7, (i - 1.5) * 8];
      const startPos = addVec3(dimmBaseExploded, fanOff);
      const seatPos: Vec3 = [dx, -60, Z_PCB_SEAT + 16.5];
      const hoverPos: Vec3 = [dx, -60, Z_PCB_SEAT + 66];
      const p = dimmSnaps[i];
      if (p < 0.70) {
        const uu = easeInOutCubic(p / 0.70);
        const mid = addVec3(lerpVec3(startPos, hoverPos, 0.5), [0, 0, 22]);
        return evalCubicBezier3D(startPos, mid, hoverPos, hoverPos, uu);
      }
      return lerpVec3(hoverPos, seatPos, easeInOutCubic((p - 0.70) / 0.30));
    });

    // 5. Dual-Tower U-Heatpipe Cooler
    const coolerExploded = addVec3(
      [0, 0, 0],
      quadOff(-0.96, isMobile ? -0.22 : -0.44, 24, entryMult),
    );
    const coolerHover: Vec3 = [LGA_CENTER[0], LGA_CENTER[1], Z_PCB_SEAT + 84];
    const coolerSeat: Vec3 = [LGA_CENTER[0], LGA_CENTER[1], Z_PCB_SEAT + 11.2];
    const coolerPos: Vec3 =
      coolerSnap < 0.65
        ? lerpVec3(coolerExploded, coolerHover, easeInOutCubic(coolerSnap / 0.65))
        : lerpVec3(coolerHover, coolerSeat, easeInOutCubic((coolerSnap - 0.65) / 0.35));

    // 6. Flagship Triple-Fan Discrete GPU
    const gpuExploded = addVec3(
      [0, 0, 0],
      quadOff(isMobile ? 0.72 : 0.92, isMobile ? 0.78 : 0.72, 32, entryMult),
    );
    const gpuSeat: Vec3 = [-35, PCIE_Y1, Z_PCB_SEAT + 9.2];
    const gpuHover: Vec3 = [-35, PCIE_Y1, Z_PCB_SEAT + 62];
    const gpuArcC1 = addVec3(lerpVec3(gpuExploded, gpuHover, 0.45), [54, 48, 66]);
    const gpuArcC2 = addVec3(gpuHover, [24, 18, 34]);
    const gpuPos: Vec3 =
      gpuSnap < 0.74
        ? evalCubicBezier3D(
            gpuExploded,
            gpuArcC1,
            gpuArcC2,
            gpuHover,
            easeInOutCubic(gpuSnap / 0.74),
          )
        : lerpVec3(gpuHover, gpuSeat, easeInOutCubic((gpuSnap - 0.74) / 0.26));

    // 7. Perforated Chassis Top Cover
    const coverExploded = addVec3([0, 0, 0], quadOff(0, -1.00, -14, entryMult));
    const coverSeat: Vec3 = [0, 0, Z_PCB_SEAT + 90];
    const coverPos = lerpVec3(coverExploded, coverSeat, coverSnap);

    const gpuFanSpin = 0.28 + fanTime * 3.2 + postInspectP * 14.0;
    const coolerFanSpin = 0.4 + fanTime * 2.6 + postInspectP * 11.5;

    // A. 3D Alignment Guide Rails
    if (partsAlpha > 0.01) {
      ctx.save();
      ctx.globalAlpha = partsAlpha * 0.56;

      if (cpuDropZ < 0.97 && pcbSnap > 0.15) {
        const railAlpha =
          smoothstep(0.15, 0.45, pcbSnap) * (1 - smoothstep(0.85, 0.98, cpuDropZ));
        ctx.save();
        ctx.globalAlpha = partsAlpha * railAlpha * 0.85;
        const targetLga = addVec3(pcbPos, [LGA_CENTER[0], LGA_CENTER[1], 4]);
        drawLine3D(ctx, cam, cpuPos, targetLga, palette.accent, 1.05, [3, 4]);
        if (cpuAlignXY > 0.65) {
          const halfW = cpuSize[0] * 0.46;
          const halfH = cpuSize[1] * 0.46;
          [
            [-halfW, -halfH],
            [halfW, -halfH],
            [halfW, halfH],
            [-halfW, halfH],
          ].forEach(([cxo, cyo]) => {
            drawLine3D(
              ctx,
              cam,
              [cpuPos[0] + cxo, cpuPos[1] + cyo, cpuPos[2] - 2],
              [targetLga[0] + cxo, targetLga[1] + cyo, targetLga[2]],
              palette.accentSoft,
              0.75,
              [2, 4],
            );
          });
        }
        ctx.restore();
      }

      const drawPartRail = (from: Vec3, to: Vec3, snap: number, accent = false) => {
        const fade = 1 - smoothstep(0.78, 0.98, snap);
        if (fade <= 0.02) return;
        ctx.save();
        ctx.globalAlpha = partsAlpha * fade * (accent ? 0.62 : 0.42);
        drawLine3D(
          ctx,
          cam,
          from,
          to,
          accent ? palette.accent : palette.strokeFaint,
          accent ? 0.9 : 0.78,
          [3, 5],
        );
        ctx.restore();
      };

      const pcbAnchor: Vec3 = pcbSnap > 0.05 ? pcbPos : [0, 0, Z_PCB_SEAT];
      drawPartRail(pcbPos, [0, 0, Z_PCB_SEAT], pcbSnap, false);
      drawPartRail(m2Pos, addVec3(pcbAnchor, [M2_X, M2_Y, 4]), m2Snap, false);
      drawPartRail(dimmPositions[1], addVec3(pcbAnchor, [DIMM_XS[1], -60, 12]), dimmSnaps[1], true);
      drawPartRail(dimmPositions[2], addVec3(pcbAnchor, [DIMM_XS[2], -60, 12]), dimmSnaps[2], false);
      drawPartRail(coolerPos, addVec3(pcbAnchor, [LGA_CENTER[0], LGA_CENTER[1], 14]), coolerSnap, false);
      drawPartRail(gpuPos, addVec3(pcbAnchor, [-35, PCIE_Y1, 8]), gpuSnap, true);

      if (coverSnap < 0.98) {
        const covRailFade = 1 - smoothstep(0.84, 0.98, coverSnap);
        ctx.save();
        ctx.globalAlpha = partsAlpha * covRailFade * 0.35;
        [
          [-PCB_W * 0.5, -PCB_H * 0.5],
          [PCB_W * 0.5, -PCB_H * 0.5],
          [PCB_W * 0.5, PCB_H * 0.5],
          [-PCB_W * 0.5, PCB_H * 0.5],
        ].forEach(([rx, ry]) => {
          drawLine3D(
            ctx,
            cam,
            [coverPos[0] + rx, coverPos[1] + ry, coverPos[2]],
            [pcbAnchor[0] + rx, pcbAnchor[1] + ry, pcbAnchor[2] + 3],
            palette.strokeFaint,
            0.72,
            [3, 5],
          );
        });
        ctx.restore();
      }

      ctx.restore();
    }

    // B. Back-to-Front Hardware Rendering
    if (partsAlpha > 0.01) {
      ctx.save();
      ctx.globalAlpha = partsAlpha;
      drawAtxMotherboard(ctx, cam, pcbPos, palette, {
        ddr5LitCount,
        m2Lit: smoothstep(0.82, 0.96, m2Snap),
        pcieLit: smoothstep(0.84, 0.98, gpuSnap),
        cpuLatchPulse,
        postWave: postP,
        timeSec: timeSec + postInspectP * 4.5,
      });
      ctx.restore();
    }

    if (partsAlpha > 0.01) {
      ctx.save();
      ctx.globalAlpha = partsAlpha;
      drawM2NvmeSsd(ctx, cam, m2Pos, palette, smoothstep(0.82, 0.98, m2Snap));
      dimmPositions.forEach((dPos, idx) => {
        drawSingleDdr5Stick(
          ctx,
          cam,
          dPos,
          palette,
          idx % 2 === 1,
          smoothstep(0.82, 0.98, dimmSnaps[idx]),
        );
      });
      ctx.restore();
    }

    // Central Anchor Flagship CPU
    const cpuUnderCoolerFade = 1 - smoothstep(0.72, 0.92, coolerSnap) * 0.38;
    ctx.save();
    ctx.globalAlpha = cpuUnderCoolerFade;
    if (cpuDropZ < 0.85) {
      const cpuPt = project3D(cpuPos, cam);
      if (cpuPt) {
        ctx.save();
        const glowR = 92 * cam.scale;
        const grd = ctx.createRadialGradient(cpuPt.x, cpuPt.y, 4, cpuPt.x, cpuPt.y, glowR);
        grd.addColorStop(0, palette.accentGlow);
        grd.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalAlpha = 1 - cpuDropZ * 0.7;
        ctx.fillStyle = grd;
        ctx.fillRect(cpuPt.x - glowR, cpuPt.y - glowR, glowR * 2, glowR * 2);
        ctx.restore();
      }
    }
    drawFlagshipCpu3D(ctx, cam, cpuPos, cpuSize, palette, {
      waveP: 1,
      pulseStrength: lerp(cpuHandoff.pulseStrength, 0.95, postP),
      timeSec,
      detailLevel: cpuAlignXY > 0.5 ? 'socket' : 'hero',
      showLeftBusPads: relayP < 0.48,
    });
    ctx.restore();

    if (partsAlpha > 0.01) {
      ctx.save();
      ctx.globalAlpha = partsAlpha;
      drawDualTowerCooler(ctx, cam, coolerPos, palette, coolerFanSpin);
      ctx.restore();
    }

    let gpuRightTipWorld: Vec3 = [98, PCIE_Y1 + 25, Z_PCB_SEAT + 46];
    if (partsAlpha > 0.01) {
      ctx.save();
      ctx.globalAlpha = partsAlpha;
      const gpuMetrics = drawFlagshipTripleFanGpu(
        ctx,
        cam,
        gpuPos,
        palette,
        gpuFanSpin,
        smoothstep(0.82, 0.98, gpuSnap),
      );
      gpuRightTipWorld = gpuMetrics.rightTipWorld;
      ctx.restore();
    }

    if (partsAlpha > 0.01) {
      ctx.save();
      ctx.globalAlpha = partsAlpha * lerp(0.82, 0.92, coverSnap);
      if (coverSnap > 0.55) {
        const postAlpha = smoothstep(0.55, 0.95, coverSnap);
        ctx.save();
        ctx.globalAlpha = partsAlpha * postAlpha * 0.65;
        [
          [-PCB_W * 0.5 - 4, -PCB_H * 0.5 - 4],
          [PCB_W * 0.5 + 4, -PCB_H * 0.5 - 4],
          [PCB_W * 0.5 + 4, PCB_H * 0.5 + 4],
          [-PCB_W * 0.5 - 4, PCB_H * 0.5 + 4],
        ].forEach(([cxo, cyo]) => {
          drawLine3D(
            ctx,
            cam,
            [pcbPos[0] + cxo, pcbPos[1] + cyo, pcbPos[2]],
            [coverPos[0] + cxo, coverPos[1] + cyo, coverPos[2]],
            postP > 0.4 ? palette.accentSoft : palette.strokeMid,
            1.0,
          );
        });
        ctx.restore();
      }
      drawPerforatedChassisCover(ctx, cam, coverPos, palette, postP);
      ctx.restore();
    }

    // C. Phase D: POST / BIOS READY Scan Ripple & 3D Thermal Airflow
    const endFade = 1 - smoothstep(0.96, 1.06, u);
    const stampAlpha = smoothstep(0.45, 0.92, postP) * endFade;
    drawWorkstationPostEffects(ctx, cam, palette, lang, {
      postP,
      timeSec,
      masterAlpha: 1,
      stampAlpha,
      scrollPhase: postInspectP,
    });

    // D. Real-Time 3D-Projected Engineering Callouts
    const calloutAlpha = smoothstep(0.86, 0.98, assembleP) * endFade;
    drawWorkstationCallouts(ctx, cam, w, h, palette, lang, gpuRightTipWorld, calloutAlpha);
  },

  updateHud(frameState: RelayFrameState, hud: RelayHudBindings): void {
    const { scene, lang } = frameState;
    // Once Scene 04 Outro Settle starts (outgoingProgress >= 1), Scene 04 owns the fade-out
    if (scene.outgoingProgress >= 1) return;

    const u = computeLocalCursor(scene);
    // Pure Exit -> Morph -> Enter: enters cleanly as 7 parts land; hidden by 0.95 before unpin at 1.00
    const env = computeActiveHoldTextEnvelope(scene.localProgress, 0.06, 0.14, 0.88, 0.95);
    const alpha = scene.incomingProgress >= 1 ? env.alpha : 0;

    setLayerVisual(
      hud.hwHud,
      alpha,
      (1 - env.inP) * 18 - env.outP * 18,
      (1 - env.inP) * 4 + env.outP * 4,
    );
    setLayerVisual(hud.hwCaption, alpha, 0, 0);

    if (hud.hwCaption) {
      const hwCaptions = getDictionary(lang).order.hardwareStage.captions;
      const hIdx =
        u < 0.20 ? 0 : u < 0.37 ? 1 : u < 0.54 ? 2 : u < 0.70 ? 3 : 4;
      const nextText = hwCaptions[hIdx];
      if (hud.hwCaption.textContent !== nextText) {
        hud.hwCaption.textContent = nextText;
      }
    }
  },
};
