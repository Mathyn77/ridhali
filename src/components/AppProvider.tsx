'use client';

import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { Language, dictionaries, Dictionary } from '@/lib/i18n';
import { Permission } from '@/lib/permissions';
import {
  WebsiteLanguageSettings,
  AdminLanguageSettings,
  DEFAULT_WEBSITE_LANG_SETTINGS,
  DEFAULT_ADMIN_LANG_SETTINGS,
} from '@/lib/language-settings';
import {
  WebsiteThemeColors,
  DEFAULT_WEBSITE_COLORS,
  normalizeWebsiteColors,
} from '@/lib/theme-colors';

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  nameDv?: string | null;
  phone?: string | null;
  bio?: string | null;
  bioDv?: string | null;
  avatarUrl?: string | null;
  role: string;
  assignedLanguage?: 'en' | 'dv' | 'both';
  accountStatus?: string;
  mustChangePassword?: boolean;
  createdAt?: string;
  permissions: Permission[];
}

export interface TranslationContextUrls {
  en?: string;
  dv?: string;
}

interface AppContextType {
  lang: Language;
  isDv: boolean;
  dir: 'ltr' | 'rtl';
  t: Dictionary;
  setLang: (lang: Language) => void;
  toggleLang: () => void;
  user: AuthUser | null;
  initialized: boolean;
  loadingAuth: boolean;
  refreshAuth: () => Promise<void>;
  logout: () => Promise<void>;
  registerTranslationUrls: (urls: TranslationContextUrls | null) => void;
  translationUrls: TranslationContextUrls | null;
  websiteLangSettings: WebsiteLanguageSettings;
  adminLangSettings: AdminLanguageSettings;
  websiteColors: WebsiteThemeColors;
  siteThemeMode: 'light' | 'dark';
  refreshLanguageSettings: () => Promise<void>;
  canSwitchLang: boolean;
  isAdminContext: boolean;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();

  const [websiteLangSettings, setWebsiteLangSettings] = useState<WebsiteLanguageSettings>(
    DEFAULT_WEBSITE_LANG_SETTINGS
  );
  const [adminLangSettings, setAdminLangSettings] = useState<AdminLanguageSettings>(
    DEFAULT_ADMIN_LANG_SETTINGS
  );
  const [websiteColors, setWebsiteColors] = useState<WebsiteThemeColors>(
    DEFAULT_WEBSITE_COLORS
  );
  const [siteThemeMode, setSiteThemeMode] = useState<'light' | 'dark'>('light');

  const [lang, setLangState] = useState<Language>('en');
  const [user, setUser] = useState<AuthUser | null>(null);
  const [initialized, setInitialized] = useState<boolean>(true);
  const [loadingAuth, setLoadingAuth] = useState<boolean>(true);
  const [translationUrls, setTranslationUrls] = useState<TranslationContextUrls | null>(null);

  const isAdminContext = useMemo(() => {
    return Boolean(
      pathname?.startsWith('/dashboard') ||
      pathname?.startsWith('/admin') ||
      pathname?.startsWith('/editor') ||
      pathname?.startsWith('/builder')
    );
  }, [pathname]);

  // Language switching is only allowed in the Admin Dashboard; Public Website language is controlled from Admin General Settings
  const canSwitchLang = useMemo(() => {
    if (isAdminContext) {
      return adminLangSettings.englishEnabled && adminLangSettings.dhivehiEnabled;
    }
    return false;
  }, [isAdminContext, adminLangSettings]);

  const registerTranslationUrls = useCallback((urls: TranslationContextUrls | null) => {
    setTranslationUrls(urls);
  }, []);

  const refreshLanguageSettings = useCallback(async () => {
    try {
      const res = await fetch('/api/settings', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        if (data.allSettings?.website_languages) {
          setWebsiteLangSettings({
            ...DEFAULT_WEBSITE_LANG_SETTINGS,
            ...data.allSettings.website_languages,
          });
        }
        if (data.allSettings?.admin_languages) {
          setAdminLangSettings({
            ...DEFAULT_ADMIN_LANG_SETTINGS,
            ...data.allSettings.admin_languages,
          });
        }
        if (data.allSettings?.website_colors) {
          setWebsiteColors(normalizeWebsiteColors(data.allSettings.website_colors));
        }
        const mode = data.allSettings?.general?.themeMode;
        setSiteThemeMode(mode === 'dark' ? 'dark' : 'light');
      }
    } catch (e) {
      console.error('Failed to load language settings:', e);
    }
  }, []);

