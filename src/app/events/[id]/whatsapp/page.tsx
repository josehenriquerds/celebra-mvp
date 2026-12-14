'use client'

import { useQuery, useQueryClient } from '@tanstack/react-query'
import { CheckCheck, Loader2, MessageCircle, Send, ShieldCheck } from 'lucide-react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { showToast } from '@/components/ui/use-toast'

interface WhatsAppStatus {
  configured: boolean
  enabled: boolean
  template: string | null
  pendingInvites: number
  stats: Record<string, number>
  recent: Array<{ id: string; status: string; error: string | null; createdAt: string; guestName: string | null }>
}

const STATUS_LABEL: Record<string, string> = {
  queued: 'Na fila',
  sent: 'Enviado',
  delivered: 'Entregue',
  read: 'Lido',
  failed: 'Falhou',
}

/** Contagem acumulada: uma mensagem lida também foi enviada e entregue */
function cumulative(stats: Record<string, number>, status: 'sent' | 'delivered' | 'read' | 'failed') {
  const n = (key: string) => stats[key] ?? 0
  if (status === 'sent') return n('sent') + n('delivered') + n('read')
  if (status === 'delivered') return n('delivered') + n('read')
  return n(status)
}

export default function EventWhatsAppPage() {
  const params = useParams()
  const eventId = params.id as string
  const queryClient = useQueryClient()
  const { data, isLoading } = useQuery({
    queryKey: ['event-whatsapp', eventId],
    queryFn: async () => (await (await fetch(`/api/events/${eventId}/whatsapp`)).json()) as WhatsAppStatus,
  })
  const [busy, setBusy] = useState<'toggle' | 'send' | null>(null)

  async function post(body: object) {
    const response = await fetch(`/api/events/${eventId}/whatsapp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    return { ok: response.ok, body: (await response.json().catch(() => ({}))) as Record<string, unknown> }
  }

  async function toggle(enabled: boolean) {
    setBusy('toggle')
    const { ok, body } = await post({ action: 'toggle', enabled })
    setBusy(null)
    if (!ok) showToast({ title: 'Não foi possível alterar', description: String(body.error ?? ''), variant: 'destructive' })
    await queryClient.invalidateQueries({ queryKey: ['event-whatsapp', eventId] })
  }

  async function send() {
    setBusy('send')
    const { ok, body } = await post({ action: 'send' })
    setBusy(null)
    if (!ok) {
      showToast({ title: 'Envio não realizado', description: String(body.error ?? ''), variant: 'destructive' })
    } else {
      const errors = (body.errors as string[] | undefined) ?? []
      showToast({
        title: `${body.sent ?? 0} convite(s) enviado(s)`,
        description: [
          body.failed ? `${body.failed} falharam${errors.length ? `: ${errors.join('; ')}` : ''}` : null,
          body.skipped ? `${body.skipped} sem telefone válido` : null,
        ]
          .filter(Boolean)
          .join(' · '),
        variant: body.failed ? 'destructive' : undefined,
      })
    }
    await queryClient.invalidateQueries({ queryKey: ['event-whatsapp', eventId] })
  }

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6 px-4 py-6 sm:px-6 lg:py-8">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight sm:text-3xl">
          <MessageCircle className="size-7 text-emerald-600" /> WhatsApp oficial
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Opcional. Envia o convite com o link do portal pela API oficial da Meta, com status de entrega e leitura.
          Sem isso, você continua enviando os links pela tela de{' '}
          <Link className="underline" href={`/events/${eventId}/guests`}>
            Convidados
          </Link>
          .
        </p>
      </div>

      {isLoading && <Skeleton className="h-40 rounded-2xl" />}

      {data && !data.configured && (
        <Card>
          <CardContent className="space-y-2 p-6 text-sm">
            <p className="font-medium">O WhatsApp oficial ainda não está configurado neste servidor.</p>
            <p className="text-muted-foreground">
              A administração da plataforma precisa cadastrar o número na Meta e definir as variáveis
              WHATSAPP_ACCESS_TOKEN e WHATSAPP_PHONE_NUMBER_ID (guia em docs/WHATSAPP.md).
            </p>
          </CardContent>
        </Card>
      )}

      {data?.configured && (
        <>
          <Card>
            <CardContent className="flex items-center justify-between gap-4 p-6">
              <div>
                <p className="font-medium">Enviar convites deste evento pelo WhatsApp</p>
                <p className="text-sm text-muted-foreground">
                  Modelo aprovado: <code className="rounded bg-muted px-1">{data.template}</code>. Convidados que pediram
                  para não receber mensagens são ignorados.
                </p>
              </div>
              <Switch
                aria-label="Ativar WhatsApp oficial"
                checked={data.enabled}
                disabled={busy === 'toggle'}
                onCheckedChange={(checked) => toggle(checked)}
              />
            </CardContent>
          </Card>

          <Card>
            <CardContent className="flex flex-col gap-4 p-6 sm:flex-row sm:items-center">
              <div className="flex-1">
                <p className="text-3xl font-semibold tabular-nums">{data.pendingInvites}</p>
                <p className="text-sm text-muted-foreground">convidados com telefone ainda sem convite</p>
              </div>
              <Button
                variant="default"
                disabled={!data.enabled || data.pendingInvites === 0 || busy === 'send'}
                onClick={send}
              >
                {busy === 'send' ? <Loader2 className="mr-2 size-4 animate-spin" /> : <Send className="mr-2 size-4" />}
                Enviar convites
              </Button>
            </CardContent>
          </Card>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {(['sent', 'delivered', 'read', 'failed'] as const).map((status) => (
              <Card key={status}>
                <CardContent className="p-4">
                  <p className="text-2xl font-semibold tabular-nums">{cumulative(data.stats, status)}</p>
                  <p className="text-xs text-muted-foreground">{STATUS_LABEL[status]}</p>
                </CardContent>
              </Card>
            ))}
          </div>

          {data.recent.length > 0 && (
            <Card>
              <CardContent className="divide-y p-0">
                {data.recent.map((message) => (
                  <div key={message.id} className="flex items-center gap-3 px-5 py-3 text-sm">
                    {message.status === 'read' ? (
                      <CheckCheck className="size-4 text-sky-600" />
                    ) : (
                      <ShieldCheck className="size-4 text-muted-foreground" />
                    )}
                    <span className="flex-1 truncate">{message.guestName ?? 'Convidado removido'}</span>
                    {message.error && <span className="truncate text-xs text-red-700">{message.error}</span>}
                    <Badge variant={message.status === 'failed' ? 'destructive' : 'secondary'}>
                      {STATUS_LABEL[message.status] ?? message.status}
                    </Badge>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  )
}
