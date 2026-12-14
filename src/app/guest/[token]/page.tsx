'use client'

import {
  AlertCircle,
  CalendarPlus,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  Gift,
  HelpCircle,
  Loader2,
  Megaphone,
  MapPin,
  QrCode,
  Shield,
  Trash2,
  Users,
  XCircle,
} from 'lucide-react'
import { useParams } from 'next/navigation'
import { toDataURL } from 'qrcode'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { InstallAppButton } from '@/components/pwa/InstallAppButton'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { cn, formatCurrency } from '@/lib/utils'

type Rsvp = 'pendente' | 'sim' | 'nao' | 'talvez'

interface PortalGift {
  id: string
  title: string
  description: string | null
  link: string | null
  imageUrl: string | null
  price: number | null
  category: string | null
  status: 'disponivel' | 'reservado' | 'comprado' | 'recebido'
  available: boolean
  reservedByMe: boolean
  purchasedByMe: boolean
}

interface PortalData {
  guest: {
    id: string
    rsvp: Rsvp
    rsvpAt: string | null
    rsvpMessage: string | null
    seats: number
    children: number
    optOut: boolean
    contact: { fullName: string; email: string | null; restrictions: string }
    household: { label: string; size: number } | null
    table: { label: string; seat: number } | null
    checkedInAt: string | null
  }
  event: {
    id: string
    title: string
    dateTime: string
    venueName: string
    address: string
    hosts: string[]
  }
  messages: Array<{ id: string; text: string; sentAt: string }>
  gifts: PortalGift[]
}

const BRAND_OUTLINE = 'border-[#863f44]/30 text-[#863f44] hover:bg-[#f1d7c8]/40'

const RSVP_OPTIONS: Array<{ value: Exclude<Rsvp, 'pendente'>; label: string; icon: typeof CheckCircle2; active: string }> = [
  { value: 'sim', label: 'Vou sim!', icon: CheckCircle2, active: 'border-emerald-500 bg-emerald-50 text-emerald-700' },
  { value: 'talvez', label: 'Talvez', icon: HelpCircle, active: 'border-amber-500 bg-amber-50 text-amber-700' },
  { value: 'nao', label: 'Não poderei', icon: XCircle, active: 'border-rose-500 bg-rose-50 text-rose-700' },
]

function useCountdown(target: string | undefined) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 60_000)
    return () => window.clearInterval(id)
  }, [])
  if (!target) return null
  const diff = new Date(target).getTime() - now
  if (diff <= 0) return null
  const days = Math.floor(diff / 86_400_000)
  const hours = Math.floor((diff % 86_400_000) / 3_600_000)
  const minutes = Math.floor((diff % 3_600_000) / 60_000)
  return { days, hours, minutes }
}

function formatLongDate(value: string) {
  const date = new Date(value)
  const text = date.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
  return {
    date: text.charAt(0).toUpperCase() + text.slice(1),
    time: date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
  }
}

