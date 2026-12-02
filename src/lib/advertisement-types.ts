export type AdPlacementKey =
  // Homepage fixed slots (Dhuvas-style layout)
  | 'home-page-top'
  | 'home-page-featured-left'
  | 'home-page-below-latest'
  // Legacy homepage keys (mapped automatically)
  | 'homepage_top'
  | 'homepage_below_featured'
  | 'homepage_between_sections'
  | 'homepage_sidebar'
  | 'homepage_above_footer'
  // Category Pages
  | 'category_top'
  | 'category_sidebar'
  | 'category_between_articles'
  // News Article View (applies to all news articles)
  | 'news-view-below-image'
  | 'news-view-before-comments'
  | 'liveblog-sidebar'
  // Legacy article keys (mapped automatically)
  | 'article-top'
  | 'article-in-content'
  | 'article-bottom'
  | 'article-sidebar'
  | 'article_above_content'
  | 'article_within_content'
  | 'article_below_content'
  | 'article_sidebar';

export type AdStatus = 'Active' | 'Paused' | 'Scheduled' | 'Expired';

export interface AdSlotThirdPartyConfig {
  enabled: boolean;
  code: string;
  slotActive?: boolean; // Controls whether this ad slot is shown on the public website (default: true)
}

export interface AdSlotDefinition {
  key: string;
  name: string;
  description: string;
  group:
    | 'Homepage'
    | 'Homepage Categories'
    | 'Category Top'
    | 'Category Side'
    | 'Category Below Latest'
    | 'Live Blog'
    | 'News View';
  categorySlug?: string;
  categoryName?: string;
}

export interface AdCategoryInput {
  id: string;
  slug: string;
  nameEn: string;
  nameDv?: string | null;
}

export interface AdvertisementRecord {
  id: string;
  title: string;
  advertiser?: string;
  description?: string;
  desktopImageUrl: string;
  mobileImageUrl?: string;
  imageUrl: string; // fallback / alias for desktopImageUrl
  destinationUrl: string;
  position: AdPlacementKey | string;
  status: AdStatus;
  startDate?: string; // YYYY-MM-DD
  endDate?: string;   // YYYY-MM-DD
  enableScheduling?: boolean;
  priority?: number; // 1 to 10 (default 5, higher is prioritized)
  displayOrder?: number; // order index within placement
  targetBlank?: boolean;
  impressions: number;
  clicks: number;
  createdAt: string;
  updatedAt: string;
}

export interface PlacementMeta {
  key: AdPlacementKey;
  labelEn: string;
  labelDv: string;
  group: 'Homepage' | 'Category Pages' | 'Article Pages';
  desktopSize: string;
  mobileSize: string;
}

export const PLACEMENT_DEFINITIONS: PlacementMeta[] = [
  {
    key: 'home-page-top',
    labelEn: 'Home Page Top (Full-Width Banner)',
    labelDv: 'ފުރަތަމަ ޞަފްޙާގެ މަތީ ބެނަރ',
    group: 'Homepage',
    desktopSize: '1200 × 200 px',
    mobileSize: '320 × 100 px',
  },
  {
    key: 'home-page-featured-left',
    labelEn: 'Home Page Featured Side Block (Replaces Side News When Active)',
    labelDv: 'ފުރަތަމަ ޞަފްޙާގެ ޚާއްޞަ ޚަބަރުގެ އަރިމަތި',
    group: 'Homepage',
    desktopSize: '320 × 480 px',
    mobileSize: '320 × 250 px',
  },
  {
    key: 'home-page-below-latest',
    labelEn: 'Home Page Below Latest / Most Preferred (Full-Width Banner)',
    labelDv: 'ފަހުގެ ޚަބަރުތަކުގެ ތިރީ ބެނަރ',
    group: 'Homepage',
    desktopSize: '1200 × 200 px',
    mobileSize: '320 × 100 px',
  },
  {
    key: 'article-top',
    labelEn: 'Article Top Banner',
    labelDv: 'ލިޔުމުގެ މަތީ ބެނަރ',
    group: 'Article Pages',
    desktopSize: '728 × 90 px',
    mobileSize: '320 × 100 px',
  },
  {
    key: 'article-in-content',
    labelEn: 'Article Within Content',
    labelDv: 'ލިޔުމުގެ މެދުތެރޭ ބެނަރ',
    group: 'Article Pages',
    desktopSize: '728 × 90 px',
    mobileSize: '320 × 100 px',
  },
  {
    key: 'article-bottom',
    labelEn: 'Article Below Content',
    labelDv: 'ލިޔުމުގެ ތިރީ ބެނަރ',
    group: 'Article Pages',
    desktopSize: '728 × 90 px',
    mobileSize: '320 × 100 px',
  },
  {
    key: 'article-sidebar',
    labelEn: 'Article Sidebar Banner',
    labelDv: 'ލިޔުމުގެ އަރިމަތީ ބެނަރ',
    group: 'Article Pages',
    desktopSize: '300 × 250 px',
    mobileSize: '320 × 100 px',
  },
];

