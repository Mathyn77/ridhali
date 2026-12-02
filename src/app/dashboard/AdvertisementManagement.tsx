'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  ArrowLeft,
  Plus,
  PlusCircle,
  Circle,
  Search,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Upload,
  ImageIcon,
  Loader2,
  Code2,
  Check,
  X,
  Megaphone,
} from 'lucide-react';
import { MediaPickerModal, MediaAsset } from '@/components/MediaPickerModal';
import {
  AdCategoryInput,
  AdSlotDefinition,
  AdSlotThirdPartyConfig,
  AdvertisementRecord,
  buildAdSlots,
  normalizePlacement,
} from '@/lib/advertisement-types';
import {
  ContentQuickActions,
  ContentManagementSection,
  StatusDonutCard,
} from './ContentSidebarWidgets';

interface AdvertisementManagementProps {
  isDv: boolean;
  adsList: AdvertisementRecord[];
  categories: AdCategoryInput[];
  loadAdvertisements: () => Promise<void>;
  openDeleteDialog: (opts: {
    itemType: 'ad';
    recordId: string;
    recordName: string;
    onConfirm: () => Promise<void>;
  }) => void;
  notify: (msg: string, type?: 'ok' | 'warn' | 'error' | 'success') => void;
  showToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
  onNavigateSection?: (section: ContentManagementSection) => void;
}

function formatCreatedAt(iso?: string): string {
  if (!iso) return '—';
  try {
    const d = new Date(iso);
    const day = d.getDate();
    const month = d.toLocaleString('en-US', { month: 'long' });
    const year = d.getFullYear();
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    return `${day} ${month} ${year} ${hh}:${mm}`;
  } catch {
    return iso;
  }
}

