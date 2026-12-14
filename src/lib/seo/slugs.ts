import { vendorCategories } from '@/lib/validations/vendor'

export function slugify(value: string) {
  return value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

/** "Vitória", "ES" -> "vitoria-es" */
export function citySlug(city: string, state: string) {
  return slugify(`${city} ${state}`)
}

export const CATEGORY_SLUGS: Array<{ slug: string; category: string }> = vendorCategories.map((category) => ({
  slug: slugify(category),
  category,
}))

export function categoryFromSlug(slug: string) {
  return CATEGORY_SLUGS.find((item) => item.slug === slug)?.category
}

export function categorySlug(category: string) {
  return slugify(category)
}

export function siteUrl() {
  return (process.env.NEXT_PUBLIC_APP_URL || process.env.NEXTAUTH_URL || 'http://localhost:3000').replace(/\/$/, '')
}
