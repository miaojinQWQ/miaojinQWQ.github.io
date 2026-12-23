import {
  type Camera3D,
  type Vec3,
  clamp,
  drawLine3D,
  drawPolyline3D,
  lerp,
  project3D,
} from '../../lib/canvas3d';
import type { ThemePalette } from '../core/types';

export interface FlagshipCpuOptions {
  waveP: number; // 0..1 topological ignition wave sweeping across core tiles
  pulseStrength: number; // 0..1 intensity of on-die interconnect data pulses
  timeSec: number;
  detailLevel?: 'hero' | 'socket';
  showLeftBusPads?: boolean;
}

function makeChamferRect(
  cx: number,
  cy: number,
  z: number,
  hx: number,
  hy: number,
  ch: number,
): Vec3[] {
  return [
    [cx - hx + ch, cy - hy, z],
    [cx + hx - ch, cy - hy, z],
    [cx + hx, cy - hy + ch, z],
    [cx + hx, cy + hy - ch, z],
    [cx + hx - ch, cy + hy, z],
    [cx - hx + ch, cy + hy, z],
    [cx - hx, cy + hy - ch, z],
    [cx - hx, cy - hy + ch, z],
  ];
}

function drawChamferSlab3D(
  ctx: CanvasRenderingContext2D,
  cam: Camera3D,
  center: Vec3,
  hx: number,
  hy: number,
  thickness: number,
  chamfer: number,
  stroke: string,
  sideStroke: string,
  topFill: string | undefined,
  lineWidth: number,
): void {
  const [cx, cy, cz] = center;
  const zBot = cz - thickness * 0.5;
  const zTop = cz + thickness * 0.5;

  const botPts = makeChamferRect(cx, cy, zBot, hx, hy, chamfer);
  const topPts = makeChamferRect(cx, cy, zTop, hx, hy, chamfer);

  drawPolyline3D(ctx, cam, botPts, sideStroke, Math.max(0.65, lineWidth * 0.72), true);

  const baseAlpha = ctx.globalAlpha;
  for (let i = 0; i < 8; i += 1) {
    const next = (i + 1) % 8;
    const isFrontSide = i >= 1 && i <= 5;
    if (isFrontSide && topFill) {
      ctx.save();
      ctx.globalAlpha = baseAlpha * 0.92;
      drawPolyline3D(
        ctx,
        cam,
        [botPts[i], botPts[next], topPts[next], topPts[i]],
        sideStroke,
        Math.max(0.6, lineWidth * 0.68),
        true,
        topFill,
      );
      ctx.restore();
    } else {
      drawLine3D(ctx, cam, botPts[i], topPts[i], sideStroke, Math.max(0.55, lineWidth * 0.62));
    }
  }

  drawPolyline3D(ctx, cam, topPts, stroke, lineWidth, true, topFill);
}

/**
 * Ultra-Precision 3D Isometric Flagship Multi-Core Processor (Compute CPU / HPC Core).
 * Shared seamlessly across:
 *   - Scene 02 Right Compute Core (HPC / Slurm Execution)
 *   - Scene 02 -> 03 Continuous Handoff Baton
 *   - Scene 03 Center Anchor -> LGA Socket Seating -> Scene 04 Outro Settle
 */
