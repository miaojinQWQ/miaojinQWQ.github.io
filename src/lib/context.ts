import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';
import {
  isTodoValue,
  resolveCvContact,
  resolveEmailContact,
  resolveUrlContact,
  type OrderContacts,
} from './todo-utils';
import type { MediaAsset, MediaManifestData, PersonaData } from './types';

const CONTEXT_DIR = path.resolve(process.cwd(), 'context');

let cachedPersona: PersonaData | null = null;
let cachedManifest: MediaManifestData | null = null;

export function loadPersona(): PersonaData {
  if (cachedPersona) return cachedPersona;
  const filePath = path.join(CONTEXT_DIR, 'persona.yaml');
  const raw = fs.readFileSync(filePath, 'utf-8');
  const parsed = yaml.load(raw) as PersonaData;
  cachedPersona = parsed;
  return parsed;
}

export function loadMediaManifest(): MediaManifestData {
  if (cachedManifest) return cachedManifest;
  const filePath = path.join(CONTEXT_DIR, 'media_manifest.json');
  const raw = fs.readFileSync(filePath, 'utf-8');
  const parsed = JSON.parse(raw) as MediaManifestData;
  cachedManifest = parsed;
  return parsed;
}

export function getMediaAsset(id: string): MediaAsset | undefined {
  return loadMediaManifest().assets.find((asset) => asset.id === id);
}

export function resolveOrderContacts(persona: PersonaData): OrderContacts {
  const email = resolveEmailContact(persona.contacts.order.email);
  const github = resolveUrlContact(persona.contacts.order.github);
  let cvPdf = resolveCvContact(persona.contacts.order.cv_pdf);

  if (cvPdf.startsWith('/')) {
    const localPath = path.join(process.cwd(), 'public', cvPdf.replace(/^\/+/, ''));
    if (!fs.existsSync(localPath)) {
      cvPdf = '';
    }
  }

  return { email, github, cvPdf };
}

/**
 * Strip raw [TODO: ...] strings and private-only metadata before serializing
 * persona data into client-side Astro island props for production builds.
 * Valid email/GitHub values wrapped in [TODO: ...] are cleanly unwrapped so
 * contact triggers work without leaking [TODO: markers.
 */
export function sanitizePersonaForClient(persona: PersonaData, isDev: boolean): PersonaData {
  const resolvedOrder = resolveOrderContacts(persona);
  if (isDev) {
    return {
      ...persona,
      contacts: {
        ...persona.contacts,
        order: {
          email: resolvedOrder.email,
          github: resolvedOrder.github,
          cv_pdf: resolvedOrder.cvPdf,
        },
      },
    };
  }

  const stripStr = (value: string) => (isTodoValue(value) ? '' : value);
  const stripList = (items: string[]) => items.filter((item) => !isTodoValue(item));

  return {
    ...persona,
    meta: {
      ...persona.meta,
      project_name: '邓成淦 | Chenggan Deng',
    },
    privacy_red_lines: [],
    identity: {
      ...persona.identity,
      aether: {
        ...persona.identity.aether,
        tagline: stripStr(persona.identity.aether.tagline),
      },
    },
    contacts: {
      order: {
        email: resolvedOrder.email,
        github: resolvedOrder.github,
        cv_pdf: resolvedOrder.cvPdf,
      },
      aether: {
        netease_music: stripStr(persona.contacts.aether.netease_music),
        steam: stripStr(persona.contacts.aether.steam),
        bilibili: stripStr(persona.contacts.aether.bilibili),
        youtube: stripStr(persona.contacts.aether.youtube),
        social_other: persona.contacts.aether.social_other.filter(
          (item) => !isTodoValue(item.name) && !isTodoValue(item.url),
        ),
      },
    },
    mode_aether: {
      ...persona.mode_aether,
      modules: {
        ...persona.mode_aether.modules,
        music_lounge: {
          ...persona.mode_aether.modules.music_lounge,
          featured_artists: stripList(persona.mode_aether.modules.music_lounge.featured_artists),
          signature_tracks: stripList(persona.mode_aether.modules.music_lounge.signature_tracks),
        },
        anime_and_cinema: {
          ...persona.mode_aether.modules.anime_and_cinema,
          favorites: stripList(persona.mode_aether.modules.anime_and_cinema.favorites),
        },
        reviews_vault: {
          ...persona.mode_aether.modules.reviews_vault,
          categories: persona.mode_aether.modules.reviews_vault.categories.map((cat) => ({
            ...cat,
            items: stripList(cat.items),
          })),
        },
        manifesto_and_brands: {
          ...persona.mode_aether.modules.manifesto_and_brands,
          values: stripList(persona.mode_aether.modules.manifesto_and_brands.values),
          admired_brands: persona.mode_aether.modules.manifesto_and_brands.admired_brands.filter(
            (b) => !isTodoValue(b.name) && !isTodoValue(b.why),
          ),
        },
      },
    },
  };
}

export { isTodoValue, extractTodoHint, filterRealItems } from './todo-utils';
