export interface WebsiteThemeColors {
  allAccent: string;
  navbarAccent: string;
  liveblogAccent: string;
  commentAccent: string;
  homepageAccent: string;
  breakingAccent: string;
  breakingBadgeAccent: string;
}

export const DEFAULT_WEBSITE_COLORS: WebsiteThemeColors = {
  allAccent: '#0284C7',
  navbarAccent: '#0284C7',
  liveblogAccent: '#0284C7',
  commentAccent: '#0284C7',
  homepageAccent: '#0284C7',
  breakingAccent: '#DC2626',
  breakingBadgeAccent: '#FACC15',
};

export interface ColorPreset {
  name: string;
  hex: string;
}

export const WEBSITE_COLOR_PRESETS: ColorPreset[] = [
  { name: 'Ocean Blue', hex: '#0284C7' },
  { name: 'Charcoal', hex: '#0F172A' },
];

export const BREAKING_COLOR_PRESETS: ColorPreset[] = [
  { name: 'Red', hex: '#DC2626' },
  { name: 'Yellow', hex: '#FACC15' },
];

export function sanitizeHexColor(val?: string | null, fallback = '#0284C7'): string {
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
    breakingAccent: sanitizeHexColor(raw?.breakingAccent, DEFAULT_WEBSITE_COLORS.breakingAccent),
    breakingBadgeAccent: sanitizeHexColor(
      raw?.breakingBadgeAccent,
      DEFAULT_WEBSITE_COLORS.breakingBadgeAccent
    ),
  };
}
