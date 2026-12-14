import { type NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getApiHost } from '@/server/api-auth'
import { ROLE_LABEL } from '@/server/team/invites'

export const dynamic = 'force-dynamic'

const AGENDA_WINDOW_DAYS = 30

/**
 * GET /api/planner/overview — visão consolidada de todos os eventos do anfitrião
 * (modo cerimonialista): indicadores por evento e agenda de tarefas.
 */
export async function GET(req: NextRequest) {
  const apiHost = await getApiHost(req)
  if (!apiHost) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 })

  const host = await prisma.host.findUnique({
    where: { id: apiHost.hostId },
    select: { id: true, name: true, isPlanner: true, businessName: true },
  })
  if (!host) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 })

  const memberships = await prisma.hostOnEvent.findMany({
    where: { hostId: host.id },
    include: { event: { select: { id: true, title: true, dateTime: true, venueName: true } } },
    orderBy: { event: { dateTime: 'asc' } },
  })
  const eventIds = memberships.map((m) => m.eventId)

  const now = new Date()
  const until = new Date(now.getTime() + AGENDA_WINDOW_DAYS * 24 * 60 * 60 * 1000)

  const [guestGroups, openTasks, quotesAwaiting, agenda] = await Promise.all([
    prisma.guest.groupBy({ by: ['eventId', 'rsvp'], where: { eventId: { in: eventIds } }, _count: { _all: true } }),
    prisma.task.groupBy({
      by: ['eventId'],
      where: { eventId: { in: eventIds }, status: { not: 'concluida' } },
      _count: { _all: true },
    }),
    prisma.quoteRequest.groupBy({
      by: ['eventId'],
      where: { eventId: { in: eventIds }, status: 'respondido' },
      _count: { _all: true },
    }),
    prisma.task.findMany({
      where: { eventId: { in: eventIds }, status: { not: 'concluida' }, dueAt: { not: null, lte: until } },
      orderBy: { dueAt: 'asc' },
      take: 40,
      select: { id: true, title: true, dueAt: true, status: true, eventId: true },
    }),
  ])

  const titleById = new Map(memberships.map((m) => [m.eventId, m.event.title]))

  const events = memberships.map((m) => {
    const guests = guestGroups.filter((g) => g.eventId === m.eventId)
    const total = guests.reduce((sum, g) => sum + g._count._all, 0)
    const confirmed = guests.find((g) => g.rsvp === 'sim')?._count._all ?? 0
    const daysLeft = Math.ceil((m.event.dateTime.getTime() - now.getTime()) / (24 * 60 * 60 * 1000))
    return {
      id: m.event.id,
      title: m.event.title,
      date: m.event.dateTime.toISOString(),
      venueName: m.event.venueName,
      daysLeft,
      role: m.role,
      roleLabel: ROLE_LABEL[m.role],
      guestsTotal: total,
      guestsConfirmed: confirmed,
      openTasks: openTasks.find((t) => t.eventId === m.eventId)?._count._all ?? 0,
      quotesAwaiting: quotesAwaiting.find((q) => q.eventId === m.eventId)?._count._all ?? 0,
    }
  })

  const upcoming = events.filter((e) => e.daysLeft >= 0)
  return NextResponse.json({
    host: { name: host.name, isPlanner: host.isPlanner, businessName: host.businessName },
    totals: {
      events: events.length,
      upcoming: upcoming.length,
      guests: events.reduce((sum, e) => sum + e.guestsTotal, 0),
      openTasks: events.reduce((sum, e) => sum + e.openTasks, 0),
      quotesAwaiting: events.reduce((sum, e) => sum + e.quotesAwaiting, 0),
    },
    events,
    agenda: agenda.map((task) => ({
      id: task.id,
      title: task.title,
      dueAt: task.dueAt?.toISOString() ?? null,
      overdue: Boolean(task.dueAt && task.dueAt < now),
      eventId: task.eventId,
      eventTitle: titleById.get(task.eventId) ?? '',
    })),
  })
}
