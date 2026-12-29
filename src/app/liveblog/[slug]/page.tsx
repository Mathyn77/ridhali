'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { Navbar, Footer } from '@/components/Navbar';
import { AdBanner } from '@/components/AdBanner';
import { CommentSection } from '@/components/CommentSection';
import { LiveblogRecord } from '@/lib/liveblog-types';
import { Clock, Share2, Check, Radio } from 'lucide-react';

interface RelatedPostItem {
  id: string;
  slug: string;
  titleEn: string;
  titleDv: string;
  coverImage?: string | null;
  publishedAt?: string | null;
  createdAt: string;
}

interface CommentRecord {
  id: string;
  authorName: string;
  content: string;
  createdAt: string;
}

function formatTimeHHMM(iso: string): string {
  try {
    const d = new Date(iso);
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  } catch {
    return '';
  }
}

function formatDateReadable(iso?: string | null): string {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return '';
  }
}

function sanitizeRichHtml(raw: string): string {
  return raw
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/\son\w+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/javascript:/gi, '');
}

function hasHtmlTags(raw?: string | null): boolean {
  return Boolean(raw && /<(p|div|h[1-6]|ul|ol|li|strong|b|em|i|a|br)\b/i.test(raw));
}

function formatTimeAgoDv(iso?: string | null): string {
  if (!iso) return '';
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.max(0, Math.floor(diffMs / 60000));
  if (mins < 1) return 'މިހާރު';
  if (mins < 60) return `${mins} މިނެޓް ކުރިން`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} ގަޑިއިރު ކުރިން`;
  const days = Math.floor(hrs / 24);
  return `${days} ދުވަސް ކުރިން`;
}

export default function LiveblogDetailPage() {
  const params = useParams<{ slug: string }>();
  const slug = params?.slug || '';

  const [liveblog, setLiveblog] = useState<LiveblogRecord | null>(null);
  const [relatedPosts, setRelatedPosts] = useState<RelatedPostItem[]>([]);
  const [comments, setComments] = useState<CommentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  // Comment form state
  const [commentName, setCommentName] = useState('');
  const [commentText, setCommentText] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);
  const [commentMessage, setCommentMessage] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const fetchLiveblog = useCallback(
    async (silent = false) => {
      if (!slug) return;
      if (!silent) setLoading(true);
      try {
        const res = await fetch(`/api/liveblogs?slug=${encodeURIComponent(slug)}`, {
          cache: 'no-store',
        });
        if (!res.ok) {
          setNotFound(true);
          return;
        }
        const data = await res.json();
        setLiveblog(data.liveblog || null);
        setRelatedPosts(data.relatedPosts || []);
        setNotFound(false);

        if (data.liveblog?.id) {
          const cRes = await fetch(
            `/api/comments?postId=${encodeURIComponent(data.liveblog.id)}`,
            { cache: 'no-store' }
          );
          if (cRes.ok) {
            const cData = await cRes.json();
            setComments(cData.comments || []);
          }
        }
      } catch {
        if (!silent) setNotFound(true);
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [slug]
  );

  useEffect(() => {
    fetchLiveblog(false);
  }, [fetchLiveblog]);

  // Auto-refresh live updates every 30s while Live
  useEffect(() => {
    if (!liveblog?.isLive) return;
    const timer = setInterval(() => {
      fetchLiveblog(true);
    }, 30000);
    return () => clearInterval(timer);
  }, [liveblog?.isLive, fetchLiveblog]);

  const handleCommentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!liveblog || submittingComment) return;
    if (!commentName.trim() || !commentText.trim()) return;

    setSubmittingComment(true);
    setCommentMessage(null);
    try {
      const res = await fetch('/api/comments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          postId: liveblog.id,
          authorName: commentName.trim(),
          content: commentText.trim(),
          language: liveblog.language || 'en',
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setCommentName('');
        setCommentText('');
        setCommentMessage(
          data.comment?.approved
            ? 'Your comment has been published.'
            : 'Thank you! Your comment has been submitted for approval.'
        );
        // Reload comments in case auto-approved
        const cRes = await fetch(`/api/comments?postId=${encodeURIComponent(liveblog.id)}`, {
          cache: 'no-store',
        });
        if (cRes.ok) {
          const cData = await cRes.json();
          setComments(cData.comments || []);
        }
      } else {
        setCommentMessage(data.error || 'Could not submit comment.');
      }
    } catch {
      setCommentMessage('Network error submitting comment.');
    } finally {
      setSubmittingComment(false);
    }
  };

  const handleShareUpdate = (updateId: string) => {
    const shareUrl = `${window.location.origin}/liveblog/${slug}#${updateId}`;
    navigator.clipboard?.writeText(shareUrl);
    setCopiedId(updateId);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const isDv = liveblog?.language === 'dv';
  const latestUpdateTime = liveblog?.updates?.[0]?.timestamp || liveblog?.updatedAt;

  return (
    <div
      dir={isDv ? 'rtl' : 'ltr'}
      className={`min-h-screen flex flex-col bg-[#faf9f6] text-slate-900 ${
        isDv ? 'font-thaana thaana-text' : 'font-sans'
      }`}
    >
      <Navbar />

      {/* Top Crimson Ridhali Live Strip (Compact Dhivehi) */}
      {liveblog && (
        <div dir="rtl" className="bg-[var(--ridhali-breaking-accent,#DC2626)] text-white border-b border-black/15">
          <div className="max-w-7xl mx-auto px-4 py-1.5 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <span
                className={`px-2.5 py-0.5 rounded-md font-thaana text-xs font-bold inline-flex items-center gap-1.5 shrink-0 shadow-xs ${
                  liveblog.isLive
                    ? 'bg-[var(--ridhali-breaking-badge,#FACC15)] text-slate-950'
                    : 'bg-slate-800 text-white'
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    liveblog.isLive ? 'bg-red-600 animate-ping' : 'bg-slate-400'
                  }`}
                />
                <span>{liveblog.isLive ? 'ރިދަލި ލައިވް' : 'މަޑުޖައްސާލެވިފައި'}</span>
              </span>

              <span className="text-xs font-semibold font-thaana truncate">
                {liveblog.title}
                {latestUpdateTime && (
                  <span className="text-[11px] text-red-100 font-normal mr-1.5">
                    - {formatTimeAgoDv(latestUpdateTime)}
                  </span>
                )}
              </span>
            </div>
          </div>
        </div>
      )}

      <main className="max-w-7xl mx-auto px-4 py-8 flex-1 w-full">
        {loading ? (
          <div className="space-y-6">
            <div className="h-9 w-2/3 bg-slate-200 rounded animate-pulse" />
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              <div className="lg:col-span-8 space-y-5">
                <div className="h-80 bg-slate-200 rounded-2xl animate-pulse" />
                <div className="h-44 bg-slate-200 rounded-2xl animate-pulse" />
              </div>
              <div className="lg:col-span-4 h-96 bg-slate-200 rounded-2xl animate-pulse" />
            </div>
          </div>
        ) : notFound || !liveblog ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center max-w-lg mx-auto my-12 space-y-4">
            <Radio className="w-10 h-10 text-red-500 mx-auto" />
            <h1 className="text-xl font-bold text-slate-900">Live Blog Not Found</h1>
            <p className="text-sm text-slate-500">
              This live blog coverage may have been removed or is not yet published.
            </p>
            <Link
              href="/"
              className="inline-block px-5 py-2.5 rounded-lg bg-[#b91c1c] hover:bg-red-800 text-white text-xs font-bold"
            >
              Back to Home
            </Link>
          </div>
        ) : (
          <div className="space-y-12">
            {/* Title & Meta Header */}
            <header className="space-y-2.5 max-w-4xl">
              <h1
                className={`text-2xl md:text-4xl font-black text-slate-900 leading-tight ${
                  isDv ? 'font-thaana text-3xl md:text-4xl leading-relaxed' : ''
                }`}
              >
                {liveblog.title}
              </h1>

              {liveblog.summary &&
                (hasHtmlTags(liveblog.summary) ? (
                  <div
                    className={`text-sm md:text-base text-slate-600 leading-relaxed [&_p]:mb-2 last:[&_p]:mb-0 [&_b]:font-bold [&_strong]:font-bold [&_i]:italic [&_em]:italic [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_a]:text-blue-600 [&_a]:underline ${
                      isDv ? 'font-thaana text-base leading-loose' : ''
                    }`}
                    dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(liveblog.summary) }}
                  />
                ) : (
                  <p
                    className={`text-sm md:text-base text-slate-600 leading-relaxed ${
                      isDv ? 'font-thaana text-base leading-loose' : ''
                    }`}
                  >
                    {liveblog.summary}
                  </p>
                ))}

              <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 pt-1">
                <span className="inline-flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-slate-400" />
                  <span>
                    {formatTimeAgoDv(latestUpdateTime)} ({formatDateReadable(liveblog.createdAt)})
                  </span>
                </span>
                <span className="text-slate-300">|</span>
                <span className="font-semibold text-slate-700">
                  {liveblog.author?.name || 'News Desk'}
                </span>
              </div>
            </header>

            {/* 2-Column Main Content + Sidebar Ads Space (Matching Screenshot 1) */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              {/* Main Column: Hero Banner + Live Updates Feed */}
              <div className="lg:col-span-8 space-y-6">
                {/* Cover Banner or Default Red LIVE Hero */}
                <div className="rounded-2xl overflow-hidden shadow-sm border border-slate-200/80 bg-[#b91c1c]">
                  {liveblog.coverImage ? (
                    <img
                      src={liveblog.coverImage}
                      alt={liveblog.title}
                      className="w-full max-h-[420px] object-cover"
                    />
                  ) : (
                    <div className="w-full aspect-[16/9] bg-gradient-to-br from-[#dc2626] via-[#b91c1c] to-[#991b1b] flex flex-col items-center justify-center p-8 text-center text-white relative overflow-hidden">
                      <div className="px-4 py-1.5 rounded-lg bg-[var(--ridhali-breaking-badge,#FACC15)] text-slate-950 font-thaana font-extrabold text-sm sm:text-base inline-flex items-center gap-2 shadow">
                        <span className="w-2.5 h-2.5 rounded-full bg-red-600 animate-ping" />
                        <span>ރިދަލި ލައިވް</span>
                      </div>
                      <div className="mt-4 px-6 py-3 rounded-lg bg-black/20 backdrop-blur-xs text-3xl md:text-5xl font-black tracking-tight font-thaana">
                        ތާޒާ ޚަބަރު
                      </div>
                      <div className="mt-5 flex items-center gap-2 text-sm text-red-100 font-semibold font-thaana">
                        <img
                          src="/ridhali-logo.png"
                          alt="Ridhali"
                          className="w-6 h-6 rounded-full bg-white p-0.5 object-contain"
                        />
                        <span>ރިދަލި އޮންލައިން މީޑިއާ</span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Live Updates Cards (Matching Screenshots 1, 2, 3) */}
                <div className="space-y-5">
                  {liveblog.updates.length === 0 ? (
                    <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-sm text-slate-500">
                      {isDv
                        ? 'ލައިވް އަޕްޑޭޓްތައް އިރުކޮޅަކުން ފެންނާނެއެވެ...'
                        : 'Live updates will appear here shortly...'}
                    </div>
                  ) : (
                    liveblog.updates.map((upd) => (
                      <article
                        key={upd.id}
                        id={upd.id}
                        className={`bg-white rounded-xl border border-slate-200/90 shadow-2xs p-5 space-y-4 ${
                          isDv
                            ? 'border-r-4 border-r-[var(--ridhali-breaking-accent,#DC2626)]'
                            : 'border-l-4 border-l-[var(--ridhali-breaking-accent,#DC2626)]'
                        }`}
                      >
                        {/* Timestamp & Reporter Pill Row */}
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="px-3 py-0.5 rounded-full bg-[var(--ridhali-breaking-accent,#DC2626)] text-white text-xs font-mono font-bold shadow-2xs">
                              {formatTimeHHMM(upd.timestamp)}
                            </span>
                            <span className="px-3 py-0.5 rounded-full bg-slate-100 text-slate-700 text-xs font-semibold">
                              • {upd.authorName}
                            </span>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleShareUpdate(upd.id)}
                            title="Copy link to this update"
                            className="text-slate-400 hover:text-slate-700 text-xs inline-flex items-center gap-1 cursor-pointer"
                          >
                            {copiedId === upd.id ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-emerald-600" />
                                <span className="text-emerald-600 font-medium">Copied</span>
                              </>
                            ) : (
                              <Share2 className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>

                        {/* Update Text Content */}
                        {upd.content &&
                          (hasHtmlTags(upd.content) ? (
                            <div
                              className={`text-[15px] text-slate-800 leading-relaxed [&_p]:mb-2 last:[&_p]:mb-0 [&_b]:font-bold [&_strong]:font-bold [&_i]:italic [&_em]:italic [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_a]:text-blue-600 [&_a]:underline ${
                                isDv ? 'font-thaana text-lg leading-loose' : ''
                              }`}
                              dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(upd.content) }}
                            />
                          ) : (
                            <div
                              className={`text-[15px] text-slate-800 whitespace-pre-line leading-relaxed ${
                                isDv ? 'font-thaana text-lg leading-loose' : ''
                              }`}
                            >
                              {upd.content}
                            </div>
                          ))}

                        {/* Attached Image */}
                        {upd.imageUrl && (
                          <div className="rounded-xl overflow-hidden border border-slate-200/80 bg-slate-50">
                            <img
                              src={upd.imageUrl}
                              alt="Live update media"
                              className="w-full max-h-[420px] object-contain mx-auto"
                            />
                          </div>
                        )}

                        {/* Embedded Article Preview Card (Matching Screenshot 2) */}
                        {upd.embeddedPost && (
                          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
                            {upd.embeddedPost.coverImage && (
                              <Link
                                href={`/article/${upd.embeddedPost.slug}`}
                                className="block rounded-lg overflow-hidden bg-slate-900"
                              >
                                <img
                                  src={upd.embeddedPost.coverImage}
                                  alt={upd.embeddedPost.title}
                                  className="w-full max-h-72 object-cover hover:scale-[1.01] transition"
                                />
                              </Link>
                            )}

                            <Link
                              href={`/article/${upd.embeddedPost.slug}`}
                              className="block group"
                            >
                              <h3
                                className={`text-lg font-extrabold text-slate-900 group-hover:text-[var(--ridhali-liveblog-accent,#F37A48)] transition ${
                                  isDv ? 'font-thaana text-xl leading-relaxed' : ''
                                }`}
                              >
                                {upd.embeddedPost.title}
                              </h3>
                            </Link>

                            {upd.embeddedPost.excerpt && (
                              <p
                                className={`text-xs sm:text-sm text-slate-600 leading-relaxed ${
                                  isDv ? 'font-thaana text-base leading-loose' : ''
                                }`}
                              >
                                {upd.embeddedPost.excerpt}{' '}
                                <Link
                                  href={`/article/${upd.embeddedPost.slug}`}
                                  className="text-blue-600 hover:underline font-semibold"
                                >
                                  Continue reading...
                                </Link>
                              </p>
                            )}
                          </div>
                        )}
                      </article>
                    ))
                  )}
                </div>
              </div>

              {/* Side Column: Live Blog Ad Space (Connected to Ads Manager: liveblog-sidebar) */}
              <aside className="lg:col-span-4 space-y-6 lg:sticky lg:top-6">
                <AdBanner position="liveblog-sidebar" variant="tall" />
              </aside>
            </div>

            {/* RELATED NEWS SECTION (Strictly shown ONLY if related articles exist!) */}
            {relatedPosts.length > 0 && (
              <section className="space-y-5 pt-4 border-t border-slate-200">
                <h2
                  className={`text-lg md:text-xl font-black text-slate-900 ${
                    isDv ? 'font-thaana text-2xl' : ''
                  }`}
                >
                  {isDv ? 'ގުޅުންހުރި' : 'Related News'}
                </h2>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
                  {relatedPosts.map((rp) => {
                    const rpTitle = isDv
                      ? rp.titleDv || rp.titleEn
                      : rp.titleEn || rp.titleDv;
                    return (
                      <article key={rp.id} className="group flex flex-col">
                        <Link
                          href={`/article/${rp.slug}`}
                          className="aspect-[16/10] w-full rounded-xl overflow-hidden bg-slate-900 block shadow-2xs"
                        >
                          {rp.coverImage ? (
                            <img
                              src={rp.coverImage}
                              alt={rpTitle}
                              className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center bg-slate-800">
                              <img
                                src="/ridhali-logo.png"
                                alt="Ridhali"
                                className="w-12 h-12 opacity-30"
                              />
                            </div>
                          )}
                        </Link>
                        <Link href={`/article/${rp.slug}`} className="mt-3 block">
                          <h3
                            className={`text-sm font-bold text-slate-900 group-hover:text-[var(--ridhali-liveblog-accent,#F37A48)] transition line-clamp-2 leading-snug ${
                              isDv ? 'font-thaana text-base leading-relaxed' : ''
                            }`}
                          >
                            {rpTitle}
                          </h3>
                        </Link>
                        <div className="mt-1.5 text-[11px] text-slate-400 inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          <span>{formatDateReadable(rp.publishedAt || rp.createdAt)}</span>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            )}

            {/* UNIFIED COMMENTS SECTION (Same template across all articles & liveblogs) */}
            <CommentSection postId={liveblog.id} initialComments={comments} />
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}
