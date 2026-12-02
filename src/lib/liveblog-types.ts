export interface LiveblogUpdateItem {
  id: string;
  timestamp: string; // ISO string
  authorName: string;
  content: string;
  imageUrl?: string | null;
  embeddedPost?: {
    id: string;
    slug: string;
    title: string;
    excerpt?: string | null;
    coverImage?: string | null;
  } | null;
}

export interface LiveblogRecord {
  id: string;
  slug: string;
  title: string;
  language: 'en' | 'dv';
  summary: string;
  coverImage?: string | null;
  isLive: boolean;
  published: boolean;
  categoryId?: string | null;
  category?: { id: string; slug: string; nameEn: string; nameDv: string } | null;
  author: { id: string; name: string; nameDv?: string | null };
  updates: LiveblogUpdateItem[];
  updatesCount: number;
  views: number;
  createdAt: string;
  updatedAt: string;
  publishedAt?: string | null;
}

export function parseLiveblogUpdates(raw?: string | null): LiveblogUpdateItem[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed;
    if (Array.isArray(parsed?.updates)) return parsed.updates;
    return [];
  } catch {
    return [];
  }
}
