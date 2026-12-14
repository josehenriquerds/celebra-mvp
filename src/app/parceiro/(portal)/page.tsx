'use client'

import { useQuery } from '@tanstack/react-query'
import { ArrowRight, Inbox, Sparkles, Star } from 'lucide-react'
import Link from 'next/link'
import { Card, CardContent } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import { Skeleton } from '@/components/ui/skeleton'

interface PartnerMe {
  companyName: string
  profileScore: number
  ratingAvg: number | null
  ratingCount: number
  stats: { pendingQuotes: number; totalQuotes: number }
}

export default function PartnerHomePage() {
  const { data } = useQuery({
    queryKey: ['partner-me'],
    queryFn: async () => (await (await fetch('/api/partner/me')).json()) as PartnerMe,
  })

  if (!data) {
    return (
      <div className="grid gap-4 sm:grid-cols-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-32 rounded-3xl" />
        ))}
      </div>
    )
  }

  const cards = [
    {
      href: '/parceiro/orcamentos',
      icon: Inbox,
      label: 'Pedidos aguardando resposta',
      value: String(data.stats.pendingQuotes),
      hint: `${data.stats.totalQuotes} pedidos no total`,
    },
    {
      href: '/parceiro/avaliacoes',
      icon: Star,
      label: 'Nota média',
      value: data.ratingAvg ? data.ratingAvg.toFixed(1) : '—',
      hint: `${data.ratingCount} avaliação(ões) verificada(s)`,
    },
    {
      href: '/parceiro/perfil',
      icon: Sparkles,
      label: 'Perfil completo',
      value: `${data.profileScore}%`,
      hint: 'Fotos e descrição aumentam os pedidos',
    },
  ]

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Olá, {data.companyName}</h1>
      <div className="grid gap-4 sm:grid-cols-3">
        {cards.map((card) => (
          <Link key={card.href} href={card.href} className="group">
            <Card padding="none" className="h-full transition-shadow group-hover:shadow-celebre-lg">
              <CardContent className="space-y-2 p-5">
                <div className="flex items-center justify-between text-muted-foreground">
                  <card.icon className="size-5" aria-hidden />
                  <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
                </div>
                <p className="text-3xl font-semibold">{card.value}</p>
                <p className="text-sm font-medium">{card.label}</p>
                <p className="text-xs text-muted-foreground">{card.hint}</p>
                {card.href === '/parceiro/perfil' && <Progress value={data.profileScore} className="h-1.5" />}
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  )
}
