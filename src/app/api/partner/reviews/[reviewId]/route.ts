import { type NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { isSameOrigin, requirePartner } from '@/server/partner/auth'

const schema = z.object({ reply: z.string().trim().min(2).max(2000) })

/** POST /api/partner/reviews/:reviewId — resposta pública do fornecedor a uma avaliação */
export async function POST(req: NextRequest, { params }: { params: Promise<{ reviewId: string }> }) {
  if (!isSameOrigin(req)) return NextResponse.json({ error: 'Origem inválida' }, { status: 403 })
  const { partner, response } = await requirePartner(req)
  if (!partner) return response
  const parsed = schema.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: 'Escreva a resposta' }, { status: 400 })

  const { reviewId } = await params
  const result = await prisma.vendorReview.updateMany({
    where: { id: reviewId, vendorId: partner.id },
    data: { vendorReply: parsed.data.reply, vendorRepliedAt: new Date() },
  })
  if (result.count === 0) return NextResponse.json({ error: 'Avaliação não encontrada' }, { status: 404 })
  return NextResponse.json({ ok: true })
}
