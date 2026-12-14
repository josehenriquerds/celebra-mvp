import 'server-only'
import { prisma } from '@/lib/prisma'
import { type CatalogCategory, normalizeCity } from './categories'
import {
  isPlacesConfigured,
  PlacesApiError,
  searchPlacesText,
  type PlaceResult,
} from './google-places'
import type { CatalogPlaceStatus } from '@prisma/client'

export interface CatalogPartner {
  id: string
  slug: string
  companyName: string
  city: string
  state: string
  categories: string[]
  priceFromCents: number | null
  descriptionShort: string | null
  websiteUrl: string | null
  instagramHandle: string | null
  whatsappUrl: string | null
  phoneE164: string
  imageUrl: string | null
  alreadyAdded: boolean
  ratingAvg: number | null
  ratingCount: number
  /** Pedido de orçamento aberto deste evento para o parceiro (se houver) */
  quoteStatus: string | null
}

export interface CatalogPlaceItem extends PlaceResult {
  catalogStatus: CatalogPlaceStatus
  partnerSlug: string | null
  alreadyAdded: boolean
}

export interface CatalogSearchResult {
  configured: boolean
  category: { slug: string; label: string; vendorCategory: string }
  city: string
  partners: CatalogPartner[]
  places: CatalogPlaceItem[]
  nextPageToken: string | null
  placesError: string | null
}

export interface CatalogSearchInput {
  category: CatalogCategory
  city: string
  pageToken?: string | null
  /** Evento do anfitrião, para marcar o que já está na lista de fornecedores dele */
  eventId?: string
  /** Painel da plataforma: mostra também os descartados */
  includeDiscarded?: boolean
}

/** Parte da cidade antes do " - UF", usada para casar com os parceiros cadastrados. */
function cityName(city: string) {
  return (city.split(/\s+[-/]\s+/)[0] ?? '').trim()
}

async function findPartners(category: CatalogCategory, city: string, eventId?: string) {
  const name = cityName(city)
  const partners = await prisma.vendorPartner.findMany({
    where: {
      status: 'approved',
      categories: { hasSome: category.partnerCategories },
      ...(name ? { city: { contains: name, mode: 'insensitive' } } : {}),
    },
    orderBy: [{ ratingAvg: { sort: 'desc', nulls: 'last' } }, { profileScore: 'desc' }, { companyName: 'asc' }],
    take: 24,
    include: {
      media: { where: { type: { in: ['cover', 'logo'] } }, orderBy: { sortOrder: 'asc' }, take: 2 },
    },
  })

  const added = eventId
    ? new Set(
        (
          await prisma.vendor.findMany({
            where: { eventId, vendorPartnerId: { in: partners.map((partner) => partner.id) } },
            select: { vendorPartnerId: true },
          })
        ).map((vendor) => vendor.vendorPartnerId)
      )
    : new Set<string | null>()

  const quotes = eventId
    ? await prisma.quoteRequest.findMany({
        where: { eventId, vendorPartnerId: { in: partners.map((partner) => partner.id) }, status: { in: ['enviado', 'respondido', 'aceito'] } },
        select: { vendorPartnerId: true, status: true },
      })
    : []
  const quoteByPartner = new Map(quotes.map((quote) => [quote.vendorPartnerId, quote.status]))

  return partners.map<CatalogPartner>((partner) => {
    const cover = partner.media.find((media) => media.type === 'cover') ?? partner.media[0]
    return {
      id: partner.id,
      slug: partner.slug,
      companyName: partner.companyName,
      city: partner.city,
      state: partner.state,
      categories: partner.categories,
      priceFromCents: partner.priceFromCents,
      descriptionShort: partner.descriptionShort,
      websiteUrl: partner.websiteUrl,
      instagramHandle: partner.instagramHandle,
      whatsappUrl: partner.whatsappUrl,
      phoneE164: partner.phoneE164,
      imageUrl: cover?.url ?? null,
      alreadyAdded: added.has(partner.id),
      ratingAvg: partner.ratingAvg,
      ratingCount: partner.ratingCount,
      quoteStatus: quoteByPartner.get(partner.id) ?? null,
    }
  })
}

/**
 * Guarda só os place_id vistos (permitido pelos termos) para a curadoria comercial
 * e devolve o status de cada um.
 */
async function trackPlaces(places: PlaceResult[], category: CatalogCategory, city: string) {
  if (places.length === 0) return new Map<string, { status: CatalogPlaceStatus; partnerSlug: string | null }>()
  const ids = places.map((place) => place.placeId)
  const normalizedCity = normalizeCity(city)

  await prisma.catalogPlace.createMany({
    data: ids.map((googlePlaceId) => ({ googlePlaceId, category: category.slug, city: normalizedCity })),
    skipDuplicates: true,
  })
  await prisma.catalogPlace.updateMany({
    where: { googlePlaceId: { in: ids } },
    data: { lastSeenAt: new Date() },
  })

  const rows = await prisma.catalogPlace.findMany({
    where: { googlePlaceId: { in: ids } },
    select: { googlePlaceId: true, status: true, vendorPartner: { select: { slug: true, status: true } } },
  })
  return new Map(
    rows.map((row) => [
      row.googlePlaceId,
      {
        status: row.status,
        partnerSlug: row.vendorPartner?.status === 'approved' ? row.vendorPartner.slug : null,
      },
    ])
  )
}

export async function searchCatalog(input: CatalogSearchInput): Promise<CatalogSearchResult> {
  const { category, city, pageToken, eventId, includeDiscarded } = input
  const configured = isPlacesConfigured()

  // Parceiros (dados próprios) só na primeira página
  const partners = pageToken ? [] : await findPartners(category, city, eventId)

  let places: CatalogPlaceItem[] = []
  let nextPageToken: string | null = null
  let placesError: string | null = null

  if (configured && city.trim()) {
    try {
      const page = await searchPlacesText({ query: category.query, city, pageToken })
      nextPageToken = page.nextPageToken
      const tracked = await trackPlaces(page.places, category, city)

      const addedIds = eventId
        ? new Set(
            (
              await prisma.vendor.findMany({
                where: { eventId, googlePlaceId: { in: page.places.map((place) => place.placeId) } },
                select: { googlePlaceId: true },
              })
            ).map((vendor) => vendor.googlePlaceId)
          )
        : new Set<string | null>()

      places = page.places
        .map((place) => ({
          ...place,
          catalogStatus: tracked.get(place.placeId)?.status ?? 'lead',
          partnerSlug: tracked.get(place.placeId)?.partnerSlug ?? null,
          alreadyAdded: addedIds.has(place.placeId),
        }))
        .filter((place) => includeDiscarded || place.catalogStatus !== 'descartado')
    } catch (error) {
      if (error instanceof PlacesApiError) {
        console.error('Google Places error', error.status, error.message)
        placesError =
          error.status === 429
            ? 'Limite de buscas do Google atingido. Tente de novo em instantes.'
            : 'Não foi possível consultar o Google agora.'
      } else {
        throw error
      }
    }
  }

  return {
    configured,
    category: { slug: category.slug, label: category.label, vendorCategory: category.vendorCategory },
    city,
    partners,
    places,
    nextPageToken,
    placesError,
  }
}
