import 'server-only'
import { prisma } from '@/lib/prisma'

type Stored = { settings?: { whatsapp?: { enabled?: boolean } } & Record<string, unknown> } & Record<string, unknown>

/** O envio pelo WhatsApp é ligado por evento (Configurações > WhatsApp). */
export async function isWhatsAppEnabledForEvent(eventId: string) {
  const event = await prisma.event.findUnique({ where: { id: eventId }, select: { settings: true } })
  return Boolean((event?.settings as Stored | null)?.settings?.whatsapp?.enabled)
}

export async function setWhatsAppEnabledForEvent(eventId: string, enabled: boolean) {
  const event = await prisma.event.findUnique({ where: { id: eventId }, select: { settings: true } })
  const current = (event?.settings as Stored | null) ?? {}
  const next = { ...current, settings: { ...current.settings, whatsapp: { enabled } } }
  await prisma.event.update({ where: { id: eventId }, data: { settings: next } })
}
