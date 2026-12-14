'use client'

import { useEffect } from 'react'

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error)
  }, [error])

  return (
    <main className="grid min-h-[60dvh] place-items-center px-6">
      <div className="max-w-md animate-scale-in text-center">
        <p className="text-sm font-semibold text-primary">Algo deu errado</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight">Não conseguimos carregar esta tela</h1>
        <p className="mt-3 text-sm text-muted-foreground">
          Tente de novo. Se continuar, recarregue a página.
          {error.digest && <span className="mt-2 block text-xs">Código: {error.digest}</span>}
        </p>
        <button
          type="button"
          onClick={reset}
          className="mt-6 rounded-xl bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground shadow-sm transition hover:opacity-90 active:scale-[0.97]"
        >
          Tentar novamente
        </button>
      </div>
    </main>
  )
}
