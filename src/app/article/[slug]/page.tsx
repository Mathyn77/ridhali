'use client';

import React, { useState, useEffect, use } from 'react';
import Link from 'next/link';
import { Navbar, Footer } from '@/components/Navbar';
import { BlockRenderer } from '@/components/BlockRenderer';
import { AdBanner } from '@/components/AdBanner';
import { CommentSection } from '@/components/CommentSection';
import { useApp } from '@/components/AppProvider';
import { PageBuilderBlock } from '@/lib/builder-types';
import {
  Bookmark,
  BookmarkCheck,
  Lock,
  MessageSquare,
  Calendar,
  User,
  Send,
  Globe,
} from 'lucide-react';

interface DetailedPost {
  id: string;
  slug: string;
  slugDv?: string | null;
  type: string;
  status: string;
  statusEn: string;
  statusDv: string;
  translationStatus?: string | null;
  memberOnly: boolean;
  coverImage?: string | null;
  ogImageEn?: string | null;
  ogImageDv?: string | null;
  featuredMedia?: {
    captionEn?: string | null;
    captionDv?: string | null;
  } | null;
  titleEn: string;
  subtitleEn?: string | null;
  excerptEn?: string | null;
  contentEn: string;
  metaTitleEn?: string | null;
  metaDescEn?: string | null;
  titleDv: string;
  subtitleDv?: string | null;
  excerptDv?: string | null;
  contentDv: string;
  metaTitleDv?: string | null;
  metaDescDv?: string | null;
  useBuilder: boolean;
  builderBlocks: string;
  builderBlocksDv?: string | null;
  views: number;
  publishedAt?: string | null;
  publishedAtDv?: string | null;
  updatedAt: string;
  author: {
    id: string;
    name: string;
    nameDv?: string | null;
    role: string;
    bio?: string | null;
    bioDv?: string | null;
    avatarUrl?: string | null;
  };
  translator?: {
    id: string;
    name: string;
    nameDv?: string | null;
    role: string;
  } | null;
  category?: {
    slug: string;
    nameEn: string;
    nameDv: string;
    color: string;
  } | null;
  comments: Array<{
    id: string;
    content: string;
    authorName?: string;
    language: string;
    createdAt: string;
    user?: { id: string; name: string; nameDv?: string | null; role: string };
  }>;
}

