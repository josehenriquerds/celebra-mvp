import 'server-only'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { vendorCategories } from '@/lib/validations/vendor'
import { calculateProfileScore, generateWhatsAppUrl, normalizeInstagramHandle } from '@/lib/vendor-utils'

export const partnerProfileSchema = z.object({
  contactName: z.string().trim().min(3).max(120).optional(),
  descriptionShort: z.string().trim().max(280).nullable().optional(),
  descriptionLong: z.string().trim().max(5000).nullable().optional(),
  priceFromCents: z.number().int().min(0).max(1_000_000_00).nullable().optional(),
  categories: z.array(z.enum(vendorCategories)).min(1).max(6).optional(),
  city: z.string().trim().min(2).max(80).optional(),
  state: z.string().trim().length(2).optional(),
  serviceRadiusKm: z.number().int().min(0).max(2000).nullable().optional(),
  instagramHandle: z.string().trim().max(80).nullable().optional(),
  websiteUrl: z.string().trim().url().max(300).nullable().optional().or(z.literal('')),
  whatsappUrl: z.string().trim().url().max(300).nullable().optional().or(z.literal('')),
})

export type PartnerProfileInput = z.infer<typeof partnerProfileSchema>

export async function loadPartnerProfile(partnerId: string) {
  const partner = await prisma.vendorPartner.findUnique({
    where: { id: partnerId },
    include: { media: { orderBy: [{ type: 'asc' }, { sortOrder: 'asc' }] } },
  })
  if (!partner) return null
  const [pendingQuotes, totalQuotes] = await Promise.all([
    prisma.quoteRequest.count({ where: { vendorPartnerId: partnerId, status: 'enviado' } }),
    prisma.quoteRequest.count({ where: { vendorPartnerId: partnerId } }),
  ])
  return {
    id: partner.id,
    slug: partner.slug,
    companyName: partner.companyName,
    contactName: partner.contactName,
    email: partner.email,
    phoneE164: partner.phoneE164,
    status: partner.status,
    city: partner.city,
    state: partner.state,
    serviceRadiusKm: partner.serviceRadiusKm,
    categories: partner.categories,
    priceFromCents: partner.priceFromCents,
    descriptionShort: partner.descriptionShort,
    descriptionLong: partner.descriptionLong,
    instagramHandle: partner.instagramHandle,
    websiteUrl: partner.websiteUrl,
    whatsappUrl: partner.whatsappUrl,
    profileScore: partner.profileScore,
    ratingAvg: partner.ratingAvg,
    ratingCount: partner.ratingCount,
    media: partner.media.map((m) => ({ id: m.id, type: m.type, url: m.url, alt: m.alt })),
    stats: { pendingQuotes, totalQuotes },
  }
}

export async function updatePartnerProfile(partnerId: string, input: PartnerProfileInput) {
  const current = await prisma.vendorPartner.findUniqueOrThrow({ where: { id: partnerId }, include: { media: true } })
  const data = {
    ...(input.contactName !== undefined ? { contactName: input.contactName } : {}),
    ...(input.descriptionShort !== undefined ? { descriptionShort: input.descriptionShort || null } : {}),
    ...(input.descriptionLong !== undefined ? { descriptionLong: input.descriptionLong || null } : {}),
    ...(input.priceFromCents !== undefined ? { priceFromCents: input.priceFromCents } : {}),
    ...(input.categories !== undefined ? { categories: input.categories } : {}),
    ...(input.city !== undefined ? { city: input.city } : {}),
    ...(input.state !== undefined ? { state: input.state.toUpperCase() } : {}),
    ...(input.serviceRadiusKm !== undefined ? { serviceRadiusKm: input.serviceRadiusKm } : {}),
    ...(input.instagramHandle !== undefined
      ? { instagramHandle: normalizeInstagramHandle(input.instagramHandle ?? undefined) ?? null }
      : {}),
    ...(input.websiteUrl !== undefined ? { websiteUrl: input.websiteUrl || null } : {}),
    ...(input.whatsappUrl !== undefined
      ? { whatsappUrl: input.whatsappUrl || generateWhatsAppUrl(current.phoneE164) }
      : {}),
  }
  const merged = { ...current, ...data }
  const profileScore = calculateProfileScore({ ...merged, media: current.media })
  await prisma.vendorPartner.update({ where: { id: partnerId }, data: { ...data, profileScore } })
  await prisma.vendorStatusLog.create({
    data: { vendorId: partnerId, action: 'updated', actorUserId: null, reason: 'Perfil editado pelo fornecedor' },
  })
}

export async function refreshProfileScore(partnerId: string) {
  const partner = await prisma.vendorPartner.findUniqueOrThrow({ where: { id: partnerId }, include: { media: true } })
  await prisma.vendorPartner.update({ where: { id: partnerId }, data: { profileScore: calculateProfileScore(partner) } })
}
