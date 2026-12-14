import { type NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { getApiHost } from '@/server/api-auth'
import { refreshSessionCookie } from '@/server/auth-session'

type Ctx = { params: Promise<{ id: string; hostId: string }> }

async function load(req: NextRequest, eventId: string, targetHostId: string) {
  const me = await getApiHost(req)
  if (!me) return { error: NextResponse.json({ error: 'Não autenticado' }, { status: 401 }) }
  const [mine, target, owners] = await Promise.all([
    prisma.hostOnEvent.findUnique({ where: { hostId_eventId: { hostId: me.hostId, eventId } } }),
    prisma.hostOnEvent.findUnique({ where: { hostId_eventId: { hostId: targetHostId, eventId } } }),
    prisma.hostOnEvent.count({ where: { eventId, role: 'OWNER' } }),
  ])
  if (!mine) return { error: NextResponse.json({ error: 'Sem permissão para este evento' }, { status: 403 }) }
  if (!target) return { error: NextResponse.json({ error: 'Membro não encontrado' }, { status: 404 }) }
  return { me, mine, target, owners }
}

const patchSchema = z.object({ role: z.enum(['OWNER', 'ADMIN', 'STAFF']) })

/** PATCH /api/events/:id/team/members/:hostId — muda o papel (só organizador) */
export async function PATCH(req: NextRequest, { params }: Ctx) {
  const { id: eventId, hostId } = await params
  const ctx = await load(req, eventId, hostId)
  if ('error' in ctx) return ctx.error
  if (ctx.mine.role !== 'OWNER') return NextResponse.json({ error: 'Só o organizador muda papéis' }, { status: 403 })

  const parsed = patchSchema.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: 'Papel inválido' }, { status: 400 })
  if (ctx.target.role === 'OWNER' && parsed.data.role !== 'OWNER' && ctx.owners <= 1) {
    return NextResponse.json({ error: 'O evento precisa de pelo menos um organizador' }, { status: 409 })
  }

  await prisma.hostOnEvent.update({
    where: { hostId_eventId: { hostId, eventId } },
    data: { role: parsed.data.role },
  })
  const response = NextResponse.json({ ok: true })
  // Se mudou o próprio papel, atualiza a sessão
  return hostId === ctx.me.hostId ? refreshSessionCookie(req, response) : response
}

/** DELETE /api/events/:id/team/members/:hostId — remove membro (organizador) ou sai da equipe (o próprio) */
export async function DELETE(req: NextRequest, { params }: Ctx) {
  const { id: eventId, hostId } = await params
  const ctx = await load(req, eventId, hostId)
  if ('error' in ctx) return ctx.error
  const leaving = hostId === ctx.me.hostId
  if (!leaving && ctx.mine.role !== 'OWNER') {
    return NextResponse.json({ error: 'Só o organizador remove membros' }, { status: 403 })
  }
  if (ctx.target.role === 'OWNER' && ctx.owners <= 1) {
    return NextResponse.json({ error: 'O evento precisa de pelo menos um organizador' }, { status: 409 })
  }
  await prisma.hostOnEvent.delete({ where: { hostId_eventId: { hostId, eventId } } })
  const response = NextResponse.json({ ok: true, left: leaving })
  return leaving ? refreshSessionCookie(req, response) : response
}
