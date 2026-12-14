'use client'

import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { Menu, PanelLeftClose, PanelLeftOpen, Search, X } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import * as React from 'react'
import { CommandPalette } from '@/components/navigation/CommandPalette'
import {
  ALL_EVENT_NAV_ITEMS,
  EVENT_NAV,
  EVENT_SETTINGS_ITEM,
  MOBILE_TABS,
  type EventNavBadgeKey,
} from '@/components/navigation/event-nav'
import { UserMenu } from '@/components/navigation/UserMenu'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { useEventSummary } from '@/hooks'
import { cn } from '@/lib/utils'
import SidebarItem from './sidebar-item'

const EXPANDED_WIDTH = 264
const COLLAPSED_WIDTH = 76
const STORAGE_KEY = 'celebre.sidebar.collapsed'

function daysUntil(dateIso: string) {
  const start = new Date()
  start.setHours(0, 0, 0, 0)
  const target = new Date(dateIso)
  target.setHours(0, 0, 0, 0)
  return Math.round((target.getTime() - start.getTime()) / 86_400_000)
}

function countdownLabel(days: number) {
  if (days === 0) return 'É hoje!'
  if (days === 1) return 'Amanhã'
  if (days < 0) return 'Evento realizado'
  return `Faltam ${days} dias`
}

function useEventNavData(eventId: string) {
  const { data } = useEventSummary(eventId)
  return React.useMemo(() => {
    if (!data) return { summary: null, badges: {} as Partial<Record<EventNavBadgeKey, number>> }
    const total = data.stats.totalGuests
    return {
      summary: {
        title: data.title,
        days: daysUntil(data.dateTime),
        confirmed: data.rsvps.sim,
        total,
        rate: total > 0 ? Math.round((data.rsvps.sim / total) * 100) : 0,
      },
      badges: {
        pendingRsvp: data.rsvps.pendente,
        openTasks: Math.max(0, data.tasks.total - data.tasks.completed),
      } as Partial<Record<EventNavBadgeKey, number>>,
    }
  }, [data])
}

function EventCard({
  eventId,
  collapsed,
  summary,
}: {
  eventId: string
  collapsed: boolean
  summary: ReturnType<typeof useEventNavData>['summary']
}) {
  const reduceMotion = useReducedMotion()
  const initial = summary?.title?.trim()[0]?.toUpperCase() ?? '•'

  if (collapsed) {
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <Link
            href={`/events/${eventId}`}
            className="mx-auto grid size-10 place-items-center rounded-xl bg-primary/10 text-sm font-semibold text-primary transition-transform hover:scale-105 active:scale-95"
            aria-label={summary?.title ?? 'Evento'}
          >
            {initial}
          </Link>
        </TooltipTrigger>
        <TooltipContent side="right" sideOffset={10}>
          {summary ? `${summary.title} · ${countdownLabel(summary.days)}` : 'Evento'}
        </TooltipContent>
      </Tooltip>
    )
  }

  return (
    <Link
      href={`/events/${eventId}`}
      className="group block rounded-2xl border border-primary/10 bg-gradient-to-br from-primary/[0.07] via-background to-background p-3.5 transition-shadow hover:shadow-md"
    >
      {summary ? (
        <>
          <p className="truncate text-sm font-semibold text-foreground">{summary.title}</p>
          <p className="mt-0.5 text-xs font-medium text-primary">{countdownLabel(summary.days)}</p>
          <div className="mt-3 flex items-center justify-between text-[11px] text-muted-foreground">
            <span>
              {summary.confirmed} de {summary.total} confirmados
            </span>
            <span className="tabular-nums">{summary.rate}%</span>
          </div>
          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-foreground/[0.06]">
            <motion.div
              className="h-full rounded-full bg-primary"
              initial={reduceMotion ? false : { width: 0 }}
              animate={{ width: `${summary.rate}%` }}
              transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
            />
          </div>
        </>
      ) : (
        <div className="space-y-2" aria-hidden>
          <div className="h-3.5 w-3/4 animate-pulse rounded bg-foreground/[0.07]" />
          <div className="h-3 w-1/3 animate-pulse rounded bg-foreground/[0.07]" />
          <div className="mt-3 h-1.5 animate-pulse rounded bg-foreground/[0.07]" />
        </div>
      )}
    </Link>
  )
}

