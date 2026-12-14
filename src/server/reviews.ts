import 'server-only'
import { prisma } from '@/lib/prisma'

/** Recalcula o cache de nota do parceiro (só avaliações visíveis). */
export async function refreshPartnerRating(vendorPartnerId: string) {
  const aggregate = await prisma.vendorReview.aggregate({
    where: { vendorId: vendorPartnerId, hidden: false },
    _avg: { rating: true },
    _count: { _all: true },
  })
  await prisma.vendorPartner.update({
    where: { id: vendorPartnerId },
    data: {
      ratingAvg: aggregate._avg.rating ? Math.round(aggregate._avg.rating * 10) / 10 : null,
      ratingCount: aggregate._count._all,
    },
  })
}

/**
 * Parceiros que o anfitrião pode avaliar neste evento: contratados (fornecedor ativo
 * vindo do catálogo ou orçamento aceito) e só depois da data do evento.
 */
export async function listReviewablePartners(eventId: string) {
  const event = await prisma.event.findUnique({ where: { id: eventId }, select: { dateTime: true } })
  if (!event) return { eventHappened: false, partners: [] }

  const [vendors, accepted, reviews] = await Promise.all([
    prisma.vendor.findMany({
      where: { eventId, vendorPartnerId: { not: null }, status: 'ativo' },
      select: { vendorPartnerId: true },
    }),
    prisma.quoteRequest.findMany({ where: { eventId, status: 'aceito' }, select: { vendorPartnerId: true } }),
    prisma.vendorReview.findMany({ where: { eventId }, select: { vendorId: true, rating: true, comment: true } }),
  ])

  const ids = [...new Set([...vendors.map((v) => v.vendorPartnerId!), ...accepted.map((q) => q.vendorPartnerId)])]
  const partners = await prisma.vendorPartner.findMany({
    where: { id: { in: ids } },
    select: { id: true, slug: true, companyName: true, categories: true },
  })
  const reviewByPartner = new Map(reviews.map((r) => [r.vendorId, r]))

  return {
    eventHappened: event.dateTime.getTime() < Date.now(),
    eventDate: event.dateTime.toISOString(),
    partners: partners.map((partner) => ({
      ...partner,
      review: reviewByPartner.get(partner.id) ?? null,
    })),
  }
}

export function canReview(eventDate: Date, now = new Date()) {
  return eventDate.getTime() < now.getTime()
}
