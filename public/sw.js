/* Celebre service worker: app instalável + modo offline básico. */
const VERSION = 'celebre-v1'
const STATIC_CACHE = `${VERSION}-static`
const PAGES_CACHE = `${VERSION}-pages`
const DATA_CACHE = `${VERSION}-data`
const OFFLINE_URL = '/offline'

const PRECACHE = [OFFLINE_URL, '/icons/icon-192.png', '/icons/icon-512.png']

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(STATIC_CACHE).then((cache) => cache.addAll(PRECACHE)))
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  )
})

async function networkFirst(request, cacheName) {
  const cache = await caches.open(cacheName)
  try {
    const response = await fetch(request)
    if (response.ok) cache.put(request, response.clone())
    return response
  } catch (error) {
    const cached = await cache.match(request)
    if (cached) return cached
    throw error
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(STATIC_CACHE)
  const cached = await cache.match(request)
  if (cached) return cached
  const response = await fetch(request)
  if (response.ok) cache.put(request, response.clone())
  return response
}

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return

  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return

  // Arquivos estáticos versionados do Next e ícones
  if (url.pathname.startsWith('/_next/static/') || url.pathname.startsWith('/icons/')) {
    event.respondWith(cacheFirst(request))
    return
  }

  // Dados do convite: rede primeiro, cache como reserva (QR do ingresso funciona sem sinal)
  if (url.pathname.startsWith('/api/guest-portal/')) {
    event.respondWith(networkFirst(request, DATA_CACHE))
    return
  }

  // Demais APIs: sempre rede (dados do anfitrião não ficam em cache)
  if (url.pathname.startsWith('/api/')) return

  // Navegação: rede primeiro; páginas do convite ficam em cache; sem rede mostra /offline
  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        try {
          if (url.pathname.startsWith('/guest/')) return await networkFirst(request, PAGES_CACHE)
          return await fetch(request)
        } catch {
          const cached = await caches.match(request)
          return cached || (await caches.match(OFFLINE_URL))
        }
      })()
    )
  }
})
