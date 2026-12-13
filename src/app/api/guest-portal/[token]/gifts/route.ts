import { type NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { findGuestIdByToken } from '@/server/guest-portal'

export const dynamic = 'force-dynamic'

type RouteContext = { params: Promise<{ token: string }> }

const RESERVATION_DAYS = 7

const actionSchema = z.object({
  giftId: z.string().min(1),
  action: z.enum(['reserve', 'release', 'purchased']),
})

class GiftActionError extends Error {
  constructor(
    message: string,
    public status = 409
  ) {
    super(message)
  }
}

// POST /api/guest-portal/:token/gifts - reservar, liberar ou marcar presente como comprado
export async function POST(request: NextRequest, { params }: RouteContext) {
  try {
    const { token } = await params
    const guestId = await findGuestIdByToken(token)
    if (!guestId) {
      return NextResponse.json({ error: 'Convite não encontrado' }, { status: 404 })
    }

    const parsed = actionSchema.safeParse(await request.json())
    if (!parsed.success) {
      return NextResponse.json({ error: 'Dados inválidos' }, { status: 400 })
    }
    const { giftId, action } = parsed.data

    const result = await prisma.$transaction(async (tx) => {
      const guest = await tx.guest.findUniqueOrThrow({
        where: { id: guestId },
        include: { contact: { select: { fullName: true } } },
      })
      const gift = await tx.giftRegistryItem.findUnique({ where: { id: giftId } })
      if (!gift || gift.eventId !== guest.eventId) {
        throw new GiftActionError('Presente não encontrado', 404)
      }

      const myReservation = await tx.giftReservation.findFirst({ where: { giftId, guestId } })
      const taken = gift.purchasedQuantity + gift.reservedQuantity

      if (action === 'reserve') {
        if (myReservation) return { status: gift.status }
        if (gift.status === 'comprado' || gift.status === 'recebido' || taken >= gift.targetQuantity) {
          throw new GiftActionError('Este presente já foi escolhido por outra pessoa')
        }
        await tx.giftReservation.create({
          data: {
            giftId,
            guestId,
            reservedUntil: new Date(Date.now() + RESERVATION_DAYS * 24 * 60 * 60 * 1000),
          },
        })
        const updated = await tx.giftRegistryItem.update({
          where: { id: giftId },
          data: {
            reservedQuantity: { increment: 1 },
            ...(taken + 1 >= gift.targetQuantity && { status: 'reservado' }),
          },
        })
        return { status: updated.status }
      }

      if (action === 'release') {
        if (!myReservation) throw new GiftActionError('Você não reservou este presente', 400)
        await tx.giftReservation.delete({ where: { id: myReservation.id } })
        const updated = await tx.giftRegistryItem.update({
          where: { id: giftId },
          data: {
            reservedQuantity: { decrement: 1 },
            ...(gift.status === 'reservado' && { status: 'disponivel' }),
          },
        })
        return { status: updated.status }
      }

      // purchased
      if (!myReservation && taken >= gift.targetQuantity) {
        throw new GiftActionError('Este presente já foi escolhido por outra pessoa')
      }
      if (myReservation) {
        await tx.giftReservation.delete({ where: { id: myReservation.id } })
      }
      await tx.giftPurchase.create({
        data: { giftId, guestId, purchasedAt: new Date(), quantity: 1 },
      })
      const purchasedQuantity = gift.purchasedQuantity + 1
      const updated = await tx.giftRegistryItem.update({
        where: { id: giftId },
        data: {
          purchasedQuantity,
          ...(myReservation && { reservedQuantity: { decrement: 1 } }),
          buyerContactId: guest.contactId,
          status: purchasedQuantity >= gift.targetQuantity ? 'comprado' : 'disponivel',
        },
      })
      await tx.timelineEntry.create({
        data: {
          eventId: guest.eventId,
          type: 'presente',
          actorType: 'guest',
          refId: guest.id,
          metaJson: {
            guestId: guest.id,
            contactName: guest.contact.fullName,
            giftId,
            giftTitle: gift.title,
            channel: 'web',
          },
        },
      })
      return { status: updated.status }
    })

    return NextResponse.json({ success: true, ...result })
  } catch (error) {
    if (error instanceof GiftActionError) {
      return NextResponse.json({ error: error.message }, { status: error.status })
    }
    console.error('Error updating gift from portal:', error)
    return NextResponse.json({ error: 'Não foi possível atualizar o presente' }, { status: 500 })
  }
}
