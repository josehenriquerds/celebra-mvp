import { type NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { buildInviteUrl, ensurePortalTokens, rotatePortalToken } from '@/server/guest-portal'

export const dynamic = 'force-dynamic'

type RouteContext = { params: Promise<{ id: string }> }

// GET /api/events/:id/invites - links de convite de todos os convidados do evento
export async function GET(request: NextRequest, { params }: RouteContext) {
  const { id: eventId } = await params
  const guests = await prisma.guest.findMany({
    where: { eventId },
    select: { id: true },
  })
  const tokens = await ensurePortalTokens(guests.map((g) => g.id))

  const rows = await prisma.guest.findMany({
    where: { eventId },
    orderBy: { contact: { fullName: 'asc' } },
    select: {
      id: true,
      rsvp: true,
      inviteStatus: true,
      inviteSentAt: true,
      portalOpenedAt: true,
      rsvpAt: true,
      contact: { select: { fullName: true, phone: true, email: true } },
    },
  })

  return NextResponse.json({
    invites: rows.map((row) => ({
      guestId: row.id,
      name: row.contact.fullName,
      phone: row.contact.phone,
      email: row.contact.email,
      rsvp: row.rsvp,
      inviteStatus: row.inviteStatus,
      inviteSentAt: row.inviteSentAt,
      portalOpenedAt: row.portalOpenedAt,
      rsvpAt: row.rsvpAt,
      url: buildInviteUrl(tokens.get(row.id)!, request.nextUrl.origin),
    })),
  })
}

const bodySchema = z.object({
  guestIds: z.array(z.string().min(1)).min(1).max(1000),
  action: z.enum(['generate', 'mark_sent', 'rotate']).default('generate'),
})

// POST /api/events/:id/invites - gera links, marca como enviados ou revoga links
export async function POST(request: NextRequest, { params }: RouteContext) {
  const { id: eventId } = await params
  const parsed = bodySchema.safeParse(await request.json())
  if (!parsed.success) {
    return NextResponse.json({ error: 'Dados inválidos' }, { status: 400 })
  }
  const { guestIds, action } = parsed.data

  const guests = await prisma.guest.findMany({
    where: { eventId, id: { in: guestIds } },
    select: { id: true, inviteStatus: true },
  })
  if (guests.length === 0) {
    return NextResponse.json({ error: 'Nenhum convidado encontrado neste evento' }, { status: 404 })
  }
  const ids = guests.map((g) => g.id)

  let tokens: Map<string, string>
  if (action === 'rotate') {
    tokens = new Map()
    for (const id of ids) tokens.set(id, await rotatePortalToken(id))
  } else {
    tokens = await ensurePortalTokens(ids)
  }

  if (action === 'mark_sent') {
    await prisma.guest.updateMany({
      where: { id: { in: ids }, inviteStatus: 'nao_enviado' },
      data: { inviteStatus: 'enviado' },
    })
    await prisma.guest.updateMany({
      where: { id: { in: ids }, inviteSentAt: null },
      data: { inviteSentAt: new Date() },
    })
  }

  return NextResponse.json({
    invites: ids.map((id) => ({
      guestId: id,
      url: buildInviteUrl(tokens.get(id)!, request.nextUrl.origin),
    })),
  })
}
