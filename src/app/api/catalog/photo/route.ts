import { type NextRequest, NextResponse } from 'next/server'
import { isValidPhotoName, PlacesApiError, resolvePhotoUri } from '@/server/places/google-places'

export const dynamic = 'force-dynamic'

/**
 * GET /api/catalog/photo?name=places/<id>/photos/<ref>&w=480
 * Proxy das fotos do Google Places: a chave nunca vai para o navegador.
 * Só para usuários logados (o middleware exige sessão em /api/*).
 */
export async function GET(request: NextRequest) {
  const name = request.nextUrl.searchParams.get('name')
  const width = Number(request.nextUrl.searchParams.get('w') ?? 480)
  if (!isValidPhotoName(name)) {
    return NextResponse.json({ error: 'Foto inválida' }, { status: 400 })
  }

  try {
    const uri = await resolvePhotoUri(name, Number.isFinite(width) ? width : 480)
    const response = NextResponse.redirect(uri, 302)
    response.headers.set('Cache-Control', 'private, max-age=3600')
    return response
  } catch (error) {
    const status = error instanceof PlacesApiError ? error.status : 404
    return NextResponse.json({ error: 'Foto indisponível' }, { status: status === 400 ? 400 : 404 })
  }
}
