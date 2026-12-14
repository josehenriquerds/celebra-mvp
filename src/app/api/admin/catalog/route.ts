import { type NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { authorizePlatformAdmin } from '@/server/api-auth'
import { searchCatalog } from '@/server/places/catalog'
import { CATALOG_CATEGORIES, getCatalogCategory } from '@/server/places/categories'
import { isPlacesConfigured } from '@/server/places/google-places'

export const dynamic = 'force-dynamic'

/**
 * GET /api/admin/catalog
 *  - sem `category`: resumo do funil (quantos lugares por status e categoria)
 *  - com `category` e `city`: busca ao vivo (inclui descartados) e registra os place_id
 */
export async function GET(request: NextRequest) {
  const denied = await authorizePlatformAdmin(request)
  if (denied) return denied

  const search = request.nextUrl.searchParams
  const categorySlug = search.get('category')

  if (!categorySlug) {
    const grouped = await prisma.catalogPlace.groupBy({
      by: ['category', 'status'],
      _count: { _all: true },
    })
    return NextResponse.json({
      configured: isPlacesConfigured(),
      categories: CATALOG_CATEGORIES.map(({ slug, label }) => ({ slug, label })),
      pipeline: grouped.map((row) => ({ category: row.category, status: row.status, count: row._count._all })),
    })
  }

  const category = getCatalogCategory(categorySlug)
  if (!category) return NextResponse.json({ error: 'Categoria inválida' }, { status: 400 })
  const city = (search.get('city') ?? '').trim().slice(0, 120)
  if (city.length < 2) return NextResponse.json({ error: 'Informe a cidade' }, { status: 400 })

  const result = await searchCatalog({
    category,
    city,
    pageToken: search.get('pageToken'),
    includeDiscarded: true,
  })

  const notes = await prisma.catalogPlace.findMany({
    where: { googlePlaceId: { in: result.places.map((place) => place.placeId) } },
    select: { googlePlaceId: true, notes: true },
  })
  const notesById = new Map(notes.map((row) => [row.googlePlaceId, row.notes]))

  return NextResponse.json({
    ...result,
    places: result.places.map((place) => ({ ...place, notes: notesById.get(place.placeId) ?? null })),
  })
}
