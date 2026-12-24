export type Vec3 = [number, number, number];

export interface Camera3D {
  cx: number;
  cy: number;
  scale: number;
  yaw: number;
  pitch: number;
  fov: number;
  camZ: number;
}

export interface ProjectedPoint {
  x: number;
  y: number;
  depth: number;
  k: number;
}

export interface OrderCanvasPalette {
  bg: string;
  strokePrimary: string;
  strokeMid: string;
  strokeFaint: string;
  surfaceFill: string;
  accent: string;
  accentSoft: string;
  accentGlow: string;
  danger: string;
  dangerSoft: string;
  textPrimary: string;
  textMuted: string;
  isDark: boolean;
}

export function getOrderCanvasPalette(isDark: boolean): OrderCanvasPalette {
  if (isDark) {
    return {
      bg: '#000000',
      strokePrimary: 'rgba(248, 250, 252, 0.92)',
      strokeMid: 'rgba(203, 213, 225, 0.58)',
      strokeFaint: 'rgba(148, 163, 184, 0.28)',
      surfaceFill: 'rgba(4, 7, 12, 0.90)',
      accent: '#7CC4FA',
      accentSoft: 'rgba(124, 196, 250, 0.34)',
      accentGlow: 'rgba(124, 196, 250, 0.08)',
      danger: '#F97316',
      dangerSoft: 'rgba(249, 115, 22, 0.28)',
      textPrimary: '#F8FAFC',
      textMuted: '#94A3B8',
      isDark: true,
    };
  }
  return {
    bg: '#FFFFFF',
    strokePrimary: 'rgba(10, 15, 24, 0.86)',
    strokeMid: 'rgba(51, 65, 85, 0.42)',
    strokeFaint: 'rgba(100, 116, 139, 0.18)',
    surfaceFill: 'rgba(255, 255, 255, 0.94)',
    accent: '#0B6BCB',
    accentSoft: 'rgba(11, 107, 203, 0.26)',
    accentGlow: 'rgba(11, 107, 203, 0.06)',
    danger: '#EA580C',
    dangerSoft: 'rgba(234, 88, 12, 0.22)',
    textPrimary: '#0A0F18',
    textMuted: '#475569',
    isDark: false,
  };
}

export const CANVAS_CJK_FONT_FAMILY =
  '"PingFang SC", "Microsoft YaHei", "Noto Sans SC", sans-serif';
export const CANVAS_MONO_FONT_FAMILY =
  '"IBM Plex Mono", ui-monospace, "SF Mono", Menlo, Consolas, monospace';

export function hasCjk(text: string): boolean {
  return /[\u3400-\u9fff]/.test(text);
}

/**
 * Hard-floored Canvas monospace micro-label font size (>= 12px mobile, >= 13px desktop, 14-15px on 2K/4K).
 */
export function getCanvasMonoFontSize(w: number, scaleBias = 0): number {
  const base = w >= 2300 ? 15 : w >= 1920 ? 14 : w >= 640 ? 13 : 12;
  return Math.max(w < 640 ? 12 : 13, base + scaleBias);
}

/**
 * Hard-floored Canvas CJK label font size (15px baseline, 17-18px on 2K/4K).
 * Always pair with font-weight 400 (regular) to avoid stroke halation/bleed on pure black.
 */
export function getCanvasCjkFontSize(w: number): number {
  if (w >= 2300) return 18;
  if (w >= 1920) return 17;
  if (w >= 640) return 15;
  return 14;
}

export function rotatePoint3D(p: Vec3, yaw: number, pitch: number): Vec3 {
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  // Rotate around Z axis (azimuthal yaw) so coin cell / PC stays upright
  const x1 = p[0] * cy - p[1] * sy;
  const y1 = p[0] * sy + p[1] * cy;
  const z1 = p[2];

  // Tilt around X axis (camera pitch: 0 = top-down, PI/2 = edge-on)
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);
  const y2 = y1 * cp - z1 * sp;
  const z2 = y1 * sp + z1 * cp;

  return [x1, y2, z2];
}

// Inverse camera-plane basis: maps screen-aligned (uRight, vDown, wTowardCam) into world delta
export function camOffsetToWorld(
  uRight: number,
  vDown: number,
  wTowardCam: number,
  yaw: number,
  pitch: number,
): Vec3 {
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);
  const y1 = vDown * cp + wTowardCam * sp;
  const z1 = -vDown * sp + wTowardCam * cp;
  const x1 = uRight;

  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const dx = x1 * cy + y1 * sy;
  const dy = -x1 * sy + y1 * cy;
  return [dx, dy, z1];
}

