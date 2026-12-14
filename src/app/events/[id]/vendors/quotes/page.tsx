'use client'

import { useQuery, useQueryClient } from '@tanstack/react-query'
import { motion, useReducedMotion } from 'framer-motion'
import { ArrowLeft, BadgeCheck, Check, Inbox, MessageCircle, Phone, Star, X } from 'lucide-react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Stars } from '@/components/ui/stars'
import { Textarea } from '@/components/ui/textarea'
import { showToast } from '@/components/ui/use-toast'
import { formatCents, formatDateBR } from '@/lib/format/money'
import { cn } from '@/lib/utils'

interface HostQuote {
  id: string
  category: string
  message: string
  status: 'enviado' | 'respondido' | 'aceito' | 'recusado' | 'cancelado'
  statusLabel: string
  replyMessage: string | null
  priceCents: number | null
  createdAt: string
  repliedAt: string | null
  partner: {
    id: string
    slug: string
    companyName: string
    phoneE164: string | null
    whatsappUrl: string | null
    ratingAvg: number | null
    ratingCount: number
  }
}

interface Reviewable {
  eventHappened: boolean
  eventDate?: string
  partners: Array<{
    id: string
    slug: string
    companyName: string
    categories: string[]
    review: { rating: number; comment: string | null } | null
  }>
}

const STATUS_STYLE: Record<HostQuote['status'], string> = {
  enviado: 'bg-muted text-muted-foreground',
  respondido: 'bg-primary text-primary-foreground',
  aceito: 'bg-success/20 text-foreground',
  recusado: 'bg-muted text-muted-foreground',
  cancelado: 'bg-muted text-muted-foreground',
}

