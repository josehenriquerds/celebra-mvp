import 'server-only'
import { createHash, randomBytes } from 'crypto'
import { prisma } from '@/lib/prisma'
import type { HostRole } from '@prisma/client'

export const TEAM_INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000

export const ROLE_LABEL: Record<HostRole, string> = {
  OWNER: 'Organizador(a)',
  ADMIN: 'Co-organizador(a)',
  STAFF: 'Equipe',
}

export const ROLE_RANK: Record<HostRole, number> = { OWNER: 3, ADMIN: 2, STAFF: 1 }

export function hashInviteToken(token: string) {
  return createHash('sha256').update(token).digest('hex')
}

export function inviteUrl(token: string, origin: string) {
  return `${origin.replace(/\/$/, '')}/equipe/convite/${token}`
}

export async function createTeamInvite(input: {
  eventId: string
  role: Exclude<HostRole, 'OWNER'>
  label?: string | null
  createdByHostId: string
}) {
  const token = randomBytes(24).toString('base64url')
  const invite = await prisma.eventTeamInvite.create({
    data: {
      eventId: input.eventId,
      role: input.role,
      label: input.label ?? null,
      createdByHostId: input.createdByHostId,
      tokenHash: hashInviteToken(token),
      expiresAt: new Date(Date.now() + TEAM_INVITE_TTL_MS),
    },
  })
  return { invite, token }
}

export type InviteState = 'valid' | 'expired' | 'used' | 'revoked' | 'not_found'

export async function findTeamInvite(token: string) {
  if (!/^[A-Za-z0-9_-]{20,80}$/.test(token)) return { state: 'not_found' as InviteState, invite: null }
  const invite = await prisma.eventTeamInvite.findUnique({
    where: { tokenHash: hashInviteToken(token) },
    include: {
      event: { select: { id: true, title: true, dateTime: true } },
      createdBy: { select: { name: true } },
    },
  })
  if (!invite) return { state: 'not_found' as InviteState, invite: null }
  const state: InviteState = invite.revokedAt
    ? 'revoked'
    : invite.acceptedAt
      ? 'used'
      : invite.expiresAt < new Date()
        ? 'expired'
        : 'valid'
  return { state, invite }
}

/** Entra na equipe. Se já participa, mantém o papel mais alto. Convite é de uso único. */
export async function acceptTeamInvite(token: string, hostId: string) {
  const { state, invite } = await findTeamInvite(token)
  if (state !== 'valid' || !invite) return { ok: false as const, state }

  return prisma.$transaction(async (tx) => {
    const claimed = await tx.eventTeamInvite.updateMany({
      where: { id: invite.id, acceptedAt: null, revokedAt: null },
      data: { acceptedAt: new Date(), acceptedByHostId: hostId },
    })
    if (claimed.count === 0) return { ok: false as const, state: 'used' as InviteState }

    const existing = await tx.hostOnEvent.findUnique({
      where: { hostId_eventId: { hostId, eventId: invite.eventId } },
    })
    if (!existing) {
      await tx.hostOnEvent.create({ data: { hostId, eventId: invite.eventId, role: invite.role } })
    } else if (ROLE_RANK[invite.role] > ROLE_RANK[existing.role]) {
      await tx.hostOnEvent.update({
        where: { hostId_eventId: { hostId, eventId: invite.eventId } },
        data: { role: invite.role },
      })
    }
    return { ok: true as const, state: 'valid' as InviteState, eventId: invite.eventId, alreadyMember: Boolean(existing) }
  })
}
