import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  MOL_SPECS,
  computeDftMoleculeSafeState,
} from '../src/engine/scenes/01-coin-cell-dft';
import type { Camera3D } from '../src/lib/canvas3d';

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
              const s = computeDftMoleculeSafeState(m, {
                w,
                h,
                px,
                py,
                timeSec,
                burst: 1,
                cam,
              });

              expect(s.screenX - s.rScreen).toBeGreaterThanOrEqual(s.marginX - 0.01);
              expect(s.screenX + s.rScreen).toBeLessThanOrEqual(w - s.marginX + 0.01);
              expect(s.screenY - s.rScreen).toBeGreaterThanOrEqual(s.marginTop - 0.01);
              expect(s.screenY + s.rScreen).toBeLessThanOrEqual(h - s.marginBottom + 0.01);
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
          expect(insideX && insideY).toBe(false);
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
});
