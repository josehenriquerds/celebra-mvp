/**
 * Sessão do fornecedor parceiro: cookie próprio, separado da sessão do anfitrião.
 * Este arquivo roda também no middleware (edge), então não importa Prisma.
 */
import { decode, encode, type JWT } from 'next-auth/jwt'

export const PARTNER_SESSION_MAX_AGE = 30 * 24 * 60 * 60

export function partnerCookieName(secure: boolean) {
  return secure ? '__Secure-celebre.partner-session' : 'celebre.partner-session'
}

function partnerSecret() {
  const base = process.env.NEXTAUTH_SECRET ?? process.env.AUTH_SECRET
  if (!base) throw new Error('NEXTAUTH_SECRET ausente')
  // Chave diferente da sessão do anfitrião: um cookie não serve no lugar do outro
  return `${base}:partner-session`
}

export interface PartnerSessionToken {
  partnerId: string
  companyName?: string
}

export async function encodePartnerSession(token: PartnerSessionToken) {
  return encode({
    // O tipo JWT do projeto exige hostId (sessão do anfitrião); aqui o payload é outro
    token: { sub: token.partnerId, partnerId: token.partnerId, companyName: token.companyName } as unknown as JWT,
    secret: partnerSecret(),
    maxAge: PARTNER_SESSION_MAX_AGE,
  })
}

export async function decodePartnerSession(value: string | undefined | null): Promise<PartnerSessionToken | null> {
  if (!value) return null
  try {
    const token = await decode({ token: value, secret: partnerSecret() })
    if (!token || typeof token.partnerId !== 'string') return null
    return { partnerId: token.partnerId, companyName: token.companyName as string | undefined }
  } catch {
    return null
  }
}

type CookieSource = { get(name: string): { value: string } | undefined }

export function readPartnerCookie(cookies: CookieSource) {
  return cookies.get(partnerCookieName(true))?.value ?? cookies.get(partnerCookieName(false))?.value
}
