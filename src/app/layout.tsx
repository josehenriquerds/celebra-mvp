import { GeistMono } from 'geist/font/mono'
import { GeistSans } from 'geist/font/sans'
import './globals.css'
import { ServiceWorkerRegister } from '@/components/pwa/ServiceWorkerRegister'
import { Toaster } from '@/components/ui/toaster'
import { Providers } from './providers'
import type { Metadata, Viewport } from 'next'

export const metadata: Metadata = {
  title: 'Celebre',
  description: 'Deixe o resto com a gente',
  applicationName: 'Celebre',
  appleWebApp: { capable: true, title: 'Celebre', statusBarStyle: 'default' },
  icons: {
    icon: [
      { url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: '/icons/apple-touch-icon.png',
  },
}

export const viewport: Viewport = {
  themeColor: '#863f44',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <body className={`${GeistSans.variable} ${GeistMono.variable} antialiased`} suppressHydrationWarning>
        <Providers>{children}</Providers>
        <ServiceWorkerRegister />
        <Toaster />
      </body>
    </html>
  )
}