export function drawFlagshipCpu3D(
  ctx: CanvasRenderingContext2D,
  cam: Camera3D,
  center: Vec3,
  size: Vec3,
  palette: ThemePalette,
  opts: FlagshipCpuOptions,
): void {
  const [cx, cy, cz] = center;
  const [w, h, thick] = size;
  const hx = w * 0.5;
  const hy = h * 0.5;
  const waveP = clamp(opts.waveP, 0, 1);
  const pulse = clamp(opts.pulseStrength, 0, 1);
  const isHero = (opts.detailLevel ?? 'hero') === 'hero';

  const baseAlpha = ctx.globalAlpha;
  const subFill = palette.fills.cpuSubstrate;
  const ihsFill = palette.fills.cpuIhs;
  const dieDimFill = palette.fills.cpuDieDim;
  const dieLitFill = palette.fills.cpuDieLit;

  // 1. MULTI-LAYER ORGANIC PACKAGE SUBSTRATE
  const subThick = thick * 0.48;
  const subZ = cz - thick * 0.24;
  drawChamferSlab3D(
    ctx,
    cam,
    [cx, cy, subZ],
    hx,
    hy,
    subThick,
    Math.min(hx, hy) * 0.11,
    palette.strokePrimary,
    palette.strokeMid,
    subFill,
    1.15,
  );

  const midSeamPts = makeChamferRect(
    cx,
    cy,
    subZ,
    hx * 1.004,
    hy * 1.004,
    Math.min(hx, hy) * 0.11,
  );
  ctx.save();
  ctx.globalAlpha = baseAlpha * 0.55;
  drawPolyline3D(ctx, cam, midSeamPts, palette.strokeFaint, 0.7, true);
  ctx.restore();

  const zSubTop = subZ + subThick * 0.5 + 0.35;

  drawPolyline3D(
    ctx,
    cam,
    makeChamferRect(cx, cy, zSubTop, hx * 0.91, hy * 0.91, Math.min(hx, hy) * 0.08),
    palette.strokeFaint,
    0.72,
    true,
  );

  // Pin-1 Alignment Corner Triangle (bottom-left corner)
  const triS = Math.min(hx, hy) * 0.14;
  drawPolyline3D(
    ctx,
    cam,
    [
      [cx - hx * 0.87, cy + hy * 0.87, zSubTop + 0.2],
      [cx - hx * 0.87 + triS, cy + hy * 0.87, zSubTop + 0.2],
      [cx - hx * 0.87, cy + hy * 0.87 - triS, zSubTop + 0.2],
    ],
    palette.accent,
    1.0,
    true,
    palette.accentSoft,
  );

  // 2. HIGH-SPEED I/O INTERCONNECT TRACES + PERIMETER SMD MICRO-CAPACITOR ARRAYS
  const ihsHx = hx * 0.72;
  const ihsHy = hy * 0.73;

  if (isHero) {
    const sideCount = 7;
    for (let i = 0; i < sideCount; i += 1) {
      const f = (i / (sideCount - 1)) * 2 - 1;
      const yPos = cy + f * hy * 0.68;
      const xPos = cx + f * hx * 0.66;
      const leftLit = Boolean(opts.showLeftBusPads) && waveP > 0.05;

      drawLine3D(
        ctx,
        cam,
        [cx - hx * 0.99, yPos, zSubTop + 0.2],
        [cx - ihsHx * 1.02, yPos * 0.96 + cy * 0.04, zSubTop + 0.2],
        leftLit ? palette.accent : palette.strokeMid,
        leftLit ? 1.15 : 0.72,
      );
      if (leftLit) {
        const padPt = project3D([cx - hx * 0.98, yPos, zSubTop + 0.3], cam);
        if (padPt) {
          ctx.fillStyle = palette.accent;
          ctx.beginPath();
          ctx.arc(padPt.x, padPt.y, Math.max(1.4, 2.0 * cam.scale), 0, Math.PI * 2);
          ctx.fill();
        }
      }

      drawLine3D(
        ctx,
        cam,
        [cx + ihsHx * 1.02, yPos * 0.96 + cy * 0.04, zSubTop + 0.2],
        [cx + hx * 0.98, yPos, zSubTop + 0.2],
        waveP > 0.72 ? palette.accentSoft : palette.strokeFaint,
        0.72,
      );

      drawLine3D(
        ctx,
        cam,
        [xPos, cy - hy * 0.97, zSubTop + 0.2],
        [xPos, cy - ihsHy * 1.02, zSubTop + 0.2],
        palette.strokeFaint,
        0.68,
      );
      drawLine3D(
        ctx,
        cam,
        [xPos, cy + ihsHy * 1.02, zSubTop + 0.2],
        [xPos, cy + hy * 0.97, zSubTop + 0.2],
        palette.strokeFaint,
        0.68,
      );
    }

    const capS = Math.max(1.8, w * 0.032);
    const capOffsets = [-0.52, -0.32, -0.12, 0.12, 0.32, 0.52];
    const drawSmdCap = (mx: number, my: number, horizontal: boolean) => {
      const chx = horizontal ? capS * 1.1 : capS * 0.58;
      const chy = horizontal ? capS * 0.58 : capS * 1.1;
      const pts: Vec3[] = [
        [mx - chx, my - chy, zSubTop + 0.8],
        [mx + chx, my - chy, zSubTop + 0.8],
        [mx + chx, my + chy, zSubTop + 0.8],
        [mx - chx, my + chy, zSubTop + 0.8],
      ];
      drawPolyline3D(ctx, cam, pts, palette.strokePrimary, 0.65, true, palette.strokeFaint);
    };

    capOffsets.forEach((f) => {
      drawSmdCap(cx + f * hx * 0.96, cy - hy * 0.84, true);
      drawSmdCap(cx + f * hx * 0.96, cy + hy * 0.84, true);
      drawSmdCap(cx - hx * 0.84, cy + f * hy * 0.92, false);
      drawSmdCap(cx + hx * 0.84, cy + f * hy * 0.92, false);
    });
  }

  // 3. INTERNAL SILICON ARCHITECTURE (4x4 Compute Die Array + L2/L3 Cache Mesh)
  const zDie = zSubTop + thick * 0.24;
  const cols = 4;
  const rows = 4;
  const gridW = ihsHx * 1.54;
  const gridH = ihsHy * 1.54;
  const cellW = gridW / cols;
  const cellH = gridH / rows;
  const tileGapX = cellW * 0.22;
  const tileGapY = cellH * 0.22;

  ctx.save();
  ctx.globalAlpha = baseAlpha * 0.62;
  for (let c = 0; c < cols; c += 1) {
    const lx = cx - gridW * 0.5 + (c + 0.5) * cellW;
    drawLine3D(
      ctx,
      cam,
      [lx, cy - gridH * 0.52, zDie - 0.3],
      [lx, cy + gridH * 0.52, zDie - 0.3],
      waveP > 0.25 ? palette.accentSoft : palette.strokeFaint,
      0.75,
    );
  }
  for (let r = 0; r < rows; r += 1) {
    const ly = cy - gridH * 0.5 + (r + 0.5) * cellH;
    drawLine3D(
      ctx,
      cam,
      [cx - gridW * 0.52, ly, zDie - 0.3],
      [cx + gridW * 0.52, ly, zDie - 0.3],
      waveP > 0.25 ? palette.accentSoft : palette.strokeFaint,
      0.75,
    );
  }
  ctx.restore();

  for (let c = 0; c < cols; c += 1) {
    for (let r = 0; r < rows; r += 1) {
      const tx = cx - gridW * 0.5 + (c + 0.5) * cellW;
      const ty = cy - gridH * 0.5 + (r + 0.5) * cellH;
      const thX = (cellW - tileGapX) * 0.5;
      const thY = (cellH - tileGapY) * 0.5;

      const rowDist = Math.abs(r - (rows - 1) * 0.5) / ((rows - 1) * 0.5);
      const topoOrder = (c / (cols - 1)) * 0.78 + rowDist * 0.22;
      const tileLit = clamp((waveP * 1.42 - topoOrder * 0.88) * 2.2, 0, 1);
      const shimmer =
        tileLit > 0.1
          ? 0.55 + 0.45 * Math.sin(opts.timeSec * 3.1 - c * 0.85 - r * 0.55)
          : 0;

      const tilePts: Vec3[] = [
        [tx - thX, ty - thY, zDie],
        [tx + thX, ty - thY, zDie],
        [tx + thX, ty + thY, zDie],
        [tx - thX, ty + thY, zDie],
      ];

      drawPolyline3D(
        ctx,
        cam,
        tilePts,
        tileLit > 0.25 ? palette.accent : palette.strokeMid,
        tileLit > 0.25 ? 0.95 + shimmer * 0.3 : 0.72,
        true,
        tileLit > 0.25 ? dieLitFill : dieDimFill,
      );

      if (isHero) {
        ctx.save();
        ctx.globalAlpha = baseAlpha * (tileLit > 0.25 ? 0.65 : 0.32);
        drawLine3D(
          ctx,
          cam,
          [tx - thX * 0.65, ty, zDie + 0.15],
          [tx + thX * 0.65, ty, zDie + 0.15],
          tileLit > 0.25 ? palette.accent : palette.strokeFaint,
          0.6,
        );
        ctx.restore();
      }
    }
  }

  if (pulse > 0.04 && waveP > 0.12) {
    ctx.save();
    ctx.globalAlpha = baseAlpha * pulse * clamp(waveP * 1.4, 0, 1);
    const numPulses = isHero ? 6 : 3;
    for (let pi = 0; pi < numPulses; pi += 1) {
      const horiz = pi % 2 === 0;
      const u = (opts.timeSec * (0.72 + (pi % 3) * 0.18) + pi * 0.27) % 1;
      const laneIdx = pi % (horiz ? rows : cols);
      let pPos: Vec3;
      let pTail: Vec3;
      if (horiz) {
        const ly = cy - gridH * 0.5 + (laneIdx + 0.5) * cellH;
        const xHead = lerp(cx - gridW * 0.52, cx + gridW * 0.52, u);
        const xTail = lerp(cx - gridW * 0.52, cx + gridW * 0.52, Math.max(0, u - 0.18));
        pPos = [xHead, ly, zDie + 0.35];
        pTail = [xTail, ly, zDie + 0.35];
      } else {
        const lx = cx - gridW * 0.5 + (laneIdx + 0.5) * cellW;
        const yHead = lerp(cy - gridH * 0.52, cy + gridH * 0.52, u);
        const yTail = lerp(cy - gridH * 0.52, cy + gridH * 0.52, Math.max(0, u - 0.18));
        pPos = [lx, yHead, zDie + 0.35];
        pTail = [lx, yTail, zDie + 0.35];
      }

      drawLine3D(ctx, cam, pTail, pPos, palette.accent, 1.35);
      const pt = project3D(pPos, cam);
      if (pt) {
        ctx.fillStyle = palette.accent;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, Math.max(1.3, 2.0 * cam.scale), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  // 4. SEMI-TRANSPARENT METALLIC IHS WITH STEPPED FLANGE & KEYING NOTCHES
  const ihsThick = thick * 0.44;
  const ihsZ = zSubTop + ihsThick * 0.52;
  const ihsChamfer = Math.min(ihsHx, ihsHy) * 0.14;

  drawPolyline3D(
    ctx,
    cam,
    makeChamferRect(cx, cy, zSubTop + 0.6, ihsHx * 1.04, ihsHy * 1.04, ihsChamfer),
    palette.strokeMid,
    0.85,
    true,
  );

  drawChamferSlab3D(
    ctx,
    cam,
    [cx, cy, ihsZ],
    ihsHx,
    ihsHy,
    ihsThick,
    ihsChamfer,
    waveP > 0.35 ? palette.accent : palette.strokePrimary,
    palette.strokeMid,
    ihsFill,
    1.15,
  );

  const zIhsTop = ihsZ + ihsThick * 0.5 + 0.25;
  const notchW = ihsHx * 0.09;
  const notchH = ihsHy * 0.18;
  [-1, 1].forEach((side) => {
    const nx = cx + side * ihsHx;
    drawPolyline3D(
      ctx,
      cam,
      [
        [nx, cy - notchH, zIhsTop],
        [nx - side * notchW, cy - notchH * 0.75, zIhsTop],
        [nx - side * notchW, cy + notchH * 0.75, zIhsTop],
        [nx, cy + notchH, zIhsTop],
      ],
      palette.strokePrimary,
      0.95,
      false,
    );
  });

  drawPolyline3D(
    ctx,
    cam,
    makeChamferRect(cx, cy, zIhsTop, ihsHx * 0.85, ihsHy * 0.85, ihsChamfer * 0.7),
    waveP > 0.35 ? palette.accentSoft : palette.strokeFaint,
    0.78,
    true,
  );
}
