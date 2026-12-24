const TODO_PATTERN = /^\s*\[TODO:/i;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const HTTP_URL_PATTERN = /^https?:\/\/[^\s]+$/i;

export interface OrderContacts {
  /**
   * Split char-code arrays for the local and domain parts of the email address.
   * Never serialized as plaintext in SSR HTML; assembled exclusively client-side.
   */
  emailUserCodes: number[];
  emailDomainCodes: number[];
  github: string;
  cvPdf: string;
}

export function isTodoValue(value: string | undefined | null): boolean {
  if (!value) return true;
  return TODO_PATTERN.test(value);
}

export function extractTodoHint(value: string): string {
  return value.replace(/^\s*\[TODO:\s*/i, '').replace(/\]\s*$/, '').trim();
}

export function filterRealItems(items: string[]): { real: string[]; todos: string[] } {
  const real: string[] = [];
  const todos: string[] = [];

  for (const item of items) {
    if (isTodoValue(item)) {
      todos.push(extractTodoHint(item));
    } else if (item.trim().length > 0) {
      real.push(item.trim());
    }
  }

  return { real, todos };
}

/**
 * Resolve an email contact safely:
 * - In production (`isDev = false`), any `[TODO: ...]` value is strictly hidden (`''`).
 * - In development (`isDev = true`), valid emails wrapped in `[TODO: ...]` may be unwrapped for preview.
 */
export function resolveEmailContact(raw: string | undefined, isDev = false): string {
  if (!raw) return '';
  if (isTodoValue(raw)) {
    if (!isDev) return '';
    const hint = extractTodoHint(raw);
    if (!hint || /example\.com|your\.email|或留空/i.test(hint)) return '';
    return EMAIL_PATTERN.test(hint) ? hint : '';
  }
  const candidate = raw.trim();
  if (!candidate || /example\.com|your\.email|或留空/i.test(candidate)) return '';
  return EMAIL_PATTERN.test(candidate) ? candidate : '';
}

/**
 * Resolve a URL contact safely:
 * - In production (`isDev = false`), any `[TODO: ...]` value is strictly hidden (`''`).
 * - In development (`isDev = true`), valid HTTP(S) URLs wrapped in `[TODO: ...]` may be unwrapped.
 */
export function resolveUrlContact(raw: string | undefined, isDev = false): string {
  if (!raw) return '';
  if (isTodoValue(raw)) {
    if (!isDev) return '';
    const hint = extractTodoHint(raw);
    if (!hint || /your-username|或留空/i.test(hint)) return '';
    return HTTP_URL_PATTERN.test(hint) ? hint : '';
  }
  const candidate = raw.trim();
  if (!candidate || /your-username|或留空/i.test(candidate)) return '';
  return HTTP_URL_PATTERN.test(candidate) ? candidate : '';
}

export function resolveCvContact(raw: string | undefined): string {
  if (!raw || isTodoValue(raw)) return '';
  const candidate = raw.trim();
  if (!candidate || /或留空/i.test(candidate)) return '';
  return candidate;
}

export function encodeEmailParts(email: string): {
  emailUserCodes: number[];
  emailDomainCodes: number[];
} {
  if (!email || !EMAIL_PATTERN.test(email)) {
    return { emailUserCodes: [], emailDomainCodes: [] };
  }
  const atIndex = email.indexOf('@');
  const user = email.slice(0, atIndex);
  const domain = email.slice(atIndex + 1);
  return {
    emailUserCodes: Array.from(user, (ch) => ch.charCodeAt(0)),
    emailDomainCodes: Array.from(domain, (ch) => ch.charCodeAt(0)),
  };
}

export function hasEmailContact(contacts?: OrderContacts | null): boolean {
  return Boolean(
    contacts &&
      contacts.emailUserCodes.length > 0 &&
      contacts.emailDomainCodes.length > 0,
  );
}

export function assembleEmailContact(contacts?: OrderContacts | null): string {
  if (!hasEmailContact(contacts) || !contacts) return '';
  const user = String.fromCharCode(...contacts.emailUserCodes);
  const domain = String.fromCharCode(...contacts.emailDomainCodes);
  return `${user}@${domain}`;
}
