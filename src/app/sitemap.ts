import { siteUrl } from '@/lib/seo/slugs'
import { listApprovedPartnerSlugs, listDirectoryCities } from '@/server/seo/directory'
import type { MetadataRoute } from 'next'

export const revalidate = 3600

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl()
  const staticPages = ['', '/fornecedores', '/partners/apply', '/privacidade', '/termos'].map((path) => ({
    url: `${base}${path}`,
    changeFrequency: 'weekly' as const,
    priority: path === '' ? 1 : 0.6,
  }))

  try {
    const [cities, partners] = await Promise.all([listDirectoryCities(), listApprovedPartnerSlugs()])
    return [
      ...staticPages,
      ...cities.flatMap((city) => [
        { url: `${base}/fornecedores/${city.slug}`, changeFrequency: 'weekly' as const, priority: 0.8 },
        ...city.categories.map((category) => ({
          url: `${base}/fornecedores/${city.slug}/${category.slug}`,
          changeFrequency: 'weekly' as const,
          priority: 0.7,
        })),
      ]),
      ...partners.map((partner) => ({
        url: `${base}/p/${partner.slug}`,
        lastModified: partner.updatedAt,
        changeFrequency: 'monthly' as const,
        priority: 0.6,
      })),
    ]
  } catch (error) {
    console.error('sitemap: banco indisponível', error)
    return staticPages
  }
}
