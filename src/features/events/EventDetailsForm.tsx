'use client'

import { useQueryClient } from '@tanstack/react-query'
import { getCsrfToken } from 'next-auth/react'
import { useEffect, useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { showToast } from '@/components/ui/use-toast'

interface EventDetails {
  title: string
  dateTime: string
  venueName: string
  address: string
  budgetTotal: number
  hosts: string[]
}

interface FormState {
  title: string
  date: string
  time: string
  venueName: string
  address: string
  budgetTotal: string
  hosts: string
}

function pad(value: number) {
  return String(value).padStart(2, '0')
}

function toFormState(event: EventDetails): FormState {
  const date = new Date(event.dateTime)
  return {
    title: event.title,
    date: `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`,
    time: `${pad(date.getHours())}:${pad(date.getMinutes())}`,
    venueName: event.venueName,
    address: event.address,
    budgetTotal: event.budgetTotal ? String(event.budgetTotal) : '',
    hosts: event.hosts.join(' & '),
  }
}

export function EventDetailsForm({ eventId }: { eventId: string }) {
  const queryClient = useQueryClient()
  const [form, setForm] = useState<FormState | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let active = true
    fetch(`/api/events/${eventId}`)
      .then(async (res) => {
        if (!res.ok) throw new Error('Não foi possível carregar o evento')
        return (await res.json()) as EventDetails
      })
      .then((event) => active && setForm(toFormState(event)))
      .catch((error: Error) => active && setLoadError(error.message))
    return () => {
      active = false
    }
  }, [eventId])

  const update =
    (key: keyof FormState) => (e: React.ChangeEvent<HTMLInputElement>) =>
      setForm((prev) => (prev ? { ...prev, [key]: e.target.value } : prev))

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!form) return
    setSaving(true)
    try {
      const csrfToken = (await getCsrfToken()) ?? ''
      const res = await fetch(`/api/events/${eventId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'x-csrf-token': csrfToken },
        body: JSON.stringify({
          title: form.title,
          dateTime: new Date(`${form.date}T${form.time || '00:00'}`).toISOString(),
          venueName: form.venueName,
          address: form.address,
          budgetTotal: form.budgetTotal ? Number(form.budgetTotal) : 0,
          hosts: form.hosts
            .split(/&|,| e /)
            .map((name) => name.trim())
            .filter(Boolean),
        }),
      })
      const data = (await res.json().catch(() => ({}))) as { error?: string }
      if (!res.ok) throw new Error(data.error ?? 'Não foi possível salvar')
      await queryClient.invalidateQueries({ queryKey: ['events'] })
      showToast({ title: 'Dados do evento salvos' })
    } catch (error) {
      showToast({
        title: 'Erro ao salvar',
        description: error instanceof Error ? error.message : undefined,
        variant: 'destructive',
      })
    } finally {
      setSaving(false)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="font-heading">Dados do evento</CardTitle>
        <CardDescription>
          Nome, data, local e orçamento aparecem no painel e no convite dos convidados.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {loadError && <p className="text-sm text-red-600">{loadError}</p>}
        {!form && !loadError && <p className="text-sm text-muted-foreground">Carregando…</p>}
        {form && (
          <form onSubmit={handleSubmit} className="grid gap-4 md:grid-cols-2">
            <div className="space-y-1.5 md:col-span-2">
              <Label htmlFor="event-title">Nome do evento</Label>
              <Input id="event-title" value={form.title} onChange={update('title')} required />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="event-hosts">Anfitriões</Label>
              <Input
                id="event-hosts"
                value={form.hosts}
                onChange={update('hosts')}
                placeholder="Ex.: Ana & Pedro"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="event-budget">Orçamento total (R$)</Label>
              <Input
                id="event-budget"
                type="number"
                min={0}
                step="0.01"
                inputMode="decimal"
                value={form.budgetTotal}
                onChange={update('budgetTotal')}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="event-date">Data</Label>
              <Input id="event-date" type="date" value={form.date} onChange={update('date')} required />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="event-time">Horário</Label>
              <Input id="event-time" type="time" value={form.time} onChange={update('time')} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="event-venue">Local</Label>
              <Input id="event-venue" value={form.venueName} onChange={update('venueName')} required />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="event-address">Endereço</Label>
              <Input id="event-address" value={form.address} onChange={update('address')} required />
            </div>
            <div className="md:col-span-2">
              <Button type="submit" disabled={saving}>
                {saving ? 'Salvando…' : 'Salvar dados do evento'}
              </Button>
            </div>
          </form>
        )}
      </CardContent>
    </Card>
  )
}
