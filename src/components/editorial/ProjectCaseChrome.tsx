import { ArrowLeft, ArrowRight, ArrowUpRight } from 'lucide-react';
import type { ProjectCaseItem } from '../../lib/content';
import { getDictionary } from '../../lib/i18n';
import { useSiteState } from '../../lib/site-state';
import VisualEvidenceGallery from './VisualEvidenceGallery';

interface ProjectNavLink {
  slug: string;
  title: { zh: string; en: string };
}

interface ProjectCaseHeaderProps {
  project: ProjectCaseItem;
  fallbackGithub?: string;
}

export function ProjectCaseHeader({ project, fallbackGithub }: ProjectCaseHeaderProps) {
  const { lang } = useSiteState();
  const labels = getDictionary(lang).order.caseStudyLabels;
  const repoHref = project.repoUrl ?? fallbackGithub;

  return (
    <header className="pb-12 sm:pb-16">
      <a
        href="/#order-index"
        className="editorial-link font-mono type-zh-meta tracking-[0.08em] uppercase"
        style={{ color: 'var(--text-tertiary)' }}
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>{labels.backToProjects}</span>
      </a>

      <div className="mt-10 flex flex-wrap items-center gap-x-4 gap-y-2 font-mono type-zh-meta tracking-[0.1em] uppercase">
        <span style={{ color: 'var(--accent)' }}>{project.indexTag[lang]}</span>
        <span aria-hidden="true" style={{ color: 'var(--text-tertiary)' }}>
          ·
        </span>
        <span style={{ color: 'var(--text-tertiary)' }}>{project.domain[lang]}</span>
      </div>

      <h1
        className="mt-4 max-w-4xl text-[clamp(2rem,1.5rem+1.8vw,3.75rem)] font-semibold leading-[1.12] tracking-[-0.032em] text-balance"
        style={{ color: 'var(--text-primary)' }}
      >
        {project.title[lang]}
      </h1>

      <p
        className="mt-6 max-w-3xl type-body"
        style={{ color: 'var(--text-secondary)' }}
      >
        {project.summary[lang]}
      </p>

      <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
        <p
          className="font-mono type-mono-micro tracking-[0.06em]"
          style={{ color: 'var(--text-primary)' }}
        >
          {project.stack.join('   ·   ')}
        </p>

        {repoHref && (
          <a
            href={repoHref}
            target="_blank"
            rel="noopener noreferrer"
            className="editorial-link text-sm font-medium"
            style={{ color: 'var(--accent)' }}
          >
            <span>{labels.repoLink}</span>
            <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
          </a>
        )}
      </div>

      {/* Structured 4-Part Engineering Summary */}
      <div
        className="mt-12 grid grid-cols-1 gap-x-10 gap-y-8 pt-10 md:grid-cols-2"
        style={{ borderTop: '1px solid var(--hairline)' }}
      >
        <div>
          <p
            className="font-mono type-zh-meta tracking-[0.12em] uppercase"
            style={{ color: 'var(--text-tertiary)' }}
          >
            {labels.context}
          </p>
          <p
            className="mt-2.5 type-body-sm !leading-[1.78]"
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
            className="mt-2.5 type-body-sm !leading-[1.78]"
            style={{ color: 'var(--text-secondary)' }}
          >
            {project.details.architecture[lang]}
          </p>
        </div>

        <div>
          <p
            className="font-mono type-zh-meta tracking-[0.12em] uppercase"
            style={{ color: 'var(--text-tertiary)' }}
          >
            {labels.methodology}
          </p>
          <p
            className="mt-2.5 type-body-sm !leading-[1.78]"
            style={{ color: 'var(--text-secondary)' }}
          >
            {project.details.methodology[lang]}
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
            className="mt-2.5 type-body-sm !leading-[1.78]"
            style={{ color: 'var(--text-secondary)' }}
          >
            {project.details.deliverable[lang]}
          </p>
        </div>

        {project.details.architectureStages && project.details.architectureStages.length > 0 && (
          <div className="grid grid-cols-1 gap-x-8 gap-y-5 pt-2 sm:grid-cols-2 md:col-span-2">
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
      </div>

      {/* Optional Visual Evidence Gallery (silently omitted when visuals is empty) */}
      {project.visuals.length > 0 && (
        <div
          className="mt-12 pt-10"
          style={{ borderTop: '1px solid var(--hairline)' }}
        >
          <VisualEvidenceGallery
            visuals={project.visuals}
            lang={lang}
            heading={labels.visualEvidence}
          />
        </div>
      )}
    </header>
  );
}

export function ProjectCaseFooter({
  prev,
  next,
}: {
  prev: ProjectNavLink | null;
  next: ProjectNavLink | null;
}) {
  const { lang } = useSiteState();
  const labels = getDictionary(lang).order.caseStudyLabels;

  return (
    <footer
      className="mt-20 grid grid-cols-1 gap-8 pt-10 sm:grid-cols-2"
      style={{ borderTop: '1px solid var(--hairline)' }}
    >
      <div>
        {prev && (
          <a href={`/projects/${prev.slug}`} className="group block text-left">
            <span
              className="inline-flex items-center gap-1.5 font-mono type-zh-meta tracking-[0.12em] uppercase"
              style={{ color: 'var(--text-tertiary)' }}
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{labels.prevProject}</span>
            </span>
            <span
              className="mt-2 block text-lg font-medium tracking-[-0.015em] transition-opacity group-hover:opacity-75"
              style={{ color: 'var(--text-primary)' }}
            >
              {prev.title[lang]}
            </span>
          </a>
        )}
      </div>

      <div className="sm:text-right">
        {next && (
          <a href={`/projects/${next.slug}`} className="group block sm:text-right">
            <span
              className="inline-flex items-center gap-1.5 font-mono type-zh-meta tracking-[0.12em] uppercase"
              style={{ color: 'var(--text-tertiary)' }}
            >
              <span>{labels.nextProject}</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <span
              className="mt-2 block text-lg font-medium tracking-[-0.015em] transition-opacity group-hover:opacity-75"
              style={{ color: 'var(--text-primary)' }}
            >
              {next.title[lang]}
            </span>
          </a>
        )}
      </div>
    </footer>
  );
}
