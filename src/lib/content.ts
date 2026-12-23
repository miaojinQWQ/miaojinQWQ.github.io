import type { LocalizedText } from './types';

export interface ProjectArchitectureStage {
  step: string;
  title: LocalizedText;
  detail: LocalizedText;
}

export type ProjectVisualItem =
  | {
      kind: 'single';
      src: string;
      alt: LocalizedText;
      caption?: LocalizedText;
      aspect: '16/9' | '4/3' | '3/2' | 'auto';
    }
  | {
      kind: 'compare';
      beforeSrc: string;
      afterSrc: string;
      beforeLabel: LocalizedText;
      afterLabel: LocalizedText;
      alt: LocalizedText;
      caption?: LocalizedText;
    };

export interface ProjectCaseItem {
  slug: string;
  order: number;
  tier: number;
  indexTag: LocalizedText;
  domain: LocalizedText;
  title: LocalizedText;
  summary: LocalizedText;
  stack: string[];
  repoUrl?: string;
  details: {
    context: LocalizedText;
    architecture: LocalizedText;
    methodology: LocalizedText;
    architectureStages?: ProjectArchitectureStage[];
    deliverable: LocalizedText;
  };
  visuals: ProjectVisualItem[];
  /** True only when the MDX body contains actual prose beyond comments/whitespace */
  hasLongform: boolean;
}

export interface NoteSummaryItem {
  slug: string;
  title: string;
  title_en?: string;
  summary: string;
  summary_en?: string;
  dateISO: string;
  updatedISO?: string;
  category: string;
  tags: string[];
  lang: 'zh' | 'en';
  draft: boolean;
  readingMinutes: number;
}

export interface HeadingItem {
  depth: number;
  slug: string;
  text: string;
}

/**
 * Strips MDX/JSX comments (`{/* ... *\/}`) and HTML comments (`<!-- ... -->`)
 * to reliably determine whether a project MDX file has expanded long-form prose.
 */
export function hasExpandedMdxBody(rawBody: string | undefined | null): boolean {
  if (!rawBody) return false;
  const stripped = rawBody
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .trim();
  return stripped.length > 0;
}

/**
 * Estimates reading time in minutes for mixed Chinese + English technical prose.
 */
export function estimateReadingMinutes(rawBody: string | undefined | null): number {
  if (!rawBody) return 1;
  const cleaned = rawBody
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ');
  const cjkChars = (cleaned.match(/[\u4e00-\u9fff]/g) ?? []).length;
  const latinWords = cleaned
    .replace(/[\u4e00-\u9fff]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 1).length;
  const minutes = cjkChars / 320 + latinWords / 200;
  return Math.max(1, Math.round(minutes));
}

export function formatIsoDate(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
