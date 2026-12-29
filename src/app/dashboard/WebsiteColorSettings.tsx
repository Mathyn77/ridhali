'use client';

import React, { useState, useEffect } from 'react';
import { Palette, Check, RotateCcw, Loader2, Sparkles } from 'lucide-react';
import { useApp } from '@/components/AppProvider';
import {
  WebsiteThemeColors,
  DEFAULT_WEBSITE_COLORS,
  WEBSITE_COLOR_PRESETS,
  BREAKING_COLOR_PRESETS,
  normalizeWebsiteColors,
  sanitizeHexColor,
} from '@/lib/theme-colors';

interface WebsiteColorSettingsProps {
  notify: (msg: string, type?: 'ok' | 'warn' | 'error' | 'success') => void;
  showToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
  colors?: WebsiteThemeColors;
  onChange?: (next: WebsiteThemeColors) => void;
}

interface AreaField {
  key: keyof Omit<WebsiteThemeColors, 'allAccent'>;
  title: string;
  description: string;
  previewLabel: string;
}

const COLOR_AREAS: AreaField[] = [
  {
    key: 'navbarAccent',
    title: 'Navigation Bar',
    description: 'Active menu tabs in the desktop header bar and mobile drawer.',
    previewLabel: 'Active Tab',
  },
  {
    key: 'liveblogAccent',
    title: 'Live Blog Update Cards',
    description: 'Timestamp pills (e.g. 02:26), side card borders, and hover links.',
    previewLabel: '02:26',
  },
  {
    key: 'commentAccent',
    title: 'Comment Section',
    description: 'Header icon, required (*) indicators, focus rings, and Submit button.',
    previewLabel: 'Submit Comment',
  },
  {
    key: 'homepageAccent',
    title: 'Homepage & Category Accents',
    description: 'Latest / Most Preferred tabs, category bars, chevrons, and headline hover.',
    previewLabel: 'Latest',
  },
  {
    key: 'breakingAccent',
    title: 'Breaking',
    description: 'Breaking news bar, live coverage strip, and live update cards (e.g. 02:26).',
    previewLabel: 'Breaking',
  },
  {
    key: 'breakingBadgeAccent',
    title: 'Breaking Badge',
    description: 'Live pill badge inside the breaking news strip (e.g. Ridhali Live).',
    previewLabel: 'Live Badge',
  },
];

