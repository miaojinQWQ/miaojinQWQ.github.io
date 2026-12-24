import { useEffect, useRef } from 'react';
import { getDictionary } from '../../lib/i18n';
import { clamp01, createRafScrollLoop, lerp, shouldAnimateScroll } from '../../lib/scroll-engine';
import { setMode, useSiteState } from '../../lib/site-state';
import { extractTodoHint, filterRealItems, isTodoValue } from '../../lib/todo-utils';
import type { PersonaData } from '../../lib/types';

interface AetherManifestoProps {
  persona: PersonaData;
  isDev: boolean;
}

export default function AetherManifesto({ persona, isDev }: AetherManifestoProps) {
  const { mode, lang } = useSiteState();
  const t = getDictionary(lang).aether;
  const manifesto = persona.mode_aether.modules.manifesto_and_brands;

  const { real: realValues, todos: todoValues } = filterRealItems(manifesto.values);
  const realBrands = manifesto.admired_brands.filter(
    (b) => !isTodoValue(b.name) && !isTodoValue(b.why),
  );
  const todoBrands = manifesto.admired_brands.filter(
    (b) => isTodoValue(b.name) || isTodoValue(b.why),
  );

  const lineRefs = useRef<(HTMLElement | null)[]>([]);

  useEffect(() => {
    if (mode !== 'aether') return;

    const applyClear = () => {
      for (const el of lineRefs.current) {
        if (!el) continue;
        el.style.setProperty('--line-opacity', '1');
        el.style.setProperty('--line-blur', '0px');
      }
    };

    if (!shouldAnimateScroll()) {
      applyClear();
      return;
    }

    return createRafScrollLoop(() => {
      const vh = window.innerHeight || 1;
      const focusY = vh * 0.52;

      for (const el of lineRefs.current) {
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        const center = rect.top + rect.height * 0.5;
        const dist = Math.abs(center - focusY);
        const norm = clamp01(dist / (vh * 0.44));
        // Fade from bright center (1.0) to dim soft-focus peripheral (0.24)
        const opacity = lerp(1, 0.22, norm);
        const blur = lerp(0, 2.8, norm);
        el.style.setProperty('--line-opacity', opacity.toFixed(3));
        el.style.setProperty('--line-blur', `${blur.toFixed(2)}px`);
      }
    });
  }, [mode, realValues.length, todoValues.length]);

  let refIdx = 0;
  const assignRef = (el: HTMLElement | null) => {
    lineRefs.current[refIdx] = el;
    refIdx += 1;
  };

  return (
    <section
      id="aether-manifesto"
      className="relative scroll-mt-16 px-6 pt-28 pb-24 sm:px-12 sm:pt-44 sm:pb-32"
    >
      <div className="mx-auto max-w-4xl">
        <p className="font-mono type-mono-micro tracking-[0.18em] text-amber-200/85 uppercase">
          {t.manifestoEyebrow}
        </p>
        <h2 className="mt-4 text-[clamp(1.6rem,3vw,2.4rem)] font-medium tracking-[-0.02em] text-white/85">
          {manifesto.title}
        </h2>

        {/* Scroll-Illuminated Cinema Declaration Lines */}
        <div className="mt-14 space-y-10 sm:mt-20 sm:space-y-14">
          {t.voiceBeats.map((beat) => (
            <p
              key={beat}
              ref={assignRef}
              className="manifesto-line text-[clamp(1.85rem,4.8vw,3.85rem)] font-semibold leading-[1.2] tracking-[-0.03em] text-white"
            >
              {beat}
            </p>
          ))}

          {realValues.length > 0 ? (
            realValues.map((value) => (
              <p
                key={value}
                ref={assignRef}
                className="manifesto-line text-[clamp(1.5rem,3.6vw,2.8rem)] font-medium leading-[1.32] tracking-[-0.02em] text-pink-50"
              >
                {value}
              </p>
            ))
          ) : isDev ? (
            <div ref={assignRef} className="manifesto-line space-y-3 pt-4">
              {todoValues.map((hint, idx) => (
                <p key={idx} className="text-base italic leading-relaxed text-amber-100/80 sm:text-lg">
                  {hint}
                </p>
              ))}
              <p className="font-mono type-zh-meta tracking-[0.08em] text-amber-200/70 uppercase">
                {t.devFootnote} · mode_aether.modules.manifesto_and_brands.values
              </p>
            </div>
          ) : (
            <p
              ref={assignRef}
              className="manifesto-line text-lg leading-relaxed text-slate-200/75"
            >
              {t.emptyManifestoProd}
            </p>
          )}
        </div>

        {/* Admired Brands — Open Editorial Spacing (ZERO boxes) */}
        <div className="mt-28 sm:mt-36">
          <p className="font-mono type-zh-meta tracking-[0.14em] text-slate-300/75 uppercase">
            {t.brandsHeading}
          </p>

          {realBrands.length > 0 ? (
            <div className="mt-8" style={{ borderTop: '1px solid var(--hairline)' }}>
              {realBrands.map((brand) => (
                <div
                  key={brand.name}
                  className="grid grid-cols-1 gap-2 py-7 sm:grid-cols-12 sm:items-baseline"
                  style={{ borderBottom: '1px solid var(--hairline)' }}
                >
                  <div className="text-2xl font-semibold tracking-tight text-white sm:col-span-4">
                    {brand.name}
                  </div>
                  <p className="text-sm leading-relaxed text-slate-200/80 sm:col-span-8 sm:text-base">
                    {brand.why}
                  </p>
                </div>
              ))}
            </div>
          ) : isDev && todoBrands.length > 0 ? (
            <div className="mt-6 space-y-2">
              {todoBrands.map((brand, idx) => (
                <div key={idx} className="space-y-1">
                  <p className="text-base italic text-sky-100/80">
                    {extractTodoHint(brand.name)}
                  </p>
                  <p className="text-sm italic text-sky-100/65">
                    {extractTodoHint(brand.why)}
                  </p>
                </div>
              ))}
              <p className="pt-1 font-mono type-zh-meta tracking-[0.08em] text-sky-200/70 uppercase">
                {t.devFootnote} · admired_brands
              </p>
            </div>
          ) : (
            <p className="mt-6 text-sm text-slate-200/65">{t.emptyManifestoProd}</p>
          )}
        </div>

        {/* Closing Ceremonial Return to ORDER */}
        <footer className="mt-36 flex flex-col items-center pb-8 text-center sm:mt-48 sm:pb-12">
          <p className="font-mono type-mono-micro tracking-[0.18em] text-sky-200/80 uppercase">
            {t.returnEyebrow}
          </p>
          <h2 className="mt-4 text-[clamp(1.9rem,4.2vw,3.2rem)] font-semibold tracking-[-0.03em] text-white">
            {t.returnTitle}
          </h2>
          <button
            type="button"
            onClick={(e) => setMode('order', { x: e.clientX, y: e.clientY })}
            className="editorial-link mt-10 cursor-pointer gap-3 font-mono type-zh-meta font-medium tracking-[0.14em] text-white uppercase"
          >
            <span className="phase-orb" aria-hidden="true">
              <span className="phase-orb-halo" />
              <span className="phase-orb-core" />
            </span>
            <span>{t.returnCta}</span>
          </button>
        </footer>
      </div>
    </section>
  );
}
