import { type NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { authorizeResource } from '@/server/api-auth'
import type { Prisma } from '@prisma/client'

export const dynamic = 'force-dynamic'

const RSVP_TEXT: Record<string, string> = {
  sim: 'confirmou presença',
  nao: 'não poderá comparecer',
  talvez: 'respondeu talvez',
  pendente: 'voltou para pendente',
}

function asRecord(value: Prisma.JsonValue | null): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {}
}

function describeTimelineEntry(type: string, metaJson: Prisma.JsonValue | null) {
  const meta = asRecord(metaJson)
  switch (type) {
    case 'rsvp': {
      const rsvp = String(meta.newValue ?? meta.rsvp ?? meta.newRsvp ?? '')
      return { title: `RSVP: ${RSVP_TEXT[rsvp] ?? 'atualizado'}`, description: null }
    }
    case 'checkin':
      return { title: 'Check-in no evento', description: null }
    case 'presente':
      return { title: 'Movimentação na lista de presentes', description: null }
    case 'msg':
      return { title: 'Mensagem', description: typeof meta.text === 'string' ? meta.text : null }
    default:
      return { title: 'Atualização', description: null }
  }
}

function describeInteraction(kind: string, channel: string, payloadJson: Prisma.JsonValue | null) {
  const payload = asRecord(payloadJson)
  const text =
    typeof payload.text === 'string'
      ? payload.text
      : typeof payload.message === 'string'
        ? payload.message
        : null
  const fromHost = payload.direction === 'host'
  const channelLabel = channel === 'web' ? 'portal' : channel
  if (kind === 'mensagem') {
    return {
      title: fromHost ? `Recado enviado pelo ${channelLabel}` : `Mensagem recebida (${channelLabel})`,
      description: text,
    }
  }
  return { title: `${kind.replace(/_/g, ' ')} (${channelLabel})`, description: text }
}

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const denied = await authorizeResource(request, 'guest', (await params).id)
  if (denied) return denied

  try {
    const guestId = (await params).id

    // Get guest to find contactId and eventId
    const guest = await prisma.guest.findUnique({
      where: { id: guestId },
      include: { contact: true },
    })

    if (!guest) {
      return NextResponse.json({ error: 'Guest not found' }, { status: 404 })
    }

    // Fetch timeline entries related to this guest/contact
    const timelineEntries = await prisma.timelineEntry.findMany({
      where: {
        eventId: guest.eventId,
        OR: [{ refId: guest.id }, { refId: guest.contactId }],
      },
      orderBy: { occurredAt: 'desc' },
      take: 50,
    })

    // Fetch interactions
    const interactions = await prisma.interaction.findMany({
      where: {
        eventId: guest.eventId,
        contactId: guest.contactId,
      },
      orderBy: { occurredAt: 'desc' },
      take: 30,
    })

    // Fetch checkins
    const checkins = await prisma.checkin.findMany({
      where: {
        eventId: guest.eventId,
        guestId: guest.id,
      },
      orderBy: { timestamp: 'desc' },
    })

    // Fetch gifts
    const gifts = await prisma.giftRegistryItem.findMany({
      where: {
        eventId: guest.eventId,
        buyerContactId: guest.contactId,
      },
    })

    // Combine and sort all events
    const timeline = [
      ...timelineEntries.map((t) => ({
        id: t.id,
        type: t.type,
        actorType: t.actorType,
        occurredAt: t.occurredAt,
        meta: t.metaJson,
        source: 'timeline',
        ...describeTimelineEntry(t.type, t.metaJson),
      })),
      ...interactions.map((i) => ({
        id: i.id,
        type: 'interaction',
        channel: i.channel,
        kind: i.kind,
        occurredAt: i.occurredAt,
        payload: i.payloadJson,
        source: 'interaction',
        ...describeInteraction(i.kind, i.channel, i.payloadJson),
      })),
      ...checkins.map((c) => ({
        id: c.id,
        type: 'checkin',
        atGate: c.atGate,
        occurredAt: c.timestamp,
        source: 'checkin',
        title: 'Check-in no evento',
        description: c.atGate ? `Portão: ${c.atGate}` : null,
      })),
      ...gifts.map((g) => ({
        id: g.id,
        type: 'gift',
        title: `Presente: ${g.title}`,
        description: g.status === 'comprado' ? 'Comprado' : 'Reservado',
        status: g.status,
        price: g.price,
        occurredAt: g.createdAt,
        source: 'gift',
      })),
    ].sort((a, b) => new Date(b.occurredAt).getTime() - new Date(a.occurredAt).getTime())

    return NextResponse.json({
      guestId: guest.id,
      contactName: guest.contact.fullName,
      timeline,
    })
  } catch (error) {
    console.error('Error fetching guest timeline:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
