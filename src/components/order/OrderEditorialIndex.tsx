import { useState } from 'react';
import { ArrowRight, ArrowUpRight, Plus } from 'lucide-react';
import type { ProjectCaseItem } from '../../lib/content';
import { getDictionary } from '../../lib/i18n';
import { useSiteState } from '../../lib/site-state';
import type { OrderContacts } from '../../lib/todo-utils';
import VisualEvidenceGallery from '../editorial/VisualEvidenceGallery';

interface OrderEditorialIndexProps {
  projects: ProjectCaseItem[];
  contacts: OrderContacts;
}

export default function OrderEditorialIndex({
  projects,
  contacts,
}: OrderEditorialIndexProps) {
  const { lang } = useSiteState();
  const t = getDictionary(lang).order;
  const labels = t.caseStudyLabels;

  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});

  const toggleProject = (slug: string) => {
    setExpandedIds((prev) => ({ ...prev, [slug]: !prev[slug] }));
  };

  return (
    <section
      id="order-index"
      aria-labelledby="order-index-heading"
      className="relative scroll-mt-16"
    >
      {/* Single subtle horizontal hairline separator */}
      <div className="w-full" style={{ borderTop: '1px solid var(--hairline)' }} />

      <div className="container-content px-6 py-24 sm:px-10 sm:py-32 min-[1920px]:py-40">
        <div className="mb-14 flex flex-col gap-3 sm:mb-20 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p
              className="font-mono type-mono-micro tracking-[0.16em] uppercase"
              style={{ color: 'var(--accent)' }}
            >
              {t.indexEyebrow}
            </p>
            <h2
              id="order-index-heading"
              className="mt-3 text-[clamp(2rem,1.5rem+1.5vw,3.75rem)] font-semibold tracking-[-0.03em]"
              style={{ color: 'var(--text-primary)' }}
            >
              {t.indexTitle}
            </h2>
          </div>

          <div className="max-w-md space-y-1.5 sm:text-right">
            <p
              className="type-body-sm"
              style={{ color: 'var(--text-secondary)' }}
            >
              {t.indexSubtitle}
            </p>
            <p
              className="font-mono type-zh-meta tracking-[0.04em]"
              style={{ color: 'var(--text-tertiary)' }}
            >
              {t.indexHoverHint}
            </p>
          </div>
        </div>

        {/* Clean Borderless Horizontal-Hairline Expandable Case-Study Archive (Content Collection Driven) */}
        <div
          style={{ borderTop: '1px solid var(--hairline)' }}
          onMouseLeave={() => setHoveredId(null)}
        >
          {projects.map((project) => {
            const isOpen = Boolean(expandedIds[project.slug]);
            const isHovered = hoveredId === project.slug;
            const isDimmed = hoveredId !== null && !isHovered && !isOpen;
            const title = project.title[lang];
            const summary = project.summary[lang];
            const indexTag = project.indexTag[lang];
            const repoHref = project.repoUrl ?? contacts.github;
            const panelId = `case-panel-${project.slug}`;

            return (
              <article
                key={project.slug}
                onMouseEnter={() => setHoveredId(project.slug)}
                className="group relative transition-opacity duration-200"
                style={{
                  borderBottom: '1px solid var(--hairline)',
                  opacity: isDimmed ? 0.45 : 1,
                }}
              >
                <h3>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => toggleProject(project.slug)}
                    className="grid w-full cursor-pointer grid-cols-1 gap-3 py-8 text-left outline-none sm:grid-cols-12 sm:items-baseline sm:gap-6 sm:py-10"
                  >
                    {/* Left metadata: clean index & domain ONLY */}
                    <span className="flex items-center gap-2 font-mono type-zh-meta tracking-[0.04em] sm:col-span-3">
                      <span
                        className="inline-block h-[4px] w-[4px] shrink-0 rounded-full transition-colors duration-200"
                        style={{
                          backgroundColor:
                            isHovered || isOpen ? 'var(--accent)' : 'var(--anchor-dot)',
                        }}
                        aria-hidden="true"
                      />
                      <span
                        style={{
                          color: isHovered || isOpen ? 'var(--accent)' : 'var(--text-tertiary)',
                        }}
                      >
                        {indexTag}
                      </span>
                    </span>

                    {/* Title + distilled summary */}
                    <span
                      className="block transition-transform duration-300 sm:col-span-8"
                      style={{
                        transform: isHovered ? 'translateX(8px)' : 'translateX(0)',
                        transitionTimingFunction: 'cubic-bezier(0.23, 1, 0.32, 1)',
                      }}
                    >
                      <span
                        className="block text-xl font-medium tracking-[-0.02em] sm:text-3xl min-[1920px]:text-[2.125rem]"
                        style={{ color: 'var(--text-primary)' }}
                      >
                        {title}
                      </span>
                      <span
                        className="mt-2.5 block max-w-3xl font-normal type-body"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        {summary}
                      </span>
                    </span>

                    {/* Disclosure cue (rotates smoothly into × when open) */}
                    <span className="flex items-center justify-end gap-2 sm:col-span-1">
                      <span
                        className="font-mono type-zh-meta tracking-[0.04em] sm:sr-only"
                        style={{ color: 'var(--text-tertiary)' }}
                      >
                        {isOpen ? labels.collapseHint : labels.expandHint}
                      </span>
                      <Plus
                        className="h-5 w-5 shrink-0 transition-transform duration-300"
                        style={{
                          color: isHovered || isOpen ? 'var(--accent)' : 'var(--text-tertiary)',
                          transform: isOpen ? 'rotate(45deg)' : 'rotate(0deg)',
                        }}
                        aria-hidden="true"
                      />
                    </span>
                  </button>
                </h3>

                {/* Smooth Borderless Accordion Body */}
                <div
                  id={panelId}
                  data-open={isOpen ? 'true' : 'false'}
                  className="case-accordion-panel"
                  aria-hidden={!isOpen}
                >
                  <div className="case-accordion-inner">
                    <div className="grid grid-cols-1 gap-x-10 gap-y-7 pb-10 pt-2 sm:pl-[25%] md:grid-cols-2 min-[1920px]:gap-x-14 min-[1920px]:pb-12">
                      <div>
                        <p
                          className="font-mono type-zh-meta tracking-[0.12em] uppercase"
                          style={{ color: 'var(--text-tertiary)' }}
                        >
                          {labels.context}
                        </p>
                        <p
                          className="mt-2.5 type-body-sm !leading-[1.75]"
                          style={{ color: 'var(--text-secondary)' }}
                        >
                          {project.details.context[lang]}
                        </p>
                      </div>

                      <div>
                        <p
                          className="font-mono type-zh-meta tracking-[0.12em] uppercase"
                          style={{ color: 'var(--text-tertiary)' }}
                        >
                          {labels.architecture}
                        </p>
                        <p
                          className="mt-2.5 type-body-sm !leading-[1.75]"
                          style={{ color: 'var(--text-secondary)' }}
                        >
                          {project.details.architecture[lang]}
                        </p>
                      </div>

                      {project.details.architectureStages &&
                        project.details.architectureStages.length > 0 && (
                          <div className="grid grid-cols-1 gap-x-8 gap-y-5 pt-1 sm:grid-cols-2 md:col-span-2">
                            {project.details.architectureStages.map((stage) => (
                              <div
                                key={stage.step}
                                className="pt-3.5"
                                style={{ borderTop: '1px solid var(--hairline)' }}
                              >
                                <div className="flex items-baseline gap-2.5">
                                  <span
                                    className="font-mono type-mono-micro tracking-[0.1em]"
                                    style={{ color: 'var(--accent)' }}
                                  >
                                    {stage.step}
                                  </span>
                                  <span
                                    className="text-[15px] font-medium tracking-[-0.01em] min-[1920px]:text-[17px]"
                                    style={{ color: 'var(--text-primary)' }}
                                  >
                                    {stage.title[lang]}
                                  </span>
                                </div>
                                <p
                                  className="mt-1.5 type-body-sm"
                                  style={{ color: 'var(--text-secondary)' }}
                                >
                                  {stage.detail[lang]}
                                </p>
                              </div>
                            ))}
                          </div>
                        )}

                      <div>
                        <p
                          className="font-mono type-zh-meta tracking-[0.12em] uppercase"
                          style={{ color: 'var(--text-tertiary)' }}
                        >
                          {labels.methodology}
                        </p>
                        <p
                          className="mt-2.5 type-body-sm !leading-[1.75]"
                          style={{ color: 'var(--text-secondary)' }}
                        >
                          {project.details.methodology[lang]}
                        </p>

                        <p
                          className="mt-5 font-mono type-zh-meta tracking-[0.12em] uppercase"
                          style={{ color: 'var(--text-tertiary)' }}
                        >
                          {labels.stack}
                        </p>
                        <p
                          className="mt-2 font-mono type-mono-micro leading-relaxed tracking-[0.06em]"
                          style={{ color: 'var(--text-primary)' }}
                        >
                          {project.stack.join('   ·   ')}
                        </p>
                      </div>

                      <div>
                        <p
                          className="font-mono type-zh-meta tracking-[0.12em] uppercase"
                          style={{ color: 'var(--text-tertiary)' }}
                        >
                          {labels.deliverable}
                        </p>
                        <p
                          className="mt-2.5 type-body-sm !leading-[1.75]"
                          style={{ color: 'var(--text-secondary)' }}
                        >
                          {project.details.deliverable[lang]}
                        </p>

                        <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2.5 text-sm font-medium min-[1920px]:text-[15px]">
                          {project.hasLongform && (
                            <a
                              href={`/projects/${project.slug}`}
                              tabIndex={isOpen ? 0 : -1}
                              className="editorial-link"
                              style={{ color: 'var(--text-primary)' }}
                            >
                              <span>{labels.readFullCase}</span>
                              <ArrowRight className="h-4 w-4" aria-hidden="true" />
                            </a>
                          )}

                          {repoHref && (
                            <a
                              href={repoHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              tabIndex={isOpen ? 0 : -1}
                              className="editorial-link"
                              style={{ color: 'var(--accent)' }}
                            >
                              <span>{labels.repoLink}</span>
                              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                            </a>
                          )}
                        </div>
                      </div>

                      {/* Optional verified visuals gallery (renders nothing when empty) */}
                      {project.visuals.length > 0 && (
                        <div className="pt-2 md:col-span-2">
                          <VisualEvidenceGallery
                            visuals={project.visuals}
                            lang={lang}
                            heading={labels.visualEvidence}
                          />
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
