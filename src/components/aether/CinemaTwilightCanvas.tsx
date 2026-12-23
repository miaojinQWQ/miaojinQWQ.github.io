import { useEffect, useRef, useState } from 'react';
import { getDictionary } from '../../lib/i18n';
import { clamp01, createRafScrollLoop, lerp, shouldAnimateScroll } from '../../lib/scroll-engine';
import { useSiteState } from '../../lib/site-state';

const STARS = [
  { x: 8, y: 11, r: 0.24, o: 0.78 },
  { x: 16, y: 7, r: 0.16, o: 0.56 },
  { x: 24, y: 18, r: 0.2, o: 0.62 },
  { x: 33, y: 9, r: 0.26, o: 0.85 },
  { x: 43, y: 20, r: 0.16, o: 0.48 },
  { x: 52, y: 6, r: 0.2, o: 0.7 },
  { x: 60, y: 15, r: 0.18, o: 0.55 },
  { x: 69, y: 8, r: 0.28, o: 0.88 },
  { x: 78, y: 17, r: 0.19, o: 0.6 },
  { x: 86, y: 10, r: 0.24, o: 0.76 },
  { x: 93, y: 21, r: 0.17, o: 0.5 },
  { x: 13, y: 28, r: 0.15, o: 0.4 },
  { x: 82, y: 27, r: 0.2, o: 0.48 },
];

export default function CinemaTwilightCanvas() {
  const { mode, lang } = useSiteState();
  const t = getDictionary(lang).aether;
  const skyRef = useRef<HTMLDivElement | null>(null);
  const scrimRef = useRef<HTMLDivElement | null>(null);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (mode !== 'aether') return;
    const sky = skyRef.current;
    const scrim = scrimRef.current;
    if (!sky || !scrim) return;

    if (!shouldAnimateScroll()) {
      sky.style.setProperty('--aether-dof-blur', '0px');
      sky.style.setProperty('--aether-sky-scale', '1');
      scrim.style.setProperty('--aether-dof-dim', '0.28');
      return;
    }

    return createRafScrollLoop(() => {
      const vh = window.innerHeight || 1;
      const depth = clamp01(window.scrollY / (vh * 0.95));
      sky.style.setProperty('--aether-dof-blur', `${lerp(0, 22, depth).toFixed(2)}px`);
      sky.style.setProperty('--aether-sky-scale', lerp(1, 1.07, depth).toFixed(4));
      scrim.style.setProperty('--aether-dof-dim', lerp(0.08, 0.58, depth).toFixed(3));
    });
  }, [mode]);

  return (
    <>
      <div
        data-ambient-paused={paused ? 'true' : 'false'}
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#060919]"
        aria-hidden="true"
      >
        {/* Scroll-linked Depth-of-Field Sky Layer */}
        <div ref={skyRef} className="aether-sky-layer absolute -inset-[5%]">
          {/* Makoto Shinkai Twilight Sky Gradient */}
          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(176deg, #060a1e 0%, #141942 26%, #3d2259 54%, #82385c 74%, #dc7c58 91%, #f7bc84 100%)',
            }}
          />

          {/* Soft Drifting Cloud Plumes */}
          <div
            className="sky-cloud-a absolute -left-24 top-[22%] h-[58vw] w-[72vw] max-h-[680px] max-w-[900px] rounded-full blur-[100px]"
            style={{
              background:
                'radial-gradient(ellipse, rgba(244, 114, 182, 0.42) 0%, rgba(251, 146, 60, 0.24) 46%, transparent 74%)',
            }}
          />
          <div
            className="sky-cloud-b absolute -right-24 top-[8%] h-[54vw] w-[62vw] max-h-[620px] max-w-[760px] rounded-full blur-[108px]"
            style={{
              background:
                'radial-gradient(ellipse, rgba(56, 189, 248, 0.3) 0%, rgba(129, 140, 248, 0.24) 48%, transparent 76%)',
            }}
          />
          <div
            className="sky-cloud-a absolute bottom-[-16%] left-[14%] h-[44vw] w-[82vw] max-h-[460px] max-w-[1120px] rounded-full blur-[90px]"
            style={{
              background:
                'radial-gradient(ellipse, rgba(254, 215, 170, 0.48) 0%, rgba(249, 168, 212, 0.26) 46%, transparent 78%)',
            }}
          />

          {/* Horizon Anamorphic Lens Flare */}
          <div
            className="absolute inset-x-0 bottom-[16%] h-40 blur-3xl"
            style={{
              background:
                'radial-gradient(ellipse 46% 32% at 62% 55%, rgba(255, 247, 237, 0.38), rgba(253, 186, 116, 0.24) 45%, transparent 76%)',
            }}
          />
          <div
            className="absolute inset-x-0 bottom-[18.5%] h-[2px] opacity-40 blur-[1px]"
            style={{
              background:
                'linear-gradient(90deg, transparent 14%, rgba(186, 230, 253, 0.45) 45%, rgba(255, 251, 235, 0.9) 62%, rgba(249, 168, 212, 0.4) 76%, transparent 94%)',
            }}
          />

          {/* Diagonal Tyndall Light Shafts */}
          <div
            className="sky-beam absolute -top-24 left-[20%] h-[145vh] w-[260px] blur-3xl"
            style={{
              background:
                'linear-gradient(180deg, rgba(254, 243, 199, 0.22) 0%, rgba(253, 186, 116, 0.14) 55%, transparent 90%)',
            }}
          />
          <div
            className="sky-beam absolute -top-28 right-[16%] h-[138vh] w-[190px] blur-3xl"
            style={{
              background:
                'linear-gradient(180deg, rgba(186, 230, 253, 0.18) 0%, rgba(249, 168, 212, 0.12) 50%, transparent 88%)',
            }}
          />

          {/* Crisp Zenith Stars */}
          <svg
            className="absolute inset-x-0 top-0 h-[44vh] w-full opacity-85"
            viewBox="0 0 100 40"
            preserveAspectRatio="none"
          >
            {STARS.map((s, idx) => (
              <circle key={idx} cx={s.x} cy={s.y} r={s.r} fill="#fff7ed" opacity={s.o} />
            ))}
          </svg>
        </div>

        {/* Dynamic Scroll-Linked Reading Vignette */}
        <div
          ref={scrimRef}
          className="aether-dof-scrim absolute inset-0 bg-[#050817]"
        />

        {/* Subtle 35mm Film Grain Overlay */}
        <svg className="absolute inset-0 h-full w-full opacity-[0.038] mix-blend-overlay">
          <filter id="aether-film-grain">
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.82"
              numOctaves="2"
              stitchTiles="stitch"
            />
          </filter>
          <rect width="100%" height="100%" filter="url(#aether-film-grain)" />
        </svg>
      </div>

      {/* Borderless WCAG 2.2.2 Pause / Resume Motion Control */}
      <button
        type="button"
        onClick={() => setPaused((prev) => !prev)}
        className="fixed bottom-4 left-5 z-30 cursor-pointer font-mono text-[10px] tracking-[0.12em] text-white/60 transition-opacity hover:text-white/95 sm:bottom-5 sm:left-8"
      >
        {paused ? t.resumeSky : t.pauseSky}
      </button>
    </>
  );
}
