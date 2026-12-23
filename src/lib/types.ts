export type SiteMode = 'order' | 'aether';
export type OrderTheme = 'light' | 'dark';
export type ThemePreference = 'system' | 'light' | 'dark';
export type SiteLang = 'zh' | 'en';

export interface SiteStateSnapshot {
  mode: SiteMode;
  themePref: ThemePreference;
  resolvedOrderTheme: OrderTheme;
  lang: SiteLang;
}

export interface TransitionOrigin {
  x: number;
  y: number;
}

export interface LocalizedText {
  zh: string;
  en: string;
}

export interface FocusTier {
  tier: number;
  id: string;
  title_zh: string;
  title_en: string;
  summary_zh: string;
  summary_en: string;
  keywords: string[];
}

export interface FeaturedProject {
  id: string;
  tier: number;
  title_zh: string;
  title_en: string;
  status: string;
  summary_zh: string;
  summary_en: string;
  highlights: string[];
}

export interface ReviewCategory {
  id: string;
  label: string;
  items: string[];
}

export interface AdmiredBrand {
  name: string;
  why: string;
}

export interface SocialLinkItem {
  name: string;
  url: string;
}

export interface PersonaData {
  meta: {
    project_name: string;
    default_mode: SiteMode;
    supported_languages: SiteLang[];
    default_language: SiteLang;
  };
  privacy_red_lines: string[];
  identity: {
    order: {
      name_zh: string;
      name_en: string;
      location_zh: string;
      location_en: string;
      affiliation_zh: string;
      affiliation_en: string;
    };
    aether: {
      handle: string;
      tagline: string;
    };
  };
  contacts: {
    order: {
      email: string;
      github: string;
      cv_pdf: string;
    };
    aether: {
      netease_music: string;
      steam: string;
      bilibili: string;
      youtube: string;
      social_other: SocialLinkItem[];
    };
  };
  mode_order: {
    design_tone: string;
    supports_theme_toggle: boolean;
    supports_bilingual: boolean;
    headline: LocalizedText;
    bio: LocalizedText;
    focus_tiers: FocusTier[];
    featured_projects: FeaturedProject[];
  };
  mode_aether: {
    design_tone: string;
    writing_voice: string;
    modules: {
      music_lounge: {
        title: string;
        vibe: string;
        featured_artists: string[];
        signature_tracks: string[];
      };
      reviews_vault: {
        title: string;
        categories: ReviewCategory[];
      };
      anime_and_cinema: {
        title: string;
        favorites: string[];
      };
      manifesto_and_brands: {
        title: string;
        values: string[];
        admired_brands: AdmiredBrand[];
      };
      visual_playground: {
        title: string;
        description: string;
      };
    };
  };
}

export interface MediaAsset {
  id: string;
  mode: string;
  slot: string;
  type: string;
  status: string;
  file: string;
  poster?: string;
  overlay_text_theme?: string;
  fallback: string;
  notes: string;
}

export interface MediaManifestData {
  assets: MediaAsset[];
}
