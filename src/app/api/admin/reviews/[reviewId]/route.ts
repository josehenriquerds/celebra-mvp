import { type NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { authorizePlatformAdmin } from '@/server/api-auth'
import { refreshPartnerRating } from '@/server/reviews'

const schema = z.object({ hidden: z.boolean() })

/** PATCH /api/admin/reviews/:reviewId — moderação: ocultar/reexibir avaliação abusiva */
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ reviewId: string }> }) {
  const denied = await authorizePlatformAdmin(req)
  if (denied) return denied
  const parsed = schema.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: 'Dados inválidos' }, { status: 400 })
  const { reviewId } = await params
  const review = await prisma.vendorReview.findUnique({ where: { id: reviewId } })
  if (!review) return NextResponse.json({ error: 'Avaliação não encontrada' }, { status: 404 })
  await prisma.vendorReview.update({ where: { id: reviewId }, data: { hidden: parsed.data.hidden } })
  await refreshPartnerRating(review.vendorId)
  return NextResponse.json({ ok: true })
}