export function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0 || 1e-6), 0, 1);
  return t * t * (3 - 2 * t);
}

export function easeInOutCubic(t: number): number {
  const c = clamp(t, 0, 1);
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
}

export function easeOutCubic(t: number): number {
  const c = clamp(t, 0, 1);
  return 1 - Math.pow(1 - c, 3);
}

export function evalCubicBezier3D(
  p0: Vec3,
  p1: Vec3,
  p2: Vec3,
  p3: Vec3,
  t: number,
): Vec3 {
  const u = 1 - t;
  const uu = u * u;
  const uuu = uu * u;
  const tt = t * t;
  const ttt = tt * t;
  return [
    uuu * p0[0] + 3 * uu * t * p1[0] + 3 * u * tt * p2[0] + ttt * p3[0],
    uuu * p0[1] + 3 * uu * t * p1[1] + 3 * u * tt * p2[1] + ttt * p3[1],
    uuu * p0[2] + 3 * uu * t * p1[2] + 3 * u * tt * p2[2] + ttt * p3[2],
  ];
}

export function project3D(p: Vec3, cam: Camera3D): ProjectedPoint | null {
  const [, ,] = [0, 0];
  const r = rotatePoint3D(p, cam.yaw, cam.pitch);
  // Screen Y maps to rotated Y (negated Z-up feels upright)
  // Using pitch from top: r[1] is horizontal depth-vertical, r[2] goes toward camera
  const depth = cam.camZ - r[2];
  if (depth < 24) return null;
  const k = (cam.fov / depth) * cam.scale;
  return {
    x: cam.cx + r[0] * k,
    y: cam.cy + r[1] * k,
    depth,
    k,
  };
}

export interface DiscOptions {
  thickness?: number;
  stroke: string;
  sideStroke?: string;
  fill?: string;
  lineWidth?: number;
  dashed?: number[];
  bevel?: number;
  innerRingRatio?: number;
  porousDots?: boolean;
  hatchLines?: number;
  highlightArc?: string;
}