export default function ArticleDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = use(params);
  const { lang, setLang, t, user, registerTranslationUrls, websiteLangSettings, canSwitchLang } = useApp();
  const [post, setPost] = useState<DetailedPost | null>(null);
  const [articleMeta, setArticleMeta] = useState<{
    language?: 'en' | 'dv';
    showReporterName?: boolean;
    tags?: string[];
  } | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [bookmarked, setBookmarked] = useState<boolean>(false);
  const [commenterName, setCommenterName] = useState<string>('');
  const [commentText, setCommentText] = useState<string>('');
  const [submittingComment, setSubmittingComment] = useState<boolean>(false);
  const [commentSuccess, setCommentSuccess] = useState<boolean>(false);

  const isDv = lang === 'dv';

  useEffect(() => {
    async function loadArticle() {
      setLoading(true);
      try {
        const [res, metaRes] = await Promise.all([
          fetch(`/api/posts/${slug}`),
          fetch('/api/settings?key=article_meta'),
        ]);
        if (res.ok) {
          const data = await res.json();
          setPost(data.post);
          if (metaRes.ok && data.post?.id) {
            const metaJson = await metaRes.json();
            const map = metaJson.settings || {};
            if (map[data.post.id]) {
              setArticleMeta(map[data.post.id]);
            }
          }
        }
      } catch (e) {
        console.error('Failed to load article:', e);
      } finally {
        setLoading(false);
      }
    }
    loadArticle();
  }, [slug]);

  // Context-aware bilingual URL linkage & SEO metadata update
  useEffect(() => {
    if (post) {
      registerTranslationUrls({
        en: `/article/${post.slug}`,
        dv: `/article/${post.slugDv || post.slug}`,
      });

      // Update page title from SEO Meta Title or Title
      const seoTitle = (isDv ? post.metaTitleDv || post.titleDv : post.metaTitleEn || post.titleEn) || 'Ridhali';
      document.title = `${seoTitle} - Ridhali`;

      // Update or create meta description tag
      const seoDesc = (isDv ? post.metaDescDv || post.excerptDv : post.metaDescEn || post.excerptEn) || '';
      if (seoDesc) {
        let metaTag = document.querySelector('meta[name="description"]');
        if (!metaTag) {
          metaTag = document.createElement('meta');
          metaTag.setAttribute('name', 'description');
          document.head.appendChild(metaTag);
        }
        metaTag.setAttribute('content', seoDesc);
      }
    }
    return () => {
      registerTranslationUrls(null);
    };
  }, [post, isDv, registerTranslationUrls]);

  const handleBookmarkToggle = async () => {
    if (!user || !post) return;
    const res = await fetch('/api/portal', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'toggle_bookmark', postId: post.id }),
    });
    if (res.ok) {
      const data = await res.json();
      setBookmarked(Boolean(data.bookmarked));
    }
  };

  const handleCommentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!post || !commentText.trim()) return;
    setSubmittingComment(true);
    setCommentSuccess(false);
    try {
      const finalAuthorName =
        commenterName.trim() || (user ? (isDv ? user.nameDv || user.name : user.name) : (isDv ? 'ކިޔުންތެރިއެއް' : 'Reader'));

      const res = await fetch('/api/comments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          postId: post.id,
          authorName: finalAuthorName,
          content: commentText.trim(),
          language: lang,
        }),
      });
      if (res.ok) {
        setCommentText('');
        setCommenterName('');
        setCommentSuccess(true);
        setTimeout(() => setCommentSuccess(false), 5000);
      }
    } finally {
      setSubmittingComment(false);
    }
  };

  if (loading) {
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

  if (!post) {
    return (
      <>
        <Navbar />
        <main className="max-w-4xl mx-auto px-4 py-16 text-center space-y-4">
          <h1 className="text-2xl font-bold text-slate-900">
            {isDv ? 'މި ޞަފްޙާ ނުވަތަ ލިޔުން ނުފެނުނު' : 'Article or Page Not Found'}
          </h1>
          <Link
            href="/"
            className="inline-block px-5 py-2.5 rounded-xl bg-sky-600 text-white text-sm font-semibold"
          >
            {t.nav.home}
          </Link>
        </main>
        <Footer />
      </>
    );
  }

  // Language fallback detection:
  // Strictly hide if English is OFF on the public website (no multi-language switching active)
  const isMultilingualActive = Boolean(canSwitchLang && websiteLangSettings?.englishEnabled);
  const isTargetLanguageMissingOrDraft =
    isMultilingualActive &&
    ((isDv && post.statusDv !== 'PUBLISHED') || (!isDv && post.statusEn !== 'PUBLISHED'));

  let parsedBlocks: PageBuilderBlock[] = [];
  if (post.useBuilder) {
    const rawBlocks =
      isDv && post.builderBlocksDv && post.builderBlocksDv !== '[]'
        ? post.builderBlocksDv
        : post.builderBlocks;
    if (rawBlocks) {
      try {
        parsedBlocks = JSON.parse(rawBlocks);
      } catch {
        parsedBlocks = [];
      }
    }
  }

  return (
    <>
      <Navbar />

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 py-8 md:py-12 space-y-10">
        {/* Contextual Translation Fallback Alert if this language version is not published */}
        {isTargetLanguageMissingOrDraft && (
          <div className="bg-amber-50 border border-amber-300 rounded-2xl p-4 md:p-5 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-amber-200 text-amber-900 flex items-center justify-center shrink-0">
                <Globe className="w-4 h-4" />
              </div>
              <div>
                <div className="font-bold text-amber-950 text-sm">
                  {isDv
                    ? 'މި ޞަފްޙާގެ ދިވެހި ތަރުޖަމާ އަދި ޝާއިޢުކޮށްފައެއް ނުވެއެވެ (ޑްރާފްޓް މަރުޙަލާ)'
                    : 'The English translation of this page is not yet published (Draft Stage)'}
                </div>
                <div className="text-slate-600 mt-0.5">
                  {isDv
                    ? 'ތިރީގައި ދައްކާފައި އެވަނީ ޝާއިޢުކުރެވިފައިވާ އިނގިރޭސި އަޞްލެވެ.'
                    : 'The published Dhivehi version is displayed below as a contextual fallback.'}
                </div>
              </div>
            </div>
            <button
              onClick={() => setLang(isDv ? 'en' : 'dv')}
              className="px-3.5 py-1.5 rounded-xl bg-amber-900 text-white font-bold hover:bg-amber-800 transition shrink-0"
            >
              {isDv ? 'Switch to English' : 'ދިވެހި ބަހަށް ބަދަލުކުރައްވާ'}
            </button>
          </div>
        )}

        {/* Article / Page Header */}
        <header className="bg-white rounded-3xl border border-slate-200/90 p-6 md:p-10 shadow-sm space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              {post.category && (
                <span className="px-3 py-1 rounded-full text-xs font-bold bg-sky-50 text-sky-700 border border-sky-200">
                  {post.category.nameDv || post.category.nameEn}
                </span>
              )}
              {post.memberOnly && (
                <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800">
                  <Lock className="w-3.5 h-3.5" />
                  {t.home.memberExclusive}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              {user && (
                <button
                  onClick={handleBookmarkToggle}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition ${bookmarked
                    ? 'bg-sky-600 text-white border-sky-600'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                >
                  {bookmarked ? (
                    <>
                      <BookmarkCheck className="w-4 h-4" />
                      <span>{isDv ? 'ރައްކާކުރެވިފައި' : 'Saved'}</span>
                    </>
                  ) : (
                    <>
                      <Bookmark className="w-4 h-4" />
                      <span>{t.article.bookmark}</span>
                    </>
                  )}
                </button>
              )}
            </div>
          </div>

          <div className="space-y-4">
            <h1
              className={`text-2xl md:text-4xl lg:text-5xl font-extrabold text-slate-900 ${isDv ? 'thaana-heading leading-relaxed' : 'leading-tight'
                }`}
            >
              {isDv ? post.titleDv : post.titleEn}
            </h1>
            {(isDv ? post.subtitleDv : post.subtitleEn) && (
              <p className="text-lg md:text-xl text-slate-600 leading-relaxed">
                {isDv ? post.subtitleDv : post.subtitleEn}
              </p>
            )}
          </div>

          <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500">
            {articleMeta?.showReporterName !== false && (
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-slate-900 text-white flex items-center justify-center font-bold overflow-hidden shrink-0 border border-slate-200">
                  {post.author?.avatarUrl ? (
                    <img
                      src={post.author.avatarUrl}
                      alt={isDv ? post.author?.nameDv || post.author?.name : post.author?.name}
                      className="w-full h-full object-cover object-top"
                    />
                  ) : (
                    <User className="w-4 h-4 text-sky-400" />
                  )}
                </div>
                <div>
                  <div className="font-bold text-slate-900 text-sm">
                    {t.article.by}{' '}
                    {isDv ? post.author?.nameDv || post.author?.name : post.author?.name}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {isDv ? post.author?.bioDv || post.author?.bio : post.author?.bio}
                  </div>
                </div>
              </div>
            )}

            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-slate-400" />
              <span>
                {post.publishedAt
                  ? new Date(post.publishedAt).toLocaleDateString(isDv ? 'dv-MV' : 'en-US', {
                    year: 'numeric',
                    month: 'short',
                    day: 'numeric',
                  })
                  : new Date(post.updatedAt).toLocaleDateString()}
              </span>
            </div>
          </div>
        </header>

        {/* Cover Image with Caption/Credit (Matching User Reference Image) */}
        {!post.useBuilder && post.coverImage && (
          <figure className="space-y-2">
            <div className="rounded-3xl overflow-hidden shadow-lg max-h-[480px] border border-slate-200">
              <img
                src={post.coverImage}
                alt={isDv ? post.titleDv : post.titleEn}
                className="w-full h-full object-cover"
              />
            </div>
            {((isDv ? post.ogImageDv : post.ogImageEn) || post.ogImageDv || post.ogImageEn || post.featuredMedia?.captionDv || post.featuredMedia?.captionEn) && (
              <figcaption
                dir={isDv ? 'rtl' : 'ltr'}
                className={`text-slate-500 text-xs px-2 pt-1 block leading-relaxed ${isDv ? 'text-right font-thaana' : 'text-left font-sans'
                  }`}
              >
                <span>
                  {isDv
                    ? post.ogImageDv || post.ogImageEn || post.featuredMedia?.captionDv || post.featuredMedia?.captionEn
                    : post.ogImageEn || post.ogImageDv || post.featuredMedia?.captionEn || post.featuredMedia?.captionDv}
                </span>
              </figcaption>
            )}
          </figure>
        )}

        {/* News View Ad — Below Featured Image (All News Articles) */}
        {post.type !== 'PAGE' && (
          <AdBanner position="news-view-below-image" variant="banner" className="my-4" />
        )}

        {post.useBuilder && parsedBlocks.length > 0 ? (
          <BlockRenderer blocks={parsedBlocks} lang={lang} />
        ) : (
          <article className="bg-white rounded-3xl border border-slate-200/90 p-6 md:p-12 shadow-sm space-y-6">
            {/* Lead Story Summary / Excerpt (when distinct from full content) */}
            {(() => {
              if (post.type === 'PAGE') return null;
              const excerptText = (isDv ? post.excerptDv || post.metaDescDv : post.excerptEn || post.metaDescEn || post.excerptDv)?.trim() || '';
              const contentText = (isDv ? post.contentDv : post.contentEn || post.contentDv)?.trim() || '';
              const plainContent = contentText.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
              const hasDistinctExcerpt =
                excerptText &&
                plainContent &&
                excerptText !== plainContent &&
                !plainContent.startsWith(excerptText.replace(/\.\.\.$/, '').trim());

              const excerptPlain = excerptText.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
              const isExcerptHtml = /<(p|div|h[1-6]|ul|ol|li|strong|b|em|i|a|br)\b/i.test(excerptText);
              const sanitizedExcerpt = isExcerptHtml
                ? excerptText
                    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
                    .replace(/\son\w+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
                    .replace(/javascript:/gi, '')
                : '';

              if (!excerptPlain || !hasDistinctExcerpt) return null;

              return (
                <div
                  className={`p-4 md:p-6 rounded-2xl bg-sky-50/70 border-slate-200 text-slate-800 font-semibold ${isDv
                    ? 'thaana-text text-xl leading-relaxed border-r-4 border-r-sky-600'
                    : 'text-xl leading-relaxed border-l-4 border-l-sky-600'
                    }`}
                >
                  {isExcerptHtml ? (
                    <div
                      className="[&_p]:mb-2 last:[&_p]:mb-0 [&_b]:font-bold [&_strong]:font-bold [&_i]:italic [&_em]:italic [&_a]:text-sky-600 [&_a]:underline"
                      dangerouslySetInnerHTML={{ __html: sanitizedExcerpt }}
                    />
                  ) : (
                    <p className="whitespace-pre-line">{excerptText}</p>
                  )}
                </div>
              );
            })()}

            {/* Main Article Body */}
            <div
              className={`prose max-w-none text-slate-800 space-y-6 ${isDv ? 'thaana-text text-lg leading-loose' : 'text-lg leading-relaxed'
                }`}
            >
              {(() => {
                const bodyText =
                  (isDv
                    ? post.contentDv || post.excerptDv || post.metaDescDv || post.contentEn || post.excerptEn
                    : post.contentEn || post.excerptEn || post.metaDescEn || post.contentDv || post.excerptDv) || '';

                const isRichHtml = /<(p|div|h[1-6]|ul|ol|li|strong|b|em|i|a|br|blockquote|hr|img|figure|iframe|span|s|del)\b/i.test(bodyText);
                if (isRichHtml) {
                  const sanitizedHtml = bodyText
                    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
                    .replace(/\son\w+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
                    .replace(/javascript:/gi, '');

                  return (
                    <div
                      className={`ridhali-article-body [&_h1]:text-3xl [&_h1]:font-extrabold [&_h1]:my-4 [&_h2]:text-2xl [&_h2]:font-bold [&_h2]:my-3 [&_h3]:text-xl [&_h3]:font-bold [&_h3]:my-2.5 [&_h4]:text-lg [&_h4]:font-bold [&_h4]:my-2 [&_p]:mb-4 [&_ul]:list-disc [&_ul]:my-3 [&_ol]:list-decimal [&_ol]:my-3 [&_li]:my-1 [&_a]:text-sky-600 [&_a]:underline [&_b]:font-bold [&_strong]:font-bold [&_i]:italic [&_em]:italic [&_hr]:my-6 [&_hr]:border-slate-200 ${
                        isDv ? '[&_ul]:pr-6 [&_ol]:pr-6' : '[&_ul]:pl-6 [&_ol]:pl-6'
                      }`}
                      dangerouslySetInnerHTML={{ __html: sanitizedHtml }}
                    />
                  );
                }

                const paragraphs = bodyText
                  .split('\n\n')
                  .map((p) => p.trim())
                  .filter(Boolean);

                if (paragraphs.length === 0) {
                  return (
                    <p className="text-slate-400 italic py-4 text-center">
                      {isDv ? 'މި ލިޔުމުގެ ތަފްޞީލް އަދި ޝާއިޢުކޮށްފައެއް ނުވެއެވެ.' : 'No article content available.'}
                    </p>
                  );
                }

                const adInsertIndex = Math.min(2, Math.floor(paragraphs.length / 2));

                return paragraphs.map((para, idx) => (
                  <p key={idx} className="whitespace-pre-line">
                    {para}
                  </p>
                ));
              })()}
            </div>

            {/* Article Tags */}
            {articleMeta?.tags && articleMeta.tags.length > 0 && (
              <div className="pt-6 border-t border-slate-100 flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                  {isDv ? 'ޓެގްތައް:' : 'Tags:'}
                </span>
                {articleMeta.tags.map((tag, idx) => (
                  <Link
                    key={`${tag}-${idx}`}
                    href={`/?q=${encodeURIComponent(tag)}`}
                    className="px-3 py-1 rounded-full bg-slate-100 hover:bg-sky-50 text-slate-700 hover:text-sky-700 border border-slate-200 text-xs font-semibold transition"
                  >
                    #{tag}
                  </Link>
                ))}
              </div>
            )}
          </article>
        )}

        {/* News View Ad — Above Comments Section (All News Articles) */}
        {post.type !== 'PAGE' && (
          <AdBanner position="news-view-before-comments" variant="banner" className="my-6" />
        )}

        {/* Unified Reader Comments Section */}
        {post.type !== 'PAGE' && (
          <CommentSection postId={post.id} initialComments={post.comments || []} />
        )}
      </main>

      <Footer />
    </>
  );
}

