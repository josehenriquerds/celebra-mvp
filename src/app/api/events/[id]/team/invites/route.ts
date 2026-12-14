import { type NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { authorizeEventRole, getApiHost } from '@/server/api-auth'
import { createTeamInvite, inviteUrl, ROLE_LABEL } from '@/server/team/invites'

const schema = z.object({
  role: z.enum(['ADMIN', 'STAFF']),
  label: z.string().trim().max(80).nullable().optional(),
})

/**
 * POST /api/events/:id/team/invites — gera um link de convite de uso único (7 dias).
 * Organizador convida co-organizador ou equipe; co-organizador só convida equipe.
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id: eventId } = await params
  const denied = await authorizeEventRole(req, eventId, ['OWNER', 'ADMIN'])
  if (denied) return denied
  const host = (await getApiHost(req))!

  const parsed = schema.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: 'Papel inválido' }, { status: 400 })

  const membership = await prisma.hostOnEvent.findUnique({
    where: { hostId_eventId: { hostId: host.hostId, eventId } },
    select: { role: true },
  })
  if (parsed.data.role === 'ADMIN' && membership?.role !== 'OWNER') {
    return NextResponse.json({ error: 'Só o organizador convida co-organizadores' }, { status: 403 })
  }

  const pending = await prisma.eventTeamInvite.count({
    where: { eventId, acceptedAt: null, revokedAt: null, expiresAt: { gt: new Date() } },
  })
  if (pending >= 20) return NextResponse.json({ error: 'Muitos convites pendentes. Revogue alguns.' }, { status: 429 })

  const { invite, token } = await createTeamInvite({
    eventId,
    role: parsed.data.role,
    label: parsed.data.label,
    createdByHostId: host.hostId,
  })
  const origin = process.env.NEXT_PUBLIC_APP_URL || req.nextUrl.origin
  return NextResponse.json(
    {
      id: invite.id,
      role: invite.role,
      roleLabel: ROLE_LABEL[invite.role],
      url: inviteUrl(token, origin),
      expiresAt: invite.expiresAt.toISOString(),
    },
    { status: 201 }
  )
}
