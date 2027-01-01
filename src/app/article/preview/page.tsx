'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Navbar, Footer } from '@/components/Navbar';
import { SocialEmbedHydrator } from '@/components/SocialEmbedHydrator';
import { useApp } from '@/components/AppProvider';
import { Calendar, Clock, User, Eye, Tag } from 'lucide-react';
import { formatArticleDateTime } from '@/lib/prayer-times';

interface ArticlePreviewDraft {
  language: 'dv' | 'en';
  title: string;
  summary: string;
  content: string;
  coverImage?: string | null;
  photoCaption?: string | null;
  categoryName?: string | null;
  showReporterName: boolean;
  authorName: string;
  tags: string[];
  updatedAt: string;
}

const ARTICLE_PREVIEW_STORAGE_KEY = 'ridhali_article_preview_draft';

function sanitizeHtml(raw: string): string {
  return raw
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/\son\w+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/javascript:/gi, '')
    .replace(/\b(?:font-family|font-size|line-height|background-color)\s*:[^;"']*;?/gi, '');
}

export default function ArticlePreviewPage() {
  const { t } = useApp();
  const [draft, setDraft] = useState<ArticlePreviewDraft | null>(null);
  const [loaded, setLoaded] = useState(false);

  const loadDraft = () => {
    try {
      const raw = localStorage.getItem(ARTICLE_PREVIEW_STORAGE_KEY);
      if (raw) {
        setDraft(JSON.parse(raw));
      } else {
        setDraft(null);
      }
    } catch {
      setDraft(null);
    } finally {
      setLoaded(true);
    }
  };

  useEffect(() => {
    loadDraft();
    const onStorage = (e: StorageEvent) => {
      if (e.key === ARTICLE_PREVIEW_STORAGE_KEY) {
        loadDraft();
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  if (!loaded) {
    return (
      <>
        <Navbar />
        <main className="max-w-5xl mx-auto px-4 py-12">
          <div className="h-96 rounded-2xl bg-slate-200 animate-pulse" />
        </main>
        <Footer />
      </>
    );
  }

  if (!draft) {
    return (
      <>
        <Navbar />
        <main className="max-w-4xl mx-auto px-4 py-16 text-center space-y-4">
          <h1 className="text-2xl font-bold text-slate-900">No Article Preview Available</h1>
          <p className="text-sm text-slate-500">
            Click the <strong>Preview</strong> button inside Create or Edit Article in the Admin Dashboard to preview your draft here.
          </p>
          <Link
            href="/dashboard"
            className="inline-block px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold"
          >
            Back to Dashboard
          </Link>
        </main>
        <Footer />
      </>
    );
  }

  const isDv = draft.language === 'dv';
  const summaryText = (draft.summary || '').replace(/<!--[\s\S]*?-->/g, '').trim();
  const contentText = (draft.content || '').replace(/<!--[\s\S]*?-->/g, '').trim();
  const plainSummary = summaryText.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  const plainContent = contentText.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  const hasDistinctSummary =
    Boolean(plainSummary) &&
    plainSummary !== plainContent &&
    !plainContent.startsWith(plainSummary.replace(/\.\.\.$/, '').trim());

  const isSummaryHtml = /<(p|div|h[1-6]|ul|ol|li|strong|b|em|i|a|br|span|s|del|blockquote)\b/i.test(summaryText);
  const isContentHtml = /<(p|div|h[1-6]|ul|ol|li|strong|b|em|i|a|br|blockquote|hr|img|figure|iframe|span|s|del)\b/i.test(
    contentText
  );

  return (
    <>
      {/* Live Preview Banner */}
      <div className="bg-amber-500 text-slate-950 px-4 py-2.5 text-xs font-bold border-b border-amber-600/30 sticky top-0 z-50">
        <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Eye className="w-4 h-4 shrink-0" />
            <span>
              PREVIEW MODE — This is a live preview of your draft article. Visitors cannot see this until published.
            </span>
          </div>
          <button
            type="button"
            onClick={() => window.close()}
            className="px-3 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-bold transition cursor-pointer"
          >
            Close Preview
          </button>
        </div>
      </div>

      <Navbar />

      <main
        dir={isDv ? 'rtl' : 'ltr'}
        className={`flex-1 max-w-5xl w-full mx-auto px-4 py-8 md:py-12 space-y-10 ${
          isDv ? 'font-thaana thaana-text' : 'font-sans'
        }`}
      >
        {/* Article Header */}
        <header className="bg-white rounded-3xl border border-slate-200/90 p-6 md:p-10 shadow-sm space-y-6">
          {draft.categoryName && (
            <div className="flex items-center gap-2">
              <span className="px-3 py-1 rounded-full text-xs font-bold bg-sky-50 text-sky-700 border border-sky-200">
                {draft.categoryName}
              </span>
            </div>
          )}

          <div className={`space-y-4 ${isDv ? 'text-right' : 'text-left'}`} dir={isDv ? 'rtl' : 'ltr'}>
            <h1
              className={`text-2xl md:text-4xl lg:text-5xl font-extrabold text-slate-900 ${
                isDv ? 'thaana-heading leading-relaxed text-right' : 'leading-tight text-left'
              }`}
            >
              {draft.title || (isDv ? 'ލިޔުމުގެ ސުރުޚީ' : 'Untitled Article')}
            </h1>
          </div>

          <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500">
            {draft.showReporterName && (
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-slate-900 text-white flex items-center justify-center font-bold">
                  <User className="w-4 h-4 text-sky-400" />
                </div>
                <div>
                  <div className="font-bold text-slate-900 text-sm">
                    {t.article.by} {draft.authorName || 'News Desk'}
                  </div>
                </div>
              </div>
            )}

            {(() => {
              const dt = formatArticleDateTime(draft.updatedAt || new Date(), draft.language);
              return (
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-100/90 border border-slate-200/80 text-slate-600">
                  <Clock className="w-3.5 h-3.5 text-[var(--ridhali-comment-accent,#0284C7)] shrink-0" />
                  <span className="font-bold text-slate-800">{dt.timeStr}</span>
                  <span className="text-slate-300">|</span>
                  <span className={isDv ? 'font-thaana text-[13px]' : ''}>{dt.dateStr}</span>
                </div>
              );
            })()}
          </div>
        </header>

        {/* Featured Image + Caption */}
        {draft.coverImage && (
          <figure className="space-y-2">
            <div className="rounded-3xl overflow-hidden shadow-lg max-h-[480px] border border-slate-200">
              <img
                src={draft.coverImage}
                alt={draft.title || 'Featured image'}
                className="w-full h-full object-cover"
              />
            </div>
            {draft.photoCaption && (
              <figcaption
                dir={isDv ? 'rtl' : 'ltr'}
                className={`text-slate-500 text-xs px-2 pt-1 block leading-relaxed ${
                  isDv ? 'text-right font-thaana' : 'text-left font-sans'
                }`}
              >
                <span>{draft.photoCaption}</span>
              </figcaption>
            )}
          </figure>
        )}

        {/* Article Body Card */}
        <article className="bg-white rounded-3xl border border-slate-200/90 p-6 md:p-12 shadow-sm space-y-6">
          {hasDistinctSummary && (
            <div
              dir={isDv ? 'rtl' : 'ltr'}
              className={`p-4 md:p-6 rounded-2xl bg-sky-50/70 border-slate-200 text-slate-800 font-semibold ${
                isDv
                  ? 'thaana-text text-xl leading-relaxed border-r-4 border-r-sky-600 text-right'
                  : 'text-xl leading-relaxed border-l-4 border-l-sky-600 text-left'
              }`}
            >
              {isSummaryHtml ? (
                <div
                  className="[&_p]:mb-2 last:[&_p]:mb-0 [&_b]:font-bold [&_strong]:font-bold [&_i]:italic [&_em]:italic [&_a]:text-sky-600 [&_a]:underline"
                  dangerouslySetInnerHTML={{ __html: sanitizeHtml(summaryText) }}
                />
              ) : (
                <p className="whitespace-pre-line">{summaryText}</p>
              )}
            </div>
          )}

          {plainContent || /<(img|iframe|hr)\b/i.test(contentText) ? (
            isContentHtml ? (
              <>
                <SocialEmbedHydrator html={sanitizeHtml(contentText)} />
                <div
                  dir={isDv ? 'rtl' : 'ltr'}
                  className={`ridhali-article-body prose max-w-none text-slate-800 [&_p]:mb-4 [&_h1]:text-3xl [&_h1]:font-extrabold [&_h1]:my-4 [&_h2]:text-2xl [&_h2]:font-bold [&_h2]:mt-6 [&_h2]:mb-3 [&_h3]:text-xl [&_h3]:font-bold [&_h3]:mt-5 [&_h3]:mb-2 [&_h4]:text-lg [&_h4]:font-bold [&_h4]:mt-4 [&_h4]:mb-2 [&_ul]:list-disc [&_ul]:ps-6 [&_ul]:mb-4 [&_ol]:list-decimal [&_ol]:ps-6 [&_ol]:mb-4 [&_a]:text-sky-600 [&_a]:underline [&_hr]:my-6 [&_hr]:border-slate-200 [&_img]:rounded-2xl [&_img]:my-4 ${
                    isDv ? 'thaana-text text-lg leading-loose text-right' : 'text-base leading-relaxed text-left'
                  }`}
                  dangerouslySetInnerHTML={{ __html: sanitizeHtml(contentText) }}
                />
              </>
            ) : (
              <div
                className={`whitespace-pre-line text-slate-800 ${
                  isDv ? 'thaana-text text-lg leading-loose' : 'text-base leading-relaxed'
                }`}
              >
                {contentText}
              </div>
            )
          ) : (
            <p className="text-sm text-slate-400 italic">
              {isDv ? 'ލިޔުމުގެ މައިގަނޑު އަދި ލިޔެފައެއް ނުވެއެވެ.' : 'No article content written yet.'}
            </p>
          )}

          {/* Tags */}
          {Array.isArray(draft.tags) && draft.tags.length > 0 && (
            <div className="pt-6 border-t border-slate-100 flex flex-wrap items-center gap-2">
              <Tag className="w-3.5 h-3.5 text-slate-400" />
              {draft.tags.map((tag) => (
                <span
                  key={tag}
                  className="px-3 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-semibold"
                >
                  #{tag}
                </span>
              ))}
            </div>
          )}
        </article>
      </main>

      <Footer />
    </>
  );
}
