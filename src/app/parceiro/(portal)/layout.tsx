import { redirect } from 'next/navigation'
import { getPartnerFromCookies } from '@/server/partner/auth'
import { PartnerShell } from './partner-shell'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Área do fornecedor | Celebre', robots: { index: false } }

export default async function PartnerPortalLayout({ children }: { children: React.ReactNode }) {
  const partner = await getPartnerFromCookies()
  if (!partner || partner.status === 'rejected' || partner.status === 'suspended') redirect('/parceiro/entrar')
  return (
    <PartnerShell companyName={partner.companyName} slug={partner.slug} status={partner.status}>
      {children}
    </PartnerShell>
  )
}
