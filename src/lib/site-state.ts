import { useSyncExternalStore } from 'react';
import { ENABLE_AETHER_MODE } from '../config/features';
import type {
  OrderTheme,
  SiteLang,
  SiteMode,
  SiteStateSnapshot,
  ThemePreference,
  TransitionOrigin,
} from './types';
import { runRadialTransition } from './view-transition';

export const STORAGE_KEYS = {
  mode: 'pt:mode',
  theme: 'pt:theme',
  lang: 'pt:lang',
} as const;

const SERVER_SNAPSHOT: SiteStateSnapshot = Object.freeze({
  mode: 'order',
  themePref: 'system',
  resolvedOrderTheme: 'light',
  lang: 'zh',
});

let clientSnapshot: SiteStateSnapshot = SERVER_SNAPSHOT;
let initialized = false;
const listeners = new Set<() => void>();
const commandListeners = new Set<() => void>();

function safeGetStorage(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSetStorage(key: string, value: string | null): void {
  try {
    if (value === null) {
      window.localStorage.removeItem(key);
    } else {
      window.localStorage.setItem(key, value);
    }
  } catch {
    // Ignore storage errors (e.g. private browsing restrictions).
  }
}

function getSystemScheme(): OrderTheme {
  if (typeof window === 'undefined') return 'light';
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function resolveTheme(pref: ThemePreference): OrderTheme {
  return pref === 'system' ? getSystemScheme() : pref;
}

function parseMode(raw: string | null | undefined): SiteMode | null {
  return raw === 'order' || raw === 'aether' ? raw : null;
}

function parseThemePref(raw: string | null | undefined): ThemePreference | null {
  return raw === 'light' || raw === 'dark' || raw === 'system' ? raw : null;
}

function parseLang(raw: string | null | undefined): SiteLang | null {
  return raw === 'zh' || raw === 'en' ? raw : null;
}

function syncDom(snapshot: SiteStateSnapshot): void {
  if (typeof document === 'undefined') return;
  const effectiveMode: SiteMode = ENABLE_AETHER_MODE ? snapshot.mode : 'order';
  const root = document.documentElement;
  root.dataset.mode = effectiveMode;
  root.dataset.theme = snapshot.resolvedOrderTheme;
  root.dataset.themePref = snapshot.themePref;
  root.dataset.lang = snapshot.lang;
  root.lang = snapshot.lang === 'en' ? 'en' : 'zh-CN';

  const colorSchemeMeta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');
  if (colorSchemeMeta) {
    if (effectiveMode === 'aether') {
      colorSchemeMeta.content = 'dark';
    } else {
      colorSchemeMeta.content =
        snapshot.themePref === 'system' ? 'light dark' : snapshot.themePref;
    }
  }

  const themeColorMeta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (themeColorMeta) {
    themeColorMeta.content =
      effectiveMode === 'aether'
        ? '#060919'
        : snapshot.resolvedOrderTheme === 'dark'
          ? '#000000'
          : '#FFFFFF';
  }

  const skipLink = document.getElementById('skip-to-main');
  if (skipLink) {
    skipLink.textContent = snapshot.lang === 'en' ? 'Skip to main content' : '跳至正文内容';
  }

  const pageType = root.dataset.page;
  if (pageType === 'home') {
    document.title =
      snapshot.lang === 'en' ? 'Chenggan Deng | 邓成淦' : '邓成淦 | Chenggan Deng';
  } else if (pageType === '404') {
    document.title =
      snapshot.lang === 'en'
        ? '404 · Chenggan Deng | 邓成淦'
        : '404 · 邓成淦 | Chenggan Deng';
  }
}

function readSnapshotFromEnvironment(): SiteStateSnapshot {
  if (typeof document === 'undefined') return SERVER_SNAPSHOT;
  const root = document.documentElement;
  const params = new URLSearchParams(window.location.search);

  let mode: SiteMode = 'order';
  if (ENABLE_AETHER_MODE) {
    mode =
      parseMode(root.dataset.mode) ??
      parseMode(params.get('mode')) ??
      parseMode(safeGetStorage(STORAGE_KEYS.mode)) ??
      'order';
  } else {
    safeSetStorage(STORAGE_KEYS.mode, 'order');
  }

  const storedTheme = parseThemePref(safeGetStorage(STORAGE_KEYS.theme));
  const themePref =
    parseThemePref(root.dataset.themePref) ??
    (storedTheme === 'light' || storedTheme === 'dark' ? storedTheme : 'system');

  const resolvedOrderTheme = resolveTheme(themePref);

  const lang =
    parseLang(root.dataset.lang) ??
    parseLang(params.get('lang')) ??
    parseLang(safeGetStorage(STORAGE_KEYS.lang)) ??
    'zh';

  return { mode, themePref, resolvedOrderTheme, lang };
}

function emit(): void {
  for (const listener of listeners) {
    listener();
  }
}

function updateSnapshot(next: SiteStateSnapshot): void {
  if (
    clientSnapshot.mode === next.mode &&
    clientSnapshot.themePref === next.themePref &&
    clientSnapshot.resolvedOrderTheme === next.resolvedOrderTheme &&
    clientSnapshot.lang === next.lang
  ) {
    syncDom(next);
    return;
  }
  clientSnapshot = next;
  syncDom(next);
  emit();
}

function ensureInitialized(): void {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;
  clientSnapshot = readSnapshotFromEnvironment();
  syncDom(clientSnapshot);

  const mql = window.matchMedia('(prefers-color-scheme: dark)');
  mql.addEventListener('change', () => {
    if (clientSnapshot.themePref === 'system') {
      updateSnapshot({
        ...clientSnapshot,
        resolvedOrderTheme: mql.matches ? 'dark' : 'light',
      });
    }
  });

  window.addEventListener('storage', (event) => {
    if (
      event.key !== STORAGE_KEYS.mode &&
      event.key !== STORAGE_KEYS.theme &&
      event.key !== STORAGE_KEYS.lang &&
      event.key !== null
    ) {
      return;
    }

    const mode: SiteMode = ENABLE_AETHER_MODE
      ? (parseMode(safeGetStorage(STORAGE_KEYS.mode)) ?? 'order')
      : 'order';
    if (!ENABLE_AETHER_MODE) {
      safeSetStorage(STORAGE_KEYS.mode, 'order');
    }
    const rawTheme = parseThemePref(safeGetStorage(STORAGE_KEYS.theme));
    const themePref: ThemePreference =
      rawTheme === 'light' || rawTheme === 'dark' ? rawTheme : 'system';
    const lang = parseLang(safeGetStorage(STORAGE_KEYS.lang)) ?? 'zh';

    updateSnapshot({
      mode,
      themePref,
      resolvedOrderTheme: resolveTheme(themePref),
      lang,
    });
  });
}

function subscribe(listener: () => void): () => void {
  ensureInitialized();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getClientSnapshot(): SiteStateSnapshot {
  ensureInitialized();
  return clientSnapshot;
}

function getServerSnapshot(): SiteStateSnapshot {
  return SERVER_SNAPSHOT;
}

export function useSiteState(): SiteStateSnapshot {
  return useSyncExternalStore(subscribe, getClientSnapshot, getServerSnapshot);
}

function syncUrlModeParam(mode: SiteMode): void {
  if (typeof window === 'undefined') return;
  const url = new URL(window.location.href);
  if (url.searchParams.has('mode')) {
    url.searchParams.set('mode', mode);
    window.history.replaceState(window.history.state, '', url.toString());
  }
}

export function setMode(nextMode: SiteMode, origin?: TransitionOrigin): void {
  ensureInitialized();
  if (!ENABLE_AETHER_MODE) return;
  if (clientSnapshot.mode === nextMode) return;
  safeSetStorage(STORAGE_KEYS.mode, nextMode);
  syncUrlModeParam(nextMode);
  const next: SiteStateSnapshot = { ...clientSnapshot, mode: nextMode };
  runRadialTransition(() => {
    updateSnapshot(next);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
    }
  }, origin);
}

export function toggleMode(origin?: TransitionOrigin): void {
  ensureInitialized();
  if (!ENABLE_AETHER_MODE) return;
  setMode(clientSnapshot.mode === 'order' ? 'aether' : 'order', origin);
}

export function setThemePreference(pref: ThemePreference, origin?: TransitionOrigin): void {
  ensureInitialized();
  if (pref === 'system') {
    safeSetStorage(STORAGE_KEYS.theme, null);
  } else {
    safeSetStorage(STORAGE_KEYS.theme, pref);
  }
  const next: SiteStateSnapshot = {
    ...clientSnapshot,
    themePref: pref,
    resolvedOrderTheme: resolveTheme(pref),
  };
  runRadialTransition(() => updateSnapshot(next), origin);
}

export function toggleOrderTheme(origin?: TransitionOrigin): void {
  ensureInitialized();
  const target: OrderTheme = clientSnapshot.resolvedOrderTheme === 'dark' ? 'light' : 'dark';
  const systemScheme = getSystemScheme();
  const nextPref: ThemePreference = target === systemScheme ? 'system' : target;
  setThemePreference(nextPref, origin);
}

export function setLang(nextLang: SiteLang): void {
  ensureInitialized();
  if (clientSnapshot.lang === nextLang) return;
  safeSetStorage(STORAGE_KEYS.lang, nextLang);
  updateSnapshot({ ...clientSnapshot, lang: nextLang });
}

export function toggleLang(): void {
  ensureInitialized();
  setLang(clientSnapshot.lang === 'zh' ? 'en' : 'zh');
}

export function openCommandPalette(): void {
  for (const listener of commandListeners) {
    listener();
  }
}

export function subscribeCommandPalette(listener: () => void): () => void {
  commandListeners.add(listener);
  return () => {
    commandListeners.delete(listener);
  };
}
