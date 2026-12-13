'use client'

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="pt-BR">
      <body style={{ fontFamily: 'system-ui, sans-serif', display: 'grid', placeItems: 'center', minHeight: '100dvh', margin: 0, background: '#faf7f4', color: '#2a221f' }}>
        <div style={{ textAlign: 'center', padding: 24, maxWidth: 420 }}>
          <h1 style={{ fontSize: 22, margin: 0 }}>O Celebre encontrou um erro</h1>
          <p style={{ color: '#7a6a63', fontSize: 14 }}>
            Tente novamente em instantes.{error.digest ? ` Código: ${error.digest}` : ''}
          </p>
          <button
            type="button"
            onClick={reset}
            style={{ marginTop: 16, padding: '10px 20px', borderRadius: 12, border: 0, background: '#863f44', color: '#fff', fontSize: 14, cursor: 'pointer' }}
          >
            Tentar novamente
          </button>
        </div>
      </body>
    </html>
  )
}
