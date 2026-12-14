import { prisma } from '@/lib/prisma'

interface GuestRef {
  id: string
  contactId: string
  eventId: string
}

/**
 * Remove um convidado de um evento e tudo que pertence só a ele nesse evento:
 * libera presentes reservados, assentos, check-ins, tags, interações e score.
 * O contato só é apagado quando não participa de nenhum outro evento.
 */
export async function removeGuestFromEvent(
  guest: GuestRef,
  options: { requestedBy: 'guest' | 'host' }
) {
  const guestId = guest.id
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
    } else if (options.requestedBy === 'guest') {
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
}
