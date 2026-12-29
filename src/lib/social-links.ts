export interface CustomSocialLink {
  id: string;
  label: string;
  url: string;
}

export interface ResolvedSocialLink {
  id: string;
  label: string;
  url: string;
  enabled: boolean;
  isCustom: boolean;
  toggleKey?: string;
}

export interface BuiltInSocialChannel {
  id: string;
  label: string;
  generalKey: string;
  headerUrlKey: string;
  footerUrlKey: string;
  toggleKey: string;
  defaultUrl: string;
}

export const BUILT_IN_SOCIAL_CHANNELS: BuiltInSocialChannel[] = [
  {
    id: 'facebook',
    label: 'Facebook',
    generalKey: 'facebook',
    headerUrlKey: 'socialFacebook',
    footerUrlKey: 'facebook',
    toggleKey: 'showFacebook',
    defaultUrl: 'https://facebook.com/ridhali',
  },
  {
    id: 'twitter',
    label: 'X',
    generalKey: 'twitter',
    headerUrlKey: 'socialTwitter',
    footerUrlKey: 'twitter',
    toggleKey: 'showTwitter',
    defaultUrl: 'https://x.com/ridhali_mv',
  },
  {
    id: 'telegram',
    label: 'Telegram',
    generalKey: 'telegram',
    headerUrlKey: 'socialTelegram',
    footerUrlKey: 'telegram',
    toggleKey: 'showTelegram',
    defaultUrl: 'https://t.me/ridhalinews',
  },
  {
    id: 'instagram',
    label: 'Instagram',
    generalKey: 'instagram',
    headerUrlKey: 'socialInstagram',
    footerUrlKey: 'instagram',
    toggleKey: 'showInstagram',
    defaultUrl: '',
  },
  {
    id: 'youtube',
    label: 'YouTube',
    generalKey: 'youtube',
    headerUrlKey: 'socialYoutube',
    footerUrlKey: 'youtube',
    toggleKey: 'showYoutube',
    defaultUrl: '',
  },
  {
    id: 'viber',
    label: 'Viber',
    generalKey: 'viber',
    headerUrlKey: 'socialViber',
    footerUrlKey: 'viber',
    toggleKey: 'showViber',
    defaultUrl: 'https://invite.viber.com/?g2=ridhali',
  },
];

export function parseCustomSocialLinks(raw: any): CustomSocialLink[] {
  if (Array.isArray(raw)) {
    return raw.filter((item) => item && item.id && (item.label || item.url));
  }
  if (typeof raw === 'string' && raw.trim()) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.filter((item) => item && item.id && (item.label || item.url));
      }
    } catch {
      // ignore invalid JSON
    }
  }
  return [];
}

export function parseSocialToggleMap(raw: any): Record<string, boolean> {
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    return raw as Record<string, boolean>;
  }
  if (typeof raw === 'string' && raw.trim()) {
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as Record<string, boolean>;
      }
    } catch {
      // ignore invalid JSON
    }
  }
  return {};
}

function parseBoolFlag(val: any, fallback: boolean): boolean {
  if (val === undefined || val === null || val === '') return fallback;
  if (typeof val === 'boolean') return val;
  if (val === 'true') return true;
  if (val === 'false') return false;
  return fallback;
}

/**
 * Resolves all social links (built-in + custom from General Settings)
 * combined with per-placement (Header or Footer) on/off toggles.
 */
export function resolveSocialLinks(
  generalSettings: Record<string, any> = {},
  placementSettings: Record<string, any> = {},
  placement: 'header' | 'footer',
  defaultEnabledIds: string[] = ['facebook', 'telegram', 'twitter']
): ResolvedSocialLink[] {
  const customToggles = parseSocialToggleMap(placementSettings.customSocialToggles);

  const builtIn: ResolvedSocialLink[] = BUILT_IN_SOCIAL_CHANNELS.map((ch) => {
    const genUrl =
      generalSettings[ch.generalKey] !== undefined
        ? String(generalSettings[ch.generalKey] || '').trim()
        : '';
    const legacyUrl =
      placement === 'header'
        ? String(placementSettings[ch.headerUrlKey] || '').trim()
        : String(placementSettings[ch.footerUrlKey] || '').trim();
    const url = genUrl || legacyUrl || ch.defaultUrl;
    const enabled = parseBoolFlag(
      placementSettings[ch.toggleKey],
      defaultEnabledIds.includes(ch.id)
    );
    return {
      id: ch.id,
      label: ch.label,
      url,
      enabled,
      isCustom: false,
      toggleKey: ch.toggleKey,
    };
  });

  const custom: ResolvedSocialLink[] = parseCustomSocialLinks(
    generalSettings.customSocialLinks
  ).map((item) => ({
    id: item.id,
    label: item.label.trim() || 'Social',
    url: item.url.trim(),
    enabled: customToggles[item.id] !== undefined ? Boolean(customToggles[item.id]) : true,
    isCustom: true,
  }));

  return [...builtIn, ...custom];
}
