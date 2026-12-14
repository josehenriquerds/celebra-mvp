import 'server-only'
import { createHmac, timingSafeEqual } from 'node:crypto'

/**
 * Integração opcional com a API oficial do WhatsApp (Meta Cloud API).
 * Só envia mensagens de modelo (template) aprovadas pela Meta, que é o que a
 * política permite para iniciar conversa. Sem as variáveis abaixo, o recurso
 * fica desligado e o convite continua sendo pelo link do portal.
 */
export interface WhatsAppConfig {
  accessToken: string
  phoneNumberId: string
  inviteTemplate: string
  templateLang: string
  baseUrl: string
}

export function getWhatsAppConfig(env: NodeJS.ProcessEnv = process.env): WhatsAppConfig | null {
  if (!env.WHATSAPP_ACCESS_TOKEN || !env.WHATSAPP_PHONE_NUMBER_ID) return null
  return {
    accessToken: env.WHATSAPP_ACCESS_TOKEN,
    phoneNumberId: env.WHATSAPP_PHONE_NUMBER_ID,
    inviteTemplate: env.WHATSAPP_INVITE_TEMPLATE || 'convite_evento',
    templateLang: env.WHATSAPP_TEMPLATE_LANG || 'pt_BR',
    baseUrl: (env.WHATSAPP_API_BASE_URL || 'https://graph.facebook.com/v21.0').replace(/\/$/, ''),
  }
}

export class WhatsAppError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: number
  ) {
    super(message)
    this.name = 'WhatsAppError'
  }
}

export interface TemplateMessage {
  /** E.164 (+5527999999999) */
  to: string
  template: string
  lang: string
  /** Parâmetros {{1}}, {{2}}… do corpo */
  bodyParams: string[]
  /** Sufixo do botão de URL dinâmica (ex.: token do portal) */
  urlButtonSuffix?: string
}

export function buildTemplatePayload(message: TemplateMessage) {
  const components: Array<Record<string, unknown>> = []
  if (message.bodyParams.length > 0) {
    components.push({
      type: 'body',
      parameters: message.bodyParams.map((text) => ({ type: 'text', text: text.slice(0, 1000) })),
    })
  }
  if (message.urlButtonSuffix) {
    components.push({
      type: 'button',
      sub_type: 'url',
      index: '0',
      parameters: [{ type: 'text', text: message.urlButtonSuffix }],
    })
  }
  return {
    messaging_product: 'whatsapp',
    recipient_type: 'individual',
    to: message.to.replace(/^\+/, ''),
    type: 'template',
    template: { name: message.template, language: { code: message.lang }, components },
  }
}

/** Envia um template e devolve o id da mensagem (wamid) para acompanhar o status. */
export async function sendTemplate(
  config: WhatsAppConfig,
  message: TemplateMessage,
  fetchImpl: typeof fetch = fetch
): Promise<string> {
  const response = await fetchImpl(`${config.baseUrl}/${config.phoneNumberId}/messages`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${config.accessToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(buildTemplatePayload(message)),
    signal: AbortSignal.timeout(15_000),
  })
  const body = (await response.json().catch(() => ({}))) as {
    messages?: Array<{ id?: string }>
    error?: { message?: string; code?: number }
  }
  const id = body.messages?.[0]?.id
  if (!response.ok || !id) {
    throw new WhatsAppError(body.error?.message ?? `Falha no envio (HTTP ${response.status})`, response.status, body.error?.code)
  }
  return id
}

/** Confere o cabeçalho X-Hub-Signature-256 do webhook com o App Secret. */
export function verifySignature(rawBody: string, header: string | null, appSecret: string): boolean {
  if (!header?.startsWith('sha256=')) return false
  const expected = createHmac('sha256', appSecret).update(rawBody, 'utf8').digest('hex')
  const received = header.slice('sha256='.length)
  if (received.length !== expected.length) return false
  return timingSafeEqual(Buffer.from(received, 'hex'), Buffer.from(expected, 'hex'))
}

export interface StatusUpdate {
  providerMessageId: string
  status: 'sent' | 'delivered' | 'read' | 'failed'
  error?: string
}

const KNOWN_STATUSES = new Set(['sent', 'delivered', 'read', 'failed'])

/** Extrai as atualizações de status (sent/delivered/read/failed) do payload do webhook. */
export function parseStatusWebhook(payload: unknown): StatusUpdate[] {
  const updates: StatusUpdate[] = []
  const entries = (payload as { entry?: unknown[] } | null)?.entry
  if (!Array.isArray(entries)) return updates
  for (const entry of entries) {
    const changes = (entry as { changes?: unknown[] }).changes
    if (!Array.isArray(changes)) continue
    for (const change of changes) {
      const statuses = (change as { value?: { statuses?: unknown[] } }).value?.statuses
      if (!Array.isArray(statuses)) continue
      for (const raw of statuses) {
        const item = raw as { id?: string; status?: string; errors?: Array<{ title?: string; message?: string }> }
        if (!item.id || !item.status || !KNOWN_STATUSES.has(item.status)) continue
        updates.push({
          providerMessageId: item.id,
          status: item.status as StatusUpdate['status'],
          error: item.errors?.[0]?.message ?? item.errors?.[0]?.title,
        })
      }
    }
  }
  return updates
}

/** Status só avança (um "delivered" atrasado não desfaz um "read"). */
const STATUS_RANK: Record<string, number> = { queued: 0, sent: 1, delivered: 2, read: 3, failed: 4 }
export function shouldApplyStatus(current: string, next: string) {
  return (STATUS_RANK[next] ?? -1) > (STATUS_RANK[current] ?? -1)
}
