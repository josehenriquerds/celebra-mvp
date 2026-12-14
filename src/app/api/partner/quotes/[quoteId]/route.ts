import { type NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { isSameOrigin, requirePartner } from '@/server/partner/auth'
import { canPartnerReply, serializeQuote } from '@/server/quotes'

const replySchema = z.object({
  replyMessage: z.string().trim().min(5, 'Escreva uma mensagem').max(4000),
  priceCents: z.number().int().min(0).max(1_000_000_00),
  validUntil: z.string().datetime().nullable().optional(),
})

/** POST /api/partner/quotes/:quoteId — o fornecedor envia (ou atualiza) o orçamento */
export async function POST(req: NextRequest, { params }: { params: Promise<{ quoteId: string }> }) {
  if (!isSameOrigin(req)) return NextResponse.json({ error: 'Origem inválida' }, { status: 403 })
  const { partner, response } = await requirePartner(req)
  if (!partner) return response
  if (partner.status !== 'approved') {
    return NextResponse.json({ error: 'Seu cadastro ainda está em análise' }, { status: 403 })
  }

  const { quoteId } = await params
  const quote = await prisma.quoteRequest.findFirst({ where: { id: quoteId, vendorPartnerId: partner.id } })
  if (!quote) return NextResponse.json({ error: 'Pedido não encontrado' }, { status: 404 })
  if (!canPartnerReply(quote.status)) {
    return NextResponse.json({ error: 'Este pedido já foi encerrado' }, { status: 409 })
  }

  const parsed = replySchema.safeParse(await req.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? 'Dados inválidos' }, { status: 400 })
  }

  const updated = await prisma.quoteRequest.update({
    where: { id: quote.id },
    data: {
      status: 'respondido',
      replyMessage: parsed.data.replyMessage,
      priceCents: parsed.data.priceCents,
      validUntil: parsed.data.validUntil ? new Date(parsed.data.validUntil) : null,
      repliedAt: new Date(),
    },
  })
  return NextResponse.json(serializeQuote(updated))
}
