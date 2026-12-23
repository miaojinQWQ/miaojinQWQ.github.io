import { useEffect } from 'react';
import { copyToClipboard } from '../../lib/clipboard';
import { getDictionary } from '../../lib/i18n';
import { useSiteState } from '../../lib/site-state';

/**
 * Progressive enhancement island for MDX reading pages:
 * 1. Injects a clean borderless top bar (language tag + one-click Copy button) onto every Shiki `<pre class="astro-code">`.
 * 2. Updates copy button labels live when toggling zh / en.
 * 3. Provides a lightweight passive scroll fallback for `.reading-progress-line` when `animation-timeline: scroll()` is unsupported.
 */
export default function ProseEnhancer() {
  const { lang } = useSiteState();
  const labels = getDictionary(lang).notes;

  // 1. Mount code block header bars & copy buttons once, then update copy labels when lang changes
  useEffect(() => {
    const blocks = Array.from(
      document.querySelectorAll<HTMLPreElement>('.editorial-prose pre.astro-code'),
    );

    blocks.forEach((pre) => {
      if (pre.parentElement?.classList.contains('code-block-shell')) {
        const existingBtn = pre.parentElement.querySelector<HTMLButtonElement>('.code-copy-btn');
        if (existingBtn && existingBtn.dataset.copied !== 'true') {
          existingBtn.textContent = labels.copyCode;
        }
        return;
      }

      const shell = document.createElement('div');
      shell.className = 'code-block-shell';

      const bar = document.createElement('div');
      bar.className = 'code-block-bar';

      const langSpan = document.createElement('span');
      const rawLang = (pre.dataset.language || 'code').trim();
      langSpan.textContent = rawLang === 'plaintext' ? 'text' : rawLang;

      const copyBtn = document.createElement('button');
      copyBtn.type = 'button';
      copyBtn.className = 'code-copy-btn';
      copyBtn.textContent = labels.copyCode;
      copyBtn.setAttribute('aria-label', `${labels.copyCode} ${rawLang}`);

      let resetTimer = 0;
      copyBtn.addEventListener('click', async () => {
        const codeText = pre.querySelector('code')?.textContent ?? pre.textContent ?? '';
        const ok = await copyToClipboard(codeText);
        if (!ok) return;

        const currentLang = document.documentElement.dataset.lang === 'en' ? 'en' : 'zh';
        const liveDict = getDictionary(currentLang).notes;
        copyBtn.dataset.copied = 'true';
        copyBtn.textContent = liveDict.copiedCode;

        window.clearTimeout(resetTimer);
        resetTimer = window.setTimeout(() => {
          const afterLang = document.documentElement.dataset.lang === 'en' ? 'en' : 'zh';
          copyBtn.dataset.copied = 'false';
          copyBtn.textContent = getDictionary(afterLang).notes.copyCode;
        }, 1800);
      });

      bar.appendChild(langSpan);
      bar.appendChild(copyBtn);

      pre.parentNode?.insertBefore(shell, pre);
      shell.appendChild(bar);
      shell.appendChild(pre);
    });
  }, [labels.copyCode]);

  // 2. Fallback for reading progress line if CSS scroll-driven animation-timeline is unavailable
  useEffect(() => {
    const bar = document.querySelector<HTMLElement>('.reading-progress-line');
    if (!bar) return;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      bar.style.display = 'none';
      return;
    }

    if (typeof CSS !== 'undefined' && CSS.supports('animation-timeline', 'scroll()')) {
      return;
    }

    let rafId = 0;
    const update = () => {
      rafId = 0;
      const scrollable = Math.max(
        1,
        document.documentElement.scrollHeight - window.innerHeight,
      );
      const ratio = Math.max(0, Math.min(1, window.scrollY / scrollable));
      bar.style.transform = `scaleX(${ratio.toFixed(4)})`;
    };

    const schedule = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(update);
    };

    update();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule, { passive: true });

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, []);

  return null;
}
