import {
  CANVAS_MONO_FONT_FAMILY,
  type Camera3D,
  type Vec3,
  clamp,
  drawBox3D,
  drawCalloutLeader,
  drawCubicBezier3D,
  drawCurvedImpeller3D,
  drawFinStack3D,
  drawLine3D,
  drawPolyline3D,
  drawUHeatpipe3D,
  easeOutCubic,
  evalCubicBezier3D,
  getCanvasMonoFontSize,
  lerp,
  project3D,
  smoothstep,
} from '../../lib/canvas3d';
import { getDictionary } from '../../lib/i18n';
import type { SiteLang } from '../../lib/types';
import type { ThemePalette } from '../core/types';
import { drawFlagshipCpu3D } from './flagship-cpu';

// Exact ATX PCB layout constants (all child assemblies lock strictly onto these slot coordinates!)
export const PCB_W = 224;
export const PCB_H = 268;
export const LGA_CENTER: [number, number] = [-10, -58];
export const DIMM_XS = [36, 50, 64, 78];
export const PCIE_Y1 = 28;
export const PCIE_Y2 = 82;
export const M2_Y = 55;
export const M2_X = -32;
export const Z_PCB_SEAT = -28;

export function addVec3(a: Vec3, b: Vec3): Vec3 {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}

export function lerpVec3(a: Vec3, b: Vec3, t: number): Vec3 {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}

export const WORKSTATION_ASSEMBLED_ZOOM = 1.14;

/**
 * Shared responsive CAD scale solver across Scene 03 and Scene 04 with NO hard upper pixel cap
 * so 2K/4K viewports scale the ATX workstation proportionally (~45-52% larger than before at 2560px).
 */
export function computeWorkstationCadScale(w: number, h: number): number {
  const isMobile = w < 640;
  const isTablet = w >= 640 && w < 1024;
  const raw = Math.min(
    w / (isMobile ? 740 : isTablet ? 740 : 1120),
    h / (isMobile ? 720 : 695),
  );
  return Math.max(isMobile ? 0.38 : 0.68, raw);
}

/**
 * Draws an ATX Motherboard PCB translated by `offset` with dynamic copper bus illumination.
 */
