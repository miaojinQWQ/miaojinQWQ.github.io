import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUpRight, Check, Copy } from 'lucide-react';
import { RelayDirector, renderStaticRelayFrame } from '../../engine/core/RelayDirector';
import { RELAY_SCENE_REGISTRY } from '../../engine/registry';
import { copyToClipboard } from '../../lib/clipboard';
import { getDictionary } from '../../lib/i18n';
import { announceStatus } from '../../lib/live-announcer';
import { notifyActiveNavSection } from '../../lib/navigation';
import { useSiteState } from '../../lib/site-state';
import { assembleEmailContact, type OrderContacts } from '../../lib/todo-utils';
import { useClientEmail } from '../../lib/use-client-email';
import type { PersonaData } from '../../lib/types';

interface OrderUnifiedRelayProps {
  persona: PersonaData;
  contacts: OrderContacts;
}

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReduced(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);
  return reduced;
}

function StaticRelaySnapshot({
  sceneId,
  localProgress,
  isDark,
  lang,
  heightClass = 'h-[340px] sm:h-[420px]',
}: {
  sceneId: string;
  localProgress: number;
  isDark: boolean;
  lang: 'zh' | 'en';
  heightClass?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const draw = () => {
      renderStaticRelayFrame(canvas, RELAY_SCENE_REGISTRY, sceneId, localProgress, isDark, lang);
    };
    draw();
    const ro = new ResizeObserver(draw);
    ro.observe(canvas);
    return () => {
      ro.disconnect();
      canvas.width = 0;
      canvas.height = 0;
    };
  }, [sceneId, localProgress, isDark, lang]);

  return <canvas ref={canvasRef} aria-hidden="true" className={`block w-full ${heightClass}`} />;
}

