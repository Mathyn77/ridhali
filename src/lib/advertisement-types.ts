export type AdPlacementKey =
  // Homepage fixed slots
  | 'home-page-featured-left'
  | 'home-page-below-latest'
  | 'home-page-top'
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
  // Article Pages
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
}

export interface AdSlotDefinition {
  key: string;
  name: string;
  group: 'Homepage' | 'Homepage Categories' | 'Category Top' | 'Category Left' | 'Article Pages';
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
    key: 'home-page-featured-left',
    labelEn: 'Home Page Featured Left',
    labelDv: 'ފުރަތަމަ ޞަފްޙާގެ ޚާއްޞަ ޚަބަރުގެ ވާތްފަރާތް',
    group: 'Homepage',
    desktopSize: '300 × 250 px',
    mobileSize: '320 × 100 px',
  },
  {
    key: 'home-page-below-latest',
    labelEn: 'Home Page Below Latest',
    labelDv: 'ފަހުގެ ޚަބަރުތަކުގެ ތިރީ ބެނަރ',
    group: 'Homepage',
    desktopSize: '728 × 90 px',
    mobileSize: '320 × 100 px',
  },
  {
    key: 'home-page-top',
    labelEn: 'Home Page Top',
    labelDv: 'ފުރަތަމަ ޞަފްޙާގެ މަތީ ބެނަރ',
    group: 'Homepage',
    desktopSize: '970 × 250 px',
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
 * Builds the complete ordered list of ad slots matching the Ads Manager design:
 * 1. Fixed homepage slots (home-page-featured-left, home-page-below-latest, home-page-top)
 * 2. homepage-category-<slug> for every category
 * 3. category-top-<slug> for every category
 * 4. category-left-<slug> for every category
 * 5. Article page slots
 */
export function buildAdSlots(categories: AdCategoryInput[]): AdSlotDefinition[] {
  const slots: AdSlotDefinition[] = [
    { key: 'home-page-featured-left', name: 'home-page-featured-left', group: 'Homepage' },
    { key: 'home-page-below-latest', name: 'home-page-below-latest', group: 'Homepage' },
    { key: 'home-page-top', name: 'home-page-top', group: 'Homepage' },
  ];

  const cleanCategories = categories.filter((c) => c && c.slug);

  for (const cat of cleanCategories) {
    const slug = cat.slug.toLowerCase().trim();
    const label = cat.nameEn || cat.nameDv || slug;
    slots.push({
      key: `homepage-category-${slug}`,
      name: `homepage-category-${slug}`,
      group: 'Homepage Categories',
      categorySlug: slug,
      categoryName: label,
    });
  }

  for (const cat of cleanCategories) {
    const slug = cat.slug.toLowerCase().trim();
    const label = cat.nameEn || cat.nameDv || slug;
    slots.push({
      key: `category-top-${slug}`,
      name: `category-top-${slug}`,
      group: 'Category Top',
      categorySlug: slug,
      categoryName: label,
    });
  }

  for (const cat of cleanCategories) {
    const slug = cat.slug.toLowerCase().trim();
    const label = cat.nameEn || cat.nameDv || slug;
    slots.push({
      key: `category-left-${slug}`,
      name: `category-left-${slug}`,
      group: 'Category Left',
      categorySlug: slug,
      categoryName: label,
    });
  }

  slots.push(
    { key: 'article-top', name: 'article-top', group: 'Article Pages' },
    { key: 'article-in-content', name: 'article-in-content', group: 'Article Pages' },
    { key: 'article-bottom', name: 'article-bottom', group: 'Article Pages' },
    { key: 'article-sidebar', name: 'article-sidebar', group: 'Article Pages' }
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
  'article content': 'article-in-content',
  'article_above_content': 'article-top',
  'article_within_content': 'article-in-content',
  'article_below_content': 'article-bottom',
  'article_sidebar': 'article-sidebar',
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
