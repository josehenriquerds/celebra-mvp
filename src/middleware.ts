import { NextResponse } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { decodePartnerSession, readPartnerCookie } from '@/lib/partner-session'
import type { NextRequest } from 'next/server'

const EVENT_PAGE_REGEX = /^\/events\/([^/]+)/
const EVENT_API_REGEX = /^\/api\/events\/([^/]+)/

// Rotas de API acessíveis sem login (convidados e fornecedores)
const PUBLIC_API_PREFIXES = [
  '/api/auth',
  '/api/guest-portal',
  '/api/vendor-partners/public',
  '/api/vendors/apply',
  '/api/health',
  // Área do fornecedor: as rotas conferem o cookie próprio do parceiro
  '/api/partner',
  '/api/partner-auth',
  // Webhooks externos validam assinatura
  '/api/webhooks',
]

function isPublicApi(pathname: string) {
  return PUBLIC_API_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`))
}

function resolveSecret() {
  return process.env.NEXTAUTH_SECRET ?? process.env.AUTH_SECRET
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl

  // Ignore login/auth paths
  if (
    pathname.startsWith('/login') ||
    pathname.startsWith('/api/auth') ||
    pathname.startsWith('/_next') ||
    pathname.startsWith('/public')
  ) {
    return NextResponse.next()
  }

  // Área do fornecedor: sessão própria, separada da do anfitrião
  if (pathname === '/parceiro' || pathname.startsWith('/parceiro/')) {
    const isPublicPartnerPage = pathname === '/parceiro/entrar' || pathname.startsWith('/parceiro/acesso/')
    if (isPublicPartnerPage) return NextResponse.next()
    const session = await decodePartnerSession(readPartnerCookie(req.cookies))
    if (!session) {
      const loginUrl = new URL('/parceiro/entrar', req.url)
      loginUrl.searchParams.set('next', pathname)
      return NextResponse.redirect(loginUrl)
    }
    return NextResponse.next()
  }

  const isApi = pathname.startsWith('/api/')
  if (isApi && isPublicApi(pathname)) {
    return NextResponse.next()
  }

  const matchPage = pathname.match(EVENT_PAGE_REGEX)
  const matchApi = pathname.match(EVENT_API_REGEX)
  const isAdminPage =
    pathname === '/dashboard' ||
    pathname.startsWith('/dashboard/') ||
    pathname === '/cerimonial' ||
    pathname.startsWith('/cerimonial/')

  if (!matchPage && !isApi && !isAdminPage) {
    return NextResponse.next()
  }

  const secret = resolveSecret()
  if (!secret) {
    console.error('NEXTAUTH_SECRET missing. Auth middleware cannot run.')
    return isApi
      ? NextResponse.json({ error: 'Autenticação indisponível' }, { status: 500 })
      : NextResponse.next()
  }

  const token = await getToken({ req, secret })

  if (!token?.hostId) {
    if (isApi) {
      return NextResponse.json({ error: 'Não autenticado' }, { status: 401 })
    }
    const loginUrl = new URL('/login', req.url)
    loginUrl.searchParams.set('next', req.nextUrl.pathname)
    return NextResponse.redirect(loginUrl)
  }

  const currentEventId = token.currentEventId as string | undefined
  const accessibleEvents = Array.isArray(token.roles)
    ? (token.roles as Array<{ eventId: string }>).map((role) => role.eventId)
    : []

  // Criação de evento, painel da plataforma e do cerimonialista: basta estar logado
  // (as APIs do painel da plataforma exigem admin)
  if (pathname === '/events/new' || isAdminPage) {
    return NextResponse.next()
  }

  if (matchPage) {
    const requestedEventId = matchPage[1]

    if (!accessibleEvents.includes(requestedEventId)) {
      const selectUrl = new URL('/login/select-event', req.url)
      selectUrl.searchParams.set('warning', 'Selecione o evento atual.')
      selectUrl.searchParams.set('next', req.nextUrl.pathname)
      return NextResponse.redirect(selectUrl)
    }

    if (currentEventId && currentEventId !== requestedEventId) {
      const selectUrl = new URL('/login/select-event', req.url)
      selectUrl.searchParams.set('warning', 'Selecione o evento atual.')
      selectUrl.searchParams.set('next', req.nextUrl.pathname)
      return NextResponse.redirect(selectUrl)
    }

    return NextResponse.next()
  }

  if (matchApi) {
    const requestedEventId = matchApi[1]

    if (!accessibleEvents.includes(requestedEventId)) {
      return NextResponse.json({ error: 'Evento não autorizado' }, { status: 403 })
    }

    if (currentEventId && currentEventId !== requestedEventId) {
      return NextResponse.json(
        { error: 'Selecione o evento atual antes de continuar.' },
        { status: 409 }
      )
    }

    return NextResponse.next()
  }

  // Demais rotas de API privadas: basta estar autenticado
  return NextResponse.next()
}

export const config = {
  matcher: [
    '/events/:path*',
    '/api/:path*',
    '/dashboard/:path*',
    '/cerimonial',
    '/cerimonial/:path*',
    '/parceiro',
    '/parceiro/:path*',
  ],
}
