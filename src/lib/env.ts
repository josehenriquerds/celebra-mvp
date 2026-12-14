import { z } from 'zod'

/**
 * Variáveis obrigatórias para o servidor. Validadas na inicialização
 * (src/instrumentation.ts): em produção, falta de configuração derruba o boot
 * em vez de gerar erros confusos depois.
 */
const serverEnvSchema = z
  .object({
    DATABASE_URL: z.string().url('DATABASE_URL deve ser uma URL postgresql://'),
    NEXTAUTH_SECRET: z.string().min(32, 'NEXTAUTH_SECRET precisa de pelo menos 32 caracteres'),
    NEXTAUTH_URL: z.string().url('NEXTAUTH_URL deve ser a URL pública do app'),
    NEXT_PUBLIC_APP_URL: z.string().url().optional(),
    PLATFORM_ADMIN_EMAILS: z.string().optional(),
    GOOGLE_PLACES_API_KEY: z.string().optional(),
    GOOGLE_PLACES_BASE_URL: z.string().url().optional(),
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  })
  .superRefine((env, ctx) => {
    if (env.NODE_ENV !== 'production') return
    if (!env.NEXTAUTH_URL.startsWith('https://') && !/localhost|127\.0\.0\.1/.test(env.NEXTAUTH_URL)) {
      ctx.addIssue({
        code: 'custom',
        path: ['NEXTAUTH_URL'],
        message: 'Em produção NEXTAUTH_URL deve usar https://',
      })
    }
    if (!env.NEXT_PUBLIC_APP_URL) {
      ctx.addIssue({
        code: 'custom',
        path: ['NEXT_PUBLIC_APP_URL'],
        message: 'Defina NEXT_PUBLIC_APP_URL para os links de convite',
      })
    }
  })

export type ServerEnv = z.infer<typeof serverEnvSchema>

export function validateServerEnv(env: NodeJS.ProcessEnv = process.env) {
  const result = serverEnvSchema.safeParse(env)
  if (result.success) return { ok: true as const, env: result.data }
  const problems = result.error.issues.map((issue) => `- ${issue.path.join('.')}: ${issue.message}`)
  return { ok: false as const, problems }
}
