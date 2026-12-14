import { createHmac } from 'node:crypto'
import { describe, expect, it, vi } from 'vitest'
import {
  buildTemplatePayload,
  getWhatsAppConfig,
  parseStatusWebhook,
  sendTemplate,
  shouldApplyStatus,
  verifySignature,
  WhatsAppError,
} from '@/server/whatsapp/cloud-api'

// vi.mock é içado para antes dos imports
vi.mock('server-only', () => ({}))

const config = {
  accessToken: 'token',
  phoneNumberId: '123',
  inviteTemplate: 'convite_evento',
  templateLang: 'pt_BR',
  baseUrl: 'https://graph.test/v21.0',
}

describe('getWhatsAppConfig', () => {
  it('fica desligado sem token ou número', () => {
    expect(getWhatsAppConfig({} as NodeJS.ProcessEnv)).toBeNull()
    expect(getWhatsAppConfig({ WHATSAPP_ACCESS_TOKEN: 'x' } as unknown as NodeJS.ProcessEnv)).toBeNull()
  })

  it('aplica padrões de modelo, idioma e URL', () => {
    const result = getWhatsAppConfig({
      WHATSAPP_ACCESS_TOKEN: 'x',
      WHATSAPP_PHONE_NUMBER_ID: '9',
    } as unknown as NodeJS.ProcessEnv)
    expect(result).toMatchObject({
      inviteTemplate: 'convite_evento',
      templateLang: 'pt_BR',
      baseUrl: 'https://graph.facebook.com/v21.0',
    })
  })
})

describe('buildTemplatePayload', () => {
  it('monta corpo e botão de URL dinâmica, sem o +', () => {
    const payload = buildTemplatePayload({
      to: '+5527999990000',
      template: 'convite_evento',
      lang: 'pt_BR',
      bodyParams: ['Ana', 'Casamento', '14 de março'],
      urlButtonSuffix: 'tok123',
    })
    expect(payload.to).toBe('5527999990000')
    expect(payload.template.components).toEqual([
      { type: 'body', parameters: [{ type: 'text', text: 'Ana' }, { type: 'text', text: 'Casamento' }, { type: 'text', text: '14 de março' }] },
      { type: 'button', sub_type: 'url', index: '0', parameters: [{ type: 'text', text: 'tok123' }] },
    ])
  })
})

describe('sendTemplate', () => {
  it('devolve o id da mensagem', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ messages: [{ id: 'wamid.1' }] }), { status: 200 }))
    const id = await sendTemplate(
      config,
      { to: '+5527999990000', template: 't', lang: 'pt_BR', bodyParams: [] },
      fetchMock as unknown as typeof fetch
    )
    expect(id).toBe('wamid.1')
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('https://graph.test/v21.0/123/messages')
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer token')
  })

  it('lança WhatsAppError com a mensagem da Meta', async () => {
    const fetchMock = vi.fn(
      async () => new Response(JSON.stringify({ error: { message: 'Template não encontrado', code: 132001 } }), { status: 400 })
    )
    await expect(
      sendTemplate(config, { to: '+55', template: 't', lang: 'pt_BR', bodyParams: [] }, fetchMock as unknown as typeof fetch)
    ).rejects.toEqual(expect.objectContaining({ message: 'Template não encontrado', status: 400, code: 132001 }))
    await expect(
      sendTemplate(config, { to: '+55', template: 't', lang: 'pt_BR', bodyParams: [] }, fetchMock as unknown as typeof fetch)
    ).rejects.toBeInstanceOf(WhatsAppError)
  })
})

describe('verifySignature', () => {
  const body = '{"entry":[]}'
  const good = `sha256=${createHmac('sha256', 'segredo').update(body).digest('hex')}`

  it('aceita a assinatura correta', () => {
    expect(verifySignature(body, good, 'segredo')).toBe(true)
  })

  it('recusa assinatura errada, ausente ou de outro segredo', () => {
    expect(verifySignature(body, null, 'segredo')).toBe(false)
    expect(verifySignature(body, 'sha256=abc', 'segredo')).toBe(false)
    expect(verifySignature(body, good, 'outro')).toBe(false)
    expect(verifySignature(`${body} `, good, 'segredo')).toBe(false)
  })
})

describe('parseStatusWebhook', () => {
  it('extrai os status conhecidos e ignora o resto', () => {
    const updates = parseStatusWebhook({
      entry: [
        {
          changes: [
            {
              value: {
                statuses: [
                  { id: 'w1', status: 'delivered' },
                  { id: 'w2', status: 'failed', errors: [{ title: 'Número inválido' }] },
                  { id: 'w3', status: 'deleted' },
                ],
                messages: [{ id: 'in1' }],
              },
            },
          ],
        },
      ],
    })
    expect(updates).toEqual([
      { providerMessageId: 'w1', status: 'delivered', error: undefined },
      { providerMessageId: 'w2', status: 'failed', error: 'Número inválido' },
    ])
    expect(parseStatusWebhook(null)).toEqual([])
    expect(parseStatusWebhook({ entry: 'x' })).toEqual([])
  })

  it('status só avança', () => {
    expect(shouldApplyStatus('sent', 'delivered')).toBe(true)
    expect(shouldApplyStatus('read', 'delivered')).toBe(false)
    expect(shouldApplyStatus('queued', 'failed')).toBe(true)
  })
})