export default function OrderUnifiedRelay({ persona, contacts }: OrderUnifiedRelayProps) {
  const { mode, resolvedOrderTheme, lang } = useSiteState();
  const isDark = resolvedOrderTheme === 'dark';
  const reducedMotion = usePrefersReducedMotion();
  const { hasEmail, email: clientEmail } = useClientEmail(contacts);

  const dict = getDictionary(lang).order;
  const id = persona.identity.order;
  const tierAgent = persona.mode_order.focus_tiers.find((t) => t.id === 'ai-agent-workflows');
  const tierHw = persona.mode_order.focus_tiers.find((t) => t.id === 'hardware-electronics');

  const [copied, setCopied] = useState(false);

  // Live refs so RelayDirector reads latest React state without restarting rAF
  const stateRef = useRef({ mode, isDark, lang });
  stateRef.current = { mode, isDark, lang };

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const tracksContainerRef = useRef<HTMLDivElement | null>(null);
  const directorRef = useRef<RelayDirector | null>(null);

  // Zero-rerender HUD & 4-stage progress ruler refs managed by RelayDirector & plugins
  const heroCopyRef = useRef<HTMLDivElement | null>(null);
  const dftHeadlineRef = useRef<HTMLDivElement | null>(null);
  const dftAct2Ref = useRef<HTMLDivElement | null>(null);
  const dftMatrixRef = useRef<HTMLDivElement | null>(null);
  const agentHudRef = useRef<HTMLDivElement | null>(null);
  const agentTelemetryRef = useRef<HTMLDivElement | null>(null);
  const telemetryItemRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const telemetryStatusRef = useRef<HTMLSpanElement | null>(null);
  const telemetryDotRef = useRef<HTMLSpanElement | null>(null);
  const hwHudRef = useRef<HTMLDivElement | null>(null);
  const hwCaptionRef = useRef<HTMLParagraphElement | null>(null);
  const rulerRef = useRef<HTMLElement | null>(null);
  const rulerBtnRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const rulerDotRefs = useRef<(HTMLSpanElement | null)[]>([]);

  const handleCopyEmail = async () => {
    const targetEmail = clientEmail || assembleEmailContact(contacts);
    if (!targetEmail) return;
    const ok = await copyToClipboard(targetEmail);
    if (!ok) return;
    setCopied(true);
    announceStatus(dict.hero.copiedLabel);
    window.setTimeout(() => setCopied(false), 2200);
  };

  const jumpToStage = (stageIdx: number) => {
    directorRef.current?.jumpToRulerIndex(stageIdx);
  };

  // Mount plugin-based RelayDirector orchestrator
  useEffect(() => {
    if (reducedMotion) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const director = new RelayDirector({
      canvas,
      plugins: RELAY_SCENE_REGISTRY,
      getSiteState: () => stateRef.current,
      tracksContainer: tracksContainerRef.current,
      reducedMotion: false,
      getHudBindings: () => ({
        heroCopy: heroCopyRef.current,
        dftHeadline: dftHeadlineRef.current,
        dftAct2: dftAct2Ref.current,
        dftMatrix: dftMatrixRef.current,
        agentHud: agentHudRef.current,
        agentTelemetry: agentTelemetryRef.current,
        telemetryItems: telemetryItemRefs.current,
        telemetryStatus: telemetryStatusRef.current,
        telemetryDot: telemetryDotRef.current,
        hwHud: hwHudRef.current,
        hwCaption: hwCaptionRef.current,
        ruler: rulerRef.current,
        rulerButtons: rulerBtnRefs.current,
        rulerDots: rulerDotRefs.current,
      }),
    });

    directorRef.current = director;
    director.start();

    return () => {
      director.dispose();
      if (directorRef.current === director) {
        directorRef.current = null;
      }
    };
  }, [reducedMotion]);

  // Synchronously refresh imperative HUD strings (telemetryStatus, hwCaption) after React commits lang/theme changes
  useLayoutEffect(() => {
    if (reducedMotion) return;
    directorRef.current?.refreshHud();
  }, [lang, isDark, reducedMotion]);

  // Restore top-nav active-section tracking when reducedMotion disables RelayDirector
  useEffect(() => {
    if (!reducedMotion) return;

    const observedIds = [
      'order-hero',
      'order-dft',
      'order-agent',
      'order-hardware',
      'order-profile',
      'order-index',
      'order-connect',
    ];
    const elements = observedIds
      .map((secId) => document.getElementById(secId))
      .filter((el): el is HTMLElement => el !== null);
    if (elements.length === 0) return;

    const mapToNavId = (secId: string): string =>
      secId === 'order-agent' || secId === 'order-hardware' ? 'order-dft' : secId;

    const syncFromScroll = () => {
      const anchorY = window.innerHeight * 0.34;
      let activeId = 'order-hero';
      for (const el of elements) {
        const rect = el.getBoundingClientRect();
        if (rect.top <= anchorY) {
          activeId = mapToNavId(el.id);
        }
      }
      notifyActiveNavSection(activeId);
    };

    const io = new IntersectionObserver(
      () => {
        syncFromScroll();
      },
      {
        rootMargin: '-28% 0px -60% 0px',
        threshold: [0, 0.25, 0.5],
      },
    );
    for (const el of elements) io.observe(el);
    syncFromScroll();

    window.addEventListener('scroll', syncFromScroll, { passive: true });
    return () => {
      io.disconnect();
      window.removeEventListener('scroll', syncFromScroll);
    };
  }, [reducedMotion]);

  // --- REDUCED MOTION STATIC FALLBACK (Zero Scroll Traps!) ---
  if (reducedMotion) {
    return (
      <div className="relative z-10">
        <section
          id="order-hero"
          data-relay-scene="hero-orbit"
          className="container-wide grid min-h-svh grid-cols-1 items-center gap-10 px-6 pt-24 pb-16 sm:px-10 lg:grid-cols-12 lg:px-12"
        >
          <div className="lg:col-span-6">
            <p
              className="font-mono type-zh-meta tracking-[0.12em] uppercase"
              style={{ color: 'var(--text-tertiary)' }}
            >
              {lang === 'zh'
                ? `${id.name_zh} · ${id.name_en} · ${id.affiliation_zh}`
                : `${id.name_en} · ${id.affiliation_en}`}
            </p>
            <h1
              className="mt-5 text-[clamp(2.25rem,1.95rem+1.45vw,4.25rem)] font-semibold leading-[1.1] tracking-[-0.034em] text-balance"
              style={{ color: 'var(--text-primary)' }}
            >
              {dict.hero.manifesto}
            </h1>
            <p
              className="mt-6 max-w-[54ch] type-body"
              style={{ color: 'var(--text-secondary)' }}
            >
              {dict.hero.bio}
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-x-8 gap-y-3 text-[15px] font-medium sm:text-base min-[1920px]:text-lg">
              {contacts.github && (
                <a
                  href={contacts.github}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="editorial-link"
                  style={{ color: 'var(--text-primary)' }}
                >
                  <span>{dict.hero.githubLabel}</span>
                  <ArrowUpRight className="h-4 w-4 min-[1920px]:h-[18px] min-[1920px]:w-[18px]" aria-hidden="true" />
                </a>
              )}
              {hasEmail && (
                <button
                  type="button"
                  onClick={() => void handleCopyEmail()}
                  className="editorial-link cursor-pointer"
                  style={{ color: copied ? 'var(--accent)' : 'var(--text-primary)' }}
                >
                  {copied ? (
                    <Check className="h-4 w-4 min-[1920px]:h-[18px] min-[1920px]:w-[18px]" aria-hidden="true" />
                  ) : (
                    <Copy className="h-4 w-4 min-[1920px]:h-[18px] min-[1920px]:w-[18px]" aria-hidden="true" />
                  )}
                  <span>{copied ? dict.hero.copiedLabel : clientEmail || dict.hero.copyEmailLabel}</span>
                </button>
              )}
            </div>
          </div>
          <div className="lg:col-span-6">
            <StaticRelaySnapshot
              sceneId="coin-cell-dft"
              localProgress={0.2917}
              isDark={isDark}
              lang={lang}
            />
          </div>
        </section>

        <section
          id="order-dft"
          data-relay-scene="coin-cell-dft"
          className="container-content px-6 py-24 sm:px-10 sm:py-32"
          style={{ borderTop: '1px solid var(--hairline)' }}
        >
          <p
            className="font-mono type-mono-micro tracking-[0.16em] uppercase"
            style={{ color: 'var(--accent)' }}
          >
            {dict.oneShot.act4Eyebrow}
          </p>
          <h2
            className="mt-3 text-[clamp(1.875rem,1.45rem+1.4vw,3.6rem)] font-semibold tracking-[-0.03em]"
            style={{ color: 'var(--text-primary)' }}
          >
            {dict.oneShot.act4Title}
          </h2>
          <div className="mt-10 grid grid-cols-1 gap-x-10 gap-y-8 sm:grid-cols-2 lg:grid-cols-3 min-[1920px]:gap-x-12 min-[1920px]:gap-y-10">
            {dict.oneShot.capabilityMatrix.map((item) => (
              <div
                key={item.title}
                className="pt-4"
                style={{ borderTop: '1px solid var(--hairline)' }}
              >
                <div
                  className="font-mono text-[clamp(1.15rem,1.02rem+0.6vw,1.8rem)] font-medium"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {item.title}
                </div>
                <div
                  className="mt-1 font-mono type-zh-meta tracking-[0.06em] uppercase"
                  style={{ color: 'var(--accent)' }}
                >
                  {item.subtitle}
                </div>
                <p
                  className="mt-2 type-body-sm"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  {item.desc}
                </p>
              </div>
            ))}
          </div>
        </section>

        {tierAgent && (
          <section
            id="order-agent"
            data-relay-scene="agent-audit"
            className="container-content px-6 py-24 sm:px-10 sm:py-32"
            style={{ borderTop: '1px solid var(--hairline)' }}
          >
            <p
              className="font-mono type-mono-micro tracking-[0.16em] uppercase"
              style={{ color: 'var(--accent)' }}
            >
              {dict.agentStage.eyebrow}
            </p>
            <h2
              className="mt-3 text-[clamp(1.875rem,1.45rem+1.4vw,3.6rem)] font-semibold tracking-[-0.03em]"
              style={{ color: 'var(--text-primary)' }}
            >
              {lang === 'zh' ? tierAgent.title_zh : tierAgent.title_en}
            </h2>
            <p
              className="mt-4 max-w-4xl type-body"
              style={{ color: 'var(--text-secondary)' }}
            >
              {lang === 'zh' ? tierAgent.summary_zh : tierAgent.summary_en}
            </p>
            <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {dict.agentStage.pillars.map((pillar) => (
                <div
                  key={pillar.en}
                  className="pt-3"
                  style={{ borderTop: '1px solid var(--hairline)' }}
                >
                  <div
                    className="font-mono type-mono-micro font-medium"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    {pillar.en}
                  </div>
                  {pillar.sub && (
                    <div className="mt-1 type-zh-meta" style={{ color: 'var(--text-tertiary)' }}>
                      {pillar.sub}
                    </div>
                  )}
                </div>
              ))}
            </div>
            <div className="mt-8">
              <StaticRelaySnapshot
                sceneId="agent-audit"
                localProgress={0.7949}
                isDark={isDark}
                lang={lang}
              />
            </div>
          </section>
        )}

        {tierHw && (
          <section
            id="order-hardware"
            data-relay-scene="pc-assembly"
            className="container-content px-6 py-24 sm:px-10 sm:py-32"
            style={{ borderTop: '1px solid var(--hairline)' }}
          >
            <p
              className="font-mono type-mono-micro tracking-[0.16em] uppercase"
              style={{ color: 'var(--accent)' }}
            >
              {dict.hardwareStage.eyebrow}
            </p>
            <h2
              className="mt-3 text-[clamp(1.875rem,1.45rem+1.4vw,3.6rem)] font-semibold tracking-[-0.03em]"
              style={{ color: 'var(--text-primary)' }}
            >
              {lang === 'zh' ? tierHw.title_zh : tierHw.title_en}
            </h2>
            <p
              className="mt-4 max-w-3xl type-body"
              style={{ color: 'var(--text-secondary)' }}
            >
              {lang === 'zh' ? tierHw.summary_zh : tierHw.summary_en}
            </p>
            <div className="mt-8">
              <StaticRelaySnapshot
                sceneId="pc-assembly"
                localProgress={0.898}
                isDark={isDark}
                lang={lang}
              />
            </div>
          </section>
        )}
      </div>
    );
  }

  // --- FULL CONTINUOUS PLUGIN-DRIVEN 3D RELAY ENGINE ---
  return (
    <div className="relative">
      {/* Single Persistent Full-Viewport High-DPI 3D Wireframe Canvas (consistent svh height) */}
      <canvas
        ref={canvasRef}
        data-cinema-fade="canvas"
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 h-svh w-full"
      />

      <div ref={tracksContainerRef} data-cinema-fade="tracks" className="relative">
        {/* ==================== 00 HERO: Personal Card (Left 52%) + Open CR2032 Coin Cell (Right 48%) ==================== */}
        <section
          id="order-hero"
          data-relay-scene="hero-orbit"
          className="relative z-10 flex min-h-svh w-full items-start pt-24 pb-6 lg:items-center lg:pt-16 lg:pb-8"
        >
          <div className="container-wide grid grid-cols-1 items-center px-6 sm:px-10 lg:grid-cols-12 lg:px-12">
            <div
              ref={heroCopyRef}
              className="max-w-xl will-change-transform lg:col-span-6 lg:pr-8 2xl:max-w-2xl min-[1920px]:max-w-[46rem]"
            >
              <p
                className="font-mono type-zh-meta tracking-[0.12em] uppercase"
                style={{ color: 'var(--text-tertiary)' }}
              >
                {lang === 'zh'
                  ? `${id.name_zh} · ${id.name_en} · ${id.affiliation_zh}`
                  : `${id.name_en} · ${id.affiliation_en}`}
              </p>

              <h1
                className="mt-5 text-[clamp(2.25rem,1.95rem+1.45vw,4.25rem)] font-semibold leading-[1.1] tracking-[-0.034em] text-balance"
                style={{ color: 'var(--text-primary)' }}
              >
                {dict.hero.manifesto}
              </h1>

              <p
                className="mt-6 max-w-[54ch] type-body"
                style={{ color: 'var(--text-secondary)' }}
              >
                {dict.hero.bio}
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-x-8 gap-y-3 text-[15px] font-medium sm:mt-10 sm:text-base min-[1920px]:text-lg">
                {contacts.github && (
                  <a
                    href={contacts.github}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="editorial-link"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    <span>{dict.hero.githubLabel}</span>
                    <ArrowUpRight className="h-4 w-4 min-[1920px]:h-[18px] min-[1920px]:w-[18px]" aria-hidden="true" />
                  </a>
                )}

                {hasEmail && (
                  <button
                    type="button"
                    onClick={() => void handleCopyEmail()}
                    className="editorial-link cursor-pointer"
                    style={{ color: copied ? 'var(--accent)' : 'var(--text-primary)' }}
                  >
                    {copied ? (
                      <Check className="h-4 w-4 min-[1920px]:h-[18px] min-[1920px]:w-[18px]" aria-hidden="true" />
                    ) : (
                      <Copy className="h-4 w-4 min-[1920px]:h-[18px] min-[1920px]:w-[18px]" aria-hidden="true" />
                    )}
                    <span>{clientEmail || dict.hero.copyEmailLabel}</span>
                    {copied && (
                      <span
                        aria-hidden="true"
                        className="ml-1 font-mono type-zh-meta tracking-[0.04em]"
                        style={{ color: 'var(--accent)' }}
                      >
                        {dict.hero.copiedLabel}
                      </span>
                    )}
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => jumpToStage(1)}
                className="mt-10 hidden cursor-pointer items-center gap-2 font-mono type-zh-meta tracking-[0.12em] uppercase transition-colors hover:text-[var(--text-primary)] lg:inline-flex"
                style={{ color: 'var(--text-tertiary)' }}
              >
                <span>{dict.hero.scrollCue}</span>
                <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>

            {/* Open right half / lower mobile zone reserved strictly for persistent Canvas CR2032 Coin Cell */}
            <div className="h-[35svh] lg:col-span-6 lg:h-0" aria-hidden="true" />
          </div>
        </section>

        {/* ==================== 01 DFT TRACK: Slide-Center -> 5-Layer Explosion -> Dive-In -> 12 Molecules ==================== */}
        <section
          id="order-dft"
          data-relay-scene="coin-cell-dft"
          className="relative z-10 h-[400svh] w-full scroll-mt-16 md:h-[420svh]"
        >
          <div className="pointer-events-none sticky top-0 h-svh w-full overflow-hidden">
            {/* Sub-layer A: Core Headline Re-emergence above Centered Coin Cell */}
            <div
              ref={dftHeadlineRef}
              style={{ opacity: 0 }}
              className="absolute inset-x-0 top-[calc(var(--nav-height)+24px)] flex flex-col items-center px-6 text-center will-change-transform"
            >
              <p
                className="font-mono type-mono-micro tracking-[0.18em] uppercase"
                style={{ color: 'var(--accent)' }}
              >
                {dict.oneShot.act2Eyebrow}
              </p>
              <h2
                className="mt-3 max-w-5xl text-[clamp(1.875rem,1.45rem+1.4vw,3.75rem)] font-semibold leading-[1.12] tracking-[-0.032em] text-balance"
                style={{ color: 'var(--text-primary)' }}
              >
                {persona.mode_order.headline[lang]}
              </h2>
            </div>

            {/* Sub-layer B: Act 2 Exploded Coin Cell Narrative */}
            <div
              ref={dftAct2Ref}
              style={{ opacity: 0 }}
              className="absolute bottom-14 left-6 max-w-sm will-change-transform sm:bottom-16 sm:left-12 sm:max-w-md min-[1920px]:bottom-20 min-[1920px]:left-16 min-[1920px]:max-w-lg"
            >
              <p
                className="font-mono type-mono-micro tracking-[0.16em] uppercase"
                style={{ color: 'var(--accent)' }}
              >
                {dict.oneShot.act2Eyebrow}
              </p>
              <h3
                className="mt-2 text-xl font-semibold tracking-[-0.02em] sm:text-2xl min-[1920px]:text-3xl"
                style={{ color: 'var(--text-primary)' }}
              >
                {dict.oneShot.act2Title}
              </h3>
              <p
                className="mt-2 type-body-sm"
                style={{ color: 'var(--text-secondary)' }}
              >
                {dict.oneShot.act2Desc}
              </p>
            </div>

            {/* Sub-layer C: Act 4 Centered 2x3 Verified Capability Matrix over Molecular Deep Space */}
            <div
              ref={dftMatrixRef}
              style={{ opacity: 0 }}
              className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center will-change-transform"
            >
              <p
                className="font-mono type-mono-micro tracking-[0.18em] uppercase"
                style={{ color: 'var(--accent)' }}
              >
                {dict.oneShot.act4Eyebrow}
              </p>
              <h2
                className="mt-3 max-w-4xl text-[clamp(1.875rem,1.45rem+1.4vw,3.6rem)] font-semibold leading-[1.12] tracking-[-0.032em] text-balance"
                style={{ color: 'var(--text-primary)' }}
              >
                {dict.oneShot.act4Title}
              </h2>

              <div className="mt-9 grid w-full max-w-3xl grid-cols-2 gap-x-7 gap-y-6 text-left sm:mt-12 sm:grid-cols-3 sm:gap-x-10 sm:gap-y-8 xl:max-w-[820px] 2xl:max-w-[900px] min-[1920px]:max-w-[980px] min-[1920px]:gap-x-12 min-[1920px]:gap-y-10">
                {dict.oneShot.capabilityMatrix.map((item) => (
                  <div
                    key={item.title}
                    className="pt-3.5"
                    style={{ borderTop: '1px solid var(--hairline)' }}
                  >
                    <div
                      className="font-mono text-[clamp(1.15rem,1.02rem+0.6vw,1.8rem)] font-medium tracking-[-0.02em]"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      {item.title}
                    </div>
                    <div
                      className="mt-1 font-mono type-zh-meta tracking-[0.06em] uppercase"
                      style={{ color: 'var(--accent)' }}
                    >
                      {item.subtitle}
                    </div>
                    <p
                      className="mt-1.5 hidden type-body-sm sm:block"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      {item.desc}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* ==================== 02 AGENT TRACK: Adversarial Debate Triad -> 5-Step Audit Corridor -> Compute Core ==================== */}
        {tierAgent && (
          <section
            id="order-agent"
            data-relay-scene="agent-audit"
            className="relative z-10 h-[300svh] w-full scroll-mt-16 md:h-[310svh]"
          >
            <div className="pointer-events-none sticky top-0 h-svh w-full overflow-hidden">
              <div
                ref={agentHudRef}
                style={{ opacity: 0 }}
                className="absolute inset-x-0 top-[calc(var(--nav-height)+14px)] flex flex-col items-center px-6 text-center will-change-transform"
              >
                <p
                  className="font-mono type-mono-micro tracking-[0.18em] uppercase"
                  style={{ color: 'var(--accent)' }}
                >
                  {dict.agentStage.eyebrow}
                </p>
                <h2
                  className="mt-2 max-w-5xl text-[clamp(1.625rem,1.2rem+1.3vw,3.25rem)] font-semibold leading-[1.15] tracking-[-0.032em] text-balance"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {lang === 'zh' ? tierAgent.title_zh : tierAgent.title_en}
                </h2>
                <p
                  className="mt-2.5 max-w-4xl type-body-sm"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  {lang === 'zh' ? tierAgent.summary_zh : tierAgent.summary_en}
                </p>

                {/* Borderless Horizontal 4-Pillar Engineering Capabilities Strip */}
                <div className="mt-4 hidden w-full max-w-5xl grid-cols-4 gap-6 text-left md:grid min-[1920px]:max-w-6xl">
                  {dict.agentStage.pillars.map((pillar) => (
                    <div
                      key={pillar.en}
                      className="pt-2.5"
                      style={{ borderTop: '1px solid var(--hairline)' }}
                    >
                      <div
                        className="font-mono type-mono-micro font-medium tracking-[0.04em]"
                        style={{ color: 'var(--text-primary)' }}
                      >
                        {pillar.en}
                      </div>
                      {pillar.sub && (
                        <div
                          className="mt-1 type-zh-meta leading-snug"
                          style={{ color: 'var(--text-tertiary)' }}
                        >
                          {pillar.sub}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Borderless Scroll-Synced Live Telemetry Strip (Plugin-owned status text, zero React double-write) */}
              <div
                ref={agentTelemetryRef}
                style={{ opacity: 0 }}
                className="container-content absolute inset-x-0 bottom-14 flex flex-col items-center justify-between gap-2 px-6 sm:bottom-16 md:flex-row md:gap-4 min-[1920px]:bottom-20"
              >
                <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 font-mono type-mono-micro tracking-[0.08em]">
                  {dict.agentStage.telemetrySteps.map((step, idx) => (
                    <span key={step} className="inline-flex items-center gap-2.5">
                      <span
                        ref={(el) => {
                          telemetryItemRefs.current[idx] = el;
                        }}
                        className="transition-colors duration-200"
                        style={{
                          color: idx === 0 ? 'var(--accent)' : 'var(--text-tertiary)',
                        }}
                      >
                        {step}
                      </span>
                      {idx < dict.agentStage.telemetrySteps.length - 1 && (
                        <span aria-hidden="true" style={{ color: 'var(--text-tertiary)' }}>
                          —
                        </span>
                      )}
                    </span>
                  ))}
                </div>

                <div className="inline-flex items-center gap-2 font-mono type-mono-micro tracking-[0.09em] uppercase">
                  <span
                    ref={telemetryDotRef}
                    aria-hidden="true"
                    className="inline-block h-[5px] w-[5px] shrink-0 rounded-full transition-colors duration-200 min-[1920px]:h-[6px] min-[1920px]:w-[6px]"
                    style={{ backgroundColor: 'var(--accent)' }}
                  />
                  <span ref={telemetryStatusRef} style={{ color: 'var(--text-secondary)' }} />
                </div>
              </div>
            </div>
          </section>
        )}

        {/* ==================== 03 HARDWARE TRACK: CPU Relay -> Full-Screen Explosion -> Super Assembly ==================== */}
        {tierHw && (
          <section
            id="order-hardware"
            data-relay-scene="pc-assembly"
            className="relative z-10 h-[430svh] w-full scroll-mt-16 md:h-[460svh]"
          >
            <div className="pointer-events-none sticky top-0 h-svh w-full overflow-hidden">
              <div
                ref={hwHudRef}
                style={{ opacity: 0 }}
                className="absolute inset-x-0 top-[calc(var(--nav-height)+16px)] flex flex-col items-center px-6 text-center will-change-transform"
              >
                <p
                  className="font-mono type-mono-micro tracking-[0.18em] uppercase"
                  style={{ color: 'var(--accent)' }}
                >
                  {dict.hardwareStage.eyebrow}
                </p>
                <h2
                  className="mt-2 max-w-4xl text-[clamp(1.625rem,1.2rem+1.3vw,3.25rem)] font-semibold leading-[1.12] tracking-[-0.032em] text-balance"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {lang === 'zh' ? tierHw.title_zh : tierHw.title_en}
                </h2>
                <p
                  className="mt-2.5 max-w-3xl type-body-sm"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  {lang === 'zh' ? tierHw.summary_zh : tierHw.summary_en}
                </p>
                <p
                  className="mt-2.5 hidden font-mono type-mono-micro tracking-[0.08em] sm:block"
                  style={{ color: 'var(--text-tertiary)' }}
                >
                  {tierHw.keywords.join('   ·   ')}
                </p>
              </div>

              {/* Plugin-owned hardware stage caption (zero React double-write on lang switch) */}
              <p
                ref={hwCaptionRef}
                style={{ opacity: 0, color: 'var(--text-tertiary)' }}
                className="absolute inset-x-0 bottom-14 px-6 text-center font-mono type-zh-meta tracking-[0.06em] sm:bottom-16 min-[1920px]:bottom-20"
              />
            </div>
          </section>
        )}
      </div>

      {/* Ultra-minimal Clickable 4-Stage Progress Ruler (fades out cleanly & becomes inert in Reading Zone) */}
      <nav
        ref={rulerRef}
        aria-label={dict.relayRulerAria}
        className="fixed right-6 bottom-5 z-20 hidden items-center gap-5 md:flex min-[1920px]:right-10 min-[1920px]:bottom-7 min-[1920px]:gap-6"
      >
        {dict.relayRuler.map((label, idx) => (
          <button
            key={label}
            ref={(el) => {
              rulerBtnRefs.current[idx] = el;
            }}
            type="button"
            onClick={() => jumpToStage(idx)}
            className="inline-flex cursor-pointer items-center gap-2 font-mono type-mono-micro font-medium tracking-[0.1em] uppercase transition-colors hover:text-[var(--text-primary)]"
            style={{
              color: idx === 0 ? 'var(--accent)' : 'var(--text-tertiary)',
            }}
          >
            <span
              ref={(el) => {
                rulerDotRefs.current[idx] = el;
              }}
              className="inline-block h-[5px] w-[5px] rounded-full transition-colors min-[1920px]:h-[6px] min-[1920px]:w-[6px]"
              style={{
                backgroundColor: idx === 0 ? 'var(--accent)' : 'var(--anchor-dot)',
              }}
              aria-hidden="true"
            />
            <span>{label}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}
