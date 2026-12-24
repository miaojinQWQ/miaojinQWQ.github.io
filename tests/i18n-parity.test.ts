import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { loadPersona } from '../src/lib/context';
import { DICTIONARY, getDictionary } from '../src/lib/i18n';

const PROJECTS_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
  'src',
  'content',
  'projects',
);

/**
 * Intentionally optional locale-specific subtitle paths:
 * In `zh`, English engineering pillar titles carry a Chinese subtitle (`sub`),
 * whereas in `en` the title itself is already English so `sub` is omitted.
 */
const ALLOWED_OPTIONAL_PATHS = new Set<string>([
  'order.agentStage.pillars[].sub',
]);

function normalizeArrayPath(pathStr: string): string {
  return pathStr.replace(/\[\d+\]/g, '[]');
}

function assertDeepParity(
  zhVal: unknown,
  enVal: unknown,
  pathStr: string,
  errors: string[],
): void {
  const zhType = Array.isArray(zhVal) ? 'array' : typeof zhVal;
  const enType = Array.isArray(enVal) ? 'array' : typeof enVal;

  if (zhType !== enType) {
    errors.push(`Type mismatch at "${pathStr}": zh=${zhType}, en=${enType}`);
    return;
  }

  if (typeof zhVal === 'string' && typeof enVal === 'string') {
    if (zhVal.trim().length === 0) {
      errors.push(`Empty string in zh at "${pathStr}"`);
    }
    if (enVal.trim().length === 0) {
      errors.push(`Empty string in en at "${pathStr}"`);
    }
    return;
  }

  if (Array.isArray(zhVal) && Array.isArray(enVal)) {
    if (zhVal.length !== enVal.length) {
      errors.push(
        `Array length mismatch at "${pathStr}": zh=${zhVal.length}, en=${enVal.length}`,
      );
      return;
    }
    for (let i = 0; i < zhVal.length; i += 1) {
      assertDeepParity(zhVal[i], enVal[i], `${pathStr}[${i}]`, errors);
    }
    return;
  }

  if (zhVal !== null && enVal !== null && typeof zhVal === 'object' && typeof enVal === 'object') {
    const zhRec = zhVal as Record<string, unknown>;
    const enRec = enVal as Record<string, unknown>;
    const allKeys = new Set([...Object.keys(zhRec), ...Object.keys(enRec)]);

    for (const key of allKeys) {
      const childPath = pathStr ? `${pathStr}.${key}` : key;
      const normPath = normalizeArrayPath(childPath);
      const hasZh = key in zhRec && zhRec[key] !== undefined;
      const hasEn = key in enRec && enRec[key] !== undefined;

      if (!hasZh || !hasEn) {
        if (ALLOWED_OPTIONAL_PATHS.has(normPath)) {
          const present = hasZh ? zhRec[key] : enRec[key];
          if (typeof present === 'string' && present.trim().length === 0) {
            errors.push(`Optional string is blank at "${childPath}"`);
          }
          continue;
        }
        errors.push(`Missing key at "${childPath}": in zh=${hasZh}, in en=${hasEn}`);
        continue;
      }

      assertDeepParity(zhRec[key], enRec[key], childPath, errors);
    }
  }
}

describe('i18n parity — zh / en dictionary completeness', () => {
  it('has 100% matching nested keys, identical array lengths, and zero empty strings', () => {
    const errors: string[] = [];
    assertDeepParity(DICTIONARY.zh, DICTIONARY.en, '', errors);
    expect(errors).toEqual([]);
  });

  it('keeps navigation anchor IDs in exact identical order across zh and en', () => {
    const zh = getDictionary('zh');
    const en = getDictionary('en');

    expect(zh.topNav.orderLinks.map((l) => l.id)).toEqual(
      en.topNav.orderLinks.map((l) => l.id),
    );
    expect(zh.topNav.aetherLinks.map((l) => l.id)).toEqual(
      en.topNav.aetherLinks.map((l) => l.id),
    );
  });

  it('covers every featured project in context/persona.yaml via src/content/projects/*.mdx', () => {
    const persona = loadPersona();
    const projectIds = persona.mode_order.featured_projects.map((p) => p.id).sort();
    const mdxSlugs = fs
      .readdirSync(PROJECTS_DIR)
      .filter((f) => /\.mdx?$/i.test(f))
      .map((f) => f.replace(/\.mdx?$/i, ''))
      .sort();

    expect(mdxSlugs).toEqual(projectIds);
  });
});
