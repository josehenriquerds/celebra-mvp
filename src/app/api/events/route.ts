import { NextResponse, type NextRequest } from 'next/server'
import { z } from 'zod'
import { assertCsrf, CsrfError } from '@/lib/auth/csrf'
import { prisma } from '@/lib/prisma'
import { getApiHost } from '@/server/api-auth'
import { refreshSessionCookie } from '@/server/auth-session'

export const dynamic = 'force-dynamic'

// GET /api/events - eventos do anfitrião logado
export async function GET(req: NextRequest) {
  const host = await getApiHost(req)
  if (!host) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 })

  const memberships = await prisma.hostOnEvent.findMany({
    where: { hostId: host.hostId },
    include: {
      event: {
        select: {
          id: true,
          title: true,
          dateTime: true,
          venueName: true,
          address: true,
          budgetTotal: true,
          hosts: true,
          _count: { select: { guests: true } },
        },
      },
    },
    orderBy: { event: { dateTime: 'asc' } },
  })

  return NextResponse.json(
    memberships.map((m) => ({ ...m.event, role: m.role, guestCount: m.event._count.guests }))
  )
}

const createEventSchema = z.object({
  title: z.string().trim().min(3, 'Dê um nome ao evento').max(120),
  dateTime: z.coerce.date().refine((d) => !Number.isNaN(d.getTime()), 'Data inválida'),
  venueName: z.string().trim().min(2, 'Informe o local').max(120),
  address: z.string().trim().min(5, 'Informe o endereço').max(240),
  budgetTotal: z.coerce.number().min(0).max(100_000_000).optional().default(0),
  hosts: z.array(z.string().trim().min(1).max(80)).max(6).optional().default([]),
})

// POST /api/events - cria um evento; quem cria vira OWNER e passa a usar o evento na sessão
export async function POST(req: NextRequest) {
  try {
    assertCsrf(req)
  } catch (error) {
    if (error instanceof CsrfError) return NextResponse.json({ error: error.message }, { status: 403 })
    throw error
  }

  const host = await getApiHost(req)
  if (!host) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 })

  const parsed = createEventSchema.safeParse(await req.json().catch(() => ({})))
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Dados inválidos', details: parsed.error.flatten() },
      { status: 422 }
    )
  }
  const data = parsed.data

  const event = await prisma.event.create({
    data: {
      title: data.title,
      dateTime: data.dateTime,
      venueName: data.venueName,
      address: data.address,
      budgetTotal: data.budgetTotal,
      hosts: data.hosts,
      hostMemberships: { create: { hostId: host.hostId, role: 'OWNER' } },
      timelineEntries: {
        create: { type: 'tarefa', actorType: 'host', metaJson: { action: 'event_created', hostId: host.hostId } },
      },
    },
  })

  const response = NextResponse.json({ event }, { status: 201 })
  return refreshSessionCookie(req, response, { currentEventId: event.id })
}
