/* eslint-disable @next/next/no-img-element */
import { BadgeCheck, Globe, Instagram, MapPin, MessageCircle } from 'lucide-react'
import { type Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Stars } from '@/components/ui/stars'
import { categorySlug, siteUrl } from '@/lib/seo/slugs'
import { getPublicPartner } from '@/server/partner/public'

export const revalidate = 300

type Props = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const vendor = await getPublicPartner((await params).slug)
  if (!vendor) return { title: 'Parceiro não encontrado | Celebre', robots: { index: false } }
  const title = `${vendor.companyName}: ${vendor.categories.slice(0, 2).join(' e ')} em ${vendor.cityLabel} | Celebre`
  const description =
    vendor.shortDescription ||
    `${vendor.companyName}, ${vendor.categories.join(', ').toLowerCase()} em ${vendor.cityLabel}. Peça orçamento pela Celebre.`
  return {
    title,
    description,
    alternates: { canonical: `${siteUrl()}/p/${vendor.slug}` },
    openGraph: { title, description, images: vendor.cover ? [vendor.cover] : [], type: 'profile' },
  }
}

export default async function VendorPortfolioPage({ params }: Props) {
  const vendor = await getPublicPartner((await params).slug)
  if (!vendor) notFound()

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'LocalBusiness',
    name: vendor.companyName,
    url: `${siteUrl()}/p/${vendor.slug}`,
    image: vendor.cover ?? vendor.logo ?? undefined,
    description: vendor.shortDescription ?? undefined,
    address: { '@type': 'PostalAddress', addressLocality: vendor.city, addressRegion: vendor.state, addressCountry: 'BR' },
    ...(vendor.priceFromCents ? { priceRange: `A partir de ${vendor.priceFrom}` } : {}),
    ...(vendor.reviewCount > 0
      ? {
          aggregateRating: {
            '@type': 'AggregateRating',
            ratingValue: vendor.avgRating,
            reviewCount: vendor.reviewCount,
            bestRating: 5,
            worstRating: 1,
          },
          review: vendor.reviews.slice(0, 5).map((review) => ({
            '@type': 'Review',
            author: { '@type': 'Person', name: review.authorName },
            reviewRating: { '@type': 'Rating', ratingValue: review.rating, bestRating: 5 },
            reviewBody: review.comment ?? undefined,
            datePublished: review.createdAt.slice(0, 10),
          })),
        }
      : {}),
  }

  return (
    <div className="min-h-screen bg-background pb-24 md:pb-0">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />

      <div className="relative h-72 w-full md:h-96">
        {vendor.cover ? (
          <img src={vendor.cover} alt="" className="size-full object-cover" />
        ) : (
          <div className="size-full bg-gradient-to-br from-primary/30 to-accent" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 p-6 md:p-10">
          <div className="mx-auto flex max-w-5xl items-end gap-5">
            {vendor.logo && (
              <img src={vendor.logo} alt={`Logo ${vendor.companyName}`} className="size-24 rounded-full border-4 border-white object-cover shadow-xl md:size-32" />
            )}
            <div className="text-white">
              <h1 className="text-3xl font-semibold md:text-5xl">{vendor.companyName}</h1>
              <p className="mt-1 flex items-center gap-1 text-sm md:text-base">
                <MapPin className="size-4" /> {vendor.cityLabel}
                {vendor.reviewCount > 0 && (
                  <span className="ml-3 flex items-center gap-1">
                    <Stars value={vendor.avgRating} size="size-4" /> {vendor.avgRating.toFixed(1)} ({vendor.reviewCount})
                  </span>
                )}
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-5xl space-y-8 px-4 py-8 md:px-10">
        <nav aria-label="Navegação" className="text-sm text-muted-foreground">
          <Link href="/fornecedores" className="hover:underline">Fornecedores</Link>
          {' / '}
          <Link href={`/fornecedores/${vendor.citySlug}`} className="hover:underline">{vendor.cityLabel}</Link>
          {vendor.categories[0] && (
            <>
              {' / '}
              <Link href={`/fornecedores/${vendor.citySlug}/${categorySlug(vendor.categories[0])}`} className="hover:underline">
                {vendor.categories[0]}
              </Link>
            </>
          )}
        </nav>

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap gap-2">
            {vendor.categories.map((category) => (
              <Badge key={category} variant="secondary">{category}</Badge>
            ))}
            <Badge className="gap-1"><BadgeCheck className="size-3" /> Parceiro verificado</Badge>
          </div>
          <div className="flex flex-wrap gap-2">
            {vendor.whatsappUrl && (
              <Button asChild variant="default">
                <a href={vendor.whatsappUrl} target="_blank" rel="noopener noreferrer"><MessageCircle className="mr-2 size-4" /> WhatsApp</a>
              </Button>
            )}
            {vendor.instagram && (
              <Button asChild variant="outline">
                <a href={vendor.instagram} target="_blank" rel="noopener noreferrer"><Instagram className="mr-2 size-4" /> Instagram</a>
              </Button>
            )}
            {vendor.website && (
              <Button asChild variant="outline">
                <a href={vendor.website} target="_blank" rel="noopener noreferrer"><Globe className="mr-2 size-4" /> Site</a>
              </Button>
            )}
          </div>
        </div>

        <div className="grid gap-6 md:grid-cols-[1fr_280px]">
          <Card padding="none">
            <CardContent className="space-y-3 p-6">
              <h2 className="text-xl font-semibold">Sobre</h2>
              <p className="whitespace-pre-wrap text-muted-foreground">{vendor.about ?? 'Em breve.'}</p>
            </CardContent>
          </Card>
          <Card padding="none">
            <CardContent className="space-y-2 p-6">
              <h2 className="text-sm font-medium text-muted-foreground">Investimento</h2>
              <p className="text-2xl font-semibold text-primary">{vendor.priceFrom}</p>
              <p className="text-xs text-muted-foreground">Valores variam conforme o evento. Peça orçamento pela Celebre.</p>
              <Button asChild variant="default" className="mt-2 w-full">
                <Link href="/login">Pedir orçamento</Link>
              </Button>
            </CardContent>
          </Card>
        </div>

        {vendor.gallery.length > 0 && (
          <section>
            <h2 className="mb-4 text-xl font-semibold">Galeria</h2>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
              {vendor.gallery.map((img, idx) => (
                <div key={img.url} className="aspect-square overflow-hidden rounded-2xl">
                  <img
                    src={img.url}
                    alt={img.alt || `${vendor.companyName}, foto ${idx + 1}`}
                    loading="lazy"
                    className="size-full object-cover transition-transform duration-300 hover:scale-105"
                  />
                </div>
              ))}
            </div>
          </section>
        )}

        <section aria-labelledby="reviews-heading" className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <h2 id="reviews-heading" className="text-xl font-semibold">Avaliações</h2>
            <p className="text-xs text-muted-foreground">Só quem contratou pela Celebre avalia, depois do evento.</p>
          </div>
          {vendor.reviewCount === 0 ? (
            <p className="text-sm text-muted-foreground">Ainda sem avaliações.</p>
          ) : (
            <>
              <div className="flex items-center gap-3">
                <span className="text-4xl font-semibold">{vendor.avgRating.toFixed(1)}</span>
                <div>
                  <Stars value={vendor.avgRating} size="size-5" />
                  <p className="text-sm text-muted-foreground">{vendor.reviewCount} avaliação(ões) verificada(s)</p>
                </div>
              </div>
              <div className="space-y-3">
                {vendor.reviews.map((review) => (
                  <Card key={review.id} padding="none">
                    <CardContent className="space-y-2 p-5">
                      <div className="flex flex-wrap items-center gap-2">
                        <Stars value={review.rating} />
                        <span className="text-sm font-medium">{review.authorName}</span>
                        {review.verified && (
                          <span className="flex items-center gap-1 text-xs text-primary">
                            <BadgeCheck className="size-3.5" /> Contratou pela Celebre
                          </span>
                        )}
                        <span className="ml-auto text-xs text-muted-foreground">
                          {new Date(review.createdAt).toLocaleDateString('pt-BR', { month: 'short', year: 'numeric' })}
                        </span>
                      </div>
                      {review.comment && <p className="text-sm">{review.comment}</p>}
                      {review.vendorReply && (
                        <div className="border-l-2 border-primary pl-3 text-sm">
                          <p className="font-medium">Resposta de {vendor.companyName}</p>
                          <p className="text-muted-foreground">{review.vendorReply}</p>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                ))}
              </div>
            </>
          )}
        </section>
      </div>

      {vendor.whatsappUrl && (
        <div className="fixed inset-x-0 bottom-0 border-t bg-card p-4 shadow-lg md:hidden">
          <Button asChild variant="default" className="w-full">
            <a href={vendor.whatsappUrl} target="_blank" rel="noopener noreferrer"><MessageCircle className="mr-2 size-4" /> Falar no WhatsApp</a>
          </Button>
        </div>
      )}
    </div>
  )
}
