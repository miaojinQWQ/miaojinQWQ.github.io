import { useState } from 'react';
import { ArrowDown, Disc3 } from 'lucide-react';
import { ENABLE_AETHER_MODE } from '../../config/features';
import { getDictionary } from '../../lib/i18n';
import { navigateToSection } from '../../lib/navigation';
import { useSiteState } from '../../lib/site-state';
import { extractTodoHint, filterRealItems, isTodoValue } from '../../lib/todo-utils';
import type { ProjectCaseItem } from '../../lib/content';
import type { OrderContacts } from '../../lib/todo-utils';
import type { MediaManifestData, PersonaData } from '../../lib/types';
import OrderUnifiedRelay from '../order/OrderUnifiedRelay';
import OrderAboutProfile from '../order/OrderAboutProfile';
import OrderEditorialIndex from '../order/OrderEditorialIndex';
import OrderConnectSection from '../order/OrderConnectSection';
import CinemaTwilightCanvas from '../aether/CinemaTwilightCanvas';
import AetherFilmstrip from '../aether/AetherFilmstrip';
import AetherManifesto from '../aether/AetherManifesto';

interface SandboxExperienceProps {
  persona: PersonaData;
  mediaManifest: MediaManifestData;
  orderContacts: OrderContacts;
  projects: ProjectCaseItem[];
  isDev: boolean;
}

export default function SandboxExperience({
  persona,
  orderContacts,
  projects,
  isDev,
}: SandboxExperienceProps) {
  const { lang } = useSiteState();
  const aetherDict = getDictionary(lang).aether;

  const music = persona.mode_aether.modules.music_lounge;
  const { real: realTracks } = filterRealItems(music.signature_tracks);
  const [trackIndex, setTrackIndex] = useState(0);

  const tagline = persona.identity.aether.tagline;
  const taglineIsTodo = isTodoValue(tagline);
  const activeTrack = realTracks.length > 0 ? realTracks[trackIndex % realTracks.length] : null;

  const scrollToFilmstrip = () => {
    navigateToSection('aether-filmstrip', { fallbackMode: 'aether' });
  };

  return (
    <main className="relative isolate min-h-dvh">
      {/* ==================== MODE 1: ORDER (Personal-First Hero + Single Persistent 3D Relay) ==================== */}
      <div data-mode-view="order" className="relative isolate">
        <OrderUnifiedRelay persona={persona} contacts={orderContacts} />
        <div data-cinema-fade="reading" className="relative z-10">
          <OrderAboutProfile persona={persona} contacts={orderContacts} />
          <OrderEditorialIndex projects={projects} contacts={orderContacts} />
          <OrderConnectSection persona={persona} contacts={orderContacts} />
        </div>
      </div>

      {/* ==================== MODE 2: AETHER (Sealed cleanly behind ENABLE_AETHER_MODE) ==================== */}
      {ENABLE_AETHER_MODE && (
        <div data-mode-view="aether" className="relative isolate min-h-dvh">
          <CinemaTwilightCanvas />

          {/* ACT I: Unobstructed Clear Sky Opening */}
          <section
            id="aether-opening"
            className="relative z-10 flex h-dvh w-full flex-col items-center justify-between px-6 pt-24 pb-10 text-center sm:px-12 sm:pb-12"
          >
            {/* Quiet English-chrome note when user switches language to EN */}
            <div className="min-h-5">
              {lang === 'en' && (
                <p className="font-mono text-[10px] tracking-[0.06em] text-white/60">
                  {aetherDict.englishNotice}
                </p>
              )}
            </div>

            {/* Center Monumental Handle & Signature */}
            <div className="my-auto flex flex-col items-center">
              <h1 className="text-[clamp(2.8rem,7.8vw,6.4rem)] font-semibold leading-none tracking-[-0.03em] text-white drop-shadow-[0_12px_40px_rgba(6,9,25,0.45)]">
                {persona.identity.aether.handle}
              </h1>

              {!taglineIsTodo ? (
                <p className="mt-6 max-w-xl text-base leading-relaxed text-white/85 sm:text-lg">
                  {tagline}
                </p>
              ) : isDev ? (
                <p className="mt-6 max-w-md text-sm italic text-amber-100/75">
                  {extractTodoHint(tagline)}
                  <span className="ml-2 font-mono text-[10px] not-italic tracking-[0.08em] text-amber-200/55 uppercase">
                    DEV
                  </span>
                </p>
              ) : null}

              <button
                type="button"
                onClick={scrollToFilmstrip}
                className="mt-12 inline-flex cursor-pointer items-center gap-2 font-mono text-[11px] tracking-[0.14em] text-white/70 transition-opacity hover:text-white"
              >
                <span>{aetherDict.scrollCue}</span>
                <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>

            {/* Borderless Floating Bottom Music Status Line */}
            <div className="flex max-w-full flex-col items-center gap-1.5">
              {activeTrack && (
                <button
                  type="button"
                  onClick={() => setTrackIndex((prev) => (prev + 1) % realTracks.length)}
                  className="group inline-flex max-w-full cursor-pointer items-center gap-3 text-xs text-white/85 transition-opacity hover:text-white"
                  title={aetherDict.musicCycleHint}
                >
                  <Disc3
                    className="h-3.5 w-3.5 shrink-0 text-pink-200/90"
                    aria-hidden="true"
                  />
                  <span className="hidden font-mono text-[10px] tracking-[0.14em] text-white/50 sm:inline">
                    {aetherDict.musicPrefix}
                  </span>
                  <span className="truncate font-medium tracking-[0.01em]">{activeTrack}</span>
                  <span className="flex h-3 shrink-0 items-end gap-0.5" aria-hidden="true">
                    <span className="eq-line h-2.5 w-0.5 bg-pink-200/90" style={{ animationDelay: '0ms' }} />
                    <span className="eq-line h-3 w-0.5 bg-amber-200/90" style={{ animationDelay: '180ms' }} />
                    <span className="eq-line h-2 w-0.5 bg-sky-200/90" style={{ animationDelay: '340ms' }} />
                  </span>
                </button>
              )}

              <p className="font-mono text-[10px] tracking-[0.08em] text-white/50">
                {music.featured_artists.join('  ·  ')}
              </p>
            </div>
          </section>

          {/* ACT II: Borderless Horizontal Filmstrip */}
          <div className="relative z-10">
            <AetherFilmstrip persona={persona} isDev={isDev} />
          </div>

          {/* ACT III: Scroll-Illuminated Manifesto & Admired Brands */}
          <div className="relative z-10">
            <AetherManifesto persona={persona} isDev={isDev} />
          </div>
        </div>
      )}
    </main>
  );
}
