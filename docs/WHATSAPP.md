# WhatsApp oficial (opcional)

O Celebre funciona 100% pela web: cada convidado recebe um link do portal (`/guest/<token>`) e
confirma presença ali. O WhatsApp oficial é **opcional**. Ele só automatiza o envio desse link pela
API oficial da Meta (WhatsApp Cloud API) e mostra o status de envio, entrega e leitura.

Sem as variáveis abaixo, a tela **Equipe e comunicação > WhatsApp** mostra que o recurso não está
configurado e nada muda no resto do sistema.

## 1. Criar o app e o número na Meta

1. Em <https://developers.facebook.com>, crie um app do tipo **Empresa** e adicione o produto **WhatsApp**.
2. Vincule uma conta do **WhatsApp Business** (WABA) e um número de telefone que **não** esteja em
   uso no aplicativo WhatsApp.
3. Em *Configurações do negócio > Usuários do sistema*, crie um usuário do sistema com a permissão
   `whatsapp_business_messaging` e gere um **token permanente**. O token temporário do painel expira em 24 horas.
4. Anote o **Phone number ID** (não é o número de telefone).

## 2. Aprovar o modelo de mensagem

A Meta só permite iniciar conversa com um **modelo aprovado**. Crie um modelo na categoria
**Utilidade**, no idioma `pt_BR`, com o nome `convite_evento` (ou outro, ajustando `WHATSAPP_INVITE_TEMPLATE`):

- **Corpo**, com 3 variáveis na ordem abaixo:

  ```
  Olá, {{1}}! Você está convidado(a) para {{2}}, em {{3}}.
  Confirme sua presença pelo link abaixo. 💌
  ```

  `{{1}}` é o primeiro nome do convidado, `{{2}}` o nome do evento e `{{3}}` a data (ex.: 14 de março de 2027).

- **Botão** do tipo *Visitar site*, com **URL dinâmica**:

  ```
  https://SEU-DOMINIO/guest/{{1}}
  ```

  O sistema preenche `{{1}}` com o token do portal do convidado.

## 3. Variáveis de ambiente

| Variável | Obrigatória | Descrição |
| --- | --- | --- |
| `WHATSAPP_ACCESS_TOKEN` | sim | Token permanente do usuário do sistema |
| `WHATSAPP_PHONE_NUMBER_ID` | sim | ID do número na Cloud API |
| `WHATSAPP_APP_SECRET` | sim | *Chave secreta do app*, usada para validar a assinatura do webhook |
| `WHATSAPP_VERIFY_TOKEN` | sim | Texto aleatório escolhido por você, usado na verificação do webhook |
| `WHATSAPP_INVITE_TEMPLATE` | não | Nome do modelo (padrão `convite_evento`) |
| `WHATSAPP_TEMPLATE_LANG` | não | Idioma do modelo (padrão `pt_BR`) |
| `WHATSAPP_API_BASE_URL` | não | Padrão `https://graph.facebook.com/v21.0`; mude só para testes |

Essas chaves ficam apenas no servidor. Nunca use o prefixo `NEXT_PUBLIC_`. Com o token definido e sem
`WHATSAPP_APP_SECRET`, o servidor não sobe em produção (`src/lib/env.ts`).

## 4. Webhook de status

No painel do app, em *WhatsApp > Configuração > Webhook*:

- **URL de retorno:** `https://SEU-DOMINIO/api/webhooks/whatsapp`
- **Token de verificação:** o mesmo valor de `WHATSAPP_VERIFY_TOKEN`
- Assine o campo **messages**.

Toda chamada é validada pelo cabeçalho `X-Hub-Signature-256` (HMAC-SHA256 com o App Secret). O status
de cada mensagem só avança (enviado → entregue → lido) e atualiza o status do convite do convidado.

## 5. Uso no evento

1. Em **WhatsApp** no menu do evento, um organizador ou co-organizador liga a chave para o evento.
2. **Enviar convites** manda o modelo para os convidados com telefone que ainda não receberam
   convite. Convidados que pediram para não receber mensagens (`optOut`) são ignorados.
3. O envio tem limite de 200 convidados por clique e de 10 envios por hora por evento.

## Custos e limites

A Meta cobra por conversa iniciada pela empresa (categoria Utilidade). Contas novas começam com
um limite diário de conversas que sobe com a qualidade do número. Consulte a tabela de preços da
Meta para o Brasil antes de ativar para clientes.