/**
 * Builds a clean, readable slot identifier from the category's Name (`nameEn`)
 * instead of ugly auto-generated `cat-179...` slugs or Display Name (`nameDv`).
 */
export function getCategoryAdKey(cat: { nameEn?: string | null; slug?: string | null }): string {
  const rawName = (cat.nameEn || '').trim();
  if (rawName) {
    const cleaned = rawName
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s-]+/gu, '')
      .trim()
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-');
    if (cleaned) return cleaned;
  }
  return (cat.slug || '').toLowerCase().trim();
}

/**
 * Returns all dynamic slot keys associated with a specific category.
 */
export function getCategorySlotKeys(
  slugOrCat: string | { nameEn?: string | null; slug?: string | null }
): string[] {
  const key =
    typeof slugOrCat === 'string'
      ? slugOrCat.toLowerCase().trim()
      : getCategoryAdKey(slugOrCat);
  return [
    `homepage-category-${key}`,
    `category-top-${key}`,
    `category-left-${key}`,
    `category-below-latest-${key}`,
  ];
}

/**
 * Builds the complete ordered list of ad slots matching the Dhuvas-style layout:
 * 1. Fixed Homepage slots:
 *    - home-page-top (Top full-width banner)
 *    - home-page-featured-left (Hero side block — optional ad, otherwise shows latest news)
 *    - home-page-below-latest (Full-width banner below Latest / Most Preferred)
 * 2. homepage-category-<slug> for every active category (first to last)
 * 3. Category Page slots mirroring the front page for every active category:
 *    - category-top-<slug> (Top full-width banner)
 *    - category-left-<slug> (Hero side block — optional ad, otherwise shows latest news)
 *    - category-below-latest-<slug> (Full-width banner below Latest / Most Preferred)
 * 4. Article page slots
 */
