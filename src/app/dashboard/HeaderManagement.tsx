'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  PanelTop,
  Save,
  Eye,
  Monitor,
  Tablet,
  Smartphone,
  Upload,
  Image as ImageIcon,
  RotateCcw,
  Menu,
  Search,
  Share2,
  Sliders,
  Loader2,
  Palette,
} from 'lucide-react';
import { useApp } from '@/components/AppProvider';
import { MediaPickerModal, MediaAsset } from '@/components/MediaPickerModal';
import { formatTopBarDateTime } from '@/lib/prayer-times';
import { parseSocialToggleMap, resolveSocialLinks } from '@/lib/social-links';

interface HeaderCategoryOption {
  id: string;
  slug: string;
  nameEn: string;
  nameDv?: string | null;
}

interface HeaderManagementProps {
  categories: HeaderCategoryOption[];
  initialSettings?: Record<string, any>;
  generalSettings?: Record<string, any>;
  onSaved: () => Promise<void>;
  notify: (msg: string, type?: 'ok' | 'warn' | 'error' | 'success') => void;
  showToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

interface HeaderFormState {
  topBar: boolean;
  topBarDate: boolean;
  topBarSocials: boolean;
  dateDisplayMode: 'both' | 'gregorian' | 'hijri';
  prayerLocation: string;
  showSunsetPrayer: boolean;
  logoUrl: string;
  siteName: string;
  siteNameDv: string;
  tagline: string;
  showFacebook: boolean;
  socialFacebook: string;
  showTelegram: boolean;
  socialTelegram: string;
  showTwitter: boolean;
  socialTwitter: string;
  showViber: boolean;
  socialViber: string;
  showInstagram: boolean;
  socialInstagram: string;
  showYoutube: boolean;
  socialYoutube: string;
  customSocialToggles: Record<string, boolean>;
}

const DEFAULT_HEADER_STATE: HeaderFormState = {
  topBar: true,
  topBarDate: true,
  topBarSocials: true,
  dateDisplayMode: 'both',
  prayerLocation: 'male',
  showSunsetPrayer: true,
  logoUrl: '/ridhali-logo.png',
  siteName: 'RIDHALI',
  siteNameDv: 'ރިދަލި',
  tagline: 'RIDHALI ONLINE MEDIA',
  showFacebook: true,
  socialFacebook: 'https://facebook.com',
  showTelegram: true,
  socialTelegram: 'https://t.me',
  showTwitter: true,
  socialTwitter: 'https://x.com',
  showViber: true,
  socialViber: 'https://viber.com',
  showInstagram: false,
  socialInstagram: '',
  showYoutube: false,
  socialYoutube: '',
  customSocialToggles: {},
};

function parseBool(val: any, fallback: boolean): boolean {
  if (val === undefined || val === null || val === '') return fallback;
  if (typeof val === 'boolean') return val;
  if (val === 'true') return true;
  if (val === 'false') return false;
  return fallback;
}

export function HeaderManagement({
  categories,
  initialSettings,
  generalSettings,
  onSaved,
  notify,
  showToast,
}: HeaderManagementProps) {
  const { isDv, websiteLangSettings, websiteColors } = useApp();
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [saving, setSaving] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const logoInputRef = useRef<HTMLInputElement | null>(null);

  const [form, setForm] = useState<HeaderFormState>(DEFAULT_HEADER_STATE);
  const [liveGeneral, setLiveGeneral] = useState<Record<string, any>>(generalSettings || {});

  // Sync from DB settings (fetching fresh on mount to ensure latest values)
  const applySettings = (hdr: Record<string, any> = {}, gen: Record<string, any> = {}) => {
    setLiveGeneral(gen);
    setForm({
      topBar: parseBool(hdr.topBar, true),
      topBarDate: parseBool(hdr.topBarDate, true),
      topBarSocials: parseBool(hdr.topBarSocials, true),
      dateDisplayMode:
        hdr.dateDisplayMode === 'gregorian' || hdr.dateDisplayMode === 'hijri'
          ? hdr.dateDisplayMode
          : 'both',
      prayerLocation: hdr.prayerLocation || 'male',
      showSunsetPrayer: parseBool(hdr.showSunsetPrayer, true),
      logoUrl: hdr.logoUrl || gen.logoUrl || '/ridhali-logo.png',
      siteName: hdr.siteName || gen.siteTitleEn || 'RIDHALI',
      siteNameDv: hdr.siteNameDv || gen.siteTitleDv || 'ރިދަލި',
      tagline: hdr.tagline || gen.brandSubtitle || 'RIDHALI ONLINE MEDIA',
      showFacebook: parseBool(hdr.showFacebook, true),
      socialFacebook: hdr.socialFacebook ?? 'https://facebook.com',
      showTelegram: parseBool(hdr.showTelegram, true),
      socialTelegram: hdr.socialTelegram ?? 'https://t.me',
      showTwitter: parseBool(hdr.showTwitter, true),
      socialTwitter: hdr.socialTwitter ?? 'https://x.com',
      showViber: parseBool(hdr.showViber, true),
      socialViber: hdr.socialViber ?? 'https://viber.com',
      showInstagram: parseBool(hdr.showInstagram, false),
      socialInstagram: gen.instagram ?? hdr.socialInstagram ?? '',
      showYoutube: parseBool(hdr.showYoutube, false),
      socialYoutube: gen.youtube ?? hdr.socialYoutube ?? '',
      customSocialToggles: parseSocialToggleMap(hdr.customSocialToggles),
    });
  };

  useEffect(() => {
    applySettings(initialSettings || {}, generalSettings || {});
    // Also fetch latest from /api/settings directly so refresh is never stale
    (async () => {
      try {
        const res = await fetch('/api/settings', { cache: 'no-store' });
        if (res.ok) {
          const data = await res.json();
          applySettings(data.allSettings?.header || {}, data.allSettings?.general || {});
        }
      } catch {
        // ignore transient error
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleUploadLogo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingLogo(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/media', { method: 'POST', body: fd });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(data.error || 'Logo upload failed', 'error');
        return;
      }
      const url = data.media?.url || data.url;
      if (url) {
        setForm((prev) => ({ ...prev, logoUrl: url }));
        notify('Logo uploaded — click Save Changes to apply live', 'success');
      }
    } catch {
      showToast('Network error while uploading logo', 'error');
    } finally {
      setUploadingLogo(false);
      if (logoInputRef.current) logoInputRef.current.value = '';
    }
  };

  const handleSave = async () => {
    if (saving) return;
    setSaving(true);
    try {
      const payload = {
        _settingKey: 'header',
        topBar: String(form.topBar),
        topBarDate: String(form.topBarDate),
        topBarSocials: String(form.topBarSocials),
        dateDisplayMode: form.dateDisplayMode,
        prayerLocation: form.prayerLocation,
        showSunsetPrayer: String(form.showSunsetPrayer),
        logoUrl: form.logoUrl.trim() || '/ridhali-logo.png',
        siteName: form.siteName.trim() || 'RIDHALI',
        siteNameDv: form.siteNameDv.trim() || 'ރިދަލި',
        tagline: form.tagline.trim() || 'RIDHALI ONLINE MEDIA',
        showFacebook: String(form.showFacebook),
        socialFacebook: form.socialFacebook.trim(),
        showTelegram: String(form.showTelegram),
        socialTelegram: form.socialTelegram.trim(),
        showTwitter: String(form.showTwitter),
        socialTwitter: form.socialTwitter.trim(),
        showViber: String(form.showViber),
        socialViber: form.socialViber.trim(),
        showInstagram: String(form.showInstagram),
        socialInstagram: form.socialInstagram.trim(),
        showYoutube: String(form.showYoutube),
        socialYoutube: form.socialYoutube.trim(),
        customSocialToggles: JSON.stringify(form.customSocialToggles || {}),
      };

      const res = await fetch('/api/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        showToast(err.error || 'Failed to save header settings', 'error');
        return;
      }

      await onSaved();
      notify('Header settings saved & applied live!', 'success');
    } catch {
      showToast('Network error while saving header settings', 'error');
    } finally {
      setSaving(false);
    }
  };

  // Real website preview values (reflecting actual configured website language, categories, date/prayer, social links & colors)
  const previewLang: 'dv' | 'en' = websiteLangSettings.defaultLanguage === 'dv' ? 'dv' : 'en';
  const previewIsDv = previewLang === 'dv';
  const previewDateTime = formatTopBarDateTime(previewLang, {
    dateMode: form.dateDisplayMode,
    showSunset: form.showSunsetPrayer,
    locationKey: form.prayerLocation || 'male',
  });

  const allSocialLinks = resolveSocialLinks(
    liveGeneral,
    {
      ...form,
      customSocialToggles: form.customSocialToggles,
    },
    'header',
    ['facebook', 'telegram', 'twitter', 'viber']
  );

  const activeSocials = allSocialLinks.filter((s) => s.enabled && Boolean(s.url?.trim()));

  const navAccent = websiteColors?.navbarAccent || '#F37A48';
  const previewBrandTitle = previewIsDv
    ? form.siteNameDv || 'ރިދަލި'
    : form.siteName || 'RIDHALI';

  const socialPlatforms: Array<{
    key: 'Facebook' | 'Telegram' | 'Twitter' | 'Viber' | 'Instagram' | 'Youtube';
    label: string;
    placeholder: string;
    enabledKey: keyof HeaderFormState;
    urlKey: keyof HeaderFormState;
  }> = [
    {
      key: 'Facebook',
      label: 'Facebook',
      placeholder: 'https://facebook.com/ridhali',
      enabledKey: 'showFacebook',
      urlKey: 'socialFacebook',
    },
    {
      key: 'Telegram',
      label: 'Telegram',
      placeholder: 'https://t.me/ridhali',
      enabledKey: 'showTelegram',
      urlKey: 'socialTelegram',
    },
    {
      key: 'Twitter',
      label: 'X (Twitter)',
      placeholder: 'https://x.com/ridhali',
      enabledKey: 'showTwitter',
      urlKey: 'socialTwitter',
    },
    {
      key: 'Viber',
      label: 'Viber',
      placeholder: 'https://viber.com/ridhali',
      enabledKey: 'showViber',
      urlKey: 'socialViber',
    },
    {
      key: 'Instagram',
      label: 'Instagram',
      placeholder: 'https://instagram.com/ridhali',
      enabledKey: 'showInstagram',
      urlKey: 'socialInstagram',
    },
    {
      key: 'Youtube',
      label: 'YouTube',
      placeholder: 'https://youtube.com/@ridhali',
      enabledKey: 'showYoutube',
      urlKey: 'socialYoutube',
    },
  ];

  return (
    <div className="space-y-6">
      {/* 1. Page Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-slate-900 text-white flex items-center justify-center shadow-md shadow-slate-900/10 shrink-0">
            <PanelTop className="w-6 h-6 text-sky-400" />
          </div>
          <div>
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">
              {isDv ? 'ހެޑަރ ބެލެހެއްޓުން' : 'Header Management'}
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              {isDv
                ? 'ވެބްސައިޓްގެ ހެޑަރ ލޯގޯ، ސްލޯގަން އަދި ޓޮޕް ބާރ ބެލެހެއްޓުން.'
                : 'Customize your website header branding, top utility bar, and social links.'}
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={saving}
          onClick={handleSave}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-sm transition active:scale-95 disabled:opacity-60 cursor-pointer self-start sm:self-auto"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          <span>{saving ? 'Saving...' : isDv ? 'ބަދަލުތައް ސޭވްކުރޭ' : 'Save Changes'}</span>
        </button>
      </div>

      {/* 2. REAL WEBSITE HEADER LIVE PREVIEW (Desktop / Tablet / Mobile Switcher matching Footer) */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden p-5 space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-2">
            <Eye className="w-4 h-4 text-slate-700" />
            <span className="text-sm font-bold text-slate-900">
              {isDv ? 'ހެޑަރ ޕްރިވިއު' : 'Header Live Preview'}
            </span>
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-100 text-[10px] font-bold text-emerald-600">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              <span>Matches Live Website</span>
            </span>
          </div>

          {/* Device Switcher (Desktop / Tablet / Mobile — matching Footer) */}
          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200/70 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setPreviewDevice('desktop')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition cursor-pointer ${
                previewDevice === 'desktop'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
              }`}
            >
              <Monitor className="w-3.5 h-3.5" />
              <span>Desktop</span>
            </button>
            <button
              type="button"
              onClick={() => setPreviewDevice('tablet')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition cursor-pointer ${
                previewDevice === 'tablet'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
              }`}
            >
              <Tablet className="w-3.5 h-3.5" />
              <span>Tablet</span>
            </button>
            <button
              type="button"
              onClick={() => setPreviewDevice('mobile')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition cursor-pointer ${
                previewDevice === 'mobile'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span>Mobile</span>
            </button>
          </div>
        </div>

        {/* Viewport Container */}
        <div className="w-full bg-slate-100/70 rounded-xl p-3 border border-slate-200/60 overflow-hidden flex justify-center">
          <div
            dir={previewIsDv ? 'rtl' : 'ltr'}
            className={`transition-all duration-300 rounded-xl overflow-hidden border border-slate-200 shadow-sm bg-white w-full ${
              previewDevice === 'desktop'
                ? 'max-w-full'
                : previewDevice === 'tablet'
                  ? 'max-w-2xl'
                  : 'max-w-sm'
            }`}
          >
            {/* Row 1: Real Top Utility Bar */}
            {form.topBar && (
              <div className="bg-[#0f172a] text-slate-300 text-[11px] py-1.5 px-4 border-b border-slate-800">
                <div className="flex items-center justify-between gap-3">
                  {/* Social Links */}
                  <div className="flex items-center gap-3 overflow-hidden">
                    {form.topBarSocials && activeSocials.length > 0 ? (
                      activeSocials.map((s) => (
                        <span
                          key={s.id}
                          className="text-slate-300 hover:text-sky-400 transition whitespace-nowrap text-[11px]"
                        >
                          {s.label}
                        </span>
                      ))
                    ) : (
                      <span className="text-slate-500 text-[10px]">—</span>
                    )}
                  </div>

                  {/* Real Date & Prayer Time */}
                  {form.topBarDate && previewDevice !== 'mobile' && (
                    <span
                      className={`text-[11px] font-medium text-slate-300 truncate ${
                        previewIsDv ? 'font-thaana' : ''
                      }`}
                    >
                      {previewDateTime}
                    </span>
                  )}
                </div>
              </div>
            )}

            {/* Row 2: Real Main Brand Header */}
            <div className="px-4 py-3 bg-white flex items-center justify-between gap-3">
              {/* Mobile/Tablet Menu Drawer Button (hidden on Desktop matching Navbar lg:hidden) */}
              {previewDevice !== 'desktop' && (
                <div className="p-2 rounded-xl border border-slate-200 text-slate-700 shrink-0">
                  <Menu className="w-4 h-4" />
                </div>
              )}

              {/* Search Input (Desktop & Tablet) */}
              {previewDevice !== 'mobile' && (
                <div className={`relative flex-1 max-w-xs ${previewDevice === 'desktop' ? '' : 'mx-auto'}`}>
                  <input
                    type="text"
                    readOnly
                    placeholder={previewIsDv ? 'ޚަބަރު ހޯއްދަވާ...' : 'Search news...'}
                    dir={previewIsDv ? 'rtl' : 'ltr'}
                    className={`w-full py-1.5 text-xs rounded-full border border-slate-200 bg-slate-50 text-slate-500 pointer-events-none ${
                      previewIsDv ? 'font-thaana text-right pr-9 pl-4' : 'pl-9 pr-4'
                    }`}
                  />
                  <Search
                    className={`w-3.5 h-3.5 text-slate-400 absolute top-1/2 -translate-y-1/2 ${
                      previewIsDv ? 'right-3' : 'left-3'
                    }`}
                  />
                </div>
              )}

              {/* Real Logo + Title + Slogan */}
              <div className="flex items-center gap-3 shrink-0">
                <div className={previewIsDv ? 'text-right' : 'text-left'}>
                  <div
                    className={`font-extrabold text-slate-900 leading-tight ${
                      previewDevice === 'mobile' ? 'text-base' : 'text-lg'
                    } ${previewIsDv ? 'font-thaana' : ''}`}
                  >
                    {previewBrandTitle}
                  </div>
                  {form.tagline && (
                    <div className="text-[9px] font-black tracking-widest text-slate-600 uppercase">
                      {form.tagline}
                    </div>
                  )}
                </div>

                <div className="w-11 h-11 rounded-full bg-white p-0.5 shadow-sm ring-2 ring-slate-200 overflow-hidden shrink-0">
                  <img
                    src={form.logoUrl || '/ridhali-logo.png'}
                    alt={previewBrandTitle}
                    className="w-full h-full object-contain rounded-full"
                  />
                </div>
              </div>
            </div>

            {/* Row 3: Real Primary Category Navigation Bar (Desktop & Tablet) */}
            {previewDevice !== 'mobile' && (
              <div className="bg-[#0b1320] text-white px-4 py-1.5 flex items-center gap-1 overflow-x-auto">
                <span
                  style={{ backgroundColor: navAccent }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-extrabold text-white whitespace-nowrap shrink-0 ${
                    previewIsDv ? 'font-thaana text-sm' : ''
                  }`}
                >
                  {previewIsDv ? 'ފުރަތަމަ ޞަފްޙާ' : 'Home'}
                </span>
                {categories.slice(0, previewDevice === 'tablet' ? 5 : 8).map((cat) => (
                  <span
                    key={cat.id}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-200 whitespace-nowrap shrink-0 ${
                      previewIsDv ? 'font-thaana text-sm' : ''
                    }`}
                  >
                    {previewIsDv ? cat.nameDv || cat.nameEn : cat.nameEn}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 3. Header Branding (Logo & Slogan) + Top Utility Bar Settings */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Card A: Header Branding (Logo & Slogan ONLY) */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs space-y-5">
          <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
            <Palette className="w-4 h-4 text-blue-600" />
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">
                {isDv ? 'ބްރޭންޑިންގް (ލޯގޯ އަދި ސްލޯގަން)' : 'Header Branding'}
              </h3>
              <p className="text-[11px] text-slate-500">
                Customize your website header logo, title, and slogan.
              </p>
            </div>
          </div>

          {/* Logo Upload / Picker */}
          <div className="space-y-2">
            <label className="text-xs font-bold text-slate-700 block">Site Logo</label>
            <div className="flex flex-wrap items-center gap-4 p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
              <div className="w-14 h-14 rounded-full bg-white p-1 border border-slate-200 shadow-2xs flex items-center justify-center overflow-hidden shrink-0">
                <img
                  src={form.logoUrl || '/ridhali-logo.png'}
                  alt="Site Logo"
                  className="w-full h-full object-contain rounded-full"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={logoInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleUploadLogo}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={uploadingLogo}
                  onClick={() => logoInputRef.current?.click()}
                  className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
                >
                  {uploadingLogo ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Upload className="w-3.5 h-3.5" />
                  )}
                  <span>Upload</span>
                </button>

                <button
                  type="button"
                  onClick={() => setPickerOpen(true)}
                  className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer"
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                  <span>Media Library</span>
                </button>

                <button
                  type="button"
                  onClick={() => setForm((prev) => ({ ...prev, logoUrl: '/ridhali-logo.png' }))}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-500 text-xs font-semibold inline-flex items-center gap-1 transition cursor-pointer"
                  title="Reset to default logo"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset</span>
                </button>
              </div>
            </div>
          </div>

          {/* Site Titles (Dhivehi + English) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 block">
                Site Title (Dhivehi)
              </label>
              <input
                type="text"
                dir="rtl"
                value={form.siteNameDv}
                onChange={(e) => setForm((prev) => ({ ...prev, siteNameDv: e.target.value }))}
                placeholder="ރިދަލި"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white font-thaana text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 block">
                Site Title (English)
              </label>
              <input
                type="text"
                value={form.siteName}
                onChange={(e) => setForm((prev) => ({ ...prev, siteName: e.target.value }))}
                placeholder="RIDHALI"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          {/* Slogan / Subtitle */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700 block">
              Slogan / Subtitle
            </label>
            <input
              type="text"
              value={form.tagline}
              onChange={(e) => setForm((prev) => ({ ...prev, tagline: e.target.value }))}
              placeholder="RIDHALI ONLINE MEDIA"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <p className="text-[11px] text-slate-400">
              Displayed right beneath the site title in the public header.
            </p>
          </div>
        </div>

        {/* Card B: Top Utility Bar Settings */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs space-y-5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2.5">
              <Sliders className="w-4 h-4 text-blue-600" />
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">
                  {isDv ? 'ޓޮޕް ބާރ ސެޓިންގްސް' : 'Top Utility Bar Settings'}
                </h3>
                <p className="text-[11px] text-slate-500">
                  Control date format, Maldives prayer time, and top bar visibility.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setForm((prev) => ({ ...prev, topBar: !prev.topBar }))}
              className={`w-11 h-6 rounded-full transition-colors relative focus:outline-none p-0.5 cursor-pointer shrink-0 ${
                form.topBar ? 'bg-blue-600' : 'bg-slate-200'
              }`}
            >
              <div
                className={`w-5 h-5 rounded-full bg-white transition-transform shadow-xs ${
                  form.topBar ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {form.topBar ? (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200/70 cursor-pointer">
                  <span className="text-xs font-bold text-slate-700">Show Date &amp; Prayer Time</span>
                  <input
                    type="checkbox"
                    checked={form.topBarDate}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, topBarDate: e.target.checked }))
                    }
                    className="rounded text-blue-600 cursor-pointer"
                  />
                </label>

                <label className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200/70 cursor-pointer">
                  <span className="text-xs font-bold text-slate-700">Show Social Links</span>
                  <input
                    type="checkbox"
                    checked={form.topBarSocials}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, topBarSocials: e.target.checked }))
                    }
                    className="rounded text-blue-600 cursor-pointer"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700 block">
                    Date Display Format
                  </label>
                  <select
                    value={form.dateDisplayMode}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        dateDisplayMode: e.target.value as 'both' | 'gregorian' | 'hijri',
                      }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold text-xs bg-white text-slate-800"
                  >
                    <option value="both">Both Gregorian &amp; Hijri</option>
                    <option value="gregorian">Gregorian Only</option>
                    <option value="hijri">Hijri Islamic Only</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700 block">
                    Prayer Calculation Region
                  </label>
                  <select
                    value={form.prayerLocation}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, prayerLocation: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold text-xs bg-white text-slate-800"
                  >
                    <option value="male">Male&apos; City &amp; K. Atoll</option>
                    <option value="addu">Addu City (Seenu)</option>
                    <option value="fuvahmulah">Fuvahmulah City (Gnaviyani)</option>
                    <option value="kulhudhuffushi">Kulhudhuffushi City (Haa Dhaalu)</option>
                    <option value="thinadhoo">Thinadhoo City (Gaafu Dhaalu)</option>
                  </select>
                </div>
              </div>

              <label className="flex items-center gap-2.5 cursor-pointer font-bold text-xs text-slate-700 pt-1">
                <input
                  type="checkbox"
                  checked={form.showSunsetPrayer}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, showSunsetPrayer: e.target.checked }))
                  }
                  className="rounded text-blue-600 cursor-pointer"
                />
                <span>Display Sunset / Maghrib Prayer Time</span>
              </label>
            </div>
          ) : (
            <p className="text-xs text-slate-400 italic py-4">
              Top Utility Bar is currently hidden on the public website. Toggle it on above to configure date, prayer time, and top bar social links.
            </p>
          )}
        </div>
      </div>

      {/* 4. Top Bar Social Links (On/Off Toggles synced from General Settings -> Social Media) */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs space-y-5">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2.5">
            <Share2 className="w-4 h-4 text-blue-600" />
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">
                {isDv ? 'ޓޮޕް ބާރ ސޯޝަލް ލިންކްތައް' : 'Top Bar Social Links'}
              </h3>
              <p className="text-[11px] text-slate-500">
                Toggle which social links from General Settings → Social Media appear in the header top bar.
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
          {allSocialLinks.map((social) => {
            const isEnabled = social.enabled;
            const handleToggle = () => {
              if (social.isCustom) {
                setForm((prev) => ({
                  ...prev,
                  customSocialToggles: {
                    ...prev.customSocialToggles,
                    [social.id]: !isEnabled,
                  },
                }));
              } else if (social.toggleKey) {
                const key = social.toggleKey as keyof HeaderFormState;
                setForm((prev) => ({
                  ...prev,
                  [key]: !isEnabled,
                }));
              }
            };
            return (
              <div
                key={social.id}
                className={`p-4 rounded-2xl border transition space-y-1.5 ${
                  isEnabled
                    ? 'bg-white border-slate-200 shadow-2xs'
                    : 'bg-slate-50/70 border-slate-200/60 opacity-75'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-extrabold text-slate-800">{social.label}</span>
                  <button
                    type="button"
                    onClick={handleToggle}
                    className={`w-10 h-5 rounded-full transition-colors relative p-0.5 cursor-pointer shrink-0 ${
                      isEnabled ? 'bg-blue-600' : 'bg-slate-300'
                    }`}
                  >
                    <div
                      className={`w-4 h-4 rounded-full bg-white transition-transform shadow-2xs ${
                        isEnabled ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                <div className="text-[11px] font-mono text-slate-500 truncate">
                  {social.url || 'Not configured in General Settings'}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Media Picker for Header Logo */}
      <MediaPickerModal
        isOpen={pickerOpen}
        onClose={() => setPickerOpen(false)}
        onSelect={(asset: MediaAsset) => {
          setForm((prev) => ({ ...prev, logoUrl: asset.url }));
          setPickerOpen(false);
        }}
        title="Select Header Logo"
        imagesOnly={true}
      />
    </div>
  );
}
