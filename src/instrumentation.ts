export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return

  const { validateServerEnv } = await import('./lib/env')
  const result = validateServerEnv()
  if (result.ok) return

  const message = `Configuração inválida:\n${result.problems.join('\n')}`
  if (process.env.NODE_ENV === 'production' && process.env.SKIP_ENV_VALIDATION !== '1') {
    throw new Error(message)
  }
  console.warn(`[env] ${message}`)
}
