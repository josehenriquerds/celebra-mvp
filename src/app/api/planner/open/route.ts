import { type NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { getApiHost } from '@/server/api-auth'
import { refreshSessionCookie } from '@/server/auth-session'
import { isSameOrigin } from '@/server/http'

const schema = z.object({ eventId: z.string().min(1) })

/**
 * POST /api/planner/open — troca o evento atual da sessão.
 * Recarrega os papéis do banco, então funciona logo depois de aceitar um convite.
 */
export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) return NextResponse.json({ error: 'Origem inválida' }, { status: 403 })
  const apiHost = await getApiHost(req)
  if (!apiHost) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 })

  const parsed = schema.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: 'Dados inválidos' }, { status: 422 })

  const membership = await prisma.hostOnEvent.findUnique({
    where: { hostId_eventId: { hostId: apiHost.hostId, eventId: parsed.data.eventId } },
    select: { eventId: true },
  })
  if (!membership) return NextResponse.json({ error: 'Sem acesso a este evento' }, { status: 403 })

  const response = NextResponse.json({ ok: true, url: `/events/${membership.eventId}` })
  return refreshSessionCookie(req, response, { currentEventId: membership.eventId })
}
