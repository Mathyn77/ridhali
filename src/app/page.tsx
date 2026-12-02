'use client';

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Navbar, Footer } from '@/components/Navbar';
import { BlockRenderer } from '@/components/BlockRenderer';
import { AdBanner } from '@/components/AdBanner';
import { getCategoryAdKey } from '@/lib/advertisement-types';
import { useApp } from '@/components/AppProvider';
import {
  Clock,
  Play,
  ChevronRight,
  ChevronLeft,
  Lock,
  Flame,
  ShieldCheck,
  Tag,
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

  const { lang, user } = useApp();
  const isDv = lang === 'dv';

  const [posts, setPosts] = useState<PublishedPostItem[]>([]);
  const [categories, setCategories] = useState<PublishedCategoryItem[]>([]);
  const [homepageConfig, setHomepageConfig] = useState<Record<string, any>>({});
  const [headerConfig, setHeaderConfig] = useState<Record<string, string>>({});
  const [generalConfig, setGeneralConfig] = useState<Record<string, any>>({});
  const [customHomePageData, setCustomHomePageData] = useState<any | null>(null);
  const [reusableSectionsList, setReusableSectionsList] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [activeLiveblogs, setActiveLiveblogs] = useState<
    Array<{
      id: string;
      slug: string;
      title: string;
      language: 'en' | 'dv';
      updatesCount: number;
      updatedAt?: string;
    }>
  >([]);
  const [feedTab, setFeedTab] = useState<'latest' | 'most_preferred'>('latest');
  const [catPage, setCatPage] = useState<number>(1);
  const [hasCatSideAd, setHasCatSideAd] = useState<boolean>(false);

  // Reset feed tab & category pagination when switching categories
  useEffect(() => {
    setFeedTab('latest');
    setCatPage(1);
    setHasCatSideAd(false);
  }, [queryCategory]);

  // Retrieve published articles, categories, and homepage configuration directly from the CMS database
  useEffect(() => {
    async function loadPublishedContent() {
      setLoading(true);
      try {
        const [postsRes, catRes, homeRes, headRes, reusRes, genRes, liveRes] = await Promise.all([
          fetch('/api/posts?type=ARTICLE', { cache: 'no-store' }),
          fetch('/api/categories', { cache: 'no-store' }),
          fetch('/api/settings?key=homepage', { cache: 'no-store' }),
          fetch('/api/settings?key=header', { cache: 'no-store' }),
          fetch('/api/reusable-sections', { cache: 'no-store' }),
          fetch('/api/settings?key=general', { cache: 'no-store' }),
          fetch('/api/liveblogs?activeOnly=true', { cache: 'no-store' }),
        ]);

        if (liveRes?.ok) {
          const lData = await liveRes.json();
          setActiveLiveblogs(lData.liveblogs || []);
        }

        if (homeRes.ok) {
          const hData = await homeRes.json();
          if (hData.settings) {
            setHomepageConfig(hData.settings);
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
  const activeCatSlug = currentCategory
    ? getCategoryAdKey(currentCategory)
    : queryCategory.toLowerCase().trim();
  const isCategoryView = queryCategory !== 'ALL';

  // Detect whether the tall 2-row side ad (`category-left-<name>`) is active & enabled for this category
  useEffect(() => {
    if (!isCategoryView || !activeCatSlug) {
      setHasCatSideAd(false);
      return;
    }
    let mounted = true;
    const slotKey = `category-left-${activeCatSlug}`;
    fetch(`/api/ads?publicOnly=true&position=${encodeURIComponent(slotKey)}`, {
      cache: 'no-store',
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!mounted || !data) return;
        const hasTp = Boolean(data.thirdParty?.enabled && data.thirdParty?.code?.trim());
        const hasImgAd = Array.isArray(data.ads) && data.ads.length > 0;
        setHasCatSideAd(hasTp || hasImgAd);
      })
      .catch(() => {
        if (mounted) setHasCatSideAd(false);
      });
    return () => {
      mounted = false;
    };
  }, [isCategoryView, activeCatSlug]);

  // Filter posts by category and search keyword if present
  const filteredPosts = posts.filter((p) => {
    if (isCategoryView) {
      const q = queryCategory.toLowerCase();
      const matches =
        p.category?.slug === queryCategory ||
        p.category?.slug?.toLowerCase() === q ||
        p.category?.nameEn?.toLowerCase() === q ||
        p.category?.nameDv === queryCategory ||
        p.categoryId === queryCategory ||
        (currentCategory && p.categoryId === currentCategory.id);
      if (!matches) return false;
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

  // Ensure strictly sorted newest-first
  const sortedLatest = [...filteredPosts].sort(
    (a, b) =>
      new Date(b.publishedAt || b.createdAt).getTime() -
      new Date(a.publishedAt || a.createdAt).getTime()
  );

  // Dhuvas Hero Block slices:
  // 1 Big Latest + 2 Smaller Latest + up to 5 Side Headlines (replaced by ad when an ad is active in that slot)
  const heroMain = sortedLatest[0];
  const heroMiddleTop = sortedLatest[1];
  const heroMiddleBottom = sortedLatest[2];
  const heroSideList = sortedLatest.slice(3, 8);

  // Tabbed Grid (2 rows x 4 columns = 8 stories max)
  const latestTabPosts = sortedLatest.slice(0, 8);
  const mostPreferredTabPosts = [...filteredPosts]
    .sort((a, b) => (b.views || 0) - (a.views || 0))
    .slice(0, 8);
  const activeTabPosts = feedTab === 'latest' ? latestTabPosts : mostPreferredTabPosts;

  // Category-by-Category sections on Homepage (First to Last, max 2 rows = 8 articles per category)
  const categoryGroups = categories
    .map((cat) => ({
      category: cat,
      articles: posts
        .filter(
          (p) =>
            p.category?.slug?.toLowerCase() === cat.slug.toLowerCase() || p.categoryId === cat.id
        )
        .sort(
          (a, b) =>
            new Date(b.publishedAt || b.createdAt).getTime() -
            new Date(a.publishedAt || a.createdAt).getTime()
        )
        .slice(0, 8),
    }))
    .filter((cg) => cg.articles.length > 0);

  // Category page sections:
  // 1. Lead story (sortedLatest[0]) -> Full-width horizontal box
  // 2. Top 4 latest row (sortedLatest.slice(1, 5)) -> 4 blocks
  // 3. Lower paginated grid (sortedLatest.slice(5)) -> 3 cols + 2-row tall ad when ad is active, else 4 full cols
  const catLeadPost = isCategoryView ? sortedLatest[0] : null;
  const catTopFourPosts = isCategoryView ? sortedLatest.slice(1, 5) : [];
  const catLowerPosts = isCategoryView ? sortedLatest.slice(5) : [];
  const catPageSize = hasCatSideAd ? 14 : 12;
  const totalCatPages = Math.max(1, Math.ceil(catLowerPosts.length / catPageSize));
  const clampedCatPage = Math.min(catPage, totalCatPages);
  const pagedCatLowerPosts = catLowerPosts.slice(
    (clampedCatPage - 1) * catPageSize,
    clampedCatPage * catPageSize
  );

  const stripHtml = (raw?: string | null) =>
    (raw || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();

  // Breaking news ticker logic
  const breakingNewsItem = posts.find((p) => p.breaking === true);
  const manualAnnouncement = (
    isDv
      ? headerConfig.tickerTextDv || headerConfig.announcementDv || ''
      : headerConfig.tickerTextEn || headerConfig.announcementEn || ''
  ).trim();
  const isTickerEnabled =
    headerConfig.showTicker !== 'false' && headerConfig.topBarTicker !== 'false';
  const isManualMode = headerConfig.tickerMode === 'manual';
  const hasQualifyingTickerContent = isManualMode
    ? Boolean(manualAnnouncement)
    : Boolean(breakingNewsItem);
  const shouldRenderTicker = isTickerEnabled && hasQualifyingTickerContent;

  // Video posts
  const videoPosts = posts.filter(
    (p) =>
      p.type === 'VIDEO' ||
      p.category?.slug === 'video' ||
      p.category?.slug === 'videos' ||
      p.category?.nameEn?.toLowerCase().includes('video') ||
      p.category?.nameDv?.includes('ވީޑިއޯ')
  );

  const getTitle = (item: PublishedPostItem) =>
    isDv ? item.titleDv || item.titleEn : item.titleEn || item.titleDv;

  const formatPostDate = (dateStr?: string | null) => {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  };

  const formatTimeAgoDv = (dateStr?: string | null) => {
    if (!dateStr) return '';
    const diffMs = Date.now() - new Date(dateStr).getTime();
    const mins = Math.max(0, Math.floor(diffMs / 60000));
    if (mins < 1) return 'މިހާރު';
    if (mins < 60) return `${mins} މިނެޓް ކުރިން`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs} ގަޑިއިރު ކުރިން`;
    const days = Math.floor(hrs / 24);
    return `${days} ދުވަސް ކުރިން`;
  };

  // Ad slot keys for current view (Homepage vs Category Page)
  const topAdSlot = isCategoryView ? `category-top-${activeCatSlug}` : 'home-page-top';
  const sideAdSlot = isCategoryView ? `category-left-${activeCatSlug}` : 'home-page-featured-left';
  const belowLatestAdSlot = isCategoryView
    ? `category-below-latest-${activeCatSlug}`
    : 'home-page-below-latest';

  // Fallback compact news block for the Hero side column when no ad is active in that slot
  const sideNewsFallback =
    heroSideList.length > 0 ? (
      <div className="bg-[#f5f3ee] rounded-2xl border border-stone-200/80 px-4 py-3 h-full flex flex-col justify-between divide-y divide-stone-200/90">
        {heroSideList.map((item) => (
          <article key={item.id} className="py-3 first:pt-1 last:pb-1 group">
            <div className="text-[11px] text-slate-400 mb-1 font-medium">
              {formatPostDate(item.publishedAt || item.createdAt)}
            </div>
            <Link href={`/article/${item.slug}`} className="block">
              <h4
                className={`text-[13px] font-bold text-slate-800 group-hover:text-[var(--ridhali-homepage-accent,#F37A48)] transition line-clamp-2 leading-snug ${isDv ? 'font-thaana text-sm leading-relaxed' : ''
                  }`}
              >
                {getTitle(item)}
              </h4>
            </Link>
          </article>
        ))}
      </div>
    ) : null;

  return (
    <div
      dir={isDv ? 'rtl' : 'ltr'}
      className={`min-h-screen flex flex-col bg-[#faf9f6] text-slate-900 ${isDv ? 'font-thaana thaana-text' : 'font-sans'
        }`}
    >
      <Navbar activeCategory={queryCategory} />

      {/* Active Live Blog Top Banner (Compact Dhivehi Ridhali Live strip) */}
      {activeLiveblogs.length > 0 && (
        <section dir="rtl" className="bg-[#b91c1c] text-white border-b border-red-900/40">
          <div className="max-w-7xl mx-auto px-4 py-1.5">
            <Link
              href={`/liveblog/${activeLiveblogs[0].slug}`}
              className="flex items-center justify-center sm:justify-start gap-2.5 group"
            >
              <span className="px-2.5 py-0.5 rounded-md bg-[#facc15] text-slate-950 font-thaana text-xs font-bold inline-flex items-center gap-1.5 shrink-0 shadow-xs">
                <span className="w-2 h-2 rounded-full bg-red-600 animate-ping" />
                <span>ރިދަލި ލައިވް</span>
              </span>

              <div className="min-w-0 flex items-center gap-1.5 text-xs font-semibold font-thaana text-white group-hover:underline truncate">
                <span className="truncate">{activeLiveblogs[0].title}</span>
                {activeLiveblogs[0].updatedAt && (
                  <span className="text-[11px] text-red-100 font-normal shrink-0">
                    - {formatTimeAgoDv(activeLiveblogs[0].updatedAt)}
                  </span>
                )}
              </div>
            </Link>
          </div>
        </section>
      )}

      <main className="max-w-7xl mx-auto px-4 py-6 flex-1 w-full space-y-9">
        {/* 1. TOP FULL-WIDTH AD BANNER (Homepage: home-page-top | Category: category-top-<slug>) */}
        <AdBanner position={topAdSlot} variant="banner" />

        {/* LOADING SKELETON */}
        {loading && (
          <div className="space-y-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-5 h-[420px] bg-slate-200 rounded-2xl animate-pulse" />
              <div className="lg:col-span-4 space-y-4">
                <div className="h-[240px] bg-slate-200 rounded-2xl animate-pulse" />
                <div className="h-[164px] bg-slate-200 rounded-2xl animate-pulse" />
              </div>
              <div className="lg:col-span-3 h-[420px] bg-slate-200 rounded-2xl animate-pulse" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="h-52 bg-slate-200 rounded-xl animate-pulse" />
              ))}
            </div>
          </div>
        )}

        {/* MAINTENANCE MODE */}
        {!loading &&
          (generalConfig?.maintenanceMode === 'true' || generalConfig?.maintenanceMode === true) &&
          !user ? (
          <div className="bg-white rounded-3xl border border-slate-200 p-10 md:p-16 text-center space-y-4 shadow-sm max-w-xl mx-auto my-12">
            <div className="w-16 h-16 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto shadow-inner">
              <ShieldCheck className="w-8 h-8" />
            </div>
            <h1
              className={`text-xl md:text-2xl font-black text-slate-900 ${isDv ? 'font-thaana text-2xl' : ''
                }`}
            >
              {isDv ? 'ވެބްސައިޓް މަރާމާތުކުރެވެނީ' : 'Scheduled Maintenance'}
            </h1>
            <p
              className={`text-xs md:text-sm text-slate-600 leading-relaxed ${isDv ? 'font-thaana text-sm' : ''
                }`}
            >
              {isDv
                ? generalConfig.maintenanceNoticeDv ||
                'ވެބްސައިޓް އަޕްގްރޭޑް ކުރުމުގެ މަސައްކަތް މިހާރު ކުރިއަށްދަނީ. އިރުކޮޅަކުން އަލުން ޒިޔާރަތްކޮށްލައްވާ.'
                : generalConfig.maintenanceNoticeEn ||
                'We are currently performing scheduled maintenance and updates. Please check back shortly.'}
            </p>
          </div>
        ) : (
          <>
            {/* CUSTOM PAGE BUILDER HOMEPAGE MODE */}
            {!loading && !isCategoryView && homepageConfig?.mode === 'custom_page' && (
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
                      const prose = isDv
                        ? customHomePageData.contentDv
                        : customHomePageData.contentEn;
                      return (
                        <article className="bg-white rounded-3xl border border-slate-200 p-8 md:p-12 shadow-sm space-y-6">
                          <h1
                            className={`text-2xl md:text-4xl font-extrabold text-slate-900 ${isDv ? 'font-thaana' : ''
                              }`}
                          >
                            {isDv ? customHomePageData.titleDv : customHomePageData.titleEn}
                          </h1>
                          <div
                            className={`prose max-w-none text-slate-700 leading-relaxed ${isDv ? 'font-thaana text-lg' : ''
                              }`}
                            dangerouslySetInnerHTML={{ __html: prose || '' }}
                          />
                        </article>
                      );
                    })()}
                  </div>
                ) : (
                  <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center space-y-4">
                    <h2 className="text-xl font-bold text-slate-800">
                      {isDv
                        ? 'ކަނޑައެޅިފައިވާ ޞަފްޙާ ފެންނާކަށް ނެތް'
                        : 'Assigned Custom Homepage Not Found'}
                    </h2>
                  </div>
                )}
              </div>
            )}

            {/* EMPTY SITE HOLDING STATE */}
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
                    style={{
                      width: '100%',
                      height: '100%',
                      maxWidth: '96px',
                      maxHeight: '96px',
                      objectFit: 'contain',
                    }}
                    className="w-full h-full object-contain rounded-full"
                  />
                </div>

                <div className="max-w-xl mx-auto space-y-3">
                  <h1
                    className={`text-2xl md:text-3xl font-black text-slate-900 ${isDv ? 'font-thaana' : ''
                      }`}
                  >
                    {isDv ? 'ރިދަލި އޮންލައިން މީޑިއާ އަށް މަރުޙަބާ' : 'Welcome to Ridhali Online Media'}
                  </h1>
                  <p
                    className={`text-xs md:text-sm text-slate-600 leading-relaxed ${isDv ? 'font-thaana' : ''
                      }`}
                  >
                    {isDv
                      ? 'މި ވަގުތު ޝާއިޢުކުރެވިފައިވާ އެއްވެސް ޚަބަރެއް ނުވަތަ ލިޔުމެއް ނެތެވެ.'
                      : 'There are currently no published news articles yet. Articles published in the CMS will appear here automatically.'}
                  </p>
                </div>
              </div>
            )}

            {/* ACTIVE CATEGORY TITLE BAR */}
            {!loading && isCategoryView && (
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-stone-200 pb-3">
                <div className="flex items-center gap-2.5">
                  <span className="w-1.5 h-7 bg-[var(--ridhali-homepage-accent,#F37A48)] rounded-full inline-block" />
                  <h1
                    className={`text-2xl font-black text-slate-900 ${isDv ? 'font-thaana text-3xl' : ''
                      }`}
                  >
                    {currentCategory
                      ? currentCategory.nameDv || currentCategory.nameEn
                      : queryCategory}
                  </h1>
                  <span className="text-xs font-semibold text-slate-400">
                    ({filteredPosts.length})
                  </span>
                </div>

                <Link
                  href="/"
                  className="px-4 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition"
                >
                  {isDv ? 'ހުރިހާ ޚަބަރެއް' : 'All News'}
                </Link>
              </div>
            )}

            {/* EMPTY CATEGORY STATE */}
            {!loading && isCategoryView && filteredPosts.length === 0 && (
              <div className="bg-white rounded-3xl border border-slate-200 p-10 md:p-14 text-center space-y-4 shadow-sm max-w-lg mx-auto my-6">
                <div className="w-16 h-16 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                  <Tag className="w-8 h-8 text-slate-400" />
                </div>
                <h2
                  className={`text-lg md:text-xl font-bold text-slate-900 ${isDv ? 'font-thaana text-xl' : ''
                    }`}
                >
                  {isDv
                    ? 'މި ކެޓަގަރީގައި އަދި އެއްވެސް ލިޔުމެއް ނެތް'
                    : 'No articles in this category yet'}
                </h2>
                <p className="text-xs text-slate-500 leading-relaxed">
                  {isDv
                    ? 'މި ބައިގައި ޝާއިޢުކުރާ ޚަބަރުތައް އޮޓޮމެޓިކުން މިތަނުން ފެންނާނެއެވެ.'
                    : 'Articles published under this category will automatically appear here.'}
                </p>
                <div className="pt-2">
                  <Link
                    href="/"
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[var(--ridhali-homepage-accent,#F37A48)] hover:brightness-95 text-white text-xs font-bold transition shadow-sm"
                  >
                    <span>{isDv ? 'ފުރަތަމަ ޞަފްޙާއަށް' : 'Back to Home'}</span>
                  </Link>
                </div>
              </div>
            )}

            {/* ================================================================= */}
            {/* CATEGORY PAGE LAYOUT (All Categories: Lead Box + 4 Row + Tall Ad) */}
            {/* ================================================================= */}
            {!loading && isCategoryView && catLeadPost && (
              <div className="space-y-9">
                {/* 1. Full-Width Lead Story Box (Matching Screenshot 1 top) */}
                <article className="bg-white rounded-2xl border border-stone-200/80 p-5 md:p-6 shadow-2xs hover:shadow-md transition grid grid-cols-1 lg:grid-cols-12 gap-6 items-center group">
                  <Link
                    href={`/article/${catLeadPost.slug}`}
                    className="lg:col-span-6 relative aspect-[16/10] w-full rounded-xl overflow-hidden bg-slate-900 block"
                  >
                    {catLeadPost.coverImage ? (
                      <img
                        src={catLeadPost.coverImage}
                        alt={getTitle(catLeadPost)}
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition duration-500"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-slate-800">
                        <img
                          src="/ridhali-logo.png"
                          alt="Ridhali"
                          className="w-16 h-16 opacity-30"
                        />
                      </div>
                    )}
                    {catLeadPost.memberOnly && (
                      <span className="absolute top-3 left-3 bg-amber-400 text-slate-950 px-2.5 py-0.5 rounded text-[10px] font-bold inline-flex items-center gap-1 shadow">
                        <Lock className="w-3 h-3" /> Member
                      </span>
                    )}
                  </Link>

                  <div className="lg:col-span-6 flex flex-col justify-between space-y-4">
                    <div className="space-y-3">
                      <Link href={`/article/${catLeadPost.slug}`} className="block">
                        <h2
                          className={`text-2xl md:text-3xl font-black text-slate-900 group-hover:text-[var(--ridhali-homepage-accent,#F37A48)] transition leading-snug ${isDv ? 'font-thaana text-3xl leading-relaxed' : ''
                            }`}
                        >
                          {getTitle(catLeadPost)}
                        </h2>
                      </Link>

                      {stripHtml(
                        isDv
                          ? catLeadPost.excerptDv || catLeadPost.excerptEn
                          : catLeadPost.excerptEn || catLeadPost.excerptDv
                      ) && (
                          <p
                            className={`text-sm text-slate-600 line-clamp-3 leading-relaxed ${isDv ? 'font-thaana text-base leading-loose' : ''
                              }`}
                          >
                            {stripHtml(
                              isDv
                                ? catLeadPost.excerptDv || catLeadPost.excerptEn
                                : catLeadPost.excerptEn || catLeadPost.excerptDv
                            )}
                          </p>
                        )}
                    </div>

                    <div className="flex items-center gap-1.5 text-xs text-slate-400 font-medium pt-1">
                      <Clock className="w-3.5 h-3.5" />
                      <span>{formatPostDate(catLeadPost.publishedAt || catLeadPost.createdAt)}</span>
                    </div>
                  </div>
                </article>

                {/* 2. 4-Block Row of Latest News (Matching Screenshot 1 bottom) */}
                {catTopFourPosts.length > 0 && (
                  <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                    {catTopFourPosts.map((item) => (
                      <article key={item.id} className="group flex flex-col">
                        <Link
                          href={`/article/${item.slug}`}
                          className="relative aspect-[16/10] w-full rounded-xl overflow-hidden bg-slate-900 block shadow-2xs"
                        >
                          {item.coverImage ? (
                            <img
                              src={item.coverImage}
                              alt={getTitle(item)}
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

                        <Link href={`/article/${item.slug}`} className="mt-3 block">
                          <h3
                            className={`text-sm font-bold text-slate-900 group-hover:text-[var(--ridhali-homepage-accent,#F37A48)] transition line-clamp-2 leading-snug ${isDv ? 'font-thaana text-[15px] leading-relaxed' : ''
                              }`}
                          >
                            {getTitle(item)}
                          </h3>
                        </Link>

                        <div className="mt-1.5 flex items-center gap-1 text-[11px] text-slate-400 font-medium">
                          <Clock className="w-3 h-3" />
                          <span>{formatPostDate(item.publishedAt || item.createdAt)}</span>
                        </div>
                      </article>
                    ))}
                  </section>
                )}

                {/* 3. Full-Width Middle Ad Banner (Same style as Top Ad) */}
                <AdBanner position={belowLatestAdSlot} variant="banner" />

                {/* 4. Lower News Grid with Tall 2-Row Ad Slot (3 cols + tall ad if active, else 4 full cols) */}
                {(pagedCatLowerPosts.length > 0 || hasCatSideAd) && (
                  <section className="space-y-6">
                    {hasCatSideAd ? (
                      <>
                        {/* Top 2 Rows: 3 News Columns (up to 6 cards) + 1 Tall Ad spanning BOTH rows */}
                        <div className="grid grid-cols-1 lg:grid-cols-4 gap-5 items-stretch">
                          <div className="lg:col-span-3 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-5">
                            {pagedCatLowerPosts.slice(0, 6).map((art) => (
                              <article key={art.id} className="group flex flex-col">
                                <Link
                                  href={`/article/${art.slug}`}
                                  className="relative aspect-[16/10] w-full rounded-xl overflow-hidden bg-slate-900 block shadow-2xs"
                                >
                                  {art.coverImage ? (
                                    <img
                                      src={art.coverImage}
                                      alt={getTitle(art)}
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
                                <div className="mt-2.5 text-[11px] text-slate-400 font-medium">
                                  {formatPostDate(art.publishedAt || art.createdAt)}
                                </div>
                                <Link href={`/article/${art.slug}`} className="mt-1 block">
                                  <h3
                                    className={`text-sm font-bold text-slate-900 group-hover:text-[var(--ridhali-homepage-accent,#F37A48)] transition line-clamp-3 leading-snug ${isDv ? 'font-thaana text-[15px] leading-relaxed' : ''
                                      }`}
                                  >
                                    {getTitle(art)}
                                  </h3>
                                </Link>
                              </article>
                            ))}
                          </div>

                          {/* Tall 2-Row Ad Box (Matches Green Box in Screenshot 2) */}
                          <div className="lg:col-span-1 flex">
                            <AdBanner position={sideAdSlot} variant="tall" />
                          </div>
                        </div>

                        {/* Remaining articles on this page flow in full 4 columns */}
                        {pagedCatLowerPosts.slice(6).length > 0 && (
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 pt-2">
                            {pagedCatLowerPosts.slice(6).map((art) => (
                              <article key={art.id} className="group flex flex-col">
                                <Link
                                  href={`/article/${art.slug}`}
                                  className="relative aspect-[16/10] w-full rounded-xl overflow-hidden bg-slate-900 block shadow-2xs"
                                >
                                  {art.coverImage ? (
                                    <img
                                      src={art.coverImage}
                                      alt={getTitle(art)}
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
                                <div className="mt-2.5 text-[11px] text-slate-400 font-medium">
                                  {formatPostDate(art.publishedAt || art.createdAt)}
                                </div>
                                <Link href={`/article/${art.slug}`} className="mt-1 block">
                                  <h3
                                    className={`text-sm font-bold text-slate-900 group-hover:text-[var(--ridhali-homepage-accent,#F37A48)] transition line-clamp-3 leading-snug ${isDv ? 'font-thaana text-[15px] leading-relaxed' : ''
                                      }`}
                                  >
                                    {getTitle(art)}
                                  </h3>
                                </Link>
                              </article>
                            ))}
                          </div>
                        )}
                      </>
                    ) : (
                      /* No Side Ad (or Disabled): Full 4-Column News Grid */
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                        {pagedCatLowerPosts.map((art) => (
                          <article key={art.id} className="group flex flex-col">
                            <Link
                              href={`/article/${art.slug}`}
                              className="relative aspect-[16/10] w-full rounded-xl overflow-hidden bg-slate-900 block shadow-2xs"
                            >
                              {art.coverImage ? (
                                <img
                                  src={art.coverImage}
                                  alt={getTitle(art)}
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
                            <div className="mt-2.5 text-[11px] text-slate-400 font-medium">
                              {formatPostDate(art.publishedAt || art.createdAt)}
                            </div>
                            <Link href={`/article/${art.slug}`} className="mt-1 block">
                              <h3
                                className={`text-sm font-bold text-slate-900 group-hover:text-[var(--ridhali-homepage-accent,#F37A48)] transition line-clamp-3 leading-snug ${isDv ? 'font-thaana text-[15px] leading-relaxed' : ''
                                  }`}
                              >
                                {getTitle(art)}
                              </h3>
                            </Link>
                          </article>
                        ))}
                      </div>
                    )}

                    {/* Clean Pagination Controls (Matching Screenshot 2) */}
                    {totalCatPages > 1 && (
                      <div className="pt-6 flex items-center justify-center gap-2">
                        <button
                          type="button"
                          disabled={clampedCatPage <= 1}
                          onClick={() => setCatPage((p) => Math.max(1, p - 1))}
                          className="w-9 h-9 rounded-lg border border-stone-200 bg-white hover:bg-stone-50 text-slate-600 disabled:opacity-40 flex items-center justify-center transition cursor-pointer disabled:cursor-not-allowed"
                        >
                          {isDv ? (
                            <ChevronRight className="w-4 h-4" />
                          ) : (
                            <ChevronLeft className="w-4 h-4" />
                          )}
                        </button>

                        {Array.from({ length: totalCatPages }).map((_, idx) => {
                          const num = idx + 1;
                          const active = num === clampedCatPage;
                          return (
                            <button
                              key={num}
                              type="button"
                              onClick={() => setCatPage(num)}
                              className={`w-9 h-9 rounded-lg border text-xs font-bold transition cursor-pointer ${active
                                ? 'bg-[#1f262e] border-[#1f262e] text-white shadow-xs'
                                : 'bg-white border-stone-200 text-slate-700 hover:bg-stone-50'
                                }`}
                            >
                              {num}
                            </button>
                          );
                        })}

                        <button
                          type="button"
                          disabled={clampedCatPage >= totalCatPages}
                          onClick={() => setCatPage((p) => Math.min(totalCatPages, p + 1))}
                          className="w-9 h-9 rounded-lg border border-stone-200 bg-white hover:bg-stone-50 text-slate-600 disabled:opacity-40 flex items-center justify-center transition cursor-pointer disabled:cursor-not-allowed"
                        >
                          {isDv ? (
                            <ChevronLeft className="w-4 h-4" />
                          ) : (
                            <ChevronRight className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    )}
                  </section>
                )}
              </div>
            )}

            {/* ================================================================= */}
            {/* 2. HOMEPAGE: DHUVAS 3-COLUMN HERO BLOCK (Big + 2 Small + Side/Ad) */}
            {/* ================================================================= */}
            {!loading &&
              !isCategoryView &&
              homepageConfig?.mode !== 'custom_page' &&
              heroMain && (
                <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
                  {/* Column 1: BIG MAIN LATEST CARD (Dark Card matching Dhuvas Screenshot 1) */}
                  <article
                    className={`${heroMiddleTop ? 'lg:col-span-5' : 'lg:col-span-9'
                      } bg-[#1f262e] text-white rounded-2xl p-5 flex flex-col justify-between gap-4 shadow-sm hover:shadow-lg transition group`}
                  >
                    <div className="space-y-2.5">
                      <Link href={`/article/${heroMain.slug}`} className="block">
                        <h2
                          className={`text-xl md:text-2xl font-extrabold text-white group-hover:text-orange-300 transition leading-snug line-clamp-3 ${isDv ? 'font-thaana text-2xl md:text-[26px] leading-relaxed' : ''
                            }`}
                        >
                          {getTitle(heroMain)}
                        </h2>
                      </Link>
                      <div className="flex items-center justify-between text-xs text-slate-400">
                        <span>{formatPostDate(heroMain.publishedAt || heroMain.createdAt)}</span>
                        {heroMain.memberOnly && (
                          <span className="bg-amber-400 text-slate-950 px-2 py-0.5 rounded text-[10px] font-bold inline-flex items-center gap-1">
                            <Lock className="w-2.5 h-2.5" /> Member
                          </span>
                        )}
                      </div>
                    </div>

                    <Link
                      href={`/article/${heroMain.slug}`}
                      className="relative aspect-[16/10] w-full rounded-xl overflow-hidden bg-slate-800 block"
                    >
                      {heroMain.coverImage ? (
                        <img
                          src={heroMain.coverImage}
                          alt={getTitle(heroMain)}
                          className="w-full h-full object-cover group-hover:scale-[1.03] transition duration-500"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center bg-slate-800">
                          <img
                            src="/ridhali-logo.png"
                            alt="Ridhali"
                            className="w-16 h-16 opacity-30"
                          />
                        </div>
                      )}
                    </Link>
                  </article>

                  {/* Column 2: 2 SMALLER LATEST STORIES (Stacked vertically like Dhuvas Screenshot 1) */}
                  {heroMiddleTop && (
                    <div className="lg:col-span-4 flex flex-col gap-5 justify-between">
                      {/* Middle Top Card */}
                      <article className="bg-white rounded-2xl border border-stone-200/80 p-4 shadow-2xs hover:shadow-md transition flex flex-col sm:flex-row gap-4 items-center flex-1 group">
                        <Link
                          href={`/article/${heroMiddleTop.slug}`}
                          className="w-full sm:w-44 aspect-[4/3] rounded-xl overflow-hidden bg-slate-900 shrink-0 block"
                        >
                          {heroMiddleTop.coverImage ? (
                            <img
                              src={heroMiddleTop.coverImage}
                              alt={getTitle(heroMiddleTop)}
                              className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center bg-slate-800">
                              <img
                                src="/ridhali-logo.png"
                                alt="Ridhali"
                                className="w-10 h-10 opacity-30"
                              />
                            </div>
                          )}
                        </Link>
                        <div className="flex-1 min-w-0 space-y-2">
                          <div className="text-[11px] text-slate-400 font-medium">
                            {formatPostDate(
                              heroMiddleTop.publishedAt || heroMiddleTop.createdAt
                            )}
                          </div>
                          <Link href={`/article/${heroMiddleTop.slug}`} className="block">
                            <h3
                              className={`text-base font-bold text-slate-900 group-hover:text-[var(--ridhali-homepage-accent,#F37A48)] transition line-clamp-3 leading-snug ${isDv ? 'font-thaana text-lg leading-relaxed' : ''
                                }`}
                            >
                              {getTitle(heroMiddleTop)}
                            </h3>
                          </Link>
                        </div>
                      </article>

                      {/* Middle Bottom Compact Card */}
                      {heroMiddleBottom && (
                        <article className="bg-white rounded-2xl border border-stone-200/80 p-4 shadow-2xs hover:shadow-md transition flex items-center gap-4 group">
                          <Link
                            href={`/article/${heroMiddleBottom.slug}`}
                            className="w-28 sm:w-32 aspect-[16/11] rounded-xl overflow-hidden bg-slate-900 shrink-0 block"
                          >
                            {heroMiddleBottom.coverImage ? (
                              <img
                                src={heroMiddleBottom.coverImage}
                                alt={getTitle(heroMiddleBottom)}
                                className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center bg-slate-800">
                                <img
                                  src="/ridhali-logo.png"
                                  alt="Ridhali"
                                  className="w-8 h-8 opacity-30"
                                />
                              </div>
                            )}
                          </Link>
                          <div className="flex-1 min-w-0 space-y-1.5">
                            <div className="text-[11px] text-slate-400 font-medium">
                              {formatPostDate(
                                heroMiddleBottom.publishedAt || heroMiddleBottom.createdAt
                              )}
                            </div>
                            <Link href={`/article/${heroMiddleBottom.slug}`} className="block">
                              <h3
                                className={`text-sm font-bold text-slate-900 group-hover:text-[var(--ridhali-homepage-accent,#F37A48)] transition line-clamp-2 leading-snug ${isDv ? 'font-thaana text-base leading-relaxed' : ''
                                  }`}
                              >
                                {getTitle(heroMiddleBottom)}
                              </h3>
                            </Link>
                          </div>
                        </article>
                      )}
                    </div>
                  )}

                  {/* Column 3: SIDE BLOCK — Displays Ad when active in slot, OR 5 Compact Latest Headlines */}
                  <div className="lg:col-span-3 flex flex-col">
                    <AdBanner
                      position={sideAdSlot}
                      variant="side"
                      fallback={sideNewsFallback}
                    />
                  </div>
                </section>
              )}

            {/* ================================================================= */}
            {/* 3. HOMEPAGE: TABBED "LATEST" / "MOST PREFERRED" (2 Rows x 4 Cols) */}
            {/* ================================================================= */}
            {!loading &&
              !isCategoryView &&
              homepageConfig?.mode !== 'custom_page' &&
              activeTabPosts.length > 0 && (
                <section className="space-y-5 pt-2">
                  {/* Tab Switcher Bar (Default: Latest | Clickable: Most Preferred) */}
                  <div className="flex items-center gap-6 border-b border-stone-200 pb-3">
                    <button
                      type="button"
                      onClick={() => setFeedTab('latest')}
                      className={`inline-flex items-center gap-2 text-sm font-extrabold pb-3 -mb-3.5 border-b-2 transition cursor-pointer ${feedTab === 'latest'
                        ? 'text-[var(--ridhali-homepage-accent,#F37A48)] border-[var(--ridhali-homepage-accent,#F37A48)]'
                        : 'text-slate-500 border-transparent hover:text-slate-800'
                        }`}
                    >
                      <Clock className="w-4 h-4" />
                      <span className={isDv ? 'font-thaana text-base' : ''}>
                        {isDv ? 'އެންމެ ފަހުގެ' : 'Latest'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setFeedTab('most_preferred')}
                      className={`inline-flex items-center gap-2 text-sm font-extrabold pb-3 -mb-3.5 border-b-2 transition cursor-pointer ${feedTab === 'most_preferred'
                        ? 'text-[var(--ridhali-homepage-accent,#F37A48)] border-[var(--ridhali-homepage-accent,#F37A48)]'
                        : 'text-slate-500 border-transparent hover:text-slate-800'
                        }`}
                    >
                      <Flame className="w-4 h-4" />
                      <span className={isDv ? 'font-thaana text-base' : ''}>
                        {isDv ? 'އެންމެ ގިނައިން ކިޔާފައި' : 'Most Preferred'}
                      </span>
                    </button>
                  </div>

                  {/* 4-Column Grid — Max 2 Rows (8 Articles) */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                    {activeTabPosts.map((item) => (
                      <article key={item.id} className="group flex flex-col">
                        <Link
                          href={`/article/${item.slug}`}
                          className="relative aspect-[16/10] w-full rounded-xl overflow-hidden bg-slate-900 block shadow-2xs"
                        >
                          {item.coverImage ? (
                            <img
                              src={item.coverImage}
                              alt={getTitle(item)}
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

                        <Link href={`/article/${item.slug}`} className="mt-3 block">
                          <h3
                            className={`text-sm font-bold text-slate-900 group-hover:text-[var(--ridhali-homepage-accent,#F37A48)] transition line-clamp-2 leading-snug ${isDv ? 'font-thaana text-[15px] leading-relaxed' : ''
                              }`}
                          >
                            {getTitle(item)}
                          </h3>
                        </Link>

                        <div className="mt-1.5 text-[11px] text-slate-400 font-medium">
                          {formatPostDate(item.publishedAt || item.createdAt)}
                        </div>
                      </article>
                    ))}
                  </div>
                </section>
              )}

            {/* ================================================================= */}
            {/* 4. HOMEPAGE: FULL-WIDTH MIDDLE AD BANNER (Below Latest Tabs)      */}
            {/* ================================================================= */}
            {!loading && !isCategoryView && homepageConfig?.mode !== 'custom_page' && (
              <AdBanner position={belowLatestAdSlot} variant="banner" />
            )}

            {/* ================================================================= */}
            {/* 5. HOMEPAGE: FIRST-TO-LAST CATEGORY SECTIONS (Max 2 Rows = 8)     */}
            {/* ================================================================= */}
            {!loading &&
              !isCategoryView &&
              homepageConfig?.mode !== 'custom_page' &&
              categoryGroups.length > 0 && (
                <div className="space-y-12 pt-2">
                  {categoryGroups.map(({ category, articles }) => (
                    <section key={category.id} className="space-y-5">
                      {/* Optional Full-Width Category Banner Ad on Homepage */}
                      <AdBanner
                        position={`homepage-category-${getCategoryAdKey(category)}`}
                        variant="banner"
                        className="mb-2"
                      />

                      {/* Category Header matching Dhuvas Screenshot 3 */}
                      <div className="flex items-center justify-between border-b border-stone-200 pb-2.5">
                        <Link
                          href={`/?category=${category.slug}`}
                          className="inline-flex items-center gap-1.5 group"
                        >
                          <h2
                            className={`text-lg md:text-xl font-black text-slate-900 group-hover:text-[var(--ridhali-homepage-accent,#F37A48)] transition ${isDv ? 'font-thaana text-2xl' : ''
                              }`}
                          >
                            {category.nameDv || category.nameEn}
                          </h2>
                          {isDv ? (
                            <ChevronLeft className="w-5 h-5 text-[var(--ridhali-homepage-accent,#F37A48)]" />
                          ) : (
                            <ChevronRight className="w-5 h-5 text-[var(--ridhali-homepage-accent,#F37A48)]" />
                          )}
                        </Link>

                        <Link
                          href={`/?category=${category.slug}`}
                          className="text-xs font-semibold text-slate-500 hover:text-[var(--ridhali-homepage-accent,#F37A48)] transition"
                        >
                          {isDv ? 'އިތުރު ޚަބަރުތައް' : 'View All'}
                        </Link>
                      </div>

                      {/* 4-Column Grid — Max 2 Rows (8 Articles) */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                        {articles.map((art) => (
                          <article key={art.id} className="group flex flex-col">
                            <Link
                              href={`/article/${art.slug}`}
                              className="relative aspect-[16/10] w-full rounded-xl overflow-hidden bg-slate-900 block shadow-2xs"
                            >
                              {art.coverImage ? (
                                <img
                                  src={art.coverImage}
                                  alt={getTitle(art)}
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

                            <div className="mt-2.5 text-[11px] text-slate-400 font-medium">
                              {formatPostDate(art.publishedAt || art.createdAt)}
                            </div>

                            <Link href={`/article/${art.slug}`} className="mt-1 block">
                              <h3
                                className={`text-sm font-bold text-slate-900 group-hover:text-[var(--ridhali-homepage-accent,#F37A48)] transition line-clamp-2 leading-snug ${isDv ? 'font-thaana text-[15px] leading-relaxed' : ''
                                  }`}
                              >
                                {getTitle(art)}
                              </h3>
                            </Link>
                          </article>
                        ))}
                      </div>
                    </section>
                  ))}
                </div>
              )}

            {/* OPTIONAL EMBEDDED REUSABLE SECTION FROM VISUAL PAGE BUILDER */}
            {!loading &&
              !isCategoryView &&
              homepageConfig?.mode !== 'custom_page' &&
              (() => {
                const reusableSecConfig = (homepageConfig?.sections || []).find(
                  (s: any) =>
                    s.type === 'REUSABLE_BLOCK' && s.enabled && s.reusableSectionId
                );
                if (!reusableSecConfig) return null;
                const found = reusableSectionsList.find(
                  (r) => r.id === reusableSecConfig.reusableSectionId
                );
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

            {/* VIDEO & MULTIMEDIA SECTION (Only rendered when video posts exist) */}
            {!loading &&
              !isCategoryView &&
              homepageConfig?.mode !== 'custom_page' &&
              videoPosts.length > 0 && (
                <section className="space-y-4 pt-2">
                  <div className="flex items-center justify-between border-b border-stone-200 pb-2.5">
                    <h3
                      className={`text-lg font-black text-slate-900 ${isDv ? 'font-thaana text-xl' : ''
                        }`}
                    >
                      {isDv ? 'ވީޑިއޯ އަދި އޯޑިއޯ' : 'Video & Multimedia'}
                    </h3>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {videoPosts.slice(0, 3).map((vPost) => (
                      <div
                        key={vPost.id}
                        className="bg-[#1f262e] text-white rounded-2xl overflow-hidden border border-slate-800 shadow-md group relative flex flex-col justify-between aspect-[16/10] p-4"
                      >
                        {vPost.coverImage && (
                          <img
                            src={vPost.coverImage}
                            alt={getTitle(vPost)}
                            className="absolute inset-0 w-full h-full object-cover opacity-40 group-hover:scale-105 transition duration-500"
                          />
                        )}
                        <div className="relative z-10 flex-1 flex items-center justify-center">
                          <div className="w-12 h-12 rounded-full bg-white/20 backdrop-blur-md border border-white/40 flex items-center justify-center group-hover:scale-110 group-hover:bg-[var(--ridhali-homepage-accent,#F37A48)] transition shadow-lg">
                            <Play className="w-5 h-5 text-white fill-white ml-0.5" />
                          </div>
                        </div>
                        <div className="relative z-10 space-y-1">
                          <span className="bg-[var(--ridhali-homepage-accent,#F37A48)] text-white px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-wider inline-block">
                            VIDEO
                          </span>
                          <Link
                            href={`/article/${vPost.slug}`}
                            className="block group-hover:text-orange-300 transition"
                          >
                            <h4
                              className={`text-xs font-bold text-white line-clamp-2 ${isDv ? 'font-thaana text-sm' : ''
                                }`}
                            >
                              {getTitle(vPost)}
                            </h4>
                          </Link>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}
          </>
        )}
      </main>

      <Footer />
    </div>
  );
}

export default function HomePage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#faf9f6]" />}>
      <HomeContent />
    </Suspense>
  );
}
