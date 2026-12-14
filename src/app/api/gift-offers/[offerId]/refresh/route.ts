import { NextResponse } from 'next/server'
import { authorizeResource } from '@/server/api-auth'
import { refreshOfferFromSource } from '@/server/gifts/offers'
import { GiftScraperError } from '@/server/gifts/scraper'
import type { NextRequest } from 'next/server'

export async function POST(request: NextRequest, { params }: { params: Promise<{ offerId: string }> }) {
  const denied = await authorizeResource(request, 'giftOffer', (await params).offerId)
  if (denied) return denied

  try {
    const offer = await refreshOfferFromSource((await params).offerId)
    return NextResponse.json(offer)
  } catch (error) {
    if (error instanceof GiftScraperError) {
      return NextResponse.json({ error: error.message }, { status: error.status })
    }

    console.error('Error refreshing gift offer', error)
    return NextResponse.json({ error: 'Erro ao atualizar oferta' }, { status: 500 })
  }
}
