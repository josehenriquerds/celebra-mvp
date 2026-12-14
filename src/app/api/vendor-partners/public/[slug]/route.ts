import { type NextRequest, NextResponse } from 'next/server'
import { getPublicPartner } from '@/server/partner/public'

/**
 * GET /api/vendor-partners/public/:slug
 * Dados públicos do parceiro aprovado (inclui avaliações verificadas visíveis).
 */
export async function GET(_request: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const partner = await getPublicPartner((await params).slug)
  if (!partner) return NextResponse.json({ error: 'Parceiro não encontrado' }, { status: 404 })
  const { id: _id, ...publicData } = partner
  return NextResponse.json(publicData)
}
