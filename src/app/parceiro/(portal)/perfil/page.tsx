'use client'

import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ImagePlus, Loader2, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Progress } from '@/components/ui/progress'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { showToast } from '@/components/ui/use-toast'
import { parseReaisToCents } from '@/lib/format/money'
import { cn } from '@/lib/utils'
import { vendorCategories } from '@/lib/validations/vendor'

interface Media {
  id: string
  type: 'logo' | 'cover' | 'gallery'
  url: string
}

interface Profile {
  companyName: string
  contactName: string
  city: string
  state: string
  serviceRadiusKm: number | null
  categories: string[]
  priceFromCents: number | null
  descriptionShort: string | null
  descriptionLong: string | null
  instagramHandle: string | null
  websiteUrl: string | null
  profileScore: number
  media: Media[]
}

export default function PartnerProfilePage() {
  const queryClient = useQueryClient()
  const { data } = useQuery({
    queryKey: ['partner-me'],
    queryFn: async () => (await (await fetch('/api/partner/me')).json()) as Profile,
  })
  const [form, setForm] = useState<Record<string, string>>({})
  const [categories, setCategories] = useState<string[]>([])
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState<string | null>(null)

  useEffect(() => {
    if (!data) return
    setForm({
      contactName: data.contactName,
      city: data.city,
      state: data.state,
      serviceRadiusKm: data.serviceRadiusKm ? String(data.serviceRadiusKm) : '',
      priceFrom: data.priceFromCents ? String(data.priceFromCents / 100).replace('.', ',') : '',
      descriptionShort: data.descriptionShort ?? '',
      descriptionLong: data.descriptionLong ?? '',
      instagramHandle: data.instagramHandle ?? '',
      websiteUrl: data.websiteUrl ?? '',
    })
    setCategories(data.categories)
  }, [data])

  const field = (name: string) => ({
    id: `profile-${name}`,
    value: form[name] ?? '',
    onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setForm((prev) => ({ ...prev, [name]: event.target.value })),
  })

  async function save(event: React.FormEvent) {
    event.preventDefault()
    setSaving(true)
    const response = await fetch('/api/partner/me', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contactName: form.contactName,
        city: form.city,
        state: (form.state ?? '').toUpperCase(),
        serviceRadiusKm: form.serviceRadiusKm ? Number(form.serviceRadiusKm) : null,
        priceFromCents: form.priceFrom ? parseReaisToCents(form.priceFrom) : null,
        descriptionShort: form.descriptionShort || null,
        descriptionLong: form.descriptionLong || null,
        instagramHandle: form.instagramHandle || null,
        websiteUrl: form.websiteUrl || '',
        categories,
      }),
    })
    const body = (await response.json().catch(() => ({}))) as { error?: string }
    setSaving(false)
    if (!response.ok) {
      showToast({ title: 'Confira os dados', description: body.error, variant: 'destructive' })
      return
    }
    showToast({ title: 'Perfil atualizado' })
    await queryClient.invalidateQueries({ queryKey: ['partner-me'] })
  }

  async function upload(type: Media['type'], file: File | undefined) {
    if (!file) return
    setUploading(type)
    const body = new FormData()
    body.append('file', file)
    body.append('type', type)
    const response = await fetch('/api/partner/media', { method: 'POST', body })
    const result = (await response.json().catch(() => ({}))) as { error?: string }
    setUploading(null)
    if (!response.ok) {
      showToast({ title: 'Erro ao enviar foto', description: result.error, variant: 'destructive' })
      return
    }
    showToast({ title: 'Foto enviada' })
    await queryClient.invalidateQueries({ queryKey: ['partner-me'] })
  }

  async function removeMedia(id: string) {
    await fetch(`/api/partner/media?id=${encodeURIComponent(id)}`, { method: 'DELETE' })
    await queryClient.invalidateQueries({ queryKey: ['partner-me'] })
  }

  if (!data) return <Skeleton className="h-96 rounded-3xl" />

  const logo = data.media.find((m) => m.type === 'logo')
  const cover = data.media.find((m) => m.type === 'cover')
  const gallery = data.media.filter((m) => m.type === 'gallery')

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Seu perfil</h1>
          <p className="text-sm text-muted-foreground">É o que os anfitriões veem no catálogo e na sua página pública.</p>
        </div>
        <div className="w-48 space-y-1 text-right text-sm">
          <span>Perfil {data.profileScore}% completo</span>
          <Progress value={data.profileScore} className="h-1.5" />
        </div>
      </div>

      <Card padding="none">
        <CardHeader>
          <CardTitle className="text-lg">Fotos</CardTitle>
        </CardHeader>
        <CardContent className="space-y-5 px-6 pb-6">
          <div className="grid gap-4 sm:grid-cols-[160px_1fr]">
            <MediaSlot label="Logo" media={logo} uploading={uploading === 'logo'} onFile={(f) => upload('logo', f)} onRemove={removeMedia} square />
            <MediaSlot label="Capa" media={cover} uploading={uploading === 'cover'} onFile={(f) => upload('cover', f)} onRemove={removeMedia} />
          </div>
          <div className="space-y-2">
            <Label>Galeria ({gallery.length}/12)</Label>
            <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
              {gallery.map((m) => (
                <MediaSlot key={m.id} label="" media={m} uploading={false} onFile={() => undefined} onRemove={removeMedia} square />
              ))}
              {gallery.length < 12 && (
                <MediaSlot label="Adicionar" uploading={uploading === 'gallery'} onFile={(f) => upload('gallery', f)} onRemove={removeMedia} square />
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      <form onSubmit={save}>
        <Card padding="none">
          <CardHeader>
            <CardTitle className="text-lg">Informações</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 px-6 pb-6 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="profile-contactName">Nome do responsável</Label>
              <Input {...field('contactName')} required />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="profile-priceFrom">Preço a partir de (R$)</Label>
              <Input {...field('priceFrom')} inputMode="decimal" placeholder="5.000,00" />
            </div>
            <div className="grid grid-cols-[1fr_80px] gap-2">
              <div className="space-y-1.5">
                <Label htmlFor="profile-city">Cidade</Label>
                <Input {...field('city')} required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="profile-state">UF</Label>
                <Input {...field('state')} maxLength={2} required />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="profile-serviceRadiusKm">Atende num raio de (km)</Label>
              <Input {...field('serviceRadiusKm')} inputMode="numeric" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="profile-instagramHandle">Instagram</Label>
              <Input {...field('instagramHandle')} placeholder="@suaempresa" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="profile-websiteUrl">Site</Label>
              <Input {...field('websiteUrl')} type="url" placeholder="https://" />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="profile-descriptionShort">Resumo (até 280 caracteres)</Label>
              <Textarea {...field('descriptionShort')} rows={2} maxLength={280} />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="profile-descriptionLong">Sobre a empresa</Label>
              <Textarea {...field('descriptionLong')} rows={5} />
            </div>
            <fieldset className="space-y-2 sm:col-span-2">
              <legend className="text-sm font-medium">Categorias (até 6)</legend>
              <div className="flex flex-wrap gap-2">
                {vendorCategories.map((category) => {
                  const active = categories.includes(category)
                  return (
                    <button
                      key={category}
                      type="button"
                      aria-pressed={active}
                      onClick={() =>
                        setCategories((prev) =>
                          active ? prev.filter((c) => c !== category) : prev.length < 6 ? [...prev, category] : prev
                        )
                      }
                      className={cn(
                        'rounded-full border px-3 py-1 text-sm transition-all active:scale-[0.97]',
                        active ? 'border-primary bg-primary text-primary-foreground' : 'bg-card hover:border-primary/40'
                      )}
                    >
                      {category}
                    </button>
                  )
                })}
              </div>
            </fieldset>
            <div className="sm:col-span-2">
              <Button type="submit" variant="default" disabled={saving || categories.length === 0}>
                {saving && <Loader2 className="mr-2 size-4 animate-spin" />}
                Salvar perfil
              </Button>
            </div>
          </CardContent>
        </Card>
      </form>
    </div>
  )
}

