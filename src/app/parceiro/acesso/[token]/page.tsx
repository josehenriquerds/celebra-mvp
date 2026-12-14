import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { findPartnerByAccessToken } from '@/server/partner/auth'
import { SetPartnerPasswordForm } from './set-password-form'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Acesso do fornecedor | Celebre', robots: { index: false } }

export default async function PartnerAccessPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  const partner = await findPartnerByAccessToken(token)
  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 py-12">
      {partner ? (
        <SetPartnerPasswordForm token={token} companyName={partner.companyName} />
      ) : (
        <div className="max-w-sm space-y-4 rounded-3xl border bg-card p-8 text-center shadow-sm">
          <h1 className="text-xl font-semibold">Link expirado ou já usado</h1>
          <p className="text-sm text-muted-foreground">
            Por segurança, cada link de acesso vale uma vez e por 7 dias. Se você já criou sua senha, é só entrar.
            Se não, peça um novo link à equipe Celebre.
          </p>
          <Button asChild variant="default" className="w-full">
            <Link href="/parceiro/entrar">Entrar na área do fornecedor</Link>
          </Button>
        </div>
      )}
    </main>
  )
}
