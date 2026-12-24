import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { setLayerVisual } from '../src/engine/core/hud-utils';
import { createThemePalette } from '../src/engine/core/theme';
import { computeCoinCellLayerSpread } from '../src/engine/primitives/coin-cell';
import {
  MOL_SPECS,
  computeDftMoleculeSafeState,
} from '../src/engine/scenes/01-coin-cell-dft';
import {
  CANVAS_MONO_FONT_FAMILY,
  type Camera3D,
  getOrderCanvasPalette,
} from '../src/lib/canvas3d';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function walkFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkFiles(full));
    else if (/\.(ts|tsx|astro|css)$/.test(entry.name)) out.push(full);
  }
  return out;
}

describe('DFT Dual-Boundary Safe Zone & Typography Floor', () => {
  it('keeps 100% of steady-state DFT molecules strictly inside viewport safe bounds across all breakpoints and extreme parallax', () => {
    const viewports = [
      { w: 375, h: 812 },
      { w: 768, h: 1024 },
      { w: 1440, h: 900 },
      { w: 1920, h: 1080 },
      { w: 2560, h: 1440 },
    ];
    const parallaxes = [-1, 0, 1];
    const phases = [0, 1.57, 3.14, 4.71];
    const scrollDrifts = [0, 0.33, 0.67, 1.0];

    for (const { w, h } of viewports) {
      const isMobile = w < 640;
      const cam: Camera3D = {
        cx: w * 0.5,
        cy: h * 0.5,
        scale: 1,
        yaw: 0,
        pitch: 0,
        fov: 760,
        camZ: 680,
      };

      for (let mi = 0; mi < MOL_SPECS.length; mi += 1) {
        const m = MOL_SPECS[mi];
        if (isMobile && mi >= 8) continue;

        for (const px of parallaxes) {
          for (const py of parallaxes) {
            for (const timeSec of phases) {
              for (const scrollDrift of scrollDrifts) {
                const s = computeDftMoleculeSafeState(m, {
                  w,
                  h,
                  px,
                  py,
                  timeSec,
                  burst: 1,
                  cam,
                  scrollDrift,
                });

                expect(s.screenX - s.rScreen).toBeGreaterThanOrEqual(s.marginX - 0.01);
                expect(s.screenX + s.rScreen).toBeLessThanOrEqual(w - s.marginX + 0.01);
                expect(s.screenY - s.rScreen).toBeGreaterThanOrEqual(s.marginTop - 0.01);
                expect(s.screenY + s.rScreen).toBeLessThanOrEqual(h - s.marginBottom + 0.01);
              }
            }
          }
        }

        // Verify desktop resting centers stay clear of the centered 2x3 capability matrix
        if (w >= 1280) {
          const rest = computeDftMoleculeSafeState(m, {
            w,
            h,
            px: 0,
            py: 0,
            timeSec: 0,
            burst: 1,
            cam,
          });
          const insideX = Math.abs(rest.baseSx - cam.cx) < rest.innerHalfW - 0.5;
          const insideY = Math.abs(rest.baseSy - cam.cy) < rest.innerHalfH - 0.5;
          expect(
            insideX && insideY,
            `viewport ${w}x${h} mol ${m.id} (${m.kind}) fell inside matrix exclusion`,
          ).toBe(false);
        }
      }
    }
  });

  it('enforces >= 12px font-size floor across DOM classes and Canvas font definitions', () => {
    const srcFiles = walkFiles(path.join(ROOT_DIR, 'src'));
    const sub12DomRe = /text-\[(?:[0-9]|1[01])(?:\.\d+)?px\]/;
    const sub12CanvasRe = /ctx\.font\s*=\s*['"`][^'"`]*\b(?:[0-9]|1[01])(?:\.\d+)?px\b/;

    const violations: string[] = [];
    for (const file of srcFiles) {
      const content = fs.readFileSync(file, 'utf-8');
      const rel = path.relative(ROOT_DIR, file);
      if (sub12DomRe.test(content)) {
        violations.push(`sub-12px DOM class in ${rel}`);
      }
      if (sub12CanvasRe.test(content)) {
        violations.push(`sub-12px Canvas font in ${rel}`);
      }
    }
    expect(violations).toEqual([]);
  });

  it('prevents bold CJK Canvas text, removes permanent will-change-transform, and clears settled HUD transform/filter', () => {
    const canvas3dSrc = fs.readFileSync(path.join(ROOT_DIR, 'src/lib/canvas3d.ts'), 'utf-8');
    expect(canvas3dSrc).toMatch(/400 \$\{titleFontSize\}px \$\{CANVAS_CJK_FONT_FAMILY\}/);
    expect(canvas3dSrc).not.toMatch(/(?:600|700|bold)[^;\n]*(?:CANVAS_CJK_FONT_FAMILY|PingFang|Microsoft YaHei|Noto Sans SC)/);

    const engineFiles = walkFiles(path.join(ROOT_DIR, 'src/engine'));
    for (const file of engineFiles) {
      const src = fs.readFileSync(file, 'utf-8');
      expect(src).not.toMatch(/(?:600|700|bold)[^;\n]*(?:CANVAS_CJK_FONT_FAMILY|PingFang|Microsoft YaHei|Noto Sans SC)/);
    }

    const relaySrc = fs.readFileSync(
      path.join(ROOT_DIR, 'src/components/order/OrderUnifiedRelay.tsx'),
      'utf-8',
    );
    expect(relaySrc).not.toContain('will-change-transform');

    const mockEl = {
      style: { opacity: '', transform: 'translate3d(0, 10px, 0)', filter: 'blur(4px)', pointerEvents: '', visibility: '' },
      inert: true,
    } as unknown as HTMLElement;

    setLayerVisual(mockEl, 1, 0, 0);
    expect(mockEl.style.opacity).toBe('1');
    expect(mockEl.style.transform).toBe('none');
    expect(mockEl.style.filter).toBe('none');
    expect(mockEl.style.visibility).toBe('');
    expect(mockEl.inert).toBe(false);
  });

  it('keeps Cryo-Lab dark & Cleanroom White light palettes 100% synced and applies mobile portrait refinements', () => {
    const darkPal = getOrderCanvasPalette(true);
    const lightPal = getOrderCanvasPalette(false);
    expect(darkPal.bg).toBe('#000000');
    expect(darkPal.textPrimary).toBe('#F8FAFC');
    expect(darkPal.accent).toBe('#7CC4FA');
    expect(lightPal.bg).toBe('#FFFFFF');
    expect(lightPal.textPrimary).toBe('#0A0F18');
    expect(lightPal.accent).toBe('#0B6BCB');

    expect(createThemePalette(true).scrimRgb).toBe('0,0,0');
    expect(createThemePalette(false).scrimRgb).toBe('255,255,255');
    expect(CANVAS_MONO_FONT_FAMILY).toContain('IBM Plex Mono');

    const cssSrc = fs.readFileSync(path.join(ROOT_DIR, 'src/styles/global.css'), 'utf-8');
    const layoutSrc = fs.readFileSync(path.join(ROOT_DIR, 'src/layouts/BaseLayout.astro'), 'utf-8');
    const stateSrc = fs.readFileSync(path.join(ROOT_DIR, 'src/lib/site-state.ts'), 'utf-8');
    const i18nSrc = fs.readFileSync(path.join(ROOT_DIR, 'src/lib/i18n.ts'), 'utf-8');

    for (const src of [cssSrc, layoutSrc, stateSrc, i18nSrc]) {
      expect(src).not.toContain('#FAF9F5');
    }
    expect(cssSrc).toContain('#7CC4FA');
    expect(cssSrc).toContain('#0B6BCB');
    expect(cssSrc).toContain('--font-serif: "Newsreader", "Noto Serif SC"');

    // Mobile portrait coin-cell explosion expands 1.65x..1.8x vs landscape/old baseline
    const portraitRatio = computeCoinCellLayerSpread(375, 812, 1) / 42;
    expect(portraitRatio).toBeGreaterThanOrEqual(1.65);
    expect(portraitRatio).toBeLessThanOrEqual(1.8);
    expect(computeCoinCellLayerSpread(1440, 900, 1)).toBe(54);

    // 02-agent-audit uses CANVAS_MONO_FONT_FAMILY and compact narrow labels
    const agentSrc = fs.readFileSync(path.join(ROOT_DIR, 'src/engine/scenes/02-agent-audit.ts'), 'utf-8');
    expect(agentSrc).toContain('CANVAS_MONO_FONT_FAMILY');
    expect(agentSrc).toContain("isNarrow ? 'TRIAD'");
    expect(agentSrc).toContain("fillText('COMPUTE CORE'");
  });
});
