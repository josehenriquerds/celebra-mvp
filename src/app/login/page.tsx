'use client'

import { Eye, EyeOff, Loader2 } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { getCsrfToken } from 'next-auth/react'
import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { IMaskInput } from 'react-imask'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { LoginShell } from './_components/LoginShell'
import { redirectAfterLogin } from './_lib/redirect-after-login'
import { safeParseJson } from './_lib/safe-parse-json'
import './login.css'

type LoginFormValues = {
  identifier: string
  password: string
}

export default function LoginPage() {
  const router = useRouter()
  const [csrfToken, setCsrfToken] = useState<string>()
  const [loading, setLoading] = useState(false)
  const [serverError, setServerError] = useState<string | null>(null)
  const [showPassword, setShowPassword] = useState(false)
  const [isPhone, setIsPhone] = useState(false)

  const form = useForm<LoginFormValues>({
    defaultValues: {
      identifier: '',
      password: '',
    },
  })

  useEffect(() => {
    getCsrfToken().then((token) => setCsrfToken(token ?? undefined))
  }, [])

  // Detecta se é telefone ou email
  const handleIdentifierChange = (value: string) => {
    const cleanValue = value.replace(/\D/g, '')
    setIsPhone(cleanValue.length > 0 && /^\+?\d+/.test(value))
    form.setValue('identifier', value)
  }

  const isSubmitDisabled = loading || !csrfToken

  const handleSubmit = async (values: LoginFormValues) => {
    if (!csrfToken) return
    setLoading(true)
    setServerError(null)

    try {
      // Determina se é email ou telefone e formata adequadamente
      const loginData = isPhone
        ? { phone: values.identifier, password: values.password }
        : { email: values.identifier, password: values.password }

      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-csrf-token': (await getCsrfToken()) ?? csrfToken,
        },
        credentials: 'include',
        body: JSON.stringify(loginData),
      })

      const data = await safeParseJson<{ session?: unknown; error?: string }>(response)

      if (!response.ok) {
        throw new Error(data?.error ?? 'Não foi possível autenticar.')
      }

      if (!data?.session) {
        throw new Error('Resposta inválida do servidor.')
      }

      redirectAfterLogin(router, data.session as any)
    } catch (error) {
      setServerError(error instanceof Error ? error.message : 'Erro inesperado. Tente novamente.')
    } finally {
      setLoading(false)
    }
  }

  const onSubmit = form.handleSubmit(async (values) => {
    await handleSubmit(values)
  })

  return (
    <LoginShell
      title="Entrar na conta"
      description="Acesse sua conta para gerenciar seus eventos"
      footer={
        <div className="space-y-2">
          <p>
            Esqueceu a senha?{' '}
            <Link
              href="mailto:suporte@celebre.app"
              className="font-semibold text-[#2d5016] transition-opacity hover:opacity-70"
            >
              Fale com o suporte
            </Link>
          </p>
          <p>
            Ainda não tem conta?{' '}
            <Link
              href="/signup"
              className="font-semibold text-[#2d5016] transition-opacity hover:opacity-70"
            >
              Criar conta
            </Link>
          </p>
        </div>
      }
    >
      <form className="space-y-5" onSubmit={onSubmit} noValidate>
        <div className="space-y-2">
          <Label htmlFor="identifier" className="font-medium text-gray-700">
            E-mail ou Telefone
          </Label>
          {isPhone ? (
            <IMaskInput
              id="identifier"
              mask="+55 00 00000-0000"
              value={form.watch('identifier')}
              onAccept={(value) => handleIdentifierChange(value)}
              disabled={loading}
              placeholder="+55 27 99999-0000"
              inputMode="tel"
              autoComplete="tel"
              className="pastel-input flex h-10 w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-sm ring-offset-white file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-celebre-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-celebre-brand focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
            />
          ) : (
            <Input
              id="identifier"
              type="text"
              placeholder="27 99999-0000"
              autoComplete="username"
              disabled={loading}
              className="pastel-input"
              {...form.register('identifier')}
              onChange={(e) => handleIdentifierChange(e.target.value)}
            />
          )}
          <p className="text-sm text-muted-foreground">
            Digite seu e-mail ou telefone com DDD (ex: +55 27 99999-0000)
          </p>
        </div>

        <div className="space-y-2">
          <Label htmlFor="password" className="font-medium text-gray-700">
            Senha
          </Label>
          <div className="relative">
            <Input
              id="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="Sua senha"
              disabled={loading}
              className="pastel-input pr-10"
              {...form.register('password')}
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 transition-colors hover:text-gray-700"
              tabIndex={-1}
            >
              {showPassword ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
            </button>
          </div>
        </div>
        <Button type="submit" className="pastel-button" disabled={isSubmitDisabled}>
          {loading ? <Loader2 className="mr-2 size-4 animate-spin" /> : null}
          Entrar
        </Button>
        {serverError ? (
          <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 shadow-sm">
            {serverError}
          </p>
        ) : null}
      </form>
    </LoginShell>
  )
}
