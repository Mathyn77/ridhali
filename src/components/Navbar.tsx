'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useApp } from './AppProvider';
import { formatTopBarDateTime } from '@/lib/prayer-times';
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

  const calculatedDateTime = formatTopBarDateTime(lang, {
    dateMode: headerConfig.dateDisplayMode as any,
    showSunset: headerConfig.showSunsetPrayer !== 'false',
    locationKey: headerConfig.prayerLocation || 'male',
    locationNameEn: headerConfig.locationNameEn,
    locationNameDv: headerConfig.locationNameDv,
    hijriAdjustment: parseInt(headerConfig.hijriAdjustment || '0', 10),
  });

  // Dynamic Social Links configured in Header Management (with individual platform toggles)
  const activeSocials = [
    {
      id: 'facebook',
      label: 'Facebook',
      url: headerConfig.socialFacebook || 'https://facebook.com',
      enabled: headerConfig.showFacebook !== 'false',
    },
    {
      id: 'telegram',
      label: 'Telegram',
      url: headerConfig.socialTelegram || 'https://t.me',
      enabled: headerConfig.showTelegram !== 'false',
    },
    {
      id: 'twitter',
      label: 'X',
      url: headerConfig.socialTwitter || 'https://x.com',
      enabled: headerConfig.showTwitter !== 'false',
    },
    {
      id: 'viber',
      label: 'Viber',
      url: headerConfig.socialViber || 'https://viber.com',
      enabled: headerConfig.showViber !== 'false',
    },
    {
      id: 'instagram',
      label: 'Instagram',
      url: headerConfig.socialInstagram || '',
      enabled: headerConfig.showInstagram === 'true',
    },
    {
      id: 'youtube',
      label: 'YouTube',
      url: headerConfig.socialYoutube || '',
      enabled: headerConfig.showYoutube === 'true',
    },
  ].filter((s) => s.enabled && Boolean(s.url));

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

      {/* 3. PRIMARY NAVIGATION BAR (Connected directly to Navigation Manager in Database) */}
      <nav className="bg-[#0b1320] text-white">
        <div className="max-w-7xl mx-auto px-4 flex items-center justify-between">
          <div className="flex items-center gap-1 overflow-x-visible no-scrollbar py-1">
            {/* Home link always first */}
            <Link
              href="/"
              className={`px-3.5 py-2 rounded-lg text-xs font-extrabold transition whitespace-nowrap ${
                pathname === '/' && (!activeCategory || activeCategory === 'ALL')
                  ? 'bg-[var(--ridhali-nav-accent,#F37A48)] text-white'
                  : 'text-slate-200 hover:text-white hover:bg-slate-800'
              } ${isDv ? 'font-thaana text-sm' : ''}`}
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
                          className={`inline-flex items-center gap-1 px-3 py-2 rounded-lg text-xs font-bold transition whitespace-nowrap ${
                            hasActiveChild || isItemActive
                              ? 'bg-[var(--ridhali-nav-accent,#F37A48)] text-white font-extrabold shadow-sm'
                              : 'text-slate-200 hover:text-white hover:bg-slate-800'
                          } ${isDv ? 'font-thaana text-sm' : ''}`}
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
                                  className={`block px-4 py-2 text-xs font-semibold transition ${
                                    isChildActive
                                      ? 'bg-[var(--ridhali-nav-accent,#F37A48)] text-white font-extrabold'
                                      : 'text-slate-300 hover:text-white hover:bg-slate-800'
                                  } ${isDv ? 'font-thaana text-sm' : ''}`}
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
                      className={`px-3 py-2 rounded-lg text-xs font-bold transition whitespace-nowrap ${
                        isItemActive
                          ? 'bg-[var(--ridhali-nav-accent,#F37A48)] text-white font-extrabold shadow-sm'
                          : 'text-slate-200 hover:text-white hover:bg-slate-800'
                      } ${isDv ? 'font-thaana text-sm' : ''}`}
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
                    className={`px-3 py-2 rounded-lg text-xs font-bold transition whitespace-nowrap text-slate-300 hover:text-white hover:bg-slate-800 ${
                      activeCategory === cat.slug ? 'bg-[var(--ridhali-nav-accent,#F37A48)] text-white' : ''
                    } ${isDv ? 'font-thaana text-sm' : ''}`}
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
        className={`fixed inset-y-0 z-50 bg-slate-950 text-slate-300 w-72 sm:w-80 shadow-2xl flex flex-col transition-transform duration-300 ease-in-out lg:hidden ${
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
              <div className="text-base font-extrabold text-white tracking-tight flex items-center gap-1.5 font-thaana">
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
          <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2">
            {isDv ? 'މެނޫ' : 'Navigation Menu'}
          </div>

          <Link
            href="/"
            onClick={() => setMobileOpen(false)}
            className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-bold transition ${
              pathname === '/' && (!activeCategory || activeCategory === 'ALL')
                ? 'bg-sky-500 text-slate-950 font-extrabold shadow-sm'
                : 'text-slate-300 hover:text-white hover:bg-slate-900'
            } ${isDv ? 'font-thaana text-sm' : ''}`}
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
                        className={`w-full px-3 py-2.5 flex items-center justify-between text-xs font-bold text-slate-300 hover:text-white hover:bg-slate-900 transition ${
                          isDv ? 'font-thaana text-sm' : ''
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
                                  isDv ? 'font-thaana text-sm text-right' : ''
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
                    className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-bold transition ${
                      isMobileItemActive
                        ? 'bg-[var(--ridhali-nav-accent,#F37A48)] text-white font-extrabold shadow-sm'
                        : 'text-slate-300 hover:text-white hover:bg-slate-900'
                    } ${isDv ? 'font-thaana text-sm' : ''}`}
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
                  className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-bold transition ${
                    activeCategory === cat.slug
                      ? 'bg-[var(--ridhali-nav-accent,#F37A48)] text-white'
                      : 'text-slate-300 hover:text-white hover:bg-slate-900'
                  } ${isDv ? 'font-thaana text-sm' : ''}`}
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

  useEffect(() => {
    async function loadFooterMenu() {
      try {
        const [menuRes, settingsRes] = await Promise.all([
          fetch('/api/menus?location=FOOTER&publishedOnly=true', { cache: 'no-store' }),
          fetch('/api/settings?key=footer', { cache: 'no-store' }),
        ]);

        if (settingsRes.ok) {
          const sData = await settingsRes.json();
          if (sData.settings) {
            setFooterConfig(sData.settings);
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

  const contactEmail = footerConfig.email || 'info@ridhali.mv';
  const contactPhone = footerConfig.phone || '+960 9718619';
  const contactAddress = isDv
    ? footerConfig.addressDv || footerConfig.addressEn || ''
    : footerConfig.addressEn || footerConfig.addressDv || '';

  const footerLogo = footerConfig.logoUrl || '/ridhali-logo.png';
  const footerBrandTitle = isDv
    ? footerConfig.siteNameDv || 'ރިދަލި'
    : footerConfig.siteName || 'RIDHALI';
  const footerTagline = footerConfig.tagline || 'RIDHALI ONLINE MEDIA';

  const activeFooterSocials = [
    {
      id: 'facebook',
      label: 'Facebook',
      url: footerConfig.facebook || 'https://facebook.com',
      enabled: footerConfig.showFacebook !== 'false' && footerConfig.showFacebook !== false,
    },
    {
      id: 'telegram',
      label: 'Telegram',
      url: footerConfig.telegram || 'https://t.me',
      enabled: footerConfig.showTelegram !== 'false' && footerConfig.showTelegram !== false,
    },
    {
      id: 'twitter',
      label: 'X',
      url: footerConfig.twitter || 'https://x.com',
      enabled: footerConfig.showTwitter !== 'false' && footerConfig.showTwitter !== false,
    },
    {
      id: 'viber',
      label: 'Viber',
      url: footerConfig.viber || '',
      enabled: footerConfig.showViber === 'true' || footerConfig.showViber === true,
    },
    {
      id: 'instagram',
      label: 'Instagram',
      url: footerConfig.instagram || '',
      enabled: footerConfig.showInstagram === 'true' || footerConfig.showInstagram === true,
    },
    {
      id: 'youtube',
      label: 'YouTube',
      url: footerConfig.youtube || '',
      enabled: footerConfig.showYoutube === 'true' || footerConfig.showYoutube === true,
    },
  ].filter((s) => s.enabled && Boolean(s.url));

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
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400 pt-1">
                {activeFooterSocials.map((social, idx) => (
                  <React.Fragment key={social.id}>
                    {idx > 0 && <span>•</span>}
                    <a
                      href={social.url}
                      target="_blank"
                      rel="noreferrer"
                      className="hover:text-white transition"
                    >
                      {social.label}
                    </a>
                  </React.Fragment>
                ))}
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
