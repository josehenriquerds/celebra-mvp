'use client'

import { Loader2, Store } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

export default function PartnerLoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    setLoading(true)
    setError(null)
    try {
      const response = await fetch('/api/partner-auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      })
      const body = (await response.json().catch(() => ({}))) as { error?: string }
      if (!response.ok) throw new Error(body.error ?? 'Não foi possível entrar')
      const next = new URLSearchParams(window.location.search).get('next')
      window.location.replace(next && next.startsWith('/parceiro') ? next : '/parceiro')
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Erro ao entrar')
      setLoading(false)
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 py-12">
      <Card padding="none" className="w-full max-w-md">
        <CardContent className="space-y-6 p-8">
          <div className="space-y-2 text-center">
            <div className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <Store className="size-6" />
            </div>
            <h1 className="text-2xl font-semibold">Área do fornecedor</h1>
            <p className="text-sm text-muted-foreground">
              Responda pedidos de orçamento, acompanhe avaliações e mantenha seu perfil em dia.
            </p>
          </div>
          <form className="space-y-4" onSubmit={submit}>
            <div className="space-y-1.5">
              <Label htmlFor="partner-email">E-mail</Label>
              <Input id="partner-email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="partner-password">Senha</Label>
              <Input
                id="partner-password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
            <Button type="submit" variant="default" className="w-full" disabled={loading}>
              {loading && <Loader2 className="mr-2 size-4 animate-spin" />}
              Entrar
            </Button>
          </form>
          <div className="space-y-1 text-center text-sm text-muted-foreground">
            <p>
              Ainda não é parceiro?{' '}
              <Link href="/partners/apply" className="font-medium text-primary hover:underline">
                Cadastre sua empresa
              </Link>
            </p>
            <p>Esqueceu a senha? Peça um novo link de acesso a parceiros@celebre.app.</p>
          </div>
        </CardContent>
      </Card>
    </main>
  )
}
