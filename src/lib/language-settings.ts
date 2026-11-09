export interface WebsiteLanguageSettings {
  dhivehiEnabled: boolean;
  englishEnabled: boolean;
  defaultLanguage: 'dv' | 'en';
  direction: 'rtl' | 'ltr';
  showSwitcher: boolean;
  fontDhivehi: string;
  fontEnglish: string;
  fontHeadings: string;
  fontBody: string;
  fontNav: string;
  fontButtons: string;
  publishedAt?: string;
  updatedAt?: string;
}

export interface AdminLanguageSettings {
  englishEnabled: boolean;
  dhivehiEnabled: boolean;
  defaultLanguage: 'en' | 'dv';
  direction: 'ltr' | 'rtl';
  showSwitcher: boolean;
  fontEnglish: string;
  fontDhivehi: string;
  fontHeadings: string;
  fontBody: string;
  fontNav: string;
  fontButtons: string;
  appliedAt?: string;
  updatedAt?: string;
}

export const DEFAULT_WEBSITE_LANG_SETTINGS: WebsiteLanguageSettings = {
  dhivehiEnabled: true,
  englishEnabled: false,
  defaultLanguage: 'dv',
  direction: 'rtl',
  showSwitcher: false,
  fontDhivehi: 'Faruma, "MV Waheed", "Noto Sans Thaana", sans-serif',
  fontEnglish: 'Inter, system-ui, sans-serif',
  fontHeadings: 'Faruma, "MV Waheed", sans-serif',
  fontBody: 'Faruma, "Noto Sans Thaana", sans-serif',
  fontNav: 'Faruma, sans-serif',
  fontButtons: 'Faruma, sans-serif',
};

export const DEFAULT_ADMIN_LANG_SETTINGS: AdminLanguageSettings = {
  englishEnabled: true,
  dhivehiEnabled: false,
  defaultLanguage: 'en',
  direction: 'ltr',
  showSwitcher: false,
  fontEnglish: 'Inter, system-ui, sans-serif',
  fontDhivehi: 'Faruma, "MV Waheed", "Noto Sans Thaana", sans-serif',
  fontHeadings: 'Inter, system-ui, sans-serif',
  fontBody: 'Inter, system-ui, sans-serif',
  fontNav: 'Inter, system-ui, sans-serif',
  fontButtons: 'Inter, system-ui, sans-serif',
};

