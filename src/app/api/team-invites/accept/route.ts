import { type NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { getApiHost } from '@/server/api-auth'
import { refreshSessionCookie } from '@/server/auth-session'
import { isSameOrigin } from '@/server/http'
import { acceptTeamInvite } from '@/server/team/invites'

const MESSAGES: Record<string, string> = {
  expired: 'Este convite expirou. Peça um novo ao organizador.',
  used: 'Este convite já foi usado.',
  revoked: 'Este convite foi cancelado.',
  not_found: 'Convite não encontrado.',
}

/** POST /api/team-invites/accept — anfitrião logado entra na equipe do evento */
export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) return NextResponse.json({ error: 'Origem inválida' }, { status: 403 })
  const host = await getApiHost(req)
  if (!host) return NextResponse.json({ error: 'Faça login para aceitar o convite' }, { status: 401 })
  const parsed = z.object({ token: z.string().min(20).max(80) }).safeParse(await req.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: MESSAGES.not_found }, { status: 400 })

  const result = await acceptTeamInvite(parsed.data.token, host.hostId)
  if (!result.ok) return NextResponse.json({ error: MESSAGES[result.state] ?? 'Convite inválido' }, { status: 410 })

  return refreshSessionCookie(req, NextResponse.json({ ok: true, eventId: result.eventId }), {
    currentEventId: result.eventId,
  })
}
