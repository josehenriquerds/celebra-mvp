import 'server-only'
import { NextResponse, type NextRequest } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { prisma } from '@/lib/prisma'

/**
 * Autorização das rotas de API.
 *
 * O middleware garante que existe um anfitrião logado. Aqui conferimos, no banco,
 * se ele participa do evento dono do recurso (convidado, mesa, tarefa...), porque
 * essas rotas recebem só o id do recurso e não o id do evento.
 */

export type ResourceKind =
  | 'guest'
  | 'table'
  | 'seat'
  | 'task'
  | 'segment'
  | 'gift'
  | 'giftOffer'
  | 'vendor'

export interface ApiHost {
  hostId: string
  email: string | null
}

function secret() {
  return process.env.NEXTAUTH_SECRET ?? process.env.AUTH_SECRET
}

export async function getApiHost(req: NextRequest): Promise<ApiHost | null> {
  const token = await getToken({ req, secret: secret() })
  if (!token?.hostId) return null
  return { hostId: token.hostId as string, email: (token.email as string | null | undefined) ?? null }
}

export async function hostHasEvent(hostId: string, eventId: string): Promise<boolean> {
  const membership = await prisma.hostOnEvent.findUnique({
    where: { hostId_eventId: { hostId, eventId } },
    select: { eventId: true },
  })
  return Boolean(membership)
}

export async function resolveEventId(kind: ResourceKind, id: string): Promise<string | null> {
  switch (kind) {
    case 'guest':
      return (await prisma.guest.findUnique({ where: { id }, select: { eventId: true } }))?.eventId ?? null
    case 'table':
      return (await prisma.table.findUnique({ where: { id }, select: { eventId: true } }))?.eventId ?? null
    case 'seat':
      return (
        (await prisma.seat.findUnique({ where: { id }, select: { table: { select: { eventId: true } } } }))
          ?.table.eventId ?? null
      )
    case 'task':
      return (await prisma.task.findUnique({ where: { id }, select: { eventId: true } }))?.eventId ?? null
    case 'segment':
      return (await prisma.segmentTag.findUnique({ where: { id }, select: { eventId: true } }))?.eventId ?? null
    case 'gift':
      return (
        (await prisma.giftRegistryItem.findUnique({ where: { id }, select: { eventId: true } }))?.eventId ?? null
      )
    case 'giftOffer':
      return (
        (await prisma.giftOffer.findUnique({ where: { id }, select: { gift: { select: { eventId: true } } } }))
          ?.gift.eventId ?? null
      )
    case 'vendor':
      return (await prisma.vendor.findUnique({ where: { id }, select: { eventId: true } }))?.eventId ?? null
  }
}

const unauthenticated = () => NextResponse.json({ error: 'Não autenticado' }, { status: 401 })
const forbidden = () => NextResponse.json({ error: 'Sem permissão para este evento' }, { status: 403 })

/** Devolve uma resposta de erro se o anfitrião logado não participa do evento; senão null. */
export async function authorizeEvent(req: NextRequest, eventId: string | null | undefined) {
  const host = await getApiHost(req)
  if (!host) return unauthenticated()
  if (!eventId || !(await hostHasEvent(host.hostId, eventId))) return forbidden()
  return null
}

/** Igual a authorizeEvent, descobrindo o evento a partir do recurso. 404 se o recurso não existe. */
export async function authorizeResource(req: NextRequest, kind: ResourceKind, id: string) {
  const host = await getApiHost(req)
  if (!host) return unauthenticated()
  const eventId = await resolveEventId(kind, id)
  if (!eventId) return NextResponse.json({ error: 'Não encontrado' }, { status: 404 })
  if (!(await hostHasEvent(host.hostId, eventId))) return forbidden()
  return null
}

/** Exige um papel mínimo no evento (OWNER > ADMIN > STAFF). */
export async function authorizeEventRole(
  req: NextRequest,
  eventId: string,
  allowed: Array<'OWNER' | 'ADMIN' | 'STAFF'>
) {
  const host = await getApiHost(req)
  if (!host) return unauthenticated()
  const membership = await prisma.hostOnEvent.findUnique({
    where: { hostId_eventId: { hostId: host.hostId, eventId } },
    select: { role: true },
  })
  if (!membership) return forbidden()
  if (!allowed.includes(membership.role)) {
    return NextResponse.json(
      { error: 'Seu papel neste evento não permite esta ação' },
      { status: 403 }
    )
  }
  return null
}

export function isPlatformAdminEmail(email: string | null | undefined) {
  if (!email) return false
  const admins = (process.env.PLATFORM_ADMIN_EMAILS ?? '')
    .split(',')
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean)
  return admins.includes(email.toLowerCase())
}

/** Moderação do marketplace de fornecedores: só e-mails listados em PLATFORM_ADMIN_EMAILS. */
export async function authorizePlatformAdmin(req: NextRequest) {
  const host = await getApiHost(req)
  if (!host) return unauthenticated()
  if (!isPlatformAdminEmail(host.email)) {
    return NextResponse.json({ error: 'Acesso restrito à administração da plataforma' }, { status: 403 })
  }
  return null
}
