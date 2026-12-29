'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  PanelBottom,
  Save,
  Eye,
  Monitor,
  Tablet,
  Smartphone,
  Upload,
  Image as ImageIcon,
  RotateCcw,
  Share2,
  Palette,
  Mail,
  Link2,
  Plus,
  Trash2,
  Loader2,
} from 'lucide-react';
import { useApp } from '@/components/AppProvider';
import { MediaPickerModal, MediaAsset } from '@/components/MediaPickerModal';
import { parseSocialToggleMap, resolveSocialLinks } from '@/lib/social-links';

export interface FooterQuickLinkItem {
  id: string;
  labelEn: string;
  labelDv: string;
  url: string;
}

interface FooterManagementProps {
  initialSettings?: Record<string, any>;
  generalSettings?: Record<string, any>;
  pages?: Array<{ id: string; slug: string; titleEn: string; titleDv?: string | null }>;
  onSaved: () => Promise<void>;
  notify: (msg: string, type?: 'ok' | 'warn' | 'error' | 'success') => void;
  showToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

interface FooterFormState {
  logoUrl: string;
  siteName: string;
  siteNameDv: string;
  tagline: string;
  aboutDv: string;
  aboutEn: string;
  copyrightDv: string;
  copyrightEn: string;
  email: string;
  phone: string;
  addressDv: string;
  addressEn: string;
  showEmail: boolean;
  showPhone: boolean;
  showAddress: boolean;
  quickLinks: FooterQuickLinkItem[];
  showFacebook: boolean;
  facebook: string;
  showTelegram: boolean;
  telegram: string;
  showTwitter: boolean;
  twitter: string;
  showViber: boolean;
  viber: string;
  showInstagram: boolean;
  instagram: string;
  showYoutube: boolean;
  youtube: string;
  customSocialToggles: Record<string, boolean>;
}

const DEFAULT_QUICK_LINKS: FooterQuickLinkItem[] = [
  {
    id: 'link-privacy',
    labelEn: 'Privacy Policy',
    labelDv: 'ޕްރައިވަސީ ޕޮލިސީ',
    url: '/article/privacy',
  },
  {
    id: 'link-terms',
    labelEn: 'Terms & Conditions',
    labelDv: 'ޚިދުމަތުގެ ޝަރުޠުތައް',
    url: '/article/terms',
  },
];

const DEFAULT_FOOTER_STATE: FooterFormState = {
  logoUrl: '/ridhali-logo.png',
  siteName: 'RIDHALI',
  siteNameDv: 'ރިދަލި',
  tagline: 'RIDHALI ONLINE MEDIA',
  aboutDv:
    'މާލެ - ދިވެހިރާއްޖެ. ރިދަލި އޮންލައިން މީޑިއާ އަކީ ރަޖިސްޓްރީ ކުރެވިގެން ހިންގާ މިނިވަން ޑިޖިޓަލް ނޫހެކެވެ.',
  aboutEn:
    'Male’, Republic of Maldives. Ridhali Online Media is a registered independent digital publication.',
  copyrightDv: 'ރިދަލި މީޑިއާ • ހުރިހާ ޙައްޤެއް ރައްކާތެރިކުރެވިފައި',
  copyrightEn: 'Ridhali Media • All rights reserved.',
  email: 'info@ridhali.mv',
  phone: '+960 9718619',
  addressDv: '',
  addressEn: '',
  showEmail: true,
  showPhone: true,
  showAddress: true,
  quickLinks: DEFAULT_QUICK_LINKS,
  showFacebook: true,
  facebook: 'https://facebook.com',
  showTelegram: true,
  telegram: 'https://t.me',
  showTwitter: true,
  twitter: 'https://x.com',
  showViber: false,
  viber: '',
  showInstagram: false,
  instagram: '',
  showYoutube: false,
  youtube: '',
  customSocialToggles: {},
};

function parseBool(val: any, fallback: boolean): boolean {
  if (val === undefined || val === null || val === '') return fallback;
  if (typeof val === 'boolean') return val;
  if (val === 'true') return true;
  if (val === 'false') return false;
  return fallback;
}

function parseQuickLinks(raw: any): FooterQuickLinkItem[] {
  if (Array.isArray(raw)) {
    return raw.filter((i) => i && (i.labelEn || i.labelDv));
  }
  if (typeof raw === 'string' && raw.trim()) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.filter((i) => i && (i.labelEn || i.labelDv));
      }
    } catch {
      // ignore invalid json
    }
  }
  return DEFAULT_QUICK_LINKS;
}

