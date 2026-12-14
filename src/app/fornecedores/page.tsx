import { MapPin } from 'lucide-react'
import { type Metadata } from 'next'
import Link from 'next/link'
import { DirectoryShell } from '@/components/directory/DirectoryShell'
import { siteUrl } from '@/lib/seo/slugs'
import { listDirectoryCities } from '@/server/seo/directory'

export const revalidate = 3600

export const metadata: Metadata = {
  title: 'Fornecedores para casamentos e festas por cidade | Celebre',
  description:
    'Buffets, espaços, decoração, fotógrafos e mais: fornecedores verificados para casamentos e festas, com avaliações de quem contratou.',
  alternates: { canonical: `${siteUrl()}/fornecedores` },
}

export default async function DirectoryIndexPage() {
  // No build sem banco a página sai vazia e se atualiza na próxima revalidação
  const cities = await listDirectoryCities().catch(() => [])
  return (
    <DirectoryShell>
      <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Fornecedores para o seu evento</h1>
      <p className="mt-2 max-w-2xl text-muted-foreground">
        Parceiros verificados pela Celebre, com avaliações só de quem contratou. Escolha sua cidade.
      </p>
      {cities.length === 0 ? (
        <p className="mt-10 text-sm text-muted-foreground">
          Estamos aprovando os primeiros parceiros.{' '}
          <Link href="/partners/apply" className="text-primary hover:underline">Cadastre sua empresa</Link>.
        </p>
      ) : (
        <ul className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {cities.map((city) => (
            <li key={city.slug}>
              <Link
                href={`/fornecedores/${city.slug}`}
                className="flex h-full flex-col gap-2 rounded-3xl border bg-card p-5 transition-shadow hover:shadow-celebre-lg"
              >
                <span className="flex items-center gap-2 font-semibold">
                  <MapPin className="size-4 text-primary" aria-hidden /> {city.city} - {city.state}
                </span>
                <span className="text-sm text-muted-foreground">
                  {city.count} fornecedor{city.count > 1 ? 'es' : ''} ·{' '}
                  {city.categories.slice(0, 3).map((c) => c.category).join(', ')}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </DirectoryShell>
  )
}
