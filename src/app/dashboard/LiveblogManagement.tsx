'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  Radio,
  Plus,
  ArrowLeft,
  SlidersHorizontal,
  PauseCircle,
  PlayCircle,
  Edit3,
  ExternalLink,
  Trash2,
  Loader2,
  Upload,
  ImageIcon,
  Clock,
  Send,
  FileText,
  X,
  Folder,
  Layers,
  RotateCcw,
} from 'lucide-react';
import { MediaPickerModal, MediaAsset } from '@/components/MediaPickerModal';
import { RichTextEditor } from '@/components/RichTextEditor';
import { LiveblogRecord, LiveblogUpdateItem } from '@/lib/liveblog-types';
import {
  ContentQuickActions,
  ContentManagementSection,
  StatusDonutCard,
} from './ContentSidebarWidgets';

interface CategoryOption {
  id: string;
  slug: string;
  nameEn: string;
  nameDv?: string | null;
}

interface ArticleOption {
  id: string;
  slug: string;
  titleEn: string;
  titleDv?: string | null;
  excerptEn?: string | null;
  excerptDv?: string | null;
  coverImage?: string | null;
  status?: string;
}

interface LiveblogManagementProps {
  categories: CategoryOption[];
  articles: ArticleOption[];
  currentUserName: string;
  notify: (msg: string, type?: 'ok' | 'warn' | 'error' | 'success') => void;
  showToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
  onNavigateSection?: (section: ContentManagementSection) => void;
}

function formatStartedDate(iso?: string | null): string {
  if (!iso) return '—';
  try {
    const d = new Date(iso);
    const mon = d.toLocaleString('en-US', { month: 'short' });
    const day = String(d.getDate()).padStart(2, '0');
    const yr = d.getFullYear();
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    return `${mon} ${day}, ${yr} ${hh}:${mm}`;
  } catch {
    return iso;
  }
}

function formatTimeHHMM(iso: string): string {
  try {
    const d = new Date(iso);
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  } catch {
    return '';
  }
}

