'use client'

import { useQuery, useQueryClient } from '@tanstack/react-query'
import { AnimatePresence, motion } from 'framer-motion'
import { CalendarDays, Loader2, Mail, MapPin, Phone, Send, Users } from 'lucide-react'
import { useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { showToast } from '@/components/ui/use-toast'
import { formatCents, formatDateBR, parseReaisToCents } from '@/lib/format/money'
import { cn } from '@/lib/utils'

interface PartnerQuote {
  id: string
  category: string
  message: string
  guestCount: number | null
  budgetCents: number | null
  eventDate: string
  eventCity: string | null
  status: 'enviado' | 'respondido' | 'aceito' | 'recusado' | 'cancelado'
  statusLabel: string
  replyMessage: string | null
  priceCents: number | null
  createdAt: string
  eventTitle: string
  hostName: string
  hostContact: { email: string | null; phone: string | null } | null
}

const FILTERS = [
  { value: '', label: 'Todos' },
  { value: 'enviado', label: 'Aguardando você' },
  { value: 'respondido', label: 'Respondidos' },
  { value: 'aceito', label: 'Aceitos' },
]

const STATUS_STYLE: Record<PartnerQuote['status'], string> = {
  enviado: 'bg-warning/15 text-foreground',
  respondido: 'bg-primary/10 text-primary',
  aceito: 'bg-success/15 text-foreground',
  recusado: 'bg-muted text-muted-foreground',
  cancelado: 'bg-muted text-muted-foreground',
}

export default function PartnerQuotesPage() {
  const [filter, setFilter] = useState('')
  const { data, isLoading } = useQuery({
    queryKey: ['partner-quotes', filter],
    queryFn: async () =>
      (await (await fetch(`/api/partner/quotes${filter ? `?status=${filter}` : ''}`)).json()) as { quotes: PartnerQuote[] },
  })

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Pedidos de orçamento</h1>
        <p className="text-sm text-muted-foreground">
          Anfitriões que encontraram você no catálogo Celebre. Responda rápido: quem responde primeiro fecha mais.
        </p>
      </div>
      <div className="flex flex-wrap gap-2" role="tablist">
        {FILTERS.map((item) => (
          <button
            key={item.value}
            role="tab"
            aria-selected={filter === item.value}
            onClick={() => setFilter(item.value)}
            className={cn(
              'rounded-full border px-4 py-1.5 text-sm transition-all active:scale-[0.97]',
              filter === item.value ? 'border-primary bg-primary text-primary-foreground' : 'bg-card hover:border-primary/40'
            )}
          >
            {item.label}
          </button>
        ))}
      </div>

      {isLoading ? (
        <Skeleton className="h-48 rounded-3xl" />
      ) : !data?.quotes.length ? (
        <Card padding="none">
          <CardContent className="p-8 text-center text-sm text-muted-foreground">Nenhum pedido por aqui ainda.</CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {data.quotes.map((quote) => (
            <QuoteCard key={quote.id} quote={quote} />
          ))}
        </div>
      )}
    </div>
  )
}

