'use client'

import { useQuery, useQueryClient } from '@tanstack/react-query'
import { AnimatePresence, motion } from 'framer-motion'
import { Check, Copy, Link2, Loader2, LogOut, Trash2, UserPlus, Users } from 'lucide-react'
import { useParams } from 'next/navigation'
import { useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { showToast } from '@/components/ui/use-toast'
import { formatDateBR } from '@/lib/format/money'

type Role = 'OWNER' | 'ADMIN' | 'STAFF'

interface TeamData {
  myRole: Role | null
  members: Array<{
    hostId: string
    name: string
    email: string | null
    businessName: string | null
    role: Role
    roleLabel: string
    isMe: boolean
  }>
  invites: Array<{ id: string; role: Role; roleLabel: string; label: string | null; expiresAt: string }>
}

const ROLE_HELP: Record<Exclude<Role, 'OWNER'>, string> = {
  ADMIN: 'Edita tudo do evento, inclusive dados e preferências. Ideal para cerimonialista ou noivo(a).',
  STAFF: 'Ajuda no dia a dia: convidados, mesas, tarefas e check-in.',
}

export default function EventTeamPage() {
  const params = useParams()
  const eventId = params.id as string
  const queryClient = useQueryClient()
  const { data, isLoading } = useQuery({
    queryKey: ['event-team', eventId],
    queryFn: async () => (await (await fetch(`/api/events/${eventId}/team`)).json()) as TeamData,
  })
  const [role, setRole] = useState<'ADMIN' | 'STAFF'>('ADMIN')
  const [label, setLabel] = useState('')
  const [creating, setCreating] = useState(false)
  const [lastLink, setLastLink] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  const canManage = data?.myRole === 'OWNER' || data?.myRole === 'ADMIN'
  const isOwner = data?.myRole === 'OWNER'
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['event-team', eventId] })

  async function createInvite(event: React.FormEvent) {
    event.preventDefault()
    setCreating(true)
    const response = await fetch(`/api/events/${eventId}/team/invites`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role, label: label || null }),
    })
    const body = (await response.json().catch(() => ({}))) as { url?: string; error?: string }
    setCreating(false)
    if (!response.ok || !body.url) {
      showToast({ title: 'Não foi possível criar o convite', description: body.error, variant: 'destructive' })
      return
    }
    setLastLink(body.url)
    setCopied(false)
    setLabel('')
    await refresh()
  }

  async function copy() {
    if (!lastLink) return
    try {
      await navigator.clipboard.writeText(lastLink)
      setCopied(true)
      showToast({ title: 'Link copiado', description: 'Envie para a pessoa por WhatsApp, e-mail ou mensagem.' })
    } catch {
      showToast({ title: 'Copie o link manualmente' })
    }
  }

  async function call(url: string, init: RequestInit, success: string) {
    const response = await fetch(url, init)
    const body = (await response.json().catch(() => ({}))) as { error?: string; left?: boolean }
    if (!response.ok) {
      showToast({ title: 'Não foi possível concluir', description: body.error, variant: 'destructive' })
      return
    }
    showToast({ title: success })
    if (body.left) {
      window.location.replace('/login/select-event')
      return
    }
    await refresh()
  }

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6 px-4 py-6 sm:px-6 lg:py-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Equipe do evento</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Convide co-organizadores, cerimonialista e ajudantes. Cada pessoa usa o próprio login.
        </p>
      </div>

      {canManage && (
        <Card padding="none">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <UserPlus className="size-5 text-primary" /> Convidar pessoa
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 px-6 pb-6">
            <form className="space-y-4" onSubmit={createInvite}>
              <div className="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Papel">
                {(['ADMIN', 'STAFF'] as const).map((option) => {
                  const disabled = option === 'ADMIN' && !isOwner
                  return (
                    <button
                      key={option}
                      type="button"
                      role="radio"
                      aria-checked={role === option}
                      disabled={disabled}
                      onClick={() => setRole(option)}
                      className={`rounded-2xl border p-4 text-left transition-all active:scale-[0.99] disabled:opacity-50 ${
                        role === option ? 'border-primary bg-primary/5 ring-1 ring-primary' : 'hover:border-primary/40'
                      }`}
                    >
                      <p className="font-medium">{option === 'ADMIN' ? 'Co-organizador(a)' : 'Equipe'}</p>
                      <p className="mt-1 text-xs text-muted-foreground">{ROLE_HELP[option]}</p>
                    </button>
                  )
                })}
              </div>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
                <div className="flex-1 space-y-1.5">
                  <Label htmlFor="invite-label">Para quem? (opcional)</Label>
                  <Input id="invite-label" placeholder="Ex.: Ana, cerimonialista" value={label} onChange={(e) => setLabel(e.target.value)} />
                </div>
                <Button type="submit" variant="default" disabled={creating}>
                  {creating ? <Loader2 className="mr-2 size-4 animate-spin" /> : <Link2 className="mr-2 size-4" />}
                  Gerar link de convite
                </Button>
              </div>
            </form>
            <AnimatePresence>
              {lastLink && (
                <motion.div
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="flex flex-col gap-2 rounded-2xl bg-muted/60 p-3 sm:flex-row sm:items-center"
                >
                  <Input readOnly value={lastLink} aria-label="Link do convite" onFocus={(e) => e.currentTarget.select()} className="text-xs" />
                  <Button type="button" variant="outline" onClick={copy}>
                    {copied ? <Check className="mr-2 size-4" /> : <Copy className="mr-2 size-4" />}
                    {copied ? 'Copiado' : 'Copiar'}
                  </Button>
                </motion.div>
              )}
            </AnimatePresence>
          </CardContent>
        </Card>
      )}

      <Card padding="none">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Users className="size-5 text-primary" /> Membros
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 px-6 pb-6">
          {isLoading && <Skeleton className="h-24 rounded-2xl" />}
          {data?.members.map((member) => (
            <div key={member.hostId} className="flex flex-wrap items-center gap-3 rounded-2xl border p-3">
              <div className="flex size-9 items-center justify-center rounded-full bg-primary/10 text-sm font-medium text-primary">
                {member.name.slice(0, 1).toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">
                  {member.name} {member.isMe && <span className="text-xs text-muted-foreground">(você)</span>}
                </p>
                <p className="truncate text-xs text-muted-foreground">
                  {[member.businessName, member.email].filter(Boolean).join(' · ')}
                </p>
              </div>
              {isOwner && !member.isMe ? (
                <select
                  aria-label={`Papel de ${member.name}`}
                  value={member.role}
                  onChange={(e) =>
                    call(
                      `/api/events/${eventId}/team/members/${member.hostId}`,
                      { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ role: e.target.value }) },
                      'Papel atualizado'
                    )
                  }
                  className="h-9 rounded-xl border bg-background px-2 text-sm"
                >
                  <option value="OWNER">Organizador(a)</option>
                  <option value="ADMIN">Co-organizador(a)</option>
                  <option value="STAFF">Equipe</option>
                </select>
              ) : (
                <Badge variant="secondary">{member.roleLabel}</Badge>
              )}
              {isOwner && !member.isMe && (
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Remover ${member.name}`}
                  onClick={() => call(`/api/events/${eventId}/team/members/${member.hostId}`, { method: 'DELETE' }, 'Membro removido')}
                >
                  <Trash2 className="size-4" />
                </Button>
              )}
              {member.isMe && member.role !== 'OWNER' && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => call(`/api/events/${eventId}/team/members/${member.hostId}`, { method: 'DELETE' }, 'Você saiu da equipe')}
                >
                  <LogOut className="mr-1 size-4" /> Sair
                </Button>
              )}
            </div>
          ))}
        </CardContent>
      </Card>

      {canManage && data && data.invites.length > 0 && (
        <Card padding="none">
          <CardHeader>
            <CardTitle className="text-lg">Convites pendentes</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 px-6 pb-6">
            {data.invites.map((invite) => (
              <div key={invite.id} className="flex flex-wrap items-center gap-3 rounded-2xl border border-dashed p-3 text-sm">
                <span className="font-medium">{invite.label ?? 'Sem nome'}</span>
                <Badge variant="secondary">{invite.roleLabel}</Badge>
                <span className="text-xs text-muted-foreground">vale até {formatDateBR(invite.expiresAt)}</span>
                <Button
                  variant="ghost"
                  size="sm"
                  className="ml-auto"
                  onClick={() => call(`/api/events/${eventId}/team/invites/${invite.id}`, { method: 'DELETE' }, 'Convite cancelado')}
                >
                  Cancelar
                </Button>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  )
}
