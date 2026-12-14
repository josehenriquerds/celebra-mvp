import { type NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { authorizePlatformAdmin } from '@/server/api-auth'
import { createPartnerAccessToken } from '@/server/partner/auth'

/**
 * POST /api/vendor-partners/:id/access-link
 * Gera um link (válido por 7 dias) para o fornecedor definir a senha da área dele.
 * Sem provedor de e-mail, a equipe envia o link pelo canal que preferir.
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const denied = await authorizePlatformAdmin(req)
  if (denied) return denied
  const { id } = await params
  const partner = await prisma.vendorPartner.findUnique({ where: { id }, select: { id: true, status: true } })
  if (!partner) return NextResponse.json({ error: 'Parceiro não encontrado' }, { status: 404 })
  if (partner.status === 'rejected' || partner.status === 'suspended') {
    return NextResponse.json({ error: 'Parceiro sem acesso (recusado ou suspenso)' }, { status: 409 })
  }
  const token = await createPartnerAccessToken(partner.id)
  const origin = process.env.NEXT_PUBLIC_APP_URL || req.nextUrl.origin
  return NextResponse.json({ url: `${origin.replace(/\/$/, '')}/parceiro/acesso/${token}`, expiresInDays: 7 })
}
