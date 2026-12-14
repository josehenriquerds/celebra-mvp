'use client'

import { useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query'
import { motion, useReducedMotion } from 'framer-motion'
import {
  ArrowLeft,
  BadgeCheck,
  Building2,
  Cake,
  Camera,
  Check,
  ExternalLink,
  Flower2,
  Globe,
  Loader2,
  MapPin,
  Music,
  Phone,
  Plus,
  Search,
  Sparkles,
  Star,
  UtensilsCrossed,
  ClipboardList,
} from 'lucide-react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { useEffect, useMemo, useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Stars } from '@/components/ui/stars'
import { showToast } from '@/components/ui/use-toast'
import { QuoteRequestDialog } from '@/features/vendors/components/QuoteRequestDialog'
import { cn } from '@/lib/utils'
import type { LucideIcon } from 'lucide-react'

interface CatalogMeta {
  configured: boolean
  defaultCity: string
  categories: Array<{ slug: string; label: string; vendorCategory: string }>
}

interface CatalogPartner {
  id: string
  slug: string
  companyName: string
  city: string
  state: string
  categories: string[]
  priceFromCents: number | null
  descriptionShort: string | null
  websiteUrl: string | null
  instagramHandle: string | null
  phoneE164: string
  imageUrl: string | null
  alreadyAdded: boolean
  ratingAvg: number | null
  ratingCount: number
  quoteStatus: string | null
}

interface CatalogPlace {
  placeId: string
  name: string
  address: string | null
  rating: number | null
  ratingCount: number
  website: string | null
  phone: string | null
  mapsUrl: string | null
  photo: { name: string; attributions: Array<{ displayName: string; uri?: string }> } | null
  partnerSlug: string | null
  alreadyAdded: boolean
}

interface CatalogPage {
  configured: boolean
  category: { slug: string; label: string; vendorCategory: string }
  city: string
  partners: CatalogPartner[]
  places: CatalogPlace[]
  nextPageToken: string | null
  placesError: string | null
}

const CATEGORY_ICONS: Record<string, LucideIcon> = {
  buffet: UtensilsCrossed,
  espaco: Building2,
  decoracao: Flower2,
  fotografia: Camera,
  doces: Cake,
  som: Music,
  cerimonial: ClipboardList,
}

const currency = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })

async function getJson<T>(url: string): Promise<T> {
  const response = await fetch(url, { cache: 'no-store' })
  const body = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error((body as { error?: string }).error ?? 'Erro ao carregar')
  return body as T
}

