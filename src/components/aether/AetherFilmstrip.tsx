import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { getDictionary } from '../../lib/i18n';
import { useSiteState } from '../../lib/site-state';
import { filterRealItems } from '../../lib/todo-utils';
import type { PersonaData } from '../../lib/types';

interface AetherFilmstripProps {
  persona: PersonaData;
  isDev: boolean;
}

interface FilmPoster {
  id: string;
  categoryId: string;
  categoryLabel: string;
  indexLabel: string;
  title: string;
  meta: string;
  palette: string;
  isDevPlaceholder?: boolean;
}

const POSTER_PALETTES = [
  'radial-gradient(ellipse 85% 75% at 22% 28%, rgba(56, 189, 248, 0.5), transparent 65%), radial-gradient(ellipse 75% 80% at 82% 76%, rgba(129, 140, 248, 0.45), transparent 65%), linear-gradient(155deg, #0b1633 0%, #172554 55%, #090d20 100%)',
  'radial-gradient(ellipse 80% 70% at 75% 24%, rgba(251, 146, 60, 0.52), transparent 64%), radial-gradient(ellipse 75% 75% at 24% 80%, rgba(244, 114, 182, 0.44), transparent 66%), linear-gradient(150deg, #271332 0%, #4c1d3d 52%, #0e0b20 100%)',
  'radial-gradient(ellipse 80% 75% at 28% 30%, rgba(244, 114, 182, 0.48), transparent 65%), radial-gradient(ellipse 80% 70% at 78% 72%, rgba(253, 186, 116, 0.36), transparent 68%), linear-gradient(155deg, #1b1033 0%, #311a47 54%, #0b0d1f 100%)',
  'radial-gradient(ellipse 82% 75% at 72% 26%, rgba(45, 212, 191, 0.4), transparent 64%), radial-gradient(ellipse 80% 75% at 20% 78%, rgba(56, 189, 248, 0.42), transparent 68%), linear-gradient(152deg, #091d2b 0%, #143248 54%, #070e1d 100%)',
  'radial-gradient(ellipse 84% 72% at 30% 25%, rgba(196, 181, 253, 0.45), transparent 64%), radial-gradient(ellipse 76% 78% at 78% 74%, rgba(249, 168, 212, 0.42), transparent 68%), linear-gradient(155deg, #181336 0%, #2d1e54 55%, #090b1d 100%)',
];

function splitSpecs(raw: string): { title: string; meta: string } {
  const m = raw.match(/^(.*?)（([^）]+)）$/);
  if (!m) return { title: raw, meta: '' };
  return {
    title: m[1].trim(),
    meta: m[2]
      .split('/')
      .map((s) => s.trim())
      .filter(Boolean)
      .join('  ·  '),
  };
}

