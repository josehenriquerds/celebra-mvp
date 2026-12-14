import 'server-only'
import type { QuoteRequest, QuoteStatus } from '@prisma/client'

export const OPEN_QUOTE_STATUSES: QuoteStatus[] = ['enviado', 'respondido']

export const QUOTE_STATUS_LABEL: Record<QuoteStatus, string> = {
  enviado: 'Aguardando resposta',
  respondido: 'Orçamento recebido',
  aceito: 'Aceito',
  recusado: 'Recusado',
  cancelado: 'Cancelado',
}

export function serializeQuote(quote: QuoteRequest) {
  return {
    id: quote.id,
    eventId: quote.eventId,
    vendorPartnerId: quote.vendorPartnerId,
    category: quote.category,
    message: quote.message,
    guestCount: quote.guestCount,
    budgetCents: quote.budgetCents,
    eventDate: quote.eventDate.toISOString(),
    eventCity: quote.eventCity,
    status: quote.status,
    statusLabel: QUOTE_STATUS_LABEL[quote.status],
    replyMessage: quote.replyMessage,
    priceCents: quote.priceCents,
    validUntil: quote.validUntil?.toISOString() ?? null,
    repliedAt: quote.repliedAt?.toISOString() ?? null,
    decidedAt: quote.decidedAt?.toISOString() ?? null,
    createdAt: quote.createdAt.toISOString(),
  }
}

/** Transições permitidas para o anfitrião */
export function canHostDecide(status: QuoteStatus, action: 'accept' | 'decline' | 'cancel') {
  if (action === 'accept' || action === 'decline') return status === 'respondido'
  return status === 'enviado' || status === 'respondido'
}

/** O fornecedor só responde enquanto o pedido está aberto */
export function canPartnerReply(status: QuoteStatus) {
  return status === 'enviado' || status === 'respondido'
}
