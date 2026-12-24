import { useState } from 'react';
import { ArrowUpRight, Check, Copy, Mail } from 'lucide-react';
import { ENABLE_AETHER_MODE } from '../../config/features';
import { copyToClipboard } from '../../lib/clipboard';
import { getDictionary } from '../../lib/i18n';
import { announceStatus } from '../../lib/live-announcer';
import { setMode, useSiteState } from '../../lib/site-state';
import { assembleEmailContact, type OrderContacts } from '../../lib/todo-utils';
import { useClientEmail } from '../../lib/use-client-email';
import type { PersonaData } from '../../lib/types';

interface OrderConnectSectionProps {
  persona: PersonaData;
  contacts: OrderContacts;
}

export default function OrderConnectSection({ persona, contacts }: OrderConnectSectionProps) {
  const { lang } = useSiteState();
  const t = getDictionary(lang).order.connect;
  const id = persona.identity.order;
  const { hasEmail, email: clientEmail } = useClientEmail(contacts);
  const [copied, setCopied] = useState(false);

  const handleCopyEmail = async () => {
    const targetEmail = clientEmail || assembleEmailContact(contacts);
    if (!targetEmail) return;
    const ok = await copyToClipboard(targetEmail);
    if (!ok) return;
    setCopied(true);
    announceStatus(t.copiedEmail);
    window.setTimeout(() => setCopied(false), 2200);
  };

  return (
    <section
      id="order-connect"
      aria-labelledby="order-connect-heading"
      className="relative scroll-mt-12"
    >
      {/* Single subtle horizontal hairline separator */}
      <div className="w-full" style={{ borderTop: '1px solid var(--hairline)' }} />

      <div className="mx-auto max-w-5xl px-6 pt-28 pb-16 sm:px-10 sm:pt-36 sm:pb-20">
        <p
          className="font-mono text-[11px] tracking-[0.16em] uppercase"
          style={{ color: 'var(--accent)' }}
        >
          {t.eyebrow}
        </p>

        <h2
          id="order-connect-heading"
          className="mt-5 max-w-3xl text-[clamp(2.1rem,5vw,4rem)] font-semibold leading-[1.08] tracking-[-0.036em] text-balance"
          style={{ color: 'var(--text-primary)' }}
        >
          {t.title}
        </h2>

        <p
          className="mt-6 max-w-xl text-[15px] leading-[1.78] sm:text-lg"
          style={{ color: 'var(--text-secondary)' }}
        >
          {t.desc}
        </p>

        {/* Oversized Click-to-Copy Email Display (hydrated exclusively on client) */}
        {hasEmail && (
          <div className="mt-12 sm:mt-14">
            <button
              type="button"
              onClick={() => void handleCopyEmail()}
              className="group cursor-pointer break-all text-left font-mono text-[clamp(1.35rem,3.6vw,2.75rem)] font-medium tracking-[-0.025em] transition-colors"
              style={{
                color: copied ? 'var(--accent)' : 'var(--text-primary)',
              }}
              aria-label={clientEmail ? `${t.copyEmail}: ${clientEmail}` : t.copyEmail}
            >
              <span>{clientEmail || t.copyEmail}</span>
            </button>

            <div className="mt-6 flex flex-wrap items-center gap-x-8 gap-y-4 text-sm font-medium">
              <button
                type="button"
                onClick={() => void handleCopyEmail()}
                className="editorial-link cursor-pointer"
                style={{ color: copied ? 'var(--accent)' : 'var(--text-primary)' }}
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>{copied ? t.copiedEmail : t.copyEmail}</span>
              </button>

              {clientEmail && (
                <a
                  href={`mailto:${clientEmail}`}
                  className="editorial-link"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t.openMail}</span>
                </a>
              )}

              {contacts.github && (
                <a
                  href={contacts.github}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="editorial-link"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  <span>{t.visitGithub}</span>
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              )}
            </div>
          </div>
        )}

        {/* Minimalist Closing Footer & Ceremonial AETHER Portal */}
        <footer
          className="mt-24 flex flex-col gap-8 pt-10 sm:mt-32 sm:flex-row sm:items-end sm:justify-between"
          style={{ borderTop: '1px solid var(--hairline)' }}
        >
          <div className="space-y-1.5">
            <p className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
              {lang === 'zh' ? id.name_zh : id.name_en}
              <span className="ml-2 font-normal" style={{ color: 'var(--text-tertiary)' }}>
                {lang === 'zh' ? id.name_en : id.name_zh}
              </span>
            </p>
            <p className="font-mono text-[11px] tracking-[0.04em]" style={{ color: 'var(--text-tertiary)' }}>
              {lang === 'zh' ? `${id.affiliation_zh} · ${id.location_zh}` : `${id.affiliation_en} · ${id.location_en}`}
            </p>
          </div>

          {ENABLE_AETHER_MODE && (
            <div className="flex flex-col items-start gap-2 sm:items-end">
              <span className="text-xs" style={{ color: 'var(--text-tertiary)' }}>
                {t.aetherPrompt}
              </span>
              <button
                type="button"
                onClick={(e) => setMode('aether', { x: e.clientX, y: e.clientY })}
                className="editorial-link cursor-pointer gap-3 font-mono text-xs font-medium tracking-[0.12em] uppercase"
                style={{ color: 'var(--text-primary)' }}
              >
                <span className="phase-orb" aria-hidden="true">
                  <span className="phase-orb-halo" />
                  <span className="phase-orb-core" />
                </span>
                <span>{t.aetherCta}</span>
              </button>
            </div>
          )}
        </footer>
      </div>
    </section>
  );
}
