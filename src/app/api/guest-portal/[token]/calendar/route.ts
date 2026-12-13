import { type NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { findGuestIdByToken } from '@/server/guest-portal'

export const dynamic = 'force-dynamic'

type RouteContext = { params: Promise<{ token: string }> }

function toIcsDate(date: Date) {
  return date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
}

function escapeIcs(value: string) {
  return value.replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\n/g, '\\n')
}

// GET /api/guest-portal/:token/calendar - arquivo .ics para adicionar o evento à agenda
export async function GET(request: NextRequest, { params }: RouteContext) {
  const { token } = await params
  const guestId = await findGuestIdByToken(token)
  if (!guestId) {
    return NextResponse.json({ error: 'Convite não encontrado' }, { status: 404 })
  }

  const guest = await prisma.guest.findUnique({
    where: { id: guestId },
    select: { event: { select: { id: true, title: true, dateTime: true, venueName: true, address: true } } },
  })
  if (!guest) {
    return NextResponse.json({ error: 'Convite não encontrado' }, { status: 404 })
  }

  const { event } = guest
  const start = new Date(event.dateTime)
  const end = new Date(start.getTime() + 6 * 60 * 60 * 1000)
  const url = `${request.nextUrl.origin}/guest/${token}`

  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Celebre//Convite//PT-BR',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${event.id}@celebre`,
    `DTSTAMP:${toIcsDate(new Date())}`,
    `DTSTART:${toIcsDate(start)}`,
    `DTEND:${toIcsDate(end)}`,
    `SUMMARY:${escapeIcs(event.title)}`,
    `LOCATION:${escapeIcs(`${event.venueName} - ${event.address}`)}`,
    `DESCRIPTION:${escapeIcs(`Seu convite: ${url}`)}`,
    `URL:${url}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n')

  return new NextResponse(ics, {
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': 'attachment; filename="convite.ics"',
    },
  })
}
