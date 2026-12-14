import { type Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { DirectoryShell, JsonLd } from '@/components/directory/DirectoryShell'
import { DirectoryPartnerCard } from '@/components/directory/PartnerCard'
import { categoryFromSlug, siteUrl } from '@/lib/seo/slugs'
import { getCityPartners } from '@/server/seo/directory'

export const revalidate = 3600

type Props = { params: Promise<{ cidade: string; categoria: string }> }

async function load(cidade: string, categoria: string) {
  const category = categoryFromSlug(categoria)
  if (!category) return null
  const data = await getCityPartners(cidade)
  if (!data) return null
  const partners = data.partners.filter((partner) => partner.categories.includes(category))
  if (partners.length === 0) return null
  return { category, city: data.city, partners, label: `${data.city.city} - ${data.city.state}` }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { cidade, categoria } = await params
  const data = await load(cidade, categoria)
  if (!data) return { title: 'Página não encontrada | Celebre', robots: { index: false } }
  const rated = data.partners.filter((p) => p.ratingCount > 0)
  return {
    title: `${data.category} em ${data.label}: ${data.partners.length} opções verificadas | Celebre`,
    description: `Compare ${data.partners.length} fornecedor(es) de ${data.category.toLowerCase()} em ${data.label}${
      rated.length ? `, ${rated.length} com avaliações de quem contratou` : ''
    }. Preços a partir de e pedido de orçamento online.`,
    alternates: { canonical: `${siteUrl()}/fornecedores/${cidade}/${categoria}` },
  }
}

export default async function CityCategoryPage({ params }: Props) {
  const { cidade, categoria } = await params
  const data = await load(cidade, categoria)
  if (!data) notFound()
  const base = siteUrl()
  const prices = data.partners.map((p) => p.priceFromCents).filter((p): p is number => Boolean(p))
  const minPrice = prices.length ? Math.min(...prices) : null

  return (
    <DirectoryShell>
      <JsonLd
        data={[
          {
            '@context': 'https://schema.org',
            '@type': 'BreadcrumbList',
            itemListElement: [
              { '@type': 'ListItem', position: 1, name: 'Fornecedores', item: `${base}/fornecedores` },
              { '@type': 'ListItem', position: 2, name: data.label, item: `${base}/fornecedores/${cidade}` },
              { '@type': 'ListItem', position: 3, name: data.category, item: `${base}/fornecedores/${cidade}/${categoria}` },
            ],
          },
          {
            '@context': 'https://schema.org',
            '@type': 'ItemList',
            itemListElement: data.partners.map((partner, index) => ({
              '@type': 'ListItem',
              position: index + 1,
              url: `${base}/p/${partner.slug}`,
              name: partner.companyName,
            })),
          },
        ]}
      />
      <nav aria-label="Navegação" className="mb-4 text-sm text-muted-foreground">
        <Link href="/fornecedores" className="hover:underline">Fornecedores</Link> /{' '}
        <Link href={`/fornecedores/${cidade}`} className="hover:underline">{data.label}</Link> / {data.category}
      </nav>
      <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
        {data.category} em {data.label}
      </h1>
      <p className="mt-2 max-w-2xl text-muted-foreground">
        {data.partners.length} opção(ões) verificada(s) pela Celebre
        {minPrice ? `, com preços a partir de ${(minPrice / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })}` : ''}.
        As avaliações vêm só de anfitriões que contrataram pela plataforma.
      </p>
      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {data.partners.map((partner) => (
          <DirectoryPartnerCard key={partner.id} partner={partner} />
        ))}
      </div>
      <div className="mt-10 rounded-3xl bg-primary/5 p-6 text-sm">
        <p className="font-medium">Organizando um evento em {data.city.city}?</p>
        <p className="mt-1 text-muted-foreground">
          Crie sua conta grátis, monte a lista de convidados e peça orçamentos a estes fornecedores num só lugar.
        </p>
        <Link href="/signup" className="mt-3 inline-block font-medium text-primary hover:underline">
          Começar agora →
        </Link>
      </div>
    </DirectoryShell>
  )
}
