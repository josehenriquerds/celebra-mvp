import { type NextRequest, NextResponse } from 'next/server'
import { logger } from '@/lib/logger'
import { prisma } from '@/lib/prisma'
import { parseStatusWebhook, shouldApplyStatus, verifySignature } from '@/server/whatsapp/cloud-api'

export const dynamic = 'force-dynamic'

const INVITE_STATUS_BY_DELIVERY = { delivered: 'entregue', read: 'lido' } as const

/** GET — verificação do webhook pela Meta (hub.challenge) */
export async function GET(req: NextRequest) {
  const params = req.nextUrl.searchParams
  const verifyToken = process.env.WHATSAPP_VERIFY_TOKEN
  if (
    verifyToken &&
    params.get('hub.mode') === 'subscribe' &&
    params.get('hub.verify_token') === verifyToken
  ) {
    return new NextResponse(params.get('hub.challenge') ?? '', { status: 200 })
  }
  return new NextResponse('Forbidden', { status: 403 })
}

/** POST — atualizações de status das mensagens (sent, delivered, read, failed) */
export async function POST(req: NextRequest) {
  const appSecret = process.env.WHATSAPP_APP_SECRET
  if (!appSecret) return new NextResponse('Not configured', { status: 404 })

  const raw = await req.text()
  if (!verifySignature(raw, req.headers.get('x-hub-signature-256'), appSecret)) {
    return new NextResponse('Invalid signature', { status: 401 })
  }

  let payload: unknown
  try {
    payload = JSON.parse(raw)
  } catch {
    return new NextResponse('Bad request', { status: 400 })
  }

  let applied = 0
  for (const update of parseStatusWebhook(payload)) {
    const message = await prisma.outboundMessage.findUnique({
      where: { providerMessageId: update.providerMessageId },
      select: { id: true, status: true, guestId: true },
    })
    if (!message || !shouldApplyStatus(message.status, update.status)) continue
    await prisma.outboundMessage.update({
      where: { id: message.id },
      data: { status: update.status, error: update.error ?? null },
    })
    const inviteStatus = INVITE_STATUS_BY_DELIVERY[update.status as keyof typeof INVITE_STATUS_BY_DELIVERY]
    if (message.guestId && inviteStatus) {
      await prisma.guest.updateMany({
        where: {
          id: message.guestId,
          inviteStatus: { in: inviteStatus === 'lido' ? ['enviado', 'entregue'] : ['enviado'] },
        },
        data: { inviteStatus },
      })
    }
    applied++
  }

  if (applied) logger.info('WhatsApp webhook - status atualizados', { applied })
  // A Meta reenvia se não receber 200
  return NextResponse.json({ ok: true })
}
