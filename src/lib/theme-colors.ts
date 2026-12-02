export interface WebsiteThemeColors {
  allAccent: string;
  navbarAccent: string;
  liveblogAccent: string;
  commentAccent: string;
  homepageAccent: string;
}

export const DEFAULT_WEBSITE_COLORS: WebsiteThemeColors = {
  allAccent: '#F37A48',
  navbarAccent: '#F37A48',
  liveblogAccent: '#F37A48',
  commentAccent: '#F37A48',
  homepageAccent: '#F37A48',
};

export interface ColorPreset {
  name: string;
  hex: string;
}

export const WEBSITE_COLOR_PRESETS: ColorPreset[] = [
  { name: 'Mandarin', hex: '#F37A48' },
  { name: 'Crimson Red', hex: '#DC2626' },
  { name: 'Ocean Blue', hex: '#0284C7' },
  { name: 'Royal Indigo', hex: '#4F46E5' },
  { name: 'Emerald Green', hex: '#059669' },
  { name: 'Amber Gold', hex: '#D97706' },
  { name: 'Rose Pink', hex: '#E11D48' },
  { name: 'Deep Teal', hex: '#0D9488' },
  { name: 'Slate Charcoal', hex: '#0F172A' },
];

export function sanitizeHexColor(val?: string | null, fallback = '#F37A48'): string {
  const clean = (val || '').trim();
  if (/^#[0-9a-fA-F]{6}$/.test(clean) || /^#[0-9a-fA-F]{3}$/.test(clean)) {
    return clean.toUpperCase();
  }
  return fallback;
}

export function normalizeWebsiteColors(
  raw?: Partial<WebsiteThemeColors> | null
): WebsiteThemeColors {
  return {
    allAccent: sanitizeHexColor(raw?.allAccent, DEFAULT_WEBSITE_COLORS.allAccent),
    navbarAccent: sanitizeHexColor(raw?.navbarAccent, DEFAULT_WEBSITE_COLORS.navbarAccent),
    liveblogAccent: sanitizeHexColor(raw?.liveblogAccent, DEFAULT_WEBSITE_COLORS.liveblogAccent),
    commentAccent: sanitizeHexColor(raw?.commentAccent, DEFAULT_WEBSITE_COLORS.commentAccent),
    homepageAccent: sanitizeHexColor(raw?.homepageAccent, DEFAULT_WEBSITE_COLORS.homepageAccent),
  };
}
