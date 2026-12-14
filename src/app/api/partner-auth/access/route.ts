import { type NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { hashPassword, passwordMeetsRequirements } from '@/lib/auth/password'
import { prisma } from '@/lib/prisma'
import { assertWithinRateLimit, RateLimitError } from '@/lib/rate-limit'
import { clientIp, findPartnerByAccessToken, isSameOrigin, setPartnerSessionCookie } from '@/server/partner/auth'

const schema = z.object({ token: z.string().min(20).max(100), password: z.string().min(8).max(200) })

/** POST /api/partner-auth/access — usa o link de acesso para definir a senha e entrar */
export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) return NextResponse.json({ error: 'Origem inválida' }, { status: 403 })
  try {
    assertWithinRateLimit(`partner-access:ip:${clientIp(req)}`, { max: 10 })
  } catch (error) {
    if (error instanceof RateLimitError) return NextResponse.json({ error: error.message }, { status: 429 })
    throw error
  }

  const parsed = schema.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: 'A senha precisa ter pelo menos 8 caracteres' }, { status: 400 })
  if (!passwordMeetsRequirements(parsed.data.password)) {
    return NextResponse.json({ error: 'Use pelo menos 8 caracteres, com uma letra maiúscula e um número' }, { status: 400 })
  }

  const partner = await findPartnerByAccessToken(parsed.data.token)
  if (!partner) return NextResponse.json({ error: 'Link inválido ou expirado. Peça um novo à equipe Celebre.' }, { status: 410 })

  await prisma.vendorPartner.update({
    where: { id: partner.id },
    data: {
      passwordHash: await hashPassword(parsed.data.password),
      accessTokenHash: null,
      accessTokenExpiresAt: null,
      lastLoginAt: new Date(),
    },
  })
  return setPartnerSessionCookie(NextResponse.json({ ok: true }), partner, req)
}
