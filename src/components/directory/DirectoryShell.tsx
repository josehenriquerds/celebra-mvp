import Link from 'next/link'

export function DirectoryShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
          <Link href="/" className="font-semibold text-primary">
            Celebre
          </Link>
          <nav className="flex items-center gap-4 text-sm">
            <Link href="/fornecedores" className="text-muted-foreground hover:text-foreground">
              Fornecedores
            </Link>
            <Link href="/partners/apply" className="text-muted-foreground hover:text-foreground">
              Seja parceiro
            </Link>
            <Link href="/signup" className="rounded-full bg-primary px-4 py-1.5 font-medium text-primary-foreground">
              Organizar meu evento
            </Link>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8 sm:py-12">{children}</main>
      <footer className="border-t py-8 text-center text-xs text-muted-foreground">
        <p>
          Celebre · <Link href="/privacidade" className="hover:underline">Privacidade</Link> ·{' '}
          <Link href="/termos" className="hover:underline">Termos</Link>
        </p>
      </footer>
    </div>
  )
}

export function JsonLd({ data }: { data: unknown }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }}
    />
  )
}
