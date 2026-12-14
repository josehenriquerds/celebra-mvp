/* eslint-disable @next/next/no-img-element */
import { BadgeCheck, MapPin } from 'lucide-react'
import Link from 'next/link'
import { Card, CardContent } from '@/components/ui/card'
import { Stars } from '@/components/ui/stars'
import { formatCents } from '@/lib/format/money'
import type { DirectoryPartner } from '@/server/seo/directory'

export function DirectoryPartnerCard({ partner }: { partner: DirectoryPartner }) {
  return (
    <Link href={`/p/${partner.slug}`} className="group block h-full">
      <Card padding="none" className="flex h-full flex-col overflow-hidden transition-shadow group-hover:shadow-celebre-lg">
        <div className="h-40 bg-muted">
          {partner.imageUrl ? (
            <img src={partner.imageUrl} alt="" loading="lazy" className="size-full object-cover" />
          ) : (
            <div className="size-full bg-gradient-to-br from-primary/20 to-accent" />
          )}
        </div>
        <CardContent className="flex flex-1 flex-col gap-2 p-4">
          <h3 className="flex items-start justify-between gap-2 font-semibold leading-tight">
            {partner.companyName}
            <BadgeCheck className="size-4 shrink-0 text-primary" aria-label="Parceiro verificado" />
          </h3>
          <p className="flex items-center gap-1 text-xs text-muted-foreground">
            <MapPin className="size-3" aria-hidden /> {partner.city} - {partner.state} · {partner.categories.join(', ')}
          </p>
          {partner.ratingCount > 0 && partner.ratingAvg ? (
            <p className="flex items-center gap-1.5 text-sm">
              <Stars value={partner.ratingAvg} size="size-3.5" /> {partner.ratingAvg.toFixed(1)}
              <span className="text-muted-foreground">({partner.ratingCount})</span>
            </p>
          ) : null}
          {partner.descriptionShort && <p className="line-clamp-2 text-sm text-muted-foreground">{partner.descriptionShort}</p>}
          {partner.priceFromCents ? (
            <p className="mt-auto pt-1 text-sm">
              A partir de <strong>{formatCents(partner.priceFromCents, true)}</strong>
            </p>
          ) : null}
        </CardContent>
      </Card>
    </Link>
  )
}
