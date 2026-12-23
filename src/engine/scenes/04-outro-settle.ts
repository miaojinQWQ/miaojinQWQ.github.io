import {
  type Camera3D,
  clamp,
  easeInOutCubic,
  lerp,
  project3D,
  smoothstep,
} from '../../lib/canvas3d';
import { setLayerVisual } from '../core/hud-utils';
import type {
  HandoffState,
  RelayFrameState,
  RelayHudBindings,
  RelayScenePlugin,
  SceneTimelineState,
} from '../core/types';
import { drawAssembledWorkstation3D } from '../primitives/atx-workstation';

// Matches exact Scene 03 -> Scene 04 HUD/callout crossfade proportion (0.40 / 0.98)
const OUTRO_TAIL_SCALE = 0.40 / 0.98;

/**
 * Scene 04 — Graceful Workstation Collapse & Settle into Reading Zone Background.
 * Receives the assembled workstation baton (`handoff.pcAssembly`) from Scene 03,
 * smoothly shrinks, rises, and dissolves it cleanly before `#order-profile` reaches
 * viewport center, and hides the bottom-right stage ruler.
 */
export const outroSettleScene: RelayScenePlugin = {
  id: 'outro-settle',
  navAnchor: 'order-profile',
  trackSelector: '[data-relay-scene="outro-settle"]',
  trackMode: 'exit-handoff',
  settleViewportFraction: 0.78,
  defaultJumpProgress: 0,

  getFanDriveRate(scene: SceneTimelineState): number {
    if (scene.incomingProgress < 1) return 0;
    return 1 - smoothstep(0.35, 0.60, scene.localProgress);
  },

  render(ctx: CanvasRenderingContext2D, frameState: RelayFrameState, handoff: HandoffState): void {
    const { w, h, timeSec, fanTime, px, py, palette, lang, scene } = frameState;

    // Only owns canvas once scroll reaches the outro settle boundary
    if (scene.incomingProgress < 1) return;

    const outroP = scene.localProgress;
    const exitP = easeInOutCubic(smoothstep(0.0, 0.55, outroP));
    const exitAlpha = 1 - smoothstep(0.0, 0.55, outroP);
    if (exitAlpha <= 0.005) return;

    const isMobile = w < 640;
    const isTablet = w >= 640 && w < 1024;
    const fallbackCadScale =
      clamp(
        Math.min(w / (isMobile ? 770 : isTablet ? 760 : 880), h / (isMobile ? 740 : 660)),
        isMobile ? 0.37 : 0.62,
        0.94,
      ) * 1.18;

    const base = handoff.pcAssembly;
    const baseCam: Camera3D = base?.cam ?? {
      cx: w * 0.5,
      cy: h * (isMobile ? 0.61 : 0.57),
      scale: fallbackCadScale,
      yaw: -0.38 + px * 0.11,
      pitch: 0.90 + py * 0.07,
      fov: 860,
      camZ: 840,
    };

    const settledCam: Camera3D = {
      ...baseCam,
      cy: baseCam.cy - exitP * 28,
      scale: baseCam.scale * lerp(1, 0.70, exitP),
    };

    handoff.activeAnchor3D = [0, 0, -28];
    handoff.activeScreenAnchor = project3D([0, 0, -28], settledCam);

    const uTail = 1.0 + outroP * OUTRO_TAIL_SCALE;
    const endFade = 1 - smoothstep(0.9796, 1.0816, uTail);

    drawAssembledWorkstation3D(ctx, settledCam, w, h, palette, lang, {
      timeSec,
      fanPhase: base?.fanPhase ?? fanTime,
      pulseStrength: base?.pulseStrength ?? 0.95,
      masterAlpha: exitAlpha,
      calloutAlpha: endFade * exitAlpha,
      stampAlpha: endFade * exitAlpha,
    });
  },

  updateHud(frameState: RelayFrameState, hud: RelayHudBindings): void {
    const outroP = frameState.scene.localProgress;

    // Fade out Scene 03 Hardware HUD seamlessly once entering outro settle
    if (frameState.scene.incomingProgress >= 1) {
      const uTail = 1.0 + outroP * OUTRO_TAIL_SCALE;
      const hwOut = smoothstep(0.9796, 1.1020, uTail);
      setLayerVisual(hud.hwHud, 1 - hwOut, -hwOut * 20, hwOut * 5);
      setLayerVisual(hud.hwCaption, 1 - hwOut, 0, 0);
    }

    // Bottom-corner 4-stage ruler hides gracefully once entering Reading Zone
    const rulerAlpha = 1 - smoothstep(0.0, 0.35, outroP);
    setLayerVisual(hud.ruler, rulerAlpha, (1 - rulerAlpha) * 14, 0);
  },
};
