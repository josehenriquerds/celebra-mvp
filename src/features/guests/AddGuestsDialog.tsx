'use client'

import { Loader2, UserPlus } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'

interface AddGuestsDialogProps {
  eventId: string
  open: boolean
  onOpenChange: (open: boolean) => void
  onAdded: () => void
}

type Mode = 'single' | 'list'

const RELATIONS = [
  { value: 'familia', label: 'Família' },
  { value: 'amigo', label: 'Amigo(a)' },
  { value: 'trabalho', label: 'Trabalho' },
  { value: 'fornecedor', label: 'Fornecedor' },
]

const EMPTY = { fullName: '', phone: '', email: '', relation: 'amigo', householdLabel: '', seats: 1, children: 0, isVip: false }

/** Interpreta "Nome; telefone; família" (ou separado por vírgula/tab), uma pessoa por linha. */
export function parseGuestList(text: string) {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      // Tab (planilha) ou ponto e vírgula; se não houver, vírgula
      const separator = line.includes('\t') ? '\t' : line.includes(';') ? ';' : ','
      const [fullName = '', phone = '', householdLabel = ''] = line.split(separator).map((p) => p.trim())
      return { fullName, phone, householdLabel }
    })
    .filter((guest) => guest.fullName.length >= 2)
}

export function AddGuestsDialog({ eventId, open, onOpenChange, onAdded }: AddGuestsDialogProps) {
  const [mode, setMode] = useState<Mode>('single')
  const [form, setForm] = useState(EMPTY)
  const [listText, setListText] = useState('')
  const [saving, setSaving] = useState(false)
  const [result, setResult] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null)

  const parsedList = mode === 'list' ? parseGuestList(listText) : []

  async function submit(addAnother = false) {
    setSaving(true)
    setResult(null)
    try {
      const body =
        mode === 'single'
          ? {
              ...form,
              seats: Number(form.seats) || 1,
              children: Number(form.children) || 0,
            }
          : { guests: parsedList }

      const res = await fetch(`/api/events/${eventId}/guests`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const json = (await res.json().catch(() => ({}))) as {
        created?: Array<{ fullName: string }>
        skipped?: Array<{ fullName: string; reason: string }>
        error?: string
      }
      if (!res.ok) throw new Error(json.error ?? 'Não foi possível adicionar.')

      const created = json.created?.length ?? 0
      const skipped = json.skipped ?? []
      onAdded()

      if (skipped.length > 0) {
        setResult({
          kind: created > 0 ? 'ok' : 'error',
          text: `${created} adicionado(s). Não adicionados: ${skipped.map((s) => `${s.fullName} (${s.reason})`).join(', ')}`,
        })
        return
      }

      setResult({ kind: 'ok', text: `${created} convidado(s) adicionado(s).` })
      if (mode === 'single') {
        setForm(addAnother ? { ...EMPTY, relation: form.relation, householdLabel: form.householdLabel } : EMPTY)
        if (!addAnother) onOpenChange(false)
      } else {
        setListText('')
      }
    } catch (error) {
      setResult({ kind: 'error', text: error instanceof Error ? error.message : 'Não foi possível adicionar.' })
    } finally {
      setSaving(false)
    }
  }

  const canSubmit = mode === 'single' ? form.fullName.trim().length >= 2 : parsedList.length > 0

  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        onOpenChange(value)
        if (!value) setResult(null)
      }}
    >
      <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <UserPlus className="size-5" /> Adicionar convidados
          </DialogTitle>
          <DialogDescription>Depois é só gerar o link de convite de cada um.</DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-2 gap-1 rounded-2xl bg-muted p-1" role="tablist">
          {(['single', 'list'] as const).map((value) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={mode === value}
              onClick={() => {
                setMode(value)
                setResult(null)
              }}
              className={cn(
                'rounded-xl px-3 py-2 text-sm font-medium transition',
                mode === value ? 'bg-white shadow-sm' : 'text-muted-foreground'
              )}
            >
              {value === 'single' ? 'Um convidado' : 'Colar lista'}
            </button>
          ))}
        </div>

        {mode === 'single' ? (
          <form
            id="add-guest-form"
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault()
              void submit()
            }}
          >
            <div className="space-y-1.5">
              <Label htmlFor="guest-name">Nome completo</Label>
              <Input
                id="guest-name"
                autoFocus
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="guest-phone">Telefone (opcional)</Label>
                <Input
                  id="guest-phone"
                  inputMode="tel"
                  placeholder="(27) 99999-0000"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="guest-email">E-mail (opcional)</Label>
                <Input
                  id="guest-email"
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="guest-relation">Relação</Label>
                <select
                  id="guest-relation"
                  value={form.relation}
                  onChange={(e) => setForm({ ...form, relation: e.target.value })}
                  className="h-10 w-full rounded-xl border border-input bg-white px-3 text-sm"
                >
                  {RELATIONS.map((r) => (
                    <option key={r.value} value={r.value}>
                      {r.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="guest-household">Família / grupo (opcional)</Label>
                <Input
                  id="guest-household"
                  placeholder="Ex.: Família Silva"
                  value={form.householdLabel}
                  onChange={(e) => setForm({ ...form, householdLabel: e.target.value })}
                />
              </div>
            </div>
            <div className="grid grid-cols-3 items-end gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="guest-seats">Lugares</Label>
                <Input
                  id="guest-seats"
                  type="number"
                  min={1}
                  value={form.seats}
                  onChange={(e) => setForm({ ...form, seats: Number(e.target.value) })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="guest-children">Crianças</Label>
                <Input
                  id="guest-children"
                  type="number"
                  min={0}
                  value={form.children}
                  onChange={(e) => setForm({ ...form, children: Number(e.target.value) })}
                />
              </div>
              <label className="flex h-10 items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={form.isVip}
                  onChange={(e) => setForm({ ...form, isVip: e.target.checked })}
                  className="size-4"
                />
                VIP
              </label>
            </div>
          </form>
        ) : (
          <div className="space-y-2">
            <Label htmlFor="guest-list">Uma pessoa por linha: nome; telefone; família</Label>
            <Textarea
              id="guest-list"
              rows={8}
              placeholder={'Maria Souza; (27) 99999-1111; Família Souza\nJoão Souza; ; Família Souza\nCarla Lima'}
              value={listText}
              onChange={(e) => setListText(e.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              Dá para colar direto de uma planilha. {parsedList.length > 0 && `${parsedList.length} pessoa(s) reconhecida(s).`}
            </p>
          </div>
        )}

        {result && (
          <p
            role="status"
            className={cn(
              'rounded-xl px-3 py-2 text-sm',
              result.kind === 'ok' ? 'bg-emerald-50 text-emerald-800' : 'bg-rose-50 text-rose-700'
            )}
          >
            {result.text}
          </p>
        )}

        <DialogFooter className="gap-2">
          {mode === 'single' && (
            <Button variant="outline" disabled={!canSubmit || saving} onClick={() => void submit(true)}>
              Salvar e adicionar outro
            </Button>
          )}
          <Button disabled={!canSubmit || saving} onClick={() => void submit()}>
            {saving && <Loader2 className="mr-2 size-4 animate-spin" />}
            {mode === 'single' ? 'Adicionar' : `Adicionar ${parsedList.length || ''}`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