export function FooterManagement({
  initialSettings,
  generalSettings,
  pages = [],
  onSaved,
  notify,
  showToast,
}: FooterManagementProps) {
  const { isDv, websiteLangSettings } = useApp();
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [saving, setSaving] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const logoInputRef = useRef<HTMLInputElement | null>(null);

  const [newLinkLabelEn, setNewLinkLabelEn] = useState('');
  const [newLinkLabelDv, setNewLinkLabelDv] = useState('');
  const [newLinkUrl, setNewLinkUrl] = useState('');

  const [form, setForm] = useState<FooterFormState>(DEFAULT_FOOTER_STATE);
  const [liveGeneral, setLiveGeneral] = useState<Record<string, any>>(generalSettings || {});

  const applySettings = (ftr: Record<string, any> = {}, gen: Record<string, any> = {}) => {
    setLiveGeneral(gen);
    setForm({
      logoUrl: ftr.logoUrl || gen.logoUrl || '/ridhali-logo.png',
      siteName: ftr.siteName || gen.siteTitleEn || 'RIDHALI',
      siteNameDv: ftr.siteNameDv || gen.siteTitleDv || 'ރިދަލި',
      tagline: ftr.tagline || gen.brandSubtitle || 'RIDHALI ONLINE MEDIA',
      aboutDv: ftr.aboutDv || DEFAULT_FOOTER_STATE.aboutDv,
      aboutEn: ftr.aboutEn || DEFAULT_FOOTER_STATE.aboutEn,
      copyrightDv: ftr.copyrightDv || DEFAULT_FOOTER_STATE.copyrightDv,
      copyrightEn: ftr.copyrightEn || DEFAULT_FOOTER_STATE.copyrightEn,
      email: gen.contactEmail || ftr.email || DEFAULT_FOOTER_STATE.email,
      phone: gen.contactPhone || ftr.phone || DEFAULT_FOOTER_STATE.phone,
      addressDv: gen.contactAddressDv || ftr.addressDv || '',
      addressEn: gen.contactAddressEn || ftr.addressEn || '',
      showEmail: parseBool(ftr.showEmail, true),
      showPhone: parseBool(ftr.showPhone, true),
      showAddress: parseBool(ftr.showAddress, true),
      quickLinks: parseQuickLinks(ftr.quickLinks),
      showFacebook: parseBool(ftr.showFacebook, true),
      facebook: gen.facebook ?? ftr.facebook ?? 'https://facebook.com',
      showTelegram: parseBool(ftr.showTelegram, true),
      telegram: gen.telegram ?? ftr.telegram ?? 'https://t.me',
      showTwitter: parseBool(ftr.showTwitter, true),
      twitter: gen.twitter ?? ftr.twitter ?? 'https://x.com',
      showViber: parseBool(ftr.showViber, false),
      viber: gen.viber ?? ftr.viber ?? '',
      showInstagram: parseBool(ftr.showInstagram, false),
      instagram: gen.instagram ?? ftr.instagram ?? '',
      showYoutube: parseBool(ftr.showYoutube, false),
      youtube: gen.youtube ?? ftr.youtube ?? '',
      customSocialToggles: parseSocialToggleMap(ftr.customSocialToggles),
    });
  };

  useEffect(() => {
    applySettings(initialSettings || {}, generalSettings || {});
    (async () => {
      try {
        const res = await fetch('/api/settings', { cache: 'no-store' });
        if (res.ok) {
          const data = await res.json();
          applySettings(data.allSettings?.footer || {}, data.allSettings?.general || {});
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
        notify('Footer logo uploaded — click Save Changes to apply live', 'success');
      }
    } catch {
      showToast('Network error while uploading logo', 'error');
    } finally {
      setUploadingLogo(false);
      if (logoInputRef.current) logoInputRef.current.value = '';
    }
  };

  const handleAddQuickLink = () => {
    const labelEn = newLinkLabelEn.trim();
    const labelDv = newLinkLabelDv.trim();
    const url = newLinkUrl.trim();
    if ((!labelEn && !labelDv) || !url) {
      showToast('Please enter a link label and URL', 'error');
      return;
    }
    setForm((prev) => ({
      ...prev,
      quickLinks: [
        ...prev.quickLinks,
        {
          id: `link-${Date.now()}`,
          labelEn: labelEn || labelDv,
          labelDv: labelDv || labelEn,
          url,
        },
      ],
    }));
    setNewLinkLabelEn('');
    setNewLinkLabelDv('');
    setNewLinkUrl('');
  };

  const handleRemoveQuickLink = (id: string) => {
    setForm((prev) => ({
      ...prev,
      quickLinks: prev.quickLinks.filter((l) => l.id !== id),
    }));
  };

  const handleSave = async () => {
    if (saving) return;
    setSaving(true);
    try {
      const payload = {
        _settingKey: 'footer',
        logoUrl: form.logoUrl.trim() || '/ridhali-logo.png',
        siteName: form.siteName.trim() || 'RIDHALI',
        siteNameDv: form.siteNameDv.trim() || 'ރިދަލި',
        tagline: form.tagline.trim() || 'RIDHALI ONLINE MEDIA',
        aboutDv: form.aboutDv.trim(),
        aboutEn: form.aboutEn.trim(),
        copyrightDv: form.copyrightDv.trim(),
        copyrightEn: form.copyrightEn.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        addressDv: form.addressDv.trim(),
        addressEn: form.addressEn.trim(),
        showEmail: String(form.showEmail),
        showPhone: String(form.showPhone),
        showAddress: String(form.showAddress),
        quickLinks: form.quickLinks,
        showFacebook: String(form.showFacebook),
        facebook: form.facebook.trim(),
        showTelegram: String(form.showTelegram),
        telegram: form.telegram.trim(),
        showTwitter: String(form.showTwitter),
        twitter: form.twitter.trim(),
        showViber: String(form.showViber),
        viber: form.viber.trim(),
        showInstagram: String(form.showInstagram),
        instagram: form.instagram.trim(),
        showYoutube: String(form.showYoutube),
        youtube: form.youtube.trim(),
        customSocialToggles: JSON.stringify(form.customSocialToggles || {}),
      };

      const res = await fetch('/api/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        showToast(err.error || 'Failed to save footer settings', 'error');
        return;
      }

      await onSaved();
      notify('Footer settings saved & applied live!', 'success');
    } catch {
      showToast('Network error while saving footer settings', 'error');
    } finally {
      setSaving(false);
    }
  };

  // Real website footer preview values (matches Navbar.tsx Footer component 1-to-1)
  const previewLang: 'dv' | 'en' = websiteLangSettings.defaultLanguage === 'dv' ? 'dv' : 'en';
  const previewIsDv = previewLang === 'dv';

  const allSocialLinks = resolveSocialLinks(
    liveGeneral,
    {
      ...form,
      customSocialToggles: form.customSocialToggles,
    },
    'footer',
    ['facebook', 'telegram', 'twitter']
  );

  const activeSocials = allSocialLinks.filter((s) => s.enabled && Boolean(s.url?.trim()));

  const previewBrandTitle = previewIsDv
    ? form.siteNameDv || 'ރިދަލި'
    : form.siteName || 'RIDHALI';
  const previewAbout = previewIsDv
    ? form.aboutDv || DEFAULT_FOOTER_STATE.aboutDv
    : form.aboutEn || DEFAULT_FOOTER_STATE.aboutEn;
  const previewCopyright = previewIsDv
    ? form.copyrightDv || DEFAULT_FOOTER_STATE.copyrightDv
    : form.copyrightEn || DEFAULT_FOOTER_STATE.copyrightEn;
  const previewAddress = previewIsDv ? form.addressDv || form.addressEn : form.addressEn || form.addressDv;

  const socialPlatforms: Array<{
    key: string;
    label: string;
    placeholder: string;
    enabledKey: keyof FooterFormState;
    urlKey: keyof FooterFormState;
  }> = [
    {
      key: 'facebook',
      label: 'Facebook',
      placeholder: 'https://facebook.com/ridhali',
      enabledKey: 'showFacebook',
      urlKey: 'facebook',
    },
    {
      key: 'telegram',
      label: 'Telegram',
      placeholder: 'https://t.me/ridhali',
      enabledKey: 'showTelegram',
      urlKey: 'telegram',
    },
    {
      key: 'twitter',
      label: 'X (Twitter)',
      placeholder: 'https://x.com/ridhali',
      enabledKey: 'showTwitter',
      urlKey: 'twitter',
    },
    {
      key: 'viber',
      label: 'Viber',
      placeholder: 'https://viber.com/ridhali',
      enabledKey: 'showViber',
      urlKey: 'viber',
    },
    {
      key: 'instagram',
      label: 'Instagram',
      placeholder: 'https://instagram.com/ridhali',
      enabledKey: 'showInstagram',
      urlKey: 'instagram',
    },
    {
      key: 'youtube',
      label: 'YouTube',
      placeholder: 'https://youtube.com/@ridhali',
      enabledKey: 'showYoutube',
      urlKey: 'youtube',
    },
  ];

  return (
    <div className="space-y-6">
      {/* 1. Page Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-slate-900 text-white flex items-center justify-center shadow-md shadow-slate-900/10 shrink-0">
            <PanelBottom className="w-6 h-6 text-sky-400" />
          </div>
          <div>
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">
              {isDv ? 'ފުޓަރ ބެލެހެއްޓުން' : 'Footer Management'}
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              {isDv
                ? 'ވެބްސައިޓްގެ ފުޓަރ ބްރޭންޑިންގް، ގުޅޭނެ މަޢުލޫމާތު، ލިންކުތައް އަދި ސޯޝަލް ލިންކުތައް ބެލެހެއްޓުން.'
                : 'Customize your website footer branding, contact info, quick links, and social links.'}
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

      {/* 2. REAL WEBSITE FOOTER LIVE PREVIEW (Desktop / Tablet / Mobile Switcher) */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden p-5 space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-2">
            <Eye className="w-4 h-4 text-slate-700" />
            <span className="text-sm font-bold text-slate-900">
              {isDv ? 'ފުޓަރ ޕްރިވިއު' : 'Footer Live Preview'}
            </span>
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-100 text-[10px] font-bold text-emerald-600">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              <span>Matches Live Website</span>
            </span>
          </div>

          {/* Device Switcher */}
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

        {/* Viewport Container matching exact Navbar.tsx Footer */}
        <div className="w-full bg-slate-100/70 rounded-xl p-3 border border-slate-200/60 overflow-hidden flex justify-center">
          <div
            dir={previewIsDv ? 'rtl' : 'ltr'}
            className={`transition-all duration-300 rounded-xl overflow-hidden bg-[#0b1320] text-slate-300 border border-slate-800 shadow-sm w-full ${
              previewDevice === 'desktop'
                ? 'max-w-full'
                : previewDevice === 'tablet'
                  ? 'max-w-2xl'
                  : 'max-w-sm'
            }`}
          >
            <div className="px-6 py-8">
              <div
                className={`grid gap-8 items-start ${
                  previewDevice === 'mobile' ? 'grid-cols-1' : 'grid-cols-3'
                }`}
              >
                {/* Column 1: Quick Links & Socials */}
                <div className="space-y-3">
                  <h4
                    className={`text-sm font-extrabold text-white uppercase tracking-wider ${
                      previewIsDv ? 'font-thaana text-base' : ''
                    }`}
                  >
                    {previewIsDv ? 'އިތުރު މަޢުލޫމާތު' : 'Quick Links & Legal'}
                  </h4>
                  <div className="flex flex-wrap gap-x-3 gap-y-1.5 text-xs text-slate-400">
                    {form.quickLinks.map((link, idx) => (
                      <React.Fragment key={link.id}>
                        {idx > 0 && <span>•</span>}
                        <span className={previewIsDv ? 'font-thaana' : ''}>
                          {previewIsDv ? link.labelDv || link.labelEn : link.labelEn || link.labelDv}
                        </span>
                      </React.Fragment>
                    ))}
                  </div>
                  {activeSocials.length > 0 && (
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-400 pt-1">
                      {activeSocials.map((s, idx) => (
                        <React.Fragment key={s.id}>
                          {idx > 0 && <span>•</span>}
                          <span>{s.label}</span>
                        </React.Fragment>
                      ))}
                    </div>
                  )}
                </div>

                {/* Column 2: Contact Info */}
                <div className="space-y-3">
                  <h4
                    className={`text-sm font-extrabold text-white uppercase tracking-wider ${
                      previewIsDv ? 'font-thaana text-base' : ''
                    }`}
                  >
                    {previewIsDv ? 'ގުޅުއްވުމަށް' : 'Contact Us'}
                  </h4>
                  <div className="space-y-1.5 text-xs text-slate-400">
                    {form.showEmail && form.email && <div className="font-mono">{form.email}</div>}
                    {form.showPhone && form.phone && (
                      <div dir="ltr" className="font-mono inline-block">
                        {form.phone}
                      </div>
                    )}
                    {form.showAddress && previewAddress && (
                      <div className={previewIsDv ? 'font-thaana' : ''}>{previewAddress}</div>
                    )}
                  </div>
                </div>

                {/* Column 3: Brand Logo, Title, Slogan & About */}
                <div className={`space-y-3 ${previewIsDv ? 'text-right' : ''}`}>
                  <div
                    className={`flex items-center gap-3 ${
                      previewDevice === 'mobile' ? 'justify-start' : 'justify-end'
                    }`}
                  >
                    <div className={previewIsDv ? 'text-right' : 'text-left'}>
                      <div
                        className={`font-bold text-lg text-white leading-tight ${
                          previewIsDv ? 'font-thaana' : ''
                        }`}
                      >
                        {previewBrandTitle}
                      </div>
                      {form.tagline && (
                        <div className="text-[10px] tracking-widest text-slate-400 uppercase">
                          {form.tagline}
                        </div>
                      )}
                    </div>
                    <div className="w-10 h-10 rounded-full bg-white p-0.5 overflow-hidden shrink-0">
                      <img
                        src={form.logoUrl || '/ridhali-logo.png'}
                        alt={previewBrandTitle}
                        className="w-full h-full object-contain rounded-full"
                      />
                    </div>
                  </div>
                  <p
                    className={`text-xs text-slate-400 leading-relaxed ${
                      previewIsDv ? 'font-thaana' : ''
                    }`}
                  >
                    {previewAbout}
                  </p>
                </div>
              </div>

              <div className="mt-7 pt-5 border-t border-slate-800/80 text-xs text-slate-500">
                <span className={previewIsDv ? 'font-thaana' : ''}>
                  © {new Date().getFullYear()} {previewCopyright}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 3. Footer Branding + Contact & Quick Links */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Card A: Footer Branding, About & Copyright */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs space-y-5">
          <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
            <Palette className="w-4 h-4 text-blue-600" />
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">
                {isDv ? 'ފުޓަރ ބްރޭންޑިންގް އަދި ތަޢާރަފު' : 'Footer Branding & About'}
              </h3>
              <p className="text-[11px] text-slate-500">
                Customize your footer logo, title, slogan, about text, and copyright notice.
              </p>
            </div>
          </div>

          {/* Logo Upload / Picker */}
          <div className="space-y-2">
            <label className="text-xs font-bold text-slate-700 block">Footer Logo</label>
            <div className="flex flex-wrap items-center gap-4 p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
              <div className="w-12 h-12 rounded-full bg-white p-1 border border-slate-200 shadow-2xs flex items-center justify-center overflow-hidden shrink-0">
                <img
                  src={form.logoUrl || '/ridhali-logo.png'}
                  alt="Footer Logo"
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
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset</span>
                </button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 block">Site Title (Dhivehi)</label>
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
              <label className="text-xs font-bold text-slate-700 block">Site Title (English)</label>
              <input
                type="text"
                value={form.siteName}
                onChange={(e) => setForm((prev) => ({ ...prev, siteName: e.target.value }))}
                placeholder="RIDHALI"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700 block">Slogan / Subtitle</label>
            <input
              type="text"
              value={form.tagline}
              onChange={(e) => setForm((prev) => ({ ...prev, tagline: e.target.value }))}
              placeholder="RIDHALI ONLINE MEDIA"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700 block">About Text (Dhivehi)</label>
            <textarea
              rows={2}
              dir="rtl"
              value={form.aboutDv}
              onChange={(e) => setForm((prev) => ({ ...prev, aboutDv: e.target.value }))}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white font-thaana text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700 block">About Text (English)</label>
            <textarea
              rows={2}
              value={form.aboutEn}
              onChange={(e) => setForm((prev) => ({ ...prev, aboutEn: e.target.value }))}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 block">Copyright (Dhivehi)</label>
              <input
                type="text"
                dir="rtl"
                value={form.copyrightDv}
                onChange={(e) => setForm((prev) => ({ ...prev, copyrightDv: e.target.value }))}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white font-thaana text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 block">Copyright (English)</label>
              <input
                type="text"
                value={form.copyrightEn}
                onChange={(e) => setForm((prev) => ({ ...prev, copyrightEn: e.target.value }))}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>
        </div>

        {/* Card B: Contact Info + Quick Links & Legal */}
        <div className="space-y-6">
          {/* Contact Information (On/Off Toggles synced from General Settings -> Contact Information) */}
          <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs space-y-4">
            <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
              <Mail className="w-4 h-4 text-blue-600" />
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">
                  {isDv ? 'ގުޅޭނެ މަޢުލޫމާތު' : 'Contact Information'}
                </h3>
                <p className="text-[11px] text-slate-500">
                  Toggle which details from General Settings → Contact Information appear in the footer.
                </p>
              </div>
            </div>

            <div className="space-y-2.5 text-xs">
              {[
                {
                  key: 'showEmail' as const,
                  label: 'Email Address',
                  value: form.email || 'Not configured in General Settings',
                },
                {
                  key: 'showPhone' as const,
                  label: 'Phone Number',
                  value: form.phone || 'Not configured in General Settings',
                },
                {
                  key: 'showAddress' as const,
                  label: 'Office Address',
                  value: previewAddress || 'Not configured in General Settings',
                },
              ].map((item) => {
                const isOn = Boolean(form[item.key]);
                return (
                  <div
                    key={item.key}
                    className={`flex items-center justify-between gap-3 p-3.5 rounded-xl border transition ${
                      isOn
                        ? 'bg-white border-slate-200 shadow-2xs'
                        : 'bg-slate-50/70 border-slate-200/60 opacity-75'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-slate-800">{item.label}</div>
                      <div className="text-[11px] text-slate-500 truncate mt-0.5">{item.value}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setForm((prev) => ({ ...prev, [item.key]: !isOn }))}
                      className={`w-10 h-5 rounded-full transition-colors relative p-0.5 cursor-pointer shrink-0 ${
                        isOn ? 'bg-blue-600' : 'bg-slate-300'
                      }`}
                    >
                      <div
                        className={`w-4 h-4 rounded-full bg-white transition-transform shadow-2xs ${
                          isOn ? 'translate-x-5' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Quick Links & Legal */}
          <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs space-y-4">
            <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
              <Link2 className="w-4 h-4 text-blue-600" />
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">
                  {isDv ? 'ފުޓަރ ލިންކުތައް' : 'Quick Links & Legal'}
                </h3>
                <p className="text-[11px] text-slate-500">
                  Manage page links displayed in the footer.
                </p>
              </div>
            </div>

            {/* Existing Links */}
            <div className="space-y-2">
              {form.quickLinks.map((link) => (
                <div
                  key={link.id}
                  className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200/80 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-bold text-slate-800 flex items-center gap-2 flex-wrap">
                      <span>{link.labelEn}</span>
                      {link.labelDv && link.labelDv !== link.labelEn && (
                        <>
                          <span className="text-slate-300">•</span>
                          <span className="font-thaana text-slate-700">{link.labelDv}</span>
                        </>
                      )}
                    </div>
                    <div className="text-[11px] font-mono text-slate-400 truncate">{link.url}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveQuickLink(link.id)}
                    className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 transition cursor-pointer shrink-0"
                    title="Remove link"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
              {form.quickLinks.length === 0 && (
                <p className="text-xs text-slate-400 italic">No footer links added yet.</p>
              )}
            </div>

            {/* Add Quick Link Row */}
            <div className="pt-3 border-t border-slate-100 space-y-2.5">
              {pages.length > 0 && (
                <select
                  defaultValue=""
                  onChange={(e) => {
                    const selected = pages.find((p) => p.slug === e.target.value);
                    if (selected) {
                      setNewLinkLabelEn(selected.titleEn || selected.slug);
                      setNewLinkLabelDv(selected.titleDv || selected.titleEn || '');
                      setNewLinkUrl(`/article/${selected.slug}`);
                    }
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700"
                >
                  <option value="">Quick-fill from existing CMS Page (optional)...</option>
                  {pages.map((pg) => (
                    <option key={pg.id} value={pg.slug}>
                      {pg.titleEn || pg.titleDv} (/article/{pg.slug})
                    </option>
                  ))}
                </select>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={newLinkLabelEn}
                  onChange={(e) => setNewLinkLabelEn(e.target.value)}
                  placeholder="Label (English) e.g. About Us"
                  className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <input
                  type="text"
                  dir="rtl"
                  value={newLinkLabelDv}
                  onChange={(e) => setNewLinkLabelDv(e.target.value)}
                  placeholder="ނަން (ދިވެހި)"
                  className="px-3 py-2 rounded-xl border border-slate-300 bg-white font-thaana text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={newLinkUrl}
                  onChange={(e) => setNewLinkUrl(e.target.value)}
                  placeholder="URL e.g. /article/about or https://..."
                  className="flex-1 px-3 py-2 rounded-xl border border-slate-300 bg-white font-mono text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <button
                  type="button"
                  onClick={handleAddQuickLink}
                  className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold inline-flex items-center gap-1 transition cursor-pointer shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Link</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 4. Footer Social Links (On/Off Toggles synced from General Settings -> Social Media) */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs space-y-5">
        <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
          <Share2 className="w-4 h-4 text-blue-600" />
          <div>
            <h3 className="text-sm font-extrabold text-slate-900">
              {isDv ? 'ފުޓަރ ސޯޝަލް ލިންކްތައް' : 'Footer Social Links'}
            </h3>
            <p className="text-[11px] text-slate-500">
              Toggle which social links from General Settings → Social Media appear in your website footer.
            </p>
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
                const key = social.toggleKey as keyof FooterFormState;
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

      {/* Media Picker for Footer Logo */}
      <MediaPickerModal
        isOpen={pickerOpen}
        onClose={() => setPickerOpen(false)}
        onSelect={(asset: MediaAsset) => {
          setForm((prev) => ({ ...prev, logoUrl: asset.url }));
          setPickerOpen(false);
        }}
        title="Select Footer Logo"
        imagesOnly={true}
      />
    </div>
  );
}
