import { ArrowLeft } from 'lucide-react';
import { useSiteState } from '../lib/site-state';

export default function NotFoundView() {
  const { lang } = useSiteState();
  const isEn = lang === 'en';

  return (
    <main className="relative isolate flex min-h-svh flex-col items-center justify-center px-6 py-24 text-center md:min-h-dvh">
      <p
        className="font-mono text-[11px] tracking-[0.2em] uppercase"
        style={{ color: 'var(--accent)' }}
      >
        404 · NOT FOUND
      </p>

      <h1
        className="mt-5 text-[clamp(2rem,5vw,3.6rem)] font-semibold leading-[1.1] tracking-[-0.035em] text-balance"
        style={{ color: 'var(--text-primary)' }}
      >
        {isEn ? 'This page does not exist.' : '未找到该页面。'}
      </h1>

      <p
        className="mt-4 max-w-md text-sm leading-[1.75] sm:text-[15px]"
        style={{ color: 'var(--text-secondary)' }}
      >
        {isEn
          ? 'The address may have been moved or removed. Return to the main portfolio to explore electrochemistry, HPC workflows, and hardware engineering.'
          : '你访问的链接可能已迁移或失效。请返回主页浏览科研计算、多智能体超算工程与个人档案。'}
      </p>

      <a
        href="/"
        className="editorial-link mt-10 font-mono text-xs font-medium tracking-[0.1em] uppercase"
        style={{ color: 'var(--text-primary)' }}
      >
        <ArrowLeft className="h-3.5 w-3.5 opacity-75" aria-hidden="true" />
        <span>{isEn ? 'Back to Home' : '返回首页'}</span>
      </a>
    </main>
  );
}
