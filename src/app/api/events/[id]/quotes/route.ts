import { type NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { assertWithinRateLimit, RateLimitError } from '@/lib/rate-limit'
import { getApiHost } from '@/server/api-auth'
import { guessCityFromAddress } from '@/server/places/categories'
import { OPEN_QUOTE_STATUSES, serializeQuote } from '@/server/quotes'

export const dynamic = 'force-dynamic'

type Ctx = { params: Promise<{ id: string }> }

/** GET /api/events/:id/quotes — pedidos de orçamento do evento */
export async function GET(_req: NextRequest, { params }: Ctx) {
  const { id: eventId } = await params
  const quotes = await prisma.quoteRequest.findMany({
    where: { eventId },
    orderBy: [{ updatedAt: 'desc' }],
    include: {
      vendorPartner: {
        select: { id: true, slug: true, companyName: true, phoneE164: true, whatsappUrl: true, ratingAvg: true, ratingCount: true },
      },
    },
  })
  return NextResponse.json({
    quotes: quotes.map((quote) => ({
      ...serializeQuote(quote),
      partner: {
        ...quote.vendorPartner,
        // Telefone só depois de aceitar, para o anfitrião negociar pela plataforma até lá
        phoneE164: quote.status === 'aceito' ? quote.vendorPartner.phoneE164 : null,
        whatsappUrl: quote.status === 'aceito' ? quote.vendorPartner.whatsappUrl : null,
      },
    })),
  })
}

const createSchema = z.object({
  vendorPartnerId: z.string().min(1).max(64),
  category: z.string().trim().min(1).max(80).optional(),
  message: z.string().trim().min(10, 'Conte um pouco do evento (mín. 10 caracteres)').max(4000),
  guestCount: z.number().int().min(1).max(10000).nullable().optional(),
  budgetCents: z.number().int().min(0).max(1_000_000_00).nullable().optional(),
})

/** POST /api/events/:id/quotes — pede orçamento a um parceiro aprovado */
export async function POST(req: NextRequest, { params }: Ctx) {
  const { id: eventId } = await params
  const host = await getApiHost(req)
  if (!host) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 })

  try {
    assertWithinRateLimit(`quotes:${host.hostId}`, { windowMs: 60 * 60_000, max: 30 })
  } catch (error) {
    if (error instanceof RateLimitError) {
      return NextResponse.json({ error: 'Muitos pedidos seguidos. Tente mais tarde.' }, { status: 429 })
    }
    throw error
  }

  const parsed = createSchema.safeParse(await req.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? 'Dados inválidos' }, { status: 400 })
  }

  const [event, partner] = await Promise.all([
    prisma.event.findUnique({ where: { id: eventId }, select: { dateTime: true, address: true } }),
    prisma.vendorPartner.findFirst({
      where: { id: parsed.data.vendorPartnerId, status: 'approved' },
      select: { id: true, categories: true },
    }),
  ])
  if (!event) return NextResponse.json({ error: 'Evento não encontrado' }, { status: 404 })
  if (!partner) return NextResponse.json({ error: 'Parceiro não encontrado' }, { status: 404 })

  const open = await prisma.quoteRequest.findFirst({
    where: { eventId, vendorPartnerId: partner.id, status: { in: OPEN_QUOTE_STATUSES } },
    select: { id: true },
  })
  if (open) return NextResponse.json({ error: 'Já existe um pedido aberto para este fornecedor' }, { status: 409 })

  const quote = await prisma.quoteRequest.create({
    data: {
      eventId,
      vendorPartnerId: partner.id,
      hostId: host.hostId,
      category: parsed.data.category ?? partner.categories[0] ?? 'Outros',
      message: parsed.data.message,
      guestCount: parsed.data.guestCount ?? null,
      budgetCents: parsed.data.budgetCents ?? null,
      eventDate: event.dateTime,
      eventCity: guessCityFromAddress(event.address) || null,
    },
  })
  return NextResponse.json(serializeQuote(quote), { status: 201 })
}
