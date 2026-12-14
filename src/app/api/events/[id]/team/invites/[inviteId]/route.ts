import { type NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { authorizeEventRole } from '@/server/api-auth'

/** DELETE /api/events/:id/team/invites/:inviteId — revoga um convite pendente */
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string; inviteId: string }> }) {
  const { id: eventId, inviteId } = await params
  const denied = await authorizeEventRole(req, eventId, ['OWNER', 'ADMIN'])
  if (denied) return denied
  const result = await prisma.eventTeamInvite.updateMany({
    where: { id: inviteId, eventId, acceptedAt: null, revokedAt: null },
    data: { revokedAt: new Date() },
  })
  if (result.count === 0) return NextResponse.json({ error: 'Convite não encontrado' }, { status: 404 })
  return NextResponse.json({ ok: true })
}