export default function GuestPortalPage() {
  const params = useParams()
  const token = params.token as string

  const [data, setData] = useState<PortalData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [deleted, setDeleted] = useState(false)
  const [notice, setNotice] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null)

  const [form, setForm] = useState({ rsvp: 'pendente' as Rsvp, seats: 1, children: 0, restrictions: '', email: '', message: '' })

  const showNotice = useCallback((kind: 'ok' | 'error', text: string) => {
    setNotice({ kind, text })
    window.setTimeout(() => setNotice(null), 4000)
  }, [])

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/guest-portal/${token}`, { cache: 'no-store' })
      if (!res.ok) {
        setError(res.status === 404 ? 'Este link de convite não é válido.' : 'Não foi possível carregar o convite.')
        return
      }
      const json = (await res.json()) as PortalData
      setData(json)
      setForm({
        rsvp: json.guest.rsvp,
        seats: json.guest.seats,
        children: json.guest.children,
        restrictions: json.guest.contact.restrictions,
        email: json.guest.contact.email ?? '',
        message: json.guest.rsvpMessage ?? '',
      })
    } catch {
      setError('Sem conexão. Verifique sua internet e tente novamente.')
    } finally {
      setLoading(false)
    }
  }, [token])

  useEffect(() => {
    void load()
  }, [load])

  useEffect(() => {
    if (!data?.guest.id) return
    toDataURL(data.guest.id, { width: 320, margin: 1, color: { dark: '#2a221f', light: '#ffffff' } })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(null))
  }, [data?.guest.id])

  const countdown = useCountdown(data?.event.dateTime)
  const when = useMemo(() => (data ? formatLongDate(data.event.dateTime) : null), [data])
  const firstName = data?.guest.contact.fullName.split(' ')[0] ?? ''

  async function saveRsvp(override?: Partial<typeof form>) {
    const payload = { ...form, ...override }
    setBusy('rsvp')
    try {
      const res = await fetch(`/api/guest-portal/${token}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rsvp: payload.rsvp === 'pendente' ? undefined : payload.rsvp,
          seats: payload.seats,
          children: payload.children,
          restrictions: payload.restrictions,
          email: payload.email,
          message: payload.message,
        }),
      })
      if (!res.ok) throw new Error()
      await load()
      showNotice('ok', payload.rsvp === 'sim' ? 'Presença confirmada! 🎉' : 'Resposta salva. Obrigado por avisar!')
    } catch {
      showNotice('error', 'Não foi possível salvar. Confira os dados e tente de novo.')
    } finally {
      setBusy(null)
    }
  }

  async function giftAction(giftId: string, action: 'reserve' | 'release' | 'purchased') {
    setBusy(`gift:${giftId}`)
    try {
      const res = await fetch(`/api/guest-portal/${token}/gifts`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ giftId, action }),
      })
      const json = (await res.json().catch(() => ({}))) as { error?: string }
      if (!res.ok) throw new Error(json.error)
      await load()
      showNotice(
        'ok',
        action === 'reserve'
          ? 'Presente reservado para você por 7 dias.'
          : action === 'release'
            ? 'Reserva cancelada.'
            : 'Obrigado pelo presente! 💝'
      )
    } catch (err) {
      showNotice('error', err instanceof Error && err.message ? err.message : 'Não foi possível atualizar o presente.')
    } finally {
      setBusy(null)
    }
  }

  async function handleOptOut() {
    if (!confirm('Deseja parar de receber comunicações sobre este evento?')) return
    setBusy('optout')
    try {
      const res = await fetch(`/api/guest-portal/${token}/opt-out`, { method: 'POST' })
      if (!res.ok) throw new Error()
      await load()
      showNotice('ok', 'Pronto. Você não receberá mais comunicações deste evento.')
    } catch {
      showNotice('error', 'Não foi possível processar o pedido.')
    } finally {
      setBusy(null)
    }
  }

  async function handleExport() {
    try {
      const res = await fetch(`/api/guest-portal/${token}/export`)
      if (!res.ok) throw new Error()
      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = 'meus-dados-celebre.json'
      a.click()
      URL.revokeObjectURL(url)
    } catch {
      showNotice('error', 'Não foi possível exportar seus dados.')
    }
  }

  async function handleDelete() {
    if (!confirm('Seus dados deste evento serão excluídos permanentemente, inclusive sua resposta de presença. Continuar?')) return
    setBusy('delete')
    try {
      const res = await fetch(`/api/guest-portal/${token}`, { method: 'DELETE' })
      if (!res.ok) throw new Error()
      setDeleted(true)
      setData(null)
    } catch {
      showNotice('error', 'Não foi possível excluir seus dados.')
    } finally {
      setBusy(null)
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[#faf7f4]">
        <Loader2 className="size-8 animate-spin text-[#863f44]" aria-label="Carregando convite" />
      </div>
    )
  }

  if (deleted || error || !data || !when) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[#faf7f4] p-6">
        <Card className="w-full max-w-md text-center">
          <CardContent className="space-y-3 pt-8">
            {deleted ? (
              <CheckCircle2 className="mx-auto size-12 text-emerald-600" />
            ) : (
              <AlertCircle className="mx-auto size-12 text-rose-500" />
            )}
            <h1 className="text-xl font-semibold">{deleted ? 'Dados excluídos' : 'Convite indisponível'}</h1>
            <p className="text-sm text-muted-foreground">
              {deleted
                ? 'Seus dados deste evento foram removidos. Obrigado!'
                : (error ?? 'Peça um novo link aos anfitriões do evento.')}
            </p>
          </CardContent>
        </Card>
      </div>
    )
  }

  const { guest, event, gifts, messages } = data
  const confirmed = guest.rsvp === 'sim'
  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${event.venueName}, ${event.address}`)}`

  return (
    <div className="min-h-dvh bg-[#faf7f4] pb-16 text-[#2a221f]">
      {notice && (
        <div
          role="status"
          className={cn(
            'fixed inset-x-4 top-4 z-50 mx-auto max-w-md rounded-2xl px-4 py-3 text-sm font-medium shadow-lg',
            notice.kind === 'ok' ? 'bg-emerald-600 text-white' : 'bg-rose-600 text-white'
          )}
        >
          {notice.text}
        </div>
      )}

      {/* Convite */}
      <header className="bg-gradient-to-b from-[#863f44] to-[#a85a5f] px-6 pb-14 pt-10 text-center text-white">
        <p className="text-sm uppercase tracking-[0.2em] text-white/80">Olá, {firstName}!</p>
        <p className="mt-2 text-white/90">Você está convidado(a) para</p>
        <h1 className="mt-3 font-serif text-3xl font-semibold leading-tight sm:text-4xl">{event.title}</h1>
        {event.hosts.length > 0 && <p className="mt-2 text-sm text-white/80">por {event.hosts.join(' & ')}</p>}
        <p className="mt-5 text-base">{when.date}</p>
        <p className="text-lg font-semibold">às {when.time}</p>
        {countdown && (
          <div className="mx-auto mt-6 flex max-w-xs justify-center gap-3" aria-label="Contagem regressiva">
            {[
              { v: countdown.days, l: 'dias' },
              { v: countdown.hours, l: 'horas' },
              { v: countdown.minutes, l: 'min' },
            ].map((item) => (
              <div key={item.l} className="flex-1 rounded-2xl bg-white/15 px-2 py-3 backdrop-blur">
                <div className="text-2xl font-bold tabular-nums">{item.v}</div>
                <div className="text-xs text-white/80">{item.l}</div>
              </div>
            ))}
          </div>
        )}
      </header>

      <main className="mx-auto -mt-8 max-w-xl space-y-5 px-4">
        {messages.length > 0 && (
          <Card className="border-[#863f44]/20 shadow-md">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-lg">
                <Megaphone className="size-5 text-[#863f44]" /> Recados dos anfitriões
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {messages.map((m) => (
                <div key={m.id} className="rounded-2xl bg-[#f1d7c8]/40 p-3">
                  <p className="whitespace-pre-line text-sm">{m.text}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{new Date(m.sentAt).toLocaleDateString('pt-BR')}</p>
                </div>
              ))}
            </CardContent>
          </Card>
        )}

        {/* RSVP */}
        <Card id="rsvp" className="shadow-md">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Users className="size-5 text-[#863f44]" /> Confirme sua presença
            </CardTitle>
            <CardDescription>
              {guest.rsvpAt
                ? `Resposta registrada em ${new Date(guest.rsvpAt).toLocaleDateString('pt-BR')}. Você pode alterar quando quiser.`
                : 'Conte para os anfitriões se você vai.'}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Resposta de presença">
              {RSVP_OPTIONS.map((option) => {
                const Icon = option.icon
                const selected = form.rsvp === option.value
                return (
                  <button
                    key={option.value}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => {
                      setForm((f) => ({ ...f, rsvp: option.value }))
                      if (option.value !== 'sim') void saveRsvp({ rsvp: option.value })
                    }}
                    disabled={busy === 'rsvp'}
                    className={cn(
                      'flex flex-col items-center gap-1 rounded-2xl border-2 px-2 py-3 text-sm font-medium transition',
                      selected ? option.active : 'border-border bg-white hover:border-[#863f44]/40'
                    )}
                  >
                    <Icon className="size-6" />
                    {option.label}
                  </button>
                )
              })}
            </div>

            {form.rsvp === 'sim' && (
              <form
                className="space-y-4"
                onSubmit={(e) => {
                  e.preventDefault()
                  void saveRsvp()
                }}
              >
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="seats">Adultos</Label>
                    <Input
                      id="seats"
                      type="number"
                      inputMode="numeric"
                      min={1}
                      max={20}
                      value={form.seats}
                      onChange={(e) => setForm((f) => ({ ...f, seats: Math.max(1, Number(e.target.value) || 1) }))}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="children">Crianças</Label>
                    <Input
                      id="children"
                      type="number"
                      inputMode="numeric"
                      min={0}
                      max={20}
                      value={form.children}
                      onChange={(e) => setForm((f) => ({ ...f, children: Math.max(0, Number(e.target.value) || 0) }))}
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="restrictions">Restrição alimentar ou necessidade especial</Label>
                  <Input
                    id="restrictions"
                    placeholder="Ex.: vegetariano, alergia a amendoim"
                    value={form.restrictions}
                    onChange={(e) => setForm((f) => ({ ...f, restrictions: e.target.value }))}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="email">E-mail (opcional, para lembretes)</Label>
                  <Input
                    id="email"
                    type="email"
                    autoComplete="email"
                    value={form.email}
                    onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="message">Recado para os anfitriões</Label>
                  <Textarea
                    id="message"
                    rows={3}
                    maxLength={1000}
                    value={form.message}
                    onChange={(e) => setForm((f) => ({ ...f, message: e.target.value }))}
                  />
                </div>
                <Button type="submit" className="w-full bg-[#863f44] bg-none text-white hover:bg-[#6f3438]" disabled={busy === 'rsvp'}>
                  {busy === 'rsvp' && <Loader2 className="mr-2 size-4 animate-spin" />}
                  {guest.rsvp === 'sim' ? 'Salvar alterações' : 'Confirmar presença'}
                </Button>
              </form>
            )}
          </CardContent>
        </Card>

        {/* Ingresso / check-in */}
        {confirmed && (
          <Card id="ingresso">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <QrCode className="size-5 text-[#863f44]" /> Seu ingresso
              </CardTitle>
              <CardDescription>Mostre este QR Code na entrada do evento.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col items-center gap-4">
              {qrDataUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={qrDataUrl} alt="QR Code de check-in" className="size-56 rounded-2xl border bg-white p-2" />
              ) : (
                <div className="size-56 animate-pulse rounded-2xl bg-muted" />
              )}
              {guest.checkedInAt ? (
                <Badge className="bg-emerald-600 text-white">
                  Check-in feito às {new Date(guest.checkedInAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                </Badge>
              ) : null}
              {guest.table && (
                <div className="w-full rounded-2xl bg-[#f1d7c8]/50 p-4 text-center">
                  <p className="text-sm text-muted-foreground">Sua mesa</p>
                  <p className="text-xl font-semibold">{guest.table.label}</p>
                  <p className="text-sm text-muted-foreground">Lugar {guest.table.seat}</p>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Local */}
        <Card id="local">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <MapPin className="size-5 text-[#863f44]" /> Local
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <p className="font-semibold">{event.venueName}</p>
              <p className="text-sm text-muted-foreground">{event.address}</p>
              <p className="mt-2 flex items-start gap-1.5 text-sm text-muted-foreground">
                <Clock className="size-4 shrink-0" /> <span>{when.date}, {when.time}</span>
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Button variant="outline" className={BRAND_OUTLINE} asChild>
                <a href={mapsUrl} target="_blank" rel="noopener noreferrer">
                  <MapPin className="mr-2 size-4" /> Como chegar
                </a>
              </Button>
              <Button variant="outline" className={BRAND_OUTLINE} asChild>
                <a href={`/api/guest-portal/${token}/calendar`}>
                  <CalendarPlus className="mr-2 size-4" /> Agenda
                </a>
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Presentes */}
        {gifts.length > 0 && (
          <Card id="presentes">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Gift className="size-5 text-[#863f44]" /> Lista de presentes
              </CardTitle>
              <CardDescription>Reserve um presente para que ninguém compre o mesmo.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {gifts.map((gift) => {
                const pending = busy === `gift:${gift.id}`
                return (
                  <div key={gift.id} className="flex gap-3 rounded-2xl border bg-white p-3">
                    {gift.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={gift.imageUrl} alt="" className="size-20 shrink-0 rounded-xl object-cover" />
                    ) : (
                      <div className="flex size-20 shrink-0 items-center justify-center rounded-xl bg-[#f1d7c8]/50">
                        <Gift className="size-8 text-[#863f44]/60" />
                      </div>
                    )}
                    <div className="flex min-w-0 flex-1 flex-col gap-1">
                      <p className="font-medium leading-snug">{gift.title}</p>
                      {gift.price != null && (
                        <p className="text-sm text-muted-foreground">{formatCurrency(gift.price)}</p>
                      )}
                      <div className="mt-auto flex flex-wrap items-center gap-2 pt-1">
                        {gift.purchasedByMe ? (
                          <Badge className="bg-emerald-600 text-white">Você presenteou 💝</Badge>
                        ) : gift.reservedByMe ? (
                          <>
                            <Button size="sm" className="bg-[#863f44] bg-none text-white hover:bg-[#6f3438]" disabled={pending} onClick={() => void giftAction(gift.id, 'purchased')}>
                              Já comprei
                            </Button>
                            <Button size="sm" variant="ghost" disabled={pending} onClick={() => void giftAction(gift.id, 'release')}>
                              Cancelar reserva
                            </Button>
                          </>
                        ) : gift.available ? (
                          <Button size="sm" variant="outline" className={BRAND_OUTLINE} disabled={pending} onClick={() => void giftAction(gift.id, 'reserve')}>
                            {pending && <Loader2 className="mr-1 size-3 animate-spin" />}Reservar
                          </Button>
                        ) : (
                          <Badge variant="secondary">{gift.status === 'reservado' ? 'Reservado' : 'Já presenteado'}</Badge>
                        )}
                        {gift.link && (
                          <a
                            href={gift.link}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-sm text-[#863f44] underline-offset-2 hover:underline"
                          >
                            Ver na loja <ExternalLink className="size-3" />
                          </a>
                        )}
                      </div>
                    </div>
                  </div>
                )
              })}
            </CardContent>
          </Card>
        )}

        {/* App */}
        <Card>
          <CardContent className="flex flex-col items-center gap-3 pt-6 text-center">
            <p className="text-sm text-muted-foreground">Salve o convite na tela inicial do seu celular para abrir rapidinho no dia.</p>
            <InstallAppButton className={BRAND_OUTLINE} />
          </CardContent>
        </Card>

        {/* Privacidade */}
        <Card id="privacidade">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Shield className="size-5 text-[#863f44]" /> Privacidade
            </CardTitle>
            <CardDescription>
              Seus dados, suas regras (LGPD).{' '}
              <a href="/privacidade" target="_blank" rel="noreferrer" className="underline">
                Política de Privacidade
              </a>
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            <Button variant="outline" className={cn(BRAND_OUTLINE, 'w-full justify-start')} onClick={() => void handleExport()}>
              <Download className="mr-2 size-4" /> Baixar meus dados
            </Button>
            {!guest.optOut ? (
              <Button variant="outline" className={cn(BRAND_OUTLINE, 'w-full justify-start')} disabled={busy === 'optout'} onClick={() => void handleOptOut()}>
                <XCircle className="mr-2 size-4 shrink-0" /> Parar de receber avisos
              </Button>
            ) : (
              <p className="rounded-xl bg-muted px-3 py-2 text-sm text-muted-foreground">Você optou por não receber comunicações.</p>
            )}
            <Button variant="ghost" className="w-full justify-start text-rose-600 hover:text-rose-700" disabled={busy === 'delete'} onClick={() => void handleDelete()}>
              <Trash2 className="mr-2 size-4 shrink-0" /> Excluir meus dados
            </Button>
          </CardContent>
        </Card>

        <p className="pt-2 text-center text-xs text-muted-foreground">Feito com carinho pelo Celebre</p>
      </main>
    </div>
  )
}
