import { CalendarHeart, Users } from 'lucide-react'
import Link from 'next/link'
import { auth } from '@/auth'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { findTeamInvite, ROLE_LABEL } from '@/server/team/invites'
import { AcceptInviteButton } from './accept-button'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Convite para a equipe | Celebre', robots: { index: false } }

const STATE_MESSAGE: Record<string, string> = {
  expired: 'Este convite expirou. Peça um novo link a quem convidou você.',
  used: 'Este convite já foi usado.',
  revoked: 'Este convite foi cancelado pelo organizador.',
  not_found: 'Convite não encontrado. Confira se o link está completo.',
}

export default async function TeamInvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  const [{ state, invite }, session] = await Promise.all([findTeamInvite(token), auth()])
  const next = encodeURIComponent(`/equipe/convite/${token}`)

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 py-12">
      <Card padding="none" className="w-full max-w-md">
        <CardContent className="space-y-6 p-8 text-center">
          <div className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <Users className="size-6" />
          </div>
          {state !== 'valid' || !invite ? (
            <>
              <h1 className="text-xl font-semibold">Convite indisponível</h1>
              <p className="text-sm text-muted-foreground">{STATE_MESSAGE[state]}</p>
              <Button asChild variant="outline">
                <Link href="/login">Ir para o login</Link>
              </Button>
            </>
          ) : (
            <>
              <div className="space-y-2">
                <h1 className="text-2xl font-semibold">Você foi convidado(a)!</h1>
                <p className="text-sm text-muted-foreground">
                  {invite.createdBy?.name ? `${invite.createdBy.name} chamou você` : 'Você foi chamado(a)'} para a equipe de
                </p>
                <p className="flex items-center justify-center gap-2 text-lg font-medium">
                  <CalendarHeart className="size-5 text-primary" /> {invite.event.title}
                </p>
                <p className="text-sm text-muted-foreground">
                  {invite.event.dateTime.toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' })} ·
                  papel: <strong>{ROLE_LABEL[invite.role]}</strong>
                </p>
              </div>
              {session?.hostId ? (
                <AcceptInviteButton token={token} userName={session.user?.name ?? null} />
              ) : (
                <div className="space-y-2">
                  <Button asChild variant="default" className="w-full">
                    <Link href={`/login?next=${next}`}>Já tenho conta: entrar</Link>
                  </Button>
                  <Button asChild variant="outline" className="w-full">
                    <Link href={`/signup?next=${next}`}>Criar conta grátis</Link>
                  </Button>
                </div>
              )}
              <p className="text-xs text-muted-foreground">O link vale até {invite.expiresAt.toLocaleDateString('pt-BR')} e só pode ser usado uma vez.</p>
            </>
          )}
        </CardContent>
      </Card>
    </main>
  )
}
