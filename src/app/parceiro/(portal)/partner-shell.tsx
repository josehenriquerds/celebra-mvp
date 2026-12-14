'use client'

import { motion } from 'framer-motion'
import { ExternalLink, Inbox, LayoutDashboard, LogOut, Star, UserRound } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

const NAV = [
  { href: '/parceiro', label: 'Painel', icon: LayoutDashboard },
  { href: '/parceiro/orcamentos', label: 'Orçamentos', icon: Inbox },
  { href: '/parceiro/avaliacoes', label: 'Avaliações', icon: Star },
  { href: '/parceiro/perfil', label: 'Perfil', icon: UserRound },
]

export function PartnerShell({
  companyName,
  slug,
  status,
  children,
}: {
  companyName: string
  slug: string
  status: string
  children: React.ReactNode
}) {
  const pathname = usePathname()

  async function logout() {
    await fetch('/api/partner-auth/logout', { method: 'POST' })
    window.location.replace('/parceiro/entrar')
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-30 border-b bg-card/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3">
          <div className="min-w-0 flex-1">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">Área do fornecedor</p>
            <p className="truncate font-semibold">{companyName}</p>
          </div>
          {status === 'approved' && (
            <Button asChild variant="ghost" size="sm" className="hidden sm:inline-flex">
              <Link href={`/p/${slug}`} target="_blank">
                Perfil público <ExternalLink className="ml-1 size-3" />
              </Link>
            </Button>
          )}
          <Button variant="ghost" size="sm" onClick={logout} aria-label="Sair">
            <LogOut className="size-4 sm:mr-1" />
            <span className="hidden sm:inline">Sair</span>
          </Button>
        </div>
        <nav className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-4" aria-label="Seções">
          {NAV.map((item) => {
            const active = item.href === '/parceiro' ? pathname === item.href : pathname?.startsWith(item.href)
            const Icon = item.icon
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'relative flex shrink-0 items-center gap-2 px-3 py-2.5 text-sm transition-colors',
                  active ? 'font-medium text-foreground' : 'text-muted-foreground hover:text-foreground'
                )}
              >
                <Icon className="size-4" aria-hidden />
                {item.label}
                {active && (
                  <motion.span layoutId="partner-nav" className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-primary" />
                )}
              </Link>
            )
          })}
        </nav>
      </header>
      {status === 'pending_review' && (
        <div className="bg-warning/10 border-b">
          <p className="mx-auto max-w-6xl px-4 py-2 text-sm">
            Seu cadastro está em análise. Complete o perfil com fotos e descrição para acelerar a aprovação; depois
            dela você aparece no catálogo e recebe pedidos de orçamento.
          </p>
        </div>
      )}
      <main className="mx-auto max-w-6xl px-4 py-6 sm:py-8">{children}</main>
    </div>
  )
}
