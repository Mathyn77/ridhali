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

  const [lang, setLangState] = useState<Language>('dv');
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

  // Determine if switching languages is enabled in the current environment
  const canSwitchLang = useMemo(() => {
    if (isAdminContext) {
      return adminLangSettings.englishEnabled && adminLangSettings.dhivehiEnabled;
    }
    return websiteLangSettings.dhivehiEnabled && websiteLangSettings.englishEnabled;
  }, [isAdminContext, adminLangSettings, websiteLangSettings]);

  const registerTranslationUrls = useCallback((urls: TranslationContextUrls | null) => {
    setTranslationUrls(urls);
  }, []);

  const refreshLanguageSettings = useCallback(async () => {
    try {
      const res = await fetch('/api/settings');
      if (res.ok) {
        const data = await res.json();
        if (data.allSettings?.website_languages) {
          setWebsiteLangSettings(data.allSettings.website_languages);
        }
        if (data.allSettings?.admin_languages) {
          setAdminLangSettings(data.allSettings.admin_languages);
        }
      }
    } catch (e) {
      console.error('Failed to load language settings:', e);
    }
  }, []);

  // Sync active language and direction whenever context or settings change
  useEffect(() => {
    if (isAdminContext) {
      const { englishEnabled, dhivehiEnabled, defaultLanguage } = adminLangSettings;
      let effectiveLang: Language = defaultLanguage || 'en';

      if (englishEnabled && !dhivehiEnabled) {
        effectiveLang = 'en';
      } else if (!englishEnabled && dhivehiEnabled) {
        effectiveLang = 'dv';
      } else if (englishEnabled && dhivehiEnabled) {
        const saved = localStorage.getItem('ridhali_admin_lang') as Language | null;
        if (saved === 'en' || saved === 'dv') {
          effectiveLang = saved;
        }
      }

      setLangState(effectiveLang);
      document.documentElement.lang = effectiveLang;
      document.documentElement.dir = dictionaries[effectiveLang].dir;
    } else {
      const { dhivehiEnabled, englishEnabled, defaultLanguage } = websiteLangSettings;
      let effectiveLang: Language = defaultLanguage || 'dv';

      if (dhivehiEnabled && !englishEnabled) {
        effectiveLang = 'dv';
      } else if (!dhivehiEnabled && englishEnabled) {
        effectiveLang = 'en';
      } else if (dhivehiEnabled && englishEnabled) {
        const saved = localStorage.getItem('ridhali_website_lang') as Language | null;
        if (saved === 'en' || saved === 'dv') {
          effectiveLang = saved;
        }
      }

      setLangState(effectiveLang);
      document.documentElement.lang = effectiveLang;
      document.documentElement.dir = dictionaries[effectiveLang].dir;
    }
  }, [isAdminContext, adminLangSettings, websiteLangSettings]);

  const setLang = useCallback(
    (nextLang: Language) => {
      // Validate that language is enabled in the active environment
      if (isAdminContext) {
        if (nextLang === 'en' && !adminLangSettings.englishEnabled) return;
        if (nextLang === 'dv' && !adminLangSettings.dhivehiEnabled) return;

        localStorage.setItem('ridhali_admin_lang', nextLang);
      } else {
        if (nextLang === 'dv' && !websiteLangSettings.dhivehiEnabled) return;
        if (nextLang === 'en' && !websiteLangSettings.englishEnabled) return;

        localStorage.setItem('ridhali_website_lang', nextLang);
      }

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
    [router, pathname, translationUrls, isAdminContext, adminLangSettings, websiteLangSettings]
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
  }, []);

  useEffect(() => {
    refreshLanguageSettings();
    refreshAuth();
  }, [refreshLanguageSettings, refreshAuth]);

  const t = dictionaries[lang];

  // Configure environment typography custom CSS variables
  const activeTypography = isAdminContext ? adminLangSettings : websiteLangSettings;
  const fontStyleVars = useMemo(() => {
    return {
      '--font-custom-headings': activeTypography.fontHeadings || 'inherit',
      '--font-custom-body': activeTypography.fontBody || 'inherit',
      '--font-custom-nav': activeTypography.fontNav || 'inherit',
      '--font-custom-buttons': activeTypography.fontButtons || 'inherit',
    } as React.CSSProperties;
  }, [activeTypography]);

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
        refreshLanguageSettings,
        canSwitchLang,
        isAdminContext,
      }}
    >
      <div
        dir={t.dir}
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
