'use client'

import { Loader2, Send } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { showToast } from '@/components/ui/use-toast'
import { parseReaisToCents } from '@/lib/format/money'

interface Props {
  eventId: string
  partner: { id: string; companyName: string } | null
  category: string
  defaultGuestCount?: number
  onClose: () => void
  onSent: () => void
}

export function QuoteRequestDialog({ eventId, partner, category, defaultGuestCount, onClose, onSent }: Props) {
  const [message, setMessage] = useState('')
  const [guestCount, setGuestCount] = useState('')
  const [budget, setBudget] = useState('')
  const [sending, setSending] = useState(false)

  useEffect(() => {
    if (!partner) return
    setMessage(
      `Olá, ${partner.companyName}! Estamos organizando nosso evento e gostaríamos de um orçamento de ${category.toLowerCase()}. ` +
        'O que está incluso e quais as condições?'
    )
    setGuestCount(defaultGuestCount ? String(defaultGuestCount) : '')
    setBudget('')
  }, [partner, category, defaultGuestCount])

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    if (!partner) return
    setSending(true)
    const response = await fetch(`/api/events/${eventId}/quotes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        vendorPartnerId: partner.id,
        category,
        message,
        guestCount: guestCount ? Number(guestCount) : null,
        budgetCents: budget ? parseReaisToCents(budget) : null,
      }),
    })
    const body = (await response.json().catch(() => ({}))) as { error?: string }
    setSending(false)
    if (!response.ok) {
      showToast({ title: 'Não foi possível enviar', description: body.error, variant: 'destructive' })
      return
    }
    showToast({ title: 'Pedido enviado', description: `Você será avisado em Orçamentos quando ${partner.companyName} responder.` })
    onSent()
    onClose()
  }

  return (
    <Dialog open={Boolean(partner)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Pedir orçamento</DialogTitle>
          <DialogDescription>
            {partner?.companyName} recebe a data e a cidade do evento. Seu telefone só é compartilhado se você aceitar
            a proposta.
          </DialogDescription>
        </DialogHeader>
        <form className="space-y-4" onSubmit={submit}>
          <div className="space-y-1.5">
            <Label htmlFor="quote-message">Mensagem</Label>
            <Textarea id="quote-message" rows={5} value={message} onChange={(e) => setMessage(e.target.value)} required minLength={10} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="quote-guests">Convidados</Label>
              <Input id="quote-guests" inputMode="numeric" value={guestCount} onChange={(e) => setGuestCount(e.target.value.replace(/\D/g, ''))} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="quote-budget">Orçamento (opcional)</Label>
              <Input id="quote-budget" inputMode="decimal" placeholder="R$" value={budget} onChange={(e) => setBudget(e.target.value)} />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" variant="default" disabled={sending}>
              {sending ? <Loader2 className="mr-2 size-4 animate-spin" /> : <Send className="mr-2 size-4" />}
              Enviar pedido
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