export default function VendorCatalogPage() {
  const params = useParams()
  const eventId = params.id as string
  const queryClient = useQueryClient()
  const reduceMotion = useReducedMotion()

  const meta = useQuery({
    queryKey: ['catalog-meta', eventId],
    queryFn: () => getJson<CatalogMeta>(`/api/events/${eventId}/catalog`),
    staleTime: 5 * 60_000,
  })

  const [category, setCategory] = useState('buffet')
  const [cityInput, setCityInput] = useState('')
  const [city, setCity] = useState('')
  const [adding, setAdding] = useState<string | null>(null)
  const [quotePartner, setQuotePartner] = useState<{ id: string; companyName: string } | null>(null)

  useEffect(() => {
    if (meta.data && !city) {
      setCityInput(meta.data.defaultCity)
      setCity(meta.data.defaultCity)
    }
  }, [meta.data, city])

  const search = useInfiniteQuery({
    queryKey: ['catalog', eventId, category, city],
    enabled: city.trim().length >= 2,
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) => {
      const qs = new URLSearchParams({ category, city })
      if (pageParam) qs.set('pageToken', pageParam)
      return getJson<CatalogPage>(`/api/events/${eventId}/catalog?${qs.toString()}`)
    },
    getNextPageParam: (last) => last.nextPageToken,
    staleTime: 60_000,
    retry: false,
  })

  const partners = search.data?.pages[0]?.partners ?? []
  const places = useMemo(() => search.data?.pages.flatMap((page) => page.places) ?? [], [search.data])
  const firstPage = search.data?.pages[0]
  const configured = meta.data?.configured ?? firstPage?.configured ?? false
  const activeCategory = meta.data?.categories.find((item) => item.slug === category)

  async function addVendor(payload: Record<string, unknown>, key: string, label: string) {
    setAdding(key)
    try {
      const response = await fetch(`/api/events/${eventId}/vendors`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const body = await response.json().catch(() => ({}))
      if (!response.ok && response.status !== 409) {
        throw new Error((body as { error?: string }).error ?? 'Não foi possível adicionar')
      }
      showToast({
        title: response.status === 409 ? 'Já está na sua lista' : 'Fornecedor adicionado',
        description: `${label} está em Fornecedores como "pendente" até você fechar contrato.`,
      })
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['catalog', eventId] }),
        queryClient.invalidateQueries({ queryKey: ['vendors'] }),
      ])
    } catch (error) {
      showToast({
        title: 'Erro ao adicionar',
        description: error instanceof Error ? error.message : undefined,
        variant: 'destructive',
      })
    } finally {
      setAdding(null)
    }
  }

  const vendorCategory = activeCategory?.vendorCategory ?? 'Buffet'

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:py-8">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <Link
            href={`/events/${eventId}/vendors`}
            className="mb-2 inline-flex items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft className="size-4" /> Meus fornecedores
          </Link>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Catálogo de fornecedores</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Buffets, espaços, decoração e mais perto do seu evento. Adicione à sua lista com um toque.
          </p>
        </div>
      </div>

      {/* Categorias */}
      <div className="-mx-4 mb-4 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0" role="tablist" aria-label="Categorias">
        <div className="flex w-max gap-2 sm:w-auto sm:flex-wrap">
          {(meta.data?.categories ?? []).map((item) => {
            const Icon = CATEGORY_ICONS[item.slug] ?? Sparkles
            const active = item.slug === category
            return (
              <button
                key={item.slug}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setCategory(item.slug)}
                className={cn(
                  'inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium transition-all active:scale-[0.97] motion-reduce:transform-none',
                  active
                    ? 'border-primary bg-primary text-primary-foreground shadow-sm'
                    : 'border-border bg-card text-foreground hover:border-primary/40 hover:bg-primary/5'
                )}
              >
                <Icon className="size-4" aria-hidden />
                {item.label}
              </button>
            )
          })}
          {meta.isLoading &&
            Array.from({ length: 5 }).map((_, index) => <Skeleton key={index} className="h-9 w-32 rounded-full" />)}
        </div>
      </div>

      {/* Cidade */}
      <form
        className="mb-8 flex flex-col gap-2 sm:flex-row"
        onSubmit={(event) => {
          event.preventDefault()
          setCity(cityInput.trim())
        }}
      >
        <div className="relative flex-1">
          <MapPin className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            id="catalog-city"
            aria-label="Cidade"
            value={cityInput}
            onChange={(event) => setCityInput(event.target.value)}
            placeholder="Cidade do evento (ex.: Vitória - ES)"
            className="pl-9"
          />
        </div>
        <Button type="submit" variant="default" disabled={cityInput.trim().length < 2}>
          <Search className="mr-2 size-4" /> Buscar
        </Button>
      </form>

      {!city && !meta.isLoading && (
        <Card>
          <CardContent className="p-8 text-center text-sm text-muted-foreground">
            Informe a cidade do evento para ver os fornecedores da região.
          </CardContent>
        </Card>
      )}

      {search.isError && (
        <Card className="border-destructive/30">
          <CardContent className="p-6 text-sm text-destructive">{(search.error as Error).message}</CardContent>
        </Card>
      )}

      {/* Parceiros Celebre */}
      {city && (
        <section className="mb-10" aria-labelledby="partners-title">
          <div className="mb-3 flex items-center gap-2">
            <BadgeCheck className="size-5 text-primary" />
            <h2 id="partners-title" className="text-lg font-semibold">
              Parceiros Celebre
            </h2>
            {partners.length > 0 && <Badge variant="secondary">{partners.length}</Badge>}
          </div>

          {search.isLoading ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 3 }).map((_, index) => (
                <Skeleton key={index} className="h-40 rounded-2xl" />
              ))}
            </div>
          ) : partners.length === 0 ? (
            <p className="rounded-2xl border border-dashed p-5 text-sm text-muted-foreground">
              Ainda não temos parceiros verificados de {activeCategory?.label.toLowerCase() ?? 'esta categoria'} nesta
              cidade. Conhece um bom fornecedor?{' '}
              <Link href="/partners/apply" className="font-medium text-primary underline-offset-4 hover:underline">
                Indique para se cadastrar
              </Link>
              .
            </p>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {partners.map((partner, index) => (
                <motion.div
                  key={partner.id}
                  initial={reduceMotion ? false : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: Math.min(index, 8) * 0.03 }}
                >
                  <Card padding="none" className="flex h-full flex-col overflow-hidden transition-shadow hover:shadow-celebre-lg">
                    {partner.imageUrl && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={partner.imageUrl} alt="" className="h-36 w-full object-cover" loading="lazy" />
                    )}
                    <CardContent className="flex flex-1 flex-col gap-2 p-4">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="font-semibold leading-tight">{partner.companyName}</h3>
                        <Badge className="shrink-0 gap-1">
                          <BadgeCheck className="size-3" /> Verificado
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {partner.city} - {partner.state} · {partner.categories.join(', ')}
                      </p>
                      {partner.descriptionShort && (
                        <p className="line-clamp-2 text-sm text-muted-foreground">{partner.descriptionShort}</p>
                      )}
                      {partner.ratingCount > 0 && partner.ratingAvg ? (
                        <p className="flex items-center gap-1.5 text-sm">
                          <Stars value={partner.ratingAvg} size="size-3.5" />
                          <span className="font-medium">{partner.ratingAvg.toFixed(1)}</span>
                          <span className="text-muted-foreground">({partner.ratingCount} verificadas)</span>
                        </p>
                      ) : null}
                      {partner.priceFromCents ? (
                        <p className="text-sm">
                          A partir de <strong>{currency.format(partner.priceFromCents / 100)}</strong>
                        </p>
                      ) : null}
                      <div className="mt-auto flex flex-wrap gap-2 pt-2">
                        <AddButton
                          added={partner.alreadyAdded}
                          loading={adding === partner.id}
                          onClick={() =>
                            addVendor(
                              {
                                name: partner.companyName,
                                category: vendorCategory,
                                phone: partner.phoneE164,
                                vendorPartnerId: partner.id,
                              },
                              partner.id,
                              partner.companyName
                            )
                          }
                        />
                        {partner.quoteStatus ? (
                          <Button asChild variant="outline" size="sm">
                            <Link href={`/events/${eventId}/vendors/quotes`}>
                              {partner.quoteStatus === 'respondido'
                                ? 'Ver orçamento'
                                : partner.quoteStatus === 'aceito'
                                  ? 'Orçamento aceito'
                                  : 'Orçamento pedido'}
                            </Link>
                          </Button>
                        ) : (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setQuotePartner({ id: partner.id, companyName: partner.companyName })}
                          >
                            Pedir orçamento
                          </Button>
                        )}
                        <Button asChild variant="ghost" size="sm">
                          <Link href={`/p/${partner.slug}`} target="_blank">
                            Ver perfil <ExternalLink className="ml-1 size-3" />
                          </Link>
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Google Maps */}
      {city && (
        <section aria-labelledby="maps-title">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <MapPin className="size-5 text-primary" />
            <h2 id="maps-title" className="text-lg font-semibold">
              Encontrados no Google Maps
            </h2>
            {places.length > 0 && <Badge variant="secondary">{places.length}</Badge>}
          </div>

          {!configured && !meta.isLoading ? (
            <Card className="border-dashed">
              <CardContent className="space-y-1 p-6 text-sm">
                <p className="font-medium">A busca no Google Maps ainda não está ativa.</p>
                <p className="text-muted-foreground">
                  A administração da plataforma precisa configurar a chave da API do Google Places
                  (GOOGLE_PLACES_API_KEY). Enquanto isso, os parceiros Celebre continuam disponíveis acima.
                </p>
              </CardContent>
            </Card>
          ) : firstPage?.placesError ? (
            <Card className="border-warning/40">
              <CardContent className="p-6 text-sm">{firstPage.placesError}</CardContent>
            </Card>
          ) : search.isLoading ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }).map((_, index) => (
                <Skeleton key={index} className="h-72 rounded-2xl" />
              ))}
            </div>
          ) : places.length === 0 && search.isSuccess ? (
            <p className="rounded-2xl border border-dashed p-5 text-sm text-muted-foreground">
              Nenhum resultado para {activeCategory?.label.toLowerCase()} em {city}. Tente outra cidade próxima.
            </p>
          ) : (
            <>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {places.map((place, index) => (
                  <motion.div
                    key={place.placeId}
                    initial={reduceMotion ? false : { opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: Math.min(index % 20, 8) * 0.03 }}
                  >
                    <PlaceCard
                      place={place}
                      adding={adding === place.placeId}
                      onAdd={() =>
                        addVendor(
                          {
                            name: place.name,
                            category: vendorCategory,
                            phone: place.phone ?? undefined,
                            googlePlaceId: place.placeId,
                          },
                          place.placeId,
                          place.name
                        )
                      }
                    />
                  </motion.div>
                ))}
              </div>

              <div className="mt-6 flex flex-col items-center gap-3">
                {search.hasNextPage && (
                  <Button
                    variant="outline"
                    onClick={() => search.fetchNextPage()}
                    disabled={search.isFetchingNextPage}
                  >
                    {search.isFetchingNextPage ? <Loader2 className="mr-2 size-4 animate-spin" /> : null}
                    Carregar mais
                  </Button>
                )}
                {places.length > 0 && (
                  <p className="text-xs text-muted-foreground">
                    Resultados, notas e fotos: <span className="font-medium">Google Maps</span>. A Celebre não é
                    afiliada a estes estabelecimentos.
                  </p>
                )}
              </div>
            </>
          )}
        </section>
      )}
      <QuoteRequestDialog
        eventId={eventId}
        partner={quotePartner}
        category={vendorCategory}
        onClose={() => setQuotePartner(null)}
        onSent={() => queryClient.invalidateQueries({ queryKey: ['catalog', eventId] })}
      />
    </div>
  )
}

