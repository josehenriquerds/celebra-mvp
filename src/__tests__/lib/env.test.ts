import { describe, expect, it } from 'vitest'
import { validateServerEnv } from '@/lib/env'

const base = {
  DATABASE_URL: 'postgresql://u:p@localhost:5432/db',
  NEXTAUTH_SECRET: 'x'.repeat(32),
  NEXTAUTH_URL: 'https://app.celebre.com.br',
  NEXT_PUBLIC_APP_URL: 'https://app.celebre.com.br',
  NODE_ENV: 'production',
} as unknown as NodeJS.ProcessEnv

describe('validateServerEnv', () => {
  it('aceita uma configuração de produção completa', () => {
    expect(validateServerEnv(base).ok).toBe(true)
  })

  it('recusa segredo curto', () => {
    const result = validateServerEnv({ ...base, NEXTAUTH_SECRET: 'curto' })
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.problems.join()).toContain('NEXTAUTH_SECRET')
  })

  it('exige https e URL pública em produção', () => {
    const result = validateServerEnv({
      ...base,
      NEXTAUTH_URL: 'http://app.celebre.com.br',
      NEXT_PUBLIC_APP_URL: undefined,
    })
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.problems.join()).toContain('NEXTAUTH_URL')
      expect(result.problems.join()).toContain('NEXT_PUBLIC_APP_URL')
    }
  })

  it('permite http em desenvolvimento', () => {
    expect(
      validateServerEnv({ ...base, NODE_ENV: 'development', NEXTAUTH_URL: 'http://localhost:3000' }).ok
    ).toBe(true)
  })
})
