import 'server-only'
import { type NextRequest, type NextResponse } from 'next/server'
import { encode, getToken, type JWT } from 'next-auth/jwt'
import { resolveSessionCookieName } from '@/app/api/auth/_utils/session'
import { authOptions, type HostSessionInfo } from '@/auth'
import { prisma } from '@/lib/prisma'

const DEFAULT_MAX_AGE = authOptions.session?.maxAge ?? 30 * 24 * 60 * 60

function secret() {
  const value = authOptions.secret ?? process.env.NEXTAUTH_SECRET ?? process.env.AUTH_SECRET
  if (!value) throw new Error('NEXTAUTH_SECRET ausente')
  return value
}

/** Eventos do anfitrião no formato guardado na sessão. */
export async function loadHostRoles(hostId: string): Promise<HostSessionInfo[]> {
  const memberships = await prisma.hostOnEvent.findMany({
    where: { hostId },
    include: { event: { select: { title: true, dateTime: true } } },
    orderBy: { event: { dateTime: 'asc' } },
  })
  return memberships.map((m) => ({
    eventId: m.eventId,
    role: m.role,
    eventTitle: m.event.title,
    eventDate: m.event.dateTime.toISOString(),
  }))
}

/**
 * Regrava o cookie de sessão com a lista de eventos atualizada do banco
 * (necessário depois de criar um evento, já que os papéis ficam no JWT).
 */
export async function refreshSessionCookie(
  req: NextRequest,
  response: NextResponse,
  options: { currentEventId?: string } = {}
) {
  const token = (await getToken({ req, secret: secret() })) as JWT | null
  if (!token?.hostId) return response

  token.roles = (await loadHostRoles(token.hostId as string)) as typeof token.roles
  const host = await prisma.host.findUnique({ where: { id: token.hostId as string }, select: { isPlanner: true } })
  token.isPlanner = Boolean(host?.isPlanner)
  if (options.currentEventId) token.currentEventId = options.currentEventId

  const now = Math.floor(Date.now() / 1000)
  const iat = typeof token.iat === 'number' ? token.iat : now
  token.iat = iat
  token.exp = typeof token.exp === 'number' ? token.exp : iat + DEFAULT_MAX_AGE

  const cookieName = resolveSessionCookieName(req)
  response.cookies.set(cookieName, await encode({ token, secret: secret() }), {
    httpOnly: true,
    sameSite: 'lax',
    secure: cookieName.startsWith('__Secure'),
    path: '/',
    expires: new Date((token.exp as number) * 1000),
  })
  response.headers.set('Cache-Control', 'no-store')
  return response
}
