import { type NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requirePartner } from '@/server/partner/auth'

export const dynamic = 'force-dynamic'

/** GET /api/partner/reviews — avaliações recebidas */
export async function GET(req: NextRequest) {
  const { partner, response } = await requirePartner(req)
  if (!partner) return response
  const reviews = await prisma.vendorReview.findMany({
    where: { vendorId: partner.id, hidden: false },
    orderBy: { createdAt: 'desc' },
    take: 100,
  })
  return NextResponse.json({
    ratingAvg: partner.ratingAvg,
    ratingCount: partner.ratingCount,
    reviews: reviews.map((review) => ({
      id: review.id,
      rating: review.rating,
      comment: review.comment,
      authorName: review.authorName,
      verified: Boolean(review.hostId && review.eventId),
      vendorReply: review.vendorReply,
      createdAt: review.createdAt.toISOString(),
    })),
  })
}
