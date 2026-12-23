import { useState } from 'react';
import { ArrowUpRight, Check, Copy, FileText } from 'lucide-react';
import { copyToClipboard } from '../../lib/clipboard';
import { getDictionary } from '../../lib/i18n';
import { useSiteState } from '../../lib/site-state';
import type { OrderContacts } from '../../lib/todo-utils';
import type { PersonaData } from '../../lib/types';

interface OrderAboutProfileProps {
  persona: PersonaData;
  contacts: OrderContacts;
}

export default function OrderAboutProfile({ persona, contacts }: OrderAboutProfileProps) {
  const { lang } = useSiteState();
  const t = getDictionary(lang).order.about;
  const [copied, setCopied] = useState(false);

  const handleCopyEmail = async () => {
    if (!contacts.email) return;
    const ok = await copyToClipboard(contacts.email);
    if (!ok) return;
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2200);
  };

  const githubDisplay = contacts.github
    ? contacts.github.replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, '')
    : '';

  return (
    <section
      id="order-profile"
      data-relay-scene="outro-settle"
      aria-labelledby="order-profile-heading"
      className="relative z-10 scroll-mt-12"
    >
      {/* Single subtle horizontal hairline separator */}
      <div className="w-full" style={{ borderTop: '1px solid var(--hairline)' }} />

      <div className="mx-auto max-w-5xl px-6 py-24 sm:px-10 sm:py-32">
        {/* Clean Section Opening (Hero manifesto & bio now live on Screen 00) */}
        <div>
          <p
            className="font-mono text-[11px] tracking-[0.16em] uppercase"
            style={{ color: 'var(--accent)' }}
          >
            {t.eyebrow}
          </p>

          <h2
            id="order-profile-heading"
            className="mt-3 text-[clamp(2rem,4.2vw,3.3rem)] font-semibold tracking-[-0.03em]"
            style={{ color: 'var(--text-primary)' }}
          >
            {t.sectionTitle}
          </h2>
        </div>

        {/* Block A: Structured Credentials & Coordinates (borderless hairline rows) */}
        <div className="mt-14 sm:mt-16">
          <p
            className="mb-5 font-mono text-[10px] tracking-[0.16em] uppercase"
            style={{ color: 'var(--text-tertiary)' }}
          >
            {t.credentialsHeading}
          </p>

          <dl style={{ borderTop: '1px solid var(--hairline)' }}>
            {t.credentials.map((row) => (
              <div
                key={row.label}
                className="grid grid-cols-1 gap-2 py-6 sm:grid-cols-12 sm:items-baseline sm:gap-6 sm:py-7"
                style={{ borderBottom: '1px solid var(--hairline)' }}
              >
                <dt
                  className="font-mono text-[11px] tracking-[0.08em] uppercase sm:col-span-3"
                  style={{ color: 'var(--text-tertiary)' }}
                >
                  {row.label}
                </dt>
                <dd className="sm:col-span-9">
                  <div
                    className="text-base font-medium tracking-[-0.01em] sm:text-lg"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    {row.primary}
                  </div>
                  <p
                    className="mt-1.5 text-xs leading-relaxed sm:text-sm"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    {row.secondary}
                  </p>
                </dd>
              </div>
            ))}
          </dl>
        </div>

        {/* Block C: 4-Column Borderless Capability Map */}
        <div className="mt-20 sm:mt-24">
          <p
            className="mb-8 font-mono text-[10px] tracking-[0.16em] uppercase"
            style={{ color: 'var(--text-tertiary)' }}
          >
            {t.capabilitiesHeading}
          </p>

          <div className="grid grid-cols-1 gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
            {t.capabilities.map((cap) => (
              <div
                key={cap.index}
                className="pt-5"
                style={{ borderTop: '1px solid var(--hairline)' }}
              >
                <span
                  className="font-mono text-[10px] tracking-[0.12em]"
                  style={{ color: 'var(--accent)' }}
                >
                  {cap.index}
                </span>
                <h3
                  className="mt-2 text-base font-semibold tracking-[-0.015em]"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {cap.title}
                </h3>
                <ul className="mt-4 space-y-2">
                  {cap.items.map((item) => (
                    <li
                      key={item}
                      className="text-[13px] leading-[1.6]"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        {/* Block D: Direct Contact Strip (auto-hides CV if empty) */}
        {(contacts.github || contacts.email || contacts.cvPdf) && (
          <div
            className="mt-16 flex flex-wrap items-center gap-x-8 gap-y-4 pt-8 text-sm font-medium sm:mt-20"
            style={{ borderTop: '1px solid var(--hairline)' }}
          >
            <span
              className="font-mono text-[10px] tracking-[0.14em] uppercase"
              style={{ color: 'var(--text-tertiary)' }}
            >
              {lang === 'zh' ? persona.identity.order.name_zh : persona.identity.order.name_en}
            </span>

            {contacts.github && (
              <a
                href={contacts.github}
                target="_blank"
                rel="noopener noreferrer"
                className="editorial-link"
                style={{ color: 'var(--text-primary)' }}
              >
                <span>{githubDisplay || t.contactStrip.githubLabel}</span>
                <ArrowUpRight className="h-3.5 w-3.5 opacity-70" aria-hidden="true" />
              </a>
            )}

            {contacts.email && (
              <button
                type="button"
                onClick={() => void handleCopyEmail()}
                className="editorial-link cursor-pointer"
                style={{ color: copied ? 'var(--accent)' : 'var(--text-primary)' }}
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Copy className="h-3.5 w-3.5 opacity-70" aria-hidden="true" />
                )}
                <span>{contacts.email}</span>
                <span
                  role="status"
                  aria-live="polite"
                  className="ml-1 font-mono text-[10px] tracking-[0.06em]"
                  style={{ color: 'var(--accent)' }}
                >
                  {copied ? t.contactStrip.copiedLabel : ''}
                </span>
              </button>
            )}

            {contacts.cvPdf && (
              <a
                href={contacts.cvPdf}
                target="_blank"
                rel="noopener noreferrer"
                className="editorial-link"
                style={{ color: 'var(--text-secondary)' }}
              >
                <FileText className="h-3.5 w-3.5 opacity-75" aria-hidden="true" />
                <span>{t.contactStrip.cvLabel}</span>
                <ArrowUpRight className="h-3.5 w-3.5 opacity-70" aria-hidden="true" />
              </a>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