function NavSections({
  eventId,
  collapsed,
  isActive,
  badges,
  onNavigate,
  indicatorId,
}: {
  eventId: string
  collapsed: boolean
  isActive: (href: string) => boolean
  badges: Partial<Record<EventNavBadgeKey, number>>
  onNavigate?: () => void
  indicatorId: string
}) {
  return (
    <nav aria-label="Navegação do evento" className="space-y-5">
      {EVENT_NAV.map((group) => (
        <div key={group.label}>
          {collapsed ? (
            <div className="mx-auto mb-2 h-px w-6 bg-foreground/10" aria-hidden />
          ) : (
            <p className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/80">
              {group.label}
            </p>
          )}
          <ul className="space-y-0.5">
            {group.items.map((item) => (
              <SidebarItem
                key={item.href}
                item={item}
                href={`/events/${eventId}${item.href}`}
                active={isActive(item.href)}
                collapsed={collapsed}
                badge={item.badge ? badges[item.badge] : undefined}
                onNavigate={onNavigate}
                indicatorId={indicatorId}
              />
            ))}
          </ul>
        </div>
      ))}
    </nav>
  )
}

export function EventLayoutClient({ children, eventId }: { children: React.ReactNode; eventId: string }) {
  const pathname = usePathname()
  const reduceMotion = useReducedMotion()
  const [collapsed, setCollapsed] = React.useState(false)
  const [mobileOpen, setMobileOpen] = React.useState(false)
  const [paletteOpen, setPaletteOpen] = React.useState(false)
  const { summary, badges } = useEventNavData(eventId)

  // Preferência de menu recolhido fica no navegador
  React.useEffect(() => {
    setCollapsed(window.localStorage.getItem(STORAGE_KEY) === '1')
  }, [])

  const toggleCollapsed = React.useCallback(() => {
    setCollapsed((prev) => {
      window.localStorage.setItem(STORAGE_KEY, prev ? '0' : '1')
      return !prev
    })
  }, [])

  // Atalhos: Ctrl/⌘+K abre a busca, Ctrl/⌘+B recolhe o menu
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey)) return
      const key = e.key.toLowerCase()
      if (key === 'k') {
        e.preventDefault()
        setPaletteOpen((open) => !open)
      } else if (key === 'b') {
        e.preventDefault()
        toggleCollapsed()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [toggleCollapsed])

  // Fecha o menu do celular ao trocar de página
  React.useEffect(() => setMobileOpen(false), [pathname])

  // Item ativo = o href mais específico que casa com a rota (ex.: Catálogo dentro de Fornecedores)
  const activeHref = React.useMemo(() => {
    const base = `/events/${eventId}`
    const candidates = [...ALL_EVENT_NAV_ITEMS, EVENT_SETTINGS_ITEM]
      .map((item) => item.href)
      .filter((href) => {
        const full = `${base}${href}`
        return href === '' ? pathname === full : pathname === full || Boolean(pathname?.startsWith(`${full}/`))
      })
    return candidates.sort((a, b) => b.length - a.length)[0] ?? null
  }, [pathname, eventId])

  const isActive = React.useCallback((href: string) => href === activeHref, [activeHref])

  const width = collapsed ? COLLAPSED_WIDTH : EXPANDED_WIDTH
  const spring = reduceMotion
    ? { duration: 0 }
    : { type: 'spring' as const, stiffness: 420, damping: 40, mass: 0.8 }

  return (
    <TooltipProvider delayDuration={150}>
      <div
        className="min-h-dvh bg-[hsl(var(--background))]"
        style={{ '--rail-width': `${width}px` } as React.CSSProperties}
      >
        {/* ===== Sidebar desktop ===== */}
        <motion.aside
          aria-label="Barra lateral"
          className="fixed inset-y-0 left-0 z-40 hidden flex-col border-r border-foreground/[0.06] bg-background/80 backdrop-blur-xl lg:flex"
          animate={{ width }}
          initial={false}
          transition={spring}
        >
          {/* Marca + recolher */}
          <div className={cn('flex h-16 items-center gap-2 px-4', collapsed && 'justify-center px-0')}>
            <Link
              href={`/events/${eventId}`}
              className="flex items-center gap-2.5 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring"
              aria-label="Celebre, visão geral"
            >
              <Image
                src="/icons/icon-192.png"
                alt=""
                width={32}
                height={32}
                className="size-8 rounded-lg shadow-sm transition-transform duration-300 hover:-rotate-6"
              />
              {!collapsed && <span className="text-[15px] font-semibold tracking-tight">Celebre</span>}
            </Link>
            {!collapsed && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    onClick={toggleCollapsed}
                    aria-label="Recolher menu"
                    aria-expanded
                    className="ml-auto grid size-8 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-foreground/[0.05] hover:text-foreground active:scale-95"
                  >
                    <PanelLeftClose className="size-4" />
                  </button>
                </TooltipTrigger>
                <TooltipContent side="right">Recolher (Ctrl+B)</TooltipContent>
              </Tooltip>
            )}
          </div>

          {/* Busca rápida */}
          <div className={cn('px-3 pb-3', collapsed && 'px-0')}>
            {collapsed ? (
              <div className="flex flex-col items-center gap-2">
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      onClick={toggleCollapsed}
                      aria-label="Expandir menu"
                      aria-expanded={false}
                      className="grid size-10 place-items-center rounded-xl text-muted-foreground transition-colors hover:bg-foreground/[0.05] hover:text-foreground active:scale-95"
                    >
                      <PanelLeftOpen className="size-[18px]" />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent side="right">Expandir (Ctrl+B)</TooltipContent>
                </Tooltip>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      onClick={() => setPaletteOpen(true)}
                      aria-label="Busca rápida"
                      className="grid size-10 place-items-center rounded-xl text-muted-foreground transition-colors hover:bg-foreground/[0.05] hover:text-foreground active:scale-95"
                    >
                      <Search className="size-[18px]" />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent side="right">Busca rápida (Ctrl+K)</TooltipContent>
                </Tooltip>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setPaletteOpen(true)}
                className="flex h-9 w-full items-center gap-2 rounded-xl border border-foreground/[0.08] bg-background px-3 text-sm text-muted-foreground shadow-sm transition-all hover:border-foreground/15 hover:text-foreground active:scale-[0.99]"
              >
                <Search className="size-4" />
                <span className="flex-1 text-left">Buscar…</span>
                <kbd className="rounded border bg-muted/60 px-1.5 text-[10px] font-medium">Ctrl K</kbd>
              </button>
            )}
          </div>

          {/* Evento atual */}
          <div className={cn('px-3 pb-4', collapsed && 'px-0')}>
            <EventCard eventId={eventId} collapsed={collapsed} summary={summary} />
          </div>

          {/* Navegação */}
          <div
            className={cn(
              'flex-1 overflow-y-auto overflow-x-hidden px-3 pb-4 [scrollbar-width:thin]',
              collapsed && 'px-[18px]'
            )}
          >
            <NavSections
              eventId={eventId}
              collapsed={collapsed}
              isActive={isActive}
              badges={badges}
              indicatorId="sidebar-active-desktop"
            />
          </div>

          {/* Rodapé */}
          <div className={cn('space-y-1 border-t border-foreground/[0.06] p-3', collapsed && 'px-[18px]')}>
            <ul>
              <SidebarItem
                item={EVENT_SETTINGS_ITEM}
                href={`/events/${eventId}${EVENT_SETTINGS_ITEM.href}`}
                active={isActive(EVENT_SETTINGS_ITEM.href)}
                collapsed={collapsed}
                indicatorId="sidebar-active-desktop"
              />
            </ul>
            <UserMenu eventId={eventId} collapsed={collapsed} />
          </div>
        </motion.aside>

        {/* ===== Topo no celular ===== */}
        <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-foreground/[0.06] bg-background/85 px-4 backdrop-blur-xl lg:hidden">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Abrir menu"
            aria-expanded={mobileOpen}
            className="-ml-1.5 grid size-9 place-items-center rounded-lg transition-colors hover:bg-foreground/[0.05] active:scale-95"
          >
            <Menu className="size-5" />
          </button>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">{summary?.title ?? 'Celebre'}</p>
            {summary && <p className="text-[11px] text-primary">{countdownLabel(summary.days)}</p>}
          </div>
          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            aria-label="Busca rápida"
            className="grid size-9 place-items-center rounded-lg transition-colors hover:bg-foreground/[0.05] active:scale-95"
          >
            <Search className="size-5" />
          </button>
        </header>

        {/* ===== Gaveta no celular ===== */}
        <AnimatePresence>
          {mobileOpen && (
            <>
              <motion.div
                key="scrim"
                className="fixed inset-0 z-50 bg-foreground/30 backdrop-blur-xs lg:hidden"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setMobileOpen(false)}
              />
              <motion.div
                key="drawer"
                role="dialog"
                aria-modal="true"
                aria-label="Menu"
                className="fixed inset-y-0 left-0 z-50 flex w-[86vw] max-w-[320px] flex-col bg-background shadow-2xl lg:hidden"
                initial={reduceMotion ? { opacity: 0 } : { x: '-100%' }}
                animate={reduceMotion ? { opacity: 1 } : { x: 0 }}
                exit={reduceMotion ? { opacity: 0 } : { x: '-100%' }}
                transition={reduceMotion ? { duration: 0.1 } : { type: 'spring', stiffness: 420, damping: 42 }}
                drag={reduceMotion ? false : 'x'}
                dragConstraints={{ left: 0, right: 0 }}
                dragElastic={{ left: 0.4, right: 0 }}
                onDragEnd={(_, info) => {
                  if (info.offset.x < -80 || info.velocity.x < -400) setMobileOpen(false)
                }}
              >
                <div className="flex h-14 items-center justify-between px-4">
                  <span className="flex items-center gap-2.5 text-[15px] font-semibold">
                    <Image src="/icons/icon-192.png" alt="" width={28} height={28} className="size-7 rounded-lg" />
                    Celebre
                  </span>
                  <button
                    type="button"
                    onClick={() => setMobileOpen(false)}
                    aria-label="Fechar menu"
                    className="grid size-9 place-items-center rounded-lg transition-colors hover:bg-foreground/[0.05] active:scale-95"
                  >
                    <X className="size-5" />
                  </button>
                </div>
                <div className="px-3 pb-4">
                  <EventCard eventId={eventId} collapsed={false} summary={summary} />
                </div>
                <div className="flex-1 overflow-y-auto px-3 pb-4">
                  <NavSections
                    eventId={eventId}
                    collapsed={false}
                    isActive={isActive}
                    badges={badges}
                    onNavigate={() => setMobileOpen(false)}
                    indicatorId="sidebar-active-mobile"
                  />
                </div>
                <div className="space-y-1 border-t border-foreground/[0.06] p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
                  <ul>
                    <SidebarItem
                      item={EVENT_SETTINGS_ITEM}
                      href={`/events/${eventId}${EVENT_SETTINGS_ITEM.href}`}
                      active={isActive(EVENT_SETTINGS_ITEM.href)}
                      collapsed={false}
                      onNavigate={() => setMobileOpen(false)}
                      indicatorId="sidebar-active-mobile"
                    />
                  </ul>
                  <UserMenu eventId={eventId} />
                </div>
              </motion.div>
            </>
          )}
        </AnimatePresence>

        {/* ===== Conteúdo ===== */}
        <main className="transition-[padding] duration-300 ease-smooth lg:pl-[var(--rail-width)]">
          <div className="mx-auto max-w-[1440px] px-4 pb-24 pt-6 sm:px-6 lg:px-8 lg:pb-10">{children}</div>
        </main>

        {/* ===== Barra inferior no celular ===== */}
        <nav
          aria-label="Atalhos"
          className="fixed inset-x-0 bottom-0 z-30 border-t border-foreground/[0.06] bg-background/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden"
        >
          <ul className="grid grid-cols-5">
            {MOBILE_TABS.map((item) => {
              const active = isActive(item.href)
              const Icon = item.icon
              const badge = item.badge ? badges[item.badge] : undefined
              return (
                <li key={item.href}>
                  <Link
                    href={`/events/${eventId}${item.href}`}
                    aria-current={active ? 'page' : undefined}
                    className={cn(
                      'relative flex flex-col items-center gap-1 py-2 text-[10px] font-medium transition-colors active:scale-95',
                      active ? 'text-primary' : 'text-muted-foreground'
                    )}
                  >
                    {active && (
                      <motion.span
                        layoutId="mobile-tab"
                        className="absolute inset-x-3 top-0 h-0.5 rounded-full bg-primary"
                        transition={reduceMotion ? { duration: 0 } : { type: 'spring', stiffness: 500, damping: 35 }}
                      />
                    )}
                    <span className="relative">
                      <Icon className="size-5" strokeWidth={active ? 2.2 : 1.9} />
                      {typeof badge === 'number' && badge > 0 && (
                        <span className="absolute -right-2 -top-1 min-w-4 rounded-full bg-primary px-1 text-center text-[9px] font-semibold leading-4 text-primary-foreground">
                          {badge > 99 ? '99+' : badge}
                        </span>
                      )}
                    </span>
                    {item.name.split(' ')[0]}
                  </Link>
                </li>
              )
            })}
            <li>
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="flex w-full flex-col items-center gap-1 py-2 text-[10px] font-medium text-muted-foreground transition-colors active:scale-95"
              >
                <Menu className="size-5" />
                Mais
              </button>
            </li>
          </ul>
        </nav>

        <CommandPalette eventId={eventId} open={paletteOpen} onOpenChange={setPaletteOpen} />
      </div>
    </TooltipProvider>
  )
}
