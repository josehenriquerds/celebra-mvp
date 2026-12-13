import { NextResponse } from 'next/server'
import { authorizeResource } from '@/server/api-auth'
import { removeOffer } from '@/server/gifts/offers'
import { GiftScraperError } from '@/server/gifts/scraper'
import type { NextRequest } from 'next/server'

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ offerId: string }> }) {
  const denied = await authorizeResource(request, 'giftOffer', (await params).offerId)
  if (denied) return denied

  try {
    await removeOffer((await params).offerId)
    return NextResponse.json({ success: true })
  } catch (error) {
    if (error instanceof GiftScraperError) {
      return NextResponse.json({ error: error.message }, { status: error.status })
    }

    console.error('Error deleting gift offer', error)
    return NextResponse.json({ error: 'Erro ao remover oferta' }, { status: 500 })
  }
}
