'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useApp } from './AppProvider';
import { formatTopBarDateTime } from '@/lib/prayer-times';
import { resolveSocialLinks } from '@/lib/social-links';
import {
  Globe,
  Menu,
  X,
  Search,
  ChevronDown,
  ExternalLink,
} from 'lucide-react';

export interface PublishedMenuItem {
  id: string;
  labelEn: string;
  labelDv: string;
  type: string;
  url: string;
  target?: string;
  showDesktop?: boolean;
  showMobile?: boolean;
  children?: PublishedMenuItem[];
}

export interface NavigationMenuRecord {
  id: string;
  name: string;
  nameDv?: string | null;
  slug: string;
  location: string;
  status: string;
  publishedData?: string | null;
  items: Array<{
    id: string;
    parentId?: string | null;
    labelEn: string;
    labelDv: string;
    type: string;
    url?: string | null;
    target?: string;
    order: number;
    isVisible: boolean;
    showDesktop: boolean;
    showMobile: boolean;
    page?: { id: string; slug: string; titleEn: string; titleDv: string } | null;
    children?: any[];
  }>;
}

export function Navbar({ activeCategory }: { activeCategory?: string }) {
  const { lang, t, toggleLang, canSwitchLang } = useApp();
  const pathname = usePathname();
  const router = useRouter();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [headerSearch, setHeaderSearch] = useState('');
  const [primaryMenuItems, setPrimaryMenuItems] = useState<PublishedMenuItem[]>([]);
  const [mobileMenuItems, setMobileMenuItems] = useState<PublishedMenuItem[]>([]);
  const [openDropdownId, setOpenDropdownId] = useState<string | null>(null);
  const [mobileExpandedIds, setMobileExpandedIds] = useState<string[]>([]);
  const [fallbackCategories, setFallbackCategories] = useState<Array<{ id: string; slug: string; nameEn: string; nameDv: string }>>([]);
  const [headerConfig, setHeaderConfig] = useState<Record<string, string>>({});
  const [generalConfig, setGeneralConfig] = useState<Record<string, string>>({});
  const [clockNow, setClockNow] = useState<Date | null>(null);

  useEffect(() => {
    setClockNow(new Date());
    const timer = setInterval(() => setClockNow(new Date()), 30000);
    return () => clearInterval(timer);
  }, []);

  const isDv = lang === 'dv';

  // Close mobile drawer on route change
  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  // Lock body scroll when mobile drawer is open to match admin drawer behavior
  useEffect(() => {
    if (mobileOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [mobileOpen]);

  // Load published navigation menus, global header configuration, and branding from database
  useEffect(() => {
    async function loadNavigation() {
      try {
        const [resPrimary, settingsRes, genRes, resCat] = await Promise.all([
          fetch('/api/menus?location=PRIMARY_DESKTOP&publishedOnly=true', { cache: 'no-store' }),
          fetch('/api/settings?key=header', { cache: 'no-store' }),
          fetch('/api/settings?key=general', { cache: 'no-store' }),
          fetch('/api/categories', { cache: 'no-store' }),
        ]);

        let loadedCategories: Array<{ id: string; slug: string; nameEn: string; nameDv: string }> = [];
        if (resCat.ok) {
          const dataCat = await resCat.json();
          loadedCategories = dataCat.categories || [];
          setFallbackCategories(loadedCategories);
        }

        const resolveItemUrl = (rawItem: {
          url?: string | null;
          type?: string;
          page?: { slug: string } | null;
          labelEn?: string;
          labelDv?: string;
        }) => {
          if (rawItem.type === 'PAGE' && rawItem.page?.slug) {
            return `/article/${rawItem.page.slug}`;
          }
          if (rawItem.url && rawItem.url.trim() && rawItem.url.trim() !== '/') {
            return rawItem.url.trim();
          }
          // Self-heal: match against loaded categories by label
          const labelDv = (rawItem.labelDv || '').trim();
          const labelEn = (rawItem.labelEn || '').trim().toLowerCase();
          const matchedCat = loadedCategories.find((c) => {
            const cDv = (c.nameDv || '').trim();
            const cEn = (c.nameEn || '').trim().toLowerCase();
            return (
              (labelDv && (cDv === labelDv || cDv.includes(labelDv) || labelDv.includes(cDv))) ||
              (labelEn && (cEn === labelEn || c.slug.toLowerCase() === labelEn))
            );
          });
          if (matchedCat) {
            return `/?category=${matchedCat.slug}`;
          }
          return rawItem.url || '/';
        };

        if (settingsRes.ok) {
          const sData = await settingsRes.json();
          if (sData.settings) {
            setHeaderConfig(sData.settings);
          }
        }

        if (genRes.ok) {
          const gData = await genRes.json();
          if (gData.settings) {
            setGeneralConfig(gData.settings);
          }
        }

        if (resPrimary.ok) {
          const data = await resPrimary.json();
          const activeMenu: NavigationMenuRecord | undefined = data.menus?.[0];
          if (activeMenu) {
            if (activeMenu.publishedData) {
              try {
                const parsed: PublishedMenuItem[] = JSON.parse(activeMenu.publishedData);
                const resolvedParsed = parsed.map((p) => ({
                  ...p,
                  url: resolveItemUrl(p),
                  children: p.children?.map((c) => ({
                    ...c,
                    url: resolveItemUrl(c),
                  })),
                }));
                setPrimaryMenuItems(resolvedParsed);
              } catch {
                setPrimaryMenuItems([]);
              }
            } else if (activeMenu.items && activeMenu.items.length > 0) {
              // Convert flat items to tree
              const top = activeMenu.items
                .filter((i) => !i.parentId && i.isVisible !== false && i.showDesktop !== false)
                .sort((a, b) => a.order - b.order)
                .map((i) => {
                  const children = activeMenu.items
                    .filter((c) => c.parentId === i.id && c.isVisible !== false && c.showDesktop !== false)
                    .sort((a, b) => a.order - b.order)
                    .map((c) => ({
                      id: c.id,
                      labelEn: c.labelEn,
                      labelDv: c.labelDv,
                      type: c.type,
                      url: resolveItemUrl(c),
                      target: c.target || '_self',
                      showDesktop: c.showDesktop,
                      showMobile: c.showMobile,
                    }));
                  return {
                    id: i.id,
                    labelEn: i.labelEn,
                    labelDv: i.labelDv,
                    type: i.type,
                    url: resolveItemUrl(i),
                    target: i.target || '_self',
                    showDesktop: i.showDesktop,
                    showMobile: i.showMobile,
                    children,
                  };
                });
              setPrimaryMenuItems(top);
            }
          }
        }

        // Fetch published mobile drawer menu if explicitly configured
        const resMobile = await fetch('/api/menus?location=MOBILE_DRAWER&publishedOnly=true');
        if (resMobile.ok) {
          const dataMobile = await resMobile.json();
          const mobMenu: NavigationMenuRecord | undefined = dataMobile.menus?.[0];
          if (mobMenu?.publishedData) {
            try {
              const parsedMob: PublishedMenuItem[] = JSON.parse(mobMenu.publishedData);
              const resolvedMob = parsedMob.map((p) => ({
                ...p,
                url: resolveItemUrl(p),
                children: p.children?.map((c) => ({
                  ...c,
                  url: resolveItemUrl(c),
                })),
              }));
              setMobileMenuItems(resolvedMob);
            } catch {
              // fallback
            }
          }
        }
      } catch (err) {
        console.error('Navbar navigation load error:', err);
      }
    }

    loadNavigation();
  }, []);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (headerSearch.trim()) {
      router.push(`/?q=${encodeURIComponent(headerSearch.trim())}`);
    }
  };

  const toggleMobileSubmenu = (id: string) => {
    setMobileExpandedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  // Determine which items to show on mobile: dedicated mobile menu if configured, otherwise primary menu
  const effectiveMobileItems = mobileMenuItems.length > 0 ? mobileMenuItems : primaryMenuItems;

  // Dynamic Calculation of live date and Maldives astronomical sunset prayer time
  const showTopBar = headerConfig.topBar !== 'false';
  const showTopBarDate = headerConfig.topBarDate !== 'false';
  const showTopBarSocials = headerConfig.topBarSocials !== 'false';
  const isSticky = headerConfig.sticky !== 'false';

  const calculatedDateTime = clockNow
    ? formatTopBarDateTime(lang, {
        dateMode: headerConfig.dateDisplayMode as any,
        showSunset: headerConfig.showSunsetPrayer !== 'false',
        locationKey: headerConfig.prayerLocation || 'male',
        locationNameEn: headerConfig.locationNameEn,
        locationNameDv: headerConfig.locationNameDv,
        hijriAdjustment: parseInt(headerConfig.hijriAdjustment || '0', 10),
        now: clockNow,
      })
    : '';

  // Dynamic Social Links from General Settings + Header Management on/off toggles
  const activeSocials = resolveSocialLinks(
    generalConfig,
    headerConfig,
    'header',
    ['facebook', 'telegram', 'twitter', 'viber']
  ).filter((s) => s.enabled && Boolean(s.url));

  // Dynamic Branding from Header Management (falling back to General Settings)
  const brandLogo = headerConfig.logoUrl || generalConfig.logoUrl || '/ridhali-logo.png';
  const brandTitle = isDv
    ? headerConfig.siteNameDv || generalConfig.siteTitleDv || 'ރިދަލި'
    : headerConfig.siteName || generalConfig.siteTitleEn || 'RIDHALI';
  const brandSubtitle =
    headerConfig.tagline ||
    (isDv ? generalConfig.taglineDv : generalConfig.tagline) ||
    generalConfig.brandSubtitle ||
    'RIDHALI ONLINE MEDIA';

  return (
    <header className={`${isSticky ? 'sticky top-0 z-50' : 'relative z-10'} bg-white border-b border-slate-200 shadow-sm`}>
      {/* 1. TOP UTILITY BAR (Public: Social Links, Date & Language Switcher only - Zero Login links) */}
      {showTopBar && (
        <div className="bg-[#0f172a] text-slate-300 text-[11px] py-1.5 px-4 border-b border-slate-800">
          <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">
            {/* Social Links on Left */}
            <div className="flex items-center gap-4">
              {showTopBarSocials && activeSocials.length > 0 && (
                <div className="flex items-center gap-3">
                  {activeSocials.map((social) => (
                    <a
                      key={social.id}
                      href={social.url}
                      target="_blank"
                      rel="noreferrer"
                      className="hover:text-sky-400 transition"
                      aria-label={social.label}
                    >
                      {social.label}
                    </a>
                  ))}
                </div>
              )}
            </div>

            {/* Right: Date & Language Switcher */}
            <div className="flex items-center gap-3">
              {showTopBarDate && (
                <span className={`text-[11px] font-medium text-slate-300 hidden sm:inline ${isDv ? 'font-thaana' : ''}`}>
                  {calculatedDateTime}
                </span>
              )}

              {canSwitchLang && (
                <button
                  onClick={toggleLang}
                  className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-slate-800 hover:bg-slate-700 text-sky-300 font-bold text-[11px] border border-slate-700 transition"
                  title={isDv ? 'Switch to English' : 'ދިވެހި ބަހަށް ބަދަލުކުރައްވާ'}
                >
                  <Globe className="w-3 h-3 text-sky-400" />
                  <span>{t.switchLangLabel}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 2. MAIN BRAND HEADER */}
      <div className="max-w-7xl mx-auto px-4 py-3 sm:py-4">
        <div className="flex items-center justify-between gap-4">
          {/* Mobile Menu Trigger (Positioned at reading start: Right side in Dhivehi RTL, Left in English LTR, matching Admin panel) */}
          <button
            onClick={() => setMobileOpen(true)}
            className="lg:hidden p-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-100 hover:text-slate-900 transition shrink-0"
            aria-label="Toggle Navigation Menu"
          >
            <Menu className="w-5 h-5" />
          </button>

          {/* Search Box (Desktop/Tablet) */}
          <form onSubmit={handleSearchSubmit} className="relative hidden sm:block sm:w-64 md:w-80">
            <input
              type="text"
              value={headerSearch}
              onChange={(e) => setHeaderSearch(e.target.value)}
              placeholder={isDv ? 'ޚަބަރު ހޯއްދަވާ...' : 'Search news...'}
              dir={isDv ? 'rtl' : 'ltr'}
              className={`w-full pl-9 pr-4 py-2 text-xs rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0b1320] transition ${
                isDv ? 'font-thaana text-right pr-9 pl-4' : ''
              }`}
            />
            <Search
              className={`w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 ${
                isDv ? 'right-3' : 'left-3'
              }`}
            />
          </form>

          {/* Official Ridhali Logo & Brand Title */}
          <Link href="/" className="flex items-center gap-3.5 group select-none">
            <div className={isDv ? 'text-right' : 'text-left'}>
              <div className="font-extrabold text-xl md:text-2xl text-slate-900 tracking-tight leading-tight flex items-center justify-end gap-2 font-thaana">
                <span>{brandTitle}</span>
              </div>
              <div className="text-[10px] md:text-xs font-black tracking-widest text-slate-600 uppercase">
                {brandSubtitle}
              </div>
            </div>

            {/* Official Logo circular emblem */}
            <div
              className="relative w-12 h-12 md:w-14 md:h-14 rounded-full bg-white p-0.5 shadow-md ring-2 ring-slate-200 group-hover:ring-slate-400 transition overflow-hidden shrink-0"
              style={{ width: '56px', height: '56px', maxWidth: '56px', maxHeight: '56px' }}
            >
              <img
                src={brandLogo}
                alt={`${brandTitle} Official Logo`}
                width={56}
                height={56}
                style={{ width: '100%', height: '100%', maxWidth: '56px', maxHeight: '56px', objectFit: 'contain' }}
                className="w-full h-full object-contain rounded-full"
              />
            </div>
          </Link>
        </div>
      </div>

      {/* 3. PRIMARY NAVIGATION BAR (Desktop only — mobile uses the slide-out sidebar drawer) */}
      <nav className="hidden lg:block bg-[#0b1320] text-white">
        <div className="max-w-7xl mx-auto px-4 flex items-center justify-between">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-1.5 max-w-full">
            {/* Home link always first */}
            <Link
              href="/"
              className={`px-3.5 py-2 rounded-lg text-sm font-extrabold transition whitespace-nowrap ${
                pathname === '/' && (!activeCategory || activeCategory === 'ALL')
                  ? 'bg-[var(--ridhali-nav-accent,#F37A48)] text-white'
                  : 'text-slate-200 hover:text-white hover:bg-slate-800'
              } ${isDv ? 'font-thaana text-lg leading-normal' : ''}`}
            >
              {isDv ? 'ފުރަތަމަ ޞަފްޙާ' : 'Home'}
            </Link>

            {/* Render published menu items from Navigation Manager */}
            {primaryMenuItems.length > 0
              ? primaryMenuItems.map((item) => {
                  const hasChildren = item.children && item.children.length > 0;
                  const label = isDv ? item.labelDv || item.labelEn : item.labelEn;
                  const isDropdownOpen = openDropdownId === item.id;

                  const isItemActive = Boolean(
                    (activeCategory && activeCategory !== 'ALL' && (
                      item.url?.includes(`category=${activeCategory}`) ||
                      item.url === `/category/${activeCategory}`
                    )) ||
                    (!activeCategory && pathname === item.url && item.url !== '/')
                  );

                  if (hasChildren) {
                    const hasActiveChild = item.children?.some((c) =>
                      activeCategory && activeCategory !== 'ALL' && (
                        c.url?.includes(`category=${activeCategory}`) ||
                        c.url === `/category/${activeCategory}`
                      )
                    );

                    return (
                      <div
                        key={item.id}
                        className="relative"
                        onMouseEnter={() => setOpenDropdownId(item.id)}
                        onMouseLeave={() => setOpenDropdownId(null)}
                      >
                        <button
                          type="button"
                          onClick={() => setOpenDropdownId(isDropdownOpen ? null : item.id)}
                          className={`inline-flex items-center gap-1 px-3 py-2 rounded-lg text-sm font-bold transition whitespace-nowrap ${
                            hasActiveChild || isItemActive
                              ? 'bg-[var(--ridhali-nav-accent,#F37A48)] text-white font-extrabold shadow-sm'
                              : 'text-slate-200 hover:text-white hover:bg-slate-800'
                          } ${isDv ? 'font-thaana text-lg leading-normal' : ''}`}
                        >
                          <span>{label}</span>
                          <ChevronDown className="w-3.5 h-3.5 opacity-70" />
                        </button>

                        {/* Dropdown Menu (Positioned correctly for LTR / RTL) */}
                        {isDropdownOpen && (
                          <div
                            className={`absolute top-full z-50 mt-1 min-w-[200px] bg-[#0f172a] border border-slate-700 rounded-xl shadow-xl py-1.5 ${
                              isDv ? 'right-0 text-right' : 'left-0 text-left'
                            }`}
                          >
                            {item.children?.map((child) => {
                              const childLabel = isDv ? child.labelDv || child.labelEn : child.labelEn;
                              const isChildActive = Boolean(
                                activeCategory && activeCategory !== 'ALL' && (
                                  child.url?.includes(`category=${activeCategory}`) ||
                                  child.url === `/category/${activeCategory}`
                                )
                              );
                              return (
                                <Link
                                  key={child.id}
                                  href={child.url || '/'}
                                  target={child.target || '_self'}
                                  onClick={() => setOpenDropdownId(null)}
                                  className={`block px-4 py-2 text-sm font-semibold transition ${
                                    isChildActive
                                      ? 'bg-[var(--ridhali-nav-accent,#F37A48)] text-white font-extrabold'
                                      : 'text-slate-300 hover:text-white hover:bg-slate-800'
                                  } ${isDv ? 'font-thaana text-base leading-normal' : ''}`}
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span>{childLabel}</span>
                                    {child.target === '_blank' && (
                                      <ExternalLink className="w-3 h-3 text-slate-500" />
                                    )}
                                  </div>
                                </Link>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  }

                  return (
                    <Link
                      key={item.id}
                      href={item.url || '/'}
                      target={item.target || '_self'}
                      className={`px-3 py-2 rounded-lg text-sm font-bold transition whitespace-nowrap ${
                        isItemActive
                          ? 'bg-[var(--ridhali-nav-accent,#F37A48)] text-white font-extrabold shadow-sm'
                          : 'text-slate-200 hover:text-white hover:bg-slate-800'
                      } ${isDv ? 'font-thaana text-lg leading-normal' : ''}`}
                    >
                      {label}
                    </Link>
                  );
                })
              : /* Fallback to categories if no menu is published yet */
                fallbackCategories.map((cat) => (
                  <Link
                    key={cat.id}
                    href={`/?category=${cat.slug}`}
                    className={`px-3 py-2 rounded-lg text-sm font-bold transition whitespace-nowrap text-slate-300 hover:text-white hover:bg-slate-800 ${
                      activeCategory === cat.slug ? 'bg-[var(--ridhali-nav-accent,#F37A48)] text-white' : ''
                    } ${isDv ? 'font-thaana text-lg leading-normal' : ''}`}
                  >
                    {cat.nameDv || cat.nameEn}
                  </Link>
                ))}
          </div>
        </div>
      </nav>

      {/* Mobile Drawer Backdrop Overlay */}
      {mobileOpen && (
        <div
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm lg:hidden transition-opacity"
        />
      )}

      {/* Mobile Slide-Out Navigation Drawer (Matches Admin Drawer Architecture) */}
      <aside
        className={`fixed inset-y-0 z-50 bg-slate-950 text-slate-300 w-[82vw] max-w-[300px] shadow-2xl flex flex-col transition-transform duration-300 ease-in-out lg:hidden ${
          isDv ? 'right-0 border-l border-slate-800' : 'left-0 border-r border-slate-800'
        } ${
          mobileOpen
            ? 'translate-x-0'
            : isDv
            ? 'translate-x-full'
            : '-translate-x-full'
        }`}
        aria-label="Mobile Navigation Drawer"
      >
        {/* Brand Header */}
        <div className="p-4 border-b border-slate-800/90 flex items-center justify-between gap-3 bg-slate-950">
          <Link
            href="/"
            onClick={() => setMobileOpen(false)}
            className="flex items-center gap-3 min-w-0 group"
          >
            <div
              className="relative w-10 h-10 rounded-full bg-white p-0.5 shadow ring-2 ring-slate-700 overflow-hidden shrink-0"
              style={{ width: '40px', height: '40px', maxWidth: '40px', maxHeight: '40px' }}
            >
              <img
                src={brandLogo}
                alt={`${brandTitle} Logo`}
                width={40}
                height={40}
                style={{ width: '100%', height: '100%', maxWidth: '40px', maxHeight: '40px', objectFit: 'contain' }}
                className="w-full h-full object-contain rounded-full"
              />
            </div>
            <div className="truncate">
              <div className="text-lg font-extrabold text-white tracking-tight flex items-center gap-1.5 font-thaana">
                <span>{brandTitle}</span>
              </div>
              <div className="text-[10px] text-sky-400 font-bold tracking-widest uppercase">
                {brandSubtitle}
              </div>
            </div>
          </Link>

          <button
            onClick={() => setMobileOpen(false)}
            className="p-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-white transition"
            aria-label="Close Mobile Menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mobile Quick Search */}
        <div className="p-3 border-b border-slate-800/80 bg-slate-900/40">
          <form
            onSubmit={(e) => {
              handleSearchSubmit(e);
              setMobileOpen(false);
            }}
            className="relative"
          >
            <input
              type="text"
              value={headerSearch}
              onChange={(e) => setHeaderSearch(e.target.value)}
              placeholder={isDv ? 'ޚަބަރު ހޯއްދަވާ...' : 'Search news...'}
              dir={isDv ? 'rtl' : 'ltr'}
              className={`w-full py-2 text-xs rounded-xl border border-slate-800 bg-slate-900 text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500 transition ${
                isDv ? 'font-thaana text-right pr-9 pl-4' : 'pl-9 pr-4'
              }`}
            />
            <Search
              className={`w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 pointer-events-none ${
                isDv ? 'right-3' : 'left-3'
              }`}
            />
          </form>
        </div>

        {/* Scrollable Navigation List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-1.5">
          <Link
            href="/"
            onClick={() => setMobileOpen(false)}
            className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-bold transition ${
              pathname === '/' && (!activeCategory || activeCategory === 'ALL')
                ? 'bg-sky-500 text-slate-950 font-extrabold shadow-sm'
                : 'text-slate-300 hover:text-white hover:bg-slate-900'
            } ${isDv ? 'font-thaana text-base' : ''}`}
          >
            <span>{isDv ? 'ފުރަތަމަ ޞަފްޙާ' : 'Home'}</span>
          </Link>

          {effectiveMobileItems.length > 0
            ? effectiveMobileItems.map((item) => {
                const hasChildren = item.children && item.children.length > 0;
                const label = isDv ? item.labelDv || item.labelEn : item.labelEn;
                const isExpanded = mobileExpandedIds.includes(item.id);

                if (hasChildren) {
                  return (
                    <div
                      key={item.id}
                      className="rounded-xl overflow-hidden border border-slate-800/80 bg-slate-900/40"
                    >
                      <button
                        type="button"
                        onClick={() => toggleMobileSubmenu(item.id)}
                        className={`w-full px-3.5 py-2.5 flex items-center justify-between text-sm font-bold text-slate-300 hover:text-white hover:bg-slate-900 transition ${
                          isDv ? 'font-thaana text-base' : ''
                        }`}
                      >
                        <span>{label}</span>
                        <ChevronDown
                          className={`w-4 h-4 text-slate-400 transition-transform duration-200 ${
                            isExpanded ? 'rotate-180 text-sky-400' : ''
                          }`}
                        />
                      </button>

                      {isExpanded && (
                        <div className="bg-slate-950/80 border-t border-slate-800/80 px-2 py-1.5 space-y-1">
                          {item.children?.map((c) => {
                            const cLabel = isDv ? c.labelDv || c.labelEn : c.labelEn;
                            return (
                              <Link
                                key={c.id}
                                href={c.url || '/'}
                                target={c.target || '_self'}
                                onClick={() => setMobileOpen(false)}
                                className={`block px-3 py-2 rounded-lg text-xs text-slate-400 hover:text-white hover:bg-slate-800/60 transition ${
                                  isDv ? 'font-thaana text-[15px] text-right' : ''
                                }`}
                              >
                                {cLabel}
                              </Link>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                }

                const isMobileItemActive = Boolean(
                  (activeCategory && activeCategory !== 'ALL' && (
                    item.url?.includes(`category=${activeCategory}`) ||
                    item.url === `/category/${activeCategory}`
                  )) ||
                  (!activeCategory && pathname === item.url && item.url !== '/')
                );

                return (
                  <Link
                    key={item.id}
                    href={item.url || '/'}
                    target={item.target || '_self'}
                    onClick={() => setMobileOpen(false)}
                    className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-bold transition ${
                      isMobileItemActive
                        ? 'bg-[var(--ridhali-nav-accent,#F37A48)] text-white font-extrabold shadow-sm'
                        : 'text-slate-300 hover:text-white hover:bg-slate-900'
                    } ${isDv ? 'font-thaana text-base' : ''}`}
                  >
                    <span>{label}</span>
                  </Link>
                );
              })
            : fallbackCategories.map((cat) => (
                <Link
                  key={cat.id}
                  href={`/?category=${cat.slug}`}
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-bold transition ${
                    activeCategory === cat.slug
                      ? 'bg-[var(--ridhali-nav-accent,#F37A48)] text-white'
                      : 'text-slate-300 hover:text-white hover:bg-slate-900'
                  } ${isDv ? 'font-thaana text-base' : ''}`}
                >
                  <span>{cat.nameDv || cat.nameEn}</span>
                </Link>
              ))}
        </div>

        {/* Drawer Footer: Language Switcher and Social Links */}
        <div className="p-4 border-t border-slate-800/90 space-y-3 bg-slate-950">
          {canSwitchLang && (
            <button
              onClick={() => {
                toggleLang();
                setMobileOpen(false);
              }}
              className="w-full py-2.5 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-sky-300 border border-slate-800 text-xs font-bold flex items-center justify-center gap-2 transition"
            >
              <Globe className="w-4 h-4 text-sky-400" />
              <span>{t.switchLangLabel}</span>
            </button>
          )}

          {activeSocials.length > 0 && (
            <div className="flex items-center justify-center gap-3 text-xs text-slate-400 pt-1">
              {activeSocials.map((social, sIdx) => (
                <React.Fragment key={social.id}>
                  {sIdx > 0 && <span>•</span>}
                  <a
                    href={social.url}
                    target="_blank"
                    rel="noreferrer"
                    className="hover:text-sky-400 transition"
                  >
                    {social.label}
                  </a>
                </React.Fragment>
              ))}
            </div>
          )}
        </div>
      </aside>
    </header>
  );
}

// 4. FOOTER COMPONENT (Live settings from Footer Management + fallback to FOOTER menu)
export function Footer() {
  const { lang } = useApp();
  const isDv = lang === 'dv';
  const [footerLinks, setFooterLinks] = useState<PublishedMenuItem[]>([]);
  const [footerConfig, setFooterConfig] = useState<Record<string, any>>({});
  const [generalConfig, setGeneralConfig] = useState<Record<string, any>>({});

  useEffect(() => {
    async function loadFooterMenu() {
      try {
        const [menuRes, settingsRes, generalRes] = await Promise.all([
          fetch('/api/menus?location=FOOTER&publishedOnly=true', { cache: 'no-store' }),
          fetch('/api/settings?key=footer', { cache: 'no-store' }),
          fetch('/api/settings?key=general', { cache: 'no-store' }),
        ]);

        if (settingsRes.ok) {
          const sData = await settingsRes.json();
          if (sData.settings) {
            setFooterConfig(sData.settings);
          }
        }
        if (generalRes.ok) {
          const gData = await generalRes.json();
          if (gData.settings) {
            setGeneralConfig(gData.settings);
          }
        }

        if (menuRes.ok) {
          const data = await menuRes.json();
          const menu: NavigationMenuRecord | undefined = data.menus?.[0];
          if (menu?.publishedData) {
            setFooterLinks(JSON.parse(menu.publishedData));
          } else if (menu?.items) {
            setFooterLinks(
              menu.items
                .filter((i) => i.isVisible !== false)
                .map((i) => ({
                  id: i.id,
                  labelEn: i.labelEn,
                  labelDv: i.labelDv,
                  type: i.type,
                  url: i.type === 'PAGE' && i.page ? `/article/${i.page.slug}` : i.url || '/',
                  target: i.target,
                }))
            );
          }
        }
      } catch (err) {
        console.error('Footer navigation load error:', err);
      }
    }
    loadFooterMenu();
  }, []);

  const showEmail = footerConfig.showEmail !== 'false' && footerConfig.showEmail !== false;
  const showPhone = footerConfig.showPhone !== 'false' && footerConfig.showPhone !== false;
  const showAddress = footerConfig.showAddress !== 'false' && footerConfig.showAddress !== false;

  const contactEmail = showEmail
    ? generalConfig.contactEmail || footerConfig.email || 'info@ridhali.mv'
    : '';
  const contactPhone = showPhone
    ? generalConfig.contactPhone || footerConfig.phone || '+960 9718619'
    : '';
  const contactAddress = showAddress
    ? isDv
      ? generalConfig.contactAddressDv ||
        generalConfig.contactAddressEn ||
        footerConfig.addressDv ||
        footerConfig.addressEn ||
        ''
      : generalConfig.contactAddressEn ||
        generalConfig.contactAddressDv ||
        footerConfig.addressEn ||
        footerConfig.addressDv ||
        ''
    : '';

  const footerLogo = footerConfig.logoUrl || '/ridhali-logo.png';
  const footerBrandTitle = isDv
    ? footerConfig.siteNameDv || 'ރިދަލި'
    : footerConfig.siteName || 'RIDHALI';
  const footerTagline = footerConfig.tagline || 'RIDHALI ONLINE MEDIA';

  const activeFooterSocials = resolveSocialLinks(
    generalConfig,
    footerConfig,
    'footer',
    ['facebook', 'telegram', 'twitter']
  ).filter((s) => s.enabled && Boolean(s.url));

  const configuredQuickLinks: PublishedMenuItem[] = (() => {
    const raw = footerConfig.quickLinks;
    if (Array.isArray(raw)) {
      return raw.map((item: any, i: number) => ({
        id: item.id || `ql-${i}`,
        labelEn: item.labelEn || item.labelDv || 'Link',
        labelDv: item.labelDv || item.labelEn || 'ލިންކް',
        type: 'CUSTOM',
        url: item.url || '/',
      }));
    }
    if (typeof raw === 'string' && raw.trim()) {
      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          return parsed.map((item: any, i: number) => ({
            id: item.id || `ql-${i}`,
            labelEn: item.labelEn || item.labelDv || 'Link',
            labelDv: item.labelDv || item.labelEn || 'ލިންކް',
            type: 'CUSTOM',
            url: item.url || '/',
          }));
        }
      } catch {
        // ignore
      }
    }
    return [];
  })();

  const effectiveFooterLinks =
    configuredQuickLinks.length > 0 ? configuredQuickLinks : footerLinks;

  const aboutText = isDv
    ? footerConfig.aboutDv || 'މާލެ - ދިވެހިރާއްޖެ. ރިދަލި އޮންލައިން މީޑިއާ އަކީ ރަޖިސްޓްރީ ކުރެވިގެން ހިންގާ މިނިވަން ޑިޖިޓަލް ނޫހެކެވެ.'
    : footerConfig.aboutEn || 'Male’, Republic of Maldives. Ridhali Online Media is a registered independent digital publication.';
  const copyrightText = isDv
    ? footerConfig.copyrightDv || 'ރިދަލި މީޑިއާ • ހުރިހާ ޙައްޤެއް ރައްކާތެރިކުރެވިފައި'
    : footerConfig.copyrightEn || 'Ridhali Media • All rights reserved.';

  return (
    <footer className="bg-[#0b1320] text-slate-300 border-t border-slate-800 mt-auto">
      <div className="max-w-7xl mx-auto px-4 py-12">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 items-start">
          {/* Column 1: Links & Legal (Live from Footer Management or FOOTER menu) */}
          <div className="space-y-3">
            <h4
              className={`text-sm font-extrabold text-white uppercase tracking-wider ${
                isDv ? 'font-thaana text-base' : ''
              }`}
            >
              {isDv ? 'އިތުރު މަޢުލޫމާތު' : 'Quick Links & Legal'}
            </h4>
            <div className="flex flex-wrap gap-x-4 gap-y-2 text-xs text-slate-400">
              {effectiveFooterLinks.length > 0 ? (
                effectiveFooterLinks.map((link, idx) => {
                  let resolvedUrl = link.url || '/';
                  const clean = resolvedUrl.trim().toLowerCase().replace(/^\//, '');
                  if (['terms', 'terms-conditions', 'terms-and-conditions'].includes(clean)) {
                    resolvedUrl = '/article/terms';
                  } else if (['privacy', 'privacy-policy', 'privacy-and-policy'].includes(clean)) {
                    resolvedUrl = '/article/privacy';
                  } else if (
                    !resolvedUrl.startsWith('/') &&
                    !resolvedUrl.startsWith('http') &&
                    !resolvedUrl.startsWith('mailto:') &&
                    !resolvedUrl.startsWith('tel:')
                  ) {
                    resolvedUrl = `/${resolvedUrl}`;
                  }

                  let resolvedLabel = isDv ? link.labelDv || link.labelEn : link.labelEn;
                  if (isDv && (!link.labelDv || link.labelDv === link.labelEn)) {
                    if (clean.includes('term') || link.labelEn?.toLowerCase().includes('term')) {
                      resolvedLabel = 'ޚިދުމަތުގެ ޝަރުޠުތައް';
                    } else if (clean.includes('privac') || link.labelEn?.toLowerCase().includes('privac')) {
                      resolvedLabel = 'ޕްރައިވަސީ ޕޮލިސީ';
                    }
                  }

                  return (
                    <React.Fragment key={link.id}>
                      {idx > 0 && <span>•</span>}
                      <Link
                        href={resolvedUrl}
                        target={link.target || '_self'}
                        className={`hover:text-white transition ${isDv ? 'font-thaana' : ''}`}
                      >
                        {resolvedLabel}
                      </Link>
                    </React.Fragment>
                  );
                })
              ) : (
                <>
                  <Link
                    href="/article/privacy"
                    className={`hover:text-white transition ${isDv ? 'font-thaana text-xs' : ''}`}
                  >
                    {isDv ? 'ޕްރައިވަސީ ޕޮލިސީ' : 'Privacy Policy'}
                  </Link>
                  <span>•</span>
                  <Link
                    href="/article/terms"
                    className={`hover:text-white transition ${isDv ? 'font-thaana text-xs' : ''}`}
                  >
                    {isDv ? 'ޚިދުމަތުގެ ޝަރުޠުތައް' : 'Terms & Conditions'}
                  </Link>
                </>
              )}
            </div>
            {activeFooterSocials.length > 0 && (
              <div className="flex flex-wrap items-center gap-2.5 pt-2">
                {activeFooterSocials.map((social) => {
                  const key = `${social.id} ${social.label} ${social.url}`.toLowerCase();
                  const renderIcon = () => {
                    if (key.includes('facebook') || key.includes('fb.com')) {
                      return (
                        <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
                          <path d="M13.5 22v-8.2h2.75l.41-3.2H13.5V8.55c0-.93.26-1.56 1.59-1.56h1.7V4.13A22.8 22.8 0 0 0 14.32 4c-2.45 0-4.12 1.49-4.12 4.24v2.36H7.44v3.2h2.76V22h3.3Z" />
                        </svg>
                      );
                    }
                    if (key.includes('twitter') || key.includes('x.com') || social.id.toLowerCase() === 'twitter' || social.label.trim().toLowerCase() === 'x') {
                      return (
                        <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 fill-current" aria-hidden="true">
                          <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231 5.45-6.231Zm-1.161 17.52h1.833L7.084 4.126H5.117L17.083 19.77Z" />
                        </svg>
                      );
                    }
                    if (key.includes('youtube') || key.includes('youtu.be')) {
                      return (
                        <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
                          <path d="M23.5 6.2a3.01 3.01 0 0 0-2.12-2.13C19.5 3.55 12 3.55 12 3.55s-7.5 0-9.38.52A3.01 3.01 0 0 0 .5 6.2 31.4 31.4 0 0 0 0 12a31.4 31.4 0 0 0 .5 5.8 3.01 3.01 0 0 0 2.12 2.13c1.88.52 9.38.52 9.38.52s7.5 0 9.38-.52a3.01 3.01 0 0 0 2.12-2.13A31.4 31.4 0 0 0 24 12a31.4 31.4 0 0 0-.5-5.8ZM9.6 15.6V8.4l6.27 3.6-6.27 3.6Z" />
                        </svg>
                      );
                    }
                    if (key.includes('instagram')) {
                      return (
                        <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
                          <path d="M12 2.16c3.2 0 3.58.01 4.85.07 1.17.05 1.8.25 2.23.41.56.22.96.48 1.38.9.42.42.68.82.9 1.38.16.43.36 1.06.41 2.23.06 1.27.07 1.65.07 4.85s-.01 3.58-.07 4.85c-.05 1.17-.25 1.8-.41 2.23a3.7 3.7 0 0 1-.9 1.38 3.7 3.7 0 0 1-1.38.9c-.43.16-1.06.36-2.23.41-1.27.06-1.65.07-4.85.07s-3.58-.01-4.85-.07c-1.17-.05-1.8-.25-2.23-.41a3.7 3.7 0 0 1-1.38-.9 3.7 3.7 0 0 1-.9-1.38c-.16-.43-.36-1.06-.41-2.23C2.17 15.58 2.16 15.2 2.16 12s.01-3.58.07-4.85c.05-1.17.25-1.8.41-2.23.22-.56.48-.96.9-1.38a3.7 3.7 0 0 1 1.38-.9c.43-.16 1.06-.36 2.23-.41C8.42 2.17 8.8 2.16 12 2.16Zm0 1.84c-3.15 0-3.52.01-4.77.07-.98.04-1.51.21-1.87.35-.47.18-.81.4-1.16.75-.35.35-.57.69-.75 1.16-.14.36-.31.89-.35 1.87-.06 1.25-.07 1.62-.07 4.77s.01 3.52.07 4.77c.04.98.21 1.51.35 1.87.18.47.4.81.75 1.16.35.35.69.57 1.16.75.36.14.89.31 1.87.35 1.25.06 1.62.07 4.77.07s3.52-.01 4.77-.07c.98-.04 1.51-.21 1.87-.35.47-.18.81-.4 1.16-.75.35-.35.57-.69.75-1.16.14-.36.31-.89.35-1.87.06-1.25.07-1.62.07-4.77s-.01-3.52-.07-4.77c-.04-.98-.21-1.51-.35-1.87a3.1 3.1 0 0 0-.75-1.16 3.1 3.1 0 0 0-1.16-.75c-.36-.14-.89-.31-1.87-.35-1.25-.06-1.62-.07-4.77-.07Zm0 3.05a4.95 4.95 0 1 1 0 9.9 4.95 4.95 0 0 1 0-9.9Zm0 1.84a3.11 3.11 0 1 0 0 6.22 3.11 3.11 0 0 0 0-6.22Zm6.3-2.06a1.16 1.16 0 1 1-2.32 0 1.16 1.16 0 0 1 2.32 0Z" />
                        </svg>
                      );
                    }
                    if (key.includes('telegram') || key.includes('t.me')) {
                      return (
                        <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
                          <path d="M21.9 3.6a1.2 1.2 0 0 0-1.26-.18L2.6 10.67a1.1 1.1 0 0 0 .06 2.06l4.42 1.46 1.7 5.33a1.05 1.05 0 0 0 1.75.43l2.44-2.36 4.46 3.28a1.2 1.2 0 0 0 1.88-.71l3.02-15.2a1.2 1.2 0 0 0-.43-1.36ZM9.56 14.6l8.48-7.45-6.66 8.69-.34 2.84-1.48-4.08Z" />
                        </svg>
                      );
                    }
                    if (key.includes('viber')) {
                      return (
                        <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
                          <path d="M11.4 0C5.53 0 1.5 3.68 1.5 9.48c0 2.9 1.18 5.45 3.17 7.18v3.68c0 .57.64.9 1.11.57l3.27-2.26c.75.15 1.54.23 2.35.23 5.87 0 9.9-3.68 9.9-9.4C21.3 3.68 17.27 0 11.4 0Zm4.97 13.73c-.22.63-1.27 1.2-1.76 1.27-.45.07-1.03.1-1.66-.1-.38-.12-.88-.28-1.51-.55-2.66-1.15-4.39-3.83-4.52-4.01-.13-.18-1.08-1.44-1.08-2.75 0-1.31.68-1.95.92-2.22.24-.27.53-.34.7-.34h.5c.16 0 .38-.06.6.46.22.53.75 1.84.82 1.98.07.14.11.3.02.48-.09.18-.13.3-.27.46-.13.16-.28.35-.4.47-.13.13-.27.28-.12.55.16.27.69 1.14 1.49 1.85 1.02.91 1.88 1.2 2.15 1.33.27.13.42.11.58-.07.16-.18.67-.78.85-1.05.18-.27.36-.22.6-.13.24.09 1.55.73 1.81.86.27.13.45.2.51.31.07.11.07.64-.15 1.26Z" />
                        </svg>
                      );
                    }
                    if (key.includes('tiktok')) {
                      return (
                        <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
                          <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-2.88 2.5 2.89 2.89 0 0 1-2.89-2.89 2.89 2.89 0 0 1 2.89-2.89c.28 0 .54.04.79.1V8.94a6.33 6.33 0 0 0-.79-.05A6.34 6.34 0 0 0 3.15 15.2a6.34 6.34 0 0 0 6.34 6.34 6.34 6.34 0 0 0 6.34-6.34V8.81a8.26 8.26 0 0 0 4.76 1.5V6.86a4.85 4.85 0 0 1-1-.17Z" />
                        </svg>
                      );
                    }
                    if (key.includes('whatsapp') || key.includes('wa.me')) {
                      return (
                        <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
                          <path d="M20.52 3.48A11.86 11.86 0 0 0 12.06 0C5.49 0 .15 5.34.15 11.91c0 2.1.55 4.15 1.59 5.95L0 24l6.31-1.65a11.88 11.88 0 0 0 5.75 1.47h.01c6.57 0 11.91-5.34 11.91-11.91 0-3.18-1.24-6.17-3.46-8.43Zm-8.46 18.33h-.01a9.89 9.89 0 0 1-5.04-1.38l-.36-.21-3.74.98 1-3.65-.24-.37a9.88 9.88 0 0 1-1.52-5.27c0-5.46 4.44-9.9 9.91-9.9 2.65 0 5.13 1.03 7 2.9a9.83 9.83 0 0 1 2.9 7c0 5.46-4.44 9.9-9.9 9.9Zm5.43-7.42c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.64.07-.3-.15-1.26-.46-2.39-1.48-.88-.79-1.48-1.76-1.65-2.06-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.07-.15-.67-1.61-.92-2.21-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48 0 1.46 1.07 2.88 1.22 3.08.15.2 2.1 3.21 5.09 4.5.71.31 1.27.49 1.7.63.71.23 1.36.2 1.87.12.57-.09 1.76-.72 2.01-1.41.25-.7.25-1.29.17-1.41-.07-.12-.27-.2-.57-.35Z" />
                        </svg>
                      );
                    }
                    return <Globe className="w-4 h-4" />;
                  };

                  return (
                    <a
                      key={social.id}
                      href={social.url}
                      target="_blank"
                      rel="noreferrer"
                      title={social.label}
                      aria-label={social.label}
                      className="w-10 h-10 rounded-full bg-slate-800/90 border border-slate-700/80 text-slate-200 hover:bg-[var(--ridhali-comment-accent,#0284C7)] hover:border-[var(--ridhali-comment-accent,#0284C7)] hover:text-white transition flex items-center justify-center"
                    >
                      {renderIcon()}
                    </a>
                  );
                })}
              </div>
            )}
          </div>

          {/* Column 2: Contact Info */}
          <div className="space-y-3">
            <h4
              className={`text-sm font-extrabold text-white uppercase tracking-wider ${
                isDv ? 'font-thaana text-base' : ''
              }`}
            >
              {isDv ? 'ގުޅުއްވުމަށް' : 'Contact Us'}
            </h4>
            <div className="space-y-1.5 text-xs text-slate-400">
              {contactEmail && (
                <div className="font-mono">
                  <a href={`mailto:${contactEmail}`} className="hover:text-white transition">
                    {contactEmail}
                  </a>
                </div>
              )}
              {contactPhone && (
                <div className="font-mono">
                  <a href={`tel:${contactPhone}`} dir="ltr" className="hover:text-white transition inline-block">
                    {contactPhone}
                  </a>
                </div>
              )}
              {contactAddress && (
                <div className={isDv ? 'font-thaana' : ''}>{contactAddress}</div>
              )}
            </div>
          </div>

          {/* Column 3: About & Branding */}
          <div className={`space-y-3 ${isDv ? 'text-right' : ''}`}>
            <div className="flex items-center gap-3 justify-start md:justify-end">
              <div className={isDv ? 'text-right' : 'text-left'}>
                <div className={`font-bold text-lg text-white ${isDv ? 'font-thaana' : ''}`}>
                  {footerBrandTitle}
                </div>
                {footerTagline && (
                  <div className="text-[10px] tracking-widest text-slate-400 uppercase">
                    {footerTagline}
                  </div>
                )}
              </div>
              <div
                className="w-10 h-10 rounded-full bg-white p-0.5 overflow-hidden shrink-0"
                style={{ width: '40px', height: '40px', maxWidth: '40px', maxHeight: '40px' }}
              >
                <img
                  src={footerLogo}
                  alt={footerBrandTitle}
                  width={40}
                  height={40}
                  style={{ width: '100%', height: '100%', maxWidth: '40px', maxHeight: '40px', objectFit: 'contain' }}
                  className="w-full h-full object-contain rounded-full"
                />
              </div>
            </div>
            <p className={`text-xs text-slate-400 leading-relaxed ${isDv ? 'font-thaana' : ''}`}>
              {aboutText}
            </p>
          </div>
        </div>

        <div className="mt-8 pt-6 border-t border-slate-800/80 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div className={isDv ? 'font-thaana' : ''}>
            © {new Date().getFullYear()} {copyrightText}
          </div>
        </div>
      </div>
    </footer>
  );
}
