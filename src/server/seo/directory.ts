import 'server-only'
import { prisma } from '@/lib/prisma'
import { categorySlug, citySlug } from '@/lib/seo/slugs'
import type { Prisma } from '@prisma/client'

/**
 * Diretório público de fornecedores para SEO local.
 * Usa só dados próprios dos parceiros aprovados (nunca conteúdo do Google Places,
 * que os termos do Google não permitem republicar/armazenar).
 */

const partnerSelect = {
  id: true,
  slug: true,
  companyName: true,
  city: true,
  state: true,
  categories: true,
  priceFromCents: true,
  descriptionShort: true,
  ratingAvg: true,
  ratingCount: true,
  profileScore: true,
  media: { where: { type: { in: ['cover', 'logo'] } }, select: { type: true, url: true }, take: 2 },
} satisfies Prisma.VendorPartnerSelect

export type DirectoryPartner = {
  id: string
  slug: string
  companyName: string
  city: string
  state: string
  categories: string[]
  priceFromCents: number | null
  descriptionShort: string | null
  ratingAvg: number | null
  ratingCount: number
  imageUrl: string | null
}

function toDirectoryPartner(partner: {
  id: string
  slug: string
  companyName: string
  city: string
  state: string
  categories: string[]
  priceFromCents: number | null
  descriptionShort: string | null
  ratingAvg: number | null
  ratingCount: number
  media: Array<{ type: string; url: string }>
}): DirectoryPartner {
  const cover = partner.media.find((m) => m.type === 'cover') ?? partner.media[0]
  return {
    id: partner.id,
    slug: partner.slug,
    companyName: partner.companyName,
    city: partner.city,
    state: partner.state,
    categories: partner.categories,
    priceFromCents: partner.priceFromCents,
    descriptionShort: partner.descriptionShort,
    ratingAvg: partner.ratingAvg,
    ratingCount: partner.ratingCount,
    imageUrl: cover?.url ?? null,
  }
}

export function sortPartners(partners: DirectoryPartner[]) {
  return [...partners].sort(
    (a, b) =>
      (b.ratingAvg ?? 0) - (a.ratingAvg ?? 0) ||
      b.ratingCount - a.ratingCount ||
      a.companyName.localeCompare(b.companyName, 'pt-BR')
  )
}

export interface DirectoryCity {
  slug: string
  city: string
  state: string
  count: number
  categories: Array<{ category: string; slug: string; count: number }>
}

/** Agrupa parceiros por cidade (pelo slug, para juntar grafias com/sem acento). */
export function groupByCity(partners: Array<Pick<DirectoryPartner, 'city' | 'state' | 'categories'>>): DirectoryCity[] {
  const map = new Map<string, DirectoryCity>()
  for (const partner of partners) {
    const slug = citySlug(partner.city, partner.state)
    const entry = map.get(slug) ?? { slug, city: partner.city, state: partner.state, count: 0, categories: [] }
    entry.count += 1
    for (const category of partner.categories) {
      const found = entry.categories.find((item) => item.category === category)
      if (found) found.count += 1
      else entry.categories.push({ category, slug: categorySlug(category), count: 1 })
    }
    map.set(slug, entry)
  }
  return [...map.values()]
    .map((city) => ({ ...city, categories: city.categories.sort((a, b) => b.count - a.count) }))
    .sort((a, b) => b.count - a.count || a.city.localeCompare(b.city, 'pt-BR'))
}

export async function listDirectoryCities() {
  const partners = await prisma.vendorPartner.findMany({
    where: { status: 'approved' },
    select: { city: true, state: true, categories: true },
  })
  return groupByCity(partners)
}

/** Parceiros aprovados de uma cidade (slug "vitoria-es"). */
export async function getCityPartners(slug: string) {
  const state = slug.slice(-2).toUpperCase()
  if (!/^[A-Z]{2}$/.test(state)) return null
  const partners = await prisma.vendorPartner.findMany({
    where: { status: 'approved', state },
    select: partnerSelect,
  })
  const inCity = partners.filter((partner) => citySlug(partner.city, partner.state) === slug).map(toDirectoryPartner)
  if (inCity.length === 0) return null
  const [city] = groupByCity(inCity)
  return { city: city!, partners: sortPartners(inCity) }
}

export async function listApprovedPartnerSlugs() {
  return prisma.vendorPartner.findMany({
    where: { status: 'approved' },
    select: { slug: true, updatedAt: true },
  })
}
