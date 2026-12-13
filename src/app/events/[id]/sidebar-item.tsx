'use client'

import { motion, useReducedMotion } from 'framer-motion'
import Link from 'next/link'
import type { EventNavItem } from '@/components/navigation/event-nav'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { cn } from '@/lib/utils'

interface SidebarItemProps {
  item: EventNavItem
  href: string
  active: boolean
  collapsed: boolean
  badge?: number
  onNavigate?: () => void
  /** layoutId compartilhado do indicador ativo (um por instância de menu) */
  indicatorId?: string
}

export default function SidebarItem({
  item,
  href,
  active,
  collapsed,
  badge,
  onNavigate,
  indicatorId = 'sidebar-active',
}: SidebarItemProps) {
  const Icon = item.icon
  const reduceMotion = useReducedMotion()
  const showBadge = typeof badge === 'number' && badge > 0

  const link = (
    <Link
      href={href}
      onClick={onNavigate}
      aria-current={active ? 'page' : undefined}
      aria-label={collapsed ? item.name : undefined}
      className={cn(
        'group relative flex h-10 items-center gap-3 rounded-xl text-sm font-medium outline-none',
        'transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-ring',
        collapsed ? 'justify-center px-0' : 'px-3',
        active ? 'text-primary' : 'text-foreground/65 hover:bg-foreground/[0.04] hover:text-foreground'
      )}
    >
      {active && (
        <motion.span
          layoutId={indicatorId}
          aria-hidden
          className="absolute inset-0 rounded-xl bg-primary/10 ring-1 ring-primary/15"
          transition={reduceMotion ? { duration: 0 } : { type: 'spring', stiffness: 500, damping: 38 }}
        >
          <span className="absolute inset-y-2 left-0 w-[3px] rounded-full bg-primary" />
        </motion.span>
      )}

      <span className="relative z-10 grid size-5 shrink-0 place-items-center">
        <Icon
          className={cn(
            'size-[18px] transition-transform duration-200 ease-smooth',
            'group-hover:-translate-y-px group-hover:scale-110 group-active:scale-95 motion-reduce:transform-none'
          )}
          strokeWidth={active ? 2.2 : 1.9}
        />
        {showBadge && collapsed && (
          <span className="absolute -right-1.5 -top-1 size-2 rounded-full bg-primary ring-2 ring-background" />
        )}
      </span>

      {!collapsed && (
        <>
          <span className="relative z-10 min-w-0 flex-1 truncate">{item.name}</span>
          {showBadge && (
            <motion.span
              key={badge}
              initial={reduceMotion ? false : { scale: 0.6, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 600, damping: 24 }}
              className={cn(
                'relative z-10 min-w-5 rounded-full px-1.5 text-center text-[11px] font-semibold leading-5 tabular-nums',
                active ? 'bg-primary text-primary-foreground' : 'bg-foreground/[0.07] text-foreground/70'
              )}
            >
              {badge > 99 ? '99+' : badge}
            </motion.span>
          )}
        </>
      )}
    </Link>
  )

  return (
    <li>
      {collapsed ? (
        <Tooltip>
          <TooltipTrigger asChild>{link}</TooltipTrigger>
          <TooltipContent side="right" sideOffset={10} className="flex items-center gap-2">
            {item.name}
            {showBadge && <span className="text-xs opacity-70">· {badge}</span>}
          </TooltipContent>
        </Tooltip>
      ) : (
        link
      )}
    </li>
  )
}