export function drawAtxMotherboard(
  ctx: CanvasRenderingContext2D,
  cam: Camera3D,
  offset: Vec3,
  palette: ThemePalette,
  opts: {
    ddr5LitCount: number;
    m2Lit: number;
    pcieLit: number;
    cpuLatchPulse: number;
    postWave: number;
    timeSec: number;
  },
): void {
  const [ox, oy, oz] = offset;
  const ptAt = (x: number, y: number, z: number): Vec3 => [ox + x, oy + y, oz + z];

  drawBox3D(
    ctx,
    cam,
    ptAt(0, 0, 0),
    [PCB_W, PCB_H, 5],
    palette.strokePrimary,
    palette.surfaceFill,
    1.15,
  );
  const zTop = 2.8;

  // 9 ATX standoff mounting holes
  const standoffs: [number, number][] = [
    [-102, -124], [0, -124], [102, -124],
    [-102, 0], [0, 0], [102, 0],
    [-102, 124], [0, 124], [102, 124],
  ];
  standoffs.forEach(([sx, sy]) => {
    const pt = project3D(ptAt(sx, sy, zTop), cam);
    if (pt) {
      ctx.strokeStyle = palette.strokeMid;
      ctx.lineWidth = 0.75;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, Math.max(1.6, 2.8 * cam.scale), 0, Math.PI * 2);
      ctx.stroke();
    }
  });

  // Stepped Rear I/O Armor (top-left)
  drawBox3D(ctx, cam, ptAt(-88, -82, zTop + 10), [38, 88, 20], palette.strokeMid, palette.surfaceFill, 0.95);
  drawBox3D(ctx, cam, ptAt(-96, -78, zTop + 14), [18, 70, 12], palette.strokePrimary, palette.surfaceFill, 0.85);
  for (let s = 0; s < 4; s += 1) {
    drawLine3D(
      ctx,
      cam,
      ptAt(-102, -112 + s * 18, zTop + 20.4),
      ptAt(-76, -104 + s * 18, zTop + 20.4),
      palette.strokeFaint,
      0.72,
    );
  }
  for (let p = 0; p < 5; p += 1) {
    drawBox3D(ctx, cam, ptAt(-106, -110 + p * 15, zTop + 9), [3, 9, 8], palette.strokeFaint, undefined, 0.7);
  }

  // L-Shaped Finned VRM Heatsinks + Chokes & Solid Caps
  drawFinStack3D(ctx, cam, ptAt(-58, -68, zTop + 8), [16, 76, 15], 12, 'z', palette.strokeMid, 0.72);
  drawBox3D(ctx, cam, ptAt(-58, -68, zTop + 8), [16, 76, 15], palette.strokePrimary, undefined, 0.85);
  drawFinStack3D(ctx, cam, ptAt(-12, -114, zTop + 7), [76, 16, 13], 12, 'x', palette.strokeMid, 0.72);
  drawBox3D(ctx, cam, ptAt(-12, -114, zTop + 7), [76, 16, 13], palette.strokePrimary, undefined, 0.85);

  for (let i = 0; i < 6; i += 1) {
    drawBox3D(ctx, cam, ptAt(-42, -96 + i * 14, zTop + 2.5), [7, 7, 5], palette.strokeMid, undefined, 0.72);
    const cp = project3D(ptAt(-33, -96 + i * 14, zTop + 1), cam);
    if (cp) {
      ctx.strokeStyle = palette.strokeMid;
      ctx.lineWidth = 0.75;
      ctx.beginPath();
      ctx.arc(cp.x, cp.y, Math.max(1.2, 2.0 * cam.scale), 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  for (let i = 0; i < 5; i += 1) {
    drawBox3D(ctx, cam, ptAt(-26 + i * 11, -96, zTop + 2.5), [7, 7, 5], palette.strokeMid, undefined, 0.72);
  }

  // High-Density LGA CPU Socket
  const socketAccent = opts.cpuLatchPulse > 0.05 || opts.postWave > 0.15;
  drawBox3D(
    ctx,
    cam,
    ptAt(LGA_CENTER[0], LGA_CENTER[1], zTop + 2),
    [52, 58, 3.6],
    socketAccent ? palette.accent : palette.strokePrimary,
    palette.surfaceFill,
    socketAccent ? 1.2 : 1.0,
  );
  drawLine3D(
    ctx,
    cam,
    ptAt(LGA_CENTER[0] + 30, LGA_CENTER[1] - 27, zTop + 3.2),
    ptAt(LGA_CENTER[0] + 30, LGA_CENTER[1] + 29, zTop + 3.2),
    socketAccent ? palette.accent : palette.strokeMid,
    1.0,
  );
  for (let r = -3; r <= 3; r += 1) {
    for (let c = -3; c <= 3; c += 1) {
      const pp = project3D(
        ptAt(LGA_CENTER[0] + c * 5.2, LGA_CENTER[1] + r * 5.8, zTop + 3.9),
        cam,
      );
      if (pp) {
        ctx.fillStyle = palette.strokeFaint;
        ctx.fillRect(pp.x - 0.7, pp.y - 0.7, 1.4, 1.4);
      }
    }
  }

  // 4 Vertical DDR5 DIMM Slots
  DIMM_XS.forEach((dx, idx) => {
    const slotLit = idx < opts.ddr5LitCount;
    drawBox3D(
      ctx,
      cam,
      ptAt(dx, -60, zTop + 3),
      [6, 108, 5.5],
      slotLit || idx === 1 || idx === 3 ? palette.accent : palette.strokeMid,
      palette.surfaceFill,
      slotLit ? 1.05 : 0.82,
    );
    drawLine3D(ctx, cam, ptAt(dx - 3, -52, zTop + 6), ptAt(dx + 3, -52, zTop + 6), palette.strokePrimary, 0.8);
  });

  // 2 Metal-Reinforced Horizontal PCIe x16 Slots
  [PCIE_Y1, PCIE_Y2].forEach((pySlot, sIdx) => {
    const isPrimary = sIdx === 0;
    const pcieLit = isPrimary && opts.pcieLit > 0.1;
    drawBox3D(
      ctx,
      cam,
      ptAt(-35, pySlot, zTop + 3),
      [106, 9, 5.5],
      isPrimary ? palette.accent : palette.strokeMid,
      palette.surfaceFill,
      pcieLit ? 1.3 : isPrimary ? 1.05 : 0.85,
    );
    drawBox3D(ctx, cam, ptAt(22, pySlot, zTop + 3.5), [6, 11, 6], palette.strokePrimary, undefined, 0.75);
  });

  // Inter-slot M.2 NVMe Connector + Standoff Boss
  drawBox3D(
    ctx,
    cam,
    ptAt(14, M2_Y, zTop + 2.5),
    [7, 22, 4.5],
    opts.m2Lit > 0.1 ? palette.accent : palette.strokeMid,
    undefined,
    0.85,
  );
  const m2Standoff = project3D(ptAt(-74, M2_Y, zTop + 1.5), cam);
  if (m2Standoff) {
    ctx.strokeStyle = palette.strokeMid;
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.arc(m2Standoff.x, m2Standoff.y, Math.max(1.8, 3.0 * cam.scale), 0, Math.PI * 2);
    ctx.stroke();
  }

  // PCH Chipset Heatsink
  drawBox3D(ctx, cam, ptAt(66, 78, zTop + 5), [62, 64, 9], palette.strokePrimary, palette.surfaceFill, 0.95);
  for (let g = -2; g <= 2; g += 1) {
    drawLine3D(ctx, cam, ptAt(42, 78 + g * 10, zTop + 9.8), ptAt(90, 62 + g * 10, zTop + 9.8), palette.strokeFaint, 0.75);
  }

  // Circular CMOS Battery
  const cmosX = -76;
  const cmosY = 104;
  drawPolyline3D(
    ctx,
    cam,
    Array.from({ length: 24 }, (_, i) => {
      const a = (i / 24) * Math.PI * 2;
      return ptAt(cmosX + Math.cos(a) * 11, cmosY + Math.sin(a) * 11, zTop + 2);
    }),
    palette.strokePrimary,
    0.95,
    true,
    palette.surfaceFill,
  );
  drawPolyline3D(
    ctx,
    cam,
    Array.from({ length: 16 }, (_, i) => {
      const a = (i / 16) * Math.PI * 2;
      return ptAt(cmosX + Math.cos(a) * 5.2, cmosY + Math.sin(a) * 5.2, zTop + 2.3);
    }),
    palette.strokeFaint,
    0.75,
    true,
  );

  // Dense Orthogonal + 45-degree Copper Trace Bundles
  const ddr5Active = opts.ddr5LitCount > 0;
  for (let b = 0; b < 5; b += 1) {
    const off = (b - 2) * 3.8;
    const ddr5LaneLit = b < opts.ddr5LitCount + 1 && ddr5Active;
    const ddrPts: Vec3[] = [
      ptAt(LGA_CENTER[0] + 26, LGA_CENTER[1] - 10 + off, zTop + 0.5),
      ptAt(24, LGA_CENTER[1] - 10 + off, zTop + 0.5),
      ptAt(31, LGA_CENTER[1] - 17 + off, zTop + 0.5),
      ptAt(DIMM_XS[0] - 2, LGA_CENTER[1] - 17 + off, zTop + 0.5),
    ];
    drawPolyline3D(
      ctx,
      cam,
      ddrPts,
      ddr5LaneLit ? palette.accent : palette.strokeFaint,
      ddr5LaneLit ? 1.05 : 0.72,
    );

    const pcieLaneLit = opts.pcieLit > 0.1;
    const pciePts: Vec3[] = [
      ptAt(LGA_CENTER[0] - 8 + off * 1.4, LGA_CENTER[1] + 29, zTop + 0.5),
      ptAt(LGA_CENTER[0] - 8 + off * 1.4, 2, zTop + 0.5),
      ptAt(-22 + off * 2.2, 16, zTop + 0.5),
      ptAt(-22 + off * 2.2, PCIE_Y1 - 5, zTop + 0.5),
    ];
    drawPolyline3D(
      ctx,
      cam,
      pciePts,
      pcieLaneLit ? palette.accent : palette.strokeFaint,
      pcieLaneLit ? 1.05 : 0.72,
    );

    if (ddr5LaneLit && b % 2 === 0) {
      const u = (opts.timeSec * 1.2 + b * 0.23) % 1;
      const sp = project3D(lerpVec3(ddrPts[0], ddrPts[3], u), cam);
      if (sp) {
        ctx.fillStyle = palette.accent;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, 1.7, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (pcieLaneLit && b % 2 === 1) {
      const u = (opts.timeSec * 1.1 + b * 0.19) % 1;
      const seg =
        u < 0.5
          ? lerpVec3(pciePts[0], pciePts[1], u * 2)
          : lerpVec3(pciePts[2], pciePts[3], (u - 0.5) * 2);
      const sp = project3D(seg, cam);
      if (sp) {
        ctx.fillStyle = palette.accent;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, 1.7, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  for (let m = 0; m < 3; m += 1) {
    const mo = (m - 1) * 3.2;
    const m2Pts: Vec3[] = [
      ptAt(LGA_CENTER[0] + 10 + mo, LGA_CENTER[1] + 29, zTop + 0.5),
      ptAt(LGA_CENTER[0] + 10 + mo, 18, zTop + 0.5),
      ptAt(12 + mo, 36, zTop + 0.5),
      ptAt(12 + mo, M2_Y - 10, zTop + 0.5),
    ];
    drawPolyline3D(
      ctx,
      cam,
      m2Pts,
      opts.m2Lit > 0.1 ? palette.accent : palette.strokeFaint,
      opts.m2Lit > 0.1 ? 1.0 : 0.7,
    );
  }

  for (let hIdx = 0; hIdx < 4; hIdx += 1) {
    drawLine3D(ctx, cam, ptAt(42 + hIdx * 14, 110, zTop + 0.5), ptAt(42 + hIdx * 14, 128, zTop + 0.5), palette.strokeFaint, 0.75);
  }

  if (opts.cpuLatchPulse > 0.01) {
    const baseAlpha = ctx.globalAlpha;
    const expand = 1 + (1 - opts.cpuLatchPulse) * 0.65;
    const hx = 28 * expand;
    const hy = 31 * expand;
    ctx.save();
    ctx.globalAlpha = baseAlpha * opts.cpuLatchPulse * 0.92;
    drawPolyline3D(
      ctx,
      cam,
      [
        ptAt(LGA_CENTER[0] - hx, LGA_CENTER[1] - hy, zTop + 4.5),
        ptAt(LGA_CENTER[0] + hx, LGA_CENTER[1] - hy, zTop + 4.5),
        ptAt(LGA_CENTER[0] + hx, LGA_CENTER[1] + hy, zTop + 4.5),
        ptAt(LGA_CENTER[0] - hx, LGA_CENTER[1] + hy, zTop + 4.5),
      ],
      palette.accent,
      1.65,
      true,
    );
    ctx.restore();
  }
}

export function drawM2NvmeSsd(
  ctx: CanvasRenderingContext2D,
  cam: Camera3D,
  center: Vec3,
  palette: ThemePalette,
  lit: number,
): void {
  const [mx, my, mz] = center;
  drawBox3D(
    ctx,
    cam,
    [mx, my, mz],
    [88, 19, 2.4],
    lit > 0.2 ? palette.accent : palette.strokePrimary,
    palette.surfaceFill,
    0.98,
  );
  for (let k = -6; k <= 6; k += 3) {
    drawLine3D(ctx, cam, [mx + 44, my + k, mz], [mx + 47, my + k, mz], palette.accent, 0.8);
  }
  drawBox3D(ctx, cam, [mx + 26, my, mz + 1.8], [13, 13, 1.9], palette.accent, palette.surfaceFill, 0.9);
  drawBox3D(ctx, cam, [mx + 10, my, mz + 1.6], [8, 11, 1.5], palette.strokeMid, undefined, 0.78);
  drawBox3D(ctx, cam, [mx - 10, my, mz + 1.7], [20, 14, 1.6], palette.strokePrimary, palette.surfaceFill, 0.8);
  drawBox3D(ctx, cam, [mx - 33, my, mz + 1.7], [18, 14, 1.6], palette.strokePrimary, palette.surfaceFill, 0.8);

  const notchPt = project3D([mx - 43, my, mz + 1.3], cam);
  if (notchPt) {
    ctx.strokeStyle = palette.strokeMid;
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.arc(notchPt.x, notchPt.y, Math.max(1.4, 2.2 * cam.scale), 0, Math.PI * 2);
    ctx.stroke();
  }
}

export function drawSingleDdr5Stick(
  ctx: CanvasRenderingContext2D,
  cam: Camera3D,
  center: Vec3,
  palette: ThemePalette,
  accentBar: boolean,
  lit: number,
): void {
  const [dx, dy, dz] = center;
  const isGlowing = accentBar || lit > 0.35;
  drawBox3D(ctx, cam, [dx, dy, dz], [4.4, 106, 22], palette.strokePrimary, palette.surfaceFill, 0.92);
  drawBox3D(
    ctx,
    cam,
    [dx, dy, dz + 12.2],
    [4.6, 104, 2.6],
    isGlowing ? palette.accent : palette.strokeMid,
    isGlowing ? palette.accentSoft : palette.surfaceFill,
    isGlowing ? 1.1 : 0.78,
  );
  drawLine3D(ctx, cam, [dx + 2.3, dy - 38, dz + 7], [dx + 2.3, dy - 14, dz - 5], palette.strokeFaint, 0.72);
  drawLine3D(ctx, cam, [dx + 2.3, dy + 14, dz + 7], [dx + 2.3, dy + 38, dz - 5], palette.strokeFaint, 0.72);
  for (let g = -44; g <= 44; g += 9.5) {
    if (Math.abs(g - 8) < 4) continue;
    drawLine3D(ctx, cam, [dx, dy + g, dz - 11.2], [dx, dy + g, dz - 14.0], palette.accent, 0.78);
  }
}

export function drawDualTowerCooler(
  ctx: CanvasRenderingContext2D,
  cam: Camera3D,
  baseCenter: Vec3,
  palette: ThemePalette,
  fanSpin: number,
): void {
  const [cx, cy, cz] = baseCenter;
  drawBox3D(ctx, cam, [cx, cy, cz + 3], [34, 34, 6], palette.accent, palette.surfaceFill, 0.95);
  drawLine3D(ctx, cam, [cx - 24, cy, cz + 5], [cx + 24, cy, cz + 5], palette.strokeMid, 1.0);

  drawFinStack3D(ctx, cam, [cx - 20, cy, cz + 33], [22, 56, 50], 15, 'z', palette.strokeMid, 0.72);
  drawBox3D(ctx, cam, [cx - 20, cy, cz + 33], [22, 56, 50], palette.strokePrimary, undefined, 0.95);
  drawFinStack3D(ctx, cam, [cx + 20, cy, cz + 33], [22, 56, 50], 15, 'z', palette.strokeMid, 0.72);
  drawBox3D(ctx, cam, [cx + 20, cy, cz + 33], [22, 56, 50], palette.strokePrimary, undefined, 0.95);

  for (let hp = 0; hp < 5; hp += 1) {
    const hy = cy - 20 + hp * 10;
    drawUHeatpipe3D(ctx, cam, cx, hy, cz + 1, 20, 61, palette.accent, 1.1);
  }

  const fanY = cy + 31;
  drawBox3D(ctx, cam, [cx, fanY, cz + 33], [48, 7, 48], palette.strokePrimary, palette.surfaceFill, 0.9);
  drawCurvedImpeller3D(
    ctx,
    cam,
    [cx, fanY + 4.1, cz + 33],
    19,
    'y',
    fanSpin,
    7,
    palette.strokeMid,
    palette.accent,
    0.9,
  );
}

export function drawFlagshipTripleFanGpu(
  ctx: CanvasRenderingContext2D,
  cam: Camera3D,
  slotAnchor: Vec3,
  palette: ThemePalette,
  fanSpin: number,
  lit: number,
): { rightTipWorld: Vec3 } {
  const [sx, sy, sz] = slotAnchor;
  const gpuX0 = sx - 69;
  const gpuX1 = sx + 133;
  const gpuCx = (gpuX0 + gpuX1) * 0.5;
  const gpuLen = gpuX1 - gpuX0;
  const gpuH = 58;
  const gpuThick = 30;
  const gpuCy = sy + 10;
  const gpuCz = sz + gpuH * 0.5;

  drawBox3D(ctx, cam, [sx, sy, sz - 3.2], [98, 4.5, 6.4], palette.accent, palette.surfaceFill, 1.0);
  for (let pin = -44; pin <= 44; pin += 7.5) {
    drawLine3D(ctx, cam, [sx + pin, sy, sz - 6.4], [sx + pin, sy, sz - 0.8], palette.accent, 0.72);
  }

  const backY = gpuCy - gpuThick * 0.5 - 0.5;
  drawPolyline3D(
    ctx,
    cam,
    [
      [gpuX0 + 4, backY, sz + 3],
      [gpuX1 - 4, backY, sz + 3],
      [gpuX1 - 4, backY, sz + gpuH - 3],
      [gpuX0 + 4, backY, sz + gpuH - 3],
    ],
    palette.strokeMid,
    0.85,
    true,
  );
  drawPolyline3D(
    ctx,
    cam,
    [
      [gpuX1 - 56, backY, sz + 12],
      [gpuX1 - 12, backY, sz + 12],
      [gpuX1 - 12, backY, sz + gpuH - 12],
      [gpuX1 - 56, backY, sz + gpuH - 12],
    ],
    palette.strokeFaint,
    0.75,
    true,
  );

  drawBox3D(ctx, cam, [gpuCx, gpuCy, gpuCz], [gpuLen, gpuThick, gpuH], palette.strokePrimary, palette.surfaceFill, 1.2);

  drawBox3D(ctx, cam, [gpuX0 - 2.5, gpuCy - 1, gpuCz], [4.5, gpuThick + 6, gpuH + 6], palette.strokeMid, palette.surfaceFill, 0.92);
  for (let dp = 0; dp < 4; dp += 1) {
    drawBox3D(ctx, cam, [gpuX0 - 5.2, gpuCy, sz + 14 + dp * 11], [1.5, 11, 4.5], palette.strokeFaint, undefined, 0.7);
  }

  drawBox3D(ctx, cam, [sx + 77, gpuCy, sz + gpuH + 2.6], [19, 12, 5.2], palette.accent, palette.surfaceFill, 0.98);
  drawFinStack3D(
    ctx,
    cam,
    [gpuCx + 4, gpuCy - 2, sz + gpuH - 6.5],
    [gpuLen - 16, gpuThick - 8, 13],
    36,
    'x',
    palette.strokeMid,
    0.64,
  );

  for (let hp = 0; hp < 3; hp += 1) {
    const hz = sz + gpuH - 11 + hp * 4.2;
    drawPolyline3D(
      ctx,
      cam,
      [
        [gpuX0 + 14, gpuCy + gpuThick * 0.48, hz],
        [gpuX1 - 12, gpuCy + gpuThick * 0.48, hz],
        [gpuX1 - 6, gpuCy + gpuThick * 0.2, hz],
        [gpuX1 - 12, gpuCy - gpuThick * 0.25, hz],
      ],
      palette.accent,
      0.88,
    );
  }

  if (lit > 0.05) {
    drawLine3D(
      ctx,
      cam,
      [gpuX0 + 18, gpuCy + gpuThick * 0.5 + 0.6, sz + gpuH - 3],
      [gpuX0 + 82, gpuCy + gpuThick * 0.5 + 0.6, sz + gpuH - 3],
      palette.accent,
      1.7,
    );
  }

  const fanY = gpuCy + gpuThick * 0.5 + 0.8;
  const fanXs = [sx - 27, sx + 32, sx + 91];
  fanXs.forEach((fx, fi) => {
    drawCurvedImpeller3D(
      ctx,
      cam,
      [fx, fanY, gpuCz - 1],
      22,
      'y',
      fanSpin * (fi === 1 ? -1 : 1) + fi * 0.62,
      9,
      palette.strokePrimary,
      palette.accent,
      1.08,
    );
  });

  return {
    rightTipWorld: [gpuX1, gpuCy + gpuThick * 0.5, gpuCz + 8],
  };
}

export function drawPerforatedChassisCover(
  ctx: CanvasRenderingContext2D,
  cam: Camera3D,
  center: Vec3,
  palette: ThemePalette,
  postGlow: number,
): void {
  const [cx, cy, cz] = center;
  const fill = palette.fills.chassisCover;
  drawBox3D(
    ctx,
    cam,
    [cx, cy, cz],
    [PCB_W + 10, PCB_H + 10, 4.5],
    postGlow > 0.3 ? palette.accent : palette.strokePrimary,
    fill,
    1.05,
  );
  const zTop = cz + 2.5;
  drawPolyline3D(
    ctx,
    cam,
    [
      [cx - PCB_W * 0.42, cy - PCB_H * 0.43, zTop],
      [cx + PCB_W * 0.42, cy - PCB_H * 0.43, zTop],
      [cx + PCB_W * 0.42, cy + PCB_H * 0.43, zTop],
      [cx - PCB_W * 0.42, cy + PCB_H * 0.43, zTop],
    ],
    palette.strokeMid,
    0.82,
    true,
  );
  for (let r = -6; r <= 6; r += 1) {
    drawLine3D(
      ctx,
      cam,
      [cx - PCB_W * 0.39, cy + r * 17.5, zTop + 0.1],
      [cx + PCB_W * 0.39, cy + r * 17.5, zTop + 0.1],
      palette.strokeFaint,
      0.75,
      [4, 4],
    );
  }
  for (let c = -3; c <= 3; c += 1) {
    drawLine3D(
      ctx,
      cam,
      [cx + c * 26, cy - PCB_H * 0.40, zTop + 0.1],
      [cx + c * 26, cy + PCB_H * 0.40, zTop + 0.1],
      palette.strokeFaint,
      0.62,
      [2, 6],
    );
  }
}

export function drawWorkstationPostEffects(
  ctx: CanvasRenderingContext2D,
  cam: Camera3D,
  palette: ThemePalette,
  lang: SiteLang,
  opts: {
    postP: number;
    timeSec: number;
    masterAlpha: number;
    stampAlpha: number;
    /** Optional scroll-driven phase for Active Hold airflow & POST ripple scrubbing */
    scrollPhase?: number;
  },
): void {
  const { postP, timeSec, masterAlpha, stampAlpha } = opts;
  if (postP <= 0.01) return;

  const sp = opts.scrollPhase ?? 0;
  const dict = getDictionary(lang).order.hardwareStage;
  const waveCycle =
    postP < 0.98 ? easeOutCubic(postP) : (((timeSec * 0.35 + sp * 1.6) % 1) + 1) % 1;
  const waveAlpha =
    postP < 0.98
      ? smoothstep(0.0, 0.16, postP) * (1 - smoothstep(0.72, 1.0, postP)) * 0.95
      : (1 - waveCycle) * 0.42;

  if (waveAlpha > 0.01) {
    const rad = lerp(24, 215, waveCycle);
    const ringPts: Vec3[] = [];
    for (let i = 0; i <= 48; i += 1) {
      const a = (i / 48) * Math.PI * 2;
      ringPts.push([
        LGA_CENTER[0] + Math.cos(a) * rad,
        LGA_CENTER[1] + Math.sin(a) * rad * 1.08,
        Z_PCB_SEAT + 14 + waveCycle * 52,
      ]);
    }
    ctx.save();
    ctx.globalAlpha = masterAlpha * waveAlpha;
    drawPolyline3D(ctx, cam, ringPts, palette.accent, 1.85, true);
    ctx.restore();

    const rad2 = lerp(12, 145, waveCycle);
    const ring2Pts: Vec3[] = [];
    for (let i = 0; i <= 36; i += 1) {
      const a = (i / 36) * Math.PI * 2;
      ring2Pts.push([
        LGA_CENTER[0] + Math.cos(a) * rad2,
        LGA_CENTER[1] + Math.sin(a) * rad2 * 1.08,
        Z_PCB_SEAT + 8 + waveCycle * 28,
      ]);
    }
    ctx.save();
    ctx.globalAlpha = masterAlpha * waveAlpha * 0.55;
    drawPolyline3D(ctx, cam, ring2Pts, palette.accent, 1.0, true, undefined, [4, 4]);
    ctx.restore();
  }

  const flowAlpha = smoothstep(0.25, 0.95, postP) * masterAlpha;
  if (flowAlpha > 0.01) {
    ctx.save();
    ctx.globalAlpha = flowAlpha * 0.72;
    const streamYs = [-88, -46, -4, 38, 76];
    streamYs.forEach((sy, si) => {
      const sp0: Vec3 = [-142, sy, Z_PCB_SEAT + 12];
      const sp1: Vec3 = [-48, sy - 6, Z_PCB_SEAT + 46];
      const sp2: Vec3 = [44, sy - 14, Z_PCB_SEAT + 78];
      const sp3: Vec3 = [128, sy - 24, Z_PCB_SEAT + 114];
      drawCubicBezier3D(ctx, cam, sp0, sp1, sp2, sp3, 24, palette.accentSoft, 1.05, [5, 4]);

      const flowU = (((timeSec * 0.35 + sp * 2.2 + si * 0.21) % 1) + 1) % 1;
      const head = evalCubicBezier3D(sp0, sp1, sp2, sp3, flowU);
      const hPt = project3D(head, cam);
      if (hPt) {
        ctx.fillStyle = palette.accent;
        ctx.beginPath();
        ctx.arc(hPt.x, hPt.y, 2.3, 0, Math.PI * 2);
        ctx.fill();
      }
    });
    ctx.restore();
  }

  if (stampAlpha > 0.01) {
    const datumPt = project3D([0, PCB_H * 0.56, Z_PCB_SEAT - 6], cam);
    if (datumPt) {
      const vw = ctx.canvas.clientWidth || 1440;
      const monoFontPx = getCanvasMonoFontSize(vw);
      ctx.save();
      ctx.globalAlpha = stampAlpha;
      ctx.shadowBlur = 0;
      ctx.shadowColor = 'transparent';
      ctx.font = `500 ${monoFontPx}px ${CANVAS_MONO_FONT_FAMILY}`;
      ctx.textAlign = 'center';
      ctx.fillStyle = palette.accent;
      ctx.fillText(dict.postReadyTag, Math.round(datumPt.x), Math.round(datumPt.y + 24 * cam.scale));
      ctx.restore();
    }
  }
}

export function drawWorkstationCallouts(
  ctx: CanvasRenderingContext2D,
  cam: Camera3D,
  w: number,
  h: number,
  palette: ThemePalette,
  lang: SiteLang,
  gpuRightTipWorld: Vec3,
  calloutAlpha: number,
): void {
  if (calloutAlpha <= 0.01) return;

  const isMobile = w < 640;
  const dict = getDictionary(lang).order.hardwareStage;

  interface CalloutDef {
    side: 'left' | 'right';
    world: Vec3;
    title: string;
    sub: string;
    accent?: boolean;
  }

  const defs: CalloutDef[] = [
    {
      side: 'left',
      world: [LGA_CENTER[0] - 32, LGA_CENTER[1] - 4, Z_PCB_SEAT + 48],
      title: dict.callouts.cpu,
      sub: dict.subLabels.cpu,
      accent: true,
    },
    {
      side: 'left',
      world: [-86, 104, Z_PCB_SEAT + 5],
      title: dict.callouts.bios,
      sub: dict.subLabels.bios,
    },
    {
      side: 'right',
      world: [DIMM_XS[3] + 4, -64, Z_PCB_SEAT + 28],
      title: dict.callouts.ddr5,
      sub: dict.subLabels.ddr5,
    },
    {
      side: 'right',
      world: gpuRightTipWorld,
      title: dict.callouts.gpu,
      sub: dict.subLabels.gpu,
      accent: true,
    },
  ];

  const leftItems: { d: CalloutDef; x: number; y: number }[] = [];
  const rightItems: { d: CalloutDef; x: number; y: number }[] = [];

  defs.forEach((d) => {
    const pt = project3D(d.world, cam);
    if (!pt) return;
    if (d.side === 'left') leftItems.push({ d, x: pt.x, y: pt.y });
    else rightItems.push({ d, x: pt.x, y: pt.y });
  });

  const separateLabels = (items: { d: CalloutDef; x: number; y: number }[]): number[] => {
    items.sort((a, b) => a.y - b.y);
    const ys = items.map((it) => it.y);
    const minGap = isMobile ? 50 : w >= 2300 ? 96 : w >= 1920 ? 88 : 78;
    for (let i = 1; i < ys.length; i += 1) {
      if (ys[i] - ys[i - 1] < minGap) ys[i] = ys[i - 1] + minGap;
    }
    return ys;
  };

  const leftYs = separateLabels(leftItems);
  const rightYs = separateLabels(rightItems);

  if (isMobile) {
    const topRailY = clamp(cam.cy - 142, 266, h - 220);
    const botRailY = clamp(cam.cy + 144, topRailY + 204, h - 38);

    if (leftItems[0]) {
      drawCalloutLeader(
        ctx,
        leftItems[0].x,
        leftItems[0].y,
        Math.max(46, leftItems[0].x - 24),
        16,
        topRailY,
        'left',
        leftItems[0].d.title,
        undefined,
        palette,
        calloutAlpha,
        Boolean(leftItems[0].d.accent),
        w,
        'above',
      );
    }
    if (leftItems[1]) {
      drawCalloutLeader(
        ctx,
        leftItems[1].x,
        leftItems[1].y,
        Math.max(46, leftItems[1].x - 24),
        16,
        botRailY,
        'left',
        leftItems[1].d.title,
        undefined,
        palette,
        calloutAlpha,
        Boolean(leftItems[1].d.accent),
        w,
        'below',
      );
    }
    if (rightItems[0]) {
      drawCalloutLeader(
        ctx,
        rightItems[0].x,
        rightItems[0].y,
        Math.min(w - 46, rightItems[0].x + 24),
        w - 16,
        topRailY,
        'right',
        rightItems[0].d.title,
        undefined,
        palette,
        calloutAlpha,
        Boolean(rightItems[0].d.accent),
        w,
        'above',
      );
    }
    if (rightItems[1]) {
      drawCalloutLeader(
        ctx,
        rightItems[1].x,
        rightItems[1].y,
        Math.min(w - 46, rightItems[1].x + 24),
        w - 16,
        botRailY,
        'right',
        rightItems[1].d.title,
        undefined,
        palette,
        calloutAlpha,
        Boolean(rightItems[1].d.accent),
        w,
        'below',
      );
    }
  } else {
    const leftLabelX = Math.max(240, cam.cx - 215 * cam.scale - 90);
    const rightLabelX = Math.min(w - 240, cam.cx + 215 * cam.scale + 90);

    leftItems.forEach((it, idx) => {
      drawCalloutLeader(
        ctx,
        it.x,
        it.y,
        (it.x + leftLabelX) * 0.5,
        leftLabelX,
        leftYs[idx],
        'right',
        it.d.title,
        it.d.sub,
        palette,
        calloutAlpha,
        Boolean(it.d.accent),
        w,
      );
    });
    rightItems.forEach((it, idx) => {
      drawCalloutLeader(
        ctx,
        it.x,
        it.y,
        (it.x + rightLabelX) * 0.5,
        rightLabelX,
        rightYs[idx],
        'left',
        it.d.title,
        it.d.sub,
        palette,
        calloutAlpha,
        Boolean(it.d.accent),
        w,
      );
    });
  }
}

/**
 * Renders the fully assembled ATX workstation (used by Scene 04 Outro Settle
 * so the hardware collapses smoothly from Scene 03's exact final pose).
 */
export function drawAssembledWorkstation3D(
  ctx: CanvasRenderingContext2D,
  cam: Camera3D,
  w: number,
  h: number,
  palette: ThemePalette,
  lang: SiteLang,
  opts: {
    timeSec: number;
    fanPhase: number;
    pulseStrength: number;
    masterAlpha: number;
    calloutAlpha: number;
    stampAlpha: number;
  },
): void {
  const { timeSec, fanPhase, pulseStrength, masterAlpha, calloutAlpha, stampAlpha } = opts;
  if (masterAlpha <= 0.005) return;

  const pcbPos: Vec3 = [0, 0, Z_PCB_SEAT];
  const cpuPos: Vec3 = [LGA_CENTER[0], LGA_CENTER[1], Z_PCB_SEAT + 5.8];
  const cpuSize: Vec3 = [46, 52, 7.0];
  const m2Pos: Vec3 = [M2_X, M2_Y, Z_PCB_SEAT + 4.4];
  const coolerPos: Vec3 = [LGA_CENTER[0], LGA_CENTER[1], Z_PCB_SEAT + 11.2];
  const gpuPos: Vec3 = [-35, PCIE_Y1, Z_PCB_SEAT + 9.2];
  const coverPos: Vec3 = [0, 0, Z_PCB_SEAT + 90];

  const gpuFanSpin = 0.28 + fanPhase * 3.2;
  const coolerFanSpin = 0.4 + fanPhase * 2.6;

  ctx.save();
  ctx.globalAlpha = masterAlpha;

  drawAtxMotherboard(ctx, cam, pcbPos, palette, {
    ddr5LitCount: 4,
    m2Lit: 1,
    pcieLit: 1,
    cpuLatchPulse: 0,
    postWave: 1,
    timeSec,
  });

  drawM2NvmeSsd(ctx, cam, m2Pos, palette, 1);
  DIMM_XS.forEach((dx, idx) => {
    drawSingleDdr5Stick(ctx, cam, [dx, -60, Z_PCB_SEAT + 16.5], palette, idx % 2 === 1, 1);
  });

  ctx.save();
  ctx.globalAlpha = masterAlpha * 0.62;
  drawFlagshipCpu3D(ctx, cam, cpuPos, cpuSize, palette, {
    waveP: 1,
    pulseStrength,
    timeSec,
    detailLevel: 'socket',
    showLeftBusPads: false,
  });
  ctx.restore();

  drawDualTowerCooler(ctx, cam, coolerPos, palette, coolerFanSpin);

  const { rightTipWorld } = drawFlagshipTripleFanGpu(ctx, cam, gpuPos, palette, gpuFanSpin, 1);

  // 4 CNC chassis corner posts + Perforated top airflow cover
  ctx.save();
  ctx.globalAlpha = masterAlpha * 0.92;
  ctx.save();
  ctx.globalAlpha = masterAlpha * 0.65;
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
      palette.accentSoft,
      1.0,
    );
  });
  ctx.restore();
  drawPerforatedChassisCover(ctx, cam, coverPos, palette, 1);
  ctx.restore();

  drawWorkstationPostEffects(ctx, cam, palette, lang, {
    postP: 1,
    timeSec,
    masterAlpha,
    stampAlpha,
  });

  ctx.restore();

  drawWorkstationCallouts(ctx, cam, w, h, palette, lang, rightTipWorld, calloutAlpha);
}
