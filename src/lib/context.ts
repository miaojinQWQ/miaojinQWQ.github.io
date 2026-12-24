import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';
import { z } from 'zod';
import { ENABLE_AETHER_MODE } from '../config/features';
import {
  encodeEmailParts,
  isTodoValue,
  resolveCvContact,
  resolveEmailContact,
  resolveUrlContact,
  type OrderContacts,
} from './todo-utils';
import type { MediaAsset, MediaManifestData, PersonaData } from './types';

const CONTEXT_DIR = path.resolve(process.cwd(), 'context');

const LocalizedTextSchema = z.object({
  zh: z.string().min(1),
  en: z.string().min(1),
});

const FocusTierSchema = z.object({
  tier: z.number(),
  id: z.string().min(1),
  title_zh: z.string().min(1),
  title_en: z.string().min(1),
  summary_zh: z.string().min(1),
  summary_en: z.string().min(1),
  keywords: z.array(z.string()),
});

const FeaturedProjectSchema = z.object({
  id: z.string().min(1),
  tier: z.number(),
  title_zh: z.string().min(1),
  title_en: z.string().min(1),
  status: z.string(),
  summary_zh: z.string().min(1),
  summary_en: z.string().min(1),
  highlights: z.array(z.string()),
});

const PersonaSchema = z.object({
  meta: z.object({
    project_name: z.string().min(1),
    default_mode: z.enum(['order', 'aether']),
    supported_languages: z.array(z.enum(['zh', 'en'])).min(1),
    default_language: z.enum(['zh', 'en']),
  }),
  privacy_red_lines: z.array(z.string()),
  identity: z.object({
    order: z.object({
      name_zh: z.string().min(1),
      name_en: z.string().min(1),
      location_zh: z.string().min(1),
      location_en: z.string().min(1),
      affiliation_zh: z.string().min(1),
      affiliation_en: z.string().min(1),
    }),
    aether: z.object({
      handle: z.string(),
      tagline: z.string(),
    }),
  }),
  contacts: z.object({
    order: z.object({
      email: z.string(),
      github: z.string(),
      cv_pdf: z.string(),
    }),
    aether: z.object({
      netease_music: z.string(),
      steam: z.string(),
      bilibili: z.string(),
      youtube: z.string(),
      social_other: z.array(
        z.object({
          name: z.string(),
          url: z.string(),
        }),
      ),
    }),
  }),
  mode_order: z.object({
    design_tone: z.string(),
    supports_theme_toggle: z.boolean(),
    supports_bilingual: z.boolean(),
    headline: LocalizedTextSchema,
    bio: LocalizedTextSchema,
    focus_tiers: z.array(FocusTierSchema).min(1),
    featured_projects: z.array(FeaturedProjectSchema),
  }),
  mode_aether: z.object({
    design_tone: z.string(),
    writing_voice: z.string(),
    modules: z.object({
      music_lounge: z.object({
        title: z.string(),
        vibe: z.string(),
        featured_artists: z.array(z.string()),
        signature_tracks: z.array(z.string()),
      }),
      reviews_vault: z.object({
        title: z.string(),
        categories: z.array(
          z.object({
            id: z.string(),
            label: z.string(),
            items: z.array(z.string()),
          }),
        ),
      }),
      anime_and_cinema: z.object({
        title: z.string(),
        favorites: z.array(z.string()),
      }),
      manifesto_and_brands: z.object({
        title: z.string(),
        values: z.array(z.string()),
        admired_brands: z.array(
          z.object({
            name: z.string(),
            why: z.string(),
          }),
        ),
      }),
      visual_playground: z.object({
        title: z.string(),
        description: z.string(),
      }),
    }),
  }),
});

let cachedPersona: PersonaData | null = null;
let cachedManifest: MediaManifestData | null = null;

export function parsePersonaYaml(raw: string): PersonaData {
  const parsed = yaml.load(raw);
  return PersonaSchema.parse(parsed);
}

