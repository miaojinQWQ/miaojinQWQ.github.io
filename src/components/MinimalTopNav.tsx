import { useEffect, useState } from 'react';
import { Check, Mail, Menu, Moon, Sun } from 'lucide-react';
import { ENABLE_AETHER_MODE } from '../config/features';
import { copyToClipboard } from '../lib/clipboard';
import { getDictionary } from '../lib/i18n';
import {
  getActiveNavSection,
  navigateToSection,
  navigateToY,
  subscribeActiveNavSection,
} from '../lib/navigation';
import {
  openCommandPalette,
  setLang,
  setMode,
  toggleOrderTheme,
  useSiteState,
} from '../lib/site-state';
import type { OrderContacts } from '../lib/todo-utils';

interface MinimalTopNavProps {
  contacts?: OrderContacts;
  showNotesLink?: boolean;
  currentPath?: string;
}

function GithubGlyph() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="14"
      height="14"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844a9.59 9.59 0 0 1 2.504.337c1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0 0 22 12.017C22 6.484 17.522 2 12 2Z" />
    </svg>
  );
}

export default function MinimalTopNav({
  contacts,
  showNotesLink = false,
  currentPath = '/',
}: MinimalTopNavProps) {
  const { mode, resolvedOrderTheme, lang } = useSiteState();
  const t = getDictionary(lang).topNav;
  const isOrder = !ENABLE_AETHER_MODE || mode === 'order';
  const isDark = resolvedOrderTheme === 'dark';
  const isNotesRoute = currentPath.startsWith('/notes');
  const [copied, setCopied] = useState(false);
  // Start null on SSR & initial hydration pass for zero hydration mismatch; sync in effect
  const [activeNavId, setActiveNavId] = useState<string | null>(null);

  // Discrete section subscription only (fires solely on crossing between the 5 top-level sections)
  useEffect(() => {
    setActiveNavId(getActiveNavSection());
    return subscribeActiveNavSection((nextId) => {
      setActiveNavId(nextId);
    });
  }, []);

  const scrollToId = (id: string) => {
    navigateToSection(id, { fallbackMode: isOrder ? 'order' : 'aether' });
  };

  const handleBrandClick = () => {
    if (typeof window !== 'undefined' && window.location.pathname !== '/') {
      window.location.href = '/';
      return;
    }
    navigateToY(0);
  };

  const handleCopyEmail = async () => {
    if (!contacts?.email) return;
    const ok = await copyToClipboard(contacts.email);
    if (!ok) return;
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  const navLinks = isOrder ? t.orderLinks : t.aetherLinks;
  const brandLabel = isOrder ? (lang === 'zh' ? '邓成淦' : 'Chenggan Deng') : '淼金QWQ';

  return (
    <header className="minimal-topnav fixed inset-x-0 top-0 z-40 h-12 w-full">
      <nav
        aria-label="Primary navigation"
        className="mx-auto flex h-full max-w-[1440px] items-center justify-between gap-3 px-4 sm:px-8"
      >
        {/* Left: Minimal Wordmark */}
        <button
          type="button"
          onClick={handleBrandClick}
          className="cursor-pointer whitespace-nowrap text-[13px] font-medium tracking-[-0.01em] transition-opacity hover:opacity-75"
          style={{ color: 'var(--text-primary)' }}
        >
          {brandLabel}
        </button>

        {/* Center: Clean Section Anchor Links (Desktop & Tablet >= 768px) */}
        <div className="hidden items-center gap-6 md:flex lg:gap-7">
          {navLinks.map((item) => {
            const isActive = isOrder && !isNotesRoute && activeNavId === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => scrollToId(item.id)}
                className="cursor-pointer whitespace-nowrap text-[11.5px] tracking-[0.02em] transition-[color,opacity] hover:opacity-100"
                style={{
                  color: isActive ? 'var(--text-primary)' : 'var(--text-secondary)',
                  opacity: isActive ? 1 : 0.78,
                }}
              >
                {item.label}
              </button>
            );
          })}

          {isOrder && showNotesLink && (
            <a
              href="/notes"
              className="whitespace-nowrap text-[11.5px] tracking-[0.02em] transition-[color,opacity] hover:opacity-100"
              style={{
                color: isNotesRoute ? 'var(--accent)' : 'var(--text-secondary)',
                opacity: isNotesRoute ? 1 : 0.78,
              }}
            >
              {t.notesLabel}
            </a>
          )}
        </div>

        {/* Right: Restrained Profile Links + Utilities (+ Mobile Directory Trigger) */}
        <div className="flex shrink-0 items-center gap-3.5 sm:gap-4">
          {isOrder && contacts?.github && (
            <a
              href={contacts.github}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={t.githubAria}
              title={t.githubAria}
              className="inline-flex items-center transition-opacity hover:opacity-100"
              style={{ color: 'var(--text-secondary)', opacity: 0.82 }}
            >
              <GithubGlyph />
            </a>
          )}

          {isOrder && contacts?.email && (
            <button
              type="button"
              onClick={() => void handleCopyEmail()}
              aria-label={copied ? t.emailCopiedToast : t.emailCopyAria}
              title={copied ? t.emailCopiedToast : contacts.email}
              className="inline-flex cursor-pointer items-center transition-opacity hover:opacity-100"
              style={{
                color: copied ? 'var(--accent)' : 'var(--text-secondary)',
                opacity: copied ? 1 : 0.82,
              }}
            >
              {copied ? (
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Mail className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>
          )}

          {isOrder && (
            <button
              type="button"
              aria-label={isDark ? t.toggleToLightAria : t.toggleToDarkAria}
              onClick={(e) => toggleOrderTheme({ x: e.clientX, y: e.clientY })}
              className="inline-flex cursor-pointer items-center transition-opacity hover:opacity-100"
              style={{ color: 'var(--text-secondary)', opacity: 0.85 }}
            >
              {isDark ? (
                <Sun className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Moon className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>
          )}

          <button
            type="button"
            aria-label={t.langAria}
            onClick={() => setLang(lang === 'zh' ? 'en' : 'zh')}
            className="cursor-pointer font-mono text-[11px] tracking-[0.04em] whitespace-nowrap transition-opacity hover:opacity-100"
            style={{ color: 'var(--text-secondary)', opacity: 0.85 }}
          >
            <span className={lang === 'zh' ? 'font-semibold opacity-100' : 'opacity-50'}>中</span>
            <span className="mx-0.5 opacity-35">/</span>
            <span className={lang === 'en' ? 'font-semibold opacity-100' : 'opacity-50'}>EN</span>
          </button>

          <button
            type="button"
            aria-label={t.mobileMenuAria}
            onClick={() => openCommandPalette()}
            className="inline-flex cursor-pointer items-center transition-opacity hover:opacity-100 md:hidden"
            style={{ color: 'var(--text-secondary)', opacity: 0.85 }}
          >
            <Menu className="h-4 w-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            aria-label={t.cmdAria}
            onClick={() => openCommandPalette()}
            className="hidden cursor-pointer font-mono text-[11px] tracking-[0.04em] whitespace-nowrap transition-opacity hover:opacity-100 lg:inline-flex"
            style={{ color: 'var(--text-secondary)', opacity: 0.78 }}
          >
            ⌘K
          </button>

          {/* Ceremonial Breathing Light Orb Phase Trigger (gated by ENABLE_AETHER_MODE) */}
          {ENABLE_AETHER_MODE && (
            <button
              type="button"
              aria-label={isOrder ? t.enterAetherAria : t.enterOrderAria}
              onClick={(e) => setMode(isOrder ? 'aether' : 'order', { x: e.clientX, y: e.clientY })}
              className="group inline-flex cursor-pointer items-center gap-2 whitespace-nowrap font-mono text-[11px] font-medium tracking-[0.12em] uppercase transition-opacity hover:opacity-100"
              style={{ color: 'var(--text-primary)' }}
            >
              <span className="phase-orb" aria-hidden="true">
                <span className="phase-orb-halo" />
                <span className="phase-orb-core" />
              </span>
              <span>{isOrder ? t.enterAether : t.enterOrder}</span>
            </button>
          )}
        </div>
      </nav>
    </header>
  );
}
