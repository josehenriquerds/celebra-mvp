import { NextResponse, type NextRequest } from 'next/server'
import { z } from 'zod'
import { assertCsrf, CsrfError } from '@/lib/auth/csrf'
import { prisma } from '@/lib/prisma'
import { authorizeEvent, authorizeEventRole } from '@/server/api-auth'

export const dynamic = 'force-dynamic'

const EVENT_SELECT = {
  id: true,
  title: true,
  dateTime: true,
  venueName: true,
  address: true,
  budgetTotal: true,
  hosts: true,
  createdAt: true,
  updatedAt: true,
} as const

type Params = { params: Promise<{ id: string }> }

// GET /api/events/:id - dados básicos do evento
export async function GET(req: NextRequest, { params }: Params) {
  const { id } = await params
  const denied = await authorizeEvent(req, id)
  if (denied) return denied

  const event = await prisma.event.findUnique({ where: { id }, select: EVENT_SELECT })
  if (!event) return NextResponse.json({ error: 'Evento não encontrado' }, { status: 404 })
  return NextResponse.json(event)
}

const updateEventSchema = z
  .object({
    title: z.string().trim().min(3, 'Dê um nome ao evento').max(120),
    dateTime: z.coerce.date().refine((d) => !Number.isNaN(d.getTime()), 'Data inválida'),
    venueName: z.string().trim().min(2, 'Informe o local').max(120),
    address: z.string().trim().min(5, 'Informe o endereço').max(240),
    budgetTotal: z.coerce.number().min(0).max(100_000_000),
    hosts: z.array(z.string().trim().min(1).max(80)).max(6),
  })
  .partial()

// PATCH /api/events/:id - edita os dados do evento (OWNER ou ADMIN)
export async function PATCH(req: NextRequest, { params }: Params) {
  try {
    assertCsrf(req)
  } catch (error) {
    if (error instanceof CsrfError) return NextResponse.json({ error: error.message }, { status: 403 })
    throw error
  }

  const { id } = await params
  const denied = await authorizeEventRole(req, id, ['OWNER', 'ADMIN'])
  if (denied) return denied

  const parsed = updateEventSchema.safeParse(await req.json().catch(() => ({})))
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Dados inválidos' },
      { status: 422 }
    )
  }

  const event = await prisma.event.update({ where: { id }, data: parsed.data, select: EVENT_SELECT })
  return NextResponse.json(event)
}
