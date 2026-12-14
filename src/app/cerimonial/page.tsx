'use client'

import { useQuery, useQueryClient } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import {
  AlertCircle,
  ArrowRight,
  Briefcase,
  CalendarClock,
  CheckCircle2,
  Inbox,
  ListChecks,
  Loader2,
  Plus,
  Sparkles,
  Users,
} from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { showToast } from '@/components/ui/use-toast'
import { formatDateBR } from '@/lib/format/money'

interface Overview {
  host: { name: string; isPlanner: boolean; businessName: string | null }
  totals: { events: number; upcoming: number; guests: number; openTasks: number; quotesAwaiting: number }
  events: Array<{
    id: string
    title: string
    date: string
    venueName: string
    daysLeft: number
    roleLabel: string
    guestsTotal: number
    guestsConfirmed: number
    openTasks: number
    quotesAwaiting: number
  }>
  agenda: Array<{ id: string; title: string; dueAt: string | null; overdue: boolean; eventId: string; eventTitle: string }>
}

function countdown(daysLeft: number) {
  if (daysLeft < 0) return 'Realizado'
  if (daysLeft === 0) return 'É hoje!'
  if (daysLeft === 1) return 'Amanhã'
  return `Faltam ${daysLeft} dias`
}

export default function PlannerDashboardPage() {
  const queryClient = useQueryClient()
  const { data, isLoading, isError } = useQuery({
    queryKey: ['planner-overview'],
    queryFn: async () => {
      const response = await fetch('/api/planner/overview')
      if (!response.ok) throw new Error('Falha ao carregar')
      return (await response.json()) as Overview
    },
  })
  const [businessName, setBusinessName] = useState('')
  const [saving, setSaving] = useState(false)
  const [opening, setOpening] = useState<string | null>(null)

  async function activate(isPlanner: boolean) {
    setSaving(true)
    const response = await fetch('/api/planner/profile', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isPlanner, businessName: businessName || data?.host.businessName || null }),
    })
    setSaving(false)
    if (!response.ok) {
      showToast({ title: 'Não foi possível salvar', variant: 'destructive' })
      return
    }
    showToast({ title: isPlanner ? 'Modo cerimonialista ativado' : 'Modo cerimonialista desativado' })
    await queryClient.invalidateQueries({ queryKey: ['planner-overview'] })
  }

  async function openEvent(eventId: string, path = '') {
    setOpening(eventId)
    const response = await fetch('/api/planner/open', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ eventId }),
    })
    if (!response.ok) {
      setOpening(null)
      showToast({ title: 'Sem acesso a este evento', variant: 'destructive' })
      return
    }
    window.location.assign(`/events/${eventId}${path}`)
  }

  if (isError) {
    return (
      <div className="mx-auto max-w-3xl p-8">
        <Card>
          <CardContent className="p-6 text-sm">Não foi possível carregar seus eventos. Tente novamente.</CardContent>
        </Card>
      </div>
    )
  }

  const kpis = data
    ? [
        { label: 'Eventos ativos', value: data.totals.upcoming, icon: CalendarClock },
        { label: 'Convidados', value: data.totals.guests, icon: Users },
        { label: 'Tarefas abertas', value: data.totals.openTasks, icon: ListChecks },
        { label: 'Orçamentos p/ decidir', value: data.totals.quotesAwaiting, icon: Inbox },
      ]
    : []

  return (
    <div className="min-h-screen bg-gradient-to-b from-background to-muted/40">
      <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-8 lg:py-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-primary">
              <Briefcase className="size-3.5" /> Modo cerimonialista
            </p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">
              {data?.host.businessName || (data ? `Olá, ${data.host.name.split(' ')[0]}` : 'Seus eventos')}
            </h1>
            <p className="text-sm text-muted-foreground">Todos os eventos que você organiza ou assessora, num só lugar.</p>
          </div>
          <div className="flex gap-2">
            <Button asChild variant="outline">
              <Link href="/login/select-event">Trocar evento</Link>
            </Button>
            <Button asChild variant="default">
              <Link href="/events/new">
                <Plus className="mr-1.5 size-4" /> Novo evento
              </Link>
            </Button>
          </div>
        </div>

        {data && !data.host.isPlanner && (
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
            <Card className="border-primary/30 bg-primary/5">
              <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-end">
                <div className="flex-1 space-y-1">
                  <p className="flex items-center gap-2 font-medium">
                    <Sparkles className="size-4 text-primary" /> Você assessora eventos de clientes?
                  </p>
                  <p className="text-sm text-muted-foreground">
                    Ative o modo cerimonialista para ver todos os eventos aqui e entrar direto neste painel ao fazer login.
                    Seus clientes convidam você pela tela <strong>Equipe</strong> do evento.
                  </p>
                  <div className="max-w-sm space-y-1.5 pt-2">
                    <Label htmlFor="planner-business">Nome da sua assessoria (opcional)</Label>
                    <Input
                      id="planner-business"
                      placeholder="Ex.: Ana Lima Cerimonial"
                      value={businessName}
                      onChange={(e) => setBusinessName(e.target.value)}
                    />
                  </div>
                </div>
                <Button variant="default" disabled={saving} onClick={() => activate(true)}>
                  {saving && <Loader2 className="mr-2 size-4 animate-spin" />}
                  Ativar modo cerimonialista
                </Button>
              </CardContent>
            </Card>
          </motion.div>
        )}

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {isLoading
            ? Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-2xl" />)
            : kpis.map((kpi, index) => (
                <motion.div
                  key={kpi.label}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.05 }}
                >
                  <Card className="h-full">
                    <CardContent className="flex items-center gap-3 p-4">
                      <div className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                        <kpi.icon className="size-5" />
                      </div>
                      <div>
                        <p className="text-2xl font-semibold tabular-nums">{kpi.value}</p>
                        <p className="text-xs text-muted-foreground">{kpi.label}</p>
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              ))}
        </div>

        <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
          <section className="space-y-3" aria-labelledby="planner-events">
            <h2 id="planner-events" className="text-lg font-semibold">
              Eventos
            </h2>
            {isLoading && <Skeleton className="h-40 rounded-2xl" />}
            {data && data.events.length === 0 && (
              <Card>
                <CardContent className="p-6 text-sm text-muted-foreground">
                  Nenhum evento ainda. Crie um evento ou peça ao cliente um link de convite da equipe.
                </CardContent>
              </Card>
            )}
            <div className="grid gap-3 sm:grid-cols-2">
              {data?.events.map((event, index) => {
                const rate = event.guestsTotal ? Math.round((event.guestsConfirmed / event.guestsTotal) * 100) : 0
                return (
                  <motion.div
                    key={event.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.05 * index }}
                  >
                    <Card className="h-full transition-shadow hover:shadow-md" data-testid="planner-event">
                      <CardContent className="flex h-full flex-col gap-3 p-5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="truncate font-semibold">{event.title}</p>
                            <p className="truncate text-xs text-muted-foreground">
                              {formatDateBR(event.date)} · {event.venueName}
                            </p>
                          </div>
                          <Badge variant={event.daysLeft < 0 ? 'secondary' : 'default'} className="shrink-0">
                            {countdown(event.daysLeft)}
                          </Badge>
                        </div>
                        <div>
                          <div className="mb-1 flex justify-between text-xs text-muted-foreground">
                            <span>
                              {event.guestsConfirmed}/{event.guestsTotal} confirmados
                            </span>
                            <span>{rate}%</span>
                          </div>
                          <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                            <motion.div
                              className="h-full rounded-full bg-primary"
                              initial={{ width: 0 }}
                              animate={{ width: `${rate}%` }}
                              transition={{ duration: 0.6, ease: 'easeOut' }}
                            />
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-1.5 text-xs">
                          <Badge variant="outline">{event.roleLabel}</Badge>
                          {event.openTasks > 0 && <Badge variant="outline">{event.openTasks} tarefas abertas</Badge>}
                          {event.quotesAwaiting > 0 && (
                            <button
                              type="button"
                              onClick={() => openEvent(event.id, '/vendors/quotes')}
                              className="rounded-full bg-amber-100 px-2 py-0.5 font-medium text-amber-900 hover:bg-amber-200"
                            >
                              {event.quotesAwaiting} orçamento(s) para decidir
                            </button>
                          )}
                        </div>
                        <Button
                          className="mt-auto w-full"
                          variant="outline"
                          disabled={opening === event.id}
                          onClick={() => openEvent(event.id)}
                          aria-label={`Abrir ${event.title}`}
                        >
                          {opening === event.id ? (
                            <Loader2 className="mr-2 size-4 animate-spin" />
                          ) : (
                            <ArrowRight className="mr-2 size-4" />
                          )}
                          Abrir
                        </Button>
                      </CardContent>
                    </Card>
                  </motion.div>
                )
              })}
            </div>
          </section>

          <section className="space-y-3" aria-labelledby="planner-agenda">
            <h2 id="planner-agenda" className="text-lg font-semibold">
              Agenda (30 dias)
            </h2>
            <Card>
              <CardContent className="space-y-1 p-3">
                {isLoading && <Skeleton className="h-32 rounded-xl" />}
                {data && data.agenda.length === 0 && (
                  <p className="flex items-center gap-2 p-3 text-sm text-muted-foreground">
                    <CheckCircle2 className="size-4 text-emerald-600" /> Nada com prazo nos próximos 30 dias.
                  </p>
                )}
                {data?.agenda.map((task) => (
                  <button
                    key={task.id}
                    type="button"
                    onClick={() => openEvent(task.eventId, '/tasks')}
                    className="flex w-full items-start gap-3 rounded-xl p-2.5 text-left transition-colors hover:bg-muted"
                  >
                    {task.overdue ? (
                      <AlertCircle className="mt-0.5 size-4 shrink-0 text-red-600" />
                    ) : (
                      <ListChecks className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{task.title}</span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {task.eventTitle} · {task.dueAt ? formatDateBR(task.dueAt) : ''}
                        {task.overdue && <span className="text-red-600"> · atrasada</span>}
                      </span>
                    </span>
                  </button>
                ))}
              </CardContent>
            </Card>
            {data?.host.isPlanner && (
              <button
                type="button"
                className="text-xs text-muted-foreground underline-offset-2 hover:underline"
                onClick={() => activate(false)}
              >
                Desativar modo cerimonialista
              </button>
            )}
          </section>
        </div>
      </div>
    </div>
  )
}