export function drawDisc3D(
  ctx: CanvasRenderingContext2D,
  cam: Camera3D,
  z: number,
  radius: number,
  segments: number,
  opts: DiscOptions,
): void {
  const thickness = opts.thickness ?? 0;
  const zTop = z + thickness * 0.5;
  const zBot = z - thickness * 0.5;

  const topPts: ProjectedPoint[] = [];
  const botPts: ProjectedPoint[] = [];

  for (let i = 0; i < segments; i += 1) {
    const theta = (i / segments) * Math.PI * 2;
    const cx = Math.cos(theta) * radius;
    const cy = Math.sin(theta) * radius;
    const pt = project3D([cx, cy, zTop], cam);
    if (!pt) return;
    topPts.push(pt);
    if (thickness > 0) {
      const pb = project3D([cx, cy, zBot], cam);
      if (!pb) return;
      botPts.push(pb);
    }
  }

  ctx.save();

  // Fill & lower rim silhouette for thick layers
  if (thickness > 0 && botPts.length === segments) {
    // Draw bottom visible rim
    ctx.beginPath();
    ctx.moveTo(botPts[0].x, botPts[0].y);
    for (let i = 1; i < segments; i += 1) {
      ctx.lineTo(botPts[i].x, botPts[i].y);
    }
    ctx.closePath();
    if (opts.fill) {
      ctx.fillStyle = opts.fill;
      ctx.fill();
    }
    ctx.strokeStyle = opts.sideStroke ?? opts.stroke;
    ctx.lineWidth = Math.max(0.7, (opts.lineWidth ?? 1) * 0.78);
    if (opts.dashed) ctx.setLineDash(opts.dashed);
    ctx.stroke();

    // Draw side connecting tangent ticks (subtle machined wall ribs)
    ctx.setLineDash([]);
    ctx.beginPath();
    for (let i = 0; i < segments; i += 1) {
      if (i % 6 !== 0) continue;
      const tPt = topPts[i];
      const bPt = botPts[i];
      if (bPt.y >= tPt.y - 0.5) {
        ctx.moveTo(tPt.x, tPt.y);
        ctx.lineTo(bPt.x, bPt.y);
      }
    }
    ctx.strokeStyle = opts.sideStroke ?? opts.stroke;
    ctx.globalAlpha *= 0.45;
    ctx.lineWidth = 0.7;
    ctx.stroke();
    ctx.globalAlpha = opts.sideStroke ? ctx.globalAlpha / 0.45 : ctx.globalAlpha / 0.45;
  }

  // Top face fill + outer stroke
  ctx.beginPath();
  ctx.moveTo(topPts[0].x, topPts[0].y);
  for (let i = 1; i < segments; i += 1) {
    ctx.lineTo(topPts[i].x, topPts[i].y);
  }
  ctx.closePath();
  if (opts.fill) {
    ctx.fillStyle = opts.fill;
    ctx.fill();
  }
  ctx.strokeStyle = opts.stroke;
  ctx.lineWidth = opts.lineWidth ?? 1;
  ctx.setLineDash(opts.dashed ?? []);
  ctx.stroke();
  ctx.setLineDash([]);

  // Optional beveled inner groove ring
  if (opts.innerRingRatio && opts.innerRingRatio > 0 && opts.innerRingRatio < 1) {
    const r2 = radius * opts.innerRingRatio;
    ctx.beginPath();
    for (let i = 0; i < segments; i += 1) {
      const theta = (i / segments) * Math.PI * 2;
      const pt = project3D([Math.cos(theta) * r2, Math.sin(theta) * r2, zTop], cam);
      if (!pt) continue;
      if (i === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    }
    ctx.closePath();
    ctx.strokeStyle = opts.sideStroke ?? opts.stroke;
    ctx.lineWidth = Math.max(0.65, (opts.lineWidth ?? 1) * 0.7);
    ctx.stroke();
  }

  // Optional machined metallic highlight arc
  if (opts.highlightArc) {
    ctx.beginPath();
    let started = false;
    for (let i = 0; i <= 18; i += 1) {
      const theta = Math.PI * 0.92 + (i / 18) * Math.PI * 0.56;
      const pt = project3D([Math.cos(theta) * radius, Math.sin(theta) * radius, zTop], cam);
      if (!pt) continue;
      if (!started) {
        ctx.moveTo(pt.x, pt.y);
        started = true;
      } else {
        ctx.lineTo(pt.x, pt.y);
      }
    }
    ctx.strokeStyle = opts.highlightArc;
    ctx.lineWidth = (opts.lineWidth ?? 1) * 1.45;
    ctx.stroke();
  }

  // Optional porous micro-grid (Separator / Active Cathode texture)
  if (opts.hatchLines && opts.hatchLines > 0) {
    const count = opts.hatchLines;
    ctx.beginPath();
    for (let k = -count; k <= count; k += 1) {
      const u = (k / (count + 1)) * radius;
      const half = Math.sqrt(Math.max(0, radius * radius - u * u)) * 0.92;
      if (half < 4) continue;
      const a1 = project3D([-half, u, zTop], cam);
      const a2 = project3D([half, u, zTop], cam);
      if (a1 && a2) {
        ctx.moveTo(a1.x, a1.y);
        ctx.lineTo(a2.x, a2.y);
      }
      const b1 = project3D([u, -half, zTop], cam);
      const b2 = project3D([u, half, zTop], cam);
      if (b1 && b2) {
        ctx.moveTo(b1.x, b1.y);
        ctx.lineTo(b2.x, b2.y);
      }
    }
    ctx.strokeStyle = opts.sideStroke ?? opts.stroke;
    ctx.lineWidth = 0.6;
    ctx.stroke();
  }

  if (opts.porousDots) {
    ctx.fillStyle = opts.stroke;
    const rings = [0.22, 0.44, 0.66, 0.84];
    for (let ri = 0; ri < rings.length; ri += 1) {
      const rr = radius * rings[ri];
      const n = 6 + ri * 6;
      for (let i = 0; i < n; i += 1) {
        const theta = (i / n) * Math.PI * 2 + ri * 0.3;
        const pt = project3D([Math.cos(theta) * rr, Math.sin(theta) * rr, zTop], cam);
        if (!pt) continue;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, Math.max(0.8, 1.3 * Math.min(2, cam.scale)), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  ctx.restore();
}

export function drawWaveSpring3D(
  ctx: CanvasRenderingContext2D,
  cam: Camera3D,
  z: number,
  radius: number,
  amplitude: number,
  lobes: number,
  segments: number,
  stroke: string,
  lineWidth = 1.25,
): void {
  const outer: ProjectedPoint[] = [];
  const inner: ProjectedPoint[] = [];
  const rInner = radius * 0.72;

  for (let i = 0; i <= segments; i += 1) {
    const theta = (i / segments) * Math.PI * 2;
    const dz = Math.sin(theta * lobes) * amplitude;
    const po = project3D([Math.cos(theta) * radius, Math.sin(theta) * radius, z + dz], cam);
    const pi = project3D([Math.cos(theta) * rInner, Math.sin(theta) * rInner, z + dz], cam);
    if (po) outer.push(po);
    if (pi) inner.push(pi);
  }

  ctx.save();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lineWidth;

  if (outer.length > 1) {
    ctx.beginPath();
    ctx.moveTo(outer[0].x, outer[0].y);
    for (let i = 1; i < outer.length; i += 1) ctx.lineTo(outer[i].x, outer[i].y);
    ctx.stroke();
  }

  if (inner.length > 1) {
    ctx.globalAlpha *= 0.65;
    ctx.lineWidth = Math.max(0.7, lineWidth * 0.72);
    ctx.beginPath();
    ctx.moveTo(inner[0].x, inner[0].y);
    for (let i = 1; i < inner.length; i += 1) ctx.lineTo(inner[i].x, inner[i].y);
    ctx.stroke();
  }

  // Radial stiffening ribs across wave washer
  ctx.globalAlpha *= 0.65;
  ctx.beginPath();
  for (let i = 0; i < outer.length; i += 8) {
    if (inner[i]) {
      ctx.moveTo(outer[i].x, outer[i].y);
      ctx.lineTo(inner[i].x, inner[i].y);
    }
  }
  ctx.stroke();
  ctx.restore();
}

export function drawBox3D(
  ctx: CanvasRenderingContext2D,
  cam: Camera3D,
  center: Vec3,
  size: Vec3,
  stroke: string,
  fill?: string,
  lineWidth = 1,
): void {
  const [cx, cy, cz] = center;
  const hx = size[0] * 0.5;
  const hy = size[1] * 0.5;
  const hz = size[2] * 0.5;

  const corners: Vec3[] = [
    [cx - hx, cy - hy, cz - hz], // 0
    [cx + hx, cy - hy, cz - hz], // 1
    [cx + hx, cy + hy, cz - hz], // 2
    [cx - hx, cy + hy, cz - hz], // 3
    [cx - hx, cy - hy, cz + hz], // 4
    [cx + hx, cy - hy, cz + hz], // 5
    [cx + hx, cy + hy, cz + hz], // 6
    [cx - hx, cy + hy, cz + hz], // 7
  ];

  const p = corners.map((c) => project3D(c, cam));
  if (p.some((pt) => pt === null)) return;
  const pts = p as ProjectedPoint[];

  const faces = [
    [0, 1, 2, 3], // bottom
    [0, 1, 5, 4], // back
    [1, 2, 6, 5], // right
    [2, 3, 7, 6], // front
    [3, 0, 4, 7], // left
    [4, 5, 6, 7], // top
  ];

  ctx.save();
  const baseAlpha = ctx.globalAlpha;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lineWidth;

  for (let fi = 0; fi < faces.length; fi += 1) {
    const f = faces[fi];
    // Draw bottom & sides subtly, fill top cleanly to avoid chaotic wireframe transparency
    ctx.beginPath();
    ctx.moveTo(pts[f[0]].x, pts[f[0]].y);
    ctx.lineTo(pts[f[1]].x, pts[f[1]].y);
    ctx.lineTo(pts[f[2]].x, pts[f[2]].y);
    ctx.lineTo(pts[f[3]].x, pts[f[3]].y);
    ctx.closePath();

    if (fill && (fi === 5 || fi === 2 || fi === 3)) {
      ctx.globalAlpha = baseAlpha;
      ctx.fillStyle = fill;
      ctx.fill();
    }
    ctx.globalAlpha = baseAlpha * (fi === 0 ? 0.25 : fi === 1 || fi === 4 ? 0.48 : 1);
    ctx.stroke();
  }

  ctx.restore();
}

export function drawLine3D(
  ctx: CanvasRenderingContext2D,
  cam: Camera3D,
  a: Vec3,
  b: Vec3,
  stroke: string,
  lineWidth = 1,
  dashed?: number[],
): void {
  const pa = project3D(a, cam);
  const pb = project3D(b, cam);
  if (!pa || !pb) return;
  ctx.save();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lineWidth;
  if (dashed && dashed.length > 0) ctx.setLineDash(dashed);
  ctx.beginPath();
  ctx.moveTo(pa.x, pa.y);
  ctx.lineTo(pb.x, pb.y);
  ctx.stroke();
  ctx.restore();
}

export function drawPolyline3D(
  ctx: CanvasRenderingContext2D,
  cam: Camera3D,
  pts: Vec3[],
  stroke: string,
  lineWidth = 1,
  closed = false,
  fill?: string,
  dashed?: number[],
): void {
  if (pts.length < 2) return;
  const proj: ProjectedPoint[] = [];
  for (let i = 0; i < pts.length; i += 1) {
    const p = project3D(pts[i], cam);
    if (!p) return;
    proj.push(p);
  }
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(proj[0].x, proj[0].y);
  for (let i = 1; i < proj.length; i += 1) {
    ctx.lineTo(proj[i].x, proj[i].y);
  }
  if (closed) ctx.closePath();
  if (fill && closed) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lineWidth;
  if (dashed && dashed.length > 0) ctx.setLineDash(dashed);
  ctx.stroke();
  ctx.restore();
}

export function drawCubicBezier3D(
  ctx: CanvasRenderingContext2D,
  cam: Camera3D,
  p0: Vec3,
  p1: Vec3,
  p2: Vec3,
  p3: Vec3,
  steps: number,
  stroke: string,
  lineWidth = 1,
  dashed?: number[],
): void {
  const pts: Vec3[] = [];
  for (let i = 0; i <= steps; i += 1) {
    pts.push(evalCubicBezier3D(p0, p1, p2, p3, i / steps));
  }
  drawPolyline3D(ctx, cam, pts, stroke, lineWidth, false, undefined, dashed);
}

export function drawSphere3D(
  ctx: CanvasRenderingContext2D,
  cam: Camera3D,
  center: Vec3,
  radius3D: number,
  stroke: string,
  fill: string,
  highlight?: string,
): ProjectedPoint | null {
  const pt = project3D(center, cam);
  if (!pt) return null;
  const r = Math.max(1.4, radius3D * pt.k);

  ctx.save();
  ctx.beginPath();
  ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = Math.max(0.75, Math.min(1.4, r * 0.14));
  ctx.stroke();

  if (r > 3.6) {
    ctx.beginPath();
    ctx.ellipse(pt.x, pt.y, r * 0.96, r * 0.34, -0.35, 0, Math.PI * 2);
    ctx.strokeStyle = stroke;
    ctx.globalAlpha *= 0.32;
    ctx.lineWidth = 0.65;
    ctx.stroke();
  }

  if (highlight && r > 2.4) {
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.arc(pt.x - r * 0.28, pt.y - r * 0.28, Math.max(0.9, r * 0.22), 0, Math.PI * 2);
    ctx.fillStyle = highlight;
    ctx.fill();
  }
  ctx.restore();
  return pt;
}

export interface TiltedPlaneOptions {
  stroke: string;
  fill?: string;
  gridCols?: number;
  gridRows?: number;
  gridStroke?: string;
  lineWidth?: number;
  laserT?: number;
  laserColor?: string;
  laserAlpha?: number;
  laserSpan?: number;
}

export function drawTiltedPlane3D(
  ctx: CanvasRenderingContext2D,
  cam: Camera3D,
  corners: [Vec3, Vec3, Vec3, Vec3],
  opts: TiltedPlaneOptions,
): void {
  const [c0, c1, c2, c3] = corners;
  const p = [
    project3D(c0, cam),
    project3D(c1, cam),
    project3D(c2, cam),
    project3D(c3, cam),
  ];
  if (p.some((pt) => pt === null)) return;
  const pts = p as ProjectedPoint[];

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  ctx.lineTo(pts[1].x, pts[1].y);
  ctx.lineTo(pts[2].x, pts[2].y);
  ctx.lineTo(pts[3].x, pts[3].y);
  ctx.closePath();

  if (opts.fill) {
    ctx.fillStyle = opts.fill;
    ctx.fill();
  }

  if (opts.gridCols && opts.gridRows && opts.gridStroke) {
    ctx.strokeStyle = opts.gridStroke;
    ctx.lineWidth = 0.65;
    ctx.beginPath();
    for (let c = 1; c < opts.gridCols; c += 1) {
      const u = c / opts.gridCols;
      const top: Vec3 = [lerp(c0[0], c1[0], u), lerp(c0[1], c1[1], u), lerp(c0[2], c1[2], u)];
      const bot: Vec3 = [lerp(c3[0], c2[0], u), lerp(c3[1], c2[1], u), lerp(c3[2], c2[2], u)];
      const pt = project3D(top, cam);
      const pb = project3D(bot, cam);
      if (pt && pb) {
        ctx.moveTo(pt.x, pt.y);
        ctx.lineTo(pb.x, pb.y);
      }
    }
    for (let r = 1; r < opts.gridRows; r += 1) {
      const v = r / opts.gridRows;
      const left: Vec3 = [lerp(c0[0], c3[0], v), lerp(c0[1], c3[1], v), lerp(c0[2], c3[2], v)];
      const right: Vec3 = [lerp(c1[0], c2[0], v), lerp(c1[1], c2[1], v), lerp(c1[2], c2[2], v)];
      const pl = project3D(left, cam);
      const pr = project3D(right, cam);
      if (pl && pr) {
        ctx.moveTo(pl.x, pl.y);
        ctx.lineTo(pr.x, pr.y);
      }
    }
    ctx.stroke();
  }

  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  ctx.lineTo(pts[1].x, pts[1].y);
  ctx.lineTo(pts[2].x, pts[2].y);
  ctx.lineTo(pts[3].x, pts[3].y);
  ctx.closePath();
  ctx.strokeStyle = opts.stroke;
  ctx.lineWidth = opts.lineWidth ?? 1.15;
  ctx.stroke();

  const laserAlpha = opts.laserAlpha ?? 1;
  const laserSpan = clamp(opts.laserSpan ?? 1, 0, 1);
  if (typeof opts.laserT === 'number' && opts.laserColor && laserAlpha > 0.005 && laserSpan > 0.01) {
    const baseAlpha = ctx.globalAlpha;
    const v = clamp(opts.laserT, 0, 1);
    const lLeftFull: Vec3 = [lerp(c0[0], c3[0], v), lerp(c0[1], c3[1], v), lerp(c0[2], c3[2], v)];
    const lRightFull: Vec3 = [lerp(c1[0], c2[0], v), lerp(c1[1], c2[1], v), lerp(c1[2], c2[2], v)];
    const halfSpan = 0.5 * laserSpan;
    const uA = 0.5 - halfSpan;
    const uB = 0.5 + halfSpan;
    const lLeft: Vec3 = [
      lerp(lLeftFull[0], lRightFull[0], uA),
      lerp(lLeftFull[1], lRightFull[1], uA),
      lerp(lLeftFull[2], lRightFull[2], uA),
    ];
    const lRight: Vec3 = [
      lerp(lLeftFull[0], lRightFull[0], uB),
      lerp(lLeftFull[1], lRightFull[1], uB),
      lerp(lLeftFull[2], lRightFull[2], uB),
    ];
    const pl = project3D(lLeft, cam);
    const pr = project3D(lRight, cam);
    if (pl && pr) {
      // Soft halo beam (strictly multiplied by parent alpha * laserAlpha)
      ctx.save();
      ctx.strokeStyle = opts.laserColor;
      ctx.globalAlpha = baseAlpha * laserAlpha * 0.28;
      ctx.lineWidth = 5.5;
      ctx.beginPath();
      ctx.moveTo(pl.x, pl.y);
      ctx.lineTo(pr.x, pr.y);
      ctx.stroke();
      // Razor core laser
      ctx.globalAlpha = baseAlpha * laserAlpha * 0.96;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(pl.x, pl.y);
      ctx.lineTo(pr.x, pr.y);
      ctx.stroke();
      ctx.restore();
    }
  }

  ctx.restore();
}

export function drawCurvedImpeller3D(
  ctx: CanvasRenderingContext2D,
  cam: Camera3D,
  center: Vec3,
  radius: number,
  axis: 'y' | 'z',
  spinAngle: number,
  blades: number,
  stroke: string,
  accentStroke: string,
  lineWidth = 1.05,
): void {
  const [cx, cy, cz] = center;
  const ringPts = (r: number, steps: number): Vec3[] => {
    const arr: Vec3[] = [];
    for (let i = 0; i <= steps; i += 1) {
      const a = (i / steps) * Math.PI * 2;
      if (axis === 'y') {
        arr.push([cx + Math.cos(a) * r, cy, cz + Math.sin(a) * r]);
      } else {
        arr.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r, cz]);
      }
    }
    return arr;
  };

  const toVec = (r: number, a: number): Vec3 =>
    axis === 'y'
      ? [cx + Math.cos(a) * r, cy, cz + Math.sin(a) * r]
      : [cx + Math.cos(a) * r, cy + Math.sin(a) * r, cz];

  // Outer shroud ring
  drawPolyline3D(ctx, cam, ringPts(radius, 36), accentStroke, lineWidth * 1.15, true);
  // Inner intake bevel
  drawPolyline3D(ctx, cam, ringPts(radius * 0.9, 32), stroke, Math.max(0.65, lineWidth * 0.65), true);

  // Curved swept airfoil blades (leading + trailing contour)
  const rHub = radius * 0.25;
  const rTip = radius * 0.88;
  for (let b = 0; b < blades; b += 1) {
    const baseAngle = spinAngle + (b / blades) * Math.PI * 2;
    const p0 = toVec(rHub, baseAngle);
    const p1 = toVec(radius * 0.5, baseAngle + 0.16);
    const p2 = toVec(radius * 0.72, baseAngle + 0.38);
    const p3 = toVec(rTip, baseAngle + 0.62);
    drawCubicBezier3D(ctx, cam, p0, p1, p2, p3, 8, stroke, Math.max(0.8, lineWidth * 0.92));

    // Trailing swept blade edge for real airfoil thickness
    const q0 = toVec(rHub, baseAngle + 0.24);
    const q1 = toVec(radius * 0.54, baseAngle + 0.36);
    const q2 = toVec(radius * 0.76, baseAngle + 0.54);
    const q3 = toVec(rTip * 0.97, baseAngle + 0.74);
    drawCubicBezier3D(ctx, cam, q0, q1, q2, q3, 7, stroke, Math.max(0.55, lineWidth * 0.55));
  }

  // Center rotor hub disc
  drawPolyline3D(ctx, cam, ringPts(rHub, 18), accentStroke, lineWidth * 1.05, true);
  drawPolyline3D(ctx, cam, ringPts(rHub * 0.45, 12), stroke, Math.max(0.65, lineWidth * 0.65), true);
}

export function drawFinStack3D(
  ctx: CanvasRenderingContext2D,
  cam: Camera3D,
  origin: Vec3,
  size: Vec3,
  count: number,
  stackAxis: 'x' | 'z',
  stroke: string,
  lineWidth = 0.72,
): void {
  const [ox, oy, oz] = origin;
  const [sx, sy, sz] = size;
  const hx = sx * 0.5;
  const hy = sy * 0.5;
  const hz = sz * 0.5;

  ctx.save();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lineWidth;
  ctx.beginPath();

  for (let i = 0; i < count; i += 1) {
    const f = count > 1 ? i / (count - 1) : 0.5;
    if (stackAxis === 'x') {
      const fx = ox - hx + f * sx;
      const pts = [
        project3D([fx, oy - hy, oz - hz], cam),
        project3D([fx, oy + hy, oz - hz], cam),
        project3D([fx, oy + hy, oz + hz], cam),
        project3D([fx, oy - hy, oz + hz], cam),
      ];
      if (pts.every(Boolean)) {
        const p = pts as ProjectedPoint[];
        ctx.moveTo(p[0].x, p[0].y);
        ctx.lineTo(p[1].x, p[1].y);
        ctx.lineTo(p[2].x, p[2].y);
        ctx.lineTo(p[3].x, p[3].y);
        ctx.closePath();
      }
    } else {
      const fz = oz - hz + f * sz;
      const pts = [
        project3D([ox - hx, oy - hy, fz], cam),
        project3D([ox + hx, oy - hy, fz], cam),
        project3D([ox + hx, oy + hy, fz], cam),
        project3D([ox - hx, oy + hy, fz], cam),
      ];
      if (pts.every(Boolean)) {
        const p = pts as ProjectedPoint[];
        ctx.moveTo(p[0].x, p[0].y);
        ctx.lineTo(p[1].x, p[1].y);
        ctx.lineTo(p[2].x, p[2].y);
        ctx.lineTo(p[3].x, p[3].y);
        ctx.closePath();
      }
    }
  }
  ctx.stroke();
  ctx.restore();
}

export function drawUHeatpipe3D(
  ctx: CanvasRenderingContext2D,
  cam: Camera3D,
  x: number,
  y: number,
  zBase: number,
  halfSpanX: number,
  heightZ: number,
  stroke: string,
  lineWidth = 1.25,
): void {
  const curvePts: Vec3[] = [
    [x - halfSpanX, y, zBase + heightZ],
    [x - halfSpanX, y, zBase + heightZ * 0.28],
    [x - halfSpanX * 0.85, y, zBase + 3],
    [x - halfSpanX * 0.4, y, zBase],
    [x + halfSpanX * 0.4, y, zBase],
    [x + halfSpanX * 0.85, y, zBase + 3],
    [x + halfSpanX, y, zBase + heightZ * 0.28],
    [x + halfSpanX, y, zBase + heightZ],
  ];
  drawPolyline3D(ctx, cam, curvePts, stroke, lineWidth, false);
}

export function drawCalloutLeader(
  ctx: CanvasRenderingContext2D,
  anchorX: number,
  anchorY: number,
  elbowX: number,
  labelX: number,
  labelY: number,
  align: 'left' | 'right',
  title: string,
  subtitle: string | undefined,
  palette: OrderCanvasPalette,
  alpha: number,
  highlight = false,
  viewportWidth = 1440,
  labelOffsetMode: 'inline' | 'above' | 'below' = 'inline',
): void {
  if (alpha <= 0.01) return;

  const titleIsCjk = hasCjk(title);
  const titleFontSize = titleIsCjk
    ? getCanvasCjkFontSize(viewportWidth)
    : Math.max(13, getCanvasMonoFontSize(viewportWidth, 0.5));
  // CJK MUST use regular weight (400) on pure black Canvas to prevent stroke halation & blurring
  const titleFont = titleIsCjk
    ? `400 ${titleFontSize}px ${CANVAS_CJK_FONT_FAMILY}`
    : `500 ${titleFontSize}px ${CANVAS_MONO_FONT_FAMILY}`;

  const subIsCjk = Boolean(subtitle && hasCjk(subtitle));
  const subFontSize = subIsCjk
    ? Math.max(13, getCanvasCjkFontSize(viewportWidth) - 2)
    : Math.max(13, getCanvasMonoFontSize(viewportWidth));
  const subFont = subIsCjk
    ? `400 ${subFontSize}px ${CANVAS_CJK_FONT_FAMILY}`
    : `400 ${subFontSize}px ${CANVAS_MONO_FONT_FAMILY}`;

  ctx.save();
  ctx.globalAlpha = clamp(alpha, 0, 1);
  ctx.shadowBlur = 0;
  ctx.shadowColor = 'transparent';

  // Measure rendered text width so callouts never clip at left/right viewport edges
  ctx.font = titleFont;
  const titleW = ctx.measureText(title).width;
  let subW = 0;
  if (subtitle) {
    ctx.font = subFont;
    subW = ctx.measureText(subtitle).width;
  }
  const maxTextW = Math.max(titleW, subW);
  const edgePad = viewportWidth < 640 ? 14 : 24;
  const inlineGap = labelOffsetMode === 'inline' ? 8 : 0;

  let clampedLabelX = clamp(labelX, edgePad, viewportWidth - edgePad);
  let clampedElbowX = clamp(elbowX, 12, viewportWidth - 12);
  if (align === 'left') {
    const maxSafeLabelX = Math.max(edgePad, viewportWidth - edgePad - maxTextW - inlineGap);
    if (clampedLabelX > maxSafeLabelX) {
      clampedLabelX = maxSafeLabelX;
      clampedElbowX = Math.min(clampedElbowX, clampedLabelX - (labelOffsetMode === 'inline' ? 8 : 0));
    }
  } else if (align === 'right') {
    const minSafeLabelX = Math.min(viewportWidth - edgePad, edgePad + maxTextW + inlineGap);
    if (clampedLabelX < minSafeLabelX) {
      clampedLabelX = minSafeLabelX;
      clampedElbowX = Math.max(clampedElbowX, clampedLabelX + (labelOffsetMode === 'inline' ? 8 : 0));
    }
  }

  // Thin 1px engineering leader line
  ctx.strokeStyle = highlight ? palette.accent : palette.strokeMid;
  ctx.lineWidth = highlight ? 1.15 : 0.85;
  ctx.beginPath();
  ctx.moveTo(anchorX, anchorY);
  if (Math.abs(labelY - anchorY) > 2) {
    ctx.lineTo(clampedElbowX, labelY);
  }
  ctx.lineTo(clampedLabelX, labelY);
  ctx.stroke();

  // Sharp 3px solid dot strictly anchored on the real-time projected coordinate
  ctx.beginPath();
  ctx.arc(anchorX, anchorY, highlight ? 3.2 : 2.6, 0, Math.PI * 2);
  ctx.fillStyle = highlight ? palette.accent : palette.textPrimary;
  ctx.fill();

  if (highlight) {
    ctx.beginPath();
    ctx.arc(anchorX, anchorY, 6.2, 0, Math.PI * 2);
    ctx.strokeStyle = palette.accentSoft;
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // Clamped typography (inline side-by-side or cleanly above/below horizontal rail)
  let textX: number;
  let textY: number;
  if (labelOffsetMode === 'inline') {
    textX =
      align === 'left'
        ? Math.min(viewportWidth - edgePad, clampedLabelX + 8)
        : Math.max(edgePad, clampedLabelX - 8);
    textY = subtitle ? labelY - 9 : labelY;
  } else {
    textX = clampedLabelX;
    textY = labelOffsetMode === 'above' ? labelY - 11 : labelY + 13;
  }

  const lineStep = viewportWidth >= 2300 ? 27 : viewportWidth >= 1920 ? 24 : 21;
  const rx = Math.round(textX);
  const ry = Math.round(textY);
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.font = titleFont;
  ctx.fillStyle = highlight ? palette.accent : palette.textPrimary;
  ctx.fillText(title, rx, ry);

  if (subtitle) {
    ctx.font = subFont;
    ctx.fillStyle = palette.textMuted;
    ctx.fillText(subtitle, rx, ry + lineStep);
  }

  ctx.restore();
}
