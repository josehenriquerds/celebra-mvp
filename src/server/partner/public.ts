import 'server-only'
import { prisma } from '@/lib/prisma'
import { citySlug } from '@/lib/seo/slugs'
import { formatPrice } from '@/lib/vendor-utils'

/** Dados públicos de um parceiro aprovado (perfil /p/:slug e API pública). */
export async function getPublicPartner(slug: string) {
  const vendor = await prisma.vendorPartner.findUnique({
    where: { slug },
    include: {
      media: { orderBy: { sortOrder: 'asc' } },
      reviews: { where: { hidden: false }, orderBy: { createdAt: 'desc' }, take: 20 },
    },
  })
  if (!vendor || vendor.status !== 'approved') return null

  return {
    id: vendor.id,
    slug: vendor.slug,
    companyName: vendor.companyName,
    city: vendor.city,
    state: vendor.state,
    cityLabel: `${vendor.city}, ${vendor.state}`,
    citySlug: citySlug(vendor.city, vendor.state),
    categories: vendor.categories,
    priceFromCents: vendor.priceFromCents,
    priceFrom: formatPrice(vendor.priceFromCents),
    cover: vendor.media.find((m) => m.type === 'cover')?.url ?? null,
    logo: vendor.media.find((m) => m.type === 'logo')?.url ?? null,
    gallery: vendor.media
      .filter((m) => m.type === 'gallery')
      .map((m) => ({ url: m.url, alt: m.alt, width: m.width, height: m.height })),
    about: vendor.descriptionLong || vendor.descriptionShort,
    shortDescription: vendor.descriptionShort,
    whatsappUrl: vendor.whatsappUrl,
    instagram: vendor.instagramHandle ? `https://instagram.com/${vendor.instagramHandle}` : null,
    website: vendor.websiteUrl,
    avgRating: vendor.ratingAvg ?? 0,
    reviewCount: vendor.ratingCount,
    profileScore: vendor.profileScore,
    reviews: vendor.reviews.map((review) => ({
      id: review.id,
      rating: review.rating,
      comment: review.comment,
      authorName: review.authorName ?? 'Anfitrião',
      verified: Boolean(review.hostId && review.eventId),
      vendorReply: review.vendorReply,
      createdAt: review.createdAt.toISOString(),
    })),
  }
}

export type PublicPartner = NonNullable<Awaited<ReturnType<typeof getPublicPartner>>>
