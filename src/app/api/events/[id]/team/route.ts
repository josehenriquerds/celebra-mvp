import { type NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getApiHost } from '@/server/api-auth'
import { ROLE_LABEL } from '@/server/team/invites'

export const dynamic = 'force-dynamic'

function maskEmail(email: string | null) {
  if (!email) return null
  const [user, domain] = email.split('@')
  return `${(user ?? '').slice(0, 2)}***@${domain ?? ''}`
}

/** GET /api/events/:id/team — membros da equipe e convites pendentes */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id: eventId } = await params
  const host = await getApiHost(req)
  if (!host) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 })

  const [members, invites] = await Promise.all([
    prisma.hostOnEvent.findMany({
      where: { eventId },
      include: { host: { select: { id: true, name: true, email: true, isPlanner: true, businessName: true } } },
      orderBy: { createdAt: 'asc' },
    }),
    prisma.eventTeamInvite.findMany({
      where: { eventId, acceptedAt: null, revokedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: 'desc' },
    }),
  ])
  const me = members.find((member) => member.hostId === host.hostId)

  return NextResponse.json({
    myRole: me?.role ?? null,
    members: members.map((member) => ({
      hostId: member.hostId,
      name: member.host.name ?? 'Sem nome',
      email: member.hostId === host.hostId ? member.host.email : maskEmail(member.host.email),
      businessName: member.host.isPlanner ? member.host.businessName : null,
      role: member.role,
      roleLabel: ROLE_LABEL[member.role],
      isMe: member.hostId === host.hostId,
      since: member.createdAt.toISOString(),
    })),
    invites: invites.map((invite) => ({
      id: invite.id,
      role: invite.role,
      roleLabel: ROLE_LABEL[invite.role],
      label: invite.label,
      expiresAt: invite.expiresAt.toISOString(),
      createdAt: invite.createdAt.toISOString(),
    })),
  })
}
