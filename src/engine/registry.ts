import type { RelayScenePlugin } from './core/types';
import { heroOrbitScene } from './scenes/00-hero-orbit';
import { coinCellDftScene } from './scenes/01-coin-cell-dft';
import { agentAuditScene } from './scenes/02-agent-audit';
import { pcAssemblyScene } from './scenes/03-pc-assembly';
import { outroSettleScene } from './scenes/04-outro-settle';

/**
 * Single ordered registry for the unified one-shot 3D Canvas relay engine.
 *
 * The DOM-driven timeline (`src/engine/core/timeline.ts`) measures each plugin's
 * matching `[data-relay-scene="<id>"]` section automatically via ResizeObserver —
 * zero hardcoded global scroll percentages exist anywhere in the engine.
 *
 * ============================================================================
 * HOW TO INSERT A NEW 3D SCENE PLUGIN (e.g. between `02` and `03`, or anywhere)
 * ============================================================================
 *
 * 1. Create `src/engine/scenes/02b-my-new-scene.ts` implementing `RelayScenePlugin`:
 *
 *    ```ts
 *    import type { HandoffState, RelayFrameState, RelayScenePlugin } from '../core/types';
 *
 *    export const myNewScene: RelayScenePlugin = {
 *      id: 'my-new-scene',
 *      navAnchor: 'order-my-new-scene',
 *      trackSelector: '[data-relay-scene="my-new-scene"]',
 *      trackMode: 'sticky',
 *      defaultJumpProgress: 0.25,
 *      render(ctx, frameState, handoff) {
 *        const { localProgress, transitionAlpha } = frameState.scene;
 *        if (transitionAlpha <= 0.001) return;
 *        // Read previous scene's baton (e.g. handoff.cpuCore / handoff.activeAnchor3D),
 *        // render strictly with `frameState.palette` and `localProgress ∈ [0, 1]`,
 *        // then publish updated baton properties back onto `handoff` for the next scene.
 *      },
 *    };
 *    ```
 *
 * 2. Register it in `RELAY_SCENE_REGISTRY` at the exact desired sequence slot:
 *
 *    ```ts
 *    export const RELAY_SCENE_REGISTRY: readonly RelayScenePlugin[] = [
 *      heroOrbitScene,
 *      coinCellDftScene,
 *      agentAuditScene,
 *      // myNewScene, // <-- Inserted cleanly between 02 and 03; all timelines auto-recalculate!
 *      pcAssemblyScene,
 *      outroSettleScene,
 *    ];
 *    ```
 *
 * 3. Add a matching DOM track in `OrderUnifiedRelay.tsx` with `data-relay-scene="my-new-scene"`:
 *
 *    ```tsx
 *    <section id="order-my-new-scene" data-relay-scene="my-new-scene" className="relative z-10 h-[320vh] w-full">
 *      <div className="pointer-events-none sticky top-0 h-svh w-full overflow-hidden md:h-dvh">
 *        ...
 *      </div>
 *    </section>
 *    ```
 * ============================================================================
 */
export const RELAY_SCENE_REGISTRY: readonly RelayScenePlugin[] = [
  heroOrbitScene,
  coinCellDftScene,
  agentAuditScene,
  pcAssemblyScene,
  outroSettleScene,
];

/**
 * Convenience lookup helper by scene ID.
 */
export function getRelayScenePlugin(id: string): RelayScenePlugin | undefined {
  return RELAY_SCENE_REGISTRY.find((scene) => scene.id === id);
}
