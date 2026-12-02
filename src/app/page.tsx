'use client';

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Navbar, Footer } from '@/components/Navbar';
import { BlockRenderer } from '@/components/BlockRenderer';
import { AdBanner } from '@/components/AdBanner';
import { useApp } from '@/components/AppProvider';
import {
  Clock,
  Play,
  ArrowRight,
  ArrowLeft,
  Lock,
  Flame,
  Search,
  Sparkles,
  ShieldCheck,
  Globe,
  Tag,
  Layers,
} from 'lucide-react';

interface PublishedPostItem {
  id: string;
  slug: string;
  slugDv?: string | null;
  type: string;
  status: string;
  statusEn: string;
  statusDv: string;
  featured: boolean;
  breaking: boolean;
  memberOnly: boolean;
  coverImage?: string | null;
  titleEn: string;
  subtitleEn?: string | null;
  excerptEn?: string | null;
  titleDv: string;
  subtitleDv?: string | null;
  excerptDv?: string | null;
  useBuilder: boolean;
  views: number;
  publishedAt?: string | null;
  publishedAtDv?: string | null;
  createdAt: string;
  author: { name: string; nameDv?: string | null };
  categoryId?: string | null;
  category?: { slug: string; nameEn: string; nameDv: string; color: string } | null;
}

interface PublishedCategoryItem {
  id: string;
  slug: string;
  nameEn: string;
  nameDv: string;
  color: string;
}

