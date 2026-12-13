'use client'

import { ArrowLeft, Loader2 } from 'lucide-react'
import Link from 'next/link'
import { getCsrfToken, useSession } from 'next-auth/react'
import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { LoginShell } from '../../login/_components/LoginShell'

const EVENT_TYPES = ['Casamento', 'Aniversário', '15 anos', 'Bodas', 'Chá de bebê', 'Formatura', 'Outro']

export default function NewEventPage() {
  const { data: session } = useSession()
  const hasEvents = (session?.roles?.length ?? 0) > 0

  const [csrfToken, setCsrfToken] = useState<string>()
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [form, setForm] = useState({
    type: 'Casamento',
    title: '',
    hosts: '',
    date: '',
    time: '17:00',
    venueName: '',
    address: '',
    budgetTotal: '',
  })

  useEffect(() => {
    getCsrfToken().then((token) => setCsrfToken(token ?? undefined))
  }, [])

  const update = (field: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm((f) => ({ ...f, [field]: e.target.value }))

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)

    if (!form.date) {
      setError('Informe a data do evento.')
      return
    }

    setSubmitting(true)
    try {
      const hosts = form.hosts
        .split(/[,&]| e /)
        .map((name) => name.trim())
        .filter(Boolean)
      const title = form.title.trim() || [form.type, hosts.join(' & ')].filter(Boolean).join(' ')

      const res = await fetch('/api/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-csrf-token': (await getCsrfToken()) ?? csrfToken ?? '' },
        credentials: 'include',
        body: JSON.stringify({
          title,
          hosts,
          dateTime: new Date(`${form.date}T${form.time || '00:00'}`).toISOString(),
          venueName: form.venueName,
          address: form.address,
          budgetTotal: form.budgetTotal ? Number(form.budgetTotal.replace(/\./g, '').replace(',', '.')) : 0,
        }),
      })
      const json = (await res.json().catch(() => ({}))) as { event?: { id: string }; error?: string }
      if (!res.ok || !json.event) throw new Error(json.error ?? 'Não foi possível criar o evento.')

      // Recarrega para a sessão já vir com o novo evento
      window.location.assign(`/events/${json.event.id}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível criar o evento.')
      setSubmitting(false)
    }
  }

  return (
    <LoginShell
      title={hasEvents ? 'Novo evento' : 'Vamos criar seu evento'}
      description="Só o essencial agora. Você pode ajustar tudo depois nas configurações."
      footer={
        hasEvents ? (
          <Link href="/login/select-event" className="inline-flex items-center gap-1 font-medium hover:underline">
            <ArrowLeft className="size-4" /> Voltar para meus eventos
          </Link>
        ) : null
      }
    >
      <form className="space-y-4 pb-2" onSubmit={handleSubmit} noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="type">Tipo</Label>
            <select
              id="type"
              value={form.type}
              onChange={update('type')}
              className="h-11 w-full rounded-xl border border-input bg-white px-3 text-sm"
            >
              {EVENT_TYPES.map((type) => (
                <option key={type}>{type}</option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="hosts">Anfitriões</Label>
            <Input id="hosts" placeholder="Ex.: Ana & Pedro" value={form.hosts} onChange={update('hosts')} />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="title">Nome do evento</Label>
          <Input
            id="title"
            placeholder={`${form.type} ${form.hosts}`.trim() || 'Ex.: Casamento Ana & Pedro'}
            value={form.title}
            onChange={update('title')}
          />
          <p className="text-xs text-muted-foreground">Se deixar em branco, usamos o tipo + anfitriões.</p>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label htmlFor="date">Data</Label>
            <Input id="date" type="date" required value={form.date} onChange={update('date')} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="time">Horário</Label>
            <Input id="time" type="time" value={form.time} onChange={update('time')} />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="venueName">Local</Label>
          <Input id="venueName" placeholder="Ex.: Espaço Jardim" required value={form.venueName} onChange={update('venueName')} />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="address">Endereço</Label>
          <Input
            id="address"
            placeholder="Rua, número, bairro, cidade"
            required
            value={form.address}
            onChange={update('address')}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="budgetTotal">Orçamento total (opcional)</Label>
          <Input
            id="budgetTotal"
            inputMode="decimal"
            placeholder="Ex.: 50.000"
            value={form.budgetTotal}
            onChange={update('budgetTotal')}
          />
        </div>

        {error && (
          <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">
            {error}
          </p>
        )}

        <Button type="submit" className="h-11 w-full rounded-xl" disabled={submitting || !csrfToken}>
          {submitting && <Loader2 className="mr-2 size-4 animate-spin" />}
          Criar evento
        </Button>
      </form>
    </LoginShell>
  )
}
