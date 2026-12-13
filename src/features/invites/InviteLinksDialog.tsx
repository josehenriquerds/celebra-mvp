'use client'

import { Check, Copy, Download, Link2, Loader2, RefreshCw, Share2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'

export interface InviteLinkGuest {
  id: string
  name: string
}

interface InviteLinksDialogProps {
  eventId: string
  eventTitle?: string
  guests: InviteLinkGuest[]
  open: boolean
  onOpenChange: (open: boolean) => void
  onDone?: () => void
}

function inviteText(name: string, url: string, eventTitle?: string) {
  const first = name.split(' ')[0]
  return `Olá, ${first}! Você está convidado(a)${eventTitle ? ` para ${eventTitle}` : ''}. Confirme sua presença pelo link: ${url}`
}

/**
 * Gera (ou recupera) os links do portal web para os convidados escolhidos,
 * marca os convites como enviados e permite copiar/compartilhar por qualquer app.
 */
export function InviteLinksDialog({ eventId, eventTitle, guests, open, onOpenChange, onDone }: InviteLinksDialogProps) {
  const [links, setLinks] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState<string | null>(null)

  async function request(action: 'mark_sent' | 'rotate', ids: string[]) {
    setLoading(true)
    setError(null)
    try {
      const res = await fetch(`/api/events/${eventId}/invites`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ guestIds: ids, action }),
      })
      if (!res.ok) throw new Error()
      const json = (await res.json()) as { invites: Array<{ guestId: string; url: string }> }
      setLinks((prev) => ({ ...prev, ...Object.fromEntries(json.invites.map((i) => [i.guestId, i.url])) }))
    } catch {
      setError('Não foi possível gerar os links. Tente novamente.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (open && guests.length > 0) {
      setLinks({})
      void request(
        'mark_sent',
        guests.map((g) => g.id)
      )
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  async function copy(key: string, text: string) {
    await navigator.clipboard.writeText(text)
    setCopied(key)
    window.setTimeout(() => setCopied(null), 1500)
  }

  async function share(guest: InviteLinkGuest) {
    const url = links[guest.id]
    if (!url) return
    const text = inviteText(guest.name, url, eventTitle)
    if (navigator.share) {
      try {
        await navigator.share({ title: eventTitle ?? 'Convite', text })
        return
      } catch {
        // usuário cancelou: cai para copiar
      }
    }
    await copy(guest.id, text)
  }

  function downloadCsv() {
    const rows = [['Nome', 'Link do convite'], ...guests.map((g) => [g.name, links[g.id] ?? ''])]
    const csv = rows.map((r) => r.map((c) => `"${c.replace(/"/g, '""')}"`).join(',')).join('\n')
    const blob = new Blob([`﻿${csv}`], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'links-convites.csv'
    a.click()
    URL.revokeObjectURL(url)
  }

  const allText = guests
    .filter((g) => links[g.id])
    .map((g) => `${g.name}: ${links[g.id]}`)
    .join('\n')

  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        onOpenChange(value)
        if (!value) onDone?.()
      }}
    >
      <DialogContent className="max-h-[85vh] max-w-xl overflow-hidden">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Link2 className="size-5" /> Links de convite
          </DialogTitle>
          <DialogDescription>
            Cada convidado tem um link próprio para confirmar presença, ver o local, escolher presentes e pegar o QR Code
            de entrada. Compartilhe pelo app que preferir.
          </DialogDescription>
        </DialogHeader>

        {error && <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}

        <div className="-mx-1 max-h-[45vh] space-y-2 overflow-y-auto px-1">
          {guests.map((guest) => {
            const url = links[guest.id]
            return (
              <div key={guest.id} className="flex items-center gap-2 rounded-xl border p-2">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{guest.name}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {url ?? (loading ? 'Gerando link...' : '—')}
                  </p>
                </div>
                <Button
                  size="icon"
                  variant="ghost"
                  disabled={!url}
                  aria-label={`Copiar link de ${guest.name}`}
                  onClick={() => url && void copy(guest.id, url)}
                >
                  {copied === guest.id ? <Check className="size-4 text-emerald-600" /> : <Copy className="size-4" />}
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  disabled={!url}
                  aria-label={`Compartilhar convite de ${guest.name}`}
                  onClick={() => void share(guest)}
                >
                  <Share2 className="size-4" />
                </Button>
              </div>
            )
          })}
        </div>

        <DialogFooter className="flex-col gap-2 sm:flex-row sm:justify-between">
          <Button
            variant="ghost"
            size="sm"
            disabled={loading}
            title="Gera links novos; os antigos deixam de funcionar"
            onClick={() => {
              if (confirm('Gerar links novos? Os links já enviados deixarão de funcionar.')) {
                void request(
                  'rotate',
                  guests.map((g) => g.id)
                )
              }
            }}
          >
            <RefreshCw className="mr-2 size-4" /> Gerar novos links
          </Button>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={loading || !allText} onClick={downloadCsv}>
              <Download className="mr-2 size-4" /> CSV
            </Button>
            <Button size="sm" disabled={loading || !allText} onClick={() => void copy('all', allText)}>
              {loading ? (
                <Loader2 className="mr-2 size-4 animate-spin" />
              ) : copied === 'all' ? (
                <Check className="mr-2 size-4" />
              ) : (
                <Copy className="mr-2 size-4" />
              )}
              Copiar todos
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
