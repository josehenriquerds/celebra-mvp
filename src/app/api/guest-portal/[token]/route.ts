import { type Prisma } from '@prisma/client'
import { type NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { findGuestIdByToken } from '@/server/guest-portal'

export const dynamic = 'force-dynamic'

type RouteContext = { params: Promise<{ token: string }> }

function restrictionsNote(value: Prisma.JsonValue | null): string {
  if (!value) return ''
  if (typeof value === 'string') return value
  if (typeof value === 'object' && !Array.isArray(value)) {
    const note = (value as Record<string, unknown>).note
    return typeof note === 'string' ? note : ''
  }
  return ''
}

// GET /api/guest-portal/:token - dados do convite para o convidado
export async function GET(_request: NextRequest, { params }: RouteContext) {
  try {
    const { token } = await params
    const guestId = await findGuestIdByToken(token)
    if (!guestId) {
      return NextResponse.json({ error: 'Convite não encontrado' }, { status: 404 })
    }

    const guest = await prisma.guest.findUnique({
      where: { id: guestId },
      include: {
        contact: { include: { household: true } },
        seatAssignments: { include: { seat: { include: { table: { select: { label: true } } } } } },
        checkins: { select: { timestamp: true }, orderBy: { timestamp: 'desc' }, take: 1 },
        giftReservations: { select: { giftId: true, reservedUntil: true } },
        giftPurchases: { select: { giftId: true, purchasedAt: true } },
        event: {
          select: {
            id: true,
            title: true,
            dateTime: true,
            venueName: true,
            address: true,
            hosts: true,
          },
        },
      },
    })

    if (!guest) {
      return NextResponse.json({ error: 'Convite não encontrado' }, { status: 404 })
    }

    // Primeira abertura do link: marca o convite como "lido"
    if (!guest.portalOpenedAt) {
      await prisma.guest.update({
        where: { id: guest.id },
        data: {
          portalOpenedAt: new Date(),
          inviteStatus: 'lido',
        },
      })
    }

    const gifts = await prisma.giftRegistryItem.findMany({
      where: { eventId: guest.eventId },
      orderBy: [{ status: 'asc' }, { createdAt: 'asc' }],
      select: {
        id: true,
        title: true,
        description: true,
        link: true,
        imageUrl: true,
        price: true,
        currency: true,
        category: true,
        status: true,
        targetQuantity: true,
        purchasedQuantity: true,
        reservedQuantity: true,
      },
    })

    const hostMessages = await prisma.interaction.findMany({
      where: {
        eventId: guest.eventId,
        contactId: guest.contactId,
        channel: 'web',
        kind: 'mensagem',
        payloadJson: { path: ['direction'], equals: 'host' },
      },
      orderBy: { occurredAt: 'desc' },
      take: 20,
      select: { id: true, payloadJson: true, occurredAt: true },
    })

    const reservedByMe = new Set(guest.giftReservations.map((r) => r.giftId))
    const purchasedByMe = new Set(guest.giftPurchases.map((p) => p.giftId))
    const seat = guest.seatAssignments[0]?.seat

    return NextResponse.json({
      guest: {
        id: guest.id,
        rsvp: guest.rsvp,
        rsvpAt: guest.rsvpAt,
        rsvpMessage: guest.rsvpMessage,
        seats: guest.seats,
        children: guest.children,
        optOut: guest.optOut,
        contact: {
          fullName: guest.contact.fullName,
          email: guest.contact.email,
          restrictions: restrictionsNote(guest.contact.restrictionsJson),
        },
        household: guest.contact.household
          ? { label: guest.contact.household.label, size: guest.contact.household.sizeCached }
          : null,
        table: seat?.table ? { label: seat.table.label, seat: seat.index + 1 } : null,
        checkedInAt: guest.checkins[0]?.timestamp ?? null,
      },
      event: guest.event,
      messages: hostMessages.map((m) => ({
        id: m.id,
        text: String((m.payloadJson as Record<string, unknown>).message ?? ''),
        sentAt: m.occurredAt,
      })),
      gifts: gifts.map((gift) => {
        const taken = gift.purchasedQuantity + gift.reservedQuantity
        return {
          ...gift,
          reservedByMe: reservedByMe.has(gift.id),
          purchasedByMe: purchasedByMe.has(gift.id),
          available: gift.status === 'disponivel' && taken < gift.targetQuantity,
        }
      }),
    })
  } catch (error) {
    console.error('Error fetching guest portal data:', error)
    return NextResponse.json({ error: 'Não foi possível carregar o convite' }, { status: 500 })
  }
}

const rsvpSchema = z.object({
  rsvp: z.enum(['sim', 'nao', 'talvez']).optional(),
  seats: z.number().int().min(1).max(20).optional(),
  children: z.number().int().min(0).max(20).optional(),
  restrictions: z.string().max(500).optional(),
  email: z.string().email().or(z.literal('')).optional(),
  message: z.string().max(1000).optional(),
})

// PATCH /api/guest-portal/:token - convidado responde o RSVP / atualiza dados
export async function PATCH(request: NextRequest, { params }: RouteContext) {
  try {
    const { token } = await params
    const guestId = await findGuestIdByToken(token)
    if (!guestId) {
      return NextResponse.json({ error: 'Convite não encontrado' }, { status: 404 })
    }

    const parsed = rsvpSchema.safeParse(await request.json())
    if (!parsed.success) {
      return NextResponse.json({ error: 'Dados inválidos' }, { status: 400 })
    }
    const { rsvp, seats, children, restrictions, email, message } = parsed.data

    const current = await prisma.guest.findUniqueOrThrow({
      where: { id: guestId },
      include: { contact: true },
    })

    const guest = await prisma.guest.update({
      where: { id: guestId },
      data: {
        ...(rsvp !== undefined && { rsvp, rsvpAt: new Date() }),
        ...(seats !== undefined && { seats }),
        ...(children !== undefined && { children }),
        ...(message !== undefined && { rsvpMessage: message || null }),
      },
    })

    if (restrictions !== undefined || email !== undefined) {
      const previous = current.contact.restrictionsJson
      const base =
        previous && typeof previous === 'object' && !Array.isArray(previous)
          ? (previous as Prisma.JsonObject)
          : {}
      await prisma.contact.update({
        where: { id: current.contactId },
        data: {
          ...(restrictions !== undefined && {
            restrictionsJson: { ...base, note: restrictions },
          }),
          ...(email !== undefined && { email: email || null }),
        },
      })
    }

    if (rsvp !== undefined && rsvp !== current.rsvp) {
      await prisma.timelineEntry.create({
        data: {
          eventId: guest.eventId,
          type: 'rsvp',
          actorType: 'guest',
          refId: guest.id,
          metaJson: {
            guestId: guest.id,
            contactName: current.contact.fullName,
            oldValue: current.rsvp,
            newValue: rsvp,
            channel: 'web',
          },
        },
      })
      await prisma.interaction.create({
        data: {
          eventId: guest.eventId,
          contactId: guest.contactId,
          channel: 'web',
          kind: 'clique',
          payloadJson: { action: 'rsvp', value: rsvp },
        },
      })
    }

    return NextResponse.json({ success: true, rsvp: guest.rsvp })
  } catch (error) {
    console.error('Error updating RSVP:', error)
    return NextResponse.json({ error: 'Não foi possível salvar sua resposta' }, { status: 500 })
  }
}

// DELETE /api/guest-portal/:token - direito ao esquecimento (LGPD)
export async function DELETE(_request: NextRequest, { params }: RouteContext) {
  try {
    const { token } = await params
    const guestId = await findGuestIdByToken(token)
    if (!guestId) {
      return NextResponse.json({ error: 'Convite não encontrado' }, { status: 404 })
    }

    const guest = await prisma.guest.findUniqueOrThrow({
      where: { id: guestId },
      select: { id: true, contactId: true, eventId: true },
    })

    await prisma.$transaction(async (tx) => {
      // Libera os presentes reservados por este convidado
      const reservations = await tx.giftReservation.findMany({ where: { guestId } })
      for (const reservation of reservations) {
        await tx.giftRegistryItem.update({
          where: { id: reservation.giftId },
          data: { reservedQuantity: { decrement: 1 }, status: 'disponivel' },
        })
      }

      await tx.seatAssignment.deleteMany({ where: { guestId } })
      await tx.checkin.deleteMany({ where: { guestId } })
      await tx.guestTag.deleteMany({ where: { guestId } })
      await tx.giftPurchase.updateMany({ where: { guestId }, data: { guestId: null } })
      await tx.timelineEntry.deleteMany({ where: { eventId: guest.eventId, refId: guestId } })
      await tx.interaction.deleteMany({
        where: { eventId: guest.eventId, contactId: guest.contactId },
      })
      await tx.engagementScore.deleteMany({
        where: { eventId: guest.eventId, contactId: guest.contactId },
      })
      await tx.guest.delete({ where: { id: guestId } })

      const otherGuests = await tx.guest.count({ where: { contactId: guest.contactId } })
      if (otherGuests === 0) {
        await tx.giftRegistryItem.updateMany({
          where: { buyerContactId: guest.contactId },
          data: { buyerContactId: null },
        })
        await tx.consentLog.deleteMany({ where: { contactId: guest.contactId } })
        await tx.contact.delete({ where: { id: guest.contactId } })
      } else {
        await tx.consentLog.create({
          data: {
            contactId: guest.contactId,
            source: 'portal',
            action: 'opt_out',
            text: 'Convidado solicitou exclusão dos dados deste evento pelo portal',
          },
        })
      }
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error deleting guest data:', error)
    return NextResponse.json({ error: 'Não foi possível excluir os dados' }, { status: 500 })
  }
}
