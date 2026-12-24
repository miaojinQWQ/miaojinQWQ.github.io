import { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import type { NoteSummaryItem } from '../../lib/content';
import { getDictionary } from '../../lib/i18n';
import { useSiteState } from '../../lib/site-state';

interface NotesListViewProps {
  notes: NoteSummaryItem[];
}

export default function NotesListView({ notes }: NotesListViewProps) {
  const { lang } = useSiteState();
  const t = getDictionary(lang).notes;
  const [selectedCategory, setSelectedCategory] = useState<string>('__all__');
  const [hoveredSlug, setHoveredSlug] = useState<string | null>(null);

  const categories = useMemo(() => {
    const seen = new Set<string>();
    for (const note of notes) {
      seen.add(note.category);
    }
    return Array.from(seen);
  }, [notes]);

  const filtered = useMemo(() => {
    if (selectedCategory === '__all__') return notes;
    return notes.filter((n) => n.category === selectedCategory);
  }, [notes, selectedCategory]);

  return (
    <main id="main" className="container-content min-h-dvh px-6 pt-28 pb-28 sm:px-10 sm:pt-36">
      <a
        href="/"
        className="editorial-link font-mono type-zh-meta tracking-[0.08em] uppercase"
        style={{ color: 'var(--text-tertiary)' }}
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>{t.backHome}</span>
      </a>

      <header className="mt-10 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p
            className="font-mono type-mono-micro tracking-[0.16em] uppercase"
            style={{ color: 'var(--accent)' }}
          >
            {t.eyebrow}
          </p>
          <h1
            className="mt-3 text-[clamp(2.1rem,1.5rem+1.8vw,3.75rem)] font-semibold tracking-[-0.032em]"
            style={{ color: 'var(--text-primary)' }}
          >
            {t.title}
          </h1>
        </div>

        <p
          className="max-w-md type-body-sm sm:text-right"
          style={{ color: 'var(--text-secondary)' }}
        >
          {t.subtitle}
        </p>
      </header>

      {/* Borderless Text Category Filter Bar (shown only when 2+ categories exist) */}
      {categories.length > 1 && (
        <div
          className="mt-12 flex flex-wrap items-center gap-x-6 gap-y-2 pb-4 font-mono type-zh-meta tracking-[0.08em] uppercase"
          style={{ borderBottom: '1px solid var(--hairline)' }}
        >
          <button
            type="button"
            onClick={() => setSelectedCategory('__all__')}
            className="cursor-pointer pb-1 transition-opacity"
            style={{
              color:
                selectedCategory === '__all__' ? 'var(--accent)' : 'var(--text-tertiary)',
              borderBottom:
                selectedCategory === '__all__'
                  ? '1px solid var(--accent)'
                  : '1px solid transparent',
            }}
          >
            {t.filterAll}
          </button>

          {categories.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className="cursor-pointer pb-1 transition-opacity hover:opacity-100"
                style={{
                  color: active ? 'var(--accent)' : 'var(--text-tertiary)',
                  borderBottom: active ? '1px solid var(--accent)' : '1px solid transparent',
                }}
              >
                {cat}
              </button>
            );
          })}
        </div>
      )}

      {filtered.length === 0 ? (
        <section
          className="mt-14 pt-12"
          style={{ borderTop: '1px solid var(--hairline)' }}
        >
          <h2
            className="text-xl font-medium tracking-[-0.02em] sm:text-2xl"
            style={{ color: 'var(--text-primary)' }}
          >
            {t.emptyTitle}
          </h2>
          <p
            className="mt-3 max-w-2xl type-body"
            style={{ color: 'var(--text-secondary)' }}
          >
            {t.emptyDesc}
          </p>
        </section>
      ) : (
        <div
          className="mt-12"
          style={{ borderTop: '1px solid var(--hairline)' }}
          onMouseLeave={() => setHoveredSlug(null)}
        >
          {filtered.map((note) => {
            const isHovered = hoveredSlug === note.slug;
            const isDimmed = hoveredSlug !== null && !isHovered;
            const displayTitle =
              lang === 'en' && note.title_en ? note.title_en : note.title;
            const displaySummary =
              lang === 'en' && note.summary_en ? note.summary_en : note.summary;

            return (
              <article
                key={note.slug}
                onMouseEnter={() => setHoveredSlug(note.slug)}
                className="transition-opacity duration-200"
                style={{
                  borderBottom: '1px solid var(--hairline)',
                  opacity: isDimmed ? 0.45 : 1,
                }}
              >
                <a
                  href={`/notes/${note.slug}`}
                  className="grid grid-cols-1 gap-3 py-8 sm:grid-cols-12 sm:items-baseline sm:gap-6 sm:py-10"
                >
                  {/* Date & Category */}
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono type-zh-meta tracking-[0.04em] sm:col-span-3">
                    <time
                      dateTime={note.dateISO}
                      style={{ color: isHovered ? 'var(--accent)' : 'var(--text-tertiary)' }}
                    >
                      {note.dateISO}
                    </time>
                    <span aria-hidden="true" style={{ color: 'var(--text-tertiary)' }}>
                      ·
                    </span>
                    <span style={{ color: 'var(--text-tertiary)' }}>{note.category}</span>
                    {note.draft && (
                      <span
                        className="ml-1 italic"
                        style={{ color: 'var(--accent)' }}
                      >
                        {t.draftTag}
                      </span>
                    )}
                  </div>

                  {/* Title, Summary, Tags */}
                  <div
                    className="transition-transform duration-300 sm:col-span-8"
                    style={{
                      transform: isHovered ? 'translateX(8px)' : 'translateX(0)',
                      transitionTimingFunction: 'cubic-bezier(0.23, 1, 0.32, 1)',
                    }}
                  >
                    <h2
                      className="text-xl font-medium tracking-[-0.02em] sm:text-2xl min-[1920px]:text-3xl"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      {displayTitle}
                    </h2>
                    <p
                      className="mt-2.5 max-w-3xl type-body-sm"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      {displaySummary}
                    </p>
                    {note.tags.length > 0 && (
                      <p
                        className="mt-3 font-mono type-zh-meta tracking-[0.04em]"
                        style={{ color: 'var(--text-tertiary)' }}
                      >
                        {note.tags.join('   ·   ')}
                      </p>
                    )}
                  </div>

                  {/* Reading time + Arrow */}
                  <div className="flex items-center justify-between gap-2 font-mono type-mono-micro sm:col-span-1 sm:flex-col sm:items-end">
                    <span style={{ color: 'var(--text-tertiary)' }}>
                      {note.readingMinutes}m
                    </span>
                    <ArrowRight
                      className="h-4 w-4 transition-transform duration-200"
                      style={{
                        color: isHovered ? 'var(--accent)' : 'var(--text-tertiary)',
                        transform: isHovered ? 'translateX(3px)' : 'translateX(0)',
                      }}
                      aria-hidden="true"
                    />
                  </div>
                </a>
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}