function QuoteCard({ quote }: { quote: PartnerQuote }) {
  const queryClient = useQueryClient()
  const open = quote.status === 'enviado' || quote.status === 'respondido'
  const [replying, setReplying] = useState(quote.status === 'enviado')
  const [message, setMessage] = useState(quote.replyMessage ?? '')
  const [price, setPrice] = useState(quote.priceCents ? String(quote.priceCents / 100).replace('.', ',') : '')
  const [saving, setSaving] = useState(false)

  async function send(event: React.FormEvent) {
    event.preventDefault()
    const priceCents = parseReaisToCents(price)
    if (priceCents === null) {
      showToast({ title: 'Informe o valor do orçamento', variant: 'destructive' })
      return
    }
    setSaving(true)
    const response = await fetch(`/api/partner/quotes/${quote.id}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ replyMessage: message, priceCents }),
    })
    const body = (await response.json().catch(() => ({}))) as { error?: string }
    setSaving(false)
    if (!response.ok) {
      showToast({ title: 'Não foi possível enviar', description: body.error, variant: 'destructive' })
      return
    }
    showToast({ title: 'Orçamento enviado', description: 'O anfitrião foi avisado no painel dele.' })
    setReplying(false)
    await queryClient.invalidateQueries({ queryKey: ['partner-quotes'] })
    await queryClient.invalidateQueries({ queryKey: ['partner-me'] })
  }

  return (
    <Card padding="none">
      <CardContent className="space-y-4 p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="font-semibold">{quote.eventTitle}</h2>
            <p className="text-sm text-muted-foreground">
              {quote.hostName} · {quote.category} · recebido em {formatDateBR(quote.createdAt)}
            </p>
          </div>
          <Badge className={cn('border-0', STATUS_STYLE[quote.status])}>{quote.statusLabel}</Badge>
        </div>
        <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted-foreground">
          <span className="flex items-center gap-1">
            <CalendarDays className="size-4" aria-hidden /> {formatDateBR(quote.eventDate)}
          </span>
          {quote.eventCity && (
            <span className="flex items-center gap-1">
              <MapPin className="size-4" aria-hidden /> {quote.eventCity}
            </span>
          )}
          {quote.guestCount ? (
            <span className="flex items-center gap-1">
              <Users className="size-4" aria-hidden /> {quote.guestCount} convidados
            </span>
          ) : null}
          {quote.budgetCents ? <span>Orçamento do cliente: {formatCents(quote.budgetCents, true)}</span> : null}
        </div>
        <p className="whitespace-pre-wrap rounded-2xl bg-muted/60 p-4 text-sm">{quote.message}</p>

        {quote.hostContact && (
          <div className="border-success/30 bg-success/10 flex flex-wrap gap-4 rounded-2xl border p-4 text-sm">
            <span className="font-medium">Orçamento aceito! Fale com o cliente:</span>
            {quote.hostContact.phone && (
              <a href={`tel:${quote.hostContact.phone}`} className="flex items-center gap-1 hover:underline">
                <Phone className="size-4" /> {quote.hostContact.phone}
              </a>
            )}
            {quote.hostContact.email && (
              <a href={`mailto:${quote.hostContact.email}`} className="flex items-center gap-1 hover:underline">
                <Mail className="size-4" /> {quote.hostContact.email}
              </a>
            )}
          </div>
        )}

        {quote.replyMessage && !replying && (
          <div className="space-y-1 border-l-2 border-primary pl-4 text-sm">
            <p className="font-medium">Sua proposta: {formatCents(quote.priceCents)}</p>
            <p className="whitespace-pre-wrap text-muted-foreground">{quote.replyMessage}</p>
          </div>
        )}

        <AnimatePresence initial={false}>
          {open && replying ? (
            <motion.form
              key="form"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="space-y-3 overflow-hidden"
              onSubmit={send}
            >
              <div className="grid gap-3 sm:grid-cols-[200px_1fr]">
                <div className="space-y-1.5">
                  <Label htmlFor={`price-${quote.id}`}>Valor (R$)</Label>
                  <Input
                    id={`price-${quote.id}`}
                    inputMode="decimal"
                    placeholder="12.500,00"
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor={`msg-${quote.id}`}>Mensagem para o anfitrião</Label>
                  <Textarea
                    id={`msg-${quote.id}`}
                    rows={3}
                    placeholder="O que está incluso, condições de pagamento, próximos passos..."
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    required
                  />
                </div>
              </div>
              <div className="flex gap-2">
                <Button type="submit" variant="default" size="sm" disabled={saving}>
                  {saving ? <Loader2 className="mr-1 size-4 animate-spin" /> : <Send className="mr-1 size-4" />}
                  Enviar orçamento
                </Button>
                {quote.replyMessage && (
                  <Button type="button" variant="ghost" size="sm" onClick={() => setReplying(false)}>
                    Cancelar
                  </Button>
                )}
              </div>
            </motion.form>
          ) : open ? (
            <Button key="edit" variant="outline" size="sm" onClick={() => setReplying(true)}>
              Atualizar proposta
            </Button>
          ) : null}
        </AnimatePresence>
      </CardContent>
    </Card>
  )
}