export default function AetherFilmstrip({ persona, isDev }: AetherFilmstripProps) {
  const { lang } = useSiteState();
  const t = getDictionary(lang).aether;
  const vault = persona.mode_aether.modules.reviews_vault;
  const cinema = persona.mode_aether.modules.anime_and_cinema;

  const [activeFilter, setActiveFilter] = useState('all');
  const scrollerRef = useRef<HTMLDivElement | null>(null);

  const posters = useMemo<FilmPoster[]>(() => {
    const items: FilmPoster[] = [];
    let counter = 1;

    for (const cat of vault.categories) {
      const { real, todos } = filterRealItems(cat.items);
      for (const entry of real) {
        const parsed = cat.id === 'electronics' ? splitSpecs(entry) : { title: entry, meta: '' };
        items.push({
          id: `${cat.id}-${counter}`,
          categoryId: cat.id,
          categoryLabel: cat.label,
          indexLabel: String(counter).padStart(2, '0'),
          title: parsed.title,
          meta: parsed.meta,
          palette: POSTER_PALETTES[(counter - 1) % POSTER_PALETTES.length],
        });
        counter += 1;
      }

      if (cat.id === 'audio' && real.length === 0 && todos.length > 0 && isDev) {
        items.push({
          id: 'audio-dev-slot',
          categoryId: 'audio',
          categoryLabel: cat.label,
          indexLabel: String(counter).padStart(2, '0'),
          title: todos[0],
          meta: t.devFootnote,
          palette: POSTER_PALETTES[(counter - 1) % POSTER_PALETTES.length],
          isDevPlaceholder: true,
        });
        counter += 1;
      }
    }

    const { real: realCinema } = filterRealItems(cinema.favorites);
    for (const entry of realCinema) {
      const colonIdx = entry.indexOf('：');
      const title = colonIdx > 0 ? entry.slice(colonIdx + 1).trim() : entry;
      const meta = colonIdx > 0 ? entry.slice(0, colonIdx).trim() : cinema.title;
      items.push({
        id: `anime-${counter}`,
        categoryId: 'anime',
        categoryLabel: cinema.title,
        indexLabel: String(counter).padStart(2, '0'),
        title,
        meta,
        palette: POSTER_PALETTES[(counter - 1) % POSTER_PALETTES.length],
      });
      counter += 1;
    }

    return items;
  }, [vault.categories, cinema.favorites, cinema.title, isDev, t.devFootnote]);

  const visiblePosters = useMemo(() => {
    if (activeFilter === 'all') return posters;
    return posters.filter((p) => p.categoryId === activeFilter);
  }, [posters, activeFilter]);

  // Reset horizontal scroll position when filter changes
  useEffect(() => {
    if (scrollerRef.current) {
      scrollerRef.current.scrollTo({ left: 0, behavior: 'auto' });
    }
  }, [activeFilter]);

  // IntersectionObserver fallback for filmstrip scrollability fade hints (Modern Web Guidance)
  useEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller) return;
    const supportsNative =
      typeof CSS !== 'undefined' &&
      CSS.supports('(animation-timeline: scroll()) and (animation-range: 0% 100%)');
    if (supportsNative) return;

    const first = scroller.firstElementChild;
    const last = scroller.lastElementChild;
    if (!first || !last) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const { target, intersectionRatio } of entries) {
          if (target === first) {
            scroller.classList.toggle('more-start', intersectionRatio < 1);
          }
          if (target === last) {
            scroller.classList.toggle('more-end', intersectionRatio < 1);
          }
        }
      },
      { root: scroller, threshold: 1, rootMargin: '1px' },
    );

    observer.observe(first);
    observer.observe(last);
    return () => observer.disconnect();
  }, [visiblePosters.length]);

  // Non-passive wheel-to-horizontal scroll translation so preventDefault() never warns
  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;

    const onWheel = (e: WheelEvent) => {
      const maxScroll = el.scrollWidth - el.clientWidth;
      if (maxScroll <= 4) return;
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;

      const scrollingRight = e.deltaY > 0;
      const canScrollRight = el.scrollLeft < maxScroll - 2;
      const canScrollLeft = el.scrollLeft > 2;

      if ((scrollingRight && canScrollRight) || (!scrollingRight && canScrollLeft)) {
        e.preventDefault();
        el.scrollLeft += e.deltaY * 0.95;
      }
    };

    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [visiblePosters.length]);

  const nudge = (direction: -1 | 1) => {
    const el = scrollerRef.current;
    if (!el) return;
    el.scrollBy({
      left: direction * Math.max(320, el.clientWidth * 0.58),
      behavior: 'smooth',
    });
  };

  const filterOptions = [
    { id: 'all', label: t.filterAll },
    ...vault.categories.map((c) => ({ id: c.id, label: c.label })),
    { id: 'anime', label: t.filterAnime },
  ];

  return (
    <section id="aether-filmstrip" className="relative scroll-mt-16 py-24 sm:py-32">
      {/* Header */}
      <div className="mx-auto max-w-6xl px-6 sm:px-12">
        <p className="font-mono type-mono-micro tracking-[0.16em] text-pink-200/85 uppercase">
          {t.filmstripEyebrow}
        </p>
        <h2 className="mt-3 text-[clamp(2rem,4.6vw,3.6rem)] font-semibold tracking-[-0.03em] text-white">
          {t.filmstripTitle}
        </h2>

        {/* Pure Typographic Filter Line (ZERO pills, underline active indicator) */}
        <div className="mt-8 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2.5" role="tablist" aria-label={t.filmstripTitle}>
            {filterOptions.map((opt) => {
              const active = activeFilter === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveFilter(opt.id)}
                  className={`cursor-pointer pb-1 text-sm transition-all ${
                    active
                      ? 'border-b border-white font-medium text-white'
                      : 'border-b border-transparent text-slate-200/60 hover:text-white/90'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <div className="hidden items-center gap-4 text-slate-200/70 sm:flex">
            <span className="font-mono type-zh-meta tracking-[0.06em]">{t.filmstripHint}</span>
            <button
              type="button"
              onClick={() => nudge(-1)}
              aria-label={t.prevSlideAria}
              className="cursor-pointer transition-opacity hover:text-white"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => nudge(1)}
              aria-label={t.nextSlideAria}
              className="cursor-pointer transition-opacity hover:text-white"
            >
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      {/* Borderless Full-Bleed Horizontal Poster Filmstrip */}
      {visiblePosters.length === 0 ? (
        <div className="mx-auto max-w-6xl px-6 py-24 text-center sm:px-12">
          <p className="text-base text-slate-200/75">{t.emptyAudioProd}</p>
        </div>
      ) : (
        <div
          ref={scrollerRef}
          className="filmstrip-scroller mt-10 flex w-full items-stretch gap-5 px-6 py-4 sm:gap-10 sm:px-[8vw]"
        >
          {visiblePosters.map((poster) => (
            <article
              key={poster.id}
              className="poster-feather relative flex aspect-[16/10] w-[82vw] shrink-0 snap-center flex-col justify-between overflow-hidden p-7 sm:w-[56vw] sm:p-10 lg:w-[42vw]"
              style={{ background: poster.palette }}
            >
              {/* Soft internal vignette scrim so magazine typography stays crisp */}
              <div
                className="pointer-events-none absolute inset-0"
                style={{
                  background:
                    'linear-gradient(to top, rgba(4, 6, 18, 0.86) 0%, rgba(4, 6, 18, 0.28) 46%, rgba(4, 6, 18, 0.14) 100%)',
                }}
                aria-hidden="true"
              />

              {/* Top Reel Metadata */}
              <div className="relative z-10 flex items-center justify-between gap-3 font-mono type-zh-meta tracking-[0.12em] text-white/80 uppercase">
                <span>
                  {poster.indexLabel} // {poster.categoryLabel}
                </span>
              </div>

              {/* Magazine Overlay Typography */}
              <div className="relative z-10">
                <h3
                  className={`text-balance font-medium leading-[1.22] tracking-[-0.02em] text-white ${
                    poster.isDevPlaceholder
                      ? 'text-lg italic text-amber-100/85 sm:text-xl'
                      : 'text-xl sm:text-2xl lg:text-[28px]'
                  }`}
                >
                  {poster.title}
                </h3>
                {poster.meta && (
                  <p className="mt-3 font-mono type-zh-meta tracking-[0.04em] text-sky-100/85">
                    {poster.meta}
                  </p>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