function MediaSlot({
  label,
  media,
  uploading,
  onFile,
  onRemove,
  square,
}: {
  label: string
  media?: Media
  uploading: boolean
  onFile: (file: File | undefined) => void
  onRemove: (id: string) => void
  square?: boolean
}) {
  return (
    <div className="space-y-1.5">
      {label && <span className="text-sm font-medium">{label}</span>}
      <div className={cn('group relative overflow-hidden rounded-2xl border bg-muted', square ? 'aspect-square' : 'aspect-[3/1] min-h-28')}>
        {media ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={media.url} alt={label || 'Foto da galeria'} className="size-full object-cover" />
            <button
              type="button"
              onClick={() => onRemove(media.id)}
              className="absolute right-1.5 top-1.5 rounded-full bg-black/60 p-1.5 text-white opacity-0 transition-opacity focus:opacity-100 group-hover:opacity-100"
              aria-label="Remover foto"
            >
              <Trash2 className="size-3.5" />
            </button>
          </>
        ) : (
          <label className="flex size-full cursor-pointer flex-col items-center justify-center gap-1 text-xs text-muted-foreground transition-colors hover:bg-muted/70">
            {uploading ? <Loader2 className="size-5 animate-spin" /> : <ImagePlus className="size-5" />}
            {uploading ? 'Enviando…' : 'Enviar foto'}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              aria-label={`Enviar ${label || 'foto'}`}
              onChange={(event) => onFile(event.target.files?.[0])}
            />
          </label>
        )}
      </div>
    </div>
  )
}