function stripHtml(raw?: string | null): string {
  return (raw || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

export function LiveblogManagement({
  categories,
  articles,
  currentUserName,
  notify,
  showToast,
  onNavigateSection,
}: LiveblogManagementProps) {
  const [liveblogs, setLiveblogs] = useState<LiveblogRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<'list' | 'form' | 'manage'>('list');
  const [activeId, setActiveId] = useState<string | null>(null);

  // Create / Edit Liveblog Form State
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formTitle, setFormTitle] = useState('');
  const [formLanguage, setFormLanguage] = useState<'' | 'en' | 'dv'>('');
  const [formCategoryId, setFormCategoryId] = useState('');
  const [formCoverImage, setFormCoverImage] = useState('');
  const [formSummary, setFormSummary] = useState('');
  const [formIsLive, setFormIsLive] = useState(true);
  const [formPublished, setFormPublished] = useState(true);
  const [savingForm, setSavingForm] = useState(false);

  // Manage Updates Composer State
  const [updateContent, setUpdateContent] = useState('');
  const [updateAuthor, setUpdateAuthor] = useState(currentUserName || 'News Desk');
  const [updateImageUrl, setUpdateImageUrl] = useState('');
  const [embedArticleId, setEmbedArticleId] = useState('');
  const [editingUpdateId, setEditingUpdateId] = useState<string | null>(null);
  const [postingUpdate, setPostingUpdate] = useState(false);

  // Uploads & Media Picker
  const [uploadingImage, setUploadingImage] = useState(false);
  const [pickerTarget, setPickerTarget] = useState<'cover' | 'update' | null>(null);
  const coverFileRef = useRef<HTMLInputElement | null>(null);
  const updateFileRef = useRef<HTMLInputElement | null>(null);

  const loadLiveblogs = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/liveblogs', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        setLiveblogs(data.liveblogs || []);
      }
    } catch {
      showToast('Failed to load liveblogs', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLiveblogs();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const activeLiveblog = liveblogs.find((lb) => lb.id === activeId) || null;
  const publishedArticles = articles.filter((a) => a.status === 'PUBLISHED');

  const openCreateForm = () => {
    setEditingId(null);
    setFormTitle('');
    setFormLanguage('');
    setFormCategoryId('');
    setFormCoverImage('');
    setFormSummary('');
    setFormIsLive(true);
    setFormPublished(true);
    setView('form');
  };

  const openEditForm = (lb: LiveblogRecord) => {
    setEditingId(lb.id);
    setFormTitle(lb.title);
    setFormLanguage(lb.language || 'en');
    setFormCategoryId(lb.categoryId || '');
    setFormCoverImage(lb.coverImage || '');
    setFormSummary(lb.summary || '');
    setFormIsLive(lb.isLive);
    setFormPublished(lb.published);
    setView('form');
  };

  const openManageUpdates = (lb: LiveblogRecord) => {
    setActiveId(lb.id);
    setEditingUpdateId(null);
    setUpdateContent('');
    setUpdateAuthor(currentUserName || lb.author?.name || 'News Desk');
    setUpdateImageUrl('');
    setEmbedArticleId('');
    setView('manage');
  };

  const handleUploadImage = async (file: File | null, target: 'cover' | 'update') => {
    if (!file) return;
    setUploadingImage(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('visibility', 'PUBLIC');
      const res = await fetch('/api/media', { method: 'POST', body: fd });
      const data = await res.json();
      if (!res.ok || !data.media?.url) {
        showToast(data.error || 'Image upload failed', 'error');
        return;
      }
      if (target === 'cover') {
        setFormCoverImage(data.media.url);
      } else {
        setUpdateImageUrl(data.media.url);
      }
      notify('Image uploaded', 'success');
    } catch {
      showToast('Network error during upload', 'error');
    } finally {
      setUploadingImage(false);
    }
  };

  const handleSaveLiveblog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingForm) return;
    if (!formTitle.trim()) {
      showToast('Please enter a liveblog title', 'error');
      return;
    }

    setSavingForm(true);
    try {
      const res = await fetch('/api/liveblogs', {
        method: editingId ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: editingId || undefined,
          title: formTitle.trim(),
          language: formLanguage === 'dv' ? 'dv' : 'en',
          categoryId: formCategoryId || null,
          coverImage: formCoverImage || null,
          summary: formSummary.trim(),
          isLive: formIsLive,
          published: formPublished,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Failed to save liveblog', 'error');
        return;
      }

      await loadLiveblogs();
      notify(editingId ? 'Liveblog updated' : 'Liveblog created', 'success');
      if (!editingId && data.liveblog?.id) {
        openManageUpdates(data.liveblog);
      } else {
        setView('list');
      }
    } catch {
      showToast('Network error while saving liveblog', 'error');
    } finally {
      setSavingForm(false);
    }
  };

  const handleToggleLive = async (lb: LiveblogRecord) => {
    try {
      const res = await fetch('/api/liveblogs', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: lb.id, action: 'toggle_live' }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Failed to update status', 'error');
        return;
      }
      setLiveblogs((prev) => prev.map((item) => (item.id === lb.id ? data.liveblog : item)));
      notify(data.liveblog.isLive ? 'Liveblog is now LIVE' : 'Liveblog paused', 'success');
    } catch {
      showToast('Network error while toggling status', 'error');
    }
  };

  const handleDeleteLiveblog = async (lb: LiveblogRecord) => {
    if (!window.confirm(`Delete liveblog "${lb.title}" and all its updates?`)) return;
    try {
      const res = await fetch(`/api/liveblogs?id=${encodeURIComponent(lb.id)}`, {
        method: 'DELETE',
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        showToast(data.error || 'Failed to delete liveblog', 'error');
        return;
      }
      setLiveblogs((prev) => prev.filter((item) => item.id !== lb.id));
      if (activeId === lb.id) {
        setActiveId(null);
        setView('list');
      }
      notify('Liveblog deleted', 'success');
    } catch {
      showToast('Network error while deleting liveblog', 'error');
    }
  };

  const handlePostUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeLiveblog || postingUpdate) return;

    const chosenArticle = embedArticleId
      ? publishedArticles.find((a) => a.id === embedArticleId)
      : null;

    const embeddedPost = chosenArticle
      ? {
          id: chosenArticle.id,
          slug: chosenArticle.slug,
          title:
            activeLiveblog.language === 'dv'
              ? chosenArticle.titleDv || chosenArticle.titleEn
              : chosenArticle.titleEn || chosenArticle.titleDv || '',
          excerpt: stripHtml(
            activeLiveblog.language === 'dv'
              ? chosenArticle.excerptDv || chosenArticle.excerptEn
              : chosenArticle.excerptEn || chosenArticle.excerptDv
          ).slice(0, 260),
          coverImage: chosenArticle.coverImage || null,
        }
      : null;

    if (!updateContent.trim() && !updateImageUrl.trim() && !embeddedPost) {
      showToast('Enter update text, upload a photo, or embed an article', 'error');
      return;
    }

    setPostingUpdate(true);
    try {
      const res = await fetch('/api/liveblogs', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: activeLiveblog.id,
          action: editingUpdateId ? 'edit_update' : 'add_update',
          updateId: editingUpdateId || undefined,
          content: updateContent.trim(),
          authorName: updateAuthor.trim() || currentUserName || 'News Desk',
          imageUrl: updateImageUrl.trim() || null,
          embeddedPost,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Failed to save update', 'error');
        return;
      }
      setLiveblogs((prev) =>
        prev.map((item) => (item.id === activeLiveblog.id ? data.liveblog : item))
      );
      setUpdateContent('');
      setUpdateImageUrl('');
      setEmbedArticleId('');
      setEditingUpdateId(null);
      notify(editingUpdateId ? 'Live update edited' : 'Live update posted', 'success');
    } catch {
      showToast('Network error while posting update', 'error');
    } finally {
      setPostingUpdate(false);
    }
  };

  const handleEditUpdateClick = (upd: LiveblogUpdateItem) => {
    setEditingUpdateId(upd.id);
    setUpdateContent(upd.content || '');
    setUpdateAuthor(upd.authorName || currentUserName || 'News Desk');
    setUpdateImageUrl(upd.imageUrl || '');
    setEmbedArticleId(upd.embeddedPost?.id || '');
  };

  const handleDeleteUpdate = async (updateId: string) => {
    if (!activeLiveblog) return;
    if (!window.confirm('Delete this live update?')) return;
    try {
      const res = await fetch('/api/liveblogs', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: activeLiveblog.id,
          action: 'delete_update',
          updateId,
        }),
      });
      const data = await res.json();
      if (res.ok && data.liveblog) {
        setLiveblogs((prev) =>
          prev.map((item) => (item.id === activeLiveblog.id ? data.liveblog : item))
        );
        notify('Update removed', 'success');
      }
    } catch {
      showToast('Failed to delete update', 'error');
    }
  };

  // =========================================================================
  // VIEW 2: CREATE / EDIT LIVEBLOG FORM
  // =========================================================================
  if (view === 'form') {
    const isFormDv = formLanguage === 'dv';
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-slate-900 text-white flex items-center justify-center shadow-md shadow-slate-900/10 shrink-0">
              <Radio className="w-6 h-6 text-sky-400" />
            </div>
            <div>
              <h1 className="text-2xl font-black text-slate-900 tracking-tight">
                {editingId ? 'Edit Liveblog' : 'New Liveblog'}
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Configure your liveblog details and cover banner
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setView('list')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-600 font-medium text-xs border border-blue-100 transition cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Liveblogs</span>
          </button>
        </div>

        <div className="w-full bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="px-6 py-3.5 border-b border-slate-200 bg-slate-50/70">
            <h2 className="text-sm font-bold text-blue-600">Liveblog Details</h2>
          </div>

          <form onSubmit={handleSaveLiveblog} className="p-6 space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
              <div className="md:col-span-3 space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700">Language</label>
                <select
                  value={formLanguage}
                  onChange={(e) => setFormLanguage(e.target.value as '' | 'en' | 'dv')}
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-300 bg-white text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition"
                >
                  <option value="">Select Language</option>
                  <option value="en">English</option>
                  <option value="dv">Dhivehi</option>
                </select>
              </div>

              <div className="md:col-span-5 space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700">
                  Category (for Related News)
                </label>
                <select
                  value={formCategoryId}
                  onChange={(e) => setFormCategoryId(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-300 bg-white text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition"
                >
                  <option value="">None (No Related News)</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nameEn}
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-2 space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700">Live Status</label>
                <select
                  value={formIsLive ? 'live' : 'paused'}
                  onChange={(e) => setFormIsLive(e.target.value === 'live')}
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-300 bg-white text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition"
                >
                  <option value="live">Live</option>
                  <option value="paused">Paused</option>
                </select>
              </div>

              <div className="md:col-span-2 space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700">Visibility</label>
                <select
                  value={formPublished ? 'published' : 'draft'}
                  onChange={(e) => setFormPublished(e.target.value === 'published')}
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-300 bg-white text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition"
                >
                  <option value="published">Published</option>
                  <option value="draft">Draft</option>
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">Liveblog Title</label>
              <input
                type="text"
                required
                dir={isFormDv ? 'rtl' : 'ltr'}
                value={formTitle}
                onChange={(e) => setFormTitle(e.target.value)}
                placeholder={
                  isFormDv ? 'ލައިވް ބްލޮގްގެ ސުރުޚީ ލިޔުއްވާ...' : 'Title'
                }
                className={`w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition ${
                  isFormDv ? 'font-thaana text-right text-base' : ''
                }`}
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">
                Short Intro / Summary (Optional)
              </label>
              <RichTextEditor
                key={`lb-summary-${editingId || 'new'}-${isFormDv ? 'dv' : 'en'}`}
                value={formSummary}
                onChange={setFormSummary}
                dir={isFormDv ? 'rtl' : 'ltr'}
                isDhivehi={isFormDv}
                minHeight={130}
                placeholder="Enter the summary here"
              />
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-700">
                Cover Banner Image (Optional — defaults to Red LIVE Banner)
              </label>
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  disabled={uploadingImage}
                  onClick={() => coverFileRef.current?.click()}
                  className="px-3.5 py-2 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {uploadingImage ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Upload className="w-3.5 h-3.5" />
                  )}
                  <span>Upload Image</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPickerTarget('cover')}
                  className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <ImageIcon className="w-3.5 h-3.5 text-blue-600" />
                  <span>Media Library</span>
                </button>
                <input
                  ref={coverFileRef}
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleUploadImage(e.target.files?.[0] || null, 'cover')}
                  className="hidden"
                />
              </div>

              {formCoverImage && (
                <div className="relative inline-block mt-2">
                  <img
                    src={formCoverImage}
                    alt="Cover preview"
                    className="max-h-40 rounded-lg border border-slate-200 object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => setFormCoverImage('')}
                    className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-red-600 text-white flex items-center justify-center shadow cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>

            <div className="pt-2 flex items-center gap-3">
              <button
                type="submit"
                disabled={savingForm}
                className="px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold shadow-xs transition disabled:opacity-50 inline-flex items-center gap-2 cursor-pointer"
              >
                {savingForm && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>{editingId ? 'Save Changes' : 'Create Liveblog'}</span>
              </button>
              <button
                type="button"
                onClick={() => setView('list')}
                className="px-4 py-2.5 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 text-sm font-medium cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>

        <MediaPickerModal
          isOpen={pickerTarget === 'cover'}
          onClose={() => setPickerTarget(null)}
          onSelect={(asset: MediaAsset) => {
            setFormCoverImage(asset.url);
            setPickerTarget(null);
          }}
          title="Select Liveblog Cover Image"
          imagesOnly={true}
        />
      </div>
    );
  }

  // =========================================================================
  // VIEW 3: MANAGE LIVE UPDATES TIMELINE
  // =========================================================================
  if (view === 'manage' && activeLiveblog) {
    const isLbDv = activeLiveblog.language === 'dv';
    return (
      <div className="space-y-5">
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => handleToggleLive(activeLiveblog)}
              className={`px-2.5 py-1 rounded-full text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0 ${
                activeLiveblog.isLive
                  ? 'bg-red-600 text-white hover:bg-red-700'
                  : 'bg-slate-600 text-white hover:bg-slate-700'
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  activeLiveblog.isLive ? 'bg-yellow-300 animate-ping' : 'bg-slate-300'
                }`}
              />
              <span>{activeLiveblog.isLive ? 'Live' : 'Paused'}</span>
            </button>
            <h1
              dir={isLbDv ? 'rtl' : 'ltr'}
              className={`text-lg font-bold text-slate-900 truncate ${
                isLbDv ? 'font-thaana text-xl' : ''
              }`}
            >
              {activeLiveblog.title}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <a
              href={`/liveblog/${activeLiveblog.slug}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>View Public Page</span>
            </a>

            <button
              type="button"
              onClick={() => openEditForm(activeLiveblog)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition cursor-pointer"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>Settings</span>
            </button>

            <button
              type="button"
              onClick={() => setView('list')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-blue-600 text-xs font-semibold transition cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Liveblogs</span>
            </button>
          </div>
        </div>

        {/* Post New Live Update Composer */}
        <form
          onSubmit={handlePostUpdate}
          className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-800 flex items-center gap-2">
              <Send className="w-4 h-4 text-blue-600" />
              <span>{editingUpdateId ? 'Edit Live Update' : 'Post New Live Update'}</span>
            </h2>
            {editingUpdateId && (
              <button
                type="button"
                onClick={() => {
                  setEditingUpdateId(null);
                  setUpdateContent('');
                  setUpdateImageUrl('');
                  setEmbedArticleId('');
                }}
                className="text-xs text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                Cancel Edit
              </button>
            )}
          </div>

          <RichTextEditor
            key={`lb-upd-${activeLiveblog.id}-${editingUpdateId || 'new'}-${isLbDv ? 'dv' : 'en'}`}
            value={updateContent}
            onChange={setUpdateContent}
            dir={isLbDv ? 'rtl' : 'ltr'}
            isDhivehi={isLbDv}
            minHeight={160}
            placeholder={
              isLbDv
                ? 'ތާޒާ މަޢުލޫމާތު މިތަނުގައި ލިޔުއްވާ...'
                : 'Enter the content here'
            }
          />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-600">
                Reporter / Desk Name
              </label>
              <input
                type="text"
                value={updateAuthor}
                onChange={(e) => setUpdateAuthor(e.target.value)}
                placeholder="News Desk"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs text-slate-800"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-600">
                Embed Published Article Card (Optional)
              </label>
              <select
                value={embedArticleId}
                onChange={(e) => setEmbedArticleId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs text-slate-800"
              >
                <option value="">None</option>
                {publishedArticles.slice(0, 50).map((art) => (
                  <option key={art.id} value={art.id}>
                    {art.titleEn || art.titleDv}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Optional photo attachment */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={uploadingImage}
                onClick={() => updateFileRef.current?.click()}
                className="px-3 py-1.5 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
              >
                {uploadingImage ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Upload className="w-3.5 h-3.5" />
                )}
                <span>Attach Photo</span>
              </button>
              <button
                type="button"
                onClick={() => setPickerTarget('update')}
                className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ImageIcon className="w-3.5 h-3.5 text-blue-600" />
                <span>Media Library</span>
              </button>
              <input
                ref={updateFileRef}
                type="file"
                accept="image/*"
                onChange={(e) => handleUploadImage(e.target.files?.[0] || null, 'update')}
                className="hidden"
              />
            </div>

            <button
              type="submit"
              disabled={postingUpdate}
              className="px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-xs transition disabled:opacity-50 cursor-pointer"
            >
              {postingUpdate ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Send className="w-3.5 h-3.5" />
              )}
              <span>{editingUpdateId ? 'Update Entry' : 'Post Live Update'}</span>
            </button>
          </div>

          {updateImageUrl && (
            <div className="relative inline-block">
              <img
                src={updateImageUrl}
                alt="Attached preview"
                className="max-h-36 rounded-lg border border-slate-200 object-cover"
              />
              <button
                type="button"
                onClick={() => setUpdateImageUrl('')}
                className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-red-600 text-white flex items-center justify-center shadow cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </form>

        {/* Timeline of Posted Updates */}
        <div className="space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Live Updates Timeline ({activeLiveblog.updates.length})
          </h3>

          {activeLiveblog.updates.length === 0 ? (
            <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-sm text-slate-500">
              No updates posted yet. Write your first live update above.
            </div>
          ) : (
            activeLiveblog.updates.map((upd) => (
              <div
                key={upd.id}
                className="bg-white rounded-xl border border-slate-200 border-l-4 border-l-red-600 p-4 shadow-2xs space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="px-2.5 py-0.5 rounded-full bg-red-700 text-white font-mono font-bold">
                      {formatTimeHHMM(upd.timestamp)}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 font-medium">
                      • {upd.authorName}
                    </span>
                    <span className="text-slate-400 text-[11px] inline-flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {formatStartedDate(upd.timestamp)}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleEditUpdateClick(upd)}
                      className="px-2.5 py-1 rounded border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-medium cursor-pointer"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteUpdate(upd.id)}
                      className="px-2.5 py-1 rounded border border-rose-200 hover:bg-rose-50 text-rose-600 text-xs font-medium cursor-pointer"
                    >
                      Delete
                    </button>
                  </div>
                </div>

                {upd.content && (
                  <div
                    dir={isLbDv ? 'rtl' : 'ltr'}
                    className={`text-sm text-slate-800 leading-relaxed [&_p]:mb-1.5 last:[&_p]:mb-0 [&_b]:font-bold [&_strong]:font-bold [&_i]:italic [&_em]:italic [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_a]:text-blue-600 [&_a]:underline ${
                      isLbDv ? 'font-thaana text-base leading-loose' : ''
                    }`}
                    dangerouslySetInnerHTML={{
                      __html: upd.content
                        .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
                        .replace(/\son\w+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
                        .replace(/javascript:/gi, ''),
                    }}
                  />
                )}

                {upd.imageUrl && (
                  <img
                    src={upd.imageUrl}
                    alt="Update media"
                    className="max-h-64 rounded-lg border border-slate-200 object-contain"
                  />
                )}

                {upd.embeddedPost && (
                  <div className="p-3 rounded-lg border border-slate-200 bg-slate-50 flex items-center gap-3 text-xs">
                    <FileText className="w-4 h-4 text-blue-600 shrink-0" />
                    <div className="min-w-0">
                      <div className="font-bold text-slate-800 truncate">
                        Embedded Article: {upd.embeddedPost.title}
                      </div>
                      <div className="text-slate-500 font-mono text-[11px]">
                        /article/{upd.embeddedPost.slug}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ))
          )}
        </div>

        <MediaPickerModal
          isOpen={pickerTarget === 'update'}
          onClose={() => setPickerTarget(null)}
          onSelect={(asset: MediaAsset) => {
            setUpdateImageUrl(asset.url);
            setPickerTarget(null);
          }}
          title="Select Update Photo"
          imagesOnly={true}
        />
      </div>
    );
  }

  // =========================================================================
  // VIEW 1: LIVEBLOG MANAGEMENT TABLE
  // =========================================================================
  const totalLiveblogs = liveblogs.length;
  const activeLiveCount = liveblogs.filter((lb) => lb.published && lb.isLive).length;
  const pausedPublishedCount = liveblogs.filter((lb) => lb.published && !lb.isLive).length;
  const draftLiveblogsCount = liveblogs.filter((lb) => !lb.published).length;

  return (
    <div className="space-y-6">
      {/* 1. Page Header matching Posts & Articles */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-slate-900 text-white flex items-center justify-center shadow-md shadow-slate-900/10 shrink-0">
            <Radio className="w-6 h-6 text-sky-400" />
          </div>
          <div>
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">
              Live Blog
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Manage live breaking coverage and real-time updates
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={openCreateForm}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-black shadow-md shadow-blue-600/20 transition active:scale-95 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>New Liveblog</span>
        </button>
      </div>

      {/* 2. Main Workspace Grid (Left 9 cols Table, Right 3 cols Quick Actions & Status) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-9 bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
          <div className="px-5 py-3 border-b border-slate-200 bg-slate-50/70">
            <h2 className="text-sm font-bold text-blue-600">Liveblogs</h2>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-white text-slate-700 text-xs font-bold">
                <th className="py-3.5 px-4 w-24">Live</th>
                <th className="py-3.5 px-4">Title</th>
                <th className="py-3.5 px-4">Author</th>
                <th className="py-3.5 px-4 text-center w-24">Updates</th>
                <th className="py-3.5 px-4 whitespace-nowrap">Started</th>
                <th className="py-3.5 px-4 w-28">Published</th>
                <th className="py-3.5 px-4 text-right w-60">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/80">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400 text-xs">
                    Loading liveblogs...
                  </td>
                </tr>
              ) : liveblogs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-14 text-center text-slate-500 text-sm">
                    <div className="space-y-3">
                      <p>No liveblogs created yet.</p>
                      <button
                        type="button"
                        onClick={openCreateForm}
                        className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Create First Liveblog</span>
                      </button>
                    </div>
                  </td>
                </tr>
              ) : (
                liveblogs.map((lb) => {
                  const isRowDv = lb.language === 'dv';
                  return (
                    <tr key={lb.id} className="hover:bg-slate-50/80 transition-colors">
                      {/* Live / Paused Badge */}
                      <td className="py-3.5 px-4">
                        <button
                          type="button"
                          onClick={() => handleToggleLive(lb)}
                          title="Click to toggle Live / Paused"
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer transition ${
                            lb.isLive
                              ? 'bg-red-600 text-white hover:bg-red-700'
                              : 'bg-slate-500 text-white hover:bg-slate-600'
                          }`}
                        >
                          {lb.isLive && (
                            <span className="w-1.5 h-1.5 rounded-full bg-yellow-300 animate-ping" />
                          )}
                          <span>{lb.isLive ? 'Live' : 'Paused'}</span>
                        </button>
                      </td>

                      {/* Title */}
                      <td className="py-3.5 px-4 max-w-md">
                        <button
                          type="button"
                          onClick={() => openManageUpdates(lb)}
                          dir={isRowDv ? 'rtl' : 'ltr'}
                          className={`text-left font-semibold text-slate-900 hover:text-blue-600 transition line-clamp-1 cursor-pointer ${
                            isRowDv ? 'font-thaana text-base' : 'text-[13px]'
                          }`}
                        >
                          {lb.title}
                        </button>
                      </td>

                      {/* Author */}
                      <td className="py-3.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                        {lb.author?.name || 'Administrator'}
                      </td>

                      {/* Updates Count Pill */}
                      <td className="py-3.5 px-4 text-center">
                        <span className="inline-flex items-center justify-center min-w-[28px] px-2 py-0.5 rounded-full bg-sky-100 text-sky-700 text-xs font-bold">
                          {lb.updatesCount}
                        </span>
                      </td>

                      {/* Started Date */}
                      <td className="py-3.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                        {formatStartedDate(lb.createdAt)}
                      </td>

                      {/* Published Pill */}
                      <td className="py-3.5 px-4">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                            lb.published
                              ? 'bg-sky-100 text-sky-700'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {lb.published ? 'Published' : 'Draft'}
                        </span>
                      </td>

                      {/* Actions matching Screenshot 5 */}
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openManageUpdates(lb)}
                            className="px-3 py-1.5 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1 transition cursor-pointer"
                          >
                            <SlidersHorizontal className="w-3 h-3" />
                            <span>Manage</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleToggleLive(lb)}
                            title={lb.isLive ? 'Pause Liveblog' : 'Set Live'}
                            className="p-1.5 rounded-md border border-slate-200 hover:bg-slate-100 text-slate-600 transition cursor-pointer"
                          >
                            {lb.isLive ? (
                              <PauseCircle className="w-3.5 h-3.5" />
                            ) : (
                              <PlayCircle className="w-3.5 h-3.5 text-emerald-600" />
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => openEditForm(lb)}
                            title="Edit Liveblog Settings"
                            className="p-1.5 rounded-md border border-slate-200 hover:bg-slate-100 text-slate-600 transition cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>

                          <a
                            href={`/liveblog/${lb.slug}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="Open Public Liveblog Page"
                            className="p-1.5 rounded-md border border-slate-200 hover:bg-slate-100 text-slate-600 transition inline-flex"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>

                          <button
                            type="button"
                            onClick={() => handleDeleteLiveblog(lb)}
                            title="Delete Liveblog"
                            className="p-1.5 rounded-md border border-rose-200 hover:bg-rose-50 text-rose-600 transition cursor-pointer"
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
        </div>

        {/* Right Column (3 cols): Quick Actions & Live Blog Status */}
        <div className="lg:col-span-3 space-y-6">
          {onNavigateSection && (
            <ContentQuickActions
              currentSection="liveblog"
              onNavigate={onNavigateSection}
            />
          )}

          <StatusDonutCard
            title="Live Blog Status"
            total={totalLiveblogs}
            totalLabel="Total"
            segments={[
              {
                label: 'Live Now',
                count: activeLiveCount,
                color: '#10b981',
                dotClass: 'bg-emerald-500',
              },
              {
                label: 'Paused',
                count: pausedPublishedCount,
                color: '#06b6d4',
                dotClass: 'bg-cyan-500',
              },
              {
                label: 'Draft',
                count: draftLiveblogsCount,
                color: '#f59e0b',
                dotClass: 'bg-amber-500',
              },
            ]}
          />
        </div>
      </div>
    </div>
  );
}
