import { useEffect, useState } from 'react';
import type { HeadingItem } from '../../lib/content';
import { getDictionary } from '../../lib/i18n';
import { useSiteState } from '../../lib/site-state';

interface ArticleTocProps {
  headings: HeadingItem[];
}

/**
 * Minimalist right-hand sticky Table of Contents with hairline left rail
 * and IntersectionObserver active-section highlighting.
 */
export default function ArticleToc({ headings }: ArticleTocProps) {
  const { lang } = useSiteState();
  const t = getDictionary(lang).notes;
  const items = headings.filter((h) => h.depth >= 2 && h.depth <= 3);
  const [activeSlug, setActiveSlug] = useState<string>(items[0]?.slug ?? '');

  useEffect(() => {
    if (items.length === 0) return;

    const elements = items
      .map((item) => document.getElementById(item.slug))
      .filter((el): el is HTMLElement => el !== null);
    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setActiveSlug(entry.target.id);
          }
        }
      },
      {
        rootMargin: '-80px 0px -68% 0px',
        threshold: 0,
      },
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [items.map((i) => i.slug).join('|')]);

  if (items.length === 0) return null;

  return (
    <aside
      aria-label={t.tocTitle}
      className="hidden xl:block"
    >
      <div className="sticky top-24">
        <p
          className="font-mono text-[10px] tracking-[0.16em] uppercase"
          style={{ color: 'var(--text-tertiary)' }}
        >
          {t.tocTitle}
        </p>

        <nav
          className="mt-4"
          style={{ borderLeft: '1px solid var(--hairline)' }}
        >
          <ul className="space-y-2.5">
            {items.map((item) => {
              const isActive = activeSlug === item.slug;
              return (
                <li
                  key={item.slug}
                  style={{
                    paddingLeft: item.depth === 3 ? '1.25rem' : '0.85rem',
                    marginLeft: '-1px',
                    borderLeft: isActive ? '1px solid var(--accent)' : '1px solid transparent',
                    transition: 'border-color 180ms ease',
                  }}
                >
                  <a
                    href={`#${item.slug}`}
                    onClick={() => setActiveSlug(item.slug)}
                    className="block text-[12px] leading-[1.45] transition-colors duration-150 hover:opacity-100"
                    style={{
                      color: isActive ? 'var(--accent)' : 'var(--text-tertiary)',
                      opacity: isActive ? 1 : 0.85,
                    }}
                  >
                    {item.text}
                  </a>
                </li>
              );
            })}
          </ul>
        </nav>
      </div>
    </aside>
  );
}