  // Sync active language and direction whenever context or settings change
  useEffect(() => {
    if (isAdminContext) {
      const { englishEnabled, dhivehiEnabled, defaultLanguage, updatedAt } = adminLangSettings;
      let effectiveLang: Language = defaultLanguage || 'en';

      if (englishEnabled && !dhivehiEnabled) {
        effectiveLang = 'en';
      } else if (!englishEnabled && dhivehiEnabled) {
        effectiveLang = 'dv';
      } else if (englishEnabled && dhivehiEnabled) {
        const saved = localStorage.getItem('ridhali_admin_lang') as Language | null;
        const savedTs = Number(localStorage.getItem('ridhali_admin_lang_ts') || '0');
        const settingsUpdatedAt = updatedAt ? Date.parse(updatedAt) : 0;

        if ((saved === 'en' || saved === 'dv') && (!settingsUpdatedAt || savedTs >= settingsUpdatedAt)) {
          effectiveLang = saved;
        }
      }

      setLangState(effectiveLang);
      document.documentElement.lang = effectiveLang;
      document.documentElement.dir = dictionaries[effectiveLang].dir;
    } else {
      // Public website strictly follows the language configured in Admin Dashboard -> General Settings
      const effectiveLang: Language = websiteLangSettings.defaultLanguage === 'dv' ? 'dv' : 'en';
      setLangState(effectiveLang);
      document.documentElement.lang = effectiveLang;
      document.documentElement.dir = dictionaries[effectiveLang].dir;
    }
  }, [isAdminContext, adminLangSettings, websiteLangSettings]);

  const setLang = useCallback(
    (nextLang: Language) => {
      // Public website language cannot be changed by visitors; only Admin Dashboard supports switching
      if (!isAdminContext) return;

      if (nextLang === 'en' && !adminLangSettings.englishEnabled) return;
      if (nextLang === 'dv' && !adminLangSettings.dhivehiEnabled) return;

      localStorage.setItem('ridhali_admin_lang', nextLang);
      localStorage.setItem('ridhali_admin_lang_ts', String(Date.now()));

      setLangState(nextLang);
      if (typeof window !== 'undefined') {
        document.documentElement.lang = nextLang;
        document.documentElement.dir = dictionaries[nextLang].dir;
      }

      // Context-aware translation navigation: switch directly to corresponding translation URL
      if (translationUrls && translationUrls[nextLang]) {
        const targetUrl = translationUrls[nextLang];
        if (targetUrl && pathname !== targetUrl) {
          router.push(targetUrl);
        }
      }
    },
    [router, pathname, translationUrls, isAdminContext, adminLangSettings]
  );

  const toggleLang = useCallback(() => {
    if (!canSwitchLang) return; // Switcher disabled when only one language is ON
    setLang(lang === 'en' ? 'dv' : 'en');
  }, [lang, setLang, canSwitchLang]);

