/**
 * Server-Side API Utilities
 * Typed fetch utilities for RSC with caching support
 */

import 'server-only'
import { cookies, headers as requestHeaders } from 'next/headers'

/**
 * Resolve a URL absoluta da própria aplicação e os cookies da requisição atual,
 * para que chamadas de Server Components às rotas /api passem pela mesma
 * autenticação do usuário.
 */
async function resolveRequestContext(path: string) {
  const explicitBase = process.env.NEXT_PUBLIC_API_URL
  let base = explicitBase && /^https?:\/\//.test(explicitBase) ? explicitBase : ''
  if (!base) {
    const h = await requestHeaders()
    const host = h.get('x-forwarded-host') ?? h.get('host') ?? 'localhost:3000'
    const proto = h.get('x-forwarded-proto') ?? (host.startsWith('localhost') ? 'http' : 'https')
    base = `${proto}://${host}`
  }
  const cookieHeader = (await cookies())
    .getAll()
    .map((c) => `${c.name}=${c.value}`)
    .join('; ')
  return { url: `${base.replace(/\/$/, '')}${path}`, cookieHeader }
}

export interface ApiGetOptions {
  nextTags?: string[]
  revalidate?: number | false
  headers?: HeadersInit
}

/**
 * Type-safe GET request for Server Components
 * Supports Next.js caching with tags and revalidation
 */
export async function apiGet<T>(
  path: string,
  init?: RequestInit,
  { nextTags = [], revalidate = 30, headers }: ApiGetOptions = {}
): Promise<T> {
  const { url, cookieHeader } = await resolveRequestContext(path)

  try {
    const res = await fetch(url, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...(cookieHeader ? { cookie: cookieHeader } : {}),
        ...headers,
        ...init?.headers,
      },
      // Dados autenticados são por usuário: não entram no cache compartilhado
      ...(cookieHeader ? { cache: 'no-store' as const } : { next: { tags: nextTags, revalidate } }),
    })

    if (!res.ok) {
      throw new Error(`API GET ${path} failed with status ${res.status}`)
    }

    return (await res.json()) as T
  } catch (error) {
    console.error(`[apiGet] Error fetching ${path}:`, error)
    throw error
  }
}

/**
 * Type-safe POST request for Server Components
 */
export async function apiPost<T, D = unknown>(
  path: string,
  data: D,
  init?: RequestInit
): Promise<T> {
  const { url, cookieHeader } = await resolveRequestContext(path)

  try {
    const res = await fetch(url, {
      method: 'POST',
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...(cookieHeader ? { cookie: cookieHeader } : {}),
        ...init?.headers,
      },
      body: JSON.stringify(data),
    })

    if (!res.ok) {
      throw new Error(`API POST ${path} failed with status ${res.status}`)
    }

    return (await res.json()) as T
  } catch (error) {
    console.error(`[apiPost] Error posting to ${path}:`, error)
    throw error
  }
}

/**
 * Safe array extraction from API responses
 * Handles both array and { data: [] } patterns
 */
export function extractArray<T>(data: unknown): T[] {
  if (Array.isArray(data)) {
    return data as T[]
  }
  if (data && typeof data === 'object' && 'data' in data && Array.isArray(data.data)) {
    return data.data as T[]
  }
  return []
}
