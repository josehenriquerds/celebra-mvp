import { type NextRequest, NextResponse } from 'next/server'
import { isSameOrigin, requirePartner } from '@/server/partner/auth'
import { loadPartnerProfile, partnerProfileSchema, updatePartnerProfile } from '@/server/partner/profile'

export const dynamic = 'force-dynamic'

/** GET /api/partner/me — perfil e números do fornecedor logado */
export async function GET(req: NextRequest) {
  const { partner, response } = await requirePartner(req)
  if (!partner) return response
  return NextResponse.json(await loadPartnerProfile(partner.id))
}

/** PATCH /api/partner/me — o fornecedor edita o próprio perfil */
export async function PATCH(req: NextRequest) {
  if (!isSameOrigin(req)) return NextResponse.json({ error: 'Origem inválida' }, { status: 403 })
  const { partner, response } = await requirePartner(req)
  if (!partner) return response
  const parsed = partnerProfileSchema.safeParse(await req.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json({ error: 'Dados inválidos', details: parsed.error.flatten() }, { status: 400 })
  }
  await updatePartnerProfile(partner.id, parsed.data)
  return NextResponse.json(await loadPartnerProfile(partner.id))
}
