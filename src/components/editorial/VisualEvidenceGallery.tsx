import { useState } from 'react';
import type { ProjectVisualItem } from '../../lib/content';
import type { SiteLang } from '../../lib/types';

interface VisualEvidenceGalleryProps {
  visuals: ProjectVisualItem[];
  lang: SiteLang;
  heading?: string;
}

function CompareVisualSlider({
  item,
  lang,
}: {
  item: Extract<ProjectVisualItem, { kind: 'compare' }>;
  lang: SiteLang;
}) {
  const [split, setSplit] = useState(50);

  return (
    <figure className="w-full">
      <div
        className="relative w-full select-none overflow-hidden"
        style={{
          borderTop: '1px solid var(--hairline)',
          borderBottom: '1px solid var(--hairline)',
        }}
      >
        <img
          src={item.afterSrc}
          alt={item.alt[lang]}
          loading="lazy"
          className="block h-auto w-full object-cover"
        />

        <div
          className="pointer-events-none absolute inset-0 overflow-hidden"
          style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}
        >
          <img
            src={item.beforeSrc}
            alt={item.beforeLabel[lang]}
            loading="lazy"
            className="block h-full w-full object-cover"
          />
        </div>

        {/* Ultra-thin monochrome divider line + handle */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 w-px"
          style={{
            left: `${split}%`,
            backgroundColor: 'var(--accent)',
          }}
        >
          <span
            className="absolute top-1/2 left-1/2 flex h-7 w-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full font-mono type-mono-micro"
            style={{
              backgroundColor: 'var(--bg-canvas)',
              color: 'var(--accent)',
              boxShadow: '0 0 0 1px var(--accent)',
            }}
          >
            ⇄
          </span>
        </div>

        {/* Minimal corner labels (zero box clutter) */}
        <span
          className="pointer-events-none absolute top-3 left-3 font-mono type-zh-meta tracking-[0.08em] uppercase"
          style={{
            color: '#F5F5F7',
            textShadow: '0 1px 8px rgba(0,0,0,0.85)',
          }}
        >
          {item.beforeLabel[lang]}
        </span>
        <span
          className="pointer-events-none absolute top-3 right-3 font-mono type-zh-meta tracking-[0.08em] uppercase"
          style={{
            color: '#F5F5F7',
            textShadow: '0 1px 8px rgba(0,0,0,0.85)',
          }}
        >
          {item.afterLabel[lang]}
        </span>

        {/* Accessible native range control covering the full visual surface */}
        <input
          type="range"
          min={0}
          max={100}
          value={split}
          aria-label={item.alt[lang]}
          onChange={(e) => setSplit(Number(e.target.value))}
          className="absolute inset-0 h-full w-full cursor-ew-resize opacity-0"
        />
      </div>

      {item.caption && (
        <figcaption
          className="mt-2.5 font-mono type-zh-meta leading-relaxed tracking-[0.03em]"
          style={{ color: 'var(--text-tertiary)' }}
        >
          {item.caption[lang]}
        </figcaption>
      )}
    </figure>
  );
}

const ASPECT_CLASS: Record<'16/9' | '4/3' | '3/2' | 'auto', string> = {
  '16/9': 'aspect-video object-cover',
  '4/3': 'aspect-[4/3] object-cover',
  '3/2': 'aspect-[3/2] object-cover',
  auto: 'h-auto',
};

/**
 * Renders optional verified Blender renders, HRTEM comparisons, or terminal captures.
 * Silently returns null when `visuals` is empty so zero placeholder boxes ever appear.
 */
export default function VisualEvidenceGallery({
  visuals,
  lang,
  heading,
}: VisualEvidenceGalleryProps) {
  if (!visuals || visuals.length === 0) return null;

  return (
    <div className="space-y-8">
      {heading && (
        <p
          className="font-mono type-zh-meta tracking-[0.12em] uppercase"
          style={{ color: 'var(--text-tertiary)' }}
        >
          {heading}
        </p>
      )}

      {visuals.map((item, idx) =>
        item.kind === 'compare' ? (
          <CompareVisualSlider key={`${item.beforeSrc}-${idx}`} item={item} lang={lang} />
        ) : (
          <figure key={`${item.src}-${idx}`} className="w-full">
            <img
              src={item.src}
              alt={item.alt[lang]}
              loading="lazy"
              className={`block w-full ${ASPECT_CLASS[item.aspect]}`}
            />
            {item.caption && (
              <figcaption
                className="mt-2.5 font-mono type-zh-meta leading-relaxed tracking-[0.03em]"
                style={{ color: 'var(--text-tertiary)' }}
              >
                {item.caption[lang]}
              </figcaption>
            )}
          </figure>
        ),
      )}
    </div>
  );
}
