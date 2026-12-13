import Link from 'next/link'

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center bg-background px-6">
      <div className="max-w-md animate-scale-in text-center">
        <p className="text-sm font-semibold text-primary">Erro 404</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">Página não encontrada</h1>
        <p className="mt-3 text-muted-foreground">
          O endereço pode ter mudado ou o link do convite foi trocado pelos anfitriões.
        </p>
        <div className="mt-8 flex justify-center gap-3">
          <Link
            href="/"
            className="rounded-xl bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground shadow-sm transition hover:opacity-90 active:scale-[0.97]"
          >
            Ir para o início
          </Link>
          <Link
            href="/login"
            className="rounded-xl border px-5 py-2.5 text-sm font-medium transition hover:bg-foreground/[0.04] active:scale-[0.97]"
          >
            Entrar
          </Link>
        </div>
      </div>
    </main>
  )
}
