'use client'

import { ArrowLeftRight, Briefcase, ChevronsUpDown, LogOut, Plus, Settings } from 'lucide-react'
import Link from 'next/link'
import { signOut, useSession } from 'next-auth/react'
import { useState } from 'react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { cn } from '@/lib/utils'

const ROLE_LABELS: Record<string, string> = {
  OWNER: 'Organizador(a)',
  ADMIN: 'Administrador(a)',
  STAFF: 'Equipe',
}

export function initialsOf(name: string | null | undefined) {
  if (!name) return '?'
  const parts = name.trim().split(/\s+/).filter(Boolean)
  const first = parts[0]?.[0] ?? ''
  const last = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? '') : ''
  return (first + last).toUpperCase() || '?'
}

export function UserMenu({ eventId, collapsed }: { eventId: string; collapsed?: boolean }) {
  const { data: session } = useSession()
  const [signingOut, setSigningOut] = useState(false)
  const name = session?.user?.name ?? session?.user?.email ?? 'Anfitrião'
  const role = session?.roles?.find((r) => r.eventId === eventId)?.role
  const subtitle = role ? (ROLE_LABELS[role] ?? role) : (session?.user?.email ?? '')

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className={cn(
          'group flex w-full items-center gap-3 rounded-xl p-1.5 text-left outline-none',
          'transition-colors hover:bg-foreground/[0.04] focus-visible:ring-2 focus-visible:ring-ring',
          'data-[state=open]:bg-foreground/[0.05]',
          collapsed && 'justify-center'
        )}
        aria-label="Menu da conta"
      >
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-gradient-to-br from-primary/90 to-primary text-xs font-semibold text-primary-foreground shadow-sm ring-2 ring-background transition-transform duration-200 group-hover:scale-105 group-active:scale-95">
          {initialsOf(name)}
        </span>
        {!collapsed && (
          <>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium text-foreground">{name}</span>
              <span className="block truncate text-xs text-muted-foreground">{subtitle}</span>
            </span>
            <ChevronsUpDown className="size-4 shrink-0 text-muted-foreground transition-transform group-data-[state=open]:rotate-180" />
          </>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent
        side={collapsed ? 'right' : 'top'}
        align={collapsed ? 'end' : 'start'}
        sideOffset={8}
        className="w-60 rounded-xl p-1.5"
      >
        <DropdownMenuLabel className="font-normal">
          <span className="block truncate text-sm font-medium">{name}</span>
          {session?.user?.email && (
            <span className="block truncate text-xs text-muted-foreground">{session.user.email}</span>
          )}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild className="cursor-pointer rounded-lg">
          <Link href={`/events/${eventId}/settings`}>
            <Settings className="mr-2 size-4" /> Configurações do evento
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild className="cursor-pointer rounded-lg">
          <Link href="/cerimonial">
            <Briefcase className="mr-2 size-4" /> Todos os meus eventos
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild className="cursor-pointer rounded-lg">
          <Link href="/login/select-event">
            <ArrowLeftRight className="mr-2 size-4" /> Trocar de evento
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild className="cursor-pointer rounded-lg">
          <Link href="/events/new">
            <Plus className="mr-2 size-4" /> Criar novo evento
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          className="cursor-pointer rounded-lg text-red-700 focus:bg-red-50 focus:text-red-700"
          disabled={signingOut}
          onSelect={(e) => {
            e.preventDefault()
            setSigningOut(true)
            void signOut({ callbackUrl: '/login' })
          }}
        >
          <LogOut className="mr-2 size-4" /> {signingOut ? 'Saindo…' : 'Sair'}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
