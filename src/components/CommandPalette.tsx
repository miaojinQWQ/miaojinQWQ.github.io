import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpRight, Check, Search, X } from 'lucide-react';
import { ENABLE_AETHER_MODE } from '../config/features';
import { copyToClipboard } from '../lib/clipboard';
import { getDictionary } from '../lib/i18n';
import { announceStatus } from '../lib/live-announcer';
import { navigateToSection, navigateToY } from '../lib/navigation';
import {
  setLang,
  setMode,
  setThemePreference,
  subscribeCommandPalette,
  toggleMode,
  useSiteState,
} from '../lib/site-state';
import { assembleEmailContact, type OrderContacts } from '../lib/todo-utils';
import { useClientEmail } from '../lib/use-client-email';
import { prefersReducedMotion } from '../lib/view-transition';
import type { SiteMode } from '../lib/types';

interface CommandPaletteProps {
  contacts?: OrderContacts;
  showNotesLink?: boolean;
}

interface CommandItem {
  id: string;
  group: 'mode' | 'theme' | 'lang' | 'jump';
  label: string;
  keywords: string;
  isActive?: boolean;
  run: () => void;
}

let cachedSupportsDisplayTransition: boolean | undefined;

function canTransitionDisplay(): boolean {
  if (cachedSupportsDisplayTransition !== undefined) return cachedSupportsDisplayTransition;
  if (typeof window === 'undefined' || !document.body) return false;
  if (!window.CSS?.supports?.('transition-behavior', 'allow-discrete')) return false;
  const probe = document.createElement('div');
  probe.style.cssText = 'transition: display 1s allow-discrete !important; display: block;';
  document.body.appendChild(probe);
  getComputedStyle(probe).display;
  probe.style.display = 'none';
  cachedSupportsDisplayTransition = getComputedStyle(probe).display === 'block';
  probe.remove();
  return cachedSupportsDisplayTransition;
}

function supportsTopLayerExit(): boolean {
  return Boolean(window.CSS?.supports?.('overlay', 'auto')) && canTransitionDisplay();
}

async function closeDialogWithAnimation(dialog: HTMLDialogElement): Promise<void> {
  if (!dialog.open) return;
  if (!supportsTopLayerExit()) {
    dialog.setAttribute('data-closing', '');
    const animations = dialog.getAnimations({ subtree: true });
    if (animations.length > 0) {
      await Promise.race([
        Promise.allSettled(animations.map((a) => a.finished)),
        new Promise((resolve) => window.setTimeout(resolve, 400)),
      ]);
    }
    if (!dialog.hasAttribute('data-closing')) return;
    dialog.removeAttribute('data-closing');
  }
  dialog.close();
}

