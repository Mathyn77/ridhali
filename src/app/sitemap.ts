import { MetadataRoute } from 'next';
import { prisma } from '@/lib/prisma';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3636';

  let posts: Array<{ slug: string; slugDv: string | null; updatedAt: Date }> = [];
  try {
    posts = await prisma.post.findMany({
      where: {
        OR: [{ statusEn: 'PUBLISHED' }, { statusDv: 'PUBLISHED' }, { status: 'PUBLISHED' }],
      },
      select: { slug: true, slugDv: true, updatedAt: true },
    });
  } catch {
    posts = [];
  }

  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: baseUrl,
      lastModified: new Date(),
      changeFrequency: 'daily',
      priority: 1.0,
      alternates: {
        languages: {
          en: `${baseUrl}/?lang=en`,
          dv: `${baseUrl}/?lang=dv`,
        },
      },
    },
  ];

  const postRoutes: MetadataRoute.Sitemap = posts.map((p) => ({
    url: `${baseUrl}/article/${p.slug}`,
    lastModified: p.updatedAt,
    changeFrequency: 'weekly',
    priority: 0.8,
    alternates: {
      languages: {
        en: `${baseUrl}/article/${p.slug}`,
        dv: `${baseUrl}/article/${p.slugDv || p.slug}`,
        'x-default': `${baseUrl}/article/${p.slug}`,
      },
    },
  }));

  return [...staticRoutes, ...postRoutes];
}

