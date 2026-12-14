import { type NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { getApiHost } from '@/server/api-auth'
import { canReview, listReviewablePartners, refreshPartnerRating } from '@/server/reviews'

export const dynamic = 'force-dynamic'

type Ctx = { params: Promise<{ id: string }> }

/** GET /api/events/:id/reviews — fornecedores parceiros que podem ser avaliados */
export async function GET(_req: NextRequest, { params }: Ctx) {
  const { id } = await params
  return NextResponse.json(await listReviewablePartners(id))
}

const schema = z.object({
  vendorPartnerId: z.string().min(1).max(64),
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().max(2000).nullable().optional(),
})

/** POST /api/events/:id/reviews — avaliação verificada (uma por parceiro e evento) */
export async function POST(req: NextRequest, { params }: Ctx) {
  const { id: eventId } = await params
  const host = await getApiHost(req)
  if (!host) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 })

  const parsed = schema.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: 'Dê uma nota de 1 a 5' }, { status: 400 })

  const event = await prisma.event.findUnique({ where: { id: eventId }, select: { dateTime: true } })
  if (!event) return NextResponse.json({ error: 'Evento não encontrado' }, { status: 404 })
  if (!canReview(event.dateTime)) {
    return NextResponse.json({ error: 'A avaliação abre depois da data do evento' }, { status: 409 })
  }

  const { partners } = await listReviewablePartners(eventId)
  if (!partners.some((partner) => partner.id === parsed.data.vendorPartnerId)) {
    return NextResponse.json({ error: 'Só fornecedores contratados neste evento podem ser avaliados' }, { status: 403 })
  }

  const hostRow = await prisma.host.findUnique({ where: { id: host.hostId }, select: { name: true } })
  const firstName = hostRow?.name?.trim().split(/\s+/)[0] ?? 'Anfitrião'

  const review = await prisma.vendorReview.upsert({
    where: { vendorId_eventId: { vendorId: parsed.data.vendorPartnerId, eventId } },
    create: {
      vendorId: parsed.data.vendorPartnerId,
      eventId,
      hostId: host.hostId,
      authorName: firstName,
      rating: parsed.data.rating,
      comment: parsed.data.comment || null,
    },
    update: { rating: parsed.data.rating, comment: parsed.data.comment || null },
  })
  await refreshPartnerRating(parsed.data.vendorPartnerId)
  return NextResponse.json({ id: review.id, rating: review.rating })
}
