import { type NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { assertWithinRateLimit, RateLimitError } from '@/lib/rate-limit'
import { getApiHost } from '@/server/api-auth'
import { searchCatalog } from '@/server/places/catalog'
import { CATALOG_CATEGORIES, getCatalogCategory, guessCityFromAddress } from '@/server/places/categories'
import { isPlacesConfigured } from '@/server/places/google-places'

export const dynamic = 'force-dynamic'

/**
 * GET /api/events/:id/catalog
 *  - sem `category`: categorias disponíveis e cidade sugerida (a partir do endereço do evento)
 *  - com `category` e `city`: parceiros aprovados + resultados ao vivo do Google Places
 * O middleware já garante que o anfitrião participa do evento.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id: eventId } = await params
  const host = await getApiHost(request)
  if (!host) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 })

  const search = request.nextUrl.searchParams
  const categorySlug = search.get('category')

  if (!categorySlug) {
    const event = await prisma.event.findUnique({ where: { id: eventId }, select: { address: true } })
    if (!event) return NextResponse.json({ error: 'Evento não encontrado' }, { status: 404 })
    return NextResponse.json({
      configured: isPlacesConfigured(),
      defaultCity: guessCityFromAddress(event.address),
      categories: CATALOG_CATEGORIES.map(({ slug, label, vendorCategory }) => ({ slug, label, vendorCategory })),
    })
  }

  const category = getCatalogCategory(categorySlug)
  if (!category) return NextResponse.json({ error: 'Categoria inválida' }, { status: 400 })

  const city = (search.get('city') ?? '').trim().slice(0, 120)
  if (city.length < 2) return NextResponse.json({ error: 'Informe a cidade' }, { status: 400 })

  try {
    // Cada busca no Google é cobrada: limite por anfitrião
    assertWithinRateLimit(`catalog:${host.hostId}`, { windowMs: 60 * 60_000, max: 120 })
  } catch (error) {
    if (error instanceof RateLimitError) {
      return NextResponse.json(
        { error: 'Muitas buscas seguidas. Tente de novo em alguns minutos.' },
        { status: 429, headers: error.retryAfter ? { 'Retry-After': String(error.retryAfter) } : undefined }
      )
    }
    throw error
  }

  try {
    const result = await searchCatalog({
      category,
      city,
      pageToken: search.get('pageToken'),
      eventId,
    })
    return NextResponse.json(result)
  } catch (error) {
    console.error('Catalog search error:', error)
    return NextResponse.json({ error: 'Erro ao buscar o catálogo' }, { status: 500 })
  }
}
