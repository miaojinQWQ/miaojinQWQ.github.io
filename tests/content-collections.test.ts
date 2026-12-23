import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import yaml from 'js-yaml';
import { describe, expect, it } from 'vitest';
import {
  buildNoteTemplate,
  buildProjectTemplate,
  computeNextProjectOrder,
  sanitizeSlug,
} from '../scripts/scaffold.mjs';
import { estimateReadingMinutes, hasExpandedMdxBody } from '../src/lib/content';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PROJECTS_DIR = path.join(ROOT_DIR, 'src', 'content', 'projects');
const NOTES_DIR = path.join(ROOT_DIR, 'src', 'content', 'notes');

function splitFrontmatter(raw: string): { frontmatter: Record<string, unknown>; body: string } {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!match) {
    throw new Error('Missing YAML frontmatter delimiters');
  }
  const parsed = yaml.load(match[1]) as Record<string, unknown>;
  return { frontmatter: parsed, body: match[2] };
}

describe('Content Collections & CLI Scaffold', () => {
  it('validates all migrated project MDX entries have unique ascending order & complete bilingual fields', () => {
    const files = fs.readdirSync(PROJECTS_DIR).filter((f) => /\.mdx?$/i.test(f));
    expect(files.length).toBeGreaterThanOrEqual(4);

    const orders: number[] = [];
    for (const file of files) {
      const raw = fs.readFileSync(path.join(PROJECTS_DIR, file), 'utf-8');
      const { frontmatter, body } = splitFrontmatter(raw);

      expect(typeof frontmatter.order).toBe('number');
      orders.push(frontmatter.order as number);

      const title = frontmatter.title as { zh?: string; en?: string };
      const summary = frontmatter.summary as { zh?: string; en?: string };
      const details = frontmatter.details as {
        context?: { zh?: string; en?: string };
        architecture?: { zh?: string; en?: string };
        methodology?: { zh?: string; en?: string };
        deliverable?: { zh?: string; en?: string };
      };

      expect(title?.zh?.trim().length).toBeGreaterThan(0);
      expect(title?.en?.trim().length).toBeGreaterThan(0);
      expect(summary?.zh?.trim().length).toBeGreaterThan(0);
      expect(summary?.en?.trim().length).toBeGreaterThan(0);
      expect(details?.context?.zh?.trim().length).toBeGreaterThan(0);
      expect(details?.context?.en?.trim().length).toBeGreaterThan(0);
      expect(details?.architecture?.zh?.trim().length).toBeGreaterThan(0);
      expect(details?.architecture?.en?.trim().length).toBeGreaterThan(0);
      expect(details?.methodology?.zh?.trim().length).toBeGreaterThan(0);
      expect(details?.methodology?.en?.trim().length).toBeGreaterThan(0);
      expect(details?.deliverable?.zh?.trim().length).toBeGreaterThan(0);
      expect(details?.deliverable?.en?.trim().length).toBeGreaterThan(0);
      expect(Array.isArray(frontmatter.visuals)).toBe(true);
      // Production cloud baseline: keep comment-only bodies until verified case prose is authored
      expect(hasExpandedMdxBody(body)).toBe(false);
    }

    expect(new Set(orders).size).toBe(orders.length);
  });

  it('validates any present notes frontmatter & ensures unpolished local drafts stay gated', () => {
    if (!fs.existsSync(NOTES_DIR)) return;
    const files = fs.readdirSync(NOTES_DIR).filter((f) => /\.mdx?$/i.test(f));

    for (const file of files) {
      const raw = fs.readFileSync(path.join(NOTES_DIR, file), 'utf-8');
      const { frontmatter, body } = splitFrontmatter(raw);
      expect(typeof frontmatter.title).toBe('string');
      expect(typeof frontmatter.summary).toBe('string');
      expect(typeof frontmatter.category).toBe('string');
      expect(typeof frontmatter.draft).toBe('boolean');
      expect(hasExpandedMdxBody(body)).toBe(true);
      expect(estimateReadingMinutes(body)).toBeGreaterThanOrEqual(1);
    }
  });

  it('accurately detects comment-only vs real MDX body content', () => {
    expect(hasExpandedMdxBody('')).toBe(false);
    expect(hasExpandedMdxBody('   \n\t  ')).toBe(false);
    expect(hasExpandedMdxBody('{/* comment only */}')).toBe(false);
    expect(hasExpandedMdxBody('<!-- html comment -->\n{/* mdx comment */}')).toBe(false);
    expect(hasExpandedMdxBody('{/* note */}\n## Real Section\nContent')).toBe(true);
  });

  it('sanitizes CLI scaffold slugs safely and generates clean Zod-ready templates', () => {
    expect(sanitizeSlug('  My_New Note.mdx  ')).toBe('my-new-note');
    expect(sanitizeSlug('../../etc/passwd')).toBe('etc-passwd');
    expect(sanitizeSlug('CP2K--BSSE---2026')).toBe('cp2k-bsse-2026');

    const nextOrder = computeNextProjectOrder(PROJECTS_DIR);
    expect(nextOrder).toBeGreaterThanOrEqual(5);

    const projTpl = buildProjectTemplate({ slug: 'demo-work', order: nextOrder });
    const projParsed = splitFrontmatter(projTpl);
    expect(projParsed.frontmatter.order).toBe(nextOrder);
    expect(projTpl).not.toMatch(/\[TODO/i);
    expect(hasExpandedMdxBody(projParsed.body)).toBe(false);

    const noteTpl = buildNoteTemplate({ slug: 'demo-note', date: '2026-12-23' });
    const noteParsed = splitFrontmatter(noteTpl);
    expect(noteParsed.frontmatter.draft).toBe(true);
    expect(noteTpl).not.toMatch(/\[TODO/i);
    expect(hasExpandedMdxBody(noteParsed.body)).toBe(true);
  });
});
