import { type NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requirePartner } from '@/server/partner/auth'
import { serializeQuote } from '@/server/quotes'
import type { QuoteStatus } from '@prisma/client'

export const dynamic = 'force-dynamic'

const STATUSES: QuoteStatus[] = ['enviado', 'respondido', 'aceito', 'recusado', 'cancelado']

/** GET /api/partner/quotes?status= — pedidos de orçamento recebidos */
export async function GET(req: NextRequest) {
  const { partner, response } = await requirePartner(req)
  if (!partner) return response
  const status = req.nextUrl.searchParams.get('status') as QuoteStatus | null

  const quotes = await prisma.quoteRequest.findMany({
    where: { vendorPartnerId: partner.id, ...(status && STATUSES.includes(status) ? { status } : {}) },
    orderBy: { createdAt: 'desc' },
    take: 100,
    include: {
      event: { select: { title: true } },
      host: { select: { name: true, email: true, phone: true } },
    },
  })

  return NextResponse.json({
    quotes: quotes.map((quote) => ({
      ...serializeQuote(quote),
      eventTitle: quote.event.title,
      hostName: quote.host?.name ?? 'Anfitrião',
      // Contato direto só depois que o anfitrião aceita o orçamento
      hostContact:
        quote.status === 'aceito' ? { email: quote.host?.email ?? null, phone: quote.host?.phone ?? null } : null,
    })),
  })
}