function AddButton({ added, loading, onClick }: { added: boolean; loading: boolean; onClick: () => void }) {
  if (added) {
    return (
      <Button size="sm" variant="secondary" disabled>
        <Check className="mr-1 size-4" /> Na sua lista
      </Button>
    )
  }
  return (
    <Button size="sm" variant="default" onClick={onClick} disabled={loading}>
      {loading ? <Loader2 className="mr-1 size-4 animate-spin" /> : <Plus className="mr-1 size-4" />}
      Adicionar
    </Button>
  )
}

function PlaceCard({ place, adding, onAdd }: { place: CatalogPlace; adding: boolean; onAdd: () => void }) {
  const [photoFailed, setPhotoFailed] = useState(false)
  const showPhoto = place.photo && !photoFailed

  return (
    <Card padding="none" className="flex h-full flex-col overflow-hidden transition-shadow hover:shadow-celebre-lg">
      <div className="relative h-40 w-full bg-muted">
        {showPhoto ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={`/api/catalog/photo?name=${encodeURIComponent(place.photo!.name)}&w=480`}
            alt={`Foto de ${place.name}`}
            className="size-full object-cover"
            loading="lazy"
            onError={() => setPhotoFailed(true)}
          />
        ) : (
          <div className="flex size-full items-center justify-center text-muted-foreground">
            <MapPin className="size-8" aria-hidden />
          </div>
        )}
        {showPhoto && place.photo!.attributions.length > 0 && (
          <span className="absolute bottom-1 right-1 max-w-[90%] truncate rounded bg-black/55 px-1.5 py-0.5 text-[10px] text-white">
            Foto:{' '}
            {place.photo!.attributions.map((author, index) => (
              <span key={author.displayName}>
                {index > 0 && ', '}
                {author.uri ? (
                  <a href={author.uri} target="_blank" rel="noopener noreferrer" className="underline">
                    {author.displayName}
                  </a>
                ) : (
                  author.displayName
                )}
              </span>
            ))}
          </span>
        )}
      </div>
      <CardContent className="flex flex-1 flex-col gap-2 p-4">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-semibold leading-tight">{place.name}</h3>
          {place.partnerSlug && (
            <Badge className="shrink-0 gap-1">
              <BadgeCheck className="size-3" /> Parceiro
            </Badge>
          )}
        </div>
        {place.rating !== null && (
          <p className="flex items-center gap-1 text-sm">
            <Star className="size-4 fill-amber-400 text-amber-400" aria-hidden />
            <span className="font-medium">{place.rating.toFixed(1)}</span>
            <span className="text-muted-foreground">({place.ratingCount} avaliações)</span>
          </p>
        )}
        {place.address && <p className="line-clamp-2 text-xs text-muted-foreground">{place.address}</p>}
        {place.phone && (
          <a href={`tel:${place.phone.replace(/[^\d+]/g, '')}`} className="flex items-center gap-1 text-sm hover:underline">
            <Phone className="size-3.5" aria-hidden /> {place.phone}
          </a>
        )}
        <div className="mt-auto flex flex-wrap gap-2 pt-2">
          <AddButton added={place.alreadyAdded} loading={adding} onClick={onAdd} />
          {place.mapsUrl && (
            <Button asChild variant="outline" size="sm">
              <a href={place.mapsUrl} target="_blank" rel="noopener noreferrer">
                Ver no Google Maps
              </a>
            </Button>
          )}
          {place.website && (
            <Button asChild variant="ghost" size="sm">
              <a href={place.website} target="_blank" rel="noopener noreferrer" aria-label={`Site de ${place.name}`}>
                <Globe className="size-4" />
              </a>
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
