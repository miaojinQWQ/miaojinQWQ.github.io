const TODO_PATTERN = /^\s*\[TODO:/i;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const HTTP_URL_PATTERN = /^https?:\/\/[^\s]+$/i;

export interface OrderContacts {
  email: string;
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

export function resolveEmailContact(raw: string | undefined): string {
  if (!raw) return '';
  const candidate = isTodoValue(raw) ? extractTodoHint(raw) : raw.trim();
  if (!candidate) return '';
  if (/example\.com|your\.email|或留空/i.test(candidate)) return '';
  return EMAIL_PATTERN.test(candidate) ? candidate : '';
}

export function resolveUrlContact(raw: string | undefined): string {
  if (!raw) return '';
  const candidate = isTodoValue(raw) ? extractTodoHint(raw) : raw.trim();
  if (!candidate) return '';
  if (/your-username|或留空/i.test(candidate)) return '';
  return HTTP_URL_PATTERN.test(candidate) ? candidate : '';
}

export function resolveCvContact(raw: string | undefined): string {
  if (!raw || isTodoValue(raw)) return '';
  const candidate = raw.trim();
  if (!candidate || /或留空/i.test(candidate)) return '';
  return candidate;
}