function HomeContent() {
  const searchParams = useSearchParams();
  const queryCategory = searchParams.get('category') || 'ALL';
  const querySearch = searchParams.get('q') || '';

  const { lang, t, initialized, user } = useApp();
  const isDv = lang === 'dv';

  const [posts, setPosts] = useState<PublishedPostItem[]>([]);
  const [categories, setCategories] = useState<PublishedCategoryItem[]>([]);
  const [homepageConfig, setHomepageConfig] = useState<Record<string, any>>({});
  const [headerConfig, setHeaderConfig] = useState<Record<string, string>>({});
  const [generalConfig, setGeneralConfig] = useState<Record<string, any>>({});
  const [customHomePageData, setCustomHomePageData] = useState<any | null>(null);
  const [reusableSectionsList, setReusableSectionsList] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  // Retrieve published articles, categories, and homepage configuration directly from the CMS database
  useEffect(() => {
    async function loadPublishedContent() {
      setLoading(true);
      try {
        const [postsRes, catRes, homeRes, headRes, reusRes, genRes] = await Promise.all([
          fetch('/api/posts?type=ARTICLE'),
          fetch('/api/categories'),
          fetch('/api/settings?key=homepage'),
          fetch('/api/settings?key=header'),
          fetch('/api/reusable-sections'),
          fetch('/api/settings?key=general'),
        ]);

        if (homeRes.ok) {
          const hData = await homeRes.json();
          if (hData.settings) {
            setHomepageConfig(hData.settings);
            // If custom page mode is active, load the assigned page
            if (hData.settings.mode === 'custom_page' && hData.settings.customPageId) {
              try {
                const pageRes = await fetch(`/api/posts/${hData.settings.customPageId}`);
                if (pageRes.ok) {
                  const pJson = await pageRes.json();
                  setCustomHomePageData(pJson.post || null);
                }
              } catch {
                // fallback to dynamic
              }
            }
          }
        }

        if (headRes.ok) {
          const hd = await headRes.json();
          if (hd.settings) {
            setHeaderConfig(hd.settings);
          }
        }

        if (reusRes.ok) {
          const rData = await reusRes.json();
          setReusableSectionsList(rData.sections || []);
        }

        if (genRes?.ok) {
          const gData = await genRes.json();
          if (gData.settings) {
            setGeneralConfig(gData.settings);
          }
        }

        if (postsRes.ok) {
          const pData = await postsRes.json();
          // Filter to strictly PUBLISHED ARTICLES (pages like Privacy & Terms are not news articles)
          const published = (pData.posts || []).filter(
            (p: PublishedPostItem) =>
              p.type !== 'PAGE' &&
              (p.status === 'PUBLISHED' ||
              (isDv ? p.statusDv === 'PUBLISHED' : p.statusEn === 'PUBLISHED'))
          );
          setPosts(published);
        }

        if (catRes.ok) {
          const cData = await catRes.json();
          setCategories(cData.categories || []);
        }
      } catch (err) {
        console.error('Error fetching homepage CMS content:', err);
      } finally {
        setLoading(false);
      }
    }

    loadPublishedContent();
  }, [isDv]);

  // Find active category object if any
  const currentCategory = categories.find(
    (c) =>
      c.slug === queryCategory ||
      c.slug.toLowerCase() === queryCategory.toLowerCase() ||
      c.id === queryCategory ||
      c.nameDv === queryCategory ||
      c.nameEn.toLowerCase() === queryCategory.toLowerCase()
  );

  // Filter posts by category and search keyword if present
  const filteredPosts = posts.filter((p) => {
    if (queryCategory !== 'ALL') {
      const q = queryCategory.toLowerCase();
      const matches =
        p.category?.slug === queryCategory ||
        p.category?.slug?.toLowerCase() === q ||
        p.category?.nameEn?.toLowerCase() === q ||
        p.category?.nameDv === queryCategory ||
        p.categoryId === queryCategory ||
        (currentCategory && p.categoryId === currentCategory.id);
      if (!matches) {
        return false;
      }
    }
    if (querySearch.trim()) {
      const q = querySearch.toLowerCase();
      const matchEn =
        p.titleEn.toLowerCase().includes(q) || (p.excerptEn || '').toLowerCase().includes(q);
      const matchDv =
        p.titleDv.includes(querySearch) || (p.excerptDv || '').includes(querySearch);
      return matchEn || matchDv;
    }
    return true;
  });

  // Breaking news item: strictly only published articles explicitly flagged breaking
  const breakingNewsItem = posts.find((p) => p.breaking === true);

  // Manual announcement text from Header Management settings (without hardcoded slogans)
  const manualAnnouncement = (
    isDv
      ? (headerConfig.tickerTextDv || headerConfig.announcementDv || '')
      : (headerConfig.tickerTextEn || headerConfig.announcementEn || '')
  ).trim();

  // Ticker visibility logic:
  // 1. Ticker must be enabled in Header settings
  // 2. In manual mode: manual announcement must be non-empty
  // 3. In automatic mode: at least one qualifying article with breaking: true must exist
  const isTickerEnabled = headerConfig.showTicker !== 'false' && headerConfig.topBarTicker !== 'false';
  const isManualMode = headerConfig.tickerMode === 'manual';
  const hasQualifyingTickerContent = isManualMode
    ? Boolean(manualAnnouncement)
    : Boolean(breakingNewsItem);
  const shouldRenderTicker = isTickerEnabled && hasQualifyingTickerContent;

  // Featured stories for the hero grid (matching Screenshot 1 & 2)
  const featuredPosts = filteredPosts.filter((p) => p.featured);
  const primaryFeatured = featuredPosts[0] || filteredPosts[0];
  const secondaryFeatured = (
    featuredPosts.length > 1 ? featuredPosts.slice(1, 4) : filteredPosts.filter((p) => p.id !== primaryFeatured?.id).slice(0, 3)
  );

  // Remaining articles
  const remainingPosts = filteredPosts.filter(
    (p) => p.id !== primaryFeatured?.id && !secondaryFeatured.some((sf) => sf.id === p.id)
  );

  // Group remaining articles by category for category sections (Matching Screenshot 3 & 4)
  const categoryGroups = categories
    .map((cat) => ({
      category: cat,
      articles: remainingPosts.filter((p) => p.category?.slug === cat.slug).slice(0, 3),
    }))
    .filter((cg) => cg.articles.length > 0);

  // Trending / Most Read articles (sorted by views)
  const trendingArticles = [...filteredPosts].sort((a, b) => (b.views || 0) - (a.views || 0)).slice(0, 6);

  // Real video posts only: Must be categorized under Video / ވީޑިއޯ or explicitly of type VIDEO
  const videoPosts = posts.filter(
    (p) =>
      p.type === 'VIDEO' ||
      p.category?.slug === 'video' ||
      p.category?.slug === 'videos' ||
      p.category?.nameEn?.toLowerCase().includes('video') ||
      p.category?.nameDv?.includes('ވީޑިއޯ')
  );

  // Helper date formatter in Dhivehi or English
  const formatPostDate = (dateStr?: string | null) => {
    if (!dateStr) return isDv ? '2026 އޮކްޓޫބަރު 30' : '30 October 2026';
    const d = new Date(dateStr);
    if (isDv) {
      const monthsDv = [
        'ޖަނަވަރީ', 'ފެބްރުވަރީ', 'މާރިޗު', 'އޭޕްރީލް', 'މެއި', 'ޖޫން',
        'ޖުލައި', 'އޯގަސްޓް', 'ސެޕްޓެމްބަރ', 'އޮކްޓޫބަރ', 'ނޮވެމްބަރ', 'ޑިސެމްބަރ'
      ];
      return `${d.getFullYear()} ${monthsDv[d.getMonth()]} ${d.getDate()}`;
    }
    return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  };

  return (
    <div
      dir={isDv ? 'rtl' : 'ltr'}
      className={`min-h-screen flex flex-col bg-[#f8fafc] text-slate-900 ${
        isDv ? 'font-thaana thaana-text' : 'font-sans'
      }`}
    >
      <Navbar activeCategory={queryCategory} />

      {/* 2. BREAKING NEWS / LIVE TICKER (Strictly controlled by Header Management & Content availability) */}
      {shouldRenderTicker && (
        <section className="bg-white border-b border-slate-200">
          <div className="max-w-7xl mx-auto px-4 py-2">
            <div className="flex items-center justify-between gap-3 bg-[#fdf2f2] border border-[#fecaca] rounded-lg px-3 py-1.5 overflow-hidden">
              <div className="flex items-center gap-2 shrink-0">
                <span className="px-2.5 py-0.5 rounded bg-[#b91c1c] text-white text-[11px] font-black uppercase tracking-wider flex items-center gap-1.5 shadow-sm">
                  <span className="w-1.5 h-1.5 rounded-full bg-white animate-ping" />
                  LIVE •
                </span>
                <span className="text-xs font-bold text-[#b91c1c] hidden sm:inline">
                  {isDv ? 'ތާޒާ ޚަބަރު' : 'BREAKING'}
                </span>
              </div>

              {/* Breaking headline */}
              <div className="flex-1 truncate text-xs font-bold text-slate-800 text-center">
                {isManualMode ? (
                  <span className={isDv ? 'font-thaana text-sm' : ''}>
                    {manualAnnouncement}
                  </span>
                ) : (
                  breakingNewsItem && (
                    <Link
                      href={`/article/${breakingNewsItem.slug}`}
                      className="hover:text-red-700 transition"
                    >
                      <span className={isDv ? 'font-thaana text-sm' : ''}>
                        {isDv ? breakingNewsItem.titleDv : breakingNewsItem.titleEn}
                      </span>
                    </Link>
                  )
                )}
              </div>

              <div className="hidden md:flex items-center gap-1 shrink-0">
                <span className="px-2 py-0.5 rounded bg-[#b91c1c] text-white text-[10px] font-bold uppercase tracking-wider">
                  BREAKING NEWS •
                </span>
              </div>
            </div>
          </div>
        </section>
      )}

      <main className="max-w-7xl mx-auto px-4 py-6 flex-1 w-full space-y-8">
        {/* Homepage Top Banner (Below Main Navigation) */}
        <AdBanner position="home-page-top" />

        {/* LOADING SKELETON */}
        {loading && (
          <div className="space-y-6">
            <div className="h-6 w-48 bg-slate-200 rounded animate-pulse" />
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-8 h-96 bg-slate-200 rounded-2xl animate-pulse" />
              <div className="lg:col-span-4 space-y-4">
                <div className="h-28 bg-slate-200 rounded-xl animate-pulse" />
                <div className="h-28 bg-slate-200 rounded-xl animate-pulse" />
                <div className="h-28 bg-slate-200 rounded-xl animate-pulse" />
              </div>
            </div>
          </div>
        )}

        {/* MAINTENANCE MODE (Enabled via Admin CMS General Settings / Maintenance) */}
        {!loading && (generalConfig?.maintenanceMode === 'true' || generalConfig?.maintenanceMode === true) && !user ? (
          <div className="bg-white rounded-3xl border border-slate-200 p-10 md:p-16 text-center space-y-4 shadow-sm max-w-xl mx-auto my-12">
            <div className="w-16 h-16 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto shadow-inner">
              <ShieldCheck className="w-8 h-8" />
            </div>
            <h1 className={`text-xl md:text-2xl font-black text-slate-900 ${isDv ? 'font-thaana text-2xl' : ''}`}>
              {isDv ? 'ވެބްސައިޓް މަރާމާތުކުރެވެނީ' : 'Scheduled Maintenance'}
            </h1>
            <p className={`text-xs md:text-sm text-slate-600 leading-relaxed ${isDv ? 'font-thaana text-sm' : ''}`}>
              {isDv
                ? generalConfig.maintenanceNoticeDv || 'ވެބްސައިޓް އަޕްގްރޭޑް ކުރުމުގެ މަސައްކަތް މިހާރު ކުރިއަށްދަނީ. އިރުކޮޅަކުން އަލުން ޒިޔާރަތްކޮށްލައްވާ.'
                : generalConfig.maintenanceNoticeEn || 'We are currently performing scheduled maintenance and updates. Please check back shortly.'}
            </p>
          </div>
        ) : (
          <>
        {/* 3. CUSTOM PAGE BUILDER HOMEPAGE MODE (Controlled via Admin > Website Design > Homepage Management) */}
        {!loading && homepageConfig?.mode === 'custom_page' && (
          <div className="space-y-6">
            {customHomePageData ? (
              <div>
                {(() => {
                  let blocks: any[] = [];
                  if (customHomePageData.blocks) {
                    if (typeof customHomePageData.blocks === 'string') {
                      try {
                        blocks = JSON.parse(customHomePageData.blocks);
                      } catch {
                        blocks = [];
                      }
                    } else if (Array.isArray(customHomePageData.blocks)) {
                      blocks = customHomePageData.blocks;
                    }
                  }
                  if (blocks && blocks.length > 0) {
                    return <BlockRenderer blocks={blocks} lang={lang} />;
                  }
                  const prose = isDv ? customHomePageData.contentDv : customHomePageData.contentEn;
                  return (
                    <article className="bg-white rounded-3xl border border-slate-200 p-8 md:p-12 shadow-sm space-y-6">
                      <h1 className={`text-2xl md:text-4xl font-extrabold text-slate-900 ${isDv ? 'font-thaana' : ''}`}>
                        {isDv ? customHomePageData.titleDv : customHomePageData.titleEn}
                      </h1>
                      <div
                        className={`prose max-w-none text-slate-700 leading-relaxed ${isDv ? 'font-thaana text-lg' : ''}`}
                        dangerouslySetInnerHTML={{ __html: prose || '' }}
                      />
                    </article>
                  );
                })()}
              </div>
            ) : (
              <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center space-y-4">
                <h2 className="text-xl font-bold text-slate-800">
                  {isDv ? 'ކަނޑައެޅިފައިވާ ޞަފްޙާ ފެންނާކަށް ނެތް' : 'Assigned Custom Homepage Not Found'}
                </h2>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  {isDv
                    ? 'އެޑްމިން ޑޭޝްބޯޑުން ހޯމްޕޭޖްގެ ގޮތުގައި ކަނޑައަޅާފައިވާ ޞަފްޙާ ޝާއިޢުކުރެވިފައިވޭތޯ ބައްލަވާށެވެ.'
                    : 'Please ensure the page selected under Admin > Website Design > Homepage Management is published.'}
                </p>
              </div>
            )}
          </div>
        )}

        {/* 4. HOLDING PAGE / EMPTY STATE (Displayed if no published CMS content exists in dynamic mode) */}
        {!loading && homepageConfig?.mode !== 'custom_page' && posts.length === 0 && (
          <div className="bg-white rounded-3xl border border-slate-200 p-8 md:p-14 text-center space-y-6 shadow-sm">
            <div
              className="inline-block relative w-24 h-24 md:w-28 md:h-28 mx-auto rounded-full bg-white p-1 shadow-md ring-2 ring-slate-200 overflow-hidden"
              style={{ width: '96px', height: '96px', maxWidth: '96px', maxHeight: '96px' }}
            >
              <img
                src="/ridhali-logo.png"
                alt="Ridhali Online Media"
                width={96}
                height={96}
                style={{ width: '100%', height: '100%', maxWidth: '96px', maxHeight: '96px', objectFit: 'contain' }}
                className="w-full h-full object-contain rounded-full"
              />
            </div>

            <div className="max-w-xl mx-auto space-y-3">
              <h1 className={`text-2xl md:text-3xl font-black text-slate-900 ${isDv ? 'font-thaana' : ''}`}>
                {isDv ? 'ރިދަލި އޮންލައިން މީޑިއާ އަށް މަރުޙަބާ' : 'Welcome to Ridhali Online Media'}
              </h1>
              <p className={`text-xs md:text-sm text-slate-600 leading-relaxed ${isDv ? 'font-thaana' : ''}`}>
                {isDv
                  ? 'މި ވަގުތު ޝާއިޢުކުރެވިފައިވާ އެއްވެސް ޚަބަރެއް ނުވަތަ ލިޔުމެއް ނެތެވެ. ރިދަލި ސީ.އެމް.އެސް ނިޒާމް މެދުވެރިކޮށް އެޑިޓަރުން ޝާއިޢުކުރާ ޚަބަރުތައް މި ޞަފްޙާއިން އޮޓޮމެޓިކުން ފެންނާނެއެވެ.'
                  : 'There are currently no published news articles in the database. As authorized editors publish content through the Ridhali CMS, articles and visual pages will populate this portal dynamically.'}
              </p>
            </div>
          </div>
        )}

        {/* ACTIVE CATEGORY HEADER BANNER */}
        {!loading && queryCategory !== 'ALL' && (
          <>
            <div className="bg-white rounded-2xl border border-slate-200 p-5 md:p-6 shadow-sm flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <span className="w-2.5 h-8 bg-red-600 rounded-full inline-block" />
                <div>
                  <div className={`text-[11px] font-bold text-slate-400 uppercase tracking-wider ${isDv ? 'font-thaana text-xs' : ''}`}>
                    {isDv ? 'ކެޓަގަރީ' : 'Category'}
                  </div>
                  <h1 className={`text-xl md:text-2xl font-black text-slate-900 ${isDv ? 'font-thaana text-2xl' : ''}`}>
                    {currentCategory ? (currentCategory.nameDv || currentCategory.nameEn) : queryCategory}
                  </h1>
                </div>
              </div>
              <div className="flex items-center gap-3 text-xs">
                <span className={`px-3.5 py-1 rounded-full bg-slate-100 text-slate-700 font-bold ${isDv ? 'font-thaana text-xs' : 'font-mono'}`}>
                  {filteredPosts.length} {isDv ? 'ލިޔުން' : 'articles'}
                </span>
                <Link
                  href="/"
                  className={`px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold transition flex items-center gap-1.5 shadow-sm ${isDv ? 'font-thaana text-sm' : ''}`}
                >
                  <span>{isDv ? 'ހުރިހާ ޚަބަރެއް' : 'View All Stories'}</span>
                </Link>
              </div>
            </div>

            {/* Category Page Top Banner (dynamic per category slug) */}
            <AdBanner position={`category-top-${queryCategory.toLowerCase()}`} className="my-2" />
          </>
        )}

        {/* EMPTY CATEGORY STATE */}
        {!loading && queryCategory !== 'ALL' && filteredPosts.length === 0 && (
          <div className="bg-white rounded-3xl border border-slate-200 p-10 md:p-14 text-center space-y-4 shadow-sm max-w-lg mx-auto my-6">
            <div className="w-16 h-16 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
              <Tag className="w-8 h-8 text-slate-400" />
            </div>
            <h2 className={`text-lg md:text-xl font-bold text-slate-900 ${isDv ? 'font-thaana text-xl' : ''}`}>
              {isDv ? 'މި ކެޓަގަރީގައި އަދި އެއްވެސް ލިޔުމެއް ނެތް' : 'No articles in this category yet'}
            </h2>
            <p className={`text-xs text-slate-500 leading-relaxed ${isDv ? 'font-thaana text-sm' : ''}`}>
              {isDv
                ? 'މި ބައިގައި އަދި އެއްވެސް ޚަބަރެއް ނުވަތަ ލިޔުމެއް ޝާއިޢުކުރެވިފައެއް ނުވެއެވެ.'
                : 'Articles published under this category will automatically appear here.'}
            </p>
            <div className="pt-2">
              <Link
                href="/"
                className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold transition shadow-sm ${isDv ? 'font-thaana text-sm' : ''}`}
              >
                <span>{isDv ? 'ފުރަތަމަ ޞަފްޙާއަށް އެނބުރި ދިޔުމަށް' : 'Back to Home'}</span>
              </Link>
            </div>
          </div>
        )}

        {/* 5. HERO FEATURED NEWS GRID (Connected to Homepage Management HERO section toggle) */}
        {!loading && homepageConfig?.mode !== 'custom_page' && posts.length > 0 && primaryFeatured && (!homepageConfig?.sections || homepageConfig.sections.find((s: any) => s.type === 'HERO')?.enabled !== false) && (
          <section className="space-y-4">
            {/* Section Header with vertical accent bar */}
            <div className="flex items-center justify-between border-b border-slate-200 pb-2">
              <div className="flex items-center gap-2">
                <span className="w-1.5 h-5 bg-[#0b1320] rounded-full inline-block" />
                <h2 className={`text-base md:text-lg font-black text-slate-900 ${isDv ? 'font-thaana' : ''}`}>
                  {isDv ? 'މުހިންމު ޚަބަރުތައް' : 'Top Stories & Featured'}
                </h2>
              </div>
            </div>

            {/* Split Hero Grid: 1 Large Primary + 3 Secondary Stacked */}
            <div className={`grid grid-cols-1 ${secondaryFeatured.length > 0 ? 'lg:grid-cols-12' : 'max-w-4xl mx-auto'} gap-5`}>
              {/* Primary Large Featured Story */}
              <article className={`${secondaryFeatured.length > 0 ? 'lg:col-span-7' : 'w-full'} bg-white rounded-2xl overflow-hidden border border-slate-200 shadow-sm hover:shadow-md transition flex flex-col group`}>
                <Link
                  href={`/article/${primaryFeatured.slug}`}
                  className="relative aspect-[16/10] overflow-hidden bg-slate-900 block"
                >
                  {primaryFeatured.coverImage ? (
                    <img
                      src={primaryFeatured.coverImage}
                      alt={isDv ? primaryFeatured.titleDv : primaryFeatured.titleEn}
                      className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-slate-800 text-slate-600">
                      <img src="/ridhali-logo.png" alt="Ridhali" className="w-20 h-20 opacity-30" />
                    </div>
                  )}

                  {/* Category Pill Tag Overlay (Matching Reference Image) */}
                  {primaryFeatured.category && (
                    <span className="absolute bottom-3 right-3 bg-black/80 backdrop-blur-sm text-white px-2.5 py-1 rounded text-[11px] font-bold font-thaana shadow">
                      {primaryFeatured.category.nameDv || primaryFeatured.category.nameEn}
                    </span>
                  )}

                  {primaryFeatured.memberOnly && (
                    <span className="absolute top-3 left-3 bg-amber-500 text-slate-950 px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider flex items-center gap-1 shadow">
                      <Lock className="w-3 h-3" /> Member Exclusive
                    </span>
                  )}
                </Link>

                <div className="p-4 md:p-5 flex-1 flex flex-col justify-between space-y-3">
                  <div className="space-y-2">
                    <Link
                      href={`/article/${primaryFeatured.slug}`}
                      className="block group-hover:text-red-700 transition"
                    >
                      <h3
                        className={`text-lg md:text-xl font-extrabold text-slate-900 leading-snug ${
                          isDv ? 'font-thaana text-xl md:text-2xl' : ''
                        }`}
                      >
                        {isDv ? primaryFeatured.titleDv : primaryFeatured.titleEn}
                      </h3>
                    </Link>

                    {(isDv ? primaryFeatured.excerptDv : primaryFeatured.excerptEn) && (
                      <p
                        className={`text-xs text-slate-600 line-clamp-2 leading-relaxed ${
                          isDv ? 'font-thaana text-sm' : ''
                        }`}
                      >
                        {isDv ? primaryFeatured.excerptDv : primaryFeatured.excerptEn}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-slate-400 pt-2 border-t border-slate-100">
                    <span className={isDv ? 'font-thaana' : ''}>
                      {formatPostDate(primaryFeatured.publishedAt || primaryFeatured.createdAt)}
                    </span>
                    <span className="text-[10px] font-mono text-slate-400">
                      {primaryFeatured.views} views
                    </span>
                  </div>
                </div>
              </article>

              {/* Stack of 3 Secondary Featured Stories */}
              {secondaryFeatured.length > 0 && (
                <div className="lg:col-span-5 flex flex-col gap-4">
                  {secondaryFeatured.map((item) => (
                    <article
                      key={item.id}
                      className="bg-white rounded-2xl overflow-hidden border border-slate-200 shadow-sm hover:shadow-md transition flex gap-3 p-3 group"
                    >
                      <Link
                        href={`/article/${item.slug}`}
                        className="relative w-32 sm:w-40 aspect-[4/3] rounded-xl overflow-hidden bg-slate-900 shrink-0 block"
                      >
                        {item.coverImage ? (
                          <img
                            src={item.coverImage}
                            alt={isDv ? item.titleDv : item.titleEn}
                            className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center bg-slate-800">
                            <img src="/ridhali-logo.png" alt="Ridhali" className="w-10 h-10 opacity-30" />
                          </div>
                        )}
                        {item.category && (
                          <span className="absolute bottom-1.5 right-1.5 bg-black/80 backdrop-blur-sm text-white px-1.5 py-0.5 rounded text-[9px] font-bold font-thaana">
                            {item.category.nameDv || item.category.nameEn}
                          </span>
                        )}
                      </Link>

                      <div className="flex-1 flex flex-col justify-between py-0.5 min-w-0">
                        <Link href={`/article/${item.slug}`} className="group-hover:text-red-700 transition">
                          <h4
                            className={`text-xs sm:text-sm font-bold text-slate-900 line-clamp-2 leading-snug ${
                              isDv ? 'font-thaana text-sm sm:text-base' : ''
                            }`}
                          >
                            {isDv ? item.titleDv : item.titleEn}
                          </h4>
                        </Link>

                        <div className="text-[10px] text-slate-400 flex items-center justify-between pt-1">
                          <span className={isDv ? 'font-thaana' : ''}>
                            {formatPostDate(item.publishedAt || item.createdAt)}
                          </span>
                          {item.memberOnly && (
                            <span className="text-[9px] font-bold text-amber-700 bg-amber-50 px-1 py-0.5 rounded">
                              Member
                            </span>
                          )}
                        </div>
                      </div>
                    </article>
                  ))}
                  {queryCategory === 'ALL' && (
                    <AdBanner position="home-page-featured-left" className="pt-1" />
                  )}
                </div>
              )}
            </div>
          </section>
        )}

        {/* Homepage Below Latest / Featured News Advertisement Placement */}
        <AdBanner position="home-page-below-latest" />

        {/* 6. MAIN CONTENT AREA: CATEGORY SECTIONS & MOST READ SIDEBAR (Matching Screenshot 2 & 3) */}
        {!loading && homepageConfig?.mode !== 'custom_page' && posts.length > 0 && (!homepageConfig?.sections || homepageConfig.sections.find((s: any) => s.type === 'CATEGORY_ROW')?.enabled !== false) && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start pt-4">
            {/* Main News Sections Column (70% on desktop) */}
            <div className="lg:col-span-8 space-y-10">
              {queryCategory !== 'ALL' && (
                <AdBanner position="category_between_articles" className="mb-6" />
              )}
              {categoryGroups.map(({ category, articles }, groupIdx) => (
                <React.Fragment key={category.id}>
                  {groupIdx === 1 && (
                    <AdBanner position="homepage_between_sections" className="my-4" />
                  )}
                  <section className="space-y-4">
                  {/* Dynamic Homepage Category Slot (homepage-category-<slug>) */}
                  {queryCategory === 'ALL' && (
                    <AdBanner position={`homepage-category-${category.slug.toLowerCase()}`} className="mb-3" />
                  )}
                  {/* Category Header with Red Accent Bar and More link */}
                  <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                    <div className="flex items-center gap-2">
                      <span className="w-1.5 h-5 bg-red-600 rounded-full inline-block" />
                      <h3 className={`text-base font-extrabold text-slate-900 ${isDv ? 'font-thaana text-lg' : ''}`}>
                        {category.nameDv || category.nameEn}
                      </h3>
                    </div>
                    <Link
                      href={`/?category=${category.slug}`}
                      className="text-xs font-bold text-slate-500 hover:text-red-700 transition flex items-center gap-1 font-thaana"
                    >
                      <span>{isDv ? 'އިތުރު ޚަބަރުތައް' : 'More Stories'}</span>
                      {isDv ? <ArrowLeft className="w-3 h-3" /> : <ArrowRight className="w-3 h-3" />}
                    </Link>
                  </div>

                  {/* 3-Card Grid for this category */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                    {articles.map((art) => (
                      <article
                        key={art.id}
                        className="bg-white rounded-2xl overflow-hidden border border-slate-200 shadow-sm hover:shadow-md transition flex flex-col group"
                      >
                        <Link
                          href={`/article/${art.slug}`}
                          className="relative aspect-[16/10] overflow-hidden bg-slate-900 block"
                        >
                          {art.coverImage ? (
                            <img
                              src={art.coverImage}
                              alt={isDv ? art.titleDv : art.titleEn}
                              className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center bg-slate-800">
                              <img src="/ridhali-logo.png" alt="Ridhali" className="w-12 h-12 opacity-30" />
                            </div>
                          )}
                          <span className="absolute bottom-2 right-2 bg-black/80 backdrop-blur-sm text-white px-2 py-0.5 rounded text-[10px] font-bold font-thaana">
                            {category.nameDv || category.nameEn}
                          </span>
                        </Link>

                        <div className="p-3.5 flex-1 flex flex-col justify-between space-y-2">
                          <Link href={`/article/${art.slug}`} className="group-hover:text-red-700 transition">
                            <h4
                              className={`text-xs font-bold text-slate-900 line-clamp-2 leading-snug ${
                                isDv ? 'font-thaana text-sm' : ''
                              }`}
                            >
                              {isDv ? art.titleDv : art.titleEn}
                            </h4>
                          </Link>

                          <div className="flex items-center justify-between text-[10px] text-slate-400 pt-1 border-t border-slate-100">
                            <span className={`flex items-center gap-1 ${isDv ? 'font-thaana' : ''}`}>
                              <Clock className="w-3 h-3 text-slate-400" />
                              {formatPostDate(art.publishedAt || art.createdAt)}
                            </span>
                          </div>
                        </div>
                      </article>
                    ))}
                  </div>
                </section>
              </React.Fragment>
              ))}
            </div>

            {/* Aside Column: Numbered Trending List & Advertisement (Matching Screenshot 2) */}
            <aside className="lg:col-span-4 space-y-6">
              {/* Numbered Most Read Container */}
              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
                <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
                  <Flame className="w-4 h-4 text-red-600" />
                  <h3 className={`text-sm font-extrabold text-slate-900 ${isDv ? 'font-thaana text-base' : ''}`}>
                    {isDv ? 'އެންމެ ގިނައިން ކިޔާފައި' : 'Most Read Stories'}
                  </h3>
                </div>

                <div className="space-y-3">
                  {trendingArticles.map((tPost, idx) => (
                    <div
                      key={tPost.id}
                      className="flex items-start gap-3 pb-3 border-b border-slate-100 last:border-0 last:pb-0 group"
                    >
                      <span className="font-black text-slate-400 group-hover:text-red-600 text-sm font-mono shrink-0 pt-0.5">
                        {idx + 1}.
                      </span>
                      <div className="flex-1 min-w-0">
                        <Link
                          href={`/article/${tPost.slug}`}
                          className="block group-hover:text-red-700 transition"
                        >
                          <h4
                            className={`text-xs font-bold text-slate-800 line-clamp-2 leading-snug ${
                              isDv ? 'font-thaana text-sm' : ''
                            }`}
                          >
                            {isDv ? tPost.titleDv : tPost.titleEn}
                          </h4>
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Sidebar / Left Advertisement Placement (Category-specific on category views) */}
              {queryCategory !== 'ALL' && (
                <AdBanner
                  position={`category-left-${queryCategory.toLowerCase()}`}
                  className="pt-2"
                />
              )}
            </aside>
          </div>
        )}

        {/* 7. OPTIONAL EMBEDDED REUSABLE SECTION FROM VISUAL PAGE BUILDER */}
        {!loading && homepageConfig?.mode !== 'custom_page' && (() => {
          const reusableSecConfig = (homepageConfig?.sections || []).find(
            (s: any) => s.type === 'REUSABLE_BLOCK' && s.enabled && s.reusableSectionId
          );
          if (!reusableSecConfig) return null;
          const found = reusableSectionsList.find((r) => r.id === reusableSecConfig.reusableSectionId);
          if (!found || !found.blocksJson) return null;
          try {
            const parsed = JSON.parse(found.blocksJson);
            return (
              <section className="py-2">
                <BlockRenderer blocks={parsed} lang={lang} />
              </section>
            );
          } catch {
            return null;
          }
        })()}

        {/* 8. VIDEO & MULTIMEDIA SECTION (Strictly rendered only when genuine video posts exist) */}
        {!loading && homepageConfig?.mode !== 'custom_page' && videoPosts.length > 0 && (!homepageConfig?.sections || homepageConfig.sections.find((s: any) => s.type === 'BANNER_SLOT')?.enabled !== false) && (
          <section className="space-y-4 pt-2">
            <div className="flex items-center justify-between border-b border-slate-200 pb-2">
              <div className="flex items-center gap-2">
                <span className="w-1.5 h-5 bg-[#0b1320] rounded-full inline-block" />
                <h3 className={`text-base font-extrabold text-slate-900 ${isDv ? 'font-thaana text-lg' : ''}`}>
                  {isDv ? 'ވީޑިއޯ އަދި އޯޑިއޯ' : 'Video & Multimedia'}
                </h3>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {videoPosts.slice(0, 3).map((vPost) => (
                <div
                  key={vPost.id}
                  className="bg-[#0b1320] text-white rounded-2xl overflow-hidden border border-slate-800 shadow-md group relative flex flex-col justify-between aspect-[16/10] p-4"
                >
                  {vPost.coverImage && (
                    <img
                      src={vPost.coverImage}
                      alt={isDv ? vPost.titleDv : vPost.titleEn}
                      className="absolute inset-0 w-full h-full object-cover opacity-40 group-hover:scale-105 transition duration-500"
                    />
                  )}

                  {/* Play Button Overlay */}
                  <div className="relative z-10 flex-1 flex items-center justify-center">
                    <div className="w-12 h-12 rounded-full bg-white/20 backdrop-blur-md border border-white/40 flex items-center justify-center group-hover:scale-110 group-hover:bg-red-600 transition shadow-lg">
                      <Play className="w-5 h-5 text-white fill-white ml-0.5" />
                    </div>
                  </div>

                  {/* Bottom title */}
                  <div className="relative z-10 space-y-1">
                    <span className="bg-red-600 text-white px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-wider inline-block">
                      VIDEO
                    </span>
                    <Link href={`/article/${vPost.slug}`} className="block group-hover:text-red-400 transition">
                      <h4
                        className={`text-xs font-bold text-white line-clamp-2 ${
                          isDv ? 'font-thaana text-sm' : ''
                        }`}
                      >
                        {isDv ? vPost.titleDv : vPost.titleEn}
                      </h4>
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
        {/* Homepage Above Footer Advertisement Placement */}
        <AdBanner position="homepage_above_footer" className="my-6" />
          </>
        )}
      </main>

      <Footer />
    </div>
  );
}

export default function HomePage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-slate-50" />}>
      <HomeContent />
    </Suspense>
  );
}
