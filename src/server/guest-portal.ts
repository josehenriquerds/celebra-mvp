import 'server-only'
import crypto from 'crypto'
import { prisma } from '@/lib/prisma'

/**
 * Portal web do convidado.
 *
 * Cada convidado recebe um token aleatório (guardado em `guests.portal_token`)
 * que dá acesso ao link público `/guest/<token>`. O token não é derivado do id,
 * então não pode ser adivinhado, e pode ser revogado gerando um novo.
 */

const TOKEN_BYTES = 24 // 32 caracteres base64url

export function generatePortalToken(): string {
  return crypto.randomBytes(TOKEN_BYTES).toString('base64url')
}

export function isWellFormedToken(token: string): boolean {
  return /^[A-Za-z0-9_-]{20,64}$/.test(token)
}

/** Garante que cada convidado informado tenha um token; devolve id -> token. */
export async function ensurePortalTokens(guestIds: string[]): Promise<Map<string, string>> {
  const guests = await prisma.guest.findMany({
    where: { id: { in: guestIds } },
    select: { id: true, portalToken: true },
  })

  const result = new Map<string, string>()
  for (const guest of guests) {
    if (guest.portalToken) {
      result.set(guest.id, guest.portalToken)
      continue
    }
    const token = generatePortalToken()
    await prisma.guest.update({ where: { id: guest.id }, data: { portalToken: token } })
    result.set(guest.id, token)
  }
  return result
}

/** Gera um token novo, invalidando o link antigo. */
export async function rotatePortalToken(guestId: string): Promise<string> {
  const token = generatePortalToken()
  await prisma.guest.update({ where: { id: guestId }, data: { portalToken: token } })
  return token
}

export async function findGuestIdByToken(token: string): Promise<string | null> {
  if (!isWellFormedToken(token)) return null
  const guest = await prisma.guest.findUnique({
    where: { portalToken: token },
    select: { id: true },
  })
  return guest?.id ?? null
}

/** URL pública do convite. Usa NEXT_PUBLIC_APP_URL quando definido, senão a origem da requisição. */
export function buildInviteUrl(token: string, origin?: string): string {
  const base = (process.env.NEXT_PUBLIC_APP_URL || origin || '').replace(/\/$/, '')
  return `${base}/guest/${token}`
}
