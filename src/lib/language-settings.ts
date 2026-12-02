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
  englishEnabled: true,
  defaultLanguage: 'en',
  direction: 'ltr',
  showSwitcher: false,
  fontDhivehi: 'Faruma, sans-serif',
  fontEnglish: 'Inter, system-ui, sans-serif',
  fontHeadings: 'Inter, system-ui, sans-serif',
  fontBody: 'Inter, system-ui, sans-serif',
  fontNav: 'Inter, system-ui, sans-serif',
  fontButtons: 'Inter, system-ui, sans-serif',
};

export const DEFAULT_ADMIN_LANG_SETTINGS: AdminLanguageSettings = {
  englishEnabled: true,
  dhivehiEnabled: true,
  defaultLanguage: 'en',
  direction: 'ltr',
  showSwitcher: true,
  fontEnglish: 'Inter, system-ui, sans-serif',
  fontDhivehi: 'Faruma, sans-serif',
  fontHeadings: 'Inter, system-ui, sans-serif',
  fontBody: 'Inter, system-ui, sans-serif',
  fontNav: 'Inter, system-ui, sans-serif',
  fontButtons: 'Inter, system-ui, sans-serif',
};

