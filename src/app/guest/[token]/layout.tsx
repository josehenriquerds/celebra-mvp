import type { Metadata, Viewport } from 'next'

type LayoutProps = { children: React.ReactNode; params: Promise<{ token: string }> }

export async function generateMetadata({ params }: LayoutProps): Promise<Metadata> {
  const { token } = await params
  return {
    title: 'Seu convite | Celebre',
    manifest: `/api/guest-portal/${token}/manifest`,
    robots: { index: false, follow: false },
    appleWebApp: { capable: true, title: 'Convite', statusBarStyle: 'black-translucent' },
  }
}

export const viewport: Viewport = {
  themeColor: '#863f44',
}

export default function GuestLayout({ children }: LayoutProps) {
  return children
}
