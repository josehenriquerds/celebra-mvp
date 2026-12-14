import type { AppRouterInstance } from 'next/dist/shared/lib/app-router-context.shared-runtime'
import type { Session } from 'next-auth'

/**
 * Decide para onde ir depois de entrar. Usa navegação completa (não o router do
 * Next) para que o SessionProvider carregue a sessão nova: com router.replace a
 * interface seguia com a sessão vazia da tela de login até a próxima atualização.
 */
export function redirectAfterLogin(router: AppRouterInstance, session: Session | null | undefined) {
  if (!session) {
    router.replace('/login')
    return
  }

  const go = (path: string) => window.location.replace(path)
  const roles = session.roles ?? []

  // Volta para onde a pessoa estava (ex.: convite de equipe), só caminhos internos
  const next = new URLSearchParams(window.location.search).get('next')
  if (next && /^\/(?!\/)/.test(next) && !next.startsWith('/login')) return go(next)

  // Cerimonialista: painel com todos os eventos
  if (session.isPlanner) return go('/cerimonial')
  // Conta nova, ainda sem evento: vai direto criar o primeiro
  if (roles.length === 0) return go('/events/new')
  if (session.currentEventId) return go(`/events/${session.currentEventId}`)
  if (roles.length === 1 && roles[0]?.eventId) return go(`/events/${roles[0].eventId}`)
  go('/login/select-event')
}
