import type { Metadata } from 'next';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'https://ridhali.mv').replace(/\/$/, '');

function cleanText(raw?: string | null): string {
  return (raw || '')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const decodedSlug = decodeURIComponent(slug || '');

  try {
    const post = await prisma.post.findFirst({
      where: {
        OR: [{ slug: decodedSlug }, { slug }],
      },
      select: {
        slug: true,
        type: true,
        titleDv: true,
        titleEn: true,
        excerptDv: true,
        excerptEn: true,
        metaDescDv: true,
        metaDescEn: true,
        coverImage: true,
        publishedAt: true,
        updatedAt: true,
      },
    });

    if (!post) {
      return {
        openGraph: { images: [] },
        twitter: { images: [] },
      };
    }

    const title = (post.titleDv || post.titleEn || 'ރިދަލި').trim();
    const description =
      cleanText(post.excerptDv || post.metaDescDv || post.excerptEn || post.metaDescEn).slice(0, 200) ||
      title;
    const articleUrl = `${siteUrl}/article/${encodeURIComponent(post.slug)}`;

    const rawCover = (post.coverImage || '').trim();
    const hasNewsImage =
      Boolean(rawCover) && !rawCover.toLowerCase().includes('ridhali-logo');
    const absoluteImageUrl = hasNewsImage
      ? /^https?:\/\//i.test(rawCover)
        ? rawCover
        : `${siteUrl}${rawCover.startsWith('/') ? '' : '/'}${rawCover}`
      : null;

    return {
      title,
      description,
      alternates: {
        canonical: articleUrl,
      },
      openGraph: {
        type: post.type === 'PAGE' ? 'website' : 'article',
        url: articleUrl,
        title,
        description,
        siteName: 'Ridhali',
        publishedTime: post.publishedAt ? post.publishedAt.toISOString() : undefined,
        modifiedTime: post.updatedAt ? post.updatedAt.toISOString() : undefined,
        // Use only the article's own image; if there is none, pass [] so root logo is NOT used
        images: absoluteImageUrl
          ? [{ url: absoluteImageUrl, width: 1200, height: 630, alt: title }]
          : [],
      },
      twitter: {
        card: absoluteImageUrl ? 'summary_large_image' : 'summary',
        title,
        description,
        images: absoluteImageUrl ? [{ url: absoluteImageUrl, alt: title }] : [],
      },
    };
  } catch {
    return {
      openGraph: { images: [] },
      twitter: { images: [] },
    };
  }
}

export default function ArticleSlugLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
