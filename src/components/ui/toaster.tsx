'use client'

import { X } from 'lucide-react'
import { dismissToast, useToastItems } from './use-toast'

export function Toaster() {
  const toasts = useToastItems()
  if (toasts.length === 0) return null

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-4 z-[100] flex flex-col items-center gap-2 px-4 sm:bottom-6 sm:left-auto sm:right-6 sm:items-end"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          role={toast.variant === 'destructive' ? 'alert' : 'status'}
          className={[
            'pointer-events-auto flex w-full max-w-sm animate-slide-in-from-bottom items-start gap-3 rounded-2xl border px-4 py-3 shadow-lg motion-reduce:animate-none',
            toast.variant === 'destructive'
              ? 'border-red-200 bg-red-50 text-red-900'
              : 'border-stone-200 bg-white text-stone-900',
          ].join(' ')}
        >
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold">{toast.title}</p>
            {toast.description && <p className="mt-0.5 text-sm opacity-80">{toast.description}</p>}
          </div>
          <button
            type="button"
            aria-label="Fechar aviso"
            onClick={() => dismissToast(toast.id)}
            className="rounded-md p-1 opacity-60 hover:opacity-100"
          >
            <X className="size-4" />
          </button>
        </div>
      ))}
    </div>
  )
}