export function AdvertisementManagement({
  isDv,
  adsList,
  categories,
  loadAdvertisements,
  openDeleteDialog,
  notify,
  showToast,
  onNavigateSection,
}: AdvertisementManagementProps) {
  // Navigation between the 3 views:
  // 'slots'  -> Ads Manager slot list (Screenshots 1-3)
  // 'manage' -> Manage Ad Slot: <slot> (Screenshot 4)
  // 'form'   -> Add New Ad / Edit Ad (Screenshot 5)
  const [view, setView] = useState<'slots' | 'manage' | 'form'>('slots');
  const [activeSlotKey, setActiveSlotKey] = useState<string | null>(null);

  // Slot list pagination & search
  const [slotSearch, setSlotSearch] = useState('');
  const [slotGroupFilter, setSlotGroupFilter] = useState<string>('ALL');
  const [slotPage, setSlotPage] = useState(1);
  const slotsPerPage = 25;

  // Per-slot configs (website visibility + 3rd-party code)
  const [slotConfigs, setSlotConfigs] = useState<Record<string, AdSlotThirdPartyConfig>>({});
  const [togglingSlotKey, setTogglingSlotKey] = useState<string | null>(null);
  const [thirdPartyEnabled, setThirdPartyEnabled] = useState(false);
  const [thirdPartyCode, setThirdPartyCode] = useState('');
  const [savingSlotConfig, setSavingSlotConfig] = useState(false);
  const [showThirdPartySettings, setShowThirdPartySettings] = useState(false);

  // Add / Edit Ad Form State (matching Screenshot 5)
  const [editingAdId, setEditingAdId] = useState<string | null>(null);
  const [customerName, setCustomerName] = useState('');
  const [websiteUrl, setWebsiteUrl] = useState('');
  const [adImageUrl, setAdImageUrl] = useState('');
  const [chosenFileName, setChosenFileName] = useState('');
  const [uploadingImage, setUploadingImage] = useState(false);
  const [savingAd, setSavingAd] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Dynamically generate all ad slots from live categories
  const allSlots: AdSlotDefinition[] = useMemo(() => buildAdSlots(categories), [categories]);

  // Load 3rd-party slot configs and latest ads from /api/ads
  const loadSlotConfigs = async () => {
    try {
      const res = await fetch('/api/ads', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        if (data.slotConfigs && typeof data.slotConfigs === 'object') {
          setSlotConfigs(data.slotConfigs);
        }
      }
    } catch {
      // ignore transient network errors
    }
  };

  useEffect(() => {
    loadAdvertisements();
    loadSlotConfigs();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Group ads by normalized slot key
  const adsBySlot = useMemo(() => {
    const map: Record<string, AdvertisementRecord[]> = {};
    for (const ad of adsList) {
      const norm = normalizePlacement(ad.position);
      if (!map[norm]) map[norm] = [];
      map[norm].push(ad);
    }
    return map;
  }, [adsList]);

  // Filtered slots for View 1
  const filteredSlots = useMemo(() => {
    let list = allSlots;
    if (slotGroupFilter !== 'ALL') {
      list = list.filter((s) => s.group === slotGroupFilter);
    }
    if (slotSearch.trim()) {
      const q = slotSearch.toLowerCase().trim();
      list = list.filter(
        (s) =>
          s.name.toLowerCase().includes(q) ||
          (s.categoryName && s.categoryName.toLowerCase().includes(q))
      );
    }
    return list;
  }, [allSlots, slotGroupFilter, slotSearch]);

  const totalSlotPages = Math.max(1, Math.ceil(filteredSlots.length / slotsPerPage));
  const clampedPage = Math.min(slotPage, totalSlotPages);
  const paginatedSlots = filteredSlots.slice(
    (clampedPage - 1) * slotsPerPage,
    clampedPage * slotsPerPage
  );

  const activeSlot = allSlots.find((s) => s.key === activeSlotKey) || null;
  const activeSlotAds = activeSlotKey ? adsBySlot[normalizePlacement(activeSlotKey)] || [] : [];

  // Navigation handlers
  const openManageSlot = (slotKey: string) => {
    setActiveSlotKey(slotKey);
    const cfg = slotConfigs[slotKey] || { enabled: false, code: '' };
    setThirdPartyEnabled(Boolean(cfg.enabled));
    setThirdPartyCode(cfg.code || '');
    setShowThirdPartySettings(Boolean(cfg.enabled || cfg.code));
    setView('manage');
  };

  const openCreateAdForm = () => {
    setEditingAdId(null);
    setCustomerName('');
    setWebsiteUrl('');
    setAdImageUrl('');
    setChosenFileName('');
    setView('form');
  };

  const openEditAdForm = (ad: AdvertisementRecord) => {
    setEditingAdId(ad.id);
    setCustomerName(ad.advertiser || ad.title || '');
    setWebsiteUrl(ad.destinationUrl || '');
    setAdImageUrl(ad.desktopImageUrl || ad.imageUrl || '');
    setChosenFileName(
      (ad.desktopImageUrl || ad.imageUrl || '').split('/').pop() || 'Current image'
    );
    setView('form');
  };

  // One-click Enable / Disable toggle for whether a slot is shown on the public website
  const handleToggleSlotActive = async (slotKey: string) => {
    if (togglingSlotKey) return;
    const currentCfg = slotConfigs[slotKey] || { enabled: false, code: '', slotActive: true };
    const nextActive = currentCfg.slotActive === false ? true : false;

    setTogglingSlotKey(slotKey);
    // Optimistic update
    setSlotConfigs((prev) => ({
      ...prev,
      [slotKey]: { ...currentCfg, slotActive: nextActive },
    }));

    try {
      const res = await fetch('/api/ads', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          slotKey,
          slotActive: nextActive,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        // Revert on failure
        setSlotConfigs((prev) => ({ ...prev, [slotKey]: currentCfg }));
        showToast(data.error || 'Failed to update slot status', 'error');
        return;
      }
      if (data.slotConfigs) {
        setSlotConfigs(data.slotConfigs);
      }
      notify(
        nextActive
          ? `${slotKey} enabled on website`
          : `${slotKey} disabled on website`,
        'success'
      );
    } catch {
      setSlotConfigs((prev) => ({ ...prev, [slotKey]: currentCfg }));
      showToast('Network error while updating slot status', 'error');
    } finally {
      setTogglingSlotKey(null);
    }
  };

  // Save 3rd-party slot config
  const handleSaveSlotConfig = async () => {
    if (!activeSlotKey) return;
    setSavingSlotConfig(true);
    try {
      const res = await fetch('/api/ads', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          slotKey: activeSlotKey,
          enabled: thirdPartyEnabled,
          code: thirdPartyCode,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Failed to save 3rd party slot settings', 'error');
        return;
      }
      if (data.slotConfigs) {
        setSlotConfigs(data.slotConfigs);
      } else {
        setSlotConfigs((prev) => ({
          ...prev,
          [activeSlotKey]: { enabled: thirdPartyEnabled, code: thirdPartyCode },
        }));
      }
      notify(`Updated 3rd party ad settings for ${activeSlotKey}`, 'success');
    } catch {
      showToast('Network error while saving slot settings', 'error');
    } finally {
      setSavingSlotConfig(false);
    }
  };

  // Upload Ad Image file directly to /api/media
  const handleImageFileUpload = async (file: File | null) => {
    if (!file) return;
    setChosenFileName(file.name);
    setUploadingImage(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('visibility', 'PUBLIC');

      const res = await fetch('/api/media', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (!res.ok || !data.media?.url) {
        showToast(data.error || 'Failed to upload ad image', 'error');
        return;
      }
      setAdImageUrl(data.media.url);
      notify('Ad image uploaded', 'success');
    } catch {
      showToast('Network error during image upload', 'error');
    } finally {
      setUploadingImage(false);
    }
  };

  // Create or Update Ad inside the active slot
  const handleSubmitAd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSlotKey || savingAd || uploadingImage) return;

    const cleanName = customerName.trim();
    let cleanUrl = websiteUrl.trim();
    const cleanImage = adImageUrl.trim();

    if (!cleanName) {
      showToast('Customer Name is required', 'error');
      return;
    }
    if (!cleanUrl) {
      showToast('Website URL is required', 'error');
      return;
    }
    if (!/^https?:\/\//i.test(cleanUrl) && !cleanUrl.startsWith('/')) {
      cleanUrl = `https://${cleanUrl}`;
    }
    if (!cleanImage) {
      showToast('Please upload or select an Ad Image', 'error');
      return;
    }

    setSavingAd(true);
    try {
      const payload = {
        id: editingAdId || undefined,
        title: cleanName,
        advertiser: cleanName,
        destinationUrl: cleanUrl,
        desktopImageUrl: cleanImage,
        imageUrl: cleanImage,
        position: activeSlotKey,
        status: 'Active',
        targetBlank: true,
      };

      const res = await fetch('/api/ads', {
        method: editingAdId ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Failed to save advertisement', 'error');
        return;
      }

      await loadAdvertisements();
      notify(editingAdId ? 'Advertisement updated' : 'Advertisement added', 'success');
      setView('manage');
    } catch {
      showToast('Network error while saving advertisement', 'error');
    } finally {
      setSavingAd(false);
    }
  };

  // Delete Ad with standard confirmation dialog
  const handleDeleteAd = (ad: AdvertisementRecord) => {
    openDeleteDialog({
      itemType: 'ad',
      recordId: ad.id,
      recordName: ad.advertiser || ad.title,
      onConfirm: async () => {
        const res = await fetch(`/api/ads?id=${encodeURIComponent(ad.id)}`, {
          method: 'DELETE',
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.error || 'Failed to delete advertisement');
        }
        await loadAdvertisements();
        notify('Advertisement deleted', 'success');
      },
    });
  };

  // =========================================================================
  // VIEW 3: ADD NEW AD / EDIT AD (Matching Screenshot 5)
  // =========================================================================
  if (view === 'form' && activeSlot) {
    return (
      <div className="space-y-5">
        {/* Top Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
          <div className="flex items-center gap-2.5">
            <PlusCircle className="w-5 h-5 text-slate-600" />
            <h1 className="text-lg font-bold text-slate-800">
              {editingAdId ? 'Edit Ad' : 'Add New Ad'}
            </h1>
            <span className="px-2.5 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-xs font-mono text-slate-600">
              {activeSlot.name}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setView('manage')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-blue-600 text-xs font-semibold transition cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Ad List</span>
          </button>
        </div>

        {/* Add / Edit Ad Form Card */}
        <form
          onSubmit={handleSubmitAd}
          className="bg-white rounded-xl border border-slate-200 shadow-xs p-6 space-y-5"
        >
          {/* Customer Name */}
          <div className="space-y-1.5">
            <label
              htmlFor="ad-customer-name"
              className="block text-sm font-medium text-slate-700"
            >
              Customer Name
            </label>
            <input
              id="ad-customer-name"
              type="text"
              required
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="e.g. Hajj Corporation"
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
            />
          </div>

          {/* Website URL */}
          <div className="space-y-1.5">
            <label
              htmlFor="ad-website-url"
              className="block text-sm font-medium text-slate-700"
            >
              Website URL
            </label>
            <input
              id="ad-website-url"
              type="text"
              required
              value={websiteUrl}
              onChange={(e) => setWebsiteUrl(e.target.value)}
              placeholder="https://example.com"
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
            />
          </div>

          {/* Ad Image */}
          <div className="space-y-2">
            <label className="block text-sm font-medium text-slate-700">Ad Image</label>

            <div className="flex flex-wrap items-center gap-2.5">
              {/* Native-style Choose file bar matching Screenshot 5 */}
              <div className="flex-1 min-w-[260px] flex items-center rounded-lg border border-slate-300 bg-white overflow-hidden">
                <button
                  type="button"
                  disabled={uploadingImage}
                  onClick={() => fileInputRef.current?.click()}
                  className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 border-r border-slate-300 text-xs font-medium text-slate-700 transition cursor-pointer shrink-0 inline-flex items-center gap-1.5"
                >
                  {uploadingImage ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Upload className="w-3.5 h-3.5" />
                  )}
                  <span>{uploadingImage ? 'Uploading...' : 'Choose file'}</span>
                </button>
                <span className="px-3.5 py-2 text-xs text-slate-500 truncate">
                  {chosenFileName || (adImageUrl ? adImageUrl.split('/').pop() : 'No file chosen')}
                </span>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleImageFileUpload(e.target.files?.[0] || null)}
                  className="hidden"
                />
              </div>

              {/* Optional Media Library Picker */}
              <button
                type="button"
                onClick={() => setPickerOpen(true)}
                className="px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 transition cursor-pointer"
              >
                <ImageIcon className="w-3.5 h-3.5 text-blue-600" />
                <span>Media Library</span>
              </button>
            </div>

            {/* Live Image Preview */}
            {adImageUrl && (
              <div className="mt-3 p-3 rounded-lg bg-slate-50 border border-slate-200 inline-flex flex-col gap-2 max-w-md">
                <div className="flex items-center justify-between gap-4 text-[11px] text-slate-500">
                  <span className="font-medium truncate">Preview</span>
                  <button
                    type="button"
                    onClick={() => {
                      setAdImageUrl('');
                      setChosenFileName('');
                    }}
                    className="text-rose-600 hover:underline inline-flex items-center gap-0.5 cursor-pointer"
                  >
                    <X className="w-3 h-3" /> Remove
                  </button>
                </div>
                <img
                  src={adImageUrl}
                  alt={customerName || 'Ad preview'}
                  className="max-h-48 max-w-full object-contain rounded border border-slate-200 bg-white"
                />
              </div>
            )}
          </div>

          {/* Submit Button */}
          <div className="pt-2">
            <button
              type="submit"
              disabled={savingAd || uploadingImage}
              className="px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold shadow-xs transition disabled:opacity-50 inline-flex items-center gap-2 cursor-pointer"
            >
              {savingAd && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{editingAdId ? 'Update Ad' : 'Add Ad'}</span>
            </button>
          </div>
        </form>

        <MediaPickerModal
          isOpen={pickerOpen}
          onClose={() => setPickerOpen(false)}
          onSelect={(asset: MediaAsset) => {
            setAdImageUrl(asset.url);
            setChosenFileName(asset.filename);
          }}
          title="Select Ad Image"
          imagesOnly={true}
        />
      </div>
    );
  }

  // =========================================================================
  // VIEW 2: MANAGE AD SLOT (Matching Screenshot 4)
  // =========================================================================
  if (view === 'manage' && activeSlot) {
    const activeSlotIsEnabled = slotConfigs[activeSlot.key]?.slotActive !== false;
    const activeSlotToggling = togglingSlotKey === activeSlot.key;
    return (
      <div className="space-y-5">
        {/* Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
          <div className="flex items-center gap-2.5">
            <Circle className="w-4 h-4 text-slate-500" />
            <h1 className="text-lg font-bold text-slate-800">
              Manage Ad Slot : <span className="font-semibold text-slate-900">{activeSlot.name}</span>
            </h1>
            <button
              type="button"
              disabled={activeSlotToggling}
              onClick={() => handleToggleSlotActive(activeSlot.key)}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-semibold border transition cursor-pointer disabled:opacity-60 ${
                activeSlotIsEnabled
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-700 hover:bg-emerald-100'
                  : 'bg-rose-50 border-rose-200 text-rose-700 hover:bg-rose-100'
              }`}
            >
              {activeSlotToggling ? (
                <Loader2 className="w-3 h-3 animate-spin" />
              ) : (
                <span
                  className={`w-2 h-2 rounded-full ${
                    activeSlotIsEnabled ? 'bg-emerald-500' : 'bg-rose-500'
                  }`}
                />
              )}
              <span>{activeSlotIsEnabled ? 'Enabled on Website' : 'Disabled on Website'}</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setView('slots');
                setActiveSlotKey(null);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-blue-600 text-xs font-semibold transition cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Ad List</span>
            </button>

            <button
              type="button"
              onClick={openCreateAdForm}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-100 hover:bg-blue-600 text-blue-600 hover:text-white border border-blue-200 text-xs font-semibold transition cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create</span>
            </button>
          </div>
        </div>

        {/* Optional 3rd Party Ads Manager Settings for this Slot */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="px-4 py-3 bg-slate-50/70 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
              <Code2 className="w-4 h-4 text-slate-500" />
              <span>3rd party Ads Manager</span>
              <span
                className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                  thirdPartyEnabled
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : 'bg-slate-100 text-slate-500 border border-slate-200'
                }`}
              >
                {thirdPartyEnabled ? 'Enabled' : 'Disabled'}
              </span>
            </div>

            <button
              type="button"
              onClick={() => setShowThirdPartySettings((v) => !v)}
              className="text-xs font-semibold text-blue-600 hover:underline cursor-pointer"
            >
              {showThirdPartySettings ? 'Hide Settings' : 'Configure 3rd Party Code'}
            </button>
          </div>

          {showThirdPartySettings && (
            <div className="p-4 border-t border-slate-200 space-y-3 text-xs">
              <div className="flex items-center gap-3">
                <label className="font-semibold text-slate-700">Status:</label>
                <select
                  value={thirdPartyEnabled ? 'enable' : 'disable'}
                  onChange={(e) => setThirdPartyEnabled(e.target.value === 'enable')}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-800"
                >
                  <option value="disable">Disable</option>
                  <option value="enable">Enable</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-slate-700 block">
                  Ad Code (HTML / AdSense / Script snippet)
                </label>
                <textarea
                  rows={3}
                  value={thirdPartyCode}
                  onChange={(e) => setThirdPartyCode(e.target.value)}
                  placeholder="Paste 3rd party ad code here..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white font-mono text-xs text-slate-800 focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <button
                  type="button"
                  disabled={savingSlotConfig}
                  onClick={handleSaveSlotConfig}
                  className="px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold inline-flex items-center gap-1.5 transition disabled:opacity-50 cursor-pointer"
                >
                  {savingSlotConfig ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Check className="w-3.5 h-3.5" />
                  )}
                  <span>Save Slot Settings</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Ads Table for this Slot (Matching Screenshot 4) */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-slate-700 text-xs font-bold">
                <th className="py-3.5 px-4 w-12">#</th>
                <th className="py-3.5 px-4">Customer Name</th>
                <th className="py-3.5 px-4">Redirect URL</th>
                <th className="py-3.5 px-4">Asset</th>
                <th className="py-3.5 px-4">Created at</th>
                <th className="py-3.5 px-4 text-right w-40"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {activeSlotAds.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-14 text-center text-slate-500 text-sm">
                    <div className="space-y-3">
                      <p>
                        No ads created in <strong className="text-slate-700">{activeSlot.name}</strong> yet.
                      </p>
                      <button
                        type="button"
                        onClick={openCreateAdForm}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add First Ad</span>
                      </button>
                    </div>
                  </td>
                </tr>
              ) : (
                activeSlotAds.map((ad, index) => (
                  <tr key={ad.id} className="hover:bg-slate-50/60 align-top">
                    <td className="py-4 px-4 text-slate-600 font-medium">{index + 1}</td>
                    <td className="py-4 px-4 font-medium text-slate-900">
                      {ad.advertiser || ad.title}
                    </td>
                    <td className="py-4 px-4 text-slate-700 max-w-[240px] break-all">
                      <a
                        href={ad.destinationUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-slate-700 hover:text-blue-600 hover:underline inline-flex items-center gap-1"
                      >
                        <span>{ad.destinationUrl}</span>
                        <ExternalLink className="w-3 h-3 shrink-0 opacity-60" />
                      </a>
                    </td>
                    <td className="py-4 px-4">
                      {ad.desktopImageUrl || ad.imageUrl ? (
                        <img
                          src={ad.desktopImageUrl || ad.imageUrl}
                          alt={ad.advertiser || ad.title}
                          className="max-h-44 max-w-[280px] object-contain rounded border border-slate-200 bg-slate-50 shadow-2xs"
                        />
                      ) : (
                        <span className="text-xs text-slate-400">No image</span>
                      )}
                    </td>
                    <td className="py-4 px-4 text-slate-600 whitespace-nowrap text-xs">
                      {formatCreatedAt(ad.createdAt)}
                    </td>
                    <td className="py-4 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditAdForm(ad)}
                          className="px-3.5 py-1.5 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition cursor-pointer"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteAd(ad)}
                          className="px-3.5 py-1.5 rounded-md bg-red-600 hover:bg-red-700 text-white text-xs font-semibold transition cursor-pointer"
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  // =========================================================================
  // VIEW 1: ADS MANAGER SLOT LIST (Matching Screenshots 1, 2, 3)
  // =========================================================================
  return (
    <div className="space-y-4">
      {/* Header & Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-slate-900 text-white flex items-center justify-center shadow-md shadow-slate-900/10 shrink-0">
            <Megaphone className="w-6 h-6 text-sky-400" />
          </div>
          <div>
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">Ads Manager</h1>
            <p className="text-xs text-slate-500 mt-0.5">
              {allSlots.length} total slots (automatically synced with your {categories.length}{' '}
              categories) • {adsList.length} ad{adsList.length === 1 ? '' : 's'} created
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={slotSearch}
              onChange={(e) => {
                setSlotSearch(e.target.value);
                setSlotPage(1);
              }}
              placeholder="Search slots..."
              className="pl-8 pr-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs text-slate-800 focus:outline-none focus:border-blue-500 w-52"
            />
          </div>

          <select
            value={slotGroupFilter}
            onChange={(e) => {
              setSlotGroupFilter(e.target.value);
              setSlotPage(1);
            }}
            className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-700 focus:outline-none focus:border-blue-500"
          >
            <option value="ALL">All Locations</option>
            <option value="Homepage">Homepage</option>
            <option value="Homepage Categories">Homepage Category Banners</option>
            <option value="Category Top">Category Top Banners</option>
            <option value="Category Side">Category Hero Side Slots</option>
            <option value="Category Below Latest">Category Below Latest Banners</option>
            <option value="News View">News View (All Articles)</option>
            <option value="Live Blog">Live Blog</option>
          </select>
        </div>
      </div>

      {/* Main Workspace Grid (Left 9 cols Slots Table, Right 3 cols Quick Actions & Status) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-9 bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-slate-700 text-xs font-bold">
                <th className="py-3.5 px-5 w-16">#</th>
                <th className="py-3.5 px-4">Name</th>
                <th className="py-3.5 px-4">Show on Website</th>
                <th className="py-3.5 px-4">Code</th>
                <th className="py-3.5 px-5 text-right w-32"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/80">
              {paginatedSlots.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-slate-500 text-sm">
                    No ad slots match your search.
                  </td>
                </tr>
              ) : (
                paginatedSlots.map((slot, idx) => {
                  const rowNumber = (clampedPage - 1) * slotsPerPage + idx + 1;
                  const cfg = slotConfigs[slot.key];
                  const isSlotEnabled = cfg?.slotActive !== false;
                  const isToggling = togglingSlotKey === slot.key;
                  const codeSnippet = cfg?.code?.trim() || '';
                  const slotAdsCount = (adsBySlot[normalizePlacement(slot.key)] || []).length;

                  return (
                    <tr key={slot.key} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-5 text-slate-600 text-xs font-medium">
                        {rowNumber}
                      </td>
                      <td className="py-3 px-4 text-slate-800 text-[13px]">
                        <div className="flex items-center gap-2">
                          <span className="font-medium">{slot.name}</span>
                          {slotAdsCount > 0 && (
                            <span className="px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 text-[11px] font-semibold">
                              {slotAdsCount} {slotAdsCount === 1 ? 'ad' : 'ads'}
                            </span>
                          )}
                        </div>
                        {slot.description && (
                          <div className="text-[11px] text-slate-400 mt-0.5">
                            {slot.description}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs">
                        <button
                          type="button"
                          disabled={isToggling}
                          onClick={() => handleToggleSlotActive(slot.key)}
                          title={
                            isSlotEnabled
                              ? 'Currently shown on website — click to disable'
                              : 'Currently hidden on website — click to enable'
                          }
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold border transition cursor-pointer disabled:opacity-60 ${
                            isSlotEnabled
                              ? 'bg-emerald-50 border-emerald-300 text-emerald-700 hover:bg-emerald-100'
                              : 'bg-rose-50 border-rose-200 text-rose-700 hover:bg-rose-100'
                          }`}
                        >
                          {isToggling ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <span
                              className={`w-2 h-2 rounded-full ${
                                isSlotEnabled ? 'bg-emerald-500' : 'bg-rose-500'
                              }`}
                            />
                          )}
                          <span>{isSlotEnabled ? 'Enabled' : 'Disabled'}</span>
                        </button>
                      </td>
                      <td className="py-3 px-4 text-xs font-mono text-slate-500 max-w-[200px] truncate">
                        {codeSnippet || ''}
                      </td>
                      <td className="py-3 px-5 text-right">
                        <button
                          type="button"
                          onClick={() => openManageSlot(slot.key)}
                          className="px-3.5 py-1.5 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-2xs transition cursor-pointer"
                        >
                          Manage
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer (Matching Screenshot 3) */}
        {totalSlotPages > 1 && (
          <div className="py-4 px-5 border-t border-slate-200 flex items-center justify-center gap-1">
            <button
              type="button"
              disabled={clampedPage <= 1}
              onClick={() => setSlotPage((p) => Math.max(1, p - 1))}
              className="w-8 h-8 rounded border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 disabled:opacity-40 flex items-center justify-center cursor-pointer disabled:cursor-not-allowed"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            {Array.from({ length: totalSlotPages }).map((_, i) => {
              const pageNum = i + 1;
              const isCurrent = pageNum === clampedPage;
              return (
                <button
                  key={pageNum}
                  type="button"
                  onClick={() => setSlotPage(pageNum)}
                  className={`w-8 h-8 rounded border text-xs font-semibold transition cursor-pointer ${
                    isCurrent
                      ? 'bg-red-700 border-red-700 text-white'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {pageNum}
                </button>
              );
            })}

            <button
              type="button"
              disabled={clampedPage >= totalSlotPages}
              onClick={() => setSlotPage((p) => Math.min(totalSlotPages, p + 1))}
              className="w-8 h-8 rounded border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 disabled:opacity-40 flex items-center justify-center cursor-pointer disabled:cursor-not-allowed"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      {/* Right Column (3 cols): Quick Actions & Ad Slot Status */}
      <div className="lg:col-span-3 space-y-6">
        {onNavigateSection && (
          <ContentQuickActions
            currentSection="ads"
            onNavigate={onNavigateSection}
            isDv={isDv}
          />
        )}

        <StatusDonutCard
          title={isDv ? 'އިޝްތިހާރު ސްލޮޓްތަކުގެ ޙާލަތު' : 'Ad Slot Status'}
          total={allSlots.length}
          totalLabel={isDv ? 'ސްލޮޓް' : 'Total'}
          segments={[
            {
              label: isDv ? 'އެކްޓިވް (އިޝްތިހާރު ލާފައި)' : 'Enabled w/ Ads',
              count: allSlots.filter(
                (s) =>
                  slotConfigs[s.key]?.slotActive !== false &&
                  (adsBySlot[normalizePlacement(s.key)] || []).length > 0
              ).length,
              color: '#10b981',
              dotClass: 'bg-emerald-500',
            },
            {
              label: isDv ? 'އެކްޓިވް (ހުސް)' : 'Enabled (Empty)',
              count: allSlots.filter(
                (s) =>
                  slotConfigs[s.key]?.slotActive !== false &&
                  (adsBySlot[normalizePlacement(s.key)] || []).length === 0
              ).length,
              color: '#06b6d4',
              dotClass: 'bg-cyan-500',
            },
            {
              label: isDv ? 'ނިއްވާލާފައި' : 'Disabled',
              count: allSlots.filter((s) => slotConfigs[s.key]?.slotActive === false).length,
              color: '#f43f5e',
              dotClass: 'bg-rose-500',
            },
          ]}
        />
      </div>
      </div>
    </div>
  );
}
