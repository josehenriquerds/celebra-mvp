import { siteUrl } from '@/lib/seo/slugs'
import type { MetadataRoute } from 'next'

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: ['/', '/fornecedores', '/p/', '/partners/apply'],
      disallow: ['/api/', '/events/', '/dashboard', '/cerimonial', '/parceiro', '/guest/', '/login', '/equipe/'],
    },
    sitemap: `${siteUrl()}/sitemap.xml`,
  }
}
