import { getOrderCanvasPalette } from '../../lib/canvas3d';
import type { HandoffState, ThemePalette } from './types';

let cachedDarkPalette: ThemePalette | null = null;
let cachedLightPalette: ThemePalette | null = null;

/**
 * Returns the cached pure-black (#000000) or gallery-ivory (#FAF9F5) ThemePalette.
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
        separatorMembrane: 'rgba(20, 24, 32, 0.48)',
        cathodeActive: 'rgba(10, 32, 48, 0.62)',
        moleculeAccent: 'rgba(14, 48, 74, 0.88)',
        moleculeNeutral: 'rgba(18, 18, 22, 0.86)',
        tetraFaceTint: 'rgba(56, 189, 248, 0.04)',
        cpuSubstrate: 'rgba(8, 12, 18, 0.92)',
        cpuIhs: 'rgba(14, 24, 36, 0.44)',
        cpuDieDim: 'rgba(20, 26, 36, 0.68)',
        cpuDieLit: 'rgba(56, 189, 248, 0.24)',
        chassisCover: 'rgba(8, 12, 18, 0.34)',
        gateBase: 'rgba(245, 245, 247, 0.042)',
        gatePass: 'rgba(56, 189, 248, 0.10)',
        gateAlertHard: 'rgba(249, 115, 22, 0.11)',
        gateAlertWarn: 'rgba(249, 115, 22, 0.055)',
      },
      strokes: {
        agentFrame: 'rgba(245, 245, 247, 0.60)',
        agentGrid: 'rgba(245, 245, 247, 0.24)',
        gateAlertWarn: 'rgba(249, 115, 22, 0.76)',
        busOuterLit: 'rgba(56, 189, 248, 0.72)',
      },
    };
    return cachedDarkPalette;
  }

  cachedLightPalette = {
    ...base,
    scrimRgb: '250,249,245',
    fills: {
      separatorMembrane: 'rgba(240, 242, 246, 0.60)',
      cathodeActive: 'rgba(224, 242, 254, 0.55)',
      moleculeAccent: 'rgba(224, 242, 254, 0.92)',
      moleculeNeutral: 'rgba(250, 249, 245, 0.92)',
      tetraFaceTint: 'rgba(2, 132, 199, 0.04)',
      cpuSubstrate: 'rgba(248, 247, 243, 0.94)',
      cpuIhs: 'rgba(240, 247, 252, 0.52)',
      cpuDieDim: 'rgba(232, 236, 242, 0.68)',
      cpuDieLit: 'rgba(2, 132, 199, 0.19)',
      chassisCover: 'rgba(250, 249, 245, 0.40)',
      gateBase: 'rgba(17, 17, 17, 0.028)',
      gatePass: 'rgba(2, 132, 199, 0.075)',
      gateAlertHard: 'rgba(234, 88, 12, 0.08)',
      gateAlertWarn: 'rgba(234, 88, 12, 0.045)',
    },
    strokes: {
      agentFrame: 'rgba(17, 17, 17, 0.46)',
      agentGrid: 'rgba(17, 17, 17, 0.15)',
      gateAlertWarn: 'rgba(234, 88, 12, 0.72)',
      busOuterLit: 'rgba(2, 132, 199, 0.68)',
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