  const refreshAuth = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/me', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        setUser(data.user || null);
        setInitialized(Boolean(data.initialized));
      }
    } catch (e) {
      console.error('Auth check failed:', e);
    } finally {
      setLoadingAuth(false);
    }
  }, []);

  const logout = useCallback(async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    setUser(null);
    if (typeof window !== 'undefined') {
      window.location.href = '/login';
    }
  }, []);

  useEffect(() => {
    refreshLanguageSettings();
    refreshAuth();
  }, [refreshLanguageSettings, refreshAuth]);

  // Prevent benign DOM Event promise rejections (e.g. HMR chunk/link load events) from triggering `[object Event]` overlay crashes
  useEffect(() => {
    const handleUnhandledRejection = (event: PromiseRejectionEvent) => {
      if (event.reason instanceof Event) {
        event.preventDefault();
      }
    };
    window.addEventListener('unhandledrejection', handleUnhandledRejection);
    return () => window.removeEventListener('unhandledrejection', handleUnhandledRejection);
  }, []);

  const t = dictionaries[lang];

  // Sync configured public website accent colors onto root CSS variables
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement.style;
    root.setProperty('--ridhali-nav-accent', websiteColors.navbarAccent);
    root.setProperty('--ridhali-liveblog-accent', websiteColors.liveblogAccent);
    root.setProperty('--ridhali-comment-accent', websiteColors.commentAccent);
    root.setProperty('--ridhali-homepage-accent', websiteColors.homepageAccent);
    root.setProperty('--ridhali-breaking-accent', websiteColors.breakingAccent);
    root.setProperty('--ridhali-breaking-badge', websiteColors.breakingBadgeAccent);
  }, [websiteColors]);

  // Sync public website Light / Dark mode from General Settings
  const effectiveSiteTheme: 'light' | 'dark' =
    !isAdminContext && siteThemeMode === 'dark' ? 'dark' : 'light';

  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.documentElement.dataset.siteTheme = effectiveSiteTheme;
    document.documentElement.classList.toggle('dark', effectiveSiteTheme === 'dark');
  }, [effectiveSiteTheme]);

  // Load any custom uploaded fonts from /api/fonts so they render live across the website
  useEffect(() => {
    if (typeof document === 'undefined') return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch('/api/fonts', { cache: 'no-store' });
        if (!res.ok || cancelled) return;
        const data = await res.json();
        const fonts: Array<{ name: string; url: string }> = Array.isArray(data.fonts)
          ? data.fonts
          : [];
        const rules = fonts
          .filter((f) => f?.name && f?.url && f.name.toLowerCase() !== 'faruma')
          .map(
            (f) =>
              `@font-face { font-family: '${f.name.replace(/'/g, '')}'; src: url('${f.url}'); font-display: swap; }`
          )
          .join('\n');
        if (!rules || cancelled) return;
        let styleEl = document.getElementById('ridhali-custom-fonts') as HTMLStyleElement | null;
        if (!styleEl) {
          styleEl = document.createElement('style');
          styleEl.id = 'ridhali-custom-fonts';
          document.head.appendChild(styleEl);
        }
        styleEl.textContent = rules;
      } catch {
        // ignore transient font list fetch errors
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Configure environment typography custom CSS variables based on active language
  const activeTypography = isAdminContext ? adminLangSettings : websiteLangSettings;
  const primaryDhivehiFont = useMemo(() => {
    const raw = (websiteLangSettings.fontDhivehi || 'Faruma').split(',')[0].trim();
    return raw.replace(/^['"]|['"]$/g, '') || 'Faruma';
  }, [websiteLangSettings.fontDhivehi]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.documentElement.style.setProperty('--font-dhivehi-custom', `'${primaryDhivehiFont}'`);
  }, [primaryDhivehiFont]);

  const fontStyleVars = useMemo(() => {
    const activeFont =
      lang === 'dv'
        ? `'${primaryDhivehiFont}', 'Faruma', sans-serif`
        : activeTypography.fontEnglish || 'Inter, system-ui, sans-serif';
    return {
      '--font-dhivehi-custom': `'${primaryDhivehiFont}'`,
      '--font-custom-headings': activeFont,
      '--font-custom-body': activeFont,
      '--font-custom-nav': activeFont,
      '--font-custom-buttons': activeFont,
      '--ridhali-nav-accent': websiteColors.navbarAccent,
      '--ridhali-liveblog-accent': websiteColors.liveblogAccent,
      '--ridhali-comment-accent': websiteColors.commentAccent,
      '--ridhali-homepage-accent': websiteColors.homepageAccent,
      '--ridhali-breaking-accent': websiteColors.breakingAccent,
      '--ridhali-breaking-badge': websiteColors.breakingBadgeAccent,
    } as React.CSSProperties;
  }, [activeTypography, lang, primaryDhivehiFont, websiteColors]);

  return (
    <AppContext.Provider
      value={{
        lang,
        isDv: lang === 'dv',
        dir: t.dir,
        t,
        setLang,
        toggleLang,
        user,
        initialized,
        loadingAuth,
        refreshAuth,
        logout,
        registerTranslationUrls,
        translationUrls,
        websiteLangSettings,
        adminLangSettings,
        websiteColors,
        siteThemeMode,
        refreshLanguageSettings,
        canSwitchLang,
        isAdminContext,
      }}
    >
      <div
        dir={t.dir}
        data-site-theme={effectiveSiteTheme}
        style={fontStyleVars}
        className={`min-h-screen flex flex-col transition-colors ${
          lang === 'dv' ? 'font-thaana thaana-text' : 'font-sans'
        }`}
      >
        {children}
      </div>
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
