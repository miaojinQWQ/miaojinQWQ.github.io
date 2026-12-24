import { useEffect, useState, type MouseEvent } from 'react';
import { Check, Mail, Menu, Moon, Sun } from 'lucide-react';
import { ENABLE_AETHER_MODE } from '../config/features';
import { copyToClipboard } from '../lib/clipboard';
import { getDictionary } from '../lib/i18n';
import { announceStatus } from '../lib/live-announcer';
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
import { assembleEmailContact, type OrderContacts } from '../lib/todo-utils';
import { useClientEmail } from '../lib/use-client-email';

interface MinimalTopNavProps {
  contacts?: OrderContacts;
  showNotesLink?: boolean;
  currentPath?: string;
}

function GithubGlyph() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-4 w-4 min-[1920px]:h-[18px] min-[1920px]:w-[18px]"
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
  const { hasEmail, email: clientEmail } = useClientEmail(contacts);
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

  const isPlainClick = (e: MouseEvent<HTMLAnchorElement>): boolean =>
    e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;

  const handleSectionLinkClick = (e: MouseEvent<HTMLAnchorElement>, id: string) => {
    if (!isPlainClick(e)) return;
    if (typeof window !== 'undefined' && window.location.pathname === '/') {
      e.preventDefault();
      navigateToSection(id, { fallbackMode: isOrder ? 'order' : 'aether' });
    }
  };

  const handleBrandClick = (e: MouseEvent<HTMLAnchorElement>) => {
    if (!isPlainClick(e)) return;
    if (typeof window !== 'undefined' && window.location.pathname === '/') {
      e.preventDefault();
      navigateToY(0);
    }
  };

  const handleCopyEmail = async () => {
    const targetEmail = clientEmail || assembleEmailContact(contacts);
    if (!targetEmail) return;
    const ok = await copyToClipboard(targetEmail);
    if (!ok) return;
    setCopied(true);
    announceStatus(t.emailCopiedToast);
    window.setTimeout(() => setCopied(false), 2000);
  };

  const navLinks = isOrder ? t.orderLinks : t.aetherLinks;
  const brandLabel = isOrder ? (lang === 'zh' ? '邓成淦' : 'Chenggan Deng') : 'AETHER';

  return (
    <header className="minimal-topnav fixed inset-x-0 top-0 z-40 h-[var(--nav-height)] w-full">
      <nav
        aria-label={t.navAria}
        className="container-wide flex h-full items-center justify-between gap-4 px-5 sm:px-8 lg:px-12"
      >
        {/* Left: Minimal Wordmark */}
        <a
          href="/"
          onClick={handleBrandClick}
          className="whitespace-nowrap text-[15px] font-medium tracking-[-0.01em] transition-colors hover:text-[var(--accent)] lg:text-[16px] min-[1920px]:text-[17px]"
          style={{ color: 'var(--text-primary)' }}
        >
          {brandLabel}
        </a>

        {/* Center: Clean Semantic Section Anchor Links (Desktop & Tablet >= 768px) */}
        <div className="hidden items-center gap-6 md:flex lg:gap-8 min-[1920px]:gap-10">
          {navLinks.map((item) => {
            const isActive = isOrder && !isNotesRoute && activeNavId === item.id;
            return (
              <a
                key={item.id}
                href={`/#${item.id}`}
                aria-current={isActive ? 'location' : undefined}
                onClick={(e) => handleSectionLinkClick(e, item.id)}
                className="whitespace-nowrap text-[14px] tracking-[0.02em] transition-colors hover:text-[var(--text-primary)] xl:text-[14.5px] min-[1920px]:text-[15.5px]"
                style={{
                  color: isActive ? 'var(--text-primary)' : 'var(--text-secondary)',
                }}
              >
                {item.label}
              </a>
            );
          })}

          {isOrder && showNotesLink && (
            <a
              href="/notes"
              aria-current={isNotesRoute ? 'page' : undefined}
              className="whitespace-nowrap text-[14px] tracking-[0.02em] transition-colors hover:text-[var(--text-primary)] xl:text-[14.5px] min-[1920px]:text-[15.5px]"
              style={{
                color: isNotesRoute ? 'var(--accent)' : 'var(--text-secondary)',
              }}
            >
              {t.notesLabel}
            </a>
          )}
        </div>

        {/* Right: Restrained Profile Links + Utilities (+ Mobile Directory Trigger) */}
        <div className="flex shrink-0 items-center gap-3.5 sm:gap-4 min-[1920px]:gap-5">
          {isOrder && contacts?.github && (
            <a
              href={contacts.github}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={t.githubAria}
              title={t.githubAria}
              className="inline-flex items-center transition-colors hover:text-[var(--text-primary)]"
              style={{ color: 'var(--text-secondary)' }}
            >
              <GithubGlyph />
            </a>
          )}

          {isOrder && hasEmail && (
            <button
              type="button"
              onClick={() => void handleCopyEmail()}
              aria-label={copied ? t.emailCopiedToast : t.emailCopyAria}
              title={copied ? t.emailCopiedToast : clientEmail || t.emailCopyAria}
              className="inline-flex cursor-pointer items-center transition-colors hover:text-[var(--text-primary)]"
              style={{
                color: copied ? 'var(--accent)' : 'var(--text-secondary)',
              }}
            >
              {copied ? (
                <Check className="h-4 w-4 min-[1920px]:h-[18px] min-[1920px]:w-[18px]" aria-hidden="true" />
              ) : (
                <Mail className="h-4 w-4 min-[1920px]:h-[18px] min-[1920px]:w-[18px]" aria-hidden="true" />
              )}
            </button>
          )}

          {isOrder && (
            <button
              type="button"
              aria-label={isDark ? t.toggleToLightAria : t.toggleToDarkAria}
              onClick={(e) => toggleOrderTheme({ x: e.clientX, y: e.clientY })}
              className="inline-flex cursor-pointer items-center transition-colors hover:text-[var(--text-primary)]"
              style={{ color: 'var(--text-secondary)' }}
            >
              {isDark ? (
                <Sun className="h-4 w-4 min-[1920px]:h-[18px] min-[1920px]:w-[18px]" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4 min-[1920px]:h-[18px] min-[1920px]:w-[18px]" aria-hidden="true" />
              )}
            </button>
          )}

          <button
            type="button"
            aria-label={t.langAria}
            onClick={() => setLang(lang === 'zh' ? 'en' : 'zh')}
            className="cursor-pointer font-mono type-zh-meta tracking-[0.04em] whitespace-nowrap transition-colors"
            style={{ color: 'var(--text-secondary)' }}
          >
            <span
              className={lang === 'zh' ? 'font-semibold' : 'font-normal'}
              style={{ color: lang === 'zh' ? 'var(--text-primary)' : 'var(--text-tertiary)' }}
            >
              中
            </span>
            <span aria-hidden="true" className="mx-0.5" style={{ color: 'var(--text-tertiary)' }}>
              /
            </span>
            <span
              className={lang === 'en' ? 'font-semibold' : 'font-normal'}
              style={{ color: lang === 'en' ? 'var(--text-primary)' : 'var(--text-tertiary)' }}
            >
              EN
            </span>
          </button>

          <button
            type="button"
            aria-label={t.mobileMenuAria}
            onClick={() => openCommandPalette()}
            className="inline-flex cursor-pointer items-center transition-colors hover:text-[var(--text-primary)] md:hidden"
            style={{ color: 'var(--text-secondary)' }}
          >
            <Menu className="h-[18px] w-[18px]" aria-hidden="true" />
          </button>

          <button
            type="button"
            aria-label={t.cmdAria}
            onClick={() => openCommandPalette()}
            className="hidden cursor-pointer font-mono type-zh-meta tracking-[0.04em] whitespace-nowrap transition-colors hover:text-[var(--text-primary)] lg:inline-flex"
            style={{ color: 'var(--text-secondary)' }}
          >
            ⌘K
          </button>

          {/* Ceremonial Breathing Light Orb Phase Trigger (gated by ENABLE_AETHER_MODE) */}
          {ENABLE_AETHER_MODE && (
            <button
              type="button"
              aria-label={isOrder ? t.enterAetherAria : t.enterOrderAria}
              onClick={(e) => setMode(isOrder ? 'aether' : 'order', { x: e.clientX, y: e.clientY })}
              className="group inline-flex cursor-pointer items-center gap-2 whitespace-nowrap font-mono type-zh-meta font-medium tracking-[0.12em] uppercase transition-colors hover:text-[var(--accent)]"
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
