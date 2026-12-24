import {
  type Camera3D,
  type Vec3,
  drawLine3D,
  drawPolyline3D,
  drawSphere3D,
  easeInOutCubic,
  easeOutCubic,
  lerp,
  project3D,
  smoothstep,
} from '../../lib/canvas3d';
import { getDictionary } from '../../lib/i18n';
import { setLayerVisual } from '../core/hud-utils';
import type {
  HandoffState,
  RelayFrameState,
  RelayHudBindings,
  RelayScenePlugin,
} from '../core/types';
import { computeCoinCellCamera, drawCoinCellAssembly3D } from '../primitives/coin-cell';

type MolKind = 'cluster' | 'ring6' | 'poly3' | 'poly5' | 'octa' | 'tetra' | 'hexshard';

interface MolSpec {
  id: number;
  kind: MolKind;
  angle: number;
  rx: number;
  ry: number;
  zDepth: number;
  scale: number;
  rotSpeedX: number;
  rotSpeedY: number;
  phase: number;
  accent: boolean;
}

// 12 deterministic 3D structures framing the viewport periphery cleanly around the 2x3 matrix
const MOL_SPECS: MolSpec[] = [
  { id: 0, kind: 'cluster', angle: 2.86, rx: 0.80, ry: 0.42, zDepth: 75, scale: 1.08, rotSpeedX: 0.16, rotSpeedY: 0.24, phase: 0.2, accent: true },
  { id: 1, kind: 'hexshard', angle: 3.38, rx: 0.84, ry: 0.56, zDepth: -60, scale: 1.0, rotSpeedX: 0.08, rotSpeedY: 0.14, phase: 1.1, accent: true },
  { id: 2, kind: 'octa', angle: 0.24, rx: 0.82, ry: 0.46, zDepth: 90, scale: 1.06, rotSpeedX: -0.18, rotSpeedY: 0.22, phase: 2.0, accent: false },
  { id: 3, kind: 'poly5', angle: -0.34, rx: 0.82, ry: 0.58, zDepth: -40, scale: 1.02, rotSpeedX: 0.14, rotSpeedY: -0.2, phase: 0.6, accent: true },
  { id: 4, kind: 'ring6', angle: -1.96, rx: 0.72, ry: 0.78, zDepth: -110, scale: 0.92, rotSpeedX: 0.12, rotSpeedY: 0.18, phase: 3.4, accent: false },
  { id: 5, kind: 'poly3', angle: -1.16, rx: 0.68, ry: 0.78, zDepth: 55, scale: 0.95, rotSpeedX: -0.14, rotSpeedY: 0.16, phase: 4.1, accent: true },
  { id: 6, kind: 'tetra', angle: 2.18, rx: 0.76, ry: 0.76, zDepth: 110, scale: 0.96, rotSpeedX: 0.22, rotSpeedY: -0.15, phase: 2.8, accent: false },
  { id: 7, kind: 'cluster', angle: 0.92, rx: 0.78, ry: 0.74, zDepth: -75, scale: 0.92, rotSpeedX: -0.15, rotSpeedY: -0.21, phase: 5.0, accent: false },
  { id: 8, kind: 'octa', angle: -2.62, rx: 0.86, ry: 0.62, zDepth: -145, scale: 0.78, rotSpeedX: 0.11, rotSpeedY: 0.14, phase: 1.7, accent: false },
  { id: 9, kind: 'poly3', angle: 0.54, rx: 0.90, ry: 0.72, zDepth: -130, scale: 0.8, rotSpeedX: 0.19, rotSpeedY: -0.12, phase: 3.9, accent: true },
  { id: 10, kind: 'hexshard', angle: 2.38, rx: 0.78, ry: 0.72, zDepth: -90, scale: 0.84, rotSpeedX: 0.06, rotSpeedY: 0.11, phase: 0.9, accent: false },
  { id: 11, kind: 'ring6', angle: -0.68, rx: 0.88, ry: 0.68, zDepth: 65, scale: 0.86, rotSpeedX: -0.12, rotSpeedY: 0.2, phase: 2.5, accent: false },
];