export default function CommandPalette({
  contacts,
  showNotesLink = false,
}: CommandPaletteProps) {
  const { mode, themePref, lang } = useSiteState();
  const t = getDictionary(lang).commandPalette;
  const emailCopiedToast = getDictionary(lang).topNav.emailCopiedToast;
  const { hasEmail, email: clientEmail } = useClientEmail(contacts);
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  const openModal = () => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    dialog.removeAttribute('data-closing');
    setQuery('');
    setActiveIndex(0);
    if (!dialog.open) {
      dialog.showModal();
    }
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  const closeModal = () => {
    const dialog = dialogRef.current;
    if (!dialog || !dialog.open) return;
    void closeDialogWithAnimation(dialog);
  };

  const jumpToSection = (sectionId: string, requiredMode: SiteMode) => {
    closeModal();
    if (!ENABLE_AETHER_MODE && requiredMode === 'aether') return;
    const scrollTarget = () => {
      navigateToSection(sectionId, { fallbackMode: requiredMode });
    };

    if (ENABLE_AETHER_MODE && mode !== requiredMode) {
      setMode(requiredMode);
      window.setTimeout(scrollTarget, prefersReducedMotion() ? 40 : 200);
    } else {
      window.setTimeout(scrollTarget, 40);
    }
  };

  const cleanOrderLabel = (raw: string) =>
    ENABLE_AETHER_MODE ? raw : raw.replace(/^ORDER\s*·\s*/i, '');

  const commands: CommandItem[] = useMemo(
    () => [
      ...(ENABLE_AETHER_MODE
        ? [
            {
              id: 'toggle-mode',
              group: 'mode' as const,
              label: t.actions.toggleMode,
              keywords: 'mode phase toggle order aether 模式 相变 切换',
              run: () => {
                closeModal();
                toggleMode();
              },
            },
            {
              id: 'mode-order',
              group: 'mode' as const,
              label: t.actions.toOrder,
              keywords: 'order gallery apple 专业 极简 学术',
              isActive: mode === 'order',
              run: () => {
                closeModal();
                setMode('order');
              },
            },
            {
              id: 'mode-aether',
              group: 'mode' as const,
              label: t.actions.toAether,
              keywords: 'aether twilight cinema shinkai 氛围 黄昏 电影',
              isActive: mode === 'aether',
              run: () => {
                closeModal();
                setMode('aether');
              },
            },
          ]
        : []),
      {
        id: 'theme-light',
        group: 'theme',
        label: t.actions.themeLight,
        keywords: 'light white gallery 浅色 纯白 亮色',
        isActive: (!ENABLE_AETHER_MODE || mode === 'order') && themePref === 'light',
        run: () => {
          closeModal();
          if (ENABLE_AETHER_MODE && mode !== 'order') setMode('order');
          setThemePreference('light');
        },
      },
      {
        id: 'theme-dark',
        group: 'theme',
        label: t.actions.themeDark,
        keywords: 'dark black pure 深色 纯黑 暗色',
        isActive: (!ENABLE_AETHER_MODE || mode === 'order') && themePref === 'dark',
        run: () => {
          closeModal();
          if (ENABLE_AETHER_MODE && mode !== 'order') setMode('order');
          setThemePreference('dark');
        },
      },
      {
        id: 'theme-system',
        group: 'theme',
        label: t.actions.themeSystem,
        keywords: 'system auto default 系统 自动 默认',
        isActive: (!ENABLE_AETHER_MODE || mode === 'order') && themePref === 'system',
        run: () => {
          closeModal();
          if (ENABLE_AETHER_MODE && mode !== 'order') setMode('order');
          setThemePreference('system');
        },
      },
      {
        id: 'lang-zh',
        group: 'lang',
        label: t.actions.langZh,
        keywords: 'zh chinese 中文 简体',
        isActive: lang === 'zh',
        run: () => {
          setLang('zh');
          closeModal();
        },
      },
      {
        id: 'lang-en',
        group: 'lang',
        label: t.actions.langEn,
        keywords: 'en english 英文 英语',
        isActive: lang === 'en',
        run: () => {
          setLang('en');
          closeModal();
        },
      },
      {
        id: 'jump-about',
        group: 'jump',
        label: cleanOrderLabel(t.actions.jumpAbout),
        keywords: 'about profile bio education credentials skills 关于 个人档案 履历 能力',
        run: () => jumpToSection('order-profile', 'order'),
      },
      {
        id: 'jump-ch0',
        group: 'jump',
        label: cleanOrderLabel(t.actions.jumpCh0),
        keywords: '00 hero profile coin cell cr2032 个人名片 扣式电池',
        run: () => jumpToSection('order-hero', 'order'),
      },
      {
        id: 'jump-ch1',
        group: 'jump',
        label: cleanOrderLabel(t.actions.jumpCh1),
        keywords: '01 dft orca cp2k electrochemistry molecular 晶格 分子 能力矩阵',
        run: () => {
          closeModal();
          const go = () => {
            const dft = document.getElementById('order-dft');
            if (!dft) {
              if (window.location.pathname !== '/') {
                window.location.href = '/#order-dft';
              }
              return;
            }
            const vh = window.innerHeight || 1;
            const targetY =
              dft.getBoundingClientRect().top +
              window.scrollY +
              Math.max(0, dft.offsetHeight - vh) * 0.72;
            navigateToY(targetY);
          };
          if (ENABLE_AETHER_MODE && mode !== 'order') {
            setMode('order');
            window.setTimeout(go, prefersReducedMotion() ? 40 : 220);
          } else {
            window.setTimeout(go, 40);
          }
        },
      },
      {
        id: 'jump-ch2',
        group: 'jump',
        label: cleanOrderLabel(t.actions.jumpCh2),
        keywords: '02 ai agent workflow slurm audit 流水线',
        run: () => jumpToSection('order-agent', 'order'),
      },
      {
        id: 'jump-ch3',
        group: 'jump',
        label: cleanOrderLabel(t.actions.jumpCh3),
        keywords: '03 hardware pc gpu cpu exploded 硬件 爆炸',
        run: () => jumpToSection('order-hardware', 'order'),
      },
      {
        id: 'jump-index',
        group: 'jump',
        label: cleanOrderLabel(t.actions.jumpIndex),
        keywords: '04 index projects 目录 索引 项目 案例',
        run: () => jumpToSection('order-index', 'order'),
      },
      {
        id: 'jump-connect',
        group: 'jump',
        label: cleanOrderLabel(t.actions.jumpConnect),
        keywords: '05 connect email github contact 联系 合作 邮箱',
        run: () => jumpToSection('order-connect', 'order'),
      },
      ...(showNotesLink
        ? [
            {
              id: 'jump-notes',
              group: 'jump' as const,
              label: cleanOrderLabel(t.actions.jumpNotes),
              keywords: 'notes blog obsidian mdx katex 笔记 专栏 排坑 文章',
              run: () => {
                closeModal();
                window.location.href = '/notes';
              },
            },
          ]
        : []),
      ...(hasEmail
        ? [
            {
              id: 'action-copy-email',
              group: 'jump' as const,
              label: clientEmail ? `${t.actions.copyEmail} (${clientEmail})` : t.actions.copyEmail,
              keywords: 'copy email mail 邮箱 复制',
              run: () => {
                const targetEmail = clientEmail || assembleEmailContact(contacts);
                if (targetEmail) {
                  void copyToClipboard(targetEmail).then((ok) => {
                    if (ok) announceStatus(emailCopiedToast);
                  });
                }
                closeModal();
              },
            },
          ]
        : []),
      ...(contacts?.github
        ? [
            {
              id: 'action-open-github',
              group: 'jump' as const,
              label: t.actions.openGithub,
              keywords: 'github code repo 代码 仓库',
              run: () => {
                window.open(contacts.github, '_blank', 'noopener,noreferrer');
                closeModal();
              },
            },
          ]
        : []),
      ...(ENABLE_AETHER_MODE
        ? [
            {
              id: 'jump-aether-opening',
              group: 'jump' as const,
              label: t.actions.jumpAetherOpening,
              keywords: 'aether sky twilight music 天空 黄昏 歌单',
              run: () => jumpToSection('aether-opening', 'aether'),
            },
            {
              id: 'jump-aether-filmstrip',
              group: 'jump' as const,
              label: t.actions.jumpAetherFilmstrip,
              keywords: 'filmstrip reviews audio game anime 胶片 长廊 评测 游戏 动画',
              run: () => jumpToSection('aether-filmstrip', 'aether'),
            },
            {
              id: 'jump-aether-manifesto',
              group: 'jump' as const,
              label: t.actions.jumpAetherManifesto,
              keywords: 'manifesto values brand quote 宣言 理念 品牌',
              run: () => jumpToSection('aether-manifesto', 'aether'),
            },
          ]
        : []),
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [t, mode, themePref, lang, showNotesLink, hasEmail, clientEmail],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return commands;
    return commands.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.keywords.toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q),
    );
  }, [commands, query]);

  const grouped = useMemo(() => {
    const order: CommandItem['group'][] = ['mode', 'theme', 'lang', 'jump'];
    return order
      .map((group) => ({
        group,
        label: t.groups[group],
        items: filtered.filter((item) => item.group === group),
      }))
      .filter((entry) => entry.items.length > 0);
  }, [filtered, t.groups]);

  useEffect(() => {
    const unsub = subscribeCommandPalette(openModal);

    const handleGlobalKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        const dialog = dialogRef.current;
        if (dialog?.open) {
          closeModal();
        } else {
          openModal();
        }
      }
    };

    window.addEventListener('keydown', handleGlobalKey);
    return () => {
      unsub();
      window.removeEventListener('keydown', handleGlobalKey);
    };
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleCancel = (event: Event) => {
      event.preventDefault();
      closeModal();
    };

    const handleClose = () => {
      dialog.returnValue = '';
      dialog.removeAttribute('data-closing');
    };

    const outside = (e: PointerEvent) => {
      const rect = dialog.getBoundingClientRect();
      return (
        e.clientX < rect.left ||
        e.clientX > rect.right ||
        e.clientY < rect.top ||
        e.clientY > rect.bottom
      );
    };

    let pressedOutside = false;
    const onPointerDown = (e: PointerEvent) => {
      pressedOutside = outside(e);
    };
    const onPointerUp = (e: PointerEvent) => {
      if (pressedOutside && outside(e)) {
        closeModal();
      }
      pressedOutside = false;
    };

    const needsClosedByFallback = !('closedBy' in HTMLDialogElement.prototype);
    dialog.addEventListener('cancel', handleCancel);
    dialog.addEventListener('close', handleClose);
    if (needsClosedByFallback) {
      dialog.addEventListener('pointerdown', onPointerDown);
      dialog.addEventListener('pointerup', onPointerUp);
    }

    return () => {
      dialog.removeEventListener('cancel', handleCancel);
      dialog.removeEventListener('close', handleClose);
      if (needsClosedByFallback) {
        dialog.removeEventListener('pointerdown', onPointerDown);
        dialog.removeEventListener('pointerup', onPointerUp);
      }
    };
  }, []);

  useEffect(() => {
    if (activeIndex >= filtered.length) {
      setActiveIndex(0);
    }
  }, [filtered.length, activeIndex]);

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (filtered.length === 0 ? 0 : (prev + 1) % filtered.length));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) =>
        filtered.length === 0 ? 0 : (prev - 1 + filtered.length) % filtered.length,
      );
    } else if (e.key === 'Enter' && filtered[activeIndex]) {
      e.preventDefault();
      filtered[activeIndex].run();
    }
  };

  let runningIndex = -1;

  return (
    <dialog
      ref={dialogRef}
      id="command-palette"
      className="cmd-dialog"
      aria-labelledby="cmd-palette-title"
      {...({ closedby: 'any' } as Record<string, string>)}
    >
      <div className="flex max-h-[min(74dvh,580px)] flex-col">
        <h1 id="cmd-palette-title" className="sr-only">
          {t.title}
        </h1>

        <div
          className="flex items-center gap-3 px-6 py-4"
          style={{ borderBottom: '1px solid var(--hairline)' }}
        >
          <Search
            className="h-4 w-4 shrink-0 opacity-50"
            style={{ color: 'var(--text-primary)' }}
            aria-hidden="true"
          />
          <input
            ref={inputRef}
            type="search"
            autoFocus
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={handleInputKeyDown}
            placeholder={ENABLE_AETHER_MODE ? t.placeholder : t.placeholderOrderOnly}
            aria-label={ENABLE_AETHER_MODE ? t.placeholder : t.placeholderOrderOnly}
            className="w-full bg-transparent text-sm outline-none placeholder:opacity-50"
            style={{ color: 'var(--text-primary)' }}
          />
          <button
            type="button"
            onClick={closeModal}
            aria-label={t.closeAria}
            className="inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center opacity-60 transition-opacity hover:opacity-100"
            style={{ color: 'var(--text-primary)' }}
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-3">
          {grouped.length === 0 ? (
            <p className="py-12 text-center text-sm" style={{ color: 'var(--text-tertiary)' }}>
              {t.emptyText}
            </p>
          ) : (
            grouped.map((section) => (
              <div key={section.group} className="mb-4 last:mb-0">
                <div
                  className="px-3 pb-1.5 font-mono type-zh-meta tracking-[0.12em] uppercase"
                  style={{ color: 'var(--text-tertiary)' }}
                >
                  {section.label}
                </div>
                <ul>
                  {section.items.map((item) => {
                    runningIndex += 1;
                    const idx = runningIndex;
                    const selected = idx === activeIndex;
                    return (
                      <li key={item.id}>
                        <button
                          type="button"
                          onMouseEnter={() => setActiveIndex(idx)}
                          onClick={item.run}
                          className="flex w-full cursor-pointer items-center justify-between gap-3 px-3 py-2.5 text-left text-sm transition-colors"
                          style={{
                            color: selected ? 'var(--text-primary)' : 'var(--text-secondary)',
                            background: selected
                              ? 'color-mix(in srgb, var(--text-primary) 7%, transparent)'
                              : 'transparent',
                            borderRadius: '8px',
                          }}
                        >
                          <span className="flex min-w-0 items-center gap-2.5">
                            {item.group === 'jump' && (
                              <ArrowUpRight className="h-3.5 w-3.5 shrink-0 opacity-45" aria-hidden="true" />
                            )}
                            <span className="truncate">{item.label}</span>
                          </span>
                          {item.isActive && (
                            <span
                              className="inline-flex shrink-0 items-center gap-1 font-mono type-zh-meta tracking-[0.04em]"
                              style={{ color: 'var(--accent)' }}
                            >
                              <Check className="h-3.5 w-3.5" aria-hidden="true" />
                              {t.activeTag}
                            </span>
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))
          )}
        </div>

        <div
          className="flex items-center justify-between px-6 py-3 font-mono type-zh-meta"
          style={{
            borderTop: '1px solid var(--hairline)',
            color: 'var(--text-tertiary)',
          }}
        >
          <span>{t.footerHint}</span>
          <span className="hidden sm:inline">⌘K / Ctrl+K</span>
        </div>
      </div>
    </dialog>
  );
}
