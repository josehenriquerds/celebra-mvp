import 'server-only'

/**
 * Cliente da Places API (New) do Google — a forma oficial de consultar dados do Google Maps.
 *
 * Não fazemos scraping do site do Google Maps: os Termos do Google Maps Platform proíbem
 * extrair ou armazenar o conteúdo fora do que a API e as políticas permitem. Regras que este
 * módulo segue:
 *  - só o place_id pode ser guardado sem prazo (tabela catalog_places);
 *  - nome, endereço, telefone, nota e fotos são buscados na hora e mostrados com a
 *    atribuição "Google Maps", nunca gravados no banco;
 *  - a chave fica só no servidor (as fotos passam pelo nosso proxy /api/catalog/photo).
 *
 * Documentação: https://developers.google.com/maps/documentation/places/web-service/text-search
 */

const DEFAULT_BASE_URL = 'https://places.googleapis.com/v1'

/** Campos pedidos na busca. Telefone e site entram no SKU "Text Search Enterprise". */
export const TEXT_SEARCH_FIELD_MASK = [
  'places.id',
  'places.displayName',
  'places.formattedAddress',
  'places.rating',
  'places.userRatingCount',
  'places.priceLevel',
  'places.websiteUri',
  'places.nationalPhoneNumber',
  'places.internationalPhoneNumber',
  'places.googleMapsUri',
  'places.businessStatus',
  'places.photos',
  'nextPageToken',
].join(',')

export class PlacesNotConfiguredError extends Error {
  constructor() {
    super('GOOGLE_PLACES_API_KEY não configurada')
    this.name = 'PlacesNotConfiguredError'
  }
}

export class PlacesApiError extends Error {
  constructor(
    message: string,
    public status: number
  ) {
    super(message)
    this.name = 'PlacesApiError'
  }
}

export interface PlaceAttribution {
  displayName: string
  uri?: string
}

export interface PlaceResult {
  placeId: string
  name: string
  address: string | null
  rating: number | null
  ratingCount: number
  priceLevel: string | null
  website: string | null
  phone: string | null
  phoneInternational: string | null
  mapsUrl: string | null
  businessStatus: string | null
  photo: { name: string; attributions: PlaceAttribution[] } | null
}

export interface PlacesSearchPage {
  places: PlaceResult[]
  nextPageToken: string | null
}

interface RawPlace {
  id?: string
  displayName?: { text?: string }
  formattedAddress?: string
  rating?: number
  userRatingCount?: number
  priceLevel?: string
  websiteUri?: string
  nationalPhoneNumber?: string
  internationalPhoneNumber?: string
  googleMapsUri?: string
  businessStatus?: string
  photos?: Array<{
    name?: string
    authorAttributions?: Array<{ displayName?: string; uri?: string }>
  }>
}

export function isPlacesConfigured() {
  return Boolean(process.env.GOOGLE_PLACES_API_KEY)
}

function config() {
  const apiKey = process.env.GOOGLE_PLACES_API_KEY
  if (!apiKey) throw new PlacesNotConfiguredError()
  const baseUrl = (process.env.GOOGLE_PLACES_BASE_URL || DEFAULT_BASE_URL).replace(/\/$/, '')
  return { apiKey, baseUrl }
}

export function normalizePlace(raw: RawPlace): PlaceResult | null {
  if (!raw.id || !raw.displayName?.text) return null
  const photo = raw.photos?.find((item) => item.name)
  return {
    placeId: raw.id,
    name: raw.displayName.text,
    address: raw.formattedAddress ?? null,
    rating: typeof raw.rating === 'number' ? raw.rating : null,
    ratingCount: raw.userRatingCount ?? 0,
    priceLevel: raw.priceLevel ?? null,
    website: raw.websiteUri ?? null,
    phone: raw.nationalPhoneNumber ?? null,
    phoneInternational: raw.internationalPhoneNumber ?? null,
    mapsUrl: raw.googleMapsUri ?? null,
    businessStatus: raw.businessStatus ?? null,
    photo: photo?.name
      ? {
          name: photo.name,
          attributions: (photo.authorAttributions ?? [])
            .filter((author) => author.displayName)
            .map((author) => ({ displayName: author.displayName!, uri: author.uri })),
        }
      : null,
  }
}

async function readError(response: Response) {
  try {
    const body = (await response.json()) as { error?: { message?: string } }
    return body.error?.message ?? response.statusText
  } catch {
    return response.statusText
  }
}

export interface TextSearchInput {
  query: string
  city: string
  pageToken?: string | null
  pageSize?: number
}

/** Uma página (até 20 resultados) da Text Search. O Google devolve no máximo 3 páginas (60). */
export async function searchPlacesText(
  input: TextSearchInput,
  fetchImpl: typeof fetch = fetch
): Promise<PlacesSearchPage> {
  const { apiKey, baseUrl } = config()
  const textQuery = `${input.query} em ${input.city}`.trim()

  const response = await fetchImpl(`${baseUrl}/places:searchText`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': apiKey,
      'X-Goog-FieldMask': TEXT_SEARCH_FIELD_MASK,
    },
    body: JSON.stringify({
      textQuery,
      languageCode: 'pt-BR',
      regionCode: 'BR',
      pageSize: Math.min(Math.max(input.pageSize ?? 20, 1), 20),
      ...(input.pageToken ? { pageToken: input.pageToken } : {}),
    }),
    cache: 'no-store',
  })

  if (!response.ok) {
    throw new PlacesApiError(await readError(response), response.status)
  }

  const body = (await response.json()) as { places?: RawPlace[]; nextPageToken?: string }
  const places = (body.places ?? [])
    .map(normalizePlace)
    .filter((place): place is PlaceResult => place !== null)
    // Estabelecimentos fechados de vez não entram no catálogo
    .filter((place) => place.businessStatus !== 'CLOSED_PERMANENTLY')

  return { places, nextPageToken: body.nextPageToken ?? null }
}

const PHOTO_NAME_REGEX = /^places\/[A-Za-z0-9_-]+\/photos\/[A-Za-z0-9_-]+$/

export function isValidPhotoName(name: string | null | undefined): name is string {
  return Boolean(name && PHOTO_NAME_REGEX.test(name))
}

/** Resolve a URL temporária de uma foto (sem expor a chave ao navegador). */
export async function resolvePhotoUri(
  photoName: string,
  maxWidthPx = 480,
  fetchImpl: typeof fetch = fetch
): Promise<string> {
  if (!isValidPhotoName(photoName)) throw new PlacesApiError('Foto inválida', 400)
  const { apiKey, baseUrl } = config()
  const width = Math.min(Math.max(Math.round(maxWidthPx), 64), 1600)
  const response = await fetchImpl(
    `${baseUrl}/${photoName}/media?maxWidthPx=${width}&skipHttpRedirect=true`,
    { headers: { 'X-Goog-Api-Key': apiKey }, cache: 'no-store' }
  )
  if (!response.ok) {
    throw new PlacesApiError(await readError(response), response.status)
  }
  const body = (await response.json()) as { photoUri?: string }
  if (!body.photoUri) throw new PlacesApiError('Foto indisponível', 404)
  return body.photoUri
}
