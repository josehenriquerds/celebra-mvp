import { type NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { authorizeEventRole } from '@/server/api-auth'
import type { Prisma } from '@prisma/client'

export const dynamic = 'force-dynamic'

type Params = { params: Promise<{ id: string }> }

const DEFAULT_SETTINGS = {
  branding: {
    primaryColor: '#863f44',
    logo: null as string | null,
    customDomain: null as string | null,
  },
  lgpd: {
    consentRequired: true,
    dataRetentionDays: 365,
    autoDeleteAfterEvent: false,
  },
  integrations: {
    googleCalendar: { enabled: false, clientId: null, refreshToken: null },
    outlook: { enabled: false, clientId: null, refreshToken: null },
  },
  notifications: {
    emailEnabled: false,
    smsEnabled: false,
    portalEnabled: true,
  },
}

const DEFAULT_TEMPLATES = {
  rsvpConfirmation:
    'Olá {{name}}! Confirmamos sua presença em {{eventTitle}}. Data: {{date}}. Local: {{venue}}.',
  rsvpReminder: 'Oi {{name}}! Não esqueça: {{eventTitle}} é amanhã às {{time}}. Nos vemos lá! 🎉',
  thankYou: 'Obrigado por comparecer ao {{eventTitle}}, {{name}}! Foi um prazer te receber. ❤️',
  customMessage: '',
}

const settingsSchema = z.object({
  branding: z
    .object({
      primaryColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
      logo: z.union([z.string().url().max(500), z.literal('')]).nullable(),
      customDomain: z.string().max(253).nullable(),
    })
    .partial()
    .optional(),
  lgpd: z
    .object({
      consentRequired: z.boolean(),
      dataRetentionDays: z.coerce.number().int().min(30).max(3650),
      autoDeleteAfterEvent: z.boolean(),
    })
    .partial()
    .optional(),
  integrations: z
    .object({
      googleCalendar: z.object({ enabled: z.boolean() }).partial(),
      outlook: z.object({ enabled: z.boolean() }).partial(),
    })
    .partial()
    .optional(),
  notifications: z
    .object({ emailEnabled: z.boolean(), smsEnabled: z.boolean(), portalEnabled: z.boolean() })
    .partial()
    .optional(),
})

const templatesSchema = z
  .object({
    rsvpConfirmation: z.string().max(2000),
    rsvpReminder: z.string().max(2000),
    thankYou: z.string().max(2000),
    customMessage: z.string().max(2000),
  })
  .partial()

type StoredSettings = {
  settings?: z.infer<typeof settingsSchema>
  templates?: z.infer<typeof templatesSchema>
}

function merge(stored: StoredSettings | null) {
  const s = stored?.settings ?? {}
  return {
    settings: {
      branding: { ...DEFAULT_SETTINGS.branding, ...s.branding },
      lgpd: { ...DEFAULT_SETTINGS.lgpd, ...s.lgpd },
      integrations: {
        googleCalendar: {
          ...DEFAULT_SETTINGS.integrations.googleCalendar,
          ...s.integrations?.googleCalendar,
        },
        outlook: { ...DEFAULT_SETTINGS.integrations.outlook, ...s.integrations?.outlook },
      },
      notifications: { ...DEFAULT_SETTINGS.notifications, ...s.notifications },
    },
    templates: { ...DEFAULT_TEMPLATES, ...stored?.templates },
  }
}

// GET /api/events/:id/settings
export async function GET(request: NextRequest, { params }: Params) {
  const { id } = await params
  const denied = await authorizeEventRole(request, id, ['OWNER', 'ADMIN', 'STAFF'])
  if (denied) return denied

  const event = await prisma.event.findUnique({ where: { id }, select: { settings: true } })
  if (!event) return NextResponse.json({ error: 'Evento não encontrado' }, { status: 404 })

  return NextResponse.json(merge(event.settings as StoredSettings | null))
}

// PATCH /api/events/:id/settings - grava as preferências do evento (OWNER/ADMIN)
export async function PATCH(request: NextRequest, { params }: Params) {
  const { id } = await params
  const denied = await authorizeEventRole(request, id, ['OWNER', 'ADMIN'])
  if (denied) return denied

  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>
  const settings = settingsSchema.safeParse(body.settings ?? {})
  const templates = templatesSchema.safeParse(body.templates ?? {})
  if (!settings.success || !templates.success) {
    const issue = (settings.error ?? templates.error)?.issues[0]
    return NextResponse.json(
      { error: issue ? `${issue.path.join('.')}: ${issue.message}` : 'Dados inválidos' },
      { status: 422 }
    )
  }

  const event = await prisma.event.findUnique({ where: { id }, select: { settings: true } })
  if (!event) return NextResponse.json({ error: 'Evento não encontrado' }, { status: 404 })

  const current = (event.settings as StoredSettings | null) ?? {}
  const next: StoredSettings = {
    settings: { ...current.settings, ...settings.data },
    templates: { ...current.templates, ...templates.data },
  }

  await prisma.event.update({
    where: { id },
    data: { settings: next as Prisma.InputJsonValue },
  })

  return NextResponse.json({ success: true, ...merge(next) })
}
