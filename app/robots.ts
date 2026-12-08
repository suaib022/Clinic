import type { MetadataRoute } from 'next';
import { siteUrl } from '@/lib/site/url';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      // Trailing slashes matter: "/doctor" alone would also block the public "/doctors".
      disallow: ['/admin/', '/doctor/', '/compounder/', '/patient/', '/lab/', '/api/', '/account', '/notifications', '/appointment/'],
    },
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
