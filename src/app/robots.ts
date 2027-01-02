import { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://ridhali.mv';
  return {
    rules: [
      {
        userAgent: ['Twitterbot', 'facebookexternalhit'],
        allow: ['/', '/uploads/', '/article/'],
        disallow: ['/dashboard/', '/admin/', '/setup/', '/editor/', '/builder/'],
      },
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/dashboard/', '/admin/', '/api/', '/setup/', '/editor/', '/builder/'],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}

