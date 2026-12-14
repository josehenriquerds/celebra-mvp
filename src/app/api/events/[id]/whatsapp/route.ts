import { type NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { normalizePhone } from '@/lib/phone'
import { prisma } from '@/lib/prisma'
import { assertWithinRateLimit, RateLimitError } from '@/lib/rate-limit'
import { authorizeEventRole } from '@/server/api-auth'
import { ensurePortalTokens } from '@/server/guest-portal'
import { getWhatsAppConfig, sendTemplate, WhatsAppError } from '@/server/whatsapp/cloud-api'
import { isWhatsAppEnabledForEvent, setWhatsAppEnabledForEvent } from '@/server/whatsapp/event-settings'

export const dynamic = 'force-dynamic'

type RouteContext = { params: Promise<{ id: string }> }

const MAX_PER_REQUEST = 200

/** GET /api/events/:id/whatsapp — configuração e estatísticas de envio */
export async function GET(req: NextRequest, { params }: RouteContext) {
  const { id: eventId } = await params
  const denied = await authorizeEventRole(req, eventId, ['OWNER', 'ADMIN', 'STAFF'])
  if (denied) return denied

  const config = getWhatsAppConfig()
  const [enabled, byStatus, eligible, recent] = await Promise.all([
    isWhatsAppEnabledForEvent(eventId),
    prisma.outboundMessage.groupBy({
      by: ['status'],
      where: { eventId, channel: 'whatsapp' },
      _count: { _all: true },
    }),
    prisma.guest.count({
      where: { eventId, optOut: false, inviteStatus: 'nao_enviado', contact: { phone: { not: null } } },
    }),
    prisma.outboundMessage.findMany({
      where: { eventId, channel: 'whatsapp' },
      orderBy: { createdAt: 'desc' },
      take: 20,
      select: {
        id: true,
        status: true,
        error: true,
        createdAt: true,
        guest: { select: { contact: { select: { fullName: true } } } },
      },
    }),
  ])

  return NextResponse.json({
    configured: Boolean(config),
    enabled,
    template: config?.inviteTemplate ?? null,
    pendingInvites: eligible,
    stats: Object.fromEntries(byStatus.map((row) => [row.status, row._count._all])),
    recent: recent.map((m) => ({
      id: m.id,
      status: m.status,
      error: m.error,
      createdAt: m.createdAt,
      guestName: m.guest?.contact.fullName ?? null,
    })),
  })
}

const bodySchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('toggle'), enabled: z.boolean() }),
  z.object({
    action: z.literal('send'),
    /** Sem lista: todos os convidados com telefone que ainda não receberam convite */
    guestIds: z.array(z.string().min(1)).max(MAX_PER_REQUEST).optional(),
  }),
])

/** POST /api/events/:id/whatsapp — liga/desliga ou envia convites pelo WhatsApp oficial */
export async function POST(req: NextRequest, { params }: RouteContext) {
  const { id: eventId } = await params
  const denied = await authorizeEventRole(req, eventId, ['OWNER', 'ADMIN'])
  if (denied) return denied

  const parsed = bodySchema.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: 'Dados inválidos' }, { status: 422 })

  const config = getWhatsAppConfig()
  if (!config) {
    return NextResponse.json(
      { error: 'WhatsApp oficial não está configurado neste servidor' },
      { status: 409 }
    )
  }

  if (parsed.data.action === 'toggle') {
    await setWhatsAppEnabledForEvent(eventId, parsed.data.enabled)
    return NextResponse.json({ enabled: parsed.data.enabled })
  }

  if (!(await isWhatsAppEnabledForEvent(eventId))) {
    return NextResponse.json({ error: 'Ative o WhatsApp para este evento primeiro' }, { status: 409 })
  }

  try {
    assertWithinRateLimit(`whatsapp:${eventId}`, { windowMs: 60 * 60 * 1000, max: 10 })
  } catch (error) {
    if (error instanceof RateLimitError) {
      return NextResponse.json({ error: 'Muitos envios seguidos. Tente mais tarde.' }, { status: 429 })
    }
    throw error
  }

  const event = await prisma.event.findUnique({
    where: { id: eventId },
    select: { title: true, dateTime: true },
  })
  if (!event) return NextResponse.json({ error: 'Evento não encontrado' }, { status: 404 })

  const guests = await prisma.guest.findMany({
    where: {
      eventId,
      optOut: false,
      ...(parsed.data.guestIds ? { id: { in: parsed.data.guestIds } } : { inviteStatus: 'nao_enviado' }),
    },
    take: MAX_PER_REQUEST,
    select: { id: true, contact: { select: { fullName: true, phone: true } } },
  })

  const tokens = await ensurePortalTokens(guests.map((g) => g.id))
  const date = event.dateTime.toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    timeZone: 'America/Sao_Paulo',
  })

  const result = { sent: 0, failed: 0, skipped: 0, errors: [] as string[] }
  for (const guest of guests) {
    let phone: string
    try {
      phone = normalizePhone(guest.contact.phone ?? '')
    } catch {
      result.skipped++
      continue
    }

    const message = await prisma.outboundMessage.create({
      data: { eventId, guestId: guest.id, channel: 'whatsapp', template: config.inviteTemplate, toPhone: phone },
    })
    try {
      const providerMessageId = await sendTemplate(config, {
        to: phone,
        template: config.inviteTemplate,
        lang: config.templateLang,
        bodyParams: [guest.contact.fullName.split(' ')[0] ?? guest.contact.fullName, event.title, date],
        urlButtonSuffix: tokens.get(guest.id),
      })
      await prisma.$transaction([
        prisma.outboundMessage.update({ where: { id: message.id }, data: { providerMessageId, status: 'sent' } }),
        prisma.guest.updateMany({
          where: { id: guest.id, inviteStatus: 'nao_enviado' },
          data: { inviteStatus: 'enviado', inviteSentAt: new Date() },
        }),
      ])
      result.sent++
    } catch (error) {
      const text = error instanceof WhatsAppError ? error.message : 'Erro de rede'
      await prisma.outboundMessage.update({ where: { id: message.id }, data: { status: 'failed', error: text } })
      result.failed++
      if (result.errors.length < 3 && !result.errors.includes(text)) result.errors.push(text)
      // Token inválido/expirado: não adianta continuar
      if (error instanceof WhatsAppError && error.status === 401) break
    }
  }

  return NextResponse.json(result)
}
