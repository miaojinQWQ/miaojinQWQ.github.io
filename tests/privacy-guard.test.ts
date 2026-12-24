import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  loadPersona,
  parsePersonaYaml,
  resolveOrderContacts,
  sanitizePersonaForClient,
} from '../src/lib/context';
import {
  assembleEmailContact,
  encodeEmailParts,
  resolveEmailContact,
  resolveUrlContact,
} from '../src/lib/todo-utils';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC_DIR = path.join(ROOT_DIR, 'src');
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const CONTEXT_DIR = path.join(ROOT_DIR, 'context');

function walkFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(full));
    } else {
      results.push(full);
    }
  }
  return results;
}

const SENSITIVE_PATTERNS: { label: string; regex: RegExp }[] = [
  { label: 'PEM / PKCS certificate or key file reference', regex: /[\w.-]+\.(?:pem|ppk|p12|pfx)\b/i },
  { label: 'TLS/SSH .key filename reference', regex: /(?:['"`/\\]|^)(?:private|server|client|tls|ssl|cert|ssh|secret|id_[\w-]+)[\w.-]*\.key\b/i },
  { label: 'PEM private key header', regex: /-----BEGIN\s+(?:RSA|EC|OPENSSH|DSA|ENCRYPTED)?\s*PRIVATE KEY-----/ },
  { label: 'SSH private key filename', regex: /\bid_(?:rsa|ed25519|ecdsa)\b/i },
  { label: 'SSH command with port/host', regex: /\bssh\s+(?:-[a-zA-Z]+\s+)*-p\s*\d{2,5}\b/i },
  { label: 'SSH user@ip connection string', regex: /\b[a-z_][\w.-]*@\d{1,3}(?:\.\d{1,3}){3}\b/i },
  { label: 'SSH config HostName IP', regex: /\bHostName\s+\d{1,3}(?:\.\d{1,3}){3}\b/i },
  { label: 'Private RFC1918 LAN IPv4 address', regex: /\b(?:192\.168|10\.\d{1,3}|172\.(?:1[6-9]|2\d|3[0-1]))\.\d{1,3}\.\d{1,3}\b/ },
  { label: 'Cloud / API token prefix', regex: /\b(?:ghp_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|AKIA[0-9A-Z]{16}|sk-(?:proj-)?[A-Za-z0-9]{24,})\b/ },
  { label: 'Private directory reference (.raw_private)', regex: /\.raw_private\b/ },
];

// Only sanitization utilities are allowed to mention "[TODO" as a detection pattern
const TODO_PATTERN_ALLOWLIST = new Set<string>([
  path.normalize('src/lib/todo-utils.ts'),
  path.normalize('src/lib/context.ts'),
]);

describe('Privacy & Production Hygiene Guard', () => {
  it('scans context/persona.yaml, src/, and public/ for zero keys, SSH hosts, or secret patterns', () => {
    const filesToScan = [
      path.join(CONTEXT_DIR, 'persona.yaml'),
      path.join(CONTEXT_DIR, 'media_manifest.json'),
      ...walkFiles(SRC_DIR),
      ...walkFiles(PUBLIC_DIR),
    ].filter((f) => fs.existsSync(f));

    const violations: string[] = [];

    for (const filePath of filesToScan) {
      const content = fs.readFileSync(filePath, 'utf-8');
      const rel = path.relative(ROOT_DIR, filePath);

      for (const { label, regex } of SENSITIVE_PATTERNS) {
        const match = content.match(regex);
        if (match) {
          violations.push(`${rel}: matched "${label}" (${match[0]})`);
        }
      }
    }

    expect(violations).toEqual([]);
  });

  it('prevents bare [TODO] markers from leaking into src/ public code', () => {
    const srcFiles = walkFiles(SRC_DIR);
    const violations: string[] = [];

    for (const filePath of srcFiles) {
      const rel = path.normalize(path.relative(ROOT_DIR, filePath));
      if (TODO_PATTERN_ALLOWLIST.has(rel)) continue;

      const content = fs.readFileSync(filePath, 'utf-8');
      if (/\[TODO\b/i.test(content)) {
        violations.push(`${rel}: contains unprotected [TODO] marker`);
      }
    }

    expect(violations).toEqual([]);
  });

  it('guarantees sanitizePersonaForClient uses a strict whitelist and hides plaintext email & AETHER data in production', () => {
    const rawPersona = loadPersona();
    const prodPersona = sanitizePersonaForClient(rawPersona, false);
    const serialized = JSON.stringify(prodPersona);

    expect(serialized).not.toMatch(/\[TODO/i);
    expect(serialized).not.toContain('2163755232');
    expect(serialized).not.toContain('@qq.com');
    expect(serialized).not.toContain('淼金');
    expect(prodPersona.privacy_red_lines).toEqual([]);
    expect(prodPersona.meta.project_name).not.toMatch(/Phase Transition/i);
    expect(prodPersona.mode_order.design_tone).toBe('');
    expect(prodPersona.identity.aether.handle).toBe('');
    expect(prodPersona.mode_aether.design_tone).toBe('');
    expect(prodPersona.mode_aether.modules.music_lounge.title).toBe('');
    expect(prodPersona.contacts.order.email).toBe('');
    expect(prodPersona.contacts.order.github).toMatch(/^https:\/\//);

    // OrderContacts encodes email as split char-code arrays (no plaintext substring in SSR JSON)
    const contacts = resolveOrderContacts(rawPersona, false);
    const contactsJson = JSON.stringify(contacts);
    expect(contactsJson).not.toContain('2163755232');
    expect(contactsJson).not.toContain('qq.com');
    expect(assembleEmailContact(contacts)).toMatch(/^[^\s@]+@[^\s@]+\.[^\s@]+$/);
  });

  it('strictly hides [TODO: ...] contacts in production while allowing dev preview & validates persona schema via Zod', () => {
    expect(resolveEmailContact('[TODO: user@example.org]', false)).toBe('');
    expect(resolveEmailContact('[TODO: user@real-domain.org]', true)).toBe('user@real-domain.org');
    expect(resolveEmailContact('user@real-domain.org', false)).toBe('user@real-domain.org');

    expect(resolveUrlContact('[TODO: https://github.com/demo]', false)).toBe('');
    expect(resolveUrlContact('[TODO: https://github.com/demo]', true)).toBe(
      'https://github.com/demo',
    );

    const encoded = encodeEmailParts('alice@lab.org');
    expect(
      assembleEmailContact({ ...encoded, github: '', cvPdf: '' }),
    ).toBe('alice@lab.org');

    // Missing required fields in persona YAML must throw at build time
    expect(() => parsePersonaYaml('meta:\n  project_name: broken\n')).toThrow();
  });

  it('keeps .raw_private/ and secret env files excluded in .gitignore', () => {
    const gitignorePath = path.join(ROOT_DIR, '.gitignore');
    const content = fs.readFileSync(gitignorePath, 'utf-8');

    expect(content).toMatch(/\.raw_private/);
    expect(content).toMatch(/\.env/);
  });

  it('enforces ThemePalette usage with zero hardcoded hex/rgba colors inside scene plugins', () => {
    const scenesDir = path.join(SRC_DIR, 'engine', 'scenes');
    const sceneFiles = walkFiles(scenesDir);
    expect(sceneFiles.length).toBeGreaterThanOrEqual(5);

    const violations: string[] = [];
    for (const filePath of sceneFiles) {
      const content = fs.readFileSync(filePath, 'utf-8');
      const rel = path.relative(ROOT_DIR, filePath);

      // Ignore transparent gradient end-stop 'rgba(0,0,0,0)' and `rgba(${palette.scrimRgb}, ...)`
      const cleaned = content
        .replace(/rgba\(\s*0\s*,\s*0\s*,\s*0\s*,\s*0\s*\)/g, '')
        .replace(/rgba\(\$\{palette\.scrimRgb\}[^)]*\)/g, '');

      const hexMatch = cleaned.match(/#[0-9a-fA-F]{3,8}\b/);
      if (hexMatch) {
        violations.push(`${rel}: hardcoded hex color ${hexMatch[0]}`);
      }
      const rgbaMatch = cleaned.match(/rgba?\(\s*\d+/i);
      if (rgbaMatch) {
        violations.push(`${rel}: hardcoded rgb/rgba color ${rgbaMatch[0]}`);
      }
    }

    expect(violations).toEqual([]);
  });
});
