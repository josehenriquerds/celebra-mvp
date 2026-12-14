import 'server-only'
import { createHash, randomBytes } from 'crypto'
import { cookies } from 'next/headers'
import { NextResponse, type NextRequest } from 'next/server'
import {
  decodePartnerSession,
  encodePartnerSession,
  PARTNER_SESSION_MAX_AGE,
  partnerCookieName,
  readPartnerCookie,
} from '@/lib/partner-session'
import { prisma } from '@/lib/prisma'

export const ACCESS_LINK_TTL_MS = 7 * 24 * 60 * 60 * 1000

function isSecure(req?: NextRequest) {
  if (req) return req.nextUrl.protocol === 'https:'
  return (process.env.NEXTAUTH_URL ?? '').startsWith('https://')
}

export function hashToken(token: string) {
  return createHash('sha256').update(token).digest('hex')
}

export function generateAccessToken() {
  return randomBytes(32).toString('base64url')
}

/** Cria um link de acesso (definir senha) válido por 7 dias. Devolve o token em claro. */
export async function createPartnerAccessToken(partnerId: string) {
  const token = generateAccessToken()
  await prisma.vendorPartner.update({
    where: { id: partnerId },
    data: { accessTokenHash: hashToken(token), accessTokenExpiresAt: new Date(Date.now() + ACCESS_LINK_TTL_MS) },
  })
  return token
}

export async function findPartnerByAccessToken(token: string) {
  if (!/^[A-Za-z0-9_-]{20,100}$/.test(token)) return null
  const partner = await prisma.vendorPartner.findUnique({ where: { accessTokenHash: hashToken(token) } })
  if (!partner || !partner.accessTokenExpiresAt || partner.accessTokenExpiresAt < new Date()) return null
  if (partner.status === 'rejected' || partner.status === 'suspended') return null
  return partner
}

export async function setPartnerSessionCookie(
  response: NextResponse,
  partner: { id: string; companyName: string },
  req?: NextRequest
) {
  const secure = isSecure(req)
  response.cookies.set(partnerCookieName(secure), await encodePartnerSession({ partnerId: partner.id, companyName: partner.companyName }), {
    httpOnly: true,
    sameSite: 'lax',
    secure,
    path: '/',
    maxAge: PARTNER_SESSION_MAX_AGE,
  })
  response.headers.set('Cache-Control', 'no-store')
  return response
}

export function clearPartnerSessionCookie(response: NextResponse) {
  for (const secure of [true, false]) {
    response.cookies.set(partnerCookieName(secure), '', { path: '/', maxAge: 0, secure, httpOnly: true })
  }
  return response
}

/** Parceiro logado (rotas de API). Recusa contas suspensas/recusadas. */
export async function getPartnerFromRequest(req: NextRequest) {
  const session = await decodePartnerSession(readPartnerCookie(req.cookies))
  if (!session) return null
  const partner = await prisma.vendorPartner.findUnique({ where: { id: session.partnerId } })
  if (!partner || partner.status === 'rejected' || partner.status === 'suspended') return null
  return partner
}

/** Parceiro logado (componentes de servidor). */
export async function getPartnerFromCookies() {
  const store = await cookies()
  const session = await decodePartnerSession(readPartnerCookie(store))
  if (!session) return null
  return prisma.vendorPartner.findUnique({ where: { id: session.partnerId } })
}

export async function requirePartner(req: NextRequest) {
  const partner = await getPartnerFromRequest(req)
  if (!partner) {
    return { partner: null, response: NextResponse.json({ error: 'Faça login na área do fornecedor' }, { status: 401 }) }
  }
  return { partner, response: null }
}


export { clientIp, isSameOrigin } from '@/server/http'