export function buildAdSlots(categories: AdCategoryInput[]): AdSlotDefinition[] {
  const slots: AdSlotDefinition[] = [
    {
      key: 'home-page-top',
      name: 'home-page-top',
      description: 'Full-width banner at top of Homepage',
      group: 'Homepage',
    },
    {
      key: 'home-page-featured-left',
      name: 'home-page-featured-left',
      description: 'Hero side block on Homepage (shows latest news when empty)',
      group: 'Homepage',
    },
    {
      key: 'home-page-below-latest',
      name: 'home-page-below-latest',
      description: 'Full-width banner below Latest / Most Preferred on Homepage',
      group: 'Homepage',
    },
  ];

  const cleanCategories = categories.filter((c) => c && (c.nameEn || c.slug));

  for (const cat of cleanCategories) {
    const adKey = getCategoryAdKey(cat);
    const label = (cat.nameEn || cat.slug || adKey).trim();
    slots.push({
      key: `homepage-category-${adKey}`,
      name: `homepage-category-${adKey}`,
      description: `Full-width banner above ${label} section on Homepage`,
      group: 'Homepage Categories',
      categorySlug: adKey,
      categoryName: label,
    });
  }

  for (const cat of cleanCategories) {
    const adKey = getCategoryAdKey(cat);
    const label = (cat.nameEn || cat.slug || adKey).trim();
    slots.push({
      key: `category-top-${adKey}`,
      name: `category-top-${adKey}`,
      description: `Full-width top banner on ${label} page`,
      group: 'Category Top',
      categorySlug: adKey,
      categoryName: label,
    });
  }

  for (const cat of cleanCategories) {
    const adKey = getCategoryAdKey(cat);
    const label = (cat.nameEn || cat.slug || adKey).trim();
    slots.push({
      key: `category-left-${adKey}`,
      name: `category-left-${adKey}`,
      description: `Tall side ad (2 rows) in ${label} news grid (shows 4 columns when empty/disabled)`,
      group: 'Category Side',
      categorySlug: adKey,
      categoryName: label,
    });
  }

  for (const cat of cleanCategories) {
    const adKey = getCategoryAdKey(cat);
    const label = (cat.nameEn || cat.slug || adKey).trim();
    slots.push({
      key: `category-below-latest-${adKey}`,
      name: `category-below-latest-${adKey}`,
      description: `Full-width banner below top 4 news on ${label} page`,
      group: 'Category Below Latest',
      categorySlug: adKey,
      categoryName: label,
    });
  }

  slots.push(
    {
      key: 'news-view-below-image',
      name: 'news-view-below-image',
      description: 'Full-width banner below featured image on all News Article pages',
      group: 'News View',
    },
    {
      key: 'news-view-before-comments',
      name: 'news-view-before-comments',
      description: 'Full-width banner above Comments section on all News Article pages',
      group: 'News View',
    },
    {
      key: 'liveblog-sidebar',
      name: 'liveblog-sidebar',
      description: 'Sidebar ad space on Live Blog pages',
      group: 'Live Blog',
    }
  );

  return slots;
}

const ALIAS_MAP: Record<string, string> = {
  // Legacy string & underscore mappings to canonical slot names
  'top banner': 'home-page-top',
  'homepage_top': 'home-page-top',
  'homepage banner': 'home-page-below-latest',
  'homepage_below_featured': 'home-page-below-latest',
  'sidebar': 'home-page-featured-left',
  'homepage_sidebar': 'home-page-featured-left',
  'footer': 'homepage_above_footer',
  'article content': 'news-view-below-image',
  'article-top': 'news-view-below-image',
  'article_above_content': 'news-view-below-image',
  'article_within_content': 'news-view-below-image',
  'article-bottom': 'news-view-before-comments',
  'article_below_content': 'news-view-before-comments',
  'article-sidebar': 'news-view-before-comments',
  'article_sidebar': 'news-view-before-comments',
};

export function normalizePlacement(pos: string): string {
  if (!pos) return 'home-page-top';
  const clean = pos.toLowerCase().trim();
  if (ALIAS_MAP[clean]) {
    return ALIAS_MAP[clean];
  }
  return clean;
}

/**
 * Computes dynamic status:
 * - If user explicitly paused / inactivated it -> Paused
 * - If scheduled with future startDate -> Scheduled
 * - If scheduled with past endDate -> Expired
 * - Otherwise -> Active
 */
export function computeAdStatus(ad: Partial<AdvertisementRecord>): AdStatus {
  if (ad.status === 'Paused' || (ad.status as string) === 'Inactive') {
    return 'Paused';
  }

  const today = new Date().toISOString().split('T')[0];
  const startDate = ad.startDate?.trim();
  const endDate = ad.endDate?.trim();

  if (ad.enableScheduling || startDate || endDate) {
    if (startDate && startDate > today) {
      return 'Scheduled';
    }
    if (endDate && endDate < today) {
      return 'Expired';
    }
  }

  return 'Active';
}

export function isAdActiveForPublic(ad: AdvertisementRecord, targetPlacement: string): boolean {
  const normAdPos = normalizePlacement(ad.position);
  const normTarget = normalizePlacement(targetPlacement);

  if (normAdPos !== normTarget && ad.position !== targetPlacement) {
    return false;
  }

  const computedStatus = computeAdStatus(ad);
  return computedStatus === 'Active';
}