export default function EventQuotesPage() {
  const params = useParams()
  const eventId = params.id as string
  const queryClient = useQueryClient()
  const reduceMotion = useReducedMotion()
  const [busy, setBusy] = useState<string | null>(null)

  const quotes = useQuery({
    queryKey: ['event-quotes', eventId],
    queryFn: async () => (await (await fetch(`/api/events/${eventId}/quotes`)).json()) as { quotes: HostQuote[] },
  })
  const reviewable = useQuery({
    queryKey: ['event-reviews', eventId],
    queryFn: async () => (await (await fetch(`/api/events/${eventId}/reviews`)).json()) as Reviewable,
  })

  async function decide(quote: HostQuote, action: 'accept' | 'decline' | 'cancel') {
    setBusy(`${quote.id}:${action}`)
    const response = await fetch(`/api/events/${eventId}/quotes/${quote.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action }),
    })
    setBusy(null)
    if (!response.ok) {
      const body = (await response.json().catch(() => ({}))) as { error?: string }
      showToast({ title: 'Não foi possível atualizar', description: body.error, variant: 'destructive' })
      return
    }
    showToast({
      title: action === 'accept' ? 'Orçamento aceito!' : action === 'decline' ? 'Orçamento recusado' : 'Pedido cancelado',
      description:
        action === 'accept'
          ? `${quote.partner.companyName} entrou em Fornecedores com o valor combinado.`
          : undefined,
    })
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['event-quotes', eventId] }),
      queryClient.invalidateQueries({ queryKey: ['event-reviews', eventId] }),
      queryClient.invalidateQueries({ queryKey: ['vendors'] }),
    ])
  }

  const list = quotes.data?.quotes ?? []
  const replied = list.filter((quote) => quote.status === 'respondido').length

  return (
    <div className="mx-auto w-full max-w-5xl space-y-8 px-4 py-6 sm:px-6 lg:py-8">
      <div>
        <Link
          href={`/events/${eventId}/vendors`}
          className="mb-2 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" /> Meus fornecedores
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Orçamentos</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {replied > 0
            ? `${replied} proposta(s) esperando sua decisão.`
            : 'Peça orçamentos aos parceiros verificados no catálogo e compare aqui.'}
        </p>
      </div>

      <section className="space-y-4" aria-label="Pedidos de orçamento">
        {quotes.isLoading ? (
          <Skeleton className="h-40 rounded-3xl" />
        ) : list.length === 0 ? (
          <Card padding="none">
            <CardContent className="flex flex-col items-center gap-3 p-10 text-center">
              <Inbox className="size-8 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">Você ainda não pediu orçamentos.</p>
              <Button asChild variant="default">
                <Link href={`/events/${eventId}/vendors/marketplace`}>Explorar catálogo</Link>
              </Button>
            </CardContent>
          </Card>
        ) : (
          list.map((quote, index) => (
            <motion.div
              key={quote.id}
              initial={reduceMotion ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: Math.min(index, 6) * 0.04 }}
            >
              <Card padding="none" className={cn(quote.status === 'respondido' && 'ring-2 ring-primary/30')}>
                <CardContent className="space-y-3 p-5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h2 className="font-semibold">
                        <Link href={`/p/${quote.partner.slug}`} target="_blank" className="hover:underline">
                          {quote.partner.companyName}
                        </Link>
                      </h2>
                      <p className="text-sm text-muted-foreground">
                        {quote.category} · pedido em {formatDateBR(quote.createdAt)}
                        {quote.partner.ratingAvg ? ` · ★ ${quote.partner.ratingAvg.toFixed(1)}` : ''}
                      </p>
                    </div>
                    <Badge className={cn('border-0', STATUS_STYLE[quote.status])}>{quote.statusLabel}</Badge>
                  </div>

                  {quote.replyMessage ? (
                    <div className="space-y-2 rounded-2xl bg-muted/60 p-4">
                      <p className="text-2xl font-semibold">{formatCents(quote.priceCents)}</p>
                      <p className="whitespace-pre-wrap text-sm">{quote.replyMessage}</p>
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground">Seu pedido: “{quote.message}”</p>
                  )}

                  {quote.status === 'aceito' && (quote.partner.phoneE164 || quote.partner.whatsappUrl) && (
                    <div className="flex flex-wrap gap-2">
                      {quote.partner.whatsappUrl && (
                        <Button asChild size="sm" variant="outline">
                          <a href={quote.partner.whatsappUrl} target="_blank" rel="noopener noreferrer">
                            <MessageCircle className="mr-1 size-4" /> WhatsApp
                          </a>
                        </Button>
                      )}
                      {quote.partner.phoneE164 && (
                        <Button asChild size="sm" variant="outline">
                          <a href={`tel:${quote.partner.phoneE164}`}>
                            <Phone className="mr-1 size-4" /> {quote.partner.phoneE164}
                          </a>
                        </Button>
                      )}
                    </div>
                  )}

                  <div className="flex flex-wrap gap-2">
                    {quote.status === 'respondido' && (
                      <>
                        <Button size="sm" variant="default" disabled={busy !== null} onClick={() => decide(quote, 'accept')}>
                          <Check className="mr-1 size-4" /> Aceitar
                        </Button>
                        <Button size="sm" variant="outline" disabled={busy !== null} onClick={() => decide(quote, 'decline')}>
                          <X className="mr-1 size-4" /> Recusar
                        </Button>
                      </>
                    )}
                    {quote.status === 'enviado' && (
                      <Button size="sm" variant="ghost" disabled={busy !== null} onClick={() => decide(quote, 'cancel')}>
                        Cancelar pedido
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          ))
        )}
      </section>

      <section className="space-y-3" aria-labelledby="reviews-title">
        <div className="flex items-center gap-2">
          <Star className="size-5 text-primary" />
          <h2 id="reviews-title" className="text-lg font-semibold">
            Avalie seus fornecedores
          </h2>
        </div>
        {reviewable.data && reviewable.data.partners.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Fornecedores parceiros contratados (orçamento aceito) aparecem aqui para avaliação.
          </p>
        ) : reviewable.data && !reviewable.data.eventHappened ? (
          <p className="text-sm text-muted-foreground">
            A avaliação abre depois do evento
            {reviewable.data.eventDate ? ` (${formatDateBR(reviewable.data.eventDate)})` : ''}. Assim só quem viveu o
            serviço avalia.
          </p>
        ) : null}
        {reviewable.data?.eventHappened &&
          reviewable.data.partners.map((partner) => (
            <ReviewForm
              key={partner.id}
              eventId={eventId}
              partner={partner}
              onSaved={() => queryClient.invalidateQueries({ queryKey: ['event-reviews', eventId] })}
            />
          ))}
      </section>
    </div>
  )
}

function ReviewForm({
  eventId,
  partner,
  onSaved,
}: {
  eventId: string
  partner: Reviewable['partners'][number]
  onSaved: () => void
}) {
  const [rating, setRating] = useState(partner.review?.rating ?? 0)
  const [hover, setHover] = useState(0)
  const [comment, setComment] = useState(partner.review?.comment ?? '')
  const [saving, setSaving] = useState(false)

  async function save() {
    setSaving(true)
    const response = await fetch(`/api/events/${eventId}/reviews`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ vendorPartnerId: partner.id, rating, comment: comment || null }),
    })
    setSaving(false)
    const body = (await response.json().catch(() => ({}))) as { error?: string }
    if (!response.ok) {
      showToast({ title: 'Não foi possível avaliar', description: body.error, variant: 'destructive' })
      return
    }
    showToast({ title: 'Avaliação publicada', description: 'Obrigado! Ela aparece no perfil do fornecedor.' })
    onSaved()
  }

  return (
    <Card padding="none">
      <CardContent className="space-y-3 p-5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-medium">{partner.companyName}</span>
          {partner.review && (
            <span className="flex items-center gap-1 text-xs text-primary">
              <BadgeCheck className="size-3.5" /> Avaliado
            </span>
          )}
        </div>
        <div className="flex gap-1" role="radiogroup" aria-label={`Nota para ${partner.companyName}`}>
          {[1, 2, 3, 4, 5].map((n) => (
            <motion.button
              key={n}
              type="button"
              role="radio"
              aria-checked={rating === n}
              aria-label={`${n} estrela${n > 1 ? 's' : ''}`}
              whileTap={{ scale: 0.85 }}
              whileHover={{ scale: 1.1 }}
              onMouseEnter={() => setHover(n)}
              onMouseLeave={() => setHover(0)}
              onClick={() => setRating(n)}
              className="p-0.5"
            >
              <Star
                className={cn(
                  'size-7 transition-colors',
                  n <= (hover || rating) ? 'fill-amber-400 text-amber-400' : 'text-muted-foreground/40'
                )}
              />
            </motion.button>
          ))}
        </div>
        <Textarea
          rows={2}
          aria-label="Comentário"
          placeholder="Como foi o serviço? (opcional)"
          value={comment}
          onChange={(e) => setComment(e.target.value)}
        />
        <Button size="sm" variant="default" disabled={rating === 0 || saving} onClick={save}>
          {partner.review ? 'Atualizar avaliação' : 'Publicar avaliação'}
        </Button>
        {partner.review && <Stars value={partner.review.rating} className="sr-only" />}
      </CardContent>
    </Card>
  )
}
