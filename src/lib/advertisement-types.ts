export type AdPlacementKey =
  // Homepage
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
  | 'article_above_content'
  | 'article_within_content'
  | 'article_below_content'
  | 'article_sidebar';

export type AdStatus = 'Active' | 'Paused' | 'Scheduled' | 'Expired';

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
  // Homepage
  {
    key: 'homepage_top',
    labelEn: 'Homepage Top Banner (Below Main Navigation)',
    labelDv: 'ފުރަތަމަ ޞަފްޙާގެ މަތީ ބެނަރ',
    group: 'Homepage',
    desktopSize: '970 × 250 px',
    mobileSize: '320 × 100 px',
  },
  {
    key: 'homepage_below_featured',
    labelEn: 'Homepage Below Featured News',
    labelDv: 'ޚާއްޞަ ޚަބަރުތަކުގެ ތިރީ ބެނަރ',
    group: 'Homepage',
    desktopSize: '728 × 90 px',
    mobileSize: '320 × 100 px',
  },
  {
    key: 'homepage_between_sections',
    labelEn: 'Homepage Between News Sections',
    labelDv: 'ޚަބަރު ބައިތަކުގެ ދެމެދު ބެނަރ',
    group: 'Homepage',
    desktopSize: '970 × 150 px',
    mobileSize: '320 × 100 px',
  },
  {
    key: 'homepage_sidebar',
    labelEn: 'Homepage Sidebar Banner',
    labelDv: 'ފުރަތަމަ ޞަފްޙާގެ އަރިމަތީ ބެނަރ',
    group: 'Homepage',
    desktopSize: '300 × 250 px',
    mobileSize: '320 × 100 px',
  },
  {
    key: 'homepage_above_footer',
    labelEn: 'Homepage Above Footer',
    labelDv: 'ފުޓަރގެ މަތީ ބެނަރ',
    group: 'Homepage',
    desktopSize: '970 × 150 px',
    mobileSize: '320 × 100 px',
  },

  // Category Pages
  {
    key: 'category_top',
    labelEn: 'Category Page Top Banner',
    labelDv: 'ކެޓަގަރީ ޞަފްޙާގެ މަތީ ބެނަރ',
    group: 'Category Pages',
    desktopSize: '970 × 250 px',
    mobileSize: '320 × 100 px',
  },
  {
    key: 'category_sidebar',
    labelEn: 'Category Page Sidebar Banner',
    labelDv: 'ކެޓަގަރީ ޞަފްޙާގެ އަރިމަތީ ބެނަރ',
    group: 'Category Pages',
    desktopSize: '300 × 250 px',
    mobileSize: '320 × 100 px',
  },
  {
    key: 'category_between_articles',
    labelEn: 'Category Between Article Listings',
    labelDv: 'ކެޓަގަރީ ލިޔުންތަކުގެ ދެމެދު ބެނަރ',
    group: 'Category Pages',
    desktopSize: '728 × 90 px',
    mobileSize: '320 × 100 px',
  },

  // Article Pages
  {
    key: 'article_above_content',
    labelEn: 'Article Above Content',
    labelDv: 'ލިޔުމުގެ މަތީ ބެނަރ',
    group: 'Article Pages',
    desktopSize: '728 × 90 px',
    mobileSize: '320 × 100 px',
  },
  {
    key: 'article_within_content',
    labelEn: 'Article Within Content',
    labelDv: 'ލިޔުމުގެ މެދުތެރޭ ބެނަރ',
    group: 'Article Pages',
    desktopSize: '728 × 90 px',
    mobileSize: '320 × 100 px',
  },
  {
    key: 'article_below_content',
    labelEn: 'Article Below Content',
    labelDv: 'ލިޔުމުގެ ތިރީ ބެނަރ',
    group: 'Article Pages',
    desktopSize: '728 × 90 px',
    mobileSize: '320 × 100 px',
  },
  {
    key: 'article_sidebar',
    labelEn: 'Article Sidebar Banner',
    labelDv: 'ލިޔުމުގެ އަރިމަތީ ބެނަރ',
    group: 'Article Pages',
    desktopSize: '300 × 250 px',
    mobileSize: '320 × 100 px',
  },
];

const ALIAS_MAP: Record<string, AdPlacementKey> = {
  // Legacy string mappings
  'top banner': 'homepage_top',
  'homepage banner': 'homepage_below_featured',
  'sidebar': 'homepage_sidebar',
  'footer': 'homepage_above_footer',
  'article content': 'article_within_content',
};

export function normalizePlacement(pos: string): AdPlacementKey | string {
  if (!pos) return 'homepage_top';
  const clean = pos.toLowerCase().trim();
  if (ALIAS_MAP[clean]) {
    return ALIAS_MAP[clean];
  }
  return pos;
}

/**
 * Computes dynamic status:
 * - If user explicitly paused / inactivated it -> Paused
 * - If scheduled with future startDate -> Scheduled
 * - If scheduled with past endDate -> Expired
 * - Otherwise -> Active
 */
export function computeAdStatus(ad: Partial<AdvertisementRecord>): AdStatus {
  // Respect explicit pause / inactivation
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
