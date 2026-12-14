import { type NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { authorizeResource } from '@/server/api-auth'

type RouteContext = { params: Promise<{ id: string }> }

const bodySchema = z.object({ message: z.string().trim().min(1).max(2000) })

// POST /api/segments/:id/send - publica um recado no portal web dos convidados do segmento
export async function POST(request: NextRequest, { params }: RouteContext) {
  const denied = await authorizeResource(request, 'segment', (await params).id)
  if (denied) return denied

  try {
    const { id } = await params
    const parsed = bodySchema.safeParse(await request.json())
    if (!parsed.success) {
      return NextResponse.json({ error: 'Mensagem obrigatória' }, { status: 400 })
    }
    const { message } = parsed.data

    const segment = await prisma.segmentTag.findUnique({
      where: { id },
      include: { guests: { include: { guest: { select: { id: true, contactId: true, optOut: true } } } } },
    })
    if (!segment) {
      return NextResponse.json({ error: 'Segmento não encontrado' }, { status: 404 })
    }

    const recipients = segment.guests.map((gt) => gt.guest).filter((guest) => !guest.optOut)

    if (recipients.length > 0) {
      await prisma.interaction.createMany({
        data: recipients.map((guest) => ({
          eventId: segment.eventId,
          contactId: guest.contactId,
          channel: 'web' as const,
          kind: 'mensagem' as const,
          payloadJson: { direction: 'host', message, segmentId: segment.id },
        })),
      })
    }

    return NextResponse.json({
      success: true,
      sent: recipients.length,
      skippedOptOut: segment.guests.length - recipients.length,
      total: segment.guests.length,
    })
  } catch (error) {
    console.error('Error sending segment message:', error)
    return NextResponse.json({ error: 'Não foi possível publicar o recado' }, { status: 500 })
  }
}
