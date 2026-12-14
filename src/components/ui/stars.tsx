import { Star } from 'lucide-react'
import { cn } from '@/lib/utils'

export function Stars({ value, size = 'size-4', className }: { value: number; size?: string; className?: string }) {
  return (
    <span className={cn('inline-flex', className)} role="img" aria-label={`${value.toFixed(1)} de 5 estrelas`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          className={cn(size, n <= Math.round(value) ? 'fill-amber-400 text-amber-400' : 'text-muted-foreground/40')}
          aria-hidden
        />
      ))}
    </span>
  )
}
