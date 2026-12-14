import { type NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { canHostDecide, serializeQuote } from '@/server/quotes'

const schema = z.object({ action: z.enum(['accept', 'decline', 'cancel']) })

/**
 * PATCH /api/events/:id/quotes/:quoteId — anfitrião aceita, recusa ou cancela.
 * Aceitar coloca o parceiro em "Fornecedores" como ativo, com o valor do orçamento.
 */
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string; quoteId: string }> }) {
  const { id: eventId, quoteId } = await params
  const parsed = schema.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: 'Ação inválida' }, { status: 400 })
  const { action } = parsed.data

  const quote = await prisma.quoteRequest.findFirst({
    where: { id: quoteId, eventId },
    include: { vendorPartner: { select: { companyName: true, phoneE164: true } } },
  })
  if (!quote) return NextResponse.json({ error: 'Pedido não encontrado' }, { status: 404 })
  if (!canHostDecide(quote.status, action)) {
    return NextResponse.json({ error: 'Este pedido não pode mais ser alterado' }, { status: 409 })
  }

  const status = action === 'accept' ? 'aceito' : action === 'decline' ? 'recusado' : 'cancelado'

  const updated = await prisma.$transaction(async (tx) => {
    const result = await tx.quoteRequest.update({
      where: { id: quote.id },
      data: { status, decidedAt: new Date() },
    })
    if (action === 'accept') {
      const contractValue = quote.priceCents !== null ? quote.priceCents / 100 : null
      await tx.vendor.upsert({
        where: { eventId_vendorPartnerId: { eventId, vendorPartnerId: quote.vendorPartnerId } },
        create: {
          eventId,
          vendorPartnerId: quote.vendorPartnerId,
          name: quote.vendorPartner.companyName,
          phone: quote.vendorPartner.phoneE164,
          category: quote.category,
          contractValue,
          status: 'ativo',
          notes: `Orçamento aceito pela Celebre em ${new Date().toLocaleDateString('pt-BR')}`,
        },
        update: { status: 'ativo', contractValue },
      })
    }
    return result
  })

  return NextResponse.json(serializeQuote(updated))
}
