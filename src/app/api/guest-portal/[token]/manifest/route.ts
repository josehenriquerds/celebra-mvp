import { type NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { findGuestIdByToken } from '@/server/guest-portal'

export const dynamic = 'force-dynamic'

type RouteContext = { params: Promise<{ token: string }> }

// GET /api/guest-portal/:token/manifest - manifest do PWA que abre direto no convite do convidado
export async function GET(_request: NextRequest, { params }: RouteContext) {
  const { token } = await params
  const guestId = await findGuestIdByToken(token)
  const guest = guestId
    ? await prisma.guest.findUnique({ where: { id: guestId }, select: { event: { select: { title: true } } } })
    : null

  const title = guest?.event.title ?? 'Meu convite'
  const startUrl = `/guest/${token}`

  return NextResponse.json(
    {
      id: startUrl,
      name: `${title} - Convite`,
      short_name: title.length > 12 ? 'Convite' : title,
      description: 'Seu convite, ingresso e lista de presentes.',
      lang: 'pt-BR',
      start_url: startUrl,
      scope: '/',
      display: 'standalone',
      orientation: 'portrait',
      background_color: '#faf7f4',
      theme_color: '#863f44',
      icons: [
        { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
        { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
        { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      ],
    },
    { headers: { 'Content-Type': 'application/manifest+json' } }
  )
}
