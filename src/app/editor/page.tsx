'use client';

import React, { useState, useEffect, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Navbar, Footer } from '@/components/Navbar';
import { MediaPickerModal, MediaAsset } from '@/components/MediaPickerModal';
import { useApp } from '@/components/AppProvider';
import {
  PenTool,
  Save,
  Send,
  CheckCircle2,
  History,
  RotateCcw,
  Plus,
  Eye,
  FileText,
  Lock,
  Sparkles,
  Image as ImageIcon,
  Blocks,
  AlertCircle,
  MessageSquare,
  Check,
  UserCheck,
} from 'lucide-react';

interface RevisionItem {
  id: string;
  versionNumber: number;
  titleEn: string;
  titleDv: string;
  status: string;
  note?: string | null;
  createdAt: string;
  editor: { name: string; nameDv?: string | null };
}

interface PostItem {
  id: string;
  slug: string;
  titleEn: string;
  titleDv: string;
  status: string;
  type: string;
  assignedEditorId?: string | null;
  authorId?: string;
  editorialFeedback?: string | null;
  updatedAt: string;
}

function ContentEditorStudio() {
  const searchParams = useSearchParams();
  const initialPostId = searchParams.get('postId');
  const { lang, user, websiteLangSettings } = useApp();
  const isDv = lang === 'dv';

  // Editorial Language Mode: English is OFF by default; Dhivehi is always active
  const [englishEnabled, setEnglishEnabled] = useState<boolean>(
    websiteLangSettings?.englishEnabled ?? false
  );

  useEffect(() => {
    if (websiteLangSettings) {
      setEnglishEnabled(Boolean(websiteLangSettings.englishEnabled));
    }
  }, [websiteLangSettings]);

  const [posts, setPosts] = useState<PostItem[]>([]);
  const [categories, setCategories] = useState<Array<{ id: string; nameEn: string; nameDv: string }>>([]);
  const [selectedPostId, setSelectedPostId] = useState<string>(initialPostId || 'NEW');

  // Queue filter tab
  const [queueTab, setQueueTab] = useState<'all' | 'assigned' | 'review' | 'changes'>('all');

  const [titleEn, setTitleEn] = useState('');
  const [subtitleEn, setSubtitleEn] = useState('');
  const [excerptEn, setExcerptEn] = useState('');
  const [contentEn, setContentEn] = useState('');

  const [titleDv, setTitleDv] = useState('');
  const [subtitleDv, setSubtitleDv] = useState('');
  const [excerptDv, setExcerptDv] = useState('');
  const [contentDv, setContentDv] = useState('');

  const [slug, setSlug] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [coverImage, setCoverImage] = useState('');
  const [featuredMediaId, setFeaturedMediaId] = useState<string | null>(null);
  const [status, setStatus] = useState('DRAFT');
  const [editorialFeedback, setEditorialFeedback] = useState<string | null>(null);
  const [reviewerFeedbackInput, setReviewerFeedbackInput] = useState('');
  const [showFeedbackModal, setShowFeedbackModal] = useState(false);

  const [featured, setFeatured] = useState(false);
  const [breaking, setBreaking] = useState(false);
  const [revisionNote, setRevisionNote] = useState('');
  const [revisions, setRevisions] = useState<RevisionItem[]>([]);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [mediaModalOpen, setMediaModalOpen] = useState(false);

  const canPublish = user?.permissions?.includes('publish_post');
  const canReview = user?.permissions?.includes('review_content') || canPublish;
  const isAssignedDvOnly = user?.assignedLanguage === 'dv';
  const isAssignedEnOnly = user?.assignedLanguage === 'en';

  const loadList = async () => {
    const [pRes, cRes] = await Promise.all([
      fetch('/api/posts?all=true'),
      fetch('/api/categories'),
    ]);
    if (pRes.ok) {
      const pData = await pRes.json();
      setPosts(pData.posts || []);
    }
    if (cRes.ok) {
      const cData = await cRes.json();
      setCategories(cData.categories || []);
    }
  };

  useEffect(() => {
    loadList();
  }, []);

  useEffect(() => {
    if (!selectedPostId || selectedPostId === 'NEW') {
      setTitleEn('');
      setSubtitleEn('');
      setExcerptEn('');
      setContentEn('');
      setTitleDv('');
      setSubtitleDv('');
      setExcerptDv('');
      setContentDv('');
      setSlug('');
      setStatus('DRAFT');
      setEditorialFeedback(null);
      setFeatured(false);
      setBreaking(false);
      setRevisions([]);
      return;
    }

    async function loadPostDetails() {
      const res = await fetch(`/api/posts/${selectedPostId}`);
      if (res.ok) {
        const data = await res.json();
        const p = data.post;
        if (p) {
          setTitleEn(p.titleEn || '');
          setSubtitleEn(p.subtitleEn || '');
          setExcerptEn(p.excerptEn || '');
          setContentEn(p.contentEn || '');
          setTitleDv(p.titleDv || '');
          setSubtitleDv(p.subtitleDv || '');
          setExcerptDv(p.excerptDv || '');
          setContentDv(p.contentDv || '');
          setSlug(p.slug || '');
          setCategoryId(p.categoryId || '');
          setCoverImage(p.coverImage || '');
          setFeaturedMediaId(p.featuredMediaId || null);
          setStatus(p.status || 'DRAFT');
          setEditorialFeedback(p.editorialFeedback || null);
          setFeatured(Boolean(p.featured));
          setBreaking(Boolean(p.breaking));
          setRevisions(p.revisions || []);
        }
      }
    }
    loadPostDetails();
  }, [selectedPostId]);

  const handleSave = async (targetStatus: string, customFeedback?: string) => {
    setSaving(true);
    setFeedback('');

    try {
      const payload: Record<string, unknown> = {
        titleEn: titleEn?.trim() || titleDv?.trim() || 'Untitled Story',
        subtitleEn: titleEn ? subtitleEn : (subtitleEn || null),
        excerptEn: titleEn ? excerptEn : (excerptEn || null),
        contentEn: titleEn ? contentEn : (contentEn || ''),
        titleDv: titleDv?.trim() || 'ސުރުޚީ ނެތް ލިޔުމެއް',
        subtitleDv,
        excerptDv,
        contentDv,
        categoryId: categoryId || null,
        coverImage: coverImage || null,
        featuredMediaId,
        status: targetStatus,
        featured,
        breaking,
        revisionNote: revisionNote || `Workflow status updated to ${targetStatus}`,
      };

      if (customFeedback !== undefined) {
        payload.editorialFeedback = customFeedback;
      }

      const isNew = selectedPostId === 'NEW';
      const res = await fetch(
        isNew ? '/api/posts' : `/api/posts/${selectedPostId}`,
        {
          method: isNew ? 'POST' : 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        }
      );

      if (res.ok) {
        const data = await res.json();
        setSelectedPostId(data.post.id);
        setSlug(data.post.slug);
        setStatus(data.post.status);
        setEditorialFeedback(data.post.editorialFeedback || null);
        setRevisionNote('');
        setShowFeedbackModal(false);
        setReviewerFeedbackInput('');
        await loadList();
        const detailRes = await fetch(`/api/posts/${data.post.id}`);
        if (detailRes.ok) {
          const detailData = await detailRes.json();
          setRevisions(detailData.post?.revisions || []);
        }
        setFeedback(
          isDv
            ? `ލިޔުމާއި ރިވިޜަން ކާމިޔާބުކަމާއެކު ރައްކާކުރެވިއްޖެ (${data.post.status})`
            : `Saved & versioned as ${data.post.status}!`
        );
        setTimeout(() => setFeedback(''), 4000);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleRestoreRevision = async (revisionId: string) => {
    if (!selectedPostId || selectedPostId === 'NEW') return;
    setSaving(true);
    try {
      const res = await fetch(`/api/posts/${selectedPostId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ restoreRevisionId: revisionId }),
      });
      if (res.ok) {
        const detailRes = await fetch(`/api/posts/${selectedPostId}`);
        if (detailRes.ok) {
          const d = await detailRes.json();
          const p = d.post;
          setTitleEn(p.titleEn);
          setTitleDv(p.titleDv);
          setExcerptEn(p.excerptEn || '');
          setExcerptDv(p.excerptDv || '');
          setContentEn(p.contentEn || '');
          setContentDv(p.contentDv || '');
          setRevisions(p.revisions || []);
          setFeedback(isDv ? 'ކުރީގެ ރިވިޜަން އިއާދަކުރެވިއްޖެ!' : 'Revision restored!');
        }
      }
    } finally {
      setSaving(false);
    }
  };

  if (!user) {
    return (
      <>
        <Navbar />
        <div className="max-w-xl mx-auto my-20 p-8 bg-white rounded-3xl border border-slate-200 text-center space-y-4">
          <h2 className="text-xl font-bold">Content Editor Access Required</h2>
          <p className="text-sm text-slate-600">
            Please sign in with an Author, Editor, or Administrator account to access the Editorial Studio.
          </p>
          <Link href="/login" className="inline-block px-5 py-2.5 rounded-xl bg-sky-600 text-white text-xs font-bold">
            Sign In
          </Link>
        </div>
        <Footer />
      </>
    );
  }

  // Filter posts queue
  const filteredQueue = posts.filter((p) => {
    if (queueTab === 'assigned') {
      return p.assignedEditorId === user.id || p.authorId === user.id;
    }
    if (queueTab === 'review') {
      return p.status === 'REVIEW';
    }
    if (queueTab === 'changes') {
      return p.status === 'CHANGES_REQUESTED';
    }
    return true;
  });

  return (
    <>
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 py-8 space-y-8">
        {/* Studio Top Control Header */}
        <div className="bg-slate-950 text-white rounded-3xl p-6 md:p-8 border border-slate-800 shadow-xl flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="p-3 rounded-2xl bg-indigo-500/20 text-indigo-400 border border-indigo-500/30">
              <PenTool className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className={`text-xl md:text-2xl font-extrabold ${isDv ? 'thaana-heading' : ''}`}>
                  {isDv ? 'ރިދަލި ކޮންޓެންޓް އެޑިޓަރ ސްޓޫޑިއޯ' : 'Ridhali Content Editor Studio'}
                </h1>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                  {user.assignedLanguage === 'dv'
                    ? 'Dhivehi Editor'
                    : user.assignedLanguage === 'en'
                    ? 'English Editor'
                    : 'Bilingual Editor'}
                </span>
              </div>
              <p className="text-xs text-slate-400">
                {isDv
                  ? 'ދެބަހުގެ ލިޔުންތައް ތައްޔާރުކޮށް، ރިވިއު މަރުޙަލާއަށް ފޮނުއްވައި، ރިވިޜަން ތާރީޚު ބަލަހައްޓަވާ.'
                  : 'Independent English (LTR) & Dhivehi (RTL) composition, editorial review workflow, and revision rollback.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Language Workflow Control */}
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-xs shadow-inner">
              <span className="text-slate-400 font-bold">{isDv ? 'ބަސް:' : 'Workflow:'}</span>
              <span className="px-2 py-0.5 rounded font-bold text-[11px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                ދިވެހި (Dhivehi)
              </span>
              <button
                type="button"
                onClick={() => setEnglishEnabled(!englishEnabled)}
                className={`px-2.5 py-0.5 rounded text-[11px] font-bold border transition ${
                  englishEnabled
                    ? 'bg-sky-500/20 text-sky-300 border-sky-400/40 hover:bg-sky-500/30'
                    : 'bg-slate-800 text-slate-400 border-slate-700 hover:text-slate-200'
                }`}
                title={englishEnabled ? 'Switch English fields OFF' : 'Switch English fields ON'}
              >
                English: {englishEnabled ? 'ON' : 'OFF'}
              </button>
            </div>

            {feedback && (
              <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-400 bg-emerald-950/80 px-3 py-1.5 rounded-xl border border-emerald-700">
                <CheckCircle2 className="w-4 h-4" />
                {feedback}
              </span>
            )}

            {selectedPostId && selectedPostId !== 'NEW' && (
              <Link
                href={`/builder?postId=${selectedPostId}`}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white transition shadow"
                title="Open in Ridhali Visual Page Builder"
              >
                <Blocks className="w-4 h-4" />
                <span>{isDv ? 'ވިޜުއަލް ބިލްޑަރ' : 'Visual Page Builder'}</span>
              </Link>
            )}

            {slug && (
              <Link
                href={`/article/${slug}`}
                target="_blank"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-white transition"
              >
                <Eye className="w-4 h-4 text-sky-400" />
                <span>{isDv ? 'ލައިވް ބައްލަވާ' : 'Preview'}</span>
              </Link>
            )}

            <button
              onClick={() => handleSave('DRAFT')}
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 border border-slate-700 transition"
            >
              <Save className="w-4 h-4" />
              <span>{isDv ? 'ޑްރާފްޓް' : 'Save Draft'}</span>
            </button>

            <button
              onClick={() => handleSave('REVIEW')}
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold transition shadow"
            >
              <Send className="w-4 h-4" />
              <span>{isDv ? 'ރިވިއުއަށް ފޮނުއްވާ' : 'Submit for Review'}</span>
            </button>

            {canReview && (
              <>
                <button
                  onClick={() => setShowFeedbackModal(true)}
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border border-rose-500/40 text-xs font-bold transition"
                >
                  <AlertCircle className="w-4 h-4" />
                  <span>Request Changes</span>
                </button>

                <button
                  onClick={() => handleSave('APPROVED')}
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold transition"
                >
                  <Check className="w-4 h-4" />
                  <span>Approve</span>
                </button>
              </>
            )}

            {canPublish && (
              <button
                onClick={() => handleSave('PUBLISHED')}
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold shadow-lg transition"
              >
                <Sparkles className="w-4 h-4" />
                <span>{isDv ? 'ޝާއިޢުކުރައްވާ' : 'Publish Live'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Editorial Changes Requested Banner */}
        {editorialFeedback && (
          <div className="bg-rose-50 border border-rose-300 rounded-2xl p-4 md:p-5 flex items-start gap-3.5 text-xs text-rose-950 shadow-sm">
            <div className="p-2 rounded-xl bg-rose-200 text-rose-800 shrink-0">
              <MessageSquare className="w-4 h-4" />
            </div>
            <div className="space-y-1">
              <div className="font-bold text-sm text-rose-900">
                {isDv ? 'ރިވިއުކުރި ފަރާތުގެ އިޞްލާޙީ ނޯޓު:' : 'Editorial Feedback (Changes Requested):'}
              </div>
              <p className="text-rose-800 leading-relaxed whitespace-pre-line">{editorialFeedback}</p>
            </div>
          </div>
        )}

        {/* Changes Request Modal for Reviewers */}
        {showFeedbackModal && (
          <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl p-6 max-w-lg w-full space-y-4 shadow-2xl border border-slate-200">
              <div className="flex items-center gap-2 text-rose-700">
                <AlertCircle className="w-5 h-5" />
                <h3 className="font-extrabold text-base">Request Editorial Changes</h3>
              </div>
              <p className="text-xs text-slate-600">
                Provide clear feedback for the content author or translator explaining what needs to be revised before approval.
              </p>
              <textarea
                rows={4}
                value={reviewerFeedbackInput}
                onChange={(e) => setReviewerFeedbackInput(e.target.value)}
                placeholder="Specify factual corrections, translation adjustments, or formatting needs..."
                className="w-full p-3 rounded-2xl border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-rose-500"
              />
              <div className="flex justify-end gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setShowFeedbackModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 font-bold text-slate-700 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => handleSave('CHANGES_REQUESTED', reviewerFeedbackInput)}
                  disabled={!reviewerFeedbackInput.trim() || saving}
                  className="px-4 py-2 rounded-xl bg-rose-600 text-white font-bold hover:bg-rose-500 disabled:opacity-50"
                >
                  Submit Feedback & Request Changes
                </button>
              </div>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Left Column: Post Queue & Settings */}
          <aside className="lg:col-span-3 space-y-6">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                  {isDv ? 'ލިޔުންތައް' : 'Editorial Queue'}
                </h2>
                <button
                  onClick={() => setSelectedPostId('NEW')}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-600 text-white text-xs font-bold"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{isDv ? 'އައު' : 'New'}</span>
                </button>
              </div>

              {/* Queue Filter Tabs */}
              <div className="grid grid-cols-2 gap-1 bg-slate-100 p-1 rounded-xl text-[11px] font-bold">
                <button
                  type="button"
                  onClick={() => setQueueTab('all')}
                  className={`py-1 rounded-lg transition ${
                    queueTab === 'all' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  All ({posts.length})
                </button>
                <button
                  type="button"
                  onClick={() => setQueueTab('assigned')}
                  className={`py-1 rounded-lg transition ${
                    queueTab === 'assigned' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Assigned
                </button>
                <button
                  type="button"
                  onClick={() => setQueueTab('review')}
                  className={`py-1 rounded-lg transition ${
                    queueTab === 'review' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  In Review
                </button>
                <button
                  type="button"
                  onClick={() => setQueueTab('changes')}
                  className={`py-1 rounded-lg transition ${
                    queueTab === 'changes' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Changes
                </button>
              </div>

              <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                {filteredQueue.map((item) => (
                  <button
                    key={item.id}
                    onClick={() => setSelectedPostId(item.id)}
                    className={`w-full text-left p-2.5 rounded-xl border text-xs transition ${
                      selectedPostId === item.id
                        ? 'bg-sky-50 border-sky-500 text-slate-900 font-bold'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <div className="truncate">{isDv ? item.titleDv : item.titleEn}</div>
                    <div className="flex items-center justify-between mt-1 text-[10px] text-slate-500">
                      <span>{item.type}</span>
                      <span
                        className={`px-1.5 py-0.5 rounded font-bold ${
                          item.status === 'PUBLISHED'
                            ? 'bg-emerald-100 text-emerald-800'
                            : item.status === 'REVIEW'
                            ? 'bg-amber-100 text-amber-800'
                            : item.status === 'CHANGES_REQUESTED'
                            ? 'bg-rose-100 text-rose-800'
                            : item.status === 'APPROVED'
                            ? 'bg-sky-100 text-sky-800'
                            : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        {item.status}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Publishing Settings */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                {isDv ? 'ކެޓަގަރީ އަދި ސެޓިންގްސް' : 'Publishing Settings'}
              </h2>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {isDv ? 'ކެޓަގަރީ' : 'Section / Category'}
                </label>
                <select
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-slate-50 focus:bg-white"
                >
                  <option value="">— Select Category —</option>
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {isDv ? cat.nameDv : cat.nameEn}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700">
                  {isDv ? 'ކަވަރ ފޮޓޯ (Featured Image)' : 'Featured Cover Image'}
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={coverImage}
                    onChange={(e) => setCoverImage(e.target.value)}
                    placeholder="/uploads/..."
                    className="flex-1 px-3 py-2 rounded-xl border border-slate-300 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => setMediaModalOpen(true)}
                    className="px-3 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold flex items-center gap-1 shrink-0"
                  >
                    <ImageIcon className="w-3.5 h-3.5" />
                    <span>Pick</span>
                  </button>
                </div>
                {coverImage && (
                  <div className="h-24 rounded-xl overflow-hidden bg-slate-900 border border-slate-200 mt-1">
                    <img src={coverImage} alt="Featured" className="w-full h-full object-cover" />
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {isDv ? 'ރިވިޜަން ނޯޓު' : 'Revision Change Note'}
                </label>
                <input
                  type="text"
                  value={revisionNote}
                  onChange={(e) => setRevisionNote(e.target.value)}
                  placeholder="e.g. Added fact-checked dispatches"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                />
              </div>

              <div className="space-y-2 pt-2 border-t border-slate-100 text-xs">
                <label className="flex items-center gap-2 cursor-pointer font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={featured}
                    onChange={(e) => setFeatured(e.target.checked)}
                    className="rounded text-sky-600"
                  />
                  <span>{isDv ? 'ފީޗަރ ރިޕޯޓެއްގެ ގޮތުގައި' : 'Featured Cover Story'}</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={breaking}
                    onChange={(e) => setBreaking(e.target.checked)}
                    className="rounded text-red-600"
                  />
                  <span>{isDv ? 'ކުއްލި ޚަބަރު ޓިކަރގައި' : 'Breaking News Ticker'}</span>
                </label>
              </div>
            </div>

            {/* Revision History Rollback Panel */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
              <div className="flex items-center gap-2">
                <History className="w-4 h-4 text-indigo-600" />
                <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
                  {isDv ? 'ރިވިޜަން ތާރީޚު' : 'Revision History'} ({revisions.length})
                </h2>
              </div>

              <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                {revisions.map((rev) => (
                  <div
                    key={rev.id}
                    className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between font-bold text-slate-800">
                      <span>v{rev.versionNumber} — {rev.status}</span>
                      <button
                        onClick={() => handleRestoreRevision(rev.id)}
                        className="inline-flex items-center gap-1 text-[11px] text-sky-600 hover:underline"
                        title="Restore this version"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Restore</span>
                      </button>
                    </div>
                    <p className="text-[11px] text-slate-600">{rev.note}</p>
                    <div className="text-[10px] text-slate-400">
                      {rev.editor?.name} • {new Date(rev.createdAt).toLocaleTimeString()}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </aside>

          {/* Composition Panes - Dynamically adapts to Dhivehi-only or Bilingual mode */}
          <section
            className={`lg:col-span-9 grid gap-6 ${
              englishEnabled ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1'
            }`}
          >
            {/* English LTR Composition Pane - Completely hidden when English is OFF */}
            {englishEnabled && (
              <div
                dir="ltr"
                className={`bg-white rounded-3xl border p-6 shadow-sm space-y-4 font-sans ${
                  isAssignedDvOnly ? 'opacity-80 border-slate-200' : 'border-sky-200 ring-1 ring-sky-100'
                }`}
              >
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-slate-800">
                    <FileText className="w-4 h-4 text-sky-600" />
                    <span>English Article (LTR)</span>
                  </span>
                  {isAssignedEnOnly && (
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-sky-100 text-sky-800">
                      Your Primary Language
                    </span>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Title (EN)</label>
                  <input
                    type="text"
                    value={titleEn}
                    onChange={(e) => setTitleEn(e.target.value)}
                    placeholder="Headline in English..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Subtitle / Dek</label>
                  <textarea
                    rows={2}
                    value={subtitleEn}
                    onChange={(e) => setSubtitleEn(e.target.value)}
                    placeholder="Supporting deck or subtitle..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Article Excerpt</label>
                  <textarea
                    rows={2}
                    value={excerptEn}
                    onChange={(e) => setExcerptEn(e.target.value)}
                    placeholder="Brief synopsis for index teasers..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Full Content Body</label>
                  <textarea
                    rows={14}
                    value={contentEn}
                    onChange={(e) => setContentEn(e.target.value)}
                    placeholder="Draft English dispatches, paragraphs, interview pull quotes..."
                    className="w-full p-3 rounded-2xl border border-slate-300 text-sm leading-relaxed"
                  />
                </div>
              </div>
            )}

            {/* Dhivehi Thaana RTL Composition Pane */}
            <div
              dir="rtl"
              className={`bg-white rounded-3xl border p-6 shadow-sm space-y-4 font-faruma font-thaana ${
                isAssignedEnOnly ? 'opacity-80 border-slate-200' : 'border-sky-200 ring-1 ring-sky-100'
              }`}
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-slate-800 font-sans">
                  <FileText className="w-4 h-4 text-emerald-600" />
                  <span className="font-thaana">ދިވެހި ލިޔުން (Faruma RTL)</span>
                </span>
                {isAssignedDvOnly && (
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800 font-sans">
                    Your Primary Language
                  </span>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">ސުރުޚީ (DV)</label>
                <input
                  type="text"
                  dir="rtl"
                  value={titleDv}
                  onChange={(e) => setTitleDv(e.target.value)}
                  placeholder="ދިވެހި ސުރުޚީ..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold font-thaana focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">ފަރަޢީ ސުރުޚީ</label>
                <textarea
                  rows={2}
                  dir="rtl"
                  value={subtitleDv}
                  onChange={(e) => setSubtitleDv(e.target.value)}
                  placeholder="ސުރުޚީގެ އިތުރު ތަފްޞީލް..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-thaana"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">ޚުލާޞާ (Excerpt)</label>
                <textarea
                  rows={2}
                  dir="rtl"
                  value={excerptDv}
                  onChange={(e) => setExcerptDv(e.target.value)}
                  placeholder="ޚަބަރުގެ ކުރު ޚުލާޞާއެއް..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-thaana"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">މައިގަނޑު ލިޔުން</label>
                <textarea
                  rows={14}
                  dir="rtl"
                  value={contentDv}
                  onChange={(e) => setContentDv(e.target.value)}
                  placeholder="ދިވެހި ބަހުން ލިޔުން ލިޔުއްވާ..."
                  className="w-full p-3 rounded-2xl border border-slate-300 text-sm leading-loose font-thaana"
                />
              </div>
            </div>
          </section>
        </div>
      </main>

      <MediaPickerModal
        isOpen={mediaModalOpen}
        onClose={() => setMediaModalOpen(false)}
        onSelect={(asset: MediaAsset) => {
          setCoverImage(asset.url);
          setFeaturedMediaId(asset.id);
        }}
      />

      <Footer />
    </>
  );
}

export default function ContentEditorPage() {
  return (
    <Suspense fallback={<div className="p-12 text-center text-xs text-slate-500">Loading Content Studio...</div>}>
      <ContentEditorStudio />
    </Suspense>
  );
}