// Outgoing handoff gap weight relative to this scene's sticky track (0.16 / 1.44)
const OUT_TAIL_WEIGHT = 0.16 / 1.44;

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
  trackMode: 'sticky',
  rulerIndex: 1,
  rulerHandoff: (_scene, prevScene) => Boolean(prevScene && prevScene.localProgress >= 0.857),
  defaultJumpProgress: 0.24,

  dispose(): void {
    cachedDftScrimKey = '';
    cachedDftScrim = null;
  },

  render(ctx: CanvasRenderingContext2D, frameState: RelayFrameState, handoff: HandoffState): void {
    const { w, h, timeSec, px, py, palette, lang, scene, suppressTransients } = frameState;

    // Wait until Scene 00 hands off the centered coin cell; sleep once outgoing handoff finishes
    if (scene.incomingProgress < 1 || scene.outgoingProgress >= 0.999) return;

    const p = scene.localProgress;
    const out = scene.outgoingProgress;
    const phaseTail = p + out * OUT_TAIL_WEIGHT;

    const isMobile = w < 640;
    const dict = getDictionary(lang).order.oneShot;

    const explode = easeInOutCubic(smoothstep(0.0833, 0.3889, p));
    const dive = easeInOutCubic(smoothstep(0.4306, 0.6181, p));
    const coinAlpha = 1 - smoothstep(0.5694, 0.6528, p);
    const leaderAlpha =
      smoothstep(0.1806, 0.2917, p) * (1 - smoothstep(0.4097, 0.4861, p));

    const cosmosIn = smoothstep(0.5417, 0.6944, p);
    const cosmosOut = 1 - smoothstep(0.9167, 1.0556, phaseTail);
    const cosmosAlpha = cosmosIn * cosmosOut;

    // --- PART 1: Centered CR2032 5-Layer Explosion -> Dive-In into Active Cathode ---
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
      });

      handoff.activeAnchor3D = [0, 0, 0];
      handoff.activeScreenAnchor = project3D([0, 0, 0], cam);

      drawCoinCellAssembly3D(ctx, cam, {
        w,
        h,
        explode,
        dive,
        coinAlpha,
        leaderAlpha,
        palette,
        lang,
      });
    }

    // --- PART 2: 12-Structure 3D Molecular Deep Space (Act 4) ---
    if (cosmosAlpha > 0.01) {
      const burst = easeOutCubic(smoothstep(0.5278, 0.6944, p));
      const scrollSpin = (phaseTail - 0.6528) * 2.088;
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
      ctx.globalAlpha = cosmosAlpha * (palette.isDark ? 0.22 : 0.16);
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

      const molSizeScale =
        (isMobile ? 0.62 : Math.min(1.08, Math.min(w, h) / 760)) * lerp(2.15, 1, burst);
      const outMorph = smoothstep(0.9028, 1.0556, phaseTail);

      for (let mi = 0; mi < MOL_SPECS.length; mi += 1) {
        const m = MOL_SPECS[mi];
        if (isMobile && mi >= 8) continue;

        const radFactor = lerp(0.18, 1.0, burst) * (1 + outMorph * 0.25);
        const baseX = Math.cos(m.angle) * (w * 0.5 * m.rx) * radFactor;
        const baseY = Math.sin(m.angle) * (h * 0.5 * m.ry) * radFactor;
        const depthNorm = (m.zDepth + 150) / 260;
        const parX = px * (22 + depthNorm * 34);
        const parY = py * (14 + depthNorm * 24);
        const zPos = m.zDepth + (1 - burst) * 220;

        const worldOrigin: Vec3 = [
          baseX + parX + Math.sin(timeSec * 0.4 + m.phase) * 9,
          baseY + parY + Math.cos(timeSec * 0.35 + m.phase) * 8,
          zPos,
        ];

        const ax = m.phase + timeSec * m.rotSpeedX + scrollSpin * 0.42;
        const ay = m.phase * 0.7 + timeSec * m.rotSpeedY + scrollSpin * 0.58 + px * 0.35;
        const s = 26 * m.scale * molSizeScale;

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
          lerp(isMobile ? 0.30 : 0.42, isMobile ? 0.70 : 0.92, depthNorm) *
          (1 - outMorph * 0.65);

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
            drawLine3D(ctx, cam, center, lg, bondCol, 1.15);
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
          const ringOffs: [number, number][] = [
            [0, 0],
            [1.5 * s * 0.62, 0.866 * s * 0.62],
            [-1.5 * s * 0.62, 0.866 * s * 0.62],
            [0, 1.732 * s * 0.62],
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
          const adsLocal: Vec3 = [0, 0.55 * s, s * (0.28 + approach * 0.72)];
          const adsWorld = place(adsLocal);
          const baseWorld = place([0, 0.55 * s, 0]);
          drawLine3D(ctx, cam, adsWorld, baseWorld, palette.accent, 0.85, [2, 3]);
          drawSphere3D(ctx, cam, adsWorld, s * 0.21, palette.accent, fillCol, palette.textPrimary);
          recordHandoff(adsLocal, true);
          recordHandoff([0, 0, 0], m.accent);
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

      // Soft pure-color radial readability backing behind centered 2x3 capability matrix (cached by viewport & theme)
      ctx.save();
      ctx.globalAlpha = cosmosAlpha;
      const scrimKey = `${w}|${h}|${isMobile ? 1 : 0}|${palette.isDark ? 1 : 0}`;
      if (!cachedDftScrim || cachedDftScrimKey !== scrimKey) {
        const scrimR = Math.max(w * 0.34, 290);
        const scrim = ctx.createRadialGradient(
          w * 0.5,
          h * 0.48,
          scrimR * 0.18,
          w * 0.5,
          h * 0.48,
          scrimR * 1.22,
        );
        scrim.addColorStop(0, `rgba(${palette.scrimRgb}, ${isMobile ? 0.95 : 0.88})`);
        scrim.addColorStop(0.58, `rgba(${palette.scrimRgb}, ${isMobile ? 0.78 : 0.62})`);
        scrim.addColorStop(1, `rgba(${palette.scrimRgb}, 0)`);
        cachedDftScrim = scrim;
        cachedDftScrimKey = scrimKey;
      }
      ctx.fillStyle = cachedDftScrim;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();

      // Bottom thin E(z) potential well & SCF convergence trace (COMPUTATIONAL SCHEMATIC)
      const curveW = Math.min(w - 48, 580);
      const curveX0 = (w - curveW) * 0.5;
      const curveYBase = h - (isMobile ? 42 : 48);
      ctx.save();
      ctx.globalAlpha = cosmosAlpha * 0.72;

      ctx.strokeStyle = palette.strokeFaint;
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(curveX0, curveYBase);
      ctx.lineTo(curveX0 + curveW, curveYBase);
      ctx.stroke();

      const leftW = curveW * 0.46;
      ctx.strokeStyle = palette.accent;
      ctx.lineWidth = 1.15;
      ctx.beginPath();
      let minEx = curveX0;
      let minEy = curveYBase;
      for (let i = 0; i <= 48; i += 1) {
        const u = i / 48;
        const sx = curveX0 + u * leftW;
        const morse = Math.pow(1 - Math.exp(-3.4 * (u - 0.18)), 2) - 1;
        const sy = curveYBase - 14 - (morse + 0.15) * 18;
        if (i === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
        if (Math.abs(u - 0.18) < 0.015) {
          minEx = sx;
          minEy = sy;
        }
      }
      ctx.stroke();
      ctx.fillStyle = palette.accent;
      ctx.beginPath();
      ctx.arc(minEx, minEy, 2.3, 0, Math.PI * 2);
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

      const scfU = (timeSec * 0.24) % 1;
      const mx = rightX0 + scfU * rightW;
      const mVal = Math.exp(-scfU * 4.2) * Math.cos(scfU * 14) * 18 + Math.exp(-scfU * 3.1) * 14;
      ctx.fillStyle = palette.accent;
      ctx.beginPath();
      ctx.arc(mx, curveYBase - 6 - mVal, 2.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.font = '500 9.5px "JetBrains Mono", "IBM Plex Mono", ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = palette.textMuted;
      ctx.fillText(dict.act4SchematicTag, w * 0.5, curveYBase + 16);
      ctx.restore();
    }
  },

  updateHud(frameState: RelayFrameState, hud: RelayHudBindings): void {
    const { scene } = frameState;
    const p = scene.localProgress;
    const out = scene.outgoingProgress;
    const phaseTail = p + out * OUT_TAIL_WEIGHT;

    // Headline fade-out once Scene 01 has taken ownership from Scene 00
    if (scene.incomingProgress >= 1) {
      const hlOut = smoothstep(0.1389, 0.2500, p);
      setLayerVisual(hud.dftHeadline, 1 - hlOut, -hlOut * 30, hlOut * 6);
    }

    // Act 2 exploded coin-cell narrative
    const a2In = smoothstep(0.1667, 0.2778, p);
    const a2Out = smoothstep(0.4167, 0.5000, p);
    setLayerVisual(
      hud.dftAct2,
      scene.incomingProgress >= 1 ? a2In * (1 - a2Out) : 0,
      (1 - a2In) * 20 - a2Out * 18,
      (1 - a2In) * 4 + a2Out * 5,
    );

    // Act 4 centered 2x3 verified capability matrix
    const mIn = smoothstep(0.6111, 0.7361, p);
    const mOut = smoothstep(0.9028, 1.0139, phaseTail);
    setLayerVisual(
      hud.dftMatrix,
      scene.incomingProgress >= 1 ? mIn * (1 - mOut) : 0,
      (1 - mIn) * 28 - mOut * 26,
      (1 - mIn) * 8 + mOut * 7,
    );
  },
};
