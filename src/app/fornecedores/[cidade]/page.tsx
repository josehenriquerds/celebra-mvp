import { type Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { DirectoryShell, JsonLd } from '@/components/directory/DirectoryShell'
import { DirectoryPartnerCard } from '@/components/directory/PartnerCard'
import { siteUrl } from '@/lib/seo/slugs'
import { getCityPartners } from '@/server/seo/directory'

export const revalidate = 3600

type Props = { params: Promise<{ cidade: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { cidade } = await params
  const data = await getCityPartners(cidade)
  if (!data) return { title: 'Cidade não encontrada | Celebre', robots: { index: false } }
  const label = `${data.city.city} - ${data.city.state}`
  return {
    title: `Fornecedores para casamento e festas em ${label} | Celebre`,
    description: `${data.city.count} fornecedores verificados em ${label}: ${data.city.categories
      .slice(0, 4)
      .map((c) => c.category.toLowerCase())
      .join(', ')}. Compare avaliações reais e peça orçamento.`,
    alternates: { canonical: `${siteUrl()}/fornecedores/${cidade}` },
  }
}

export default async function CityDirectoryPage({ params }: Props) {
  const { cidade } = await params
  const data = await getCityPartners(cidade)
  if (!data) notFound()
  const label = `${data.city.city} - ${data.city.state}`
  const base = siteUrl()

  return (
    <DirectoryShell>
      <JsonLd
        data={[
          {
            '@context': 'https://schema.org',
            '@type': 'BreadcrumbList',
            itemListElement: [
              { '@type': 'ListItem', position: 1, name: 'Fornecedores', item: `${base}/fornecedores` },
              { '@type': 'ListItem', position: 2, name: label, item: `${base}/fornecedores/${cidade}` },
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
        <Link href="/fornecedores" className="hover:underline">Fornecedores</Link> / {label}
      </nav>
      <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Fornecedores em {label}</h1>
      <p className="mt-2 text-muted-foreground">
        {data.city.count} parceiro{data.city.count > 1 ? 's' : ''} verificado{data.city.count > 1 ? 's' : ''} para
        casamentos, aniversários e festas.
      </p>
      <div className="mt-6 flex flex-wrap gap-2">
        {data.city.categories.map((category) => (
          <Link
            key={category.slug}
            href={`/fornecedores/${cidade}/${category.slug}`}
            className="rounded-full border bg-card px-4 py-1.5 text-sm transition-colors hover:border-primary/40 hover:bg-primary/5"
          >
            {category.category} <span className="text-muted-foreground">({category.count})</span>
          </Link>
        ))}
      </div>
      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {data.partners.map((partner) => (
          <DirectoryPartnerCard key={partner.id} partner={partner} />
        ))}
      </div>
    </DirectoryShell>
  )
}
