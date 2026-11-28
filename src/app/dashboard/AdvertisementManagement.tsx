'use client';

import React, { useState } from 'react';
import {
  Megaphone,
  ImageIcon,
  ShieldCheck,
  Pause,
  Play,
  Calendar,
  Eye,
  CheckCircle2,
  AlertCircle,
  Clock,
  ExternalLink,
  Plus,
  Search,
  Filter,
  Columns,
  Layers,
  LayoutGrid,
  ChevronLeft,
  ChevronRight,
  MoreVertical,
  Trash2,
  Edit3,
  X,
  RefreshCw,
  Smartphone,
  Monitor,
  MousePointerClick,
  TrendingUp,
  Sliders,
  Check,
  AlertTriangle,
  Info,
} from 'lucide-react';
import { MediaPickerModal, MediaAsset } from '@/components/MediaPickerModal';
import {
  PLACEMENT_DEFINITIONS,
  AdPlacementKey,
  AdvertisementRecord,
  AdStatus,
  normalizePlacement,
  PlacementMeta,
} from '@/lib/advertisement-types';

interface AdvertisementManagementProps {
  isDv: boolean;
  adsList: any[];
  loadAdvertisements: () => Promise<void>;
  openDeleteDialog: (opts: any) => void;
  notify: (msg: string, type?: 'ok' | 'warn' | 'error' | 'success') => void;
  showToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export function AdvertisementManagement({
  isDv,
  adsList,
  loadAdvertisements,
  openDeleteDialog,
  notify,
  showToast,
}: AdvertisementManagementProps) {
  // Filters & State
  const [adSearchQuery, setAdSearchQuery] = useState<string>('');
  const [adPositionFilter, setAdPositionFilter] = useState<string>('ALL');
  const [adStatusFilter, setAdStatusFilter] = useState<string>('ALL');
  const [adActiveTab, setAdActiveTab] = useState<'all' | 'active' | 'paused' | 'scheduled' | 'expired'>('all');
  const [adCurrentPage, setAdCurrentPage] = useState<number>(1);
  const adPageSize = 10;
  const [selectedAdIds, setSelectedAdIds] = useState<string[]>([]);
  const [adActionMenuOpenId, setAdActionMenuOpenId] = useState<string | null>(null);

  // Modal State
  const [adModalOpen, setAdModalOpen] = useState<boolean>(false);
  const [adEditingId, setAdEditingId] = useState<string | null>(null);
  const [adFormTitle, setAdFormTitle] = useState<string>('');
  const [adFormAdvertiser, setAdFormAdvertiser] = useState<string>('');
  const [adFormDescription, setAdFormDescription] = useState<string>('');
  const [adFormDesktopImageUrl, setAdFormDesktopImageUrl] = useState<string>('');
  const [adFormMobileImageUrl, setAdFormMobileImageUrl] = useState<string>('');
  const [adFormDestinationUrl, setAdFormDestinationUrl] = useState<string>('');
  const [adFormPosition, setAdFormPosition] = useState<AdPlacementKey | string>('homepage_top');
  const [adFormStatus, setAdFormStatus] = useState<'Active' | 'Paused'>('Active');
  const [adFormStartDate, setAdFormStartDate] = useState<string>('');
  const [adFormEndDate, setAdFormEndDate] = useState<string>('');
  const [adFormEnableScheduling, setAdFormEnableScheduling] = useState<boolean>(false);
  const [adFormPriority, setAdFormPriority] = useState<number>(5);
  const [adFormDisplayOrder, setAdFormDisplayOrder] = useState<number>(0);
  const [adFormTargetBlank, setAdFormTargetBlank] = useState<boolean>(true);
  const [adSaving, setAdSaving] = useState<boolean>(false);

  // Media Picker
  const [adPickerOpen, setAdPickerOpen] = useState<boolean>(false);
  const [adPickerTarget, setAdPickerTarget] = useState<'desktop' | 'mobile'>('desktop');

  // Preview Modal
  const [adPreviewModalOpen, setAdPreviewModalOpen] = useState<boolean>(false);
  const [adPreviewItem, setAdPreviewItem] = useState<any | null>(null);
  const [adPreviewDevice, setAdPreviewDevice] = useState<'desktop' | 'mobile'>('desktop');

  // Details Modal
  const [adDetailModalItem, setAdDetailModalItem] = useState<any | null>(null);

  // Statistics
  const totalAdsCount = adsList.length;
  const activeAdsCount = adsList.filter((a) => a.status === 'Active').length;
  const pausedAdsCount = adsList.filter((a) => a.status === 'Paused' || a.status === 'Inactive').length;
  const scheduledAdsCount = adsList.filter((a) => a.status === 'Scheduled').length;
  const expiredAdsCount = adsList.filter((a) => a.status === 'Expired').length;
  const totalImpressionsCount = adsList.reduce((acc, a) => acc + (a.impressions || 0), 0);
  const totalClicksCount = adsList.reduce((acc, a) => acc + (a.clicks || 0), 0);
  const avgCtr =
    totalImpressionsCount > 0
      ? ((totalClicksCount / totalImpressionsCount) * 100).toFixed(2)
      : '0.00';

  // Filtering
  let filtered = adsList;

  if (adActiveTab !== 'all') {
    if (adActiveTab === 'active') {
      filtered = filtered.filter((a) => a.status === 'Active');
    } else if (adActiveTab === 'paused') {
      filtered = filtered.filter((a) => a.status === 'Paused' || a.status === 'Inactive');
    } else if (adActiveTab === 'scheduled') {
      filtered = filtered.filter((a) => a.status === 'Scheduled');
    } else if (adActiveTab === 'expired') {
      filtered = filtered.filter((a) => a.status === 'Expired');
    }
  }

  if (adPositionFilter !== 'ALL') {
    const norm = normalizePlacement(adPositionFilter);
    filtered = filtered.filter(
      (a) => normalizePlacement(a.position) === norm || a.position === adPositionFilter
    );
  }

  if (adStatusFilter !== 'ALL') {
    filtered = filtered.filter((a) => a.status === adStatusFilter);
  }

  if (adSearchQuery.trim()) {
    const q = adSearchQuery.toLowerCase();
    filtered = filtered.filter(
      (a) =>
        a.title?.toLowerCase().includes(q) ||
        a.advertiser?.toLowerCase().includes(q) ||
        a.destinationUrl?.toLowerCase().includes(q) ||
        a.position?.toLowerCase().includes(q)
    );
  }

  const totalFiltered = filtered.length;
  const totalPages = Math.max(1, Math.ceil(totalFiltered / adPageSize));
  const currentPageClamped = Math.min(adCurrentPage, totalPages);
  const paginatedAds = filtered.slice(
    (currentPageClamped - 1) * adPageSize,
    currentPageClamped * adPageSize
  );

  // Position Capacity & Counts
  const placementCounts: Record<string, { total: number; active: number }> = {};
  for (const def of PLACEMENT_DEFINITIONS) {
    placementCounts[def.key] = { total: 0, active: 0 };
  }
  for (const ad of adsList) {
    const normKey = normalizePlacement(ad.position) as string;
    if (!placementCounts[normKey]) {
      placementCounts[normKey] = { total: 0, active: 0 };
    }
    placementCounts[normKey].total += 1;
    if (ad.status === 'Active') {
      placementCounts[normKey].active += 1;
    }
  }

  const toggleSelectAll = () => {
    if (selectedAdIds.length === paginatedAds.length && paginatedAds.length > 0) {
      setSelectedAdIds([]);
    } else {
      setSelectedAdIds(paginatedAds.map((a) => a.id));
    }
  };

  const toggleSelectAd = (id: string) => {
    if (selectedAdIds.includes(id)) {
      setSelectedAdIds(selectedAdIds.filter((item) => item !== id));
    } else {
      setSelectedAdIds([...selectedAdIds, id]);
    }
  };

  function openCreateModal() {
    setAdEditingId(null);
    setAdFormTitle('');
    setAdFormAdvertiser('');
    setAdFormDescription('');
    setAdFormDesktopImageUrl('');
    setAdFormMobileImageUrl('');
    setAdFormDestinationUrl('');
    setAdFormPosition('homepage_top');
    setAdFormStatus('Active');
    setAdFormStartDate('');
    setAdFormEndDate('');
    setAdFormEnableScheduling(false);
    setAdFormPriority(5);
    setAdFormDisplayOrder(0);
    setAdFormTargetBlank(true);
    setAdModalOpen(true);
  }

  function openEditModal(ad: any) {
    setAdEditingId(ad.id);
    setAdFormTitle(ad.title || '');
    setAdFormAdvertiser(ad.advertiser || '');
    setAdFormDescription(ad.description || '');
    const dImg = ad.desktopImageUrl || ad.imageUrl || '';
    setAdFormDesktopImageUrl(dImg);
    setAdFormMobileImageUrl(ad.mobileImageUrl || '');
    setAdFormDestinationUrl(ad.destinationUrl || '');
    setAdFormPosition(ad.position || 'homepage_top');
    setAdFormStatus(ad.status === 'Paused' || ad.status === 'Inactive' ? 'Paused' : 'Active');
    setAdFormStartDate(ad.startDate || '');
    setAdFormEndDate(ad.endDate || '');
    setAdFormEnableScheduling(Boolean(ad.enableScheduling || ad.startDate || ad.endDate));
    setAdFormPriority(typeof ad.priority === 'number' ? ad.priority : 5);
    setAdFormDisplayOrder(typeof ad.displayOrder === 'number' ? ad.displayOrder : 0);
    setAdFormTargetBlank(ad.targetBlank !== false);
    setAdModalOpen(true);
  }

  function openPreviewModal(ad: any, device: 'desktop' | 'mobile' = 'desktop') {
    setAdPreviewItem(ad);
    setAdPreviewDevice(device);
    setAdPreviewModalOpen(true);
  }

  async function handleSaveAd() {
    if (!adFormTitle.trim()) {
      showToast(isDv ? 'އިޝްތިހާރުގެ ނަން ލާޒިމު' : 'Advertisement title is required', 'error');
      return;
    }
    const desktopImg = adFormDesktopImageUrl.trim();
    if (!desktopImg) {
      showToast(isDv ? 'ޑެސްކްޓޮޕް ބެނަރ ލާޒިމު' : 'Desktop banner image is required', 'error');
      return;
    }
    if (!adFormDestinationUrl.trim()) {
      showToast(isDv ? 'ޔޫ.އާރް.އެލް ލާޒިމު' : 'Destination URL is required', 'error');
      return;
    }
    if (adFormEnableScheduling && adFormStartDate && adFormEndDate && adFormEndDate < adFormStartDate) {
      showToast(isDv ? 'ތާރީޚް ރަނގަޅެއް ނޫން' : 'End Date cannot be earlier than Start Date', 'error');
      return;
    }

    setAdSaving(true);
    try {
      const method = adEditingId ? 'PUT' : 'POST';
      const payload: any = {
        title: adFormTitle.trim(),
        advertiser: adFormAdvertiser.trim(),
        description: adFormDescription.trim(),
        desktopImageUrl: desktopImg,
        imageUrl: desktopImg,
        mobileImageUrl: adFormMobileImageUrl.trim() || undefined,
        destinationUrl: adFormDestinationUrl.trim(),
        position: adFormPosition,
        status: adFormStatus,
        startDate: adFormStartDate || undefined,
        endDate: adFormEndDate || undefined,
        enableScheduling: adFormEnableScheduling,
        priority: Number(adFormPriority) || 5,
        displayOrder: Number(adFormDisplayOrder) || 0,
        targetBlank: adFormTargetBlank,
      };
      if (adEditingId) {
        payload.id = adEditingId;
      }

      const res = await fetch('/api/ads', {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const err = await res.json();
        showToast(err.error || 'Failed to save advertisement', 'error');
        return;
      }

      showToast(
        adEditingId
          ? (isDv ? 'އިޝްތިހާރު އަދާހަމަކުރެވިއްޖެ' : 'Advertisement updated successfully')
          : (isDv ? 'އައު އިޝްތިހާރު އިތުރުކުރެވިއްޖެ' : 'Advertisement created successfully'),
        'success'
      );
      setAdModalOpen(false);
      await loadAdvertisements();
    } catch (err) {
      console.error('Save advertisement error:', err);
      showToast('Error saving advertisement', 'error');
    } finally {
      setAdSaving(false);
    }
  }

  async function handleToggleStatus(ad: any) {
    try {
      const newStatus = ad.status === 'Active' ? 'Paused' : 'Active';
      const res = await fetch('/api/ads', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: ad.id, status: newStatus }),
      });
      if (res.ok) {
        showToast(
          isDv
            ? (newStatus === 'Active' ? 'އިޝްތިހާރު އެކްޓިވޭޓް ކުރެވިއްޖެ' : 'އިޝްތިހާރު މަޑުޖައްސާލެވިއްޖެ')
            : `Advertisement ${newStatus === 'Active' ? 'activated' : 'paused'} successfully`,
          'success'
        );
        await loadAdvertisements();
      }
    } catch {
      showToast('Failed to toggle status', 'error');
    }
  }

  const selectedPlacementMeta = PLACEMENT_DEFINITIONS.find((p) => p.key === adFormPosition);

  return (
    <div className="space-y-6">
      {/* 1. Header with Add Button */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-blue-600 text-white flex items-center justify-center shadow-md">
            <Megaphone className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">
              {isDv ? 'އިޝްތިހާރު ބެލެހެއްޓުން' : 'Advertisement Management'}
            </h1>
            <p className="text-xs text-slate-500 font-medium">
              {isDv
                ? 'ވެބްސައިޓްގެ ހުރިހާ މަޤާމުތަކުގެ ބެނަރތަކާއި އިޝްތިހާރު ކެމްޕޭންތައް ފުރިހަމައަށް ބެލެހެއްޓުން'
                : 'Manage display ads, placements, rotation, schedules, and view performance across all pages.'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={openCreateModal}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-md transition active:scale-95 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{isDv ? 'އައު އިޝްތިހާރެއް އިތުރުކުރޭ' : 'Create Advertisement'}</span>
          </button>
        </div>
      </div>

      {/* 2. Overview Statistics Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Ads */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs flex items-center justify-between">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
              <ImageIcon className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs text-slate-500 font-medium">
                {isDv ? 'ޖުމްލަ އިޝްތިހާރު' : 'Total Campaigns'}
              </div>
              <div className="text-2xl font-black text-slate-900">{totalAdsCount}</div>
            </div>
          </div>
          <span className="text-[11px] font-bold text-blue-700 bg-blue-50 px-2.5 py-0.5 rounded-full">
            {activeAdsCount} Active
          </span>
        </div>

        {/* Active & Paused */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs flex items-center justify-between">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs text-slate-500 font-medium">
                {isDv ? 'ޙަރަކާތްތެރި އިޝްތިހާރު' : 'Active Displays'}
              </div>
              <div className="text-2xl font-black text-slate-900">{activeAdsCount}</div>
            </div>
          </div>
          <span className="text-[11px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full">
            {pausedAdsCount} Paused
          </span>
        </div>

        {/* Total Impressions */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs flex items-center justify-between">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center">
              <Eye className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs text-slate-500 font-medium">
                {isDv ? 'ފެނުނު އަދަދު' : 'Impressions'}
              </div>
              <div className="text-2xl font-black text-slate-900">
                {totalImpressionsCount.toLocaleString()}
              </div>
            </div>
          </div>
          <span className="text-[11px] font-bold text-purple-700 bg-purple-50 px-2 py-0.5 rounded-full flex items-center gap-0.5">
            <TrendingUp className="w-3 h-3" /> Views
          </span>
        </div>

        {/* Total Clicks & CTR */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs flex items-center justify-between">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <MousePointerClick className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs text-slate-500 font-medium">
                {isDv ? 'ކްލިކްސް އަދި ސީ.ޓީ.އާރް' : 'Clicks / CTR'}
              </div>
              <div className="text-2xl font-black text-slate-900">
                {totalClicksCount.toLocaleString()}
              </div>
            </div>
          </div>
          <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full font-mono">
            {avgCtr}% CTR
          </span>
        </div>
      </div>

      {/* 3. Workspace Layout: Main Column + Placement Capacity Widget */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Table & Filter Area */}
        <div className="lg:col-span-8 xl:col-span-9 space-y-4">
          {/* Status Tabs */}
          <div className="flex items-center gap-4 sm:gap-6 border-b border-slate-200 pb-px overflow-x-auto">
            <button
              type="button"
              onClick={() => {
                setAdActiveTab('all');
                setAdCurrentPage(1);
              }}
              className={`pb-2.5 text-xs font-bold flex items-center gap-2 transition border-b-2 -mb-px shrink-0 cursor-pointer ${
                adActiveTab === 'all'
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>{isDv ? 'ހުރިހާ އިޝްތިހާރުތައް' : 'All Campaigns'}</span>
              <span className="text-[10px] font-mono bg-slate-100 text-slate-600 px-1.5 py-0.2 rounded-full">
                {totalAdsCount}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setAdActiveTab('active');
                setAdCurrentPage(1);
              }}
              className={`pb-2.5 text-xs font-bold flex items-center gap-2 transition border-b-2 -mb-px shrink-0 cursor-pointer ${
                adActiveTab === 'active'
                  ? 'border-emerald-600 text-emerald-600'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
              <span>{isDv ? 'ޙަރަކާތްތެރި' : 'Active'}</span>
              <span className="text-[10px] font-mono bg-emerald-50 text-emerald-700 px-1.5 py-0.2 rounded-full">
                {activeAdsCount}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setAdActiveTab('paused');
                setAdCurrentPage(1);
              }}
              className={`pb-2.5 text-xs font-bold flex items-center gap-2 transition border-b-2 -mb-px shrink-0 cursor-pointer ${
                adActiveTab === 'paused'
                  ? 'border-amber-600 text-amber-600'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <Pause className="w-3.5 h-3.5 text-amber-600" />
              <span>{isDv ? 'މަޑުޖައްސާލެވިފައި' : 'Paused'}</span>
              <span className="text-[10px] font-mono bg-amber-50 text-amber-700 px-1.5 py-0.2 rounded-full">
                {pausedAdsCount}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setAdActiveTab('scheduled');
                setAdCurrentPage(1);
              }}
              className={`pb-2.5 text-xs font-bold flex items-center gap-2 transition border-b-2 -mb-px shrink-0 cursor-pointer ${
                adActiveTab === 'scheduled'
                  ? 'border-sky-600 text-sky-600'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <Calendar className="w-3.5 h-3.5 text-sky-600" />
              <span>{isDv ? 'ތާވަލުކުރެވިފައި' : 'Scheduled'}</span>
              <span className="text-[10px] font-mono bg-sky-50 text-sky-700 px-1.5 py-0.2 rounded-full">
                {scheduledAdsCount}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setAdActiveTab('expired');
                setAdCurrentPage(1);
              }}
              className={`pb-2.5 text-xs font-bold flex items-center gap-2 transition border-b-2 -mb-px shrink-0 cursor-pointer ${
                adActiveTab === 'expired'
                  ? 'border-slate-600 text-slate-800'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <Clock className="w-3.5 h-3.5 text-slate-400" />
              <span>{isDv ? 'މުއްދަތު ހަމަވެފައި' : 'Expired'}</span>
              <span className="text-[10px] font-mono bg-slate-100 text-slate-600 px-1.5 py-0.2 rounded-full">
                {expiredAdsCount}
              </span>
            </button>
          </div>

          {/* Filter Bar */}
          <div className="bg-white rounded-2xl border border-slate-200/80 p-3.5 shadow-xs flex flex-wrap items-center justify-between gap-3">
            {/* Search */}
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={adSearchQuery}
                onChange={(e) => {
                  setAdSearchQuery(e.target.value);
                  setAdCurrentPage(1);
                }}
                placeholder={isDv ? 'އިޝްތިހާރު ހޯއްދަވާ...' : 'Search advertisements, advertiser or URL...'}
                className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50/70 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {/* Position Dropdown */}
            <select
              value={adPositionFilter}
              onChange={(e) => {
                setAdPositionFilter(e.target.value);
                setAdCurrentPage(1);
              }}
              className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium max-w-[220px]"
            >
              <option value="ALL">{isDv ? 'ހުރިހާ މަޤާމުތަކެއް' : 'All Placements'}</option>
              <optgroup label="Homepage">
                <option value="homepage_top">Homepage Top Banner (970×250)</option>
                <option value="homepage_below_featured">Below Featured News (728×90)</option>
                <option value="homepage_between_sections">Between News Sections (970×150)</option>
                <option value="homepage_sidebar">Homepage Sidebar (300×250)</option>
                <option value="homepage_above_footer">Above Footer (970×150)</option>
              </optgroup>
              <optgroup label="Category Pages">
                <option value="category_top">Category Top Banner (970×250)</option>
                <option value="category_sidebar">Category Sidebar (300×250)</option>
                <option value="category_between_articles">Between Articles (728×90)</option>
              </optgroup>
              <optgroup label="Article Pages">
                <option value="article_above_content">Above Article Content (728×90)</option>
                <option value="article_within_content">Within Article Content (728×90)</option>
                <option value="article_below_content">Below Article Content (728×90)</option>
                <option value="article_sidebar">Article Sidebar (300×250)</option>
              </optgroup>
            </select>

            {/* Status Dropdown */}
            <select
              value={adStatusFilter}
              onChange={(e) => {
                setAdStatusFilter(e.target.value);
                setAdCurrentPage(1);
              }}
              className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium"
            >
              <option value="ALL">{isDv ? 'ހުރިހާ ޙާލަތެއް' : 'All Statuses'}</option>
              <option value="Active">Active</option>
              <option value="Paused">Paused</option>
              <option value="Scheduled">Scheduled</option>
              <option value="Expired">Expired</option>
            </select>

            {/* Reset */}
            {(adSearchQuery || adPositionFilter !== 'ALL' || adStatusFilter !== 'ALL' || adActiveTab !== 'all') && (
              <button
                type="button"
                onClick={() => {
                  setAdSearchQuery('');
                  setAdPositionFilter('ALL');
                  setAdStatusFilter('ALL');
                  setAdActiveTab('all');
                  setAdCurrentPage(1);
                }}
                className="px-3 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 transition cursor-pointer"
              >
                {isDv ? 'ރީސެޓް' : 'Clear Filters'}
              </button>
            )}
          </div>

          {/* Advertisements Table */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
            <div className="overflow-x-auto min-h-[360px]">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/80 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                    <th className="py-3 px-4 w-10">
                      <input
                        type="checkbox"
                        checked={
                          paginatedAds.length > 0 &&
                          paginatedAds.every((a) => selectedAdIds.includes(a.id))
                        }
                        onChange={toggleSelectAll}
                        className="w-4 h-4 rounded text-blue-600 cursor-pointer"
                      />
                    </th>
                    <th className="py-3 px-4">{isDv ? 'ބެނަރ' : 'Creatives'}</th>
                    <th className="py-3 px-4">{isDv ? 'ކެމްޕޭން' : 'Campaign & Advertiser'}</th>
                    <th className="py-3 px-4">{isDv ? 'މަޤާމް' : 'Placement'}</th>
                    <th className="py-3 px-4">{isDv ? 'ޙާލަތު' : 'Status'}</th>
                    <th className="py-3 px-4">{isDv ? 'ތަރުތީބު' : 'Priority'}</th>
                    <th className="py-3 px-4 text-center">{isDv ? 'ޕާފޯމަންސް' : 'Performance'}</th>
                    <th className="py-3 px-4 text-right">{isDv ? 'ފިޔަވަޅު' : 'Actions'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {paginatedAds.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-16 text-center">
                        <div className="max-w-xs mx-auto space-y-3">
                          <div className="w-12 h-12 rounded-full bg-blue-50 text-blue-600 mx-auto flex items-center justify-center">
                            <Megaphone className="w-6 h-6" />
                          </div>
                          <div className="text-sm font-bold text-slate-900">
                            {isDv ? 'އެއްވެސް އިޝްތިހާރެއް ނުފެނުނު' : 'No Advertisements Found'}
                          </div>
                          <p className="text-xs text-slate-500">
                            {isDv
                              ? 'އައު އިޝްތިހާރެއް އިތުރުކުރުމަށް ތިރީގައިވާ ބަޓަނަށް ފިއްތާލައްވާ'
                              : 'Create your first banner advertisement for the website.'}
                          </p>
                          <button
                            type="button"
                            onClick={openCreateModal}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-xs cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>{isDv ? 'އައު އިޝްތިހާރު' : 'Add New Ad'}</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    paginatedAds.map((ad) => {
                      const isSelected = selectedAdIds.includes(ad.id);
                      const normPos = normalizePlacement(ad.position);
                      const def = PLACEMENT_DEFINITIONS.find((p) => p.key === normPos);
                      const placementLabel = def?.labelEn || ad.position;
                      const placementGroup = def?.group || 'Homepage';
                      const ctrPercent =
                        ad.impressions && ad.impressions > 0
                          ? ((ad.clicks / ad.impressions) * 100).toFixed(1) + '%'
                          : '0.0%';

                      return (
                        <tr
                          key={ad.id}
                          className={`hover:bg-slate-50/70 transition ${
                            isSelected ? 'bg-blue-50/30' : ''
                          }`}
                        >
                          <td className="py-3 px-4">
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => toggleSelectAd(ad.id)}
                              className="w-4 h-4 rounded text-blue-600 cursor-pointer"
                            />
                          </td>

                          {/* Creatives (Desktop + Mobile Indicators) */}
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-2">
                              <div
                                className="w-18 h-10 rounded-lg overflow-hidden bg-slate-100 border border-slate-200 shrink-0 cursor-pointer group relative"
                                onClick={() => openPreviewModal(ad, 'desktop')}
                                title="Click to preview desktop banner"
                              >
                                <img
                                  src={ad.desktopImageUrl || ad.imageUrl}
                                  alt={ad.title}
                                  className="w-full h-full object-cover group-hover:scale-105 transition"
                                />
                                <div className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 transition flex items-center justify-center text-white">
                                  <Eye className="w-3.5 h-3.5" />
                                </div>
                              </div>

                              {ad.mobileImageUrl ? (
                                <div
                                  className="w-7 h-10 rounded-md overflow-hidden bg-slate-100 border border-slate-200 shrink-0 cursor-pointer group relative"
                                  onClick={() => openPreviewModal(ad, 'mobile')}
                                  title="Mobile banner creative (320x100)"
                                >
                                  <img
                                    src={ad.mobileImageUrl}
                                    alt="Mobile Banner"
                                    className="w-full h-full object-cover"
                                  />
                                  <span className="absolute bottom-0 right-0 bg-sky-600 text-[8px] text-white px-0.5 font-bold">
                                    M
                                  </span>
                                </div>
                              ) : (
                                <span
                                  className="text-[9px] text-slate-400 font-mono px-1 py-0.5 bg-slate-100 rounded"
                                  title="Responsive scaling used for mobile"
                                >
                                  Auto
                                </span>
                              )}
                            </div>
                          </td>

                          {/* Title & Advertiser */}
                          <td className="py-3 px-4">
                            <div
                              className="font-bold text-slate-900 hover:text-blue-600 transition cursor-pointer max-w-[220px] truncate"
                              onClick={() => setAdDetailModalItem(ad)}
                            >
                              {ad.title}
                            </div>
                            <div className="flex items-center gap-2 text-[11px] text-slate-500 truncate max-w-[220px]">
                              {ad.advertiser && (
                                <span className="font-semibold text-slate-700 truncate">
                                  {ad.advertiser}
                                </span>
                              )}
                              <a
                                href={ad.destinationUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-slate-400 hover:text-blue-600 flex items-center gap-0.5"
                                title={ad.destinationUrl}
                              >
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            </div>
                          </td>

                          {/* Placement */}
                          <td className="py-3 px-4">
                            <div>
                              <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700 border border-slate-200">
                                {placementGroup}
                              </span>
                              <div className="text-[11px] font-semibold text-slate-800 mt-0.5">
                                {def?.labelEn.split('(')[0] || ad.position}
                              </div>
                              <div className="text-[10px] text-slate-400 font-mono">
                                {def?.desktopSize || 'Adaptive'}
                              </div>
                            </div>
                          </td>

                          {/* Status */}
                          <td className="py-3 px-4">
                            {ad.status === 'Active' ? (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-pulse" />
                                Active
                              </span>
                            ) : ad.status === 'Paused' || ad.status === 'Inactive' ? (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                                <Pause className="w-3 h-3 text-amber-600" />
                                Paused
                              </span>
                            ) : ad.status === 'Scheduled' ? (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-sky-50 text-sky-700 border border-sky-200">
                                <Clock className="w-3 h-3 text-sky-600" />
                                Scheduled
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-slate-100 text-slate-600 border border-slate-200">
                                <AlertCircle className="w-3 h-3 text-slate-400" />
                                Expired
                              </span>
                            )}
                          </td>

                          {/* Priority & Order */}
                          <td className="py-3 px-4 font-mono text-[11px]">
                            <div className="flex items-center gap-1 text-slate-700">
                              <Sliders className="w-3 h-3 text-slate-400" />
                              <span className="font-bold">Prio: {ad.priority || 5}</span>
                            </div>
                            <div className="text-[10px] text-slate-400">
                              Order #{ad.displayOrder || 0}
                            </div>
                          </td>

                          {/* Performance: Impressions, Clicks, CTR */}
                          <td className="py-3 px-4 text-center">
                            <div className="flex items-center justify-center gap-3">
                              <div>
                                <div className="font-black text-slate-900 font-mono text-xs">
                                  {(ad.impressions || 0).toLocaleString()}
                                </div>
                                <div className="text-[9px] text-slate-400 uppercase">Views</div>
                              </div>
                              <div className="h-6 w-px bg-slate-200" />
                              <div>
                                <div className="font-black text-blue-600 font-mono text-xs">
                                  {(ad.clicks || 0).toLocaleString()}
                                </div>
                                <div className="text-[9px] text-slate-400 uppercase">Clicks</div>
                              </div>
                              <div className="h-6 w-px bg-slate-200" />
                              <div>
                                <div className="font-bold text-emerald-600 font-mono text-xs">
                                  {ctrPercent}
                                </div>
                                <div className="text-[9px] text-slate-400 uppercase">CTR</div>
                              </div>
                            </div>
                          </td>

                          {/* Actions */}
                          <td className="py-3 px-4 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              {/* Quick Pause / Activate toggle */}
                              <button
                                type="button"
                                onClick={() => handleToggleStatus(ad)}
                                className={`p-1.5 rounded-lg border transition cursor-pointer ${
                                  ad.status === 'Active'
                                    ? 'bg-amber-50 border-amber-200 text-amber-700 hover:bg-amber-100'
                                    : 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100'
                                }`}
                                title={ad.status === 'Active' ? 'Pause Campaign' : 'Activate Campaign'}
                              >
                                {ad.status === 'Active' ? (
                                  <Pause className="w-3.5 h-3.5" />
                                ) : (
                                  <Play className="w-3.5 h-3.5" />
                                )}
                              </button>

                              {/* Preview Banner */}
                              <button
                                type="button"
                                onClick={() => openPreviewModal(ad)}
                                className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 transition cursor-pointer"
                                title="Live Preview Banner"
                              >
                                <Eye className="w-3.5 h-3.5" />
                              </button>

                              {/* Edit */}
                              <button
                                type="button"
                                onClick={() => openEditModal(ad)}
                                className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 transition cursor-pointer"
                                title="Edit Advertisement"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>

                              {/* Delete */}
                              <button
                                type="button"
                                onClick={() => {
                                  openDeleteDialog({
                                    itemType: 'ad',
                                    recordId: ad.id,
                                    recordName: ad.title || 'Advertisement',
                                    onConfirm: async () => {
                                      const res = await fetch(`/api/ads?id=${ad.id}`, {
                                        method: 'DELETE',
                                      });
                                      if (res.ok) {
                                        notify(
                                          isDv ? 'އިޝްތިހާރު ފޮހެލެވިއްޖެ' : 'Advertisement deleted successfully'
                                        );
                                        await loadAdvertisements();
                                      } else {
                                        const err = await res.json().catch(() => ({}));
                                        throw new Error(err.error || 'Failed to delete advertisement');
                                      }
                                    },
                                  });
                                }}
                                className="p-1.5 rounded-lg border border-slate-200 bg-white text-red-600 hover:bg-red-50 hover:border-red-200 transition cursor-pointer"
                                title="Delete Advertisement"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination Footer */}
            <div className="p-4 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
              <div>
                {totalFiltered === 0
                  ? 'Showing 0 advertisements'
                  : `Showing ${(currentPageClamped - 1) * adPageSize + 1} to ${Math.min(
                      currentPageClamped * adPageSize,
                      totalFiltered
                    )} of ${totalFiltered} advertisements`}
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={currentPageClamped <= 1}
                  onClick={() => setAdCurrentPage(currentPageClamped - 1)}
                  className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-30 disabled:pointer-events-none transition cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                {Array.from({ length: totalPages }).map((_, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setAdCurrentPage(i + 1)}
                    className={`w-7 h-7 rounded-lg text-xs font-bold transition cursor-pointer ${
                      currentPageClamped === i + 1
                        ? 'bg-blue-600 text-white'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {i + 1}
                  </button>
                ))}
                <button
                  type="button"
                  disabled={currentPageClamped >= totalPages}
                  onClick={() => setAdCurrentPage(currentPageClamped + 1)}
                  className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-30 disabled:pointer-events-none transition cursor-pointer"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Placement Status & Dimension Guidelines */}
        <div className="lg:col-span-4 xl:col-span-3 space-y-4">
          {/* Widget 1: Placement Capacity & Rotation Manager */}
          <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs space-y-3.5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <div className="text-xs font-extrabold text-slate-900 flex items-center gap-2">
                <Columns className="w-4 h-4 text-blue-600" />
                <span>{isDv ? 'މަޤާމުތަކުގެ ޙާލަތު' : 'Placement Status'}</span>
              </div>
              <span className="text-[10px] text-slate-400 font-mono">12 Slots</span>
            </div>

            <div className="space-y-3 max-h-[360px] overflow-y-auto pr-1">
              {(['Homepage', 'Category Pages', 'Article Pages'] as const).map((groupName) => {
                const groupItems = PLACEMENT_DEFINITIONS.filter((p) => p.group === groupName);

                return (
                  <div key={groupName} className="space-y-1.5">
                    <div className="text-[10px] uppercase tracking-wider font-extrabold text-slate-400 px-1">
                      {groupName}
                    </div>
                    {groupItems.map((placement) => {
                      const counts = placementCounts[placement.key] || { total: 0, active: 0 };
                      const isSelected = adPositionFilter === placement.key;

                      return (
                        <div
                          key={placement.key}
                          onClick={() => {
                            setAdPositionFilter(isSelected ? 'ALL' : placement.key);
                            setAdCurrentPage(1);
                          }}
                          className={`flex items-center justify-between p-2 rounded-xl cursor-pointer transition text-xs ${
                            isSelected
                              ? 'bg-blue-50 text-blue-700 font-bold border border-blue-200'
                              : 'hover:bg-slate-50 text-slate-700 border border-transparent'
                          }`}
                        >
                          <div className="min-w-0 pr-2">
                            <div className="truncate font-medium">{placement.labelEn.split('(')[0]}</div>
                            <div className="text-[10px] text-slate-400 font-mono">
                              {placement.desktopSize}
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {counts.active > 0 && (
                              <span className="px-1.5 py-0.5 rounded-md bg-emerald-50 text-emerald-700 font-bold text-[10px]">
                                {counts.active} active
                              </span>
                            )}
                            <span className="px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-600 font-mono text-[10px]">
                              {counts.total}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Widget 2: Recommended Dimension Guide */}
          <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs space-y-3">
            <div className="text-xs font-extrabold text-slate-900 border-b border-slate-100 pb-2 flex items-center gap-2">
              <Monitor className="w-4 h-4 text-purple-600" />
              <span>Recommended Banner Dimensions</span>
            </div>
            <div className="space-y-2 text-[11px] text-slate-600">
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="font-medium text-slate-800">Homepage Top</span>
                <span className="font-mono text-slate-500">970 × 250 px</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="font-medium text-slate-800">Below Featured</span>
                <span className="font-mono text-slate-500">728 × 90 px</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="font-medium text-slate-800">Between Sections</span>
                <span className="font-mono text-slate-500">970 × 150 px</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="font-medium text-slate-800">Sidebar Banners</span>
                <span className="font-mono text-slate-500">300 × 250 px</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="font-medium text-slate-800">Article Banners</span>
                <span className="font-mono text-slate-500">728 × 90 px</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="font-medium text-slate-800">Above Footer</span>
                <span className="font-mono text-slate-500">970 × 150 px</span>
              </div>
              <div className="flex justify-between py-1 text-blue-700 bg-blue-50/60 p-2 rounded-lg font-bold">
                <span>Mobile Banners</span>
                <span className="font-mono">320 × 100 px</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 4. MODAL: ADD / EDIT ADVERTISEMENT */}
      {adModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-2xl w-full p-6 space-y-5 my-8 max-h-[90vh] overflow-y-auto">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                  <Megaphone className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    {adEditingId
                      ? (isDv ? 'އިޝްތިހާރު އިޞްލާޙުކުރުން' : 'Edit Advertisement')
                      : (isDv ? 'އައު އިޝްތިހާރެއް އިތުރުކުރުން' : 'Create New Advertisement')}
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Configure creative banners, target placement, campaign dates and click destinations.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAdModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Form Fields */}
            <div className="space-y-4 text-xs">
              {/* Title & Advertiser */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">
                    {isDv ? 'އިޝްތިހާރުގެ ނަން' : 'Advertisement Title'}{' '}
                    <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={adFormTitle}
                    onChange={(e) => setAdFormTitle(e.target.value)}
                    placeholder="e.g. Ooredoo Summer Offer / Resort Getaway"
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-slate-700">
                    {isDv ? 'ކުންފުނި / ކްލައިންޓް' : 'Advertiser / Company Name (Optional)'}
                  </label>
                  <input
                    type="text"
                    value={adFormAdvertiser}
                    onChange={(e) => setAdFormAdvertiser(e.target.value)}
                    placeholder="e.g. Ooredoo Maldives / Bank of Maldives"
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              {/* Placement Position */}
              <div className="space-y-1">
                <label className="font-bold text-slate-700 flex items-center justify-between">
                  <span>{isDv ? 'ބަހައްޓާނެ މަޤާމް' : 'Advertisement Placement'}{' '}
                  <span className="text-red-500">*</span></span>
                  {selectedPlacementMeta && (
                    <span className="text-[10px] text-blue-600 font-mono font-bold">
                      Recommended: {selectedPlacementMeta.desktopSize} (Mobile: {selectedPlacementMeta.mobileSize})
                    </span>
                  )}
                </label>
                <select
                  value={adFormPosition}
                  onChange={(e) => setAdFormPosition(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium"
                >
                  <optgroup label="Homepage">
                    <option value="homepage_top">Homepage Top Banner (Below Main Navigation) — 970 × 250 px</option>
                    <option value="homepage_below_featured">Below Featured News — 728 × 90 px</option>
                    <option value="homepage_between_sections">Between Existing News Sections — 970 × 150 px</option>
                    <option value="homepage_sidebar">Homepage Sidebar Banner — 300 × 250 px</option>
                    <option value="homepage_above_footer">Above Footer Banner — 970 × 150 px</option>
                  </optgroup>
                  <optgroup label="Category Pages">
                    <option value="category_top">Category Page Top Banner — 970 × 250 px</option>
                    <option value="category_sidebar">Category Page Sidebar Banner — 300 × 250 px</option>
                    <option value="category_between_articles">Between Article Listings — 728 × 90 px</option>
                  </optgroup>
                  <optgroup label="Article Pages">
                    <option value="article_above_content">Above Article Content — 728 × 90 px</option>
                    <option value="article_within_content">Within Article Content — 728 × 90 px</option>
                    <option value="article_below_content">Below Article Content — 728 × 90 px</option>
                    <option value="article_sidebar">Article Sidebar Banner — 300 × 250 px</option>
                  </optgroup>
                </select>
              </div>

              {/* Desktop Creative */}
              <div className="space-y-1.5 p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
                <div className="flex items-center justify-between">
                  <label className="font-bold text-slate-800 flex items-center gap-1.5">
                    <Monitor className="w-4 h-4 text-blue-600" />
                    <span>Desktop Banner Image <span className="text-red-500">*</span></span>
                  </label>
                  <span className="text-[10px] text-slate-500 font-mono">
                    {selectedPlacementMeta?.desktopSize || 'Desktop Size'}
                  </span>
                </div>

                <div className="flex gap-2">
                  <input
                    type="text"
                    value={adFormDesktopImageUrl}
                    onChange={(e) => {
                      setAdFormDesktopImageUrl(e.target.value);
                    }}
                    placeholder="https://... or choose from media library"
                    className="flex-1 px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setAdPickerTarget('desktop');
                      setAdPickerOpen(true);
                    }}
                    className="px-3 py-1.5 text-xs font-bold text-blue-600 bg-white border border-blue-200 rounded-xl hover:bg-blue-50 transition cursor-pointer flex items-center gap-1"
                  >
                    <ImageIcon className="w-3.5 h-3.5" />
                    <span>Media Library</span>
                  </button>
                </div>

                {adFormDesktopImageUrl && (
                  <div className="relative rounded-xl border border-slate-200 overflow-hidden bg-white p-2 flex items-center gap-3">
                    <img
                      src={adFormDesktopImageUrl}
                      alt="Desktop Preview"
                      className="w-32 h-16 object-contain rounded-lg bg-slate-100"
                    />
                    <div className="flex-1 min-w-0 text-[11px]">
                      <div className="font-bold text-slate-800 truncate">Desktop Creative Selected</div>
                      <div className="text-slate-400 truncate">{adFormDesktopImageUrl}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setAdFormDesktopImageUrl('')}
                      className="px-2 py-1 text-[11px] font-bold text-red-600 bg-red-50 rounded-lg hover:bg-red-100 cursor-pointer"
                    >
                      Clear
                    </button>
                  </div>
                )}
              </div>

              {/* Mobile Creative (Optional) */}
              <div className="space-y-1.5 p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
                <div className="flex items-center justify-between">
                  <label className="font-bold text-slate-800 flex items-center gap-1.5">
                    <Smartphone className="w-4 h-4 text-purple-600" />
                    <span>Mobile Banner Image (Optional)</span>
                  </label>
                  <span className="text-[10px] text-purple-700 bg-purple-50 px-2 py-0.5 rounded font-mono font-bold">
                    320 × 100 px
                  </span>
                </div>
                <p className="text-[11px] text-slate-500">
                  Upload an optimized mobile banner for screens under 768px. If omitted, desktop banner will be scaled responsively.
                </p>

                <div className="flex gap-2">
                  <input
                    type="text"
                    value={adFormMobileImageUrl}
                    onChange={(e) => setAdFormMobileImageUrl(e.target.value)}
                    placeholder="https://... or choose from media library"
                    className="flex-1 px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setAdPickerTarget('mobile');
                      setAdPickerOpen(true);
                    }}
                    className="px-3 py-1.5 text-xs font-bold text-purple-600 bg-white border border-purple-200 rounded-xl hover:bg-purple-50 transition cursor-pointer flex items-center gap-1"
                  >
                    <ImageIcon className="w-3.5 h-3.5" />
                    <span>Media Library</span>
                  </button>
                </div>

                {adFormMobileImageUrl && (
                  <div className="relative rounded-xl border border-slate-200 overflow-hidden bg-white p-2 flex items-center gap-3">
                    <img
                      src={adFormMobileImageUrl}
                      alt="Mobile Preview"
                      className="w-24 h-12 object-contain rounded-lg bg-slate-100"
                    />
                    <div className="flex-1 min-w-0 text-[11px]">
                      <div className="font-bold text-slate-800 truncate">Mobile Creative (320×100) Selected</div>
                      <div className="text-slate-400 truncate">{adFormMobileImageUrl}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setAdFormMobileImageUrl('')}
                      className="px-2 py-1 text-[11px] font-bold text-red-600 bg-red-50 rounded-lg hover:bg-red-100 cursor-pointer"
                    >
                      Clear
                    </button>
                  </div>
                )}
              </div>

              {/* Destination URL */}
              <div className="space-y-1">
                <label className="font-bold text-slate-700">
                  {isDv ? 'ޔޫ.އާރް.އެލް (Destination Link)' : 'Destination URL (Click-Through Link)'}{' '}
                  <span className="text-red-500">*</span>
                </label>
                <input
                  type="url"
                  value={adFormDestinationUrl}
                  onChange={(e) => setAdFormDestinationUrl(e.target.value)}
                  placeholder="https://advertiser.mv/promotion"
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
                />
                <label className="flex items-center gap-2 pt-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={adFormTargetBlank}
                    onChange={(e) => setAdFormTargetBlank(e.target.checked)}
                    className="w-3.5 h-3.5 text-blue-600 rounded"
                  />
                  <span className="text-[11px] text-slate-600">
                    Open link in new browser tab (_blank) with sponsored attribute
                  </span>
                </label>
              </div>

              {/* Status, Priority & Display Order */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Initial Status</label>
                  <select
                    value={adFormStatus}
                    onChange={(e) => setAdFormStatus(e.target.value as any)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium"
                  >
                    <option value="Active">Active (Publish)</option>
                    <option value="Paused">Paused (Hold)</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Priority Weight (1-10)</label>
                  <input
                    type="number"
                    min={1}
                    max={10}
                    value={adFormPriority}
                    onChange={(e) => setAdFormPriority(parseInt(e.target.value) || 5)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium"
                  />
                  <span className="text-[10px] text-slate-400">Higher = Rotated more often</span>
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Display Order</label>
                  <input
                    type="number"
                    value={adFormDisplayOrder}
                    onChange={(e) => setAdFormDisplayOrder(parseInt(e.target.value) || 0)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium"
                  />
                  <span className="text-[10px] text-slate-400">Sort index in placement</span>
                </div>
              </div>

              {/* Campaign Scheduling */}
              <div className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-bold text-slate-800 flex items-center gap-1.5">
                      <Calendar className="w-4 h-4 text-blue-600" />
                      <span>{isDv ? 'ކެމްޕޭން ތާވަލުކުރުން' : 'Campaign Scheduling'}</span>
                    </div>
                    <p className="text-[11px] text-slate-500">
                      Set start date and automatic expiration date for this campaign.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={adFormEnableScheduling}
                    onChange={(e) => setAdFormEnableScheduling(e.target.checked)}
                    className="w-4 h-4 text-blue-600 rounded cursor-pointer"
                  />
                </div>

                {adFormEnableScheduling && (
                  <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-200">
                    <div>
                      <label className="text-[11px] font-bold text-slate-600 block mb-1">
                        Campaign Start Date
                      </label>
                      <input
                        type="date"
                        value={adFormStartDate}
                        onChange={(e) => setAdFormStartDate(e.target.value)}
                        className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-bold text-slate-600 block mb-1">
                        Campaign Expiration Date
                      </label>
                      <input
                        type="date"
                        value={adFormEndDate}
                        onChange={(e) => setAdFormEndDate(e.target.value)}
                        className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white"
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Modal Footer */}
            <div className="flex items-center justify-between pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setAdModalOpen(false)}
                className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={adSaving}
                onClick={handleSaveAd}
                className="px-6 py-2.5 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-xl transition shadow-md disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
              >
                {adSaving && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                <span>{adEditingId ? 'Update Advertisement' : 'Publish Advertisement'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 5. MODAL: LIVE BANNER PREVIEW MODAL */}
      {adPreviewModalOpen && adPreviewItem && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-4xl w-full p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center">
                  <Eye className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-base font-bold text-slate-900">
                    Live Banner Preview: {adPreviewItem.title}
                  </h4>
                  <div className="text-[11px] text-slate-500">
                    Placement: <span className="font-semibold text-slate-700">{adPreviewItem.position}</span>
                    {adPreviewItem.advertiser && <span> · Advertiser: {adPreviewItem.advertiser}</span>}
                  </div>
                </div>
              </div>

              {/* Device Selector */}
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
                <button
                  type="button"
                  onClick={() => setAdPreviewDevice('desktop')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                    adPreviewDevice === 'desktop'
                      ? 'bg-white text-blue-600 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Monitor className="w-3.5 h-3.5" />
                  <span>Desktop</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAdPreviewDevice('mobile')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                    adPreviewDevice === 'mobile'
                      ? 'bg-white text-purple-600 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  <span>Mobile (320px)</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => setAdPreviewModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Preview Frame */}
            <div className="bg-slate-100/80 rounded-2xl p-6 flex flex-col items-center justify-center min-h-[220px]">
              <div
                className={`transition-all duration-300 ${
                  adPreviewDevice === 'mobile' ? 'w-[320px] shadow-lg' : 'w-full max-w-3xl'
                }`}
              >
                {/* Header label like public website */}
                <div className="flex items-center justify-between text-[10px] text-slate-400 mb-1 px-1 font-mono uppercase tracking-widest">
                  <span className="font-semibold text-slate-500">Sponsored</span>
                  {adPreviewItem.advertiser && <span>{adPreviewItem.advertiser}</span>}
                </div>

                <div className="rounded-2xl overflow-hidden border border-slate-300 shadow-xs bg-white">
                  <picture className="block w-full">
                    {adPreviewItem.mobileImageUrl && adPreviewDevice === 'mobile' && (
                      <source media="(max-width: 767px)" srcSet={adPreviewItem.mobileImageUrl} />
                    )}
                    <img
                      src={
                        adPreviewDevice === 'mobile' && adPreviewItem.mobileImageUrl
                          ? adPreviewItem.mobileImageUrl
                          : adPreviewItem.desktopImageUrl || adPreviewItem.imageUrl
                      }
                      alt={adPreviewItem.title}
                      className="w-full h-auto object-contain mx-auto"
                    />
                  </picture>
                </div>
              </div>
            </div>

            {/* Preview Footer / Destination Link */}
            <div className="flex items-center justify-between text-xs pt-2 border-t border-slate-100">
              <div className="flex items-center gap-2 text-slate-500">
                <span>Destination:</span>
                <a
                  href={adPreviewItem.destinationUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-blue-600 hover:underline flex items-center gap-1 font-mono"
                >
                  <span>{adPreviewItem.destinationUrl}</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
              <button
                type="button"
                onClick={() => setAdPreviewModalOpen(false)}
                className="px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 rounded-xl cursor-pointer"
              >
                Close Preview
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 6. MODAL: VIEW DETAILS */}
      {adDetailModalItem && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Megaphone className="w-5 h-5 text-blue-600" />
                <h4 className="text-sm font-bold text-slate-900">Advertisement Details</h4>
              </div>
              <button
                type="button"
                onClick={() => setAdDetailModalItem(null)}
                className="p-1 rounded text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-100 max-h-40">
                <img
                  src={adDetailModalItem.desktopImageUrl || adDetailModalItem.imageUrl}
                  alt={adDetailModalItem.title}
                  className="w-full h-full object-contain"
                />
              </div>

              <div>
                <div className="text-[11px] text-slate-400">Title</div>
                <div className="font-bold text-slate-900 text-sm">{adDetailModalItem.title}</div>
              </div>

              {adDetailModalItem.advertiser && (
                <div>
                  <div className="text-[11px] text-slate-400">Advertiser</div>
                  <div className="text-slate-800 font-medium">{adDetailModalItem.advertiser}</div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3 pt-1">
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                  <div className="text-[10px] text-slate-400 uppercase tracking-wider font-bold">
                    Placement
                  </div>
                  <div className="font-bold text-slate-800 text-xs mt-0.5">
                    {adDetailModalItem.position}
                  </div>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                  <div className="text-[10px] text-slate-400 uppercase tracking-wider font-bold">
                    Status
                  </div>
                  <div className="font-bold text-slate-800 text-xs mt-0.5">
                    {adDetailModalItem.status}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 pt-1 text-center">
                <div className="p-2 rounded-xl bg-blue-50/60 border border-blue-100">
                  <div className="text-[10px] text-blue-600 font-bold">Views</div>
                  <div className="text-base font-black text-blue-900 font-mono">
                    {(adDetailModalItem.impressions || 0).toLocaleString()}
                  </div>
                </div>
                <div className="p-2 rounded-xl bg-emerald-50/60 border border-emerald-100">
                  <div className="text-[10px] text-emerald-600 font-bold">Clicks</div>
                  <div className="text-base font-black text-emerald-900 font-mono">
                    {(adDetailModalItem.clicks || 0).toLocaleString()}
                  </div>
                </div>
                <div className="p-2 rounded-xl bg-purple-50/60 border border-purple-100">
                  <div className="text-[10px] text-purple-600 font-bold">CTR</div>
                  <div className="text-base font-black text-purple-900 font-mono">
                    {adDetailModalItem.impressions
                      ? ((adDetailModalItem.clicks / adDetailModalItem.impressions) * 100).toFixed(1) + '%'
                      : '0.0%'}
                  </div>
                </div>
              </div>

              <div>
                <div className="text-[11px] text-slate-400">Destination URL</div>
                <a
                  href={adDetailModalItem.destinationUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-blue-600 hover:underline truncate block font-mono text-[11px]"
                >
                  {adDetailModalItem.destinationUrl}
                </a>
              </div>
            </div>

            <div className="pt-2 border-t border-slate-100 flex justify-end">
              <button
                type="button"
                onClick={() => setAdDetailModalItem(null)}
                className="px-4 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 7. MEDIA PICKER FOR CREATIVE BANNERS */}
      <MediaPickerModal
        isOpen={adPickerOpen}
        onClose={() => setAdPickerOpen(false)}
        onSelect={(asset: MediaAsset) => {
          if (adPickerTarget === 'mobile') {
            setAdFormMobileImageUrl(asset.url);
          } else {
            setAdFormDesktopImageUrl(asset.url);
          }
          setAdPickerOpen(false);
        }}
      />
    </div>
  );
}
