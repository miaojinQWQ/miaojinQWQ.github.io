import { ArrowLeft, ArrowRight } from 'lucide-react';
import type { NoteSummaryItem } from '../../lib/content';
import { getDictionary } from '../../lib/i18n';
import { useSiteState } from '../../lib/site-state';

export function NoteArticleHeader({ note }: { note: NoteSummaryItem }) {
  const { lang } = useSiteState();
  const t = getDictionary(lang).notes;
  const displayTitle = lang === 'en' && note.title_en ? note.title_en : note.title;
  const displaySummary = lang === 'en' && note.summary_en ? note.summary_en : note.summary;

  return (
    <header
      className="pb-10 sm:pb-12"
      style={{ borderBottom: '1px solid var(--hairline)' }}
    >
      <a
        href="/notes"
        className="editorial-link font-mono text-[11px] tracking-[0.1em] uppercase"
        style={{ color: 'var(--text-tertiary)' }}
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        <span>{t.backToList}</span>
      </a>

      <div className="mt-9 flex flex-wrap items-center gap-x-3 gap-y-1.5 font-mono text-[11px] tracking-[0.08em] uppercase">
        <span style={{ color: 'var(--accent)' }}>{note.category}</span>
        <span aria-hidden="true" style={{ color: 'var(--text-tertiary)' }}>
          ·
        </span>
        <time dateTime={note.dateISO} style={{ color: 'var(--text-tertiary)' }}>
          {note.dateISO}
        </time>
        {note.updatedISO && (
          <>
            <span aria-hidden="true" style={{ color: 'var(--text-tertiary)' }}>
              ·
            </span>
            <span style={{ color: 'var(--text-tertiary)' }}>
              {t.updatedPrefix} {note.updatedISO}
            </span>
          </>
        )}
        <span aria-hidden="true" style={{ color: 'var(--text-tertiary)' }}>
          ·
        </span>
        <span style={{ color: 'var(--text-tertiary)' }}>
          {note.readingMinutes} {t.readingTimeSuffix}
        </span>
        {note.draft && (
          <span className="italic" style={{ color: 'var(--accent)' }}>
            · {t.draftTag}
          </span>
        )}
      </div>

      <h1
        className="mt-4 text-[clamp(1.85rem,4vw,2.95rem)] font-semibold leading-[1.16] tracking-[-0.03em] text-balance"
        style={{ color: 'var(--text-primary)' }}
      >
        {displayTitle}
      </h1>

      <p
        className="mt-5 text-[15px] leading-[1.8] sm:text-base"
        style={{ color: 'var(--text-secondary)' }}
      >
        {displaySummary}
      </p>

      {note.tags.length > 0 && (
        <p
          className="mt-5 font-mono text-[10.5px] tracking-[0.08em]"
          style={{ color: 'var(--text-tertiary)' }}
        >
          {note.tags.join('   ·   ')}
        </p>
      )}

      {lang === 'en' && note.lang === 'zh' && (
        <p
          className="mt-4 font-mono text-[10.5px] italic"
          style={{ color: 'var(--text-tertiary)' }}
        >
          {t.originalLangHint}
        </p>
      )}
    </header>
  );
}

export function NoteArticleFooter({
  prev,
  next,
}: {
  prev: { slug: string; title: string; title_en?: string } | null;
  next: { slug: string; title: string; title_en?: string } | null;
}) {
  const { lang } = useSiteState();
  const t = getDictionary(lang).notes;

  return (
    <footer
      className="mt-20 grid grid-cols-1 gap-8 pt-10 sm:grid-cols-2"
      style={{ borderTop: '1px solid var(--hairline)' }}
    >
      <div>
        {prev && (
          <a href={`/notes/${prev.slug}`} className="group block text-left">
            <span
              className="inline-flex items-center gap-1.5 font-mono text-[10px] tracking-[0.14em] uppercase"
              style={{ color: 'var(--text-tertiary)' }}
            >
              <ArrowLeft className="h-3 w-3" aria-hidden="true" />
              <span>{t.prevNote}</span>
            </span>
            <span
              className="mt-2 block text-base font-medium tracking-[-0.015em] transition-opacity group-hover:opacity-75"
              style={{ color: 'var(--text-primary)' }}
            >
              {lang === 'en' && prev.title_en ? prev.title_en : prev.title}
            </span>
          </a>
        )}
      </div>

      <div className="sm:text-right">
        {next && (
          <a href={`/notes/${next.slug}`} className="group block sm:text-right">
            <span
              className="inline-flex items-center gap-1.5 font-mono text-[10px] tracking-[0.14em] uppercase"
              style={{ color: 'var(--text-tertiary)' }}
            >
              <span>{t.nextNote}</span>
              <ArrowRight className="h-3 w-3" aria-hidden="true" />
            </span>
            <span
              className="mt-2 block text-base font-medium tracking-[-0.015em] transition-opacity group-hover:opacity-75"
              style={{ color: 'var(--text-primary)' }}
            >
              {lang === 'en' && next.title_en ? next.title_en : next.title}
            </span>
          </a>
        )}
      </div>
    </footer>
  );
}
