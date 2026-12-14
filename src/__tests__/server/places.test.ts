import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  CATALOG_CATEGORIES,
  getCatalogCategory,
  guessCityFromAddress,
  normalizeCity,
} from '@/server/places/categories'
import {
  isValidPhotoName,
  normalizePlace,
  PlacesApiError,
  PlacesNotConfiguredError,
  resolvePhotoUri,
  searchPlacesText,
  TEXT_SEARCH_FIELD_MASK,
} from '@/server/places/google-places'

// vi.mock é içado para antes dos imports
vi.mock('server-only', () => ({}))

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

describe('categorias do catálogo', () => {
  it('cobre buffet, espaço e decoração com slugs únicos', () => {
    const slugs = CATALOG_CATEGORIES.map((category) => category.slug)
    expect(slugs).toEqual(expect.arrayContaining(['buffet', 'espaco', 'decoracao']))
    expect(new Set(slugs).size).toBe(slugs.length)
    expect(getCatalogCategory('espaco')?.vendorCategory).toBe('Espaço')
    expect(getCatalogCategory('nao-existe')).toBeUndefined()
  })

  it.each([
    ['Rua das Flores, 100 - Centro, Vitória - ES, 29000-000', 'Vitória - ES'],
    ['Av. Paulista, 1000, São Paulo/SP', 'São Paulo - SP'],
    ['Estrada do Sítio, km 3, Domingos Martins, ES', 'Domingos Martins - ES'],
    ['Espaço Jardim, Serra', 'Serra'],
    ['Estrada do Sol, 100 - Domingos Martins/ES', 'Domingos Martins - ES'],
    ['Rua X, 10, Vila Velha-ES', 'Vila Velha - ES'],
    ['', ''],
  ])('sugere a cidade de "%s"', (address, expected) => {
    expect(guessCityFromAddress(address)).toBe(expected)
  })

  it('normaliza a cidade para indexar', () => {
    expect(normalizeCity('  Vitória   - ES ')).toBe('vitoria - es')
  })
})

describe('cliente do Google Places', () => {
  const originalKey = process.env.GOOGLE_PLACES_API_KEY
  const originalBase = process.env.GOOGLE_PLACES_BASE_URL

  beforeEach(() => {
    process.env.GOOGLE_PLACES_API_KEY = 'chave-teste'
    delete process.env.GOOGLE_PLACES_BASE_URL
  })

  afterEach(() => {
    process.env.GOOGLE_PLACES_API_KEY = originalKey
    process.env.GOOGLE_PLACES_BASE_URL = originalBase
  })

  it('exige a chave configurada', async () => {
    delete process.env.GOOGLE_PLACES_API_KEY
    await expect(searchPlacesText({ query: 'buffet', city: 'Vitória' }, vi.fn())).rejects.toBeInstanceOf(
      PlacesNotConfiguredError
    )
  })

  it('chama a Text Search oficial com field mask e normaliza o resultado', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({
        places: [
          {
            id: 'ChIJ_buffet_1',
            displayName: { text: 'Buffet Exemplo' },
            formattedAddress: 'Rua A, 1 - Vitória - ES',
            rating: 4.7,
            userRatingCount: 210,
            nationalPhoneNumber: '(27) 3333-4444',
            googleMapsUri: 'https://maps.google.com/?cid=1',
            businessStatus: 'OPERATIONAL',
            photos: [{ name: 'places/ChIJ_buffet_1/photos/abc', authorAttributions: [{ displayName: 'Ana' }] }],
          },
          { id: 'ChIJ_fechado', displayName: { text: 'Fechado' }, businessStatus: 'CLOSED_PERMANENTLY' },
          { id: 'sem-nome' },
        ],
        nextPageToken: 'token-2',
      })
    )

    const page = await searchPlacesText({ query: 'buffet para casamentos', city: 'Vitória - ES' }, fetchMock)

    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, init] = fetchMock.mock.calls[0]! as [string, any]
    expect(url).toBe('https://places.googleapis.com/v1/places:searchText')
    expect(init.method).toBe('POST')
    expect(init.headers['X-Goog-Api-Key']).toBe('chave-teste')
    expect(init.headers['X-Goog-FieldMask']).toBe(TEXT_SEARCH_FIELD_MASK)
    const body = JSON.parse(init.body) as Record<string, unknown>
    expect(body).toMatchObject({
      textQuery: 'buffet para casamentos em Vitória - ES',
      languageCode: 'pt-BR',
      regionCode: 'BR',
      pageSize: 20,
    })
    expect(body.pageToken).toBeUndefined()

    expect(page.nextPageToken).toBe('token-2')
    expect(page.places).toHaveLength(1)
    expect(page.places[0]).toMatchObject({
      placeId: 'ChIJ_buffet_1',
      name: 'Buffet Exemplo',
      rating: 4.7,
      ratingCount: 210,
      phone: '(27) 3333-4444',
      photo: { name: 'places/ChIJ_buffet_1/photos/abc', attributions: [{ displayName: 'Ana' }] },
    })
  })

  it('envia o pageToken para a próxima página', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ places: [] }))
    const page = await searchPlacesText({ query: 'buffet', city: 'Serra', pageToken: 'tok' }, fetchMock)
    const init = fetchMock.mock.calls[0]![1] as { body: string }
    expect((JSON.parse(init.body) as { pageToken?: string }).pageToken).toBe('tok')
    expect(page).toEqual({ places: [], nextPageToken: null })
  })

  it('propaga erro da API com o status', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ error: { message: 'quota' } }, 429))
    const error: unknown = await searchPlacesText({ query: 'buffet', city: 'Serra' }, fetchMock).then(
      () => null,
      (reason: unknown) => reason
    )
    expect(error).toBeInstanceOf(PlacesApiError)
    expect((error as PlacesApiError).status).toBe(429)
    expect((error as PlacesApiError).message).toBe('quota')
  })

  it('resolve fotos só com nomes válidos e sem expor a chave na URL', async () => {
    expect(isValidPhotoName('places/abc_1/photos/xyz-2')).toBe(true)
    expect(isValidPhotoName('../../etc/passwd')).toBe(false)
    expect(isValidPhotoName('places/abc/photos/x?key=1')).toBe(false)

    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ photoUri: 'https://lh3.googleusercontent.com/x' }))
    const uri = await resolvePhotoUri('places/abc/photos/xyz', 9999, fetchMock)
    expect(uri).toBe('https://lh3.googleusercontent.com/x')
    const [url, init] = fetchMock.mock.calls[0]! as [string, any]
    expect(url).toBe('https://places.googleapis.com/v1/places/abc/photos/xyz/media?maxWidthPx=1600&skipHttpRedirect=true')
    expect(url).not.toContain('chave-teste')
    expect(init.headers['X-Goog-Api-Key']).toBe('chave-teste')

    await expect(resolvePhotoUri('invalida', 400, fetchMock)).rejects.toBeInstanceOf(PlacesApiError)
  })

  it('ignora lugares sem id ou nome', () => {
    expect(normalizePlace({ id: 'x' })).toBeNull()
    expect(normalizePlace({ displayName: { text: 'Sem id' } })).toBeNull()
  })
})