export function WebsiteColorSettings({
  notify,
  showToast,
  colors: controlledColors,
  onChange,
}: WebsiteColorSettingsProps) {
  const { websiteColors, refreshLanguageSettings } = useApp();
  const [internalColors, setInternalColors] = useState<WebsiteThemeColors>(
    websiteColors || DEFAULT_WEBSITE_COLORS
  );
  const [saving, setSaving] = useState(false);

  const isControlled = Boolean(controlledColors && onChange);
  const colors = isControlled ? controlledColors! : internalColors;

  useEffect(() => {
    if (!isControlled) {
      setInternalColors(normalizeWebsiteColors(websiteColors));
    }
  }, [websiteColors, isControlled]);

  const updateColors = (updater: WebsiteThemeColors | ((prev: WebsiteThemeColors) => WebsiteThemeColors)) => {
    const next = typeof updater === 'function' ? updater(colors) : updater;
    if (isControlled && onChange) {
      onChange(next);
    } else {
      setInternalColors(next);
    }
  };

  const applyToAll = (hex: string) => {
    const clean = sanitizeHexColor(hex, colors.allAccent);
    updateColors((prev) => ({
      allAccent: clean,
      navbarAccent: clean,
      liveblogAccent: clean,
      commentAccent: clean,
      homepageAccent: clean,
      breakingAccent: prev.breakingAccent || DEFAULT_WEBSITE_COLORS.breakingAccent,
      breakingBadgeAccent: prev.breakingBadgeAccent || DEFAULT_WEBSITE_COLORS.breakingBadgeAccent,
    }));
  };

  const setSingleColor = (
    key: keyof Omit<WebsiteThemeColors, 'allAccent'>,
    rawHex: string
  ) => {
    updateColors((prev) => ({
      ...prev,
      [key]: rawHex,
    }));
  };

  const handleSave = async () => {
    if (saving) return;
    const normalized = normalizeWebsiteColors(colors);
    updateColors(normalized);
    setSaving(true);
    try {
      const res = await fetch('/api/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          _settingKey: 'website_colors',
          ...normalized,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        showToast(data.error || 'Failed to save website colors', 'error');
        return;
      }
      await refreshLanguageSettings();
      notify('Website accent colors saved & applied live!', 'success');
    } catch {
      showToast('Network error while saving website colors', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleReset = () => {
    updateColors({ ...DEFAULT_WEBSITE_COLORS });
  };

  return (
    <div className="bg-white rounded-3xl border border-slate-200 p-6 md:p-7 shadow-sm space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-sky-50 text-[#0284C7] flex items-center justify-center shrink-0">
            <Palette className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-extrabold text-slate-900">
              Website Accent Colors
            </h3>
            <p className="text-xs text-slate-500">
              Customize one color for all areas or pick separate colors for Navigation Bar, Live Blog Update Cards, Comment Section, and Homepage &amp; Category Accents.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleReset}
            className="px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Ocean Blue</span>
          </button>

          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm transition disabled:opacity-50 cursor-pointer"
          >
            {saving ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Check className="w-3.5 h-3.5" />
            )}
            <span>Save Colors</span>
          </button>
        </div>
      </div>

      {/* Master "Apply to All" Control */}
      <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-slate-700" />
            <span className="text-xs font-extrabold uppercase tracking-wider text-slate-800">
              Apply One Color to All Areas
            </span>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="color"
              value={sanitizeHexColor(colors.allAccent)}
              onChange={(e) => applyToAll(e.target.value)}
              aria-label="Master color picker"
              className="w-9 h-9 rounded-lg border border-slate-300 bg-white cursor-pointer p-0.5"
            />
            <input
              type="text"
              value={colors.allAccent}
              onChange={(e) => {
                const v = e.target.value;
                if (/^#[0-9a-fA-F]{6}$/.test(v.trim())) {
                  applyToAll(v.trim());
                } else {
                  updateColors((prev) => ({ ...prev, allAccent: v }));
                }
              }}
              placeholder="#0284C7"
              className="w-24 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-mono text-xs uppercase text-slate-800"
            />
            <button
              type="button"
              onClick={() => applyToAll(colors.allAccent)}
              className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition cursor-pointer"
            >
              Apply to All
            </button>
          </div>
        </div>

        {/* Color Preset Choices for All */}
        <div className="flex flex-wrap items-center gap-2">
          {WEBSITE_COLOR_PRESETS.map((preset) => {
            const isAllSelected =
              colors.navbarAccent.toUpperCase() === preset.hex &&
              colors.liveblogAccent.toUpperCase() === preset.hex &&
              colors.commentAccent.toUpperCase() === preset.hex &&
              colors.homepageAccent.toUpperCase() === preset.hex;
            return (
              <button
                key={preset.hex}
                type="button"
                onClick={() => applyToAll(preset.hex)}
                title={`${preset.name} (${preset.hex})`}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-semibold transition cursor-pointer ${
                  isAllSelected
                    ? 'border-slate-900 bg-white text-slate-900 ring-2 ring-slate-900/15'
                    : 'border-slate-200 bg-white/80 text-slate-700 hover:border-slate-400'
                }`}
              >
                <span
                  className="w-3.5 h-3.5 rounded-full border border-black/10 shrink-0"
                  style={{ backgroundColor: preset.hex }}
                />
                <span>{preset.name}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Individual Color Controls for Each of the 4 Areas */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {COLOR_AREAS.map((area) => {
          const val = colors[area.key];
          const safeHex = sanitizeHexColor(val);
          return (
            <div
              key={area.key}
              className="p-4 rounded-2xl border border-slate-200 bg-white space-y-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h4 className="text-xs font-extrabold text-slate-900">{area.title}</h4>
                  <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                    {area.description}
                  </p>
                </div>

                {/* Live Preview Badge */}
                <span
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold shrink-0 shadow-2xs ${
                    area.key === 'breakingBadgeAccent' && safeHex === '#FACC15'
                      ? 'text-slate-950'
                      : 'text-white'
                  }`}
                  style={{ backgroundColor: safeHex }}
                >
                  {area.previewLabel}
                </span>
              </div>

              {/* Custom Picker + Hex Input */}
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={safeHex}
                  onChange={(e) => setSingleColor(area.key, e.target.value.toUpperCase())}
                  aria-label={`${area.title} color picker`}
                  className="w-8 h-8 rounded-lg border border-slate-300 bg-white cursor-pointer p-0.5 shrink-0"
                />
                <input
                  type="text"
                  value={val}
                  onChange={(e) => setSingleColor(area.key, e.target.value)}
                  placeholder="#0284C7"
                  className="w-24 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-slate-50 focus:bg-white font-mono text-xs uppercase text-slate-800"
                />
                <div className="flex flex-wrap items-center gap-1.5 ml-auto">
                  {(area.key === 'breakingAccent' || area.key === 'breakingBadgeAccent'
                    ? BREAKING_COLOR_PRESETS
                    : WEBSITE_COLOR_PRESETS
                  ).map((preset) => {
                    const isPicked = safeHex === preset.hex;
                    return (
                      <button
                        key={preset.hex}
                        type="button"
                        onClick={() => setSingleColor(area.key, preset.hex)}
                        title={`${preset.name} (${preset.hex})`}
                        className={`w-5 h-5 rounded-full border transition cursor-pointer flex items-center justify-center ${
                          isPicked
                            ? 'ring-2 ring-offset-1 ring-slate-900 border-white scale-110'
                            : 'border-black/15 hover:scale-110'
                        }`}
                        style={{ backgroundColor: preset.hex }}
                      >
                        {isPicked && (
                          <Check
                            className={`w-3 h-3 drop-shadow ${
                              preset.hex === '#FACC15' ? 'text-slate-950' : 'text-white'
                            }`}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
