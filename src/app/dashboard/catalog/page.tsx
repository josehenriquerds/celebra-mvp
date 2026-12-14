'use client'

import { Loader2, MapPin, Search, Star } from 'lucide-react'
import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { showToast } from '@/components/ui/use-toast'
import { cn } from '@/lib/utils'

type Status = 'lead' | 'contatado' | 'parceiro' | 'descartado'

const STATUS_LABEL: Record<Status, string> = {
  lead: 'Lead',
  contatado: 'Contatado',
  parceiro: 'Parceiro',
  descartado: 'Descartado',
}

interface Summary {
  configured: boolean
  categories: Array<{ slug: string; label: string }>
  pipeline: Array<{ category: string; status: Status; count: number }>
}

interface AdminPlace {
  placeId: string
  name: string
  address: string | null
  rating: number | null
  ratingCount: number
  phone: string | null
  website: string | null
  mapsUrl: string | null
  catalogStatus: Status
  partnerSlug: string | null
  notes: string | null
}

interface AdminSearch {
  configured: boolean
  places: AdminPlace[]
  nextPageToken: string | null
  placesError: string | null
}

export default function CatalogAdminPage() {
  const [summary, setSummary] = useState<Summary | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [category, setCategory] = useState('buffet')
  const [city, setCity] = useState('')
  const [result, setResult] = useState<AdminSearch | null>(null)
  const [loading, setLoading] = useState(false)

  const loadSummary = useCallback(async () => {
    const response = await fetch('/api/admin/catalog', { cache: 'no-store' })
    const body = (await response.json().catch(() => ({}))) as Summary & { error?: string }
    if (!response.ok) {
      setError(body.error ?? 'Sem acesso')
      return
    }
    setSummary(body)
  }, [])

  useEffect(() => {
    void loadSummary()
  }, [loadSummary])

  async function runSearch(pageToken?: string | null) {
    if (city.trim().length < 2) return
    setLoading(true)
    try {
      const qs = new URLSearchParams({ category, city: city.trim() })
      if (pageToken) qs.set('pageToken', pageToken)
      const response = await fetch(`/api/admin/catalog?${qs.toString()}`, { cache: 'no-store' })
      const body = (await response.json()) as AdminSearch & { error?: string }
      if (!response.ok) throw new Error(body.error ?? 'Erro na busca')
      setResult((previous) =>
        pageToken && previous ? { ...body, places: [...previous.places, ...body.places] } : body
      )
      void loadSummary()
    } catch (searchError) {
      showToast({
        title: 'Erro na busca',
        description: searchError instanceof Error ? searchError.message : undefined,
        variant: 'destructive',
      })
    } finally {
      setLoading(false)
    }
  }

  async function update(placeId: string, data: Partial<{ status: Status; notes: string; vendorPartnerSlug: string }>) {
    const response = await fetch(`/api/admin/catalog/places/${encodeURIComponent(placeId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    })
    const body = (await response.json().catch(() => ({}))) as {
      error?: string
      status: Status
      notes?: string | null
    }
    if (!response.ok) {
      showToast({ title: 'Não foi possível salvar', description: body.error, variant: 'destructive' })
      return
    }
    setResult((previous) =>
      previous
        ? {
            ...previous,
            places: previous.places.map((place) =>
              place.placeId === placeId
                ? { ...place, catalogStatus: body.status, notes: body.notes ?? null }
                : place
            ),
          }
        : previous
    )
    showToast({ title: 'Salvo' })
    void loadSummary()
  }

  if (error) {
    return (
      <div className="mx-auto max-w-3xl p-8">
        <Card>
          <CardContent className="p-6 text-sm">
            {error}. Esta área é da administração da plataforma (PLATFORM_ADMIN_EMAILS).
          </CardContent>
        </Card>
      </div>
    )
  }

  const totals = (summary?.pipeline ?? []).reduce<Record<Status, number>>(
    (acc, row) => ({ ...acc, [row.status]: (acc[row.status] ?? 0) + row.count }),
    { lead: 0, contatado: 0, parceiro: 0, descartado: 0 }
  )

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 sm:p-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Curadoria do catálogo</h1>
          <p className="text-sm text-muted-foreground">
            Fornecedores encontrados no Google Maps viram leads para convidar como parceiros.
          </p>
        </div>
        <Button asChild variant="outline">
          <Link href="/dashboard/vendors">Parceiros cadastrados</Link>
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {(Object.keys(STATUS_LABEL) as Status[]).map((status) => (
          <Card key={status} padding="none">
            <CardContent className="p-4">
              <p className="text-xs text-muted-foreground">{STATUS_LABEL[status]}</p>
              <p className="text-2xl font-semibold">{totals[status]}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {summary && !summary.configured && (
        <Card className="border-dashed">
          <CardContent className="p-4 text-sm">
            Configure <code>GOOGLE_PLACES_API_KEY</code> no servidor para ativar a busca no Google Maps.
          </CardContent>
        </Card>
      )}

      <form
        className="flex flex-col gap-2 sm:flex-row"
        onSubmit={(event) => {
          event.preventDefault()
          void runSearch()
        }}
      >
        <select
          aria-label="Categoria"
          value={category}
          onChange={(event) => setCategory(event.target.value)}
          className="h-10 rounded-xl border bg-background px-3 text-sm"
        >
          {(summary?.categories ?? []).map((item) => (
            <option key={item.slug} value={item.slug}>
              {item.label}
            </option>
          ))}
        </select>
        <Input
          aria-label="Cidade"
          placeholder="Cidade (ex.: Vitória - ES)"
          value={city}
          onChange={(event) => setCity(event.target.value)}
          className="flex-1"
        />
        <Button type="submit" variant="default" disabled={loading || city.trim().length < 2}>
          {loading ? <Loader2 className="mr-2 size-4 animate-spin" /> : <Search className="mr-2 size-4" />}
          Buscar e registrar
        </Button>
      </form>

      {result?.placesError && <p className="text-sm text-destructive">{result.placesError}</p>}

      {result && (
        <div className="space-y-3">
          {result.places.map((place) => (
            <Card key={place.placeId} padding="none" className={cn(place.catalogStatus === 'descartado' && 'opacity-60')}>
              <CardContent className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-semibold">{place.name}</h3>
                    <Badge variant="secondary">{STATUS_LABEL[place.catalogStatus]}</Badge>
                    {place.rating !== null && (
                      <span className="flex items-center gap-1 text-xs text-muted-foreground">
                        <Star className="size-3 fill-amber-400 text-amber-400" /> {place.rating.toFixed(1)} (
                        {place.ratingCount})
                      </span>
                    )}
                  </div>
                  {place.address && (
                    <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                      <MapPin className="size-3" /> {place.address}
                    </p>
                  )}
                  <p className="mt-1 text-xs text-muted-foreground">
                    {[place.phone, place.website].filter(Boolean).join(' · ')}
                  </p>
                  <Input
                    defaultValue={place.notes ?? ''}
                    placeholder="Notas internas (salva ao sair do campo)"
                    className="mt-2 h-8 text-xs"
                    onBlur={(event) => {
                      if ((event.target.value || null) !== place.notes) {
                        void update(place.placeId, { notes: event.target.value })
                      }
                    }}
                  />
                </div>
                <div className="flex flex-wrap gap-2">
                  {(Object.keys(STATUS_LABEL) as Status[]).map((status) => (
                    <Button
                      key={status}
                      size="sm"
                      variant={place.catalogStatus === status ? 'default' : 'outline'}
                      onClick={() => update(place.placeId, { status })}
                    >
                      {STATUS_LABEL[status]}
                    </Button>
                  ))}
                  {place.mapsUrl && (
                    <Button asChild size="sm" variant="ghost">
                      <a href={place.mapsUrl} target="_blank" rel="noopener noreferrer">
                        Maps
                      </a>
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
          {result.places.length > 0 && (
            <p className="text-xs text-muted-foreground">
              Dados: Google Maps. Só o place_id e a curadoria ficam no nosso banco. Para convidar, envie o link{' '}
              <code>/partners/apply</code>.
            </p>
          )}
          {result.nextPageToken && (
            <Button variant="outline" onClick={() => runSearch(result.nextPageToken)} disabled={loading}>
              Carregar mais
            </Button>
          )}
        </div>
      )}
    </div>
  )
}
