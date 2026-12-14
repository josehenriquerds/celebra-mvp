import { type NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { verifyPassword } from '@/lib/auth/password'
import { prisma } from '@/lib/prisma'
import {
  assertWithinRateLimit,
  clearAuthFailures,
  getLockoutState,
  LockoutError,
  RateLimitError,
  registerAuthFailure,
} from '@/lib/rate-limit'
import { clientIp, isSameOrigin, setPartnerSessionCookie } from '@/server/partner/auth'

const schema = z.object({ email: z.string().trim().email(), password: z.string().min(1).max(200) })

/** POST /api/partner-auth/login — login da área do fornecedor (e-mail + senha) */
export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) return NextResponse.json({ error: 'Origem inválida' }, { status: 403 })
  const parsed = schema.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: 'Informe e-mail e senha' }, { status: 400 })
  const email = parsed.data.email.toLowerCase()
  const lockKey = `partner-auth:${email}`

  try {
    assertWithinRateLimit(`partner-login:ip:${clientIp(req)}`, { max: 10 })
    const lockout = getLockoutState(lockKey)
    if (lockout.blocked) throw new LockoutError('Muitas tentativas. Tente mais tarde.', lockout.retryAfter)

    const partner = await prisma.vendorPartner.findFirst({ where: { email: { equals: email, mode: 'insensitive' } } })
    const valid = partner?.passwordHash ? await verifyPassword(parsed.data.password, partner.passwordHash) : false
    if (!partner || !valid) {
      registerAuthFailure(lockKey)
      return NextResponse.json({ error: 'E-mail ou senha inválidos' }, { status: 401 })
    }
    if (partner.status === 'rejected' || partner.status === 'suspended') {
      return NextResponse.json({ error: 'Cadastro sem acesso. Fale com parceiros@celebre.app.' }, { status: 403 })
    }

    clearAuthFailures(lockKey)
    await prisma.vendorPartner.update({ where: { id: partner.id }, data: { lastLoginAt: new Date() } })
    return setPartnerSessionCookie(
      NextResponse.json({ ok: true, status: partner.status, companyName: partner.companyName }),
      partner,
      req
    )
  } catch (error) {
    if (error instanceof RateLimitError || error instanceof LockoutError) {
      return NextResponse.json({ error: error.message }, { status: 429 })
    }
    throw error
  }
}
