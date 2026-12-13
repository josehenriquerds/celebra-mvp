const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'X-Frame-Options', value: 'DENY' },
  // Câmera só para o leitor de QR do check-in, no próprio domínio
  { key: 'Permissions-Policy', value: 'camera=(self), microphone=(), geolocation=(), payment=()' },
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
]

// Telas antigas com dados de exemplo; o app real vive em /events/:id
const LEGACY_PAGES = ['/convidados', '/mensagens', '/presentes', '/configuracoes', '/dashboard-example']

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  typescript: {
    // TODO: zerar os erros antigos de tipagem e remover (ver docs/PRODUCAO.md)
    ignoreBuildErrors: true,
  },
  eslint: {
    // O CI roda `npm run lint` separadamente
    ignoreDuringBuilds: true,
  },
  outputFileTracingRoot: import.meta.dirname,
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**',
      },
    ],
    unoptimized: false,
  },
  async headers() {
    return [
      { source: '/:path*', headers: securityHeaders },
      {
        source: '/sw.js',
        headers: [
          { key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' },
          { key: 'Service-Worker-Allowed', value: '/' },
        ],
      },
    ]
  },
  async redirects() {
    return LEGACY_PAGES.map((source) => ({
      source,
      destination: '/login/select-event',
      permanent: false,
    }))
  },
}

export default nextConfig
