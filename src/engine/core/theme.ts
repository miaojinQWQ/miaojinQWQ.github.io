import { getOrderCanvasPalette } from '../../lib/canvas3d';
import type { HandoffState, ThemePalette } from './types';

let cachedDarkPalette: ThemePalette | null = null;
let cachedLightPalette: ThemePalette | null = null;

/**
 * Returns the cached Cryo-Lab pure-black (#000000) or Cleanroom White (#FFFFFF) ThemePalette.
 * Caching avoids per-frame object allocations inside rAF.
 */
export function createThemePalette(isDark: boolean): ThemePalette {
  if (isDark && cachedDarkPalette) return cachedDarkPalette;
  if (!isDark && cachedLightPalette) return cachedLightPalette;

  const base = getOrderCanvasPalette(isDark);

  if (isDark) {
    cachedDarkPalette = {
      ...base,
      scrimRgb: '0,0,0',
      fills: {
        separatorMembrane: 'rgba(15, 23, 42, 0.50)',
        cathodeActive: 'rgba(12, 36, 56, 0.58)',
        moleculeAccent: 'rgba(24, 74, 114, 0.92)',
        moleculeNeutral: 'rgba(24, 32, 46, 0.92)',
        tetraFaceTint: 'rgba(124, 196, 250, 0.07)',
        cpuSubstrate: 'rgba(6, 10, 16, 0.92)',
        cpuIhs: 'rgba(12, 22, 34, 0.44)',
        cpuDieDim: 'rgba(15, 23, 36, 0.68)',
        cpuDieLit: 'rgba(124, 196, 250, 0.20)',
        chassisCover: 'rgba(6, 10, 16, 0.34)',
        gateBase: 'rgba(248, 250, 252, 0.038)',
        gatePass: 'rgba(124, 196, 250, 0.085)',
        gateAlertHard: 'rgba(249, 115, 22, 0.11)',
        gateAlertWarn: 'rgba(249, 115, 22, 0.055)',
      },
      strokes: {
        agentFrame: 'rgba(248, 250, 252, 0.58)',
        agentGrid: 'rgba(203, 213, 225, 0.22)',
        gateAlertWarn: 'rgba(249, 115, 22, 0.76)',
        busOuterLit: 'rgba(124, 196, 250, 0.68)',
      },
    };
    return cachedDarkPalette;
  }

  cachedLightPalette = {
    ...base,
    scrimRgb: '255,255,255',
    fills: {
      separatorMembrane: 'rgba(244, 247, 250, 0.72)',
      cathodeActive: 'rgba(224, 242, 254, 0.56)',
      moleculeAccent: 'rgba(224, 242, 254, 0.92)',
      moleculeNeutral: 'rgba(244, 247, 250, 0.94)',
      tetraFaceTint: 'rgba(11, 107, 203, 0.045)',
      cpuSubstrate: 'rgba(244, 247, 250, 0.95)',
      cpuIhs: 'rgba(239, 246, 255, 0.58)',
      cpuDieDim: 'rgba(226, 232, 240, 0.72)',
      cpuDieLit: 'rgba(11, 107, 203, 0.18)',
      chassisCover: 'rgba(255, 255, 255, 0.46)',
      gateBase: 'rgba(10, 15, 24, 0.026)',
      gatePass: 'rgba(11, 107, 203, 0.07)',
      gateAlertHard: 'rgba(234, 88, 12, 0.08)',
      gateAlertWarn: 'rgba(234, 88, 12, 0.045)',
    },
    strokes: {
      agentFrame: 'rgba(10, 15, 24, 0.48)',
      agentGrid: 'rgba(51, 65, 85, 0.16)',
      gateAlertWarn: 'rgba(234, 88, 12, 0.72)',
      busOuterLit: 'rgba(11, 107, 203, 0.68)',
    },
  };
  return cachedLightPalette;
}

export function createEmptyHandoffState(): HandoffState {
  return {
    activeAnchor3D: null,
    activeScreenAnchor: null,
    velocity: [0, 0, 0],
    particles: [],
    coinCell: null,
    cpuCore: null,
    pcAssembly: null,
    meta: {},
  };
}
