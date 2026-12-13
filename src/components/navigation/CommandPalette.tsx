'use client'

import * as DialogPrimitive from '@radix-ui/react-dialog'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { CornerDownLeft, LogOut, Plus, Search, type LucideIcon } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { signOut } from 'next-auth/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { ALL_EVENT_NAV_ITEMS } from '@/components/navigation/event-nav'
import { cn } from '@/lib/utils'

interface PaletteAction {
  id: string
  label: string
  hint: string
  icon: LucideIcon
  keywords: string
  run: () => void
}

function normalize(text: string) {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
}

export function CommandPalette({
  eventId,
  open,
  onOpenChange,
}: {
  eventId: string
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const router = useRouter()
  const reduceMotion = useReducedMotion()
  const [query, setQuery] = useState('')
  const [index, setIndex] = useState(0)
  const listRef = useRef<HTMLUListElement>(null)

  const actions = useMemo<PaletteAction[]>(
    () => [
      ...ALL_EVENT_NAV_ITEMS.map((item) => ({
        id: `nav:${item.href}`,
        label: item.name,
        hint: 'Ir para',
        icon: item.icon,
        keywords: `${item.name} ${item.keywords ?? ''}`,
        run: () => router.push(`/events/${eventId}${item.href}`),
      })),
      {
        id: 'new-event',
        label: 'Criar novo evento',
        hint: 'Ação',
        icon: Plus,
        keywords: 'novo evento criar',
        run: () => router.push('/events/new'),
      },
      {
        id: 'logout',
        label: 'Sair da conta',
        hint: 'Ação',
        icon: LogOut,
        keywords: 'sair logout desconectar',
        run: () => void signOut({ callbackUrl: '/login' }),
      },
    ],
    [eventId, router]
  )

  const results = useMemo(() => {
    const q = normalize(query.trim())
    if (!q) return actions
    return actions.filter((action) => normalize(action.keywords).includes(q))
  }, [actions, query])

  useEffect(() => {
    if (!open) {
      setQuery('')
      setIndex(0)
    }
  }, [open])

  useEffect(() => setIndex(0), [query])

  useEffect(() => {
    listRef.current
      ?.querySelector<HTMLElement>(`[data-index="${index}"]`)
      ?.scrollIntoView({ block: 'nearest' })
  }, [index])

  const runAt = (i: number) => {
    const action = results[i]
    if (!action) return
    onOpenChange(false)
    action.run()
  }

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <AnimatePresence>
        {open && (
          <DialogPrimitive.Portal forceMount>
            <DialogPrimitive.Overlay asChild forceMount>
              <motion.div
                className="fixed inset-0 z-[90] bg-foreground/20 backdrop-blur-[2px]"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.15 }}
              />
            </DialogPrimitive.Overlay>
            <DialogPrimitive.Content asChild forceMount aria-describedby={undefined}>
              <motion.div
                className="fixed left-1/2 top-[14vh] z-[91] w-[min(560px,calc(100vw-2rem))] -translate-x-1/2 overflow-hidden rounded-2xl border bg-background shadow-2xl"
                initial={reduceMotion ? false : { opacity: 0, y: -8, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.98 }}
                transition={{ type: 'spring', stiffness: 520, damping: 36 }}
              >
                <DialogPrimitive.Title className="sr-only">Busca rápida</DialogPrimitive.Title>
                <div className="flex items-center gap-3 border-b px-4">
                  <Search className="size-4 text-muted-foreground" />
                  <input
                    autoFocus
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'ArrowDown') {
                        e.preventDefault()
                        setIndex((i) => Math.min(i + 1, results.length - 1))
                      } else if (e.key === 'ArrowUp') {
                        e.preventDefault()
                        setIndex((i) => Math.max(i - 1, 0))
                      } else if (e.key === 'Enter') {
                        e.preventDefault()
                        runAt(index)
                      }
                    }}
                    placeholder="Ir para uma tela ou ação…"
                    aria-label="Buscar telas e ações"
                    role="combobox"
                    aria-expanded
                    aria-controls="command-palette-list"
                    aria-activedescendant={results[index] ? `cmd-${results[index].id}` : undefined}
                    className="h-12 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
                  />
                  <kbd className="rounded-md border px-1.5 py-0.5 text-[10px] text-muted-foreground">Esc</kbd>
                </div>
                <ul
                  ref={listRef}
                  id="command-palette-list"
                  role="listbox"
                  className="max-h-[50vh] overflow-y-auto p-1.5"
                >
                  {results.length === 0 && (
                    <li className="px-3 py-8 text-center text-sm text-muted-foreground">
                      Nada encontrado para “{query}”
                    </li>
                  )}
                  {results.map((action, i) => {
                    const Icon = action.icon
                    const selected = i === index
                    return (
                      <li
                        key={action.id}
                        id={`cmd-${action.id}`}
                        role="option"
                        aria-selected={selected}
                        data-index={i}
                        onMouseMove={() => setIndex(i)}
                        onClick={() => runAt(i)}
                        className={cn(
                          'relative flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-sm',
                          selected ? 'text-foreground' : 'text-foreground/75'
                        )}
                      >
                        {selected && (
                          <motion.span
                            layoutId="cmd-highlight"
                            className="absolute inset-0 rounded-lg bg-primary/10"
                            transition={reduceMotion ? { duration: 0 } : { type: 'spring', stiffness: 700, damping: 45 }}
                          />
                        )}
                        <Icon className="relative size-4 shrink-0 text-muted-foreground" />
                        <span className="relative flex-1 truncate">{action.label}</span>
                        <span className="relative text-xs text-muted-foreground">{action.hint}</span>
                        {selected && <CornerDownLeft className="relative size-3.5 text-muted-foreground" />}
                      </li>
                    )
                  })}
                </ul>
              </motion.div>
            </DialogPrimitive.Content>
          </DialogPrimitive.Portal>
        )}
      </AnimatePresence>
    </DialogPrimitive.Root>
  )
}
