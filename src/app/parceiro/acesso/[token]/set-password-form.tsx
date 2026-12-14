'use client'

import { KeyRound, Loader2 } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

export function SetPartnerPasswordForm({ token, companyName }: { token: string; companyName: string }) {
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    if (password !== confirm) return setError('As senhas não conferem')
    setLoading(true)
    setError(null)
    const response = await fetch('/api/partner-auth/access', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token, password }),
    })
    const body = (await response.json().catch(() => ({}))) as { error?: string }
    if (!response.ok) {
      setError(body.error ?? 'Não foi possível salvar a senha')
      setLoading(false)
      return
    }
    window.location.replace('/parceiro')
  }

  return (
    <Card padding="none" className="w-full max-w-md">
      <CardContent className="space-y-6 p-8">
        <div className="space-y-2 text-center">
          <div className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <KeyRound className="size-6" />
          </div>
          <h1 className="text-2xl font-semibold">Crie sua senha</h1>
          <p className="text-sm text-muted-foreground">Acesso da {companyName} à área do fornecedor Celebre.</p>
        </div>
        <form className="space-y-4" onSubmit={submit}>
          <div className="space-y-1.5">
            <Label htmlFor="new-password">Nova senha</Label>
            <Input id="new-password" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
            <p className="text-xs text-muted-foreground">Mínimo 8 caracteres, com uma letra maiúscula e um número.</p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="confirm-password">Repita a senha</Label>
            <Input id="confirm-password" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required />
          </div>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <Button type="submit" variant="default" className="w-full" disabled={loading}>
            {loading && <Loader2 className="mr-2 size-4 animate-spin" />}
            Salvar e entrar
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}
