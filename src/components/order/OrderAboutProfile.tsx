import { useState } from 'react';
import { ArrowUpRight, Check, Copy, FileText } from 'lucide-react';
import { copyToClipboard } from '../../lib/clipboard';
import { getDictionary } from '../../lib/i18n';
import { announceStatus } from '../../lib/live-announcer';
import { useSiteState } from '../../lib/site-state';
import { assembleEmailContact, type OrderContacts } from '../../lib/todo-utils';
import { useClientEmail } from '../../lib/use-client-email';
import type { PersonaData } from '../../lib/types';

interface OrderAboutProfileProps {
  persona: PersonaData;
  contacts: OrderContacts;
}

export default function OrderAboutProfile({ persona, contacts }: OrderAboutProfileProps) {
  const { lang } = useSiteState();
  const orderDict = getDictionary(lang).order;
  const t = orderDict.about;
  const { hasEmail, email: clientEmail } = useClientEmail(contacts);
  const [copied, setCopied] = useState(false);

  const handleCopyEmail = async () => {
    const targetEmail = clientEmail || assembleEmailContact(contacts);
    if (!targetEmail) return;
    const ok = await copyToClipboard(targetEmail);
    if (!ok) return;
    setCopied(true);
    announceStatus(t.contactStrip.copiedLabel);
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
      className="relative z-10 scroll-mt-16"
    >
      {/* Single subtle horizontal hairline separator */}
      <div className="w-full" style={{ borderTop: '1px solid var(--hairline)' }} />

      <div className="container-content px-6 py-24 sm:px-10 sm:py-32 min-[1920px]:py-40">
        {/* Clean Section Opening (Hero manifesto & bio now live on Screen 00) */}
        <div>
          <p
            className="font-mono type-zh-meta tracking-[0.14em] uppercase"
            style={{ color: 'var(--accent)' }}
          >
            {t.eyebrow}
          </p>

          <h2
            id="order-profile-heading"
            className="mt-3 text-[clamp(2rem,1.5rem+1.5vw,3.75rem)] font-semibold tracking-[-0.03em]"
            style={{ color: 'var(--text-primary)' }}
          >
            {t.sectionTitle}
          </h2>
        </div>

        {/* Block A: Structured Credentials & Coordinates (borderless hairline rows) */}
        <div className="mt-14 sm:mt-16">
          <p
            className="mb-5 font-mono type-zh-meta tracking-[0.14em] uppercase"
            style={{ color: 'var(--text-tertiary)' }}
          >
            {t.credentialsHeading}
          </p>

          <dl style={{ borderTop: '1px solid var(--hairline)' }}>
            {t.credentials.map((row) => (
              <div
                key={row.label}
                className="grid grid-cols-1 gap-2 py-6 sm:grid-cols-12 sm:items-baseline sm:gap-6 sm:py-7 min-[1920px]:py-9"
                style={{ borderBottom: '1px solid var(--hairline)' }}
              >
                <dt
                  className="font-mono type-zh-meta tracking-[0.08em] uppercase sm:col-span-3"
                  style={{ color: 'var(--text-tertiary)' }}
                >
                  {row.label}
                </dt>
                <dd className="sm:col-span-9">
                  <div
                    className="text-lg font-medium tracking-[-0.01em] sm:text-xl min-[1920px]:text-2xl"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    {row.primary}
                  </div>
                  <p
                    className="mt-1.5 type-body-sm"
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
            className="mb-8 font-mono type-zh-meta tracking-[0.14em] uppercase"
            style={{ color: 'var(--text-tertiary)' }}
          >
            {t.capabilitiesHeading}
          </p>

          <div className="grid grid-cols-1 gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-4 min-[1920px]:gap-x-12">
            {t.capabilities.map((cap) => (
              <div
                key={cap.index}
                className="pt-5"
                style={{ borderTop: '1px solid var(--hairline)' }}
              >
                <span
                  className="font-mono type-mono-micro tracking-[0.12em]"
                  style={{ color: 'var(--accent)' }}
                >
                  {cap.index}
                </span>
                <h3
                  className="mt-2 text-lg font-semibold tracking-[-0.015em] min-[1920px]:text-xl"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {cap.title}
                </h3>
                <ul className="mt-4 space-y-2.5">
                  {cap.items.map((item) => (
                    <li
                      key={item}
                      className="type-body-sm"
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
        {(contacts.github || hasEmail || contacts.cvPdf) && (
          <div
            className="mt-16 flex flex-wrap items-center gap-x-8 gap-y-4 pt-8 text-[15px] font-medium sm:mt-20 sm:text-base min-[1920px]:text-lg"
            style={{ borderTop: '1px solid var(--hairline)' }}
          >
            <span
              className="font-mono type-zh-meta tracking-[0.12em] uppercase"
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
                <span>{clientEmail || orderDict.hero.copyEmailLabel}</span>
                {copied && (
                  <span
                    aria-hidden="true"
                    className="ml-1 font-mono type-zh-meta tracking-[0.04em]"
                    style={{ color: 'var(--accent)' }}
                  >
                    {t.contactStrip.copiedLabel}
                  </span>
                )}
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
                <FileText className="h-4 w-4 min-[1920px]:h-[18px] min-[1920px]:w-[18px]" aria-hidden="true" />
                <span>{t.contactStrip.cvLabel}</span>
                <ArrowUpRight className="h-4 w-4 min-[1920px]:h-[18px] min-[1920px]:w-[18px]" aria-hidden="true" />
              </a>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