export function loadPersona(): PersonaData {
  if (cachedPersona) return cachedPersona;
  const filePath = path.join(CONTEXT_DIR, 'persona.yaml');
  const raw = fs.readFileSync(filePath, 'utf-8');
  const validated = parsePersonaYaml(raw);
  cachedPersona = validated;
  return validated;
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

export function resolveOrderContacts(persona: PersonaData, isDev = false): OrderContacts {
  const email = resolveEmailContact(persona.contacts.order.email, isDev);
  const github = resolveUrlContact(persona.contacts.order.github, isDev);
  let cvPdf = resolveCvContact(persona.contacts.order.cv_pdf);

  if (cvPdf.startsWith('/')) {
    const localPath = path.join(process.cwd(), 'public', cvPdf.replace(/^\/+/, ''));
    if (!fs.existsSync(localPath)) {
      cvPdf = '';
    }
  }

  return {
    ...encodeEmailParts(email),
    github,
    cvPdf,
  };
}

function createEmptyAetherModules(): PersonaData['mode_aether'] {
  return {
    design_tone: '',
    writing_voice: '',
    modules: {
      music_lounge: {
        title: '',
        vibe: '',
        featured_artists: [],
        signature_tracks: [],
      },
      reviews_vault: {
        title: '',
        categories: [],
      },
      anime_and_cinema: {
        title: '',
        favorites: [],
      },
      manifesto_and_brands: {
        title: '',
        values: [],
        admired_brands: [],
      },
      visual_playground: {
        title: '',
        description: '',
      },
    },
  };
}

/**
 * Strict whitelist serializer for Astro client-island props.
 * - Never leaks plaintext email into serialized persona props (email travels only via
 *   split char-code arrays in `OrderContacts` and hydrates client-side).
 * - In production when `ENABLE_AETHER_MODE` is false, strips `mode_aether`, `identity.aether`,
 *   `contacts.aether`, `privacy_red_lines`, and internal `design_tone` fields completely.
 */
export function sanitizePersonaForClient(persona: PersonaData, isDev: boolean): PersonaData {
  const resolvedGithub = resolveUrlContact(persona.contacts.order.github, isDev);
  const resolvedCv = resolveOrderContacts(persona, isDev).cvPdf;

  const whitelistedOrderIdentity: PersonaData['identity']['order'] = {
    name_zh: persona.identity.order.name_zh,
    name_en: persona.identity.order.name_en,
    location_zh: persona.identity.order.location_zh,
    location_en: persona.identity.order.location_en,
    affiliation_zh: persona.identity.order.affiliation_zh,
    affiliation_en: persona.identity.order.affiliation_en,
  };

  const whitelistedModeOrder: PersonaData['mode_order'] = {
    design_tone: isDev ? persona.mode_order.design_tone : '',
    supports_theme_toggle: persona.mode_order.supports_theme_toggle,
    supports_bilingual: persona.mode_order.supports_bilingual,
    headline: {
      zh: persona.mode_order.headline.zh,
      en: persona.mode_order.headline.en,
    },
    bio: {
      zh: persona.mode_order.bio.zh,
      en: persona.mode_order.bio.en,
    },
    focus_tiers: persona.mode_order.focus_tiers.map((tier) => ({
      tier: tier.tier,
      id: tier.id,
      title_zh: tier.title_zh,
      title_en: tier.title_en,
      summary_zh: tier.summary_zh,
      summary_en: tier.summary_en,
      keywords: [...tier.keywords],
    })),
    featured_projects: persona.mode_order.featured_projects.map((proj) => ({
      id: proj.id,
      tier: proj.tier,
      title_zh: proj.title_zh,
      title_en: proj.title_en,
      status: proj.status,
      summary_zh: proj.summary_zh,
      summary_en: proj.summary_en,
      highlights: [...proj.highlights],
    })),
  };

  if (!isDev && !ENABLE_AETHER_MODE) {
    return {
      meta: {
        project_name: '邓成淦 | Chenggan Deng',
        default_mode: 'order',
        supported_languages: [...persona.meta.supported_languages],
        default_language: persona.meta.default_language,
      },
      privacy_red_lines: [],
      identity: {
        order: whitelistedOrderIdentity,
        aether: {
          handle: '',
          tagline: '',
        },
      },
      contacts: {
        order: {
          email: '',
          github: resolvedGithub,
          cv_pdf: resolvedCv,
        },
        aether: {
          netease_music: '',
          steam: '',
          bilibili: '',
          youtube: '',
          social_other: [],
        },
      },
      mode_order: whitelistedModeOrder,
      mode_aether: createEmptyAetherModules(),
    };
  }

  const stripStr = (value: string) => (!isDev && isTodoValue(value) ? '' : value);
  const stripList = (items: string[]) =>
    isDev ? [...items] : items.filter((item) => !isTodoValue(item));

  return {
    meta: {
      project_name: isDev ? persona.meta.project_name : '邓成淦 | Chenggan Deng',
      default_mode: persona.meta.default_mode,
      supported_languages: [...persona.meta.supported_languages],
      default_language: persona.meta.default_language,
    },
    privacy_red_lines: isDev ? [...persona.privacy_red_lines] : [],
    identity: {
      order: whitelistedOrderIdentity,
      aether: {
        handle: persona.identity.aether.handle,
        tagline: stripStr(persona.identity.aether.tagline),
      },
    },
    contacts: {
      order: {
        email: '',
        github: resolvedGithub,
        cv_pdf: resolvedCv,
      },
      aether: {
        netease_music: stripStr(persona.contacts.aether.netease_music),
        steam: stripStr(persona.contacts.aether.steam),
        bilibili: stripStr(persona.contacts.aether.bilibili),
        youtube: stripStr(persona.contacts.aether.youtube),
        social_other: persona.contacts.aether.social_other.filter(
          (item) => isDev || (!isTodoValue(item.name) && !isTodoValue(item.url)),
        ),
      },
    },
    mode_order: whitelistedModeOrder,
    mode_aether: {
      design_tone: isDev ? persona.mode_aether.design_tone : '',
      writing_voice: stripStr(persona.mode_aether.writing_voice),
      modules: {
        music_lounge: {
          title: persona.mode_aether.modules.music_lounge.title,
          vibe: stripStr(persona.mode_aether.modules.music_lounge.vibe),
          featured_artists: stripList(persona.mode_aether.modules.music_lounge.featured_artists),
          signature_tracks: stripList(persona.mode_aether.modules.music_lounge.signature_tracks),
        },
        reviews_vault: {
          title: persona.mode_aether.modules.reviews_vault.title,
          categories: persona.mode_aether.modules.reviews_vault.categories.map((cat) => ({
            id: cat.id,
            label: cat.label,
            items: stripList(cat.items),
          })),
        },
        anime_and_cinema: {
          title: persona.mode_aether.modules.anime_and_cinema.title,
          favorites: stripList(persona.mode_aether.modules.anime_and_cinema.favorites),
        },
        manifesto_and_brands: {
          title: persona.mode_aether.modules.manifesto_and_brands.title,
          values: stripList(persona.mode_aether.modules.manifesto_and_brands.values),
          admired_brands: persona.mode_aether.modules.manifesto_and_brands.admired_brands.filter(
            (b) => isDev || (!isTodoValue(b.name) && !isTodoValue(b.why)),
          ),
        },
        visual_playground: {
          title: persona.mode_aether.modules.visual_playground.title,
          description: stripStr(persona.mode_aether.modules.visual_playground.description),
        },
      },
    },
  };
}

export { isTodoValue, extractTodoHint, filterRealItems } from './todo-utils';
