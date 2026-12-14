# Celebre: checklist para produção

Situação em dezembro de 2026. Cada gate está marcado como:
**✅ pronto**, **⚠️ pronto com ressalva** ou **⛔ falta**.

## 1. Infraestrutura e deploy

| Gate | Status | Detalhe |
| --- | --- | --- |
| Hospedagem do app | ⛔ decidir | Recomendado: **Vercel** (Next 15 nativo, HTTPS, preview por PR). Alternativa: container (`next build && next start`) em Render/Fly/Railway. |
| Banco PostgreSQL gerenciado | ⛔ decidir | Neon, Supabase ou RDS, com **backup diário e PITR** ligados. Use a URL com pool (pgbouncer) no app. |
| Migrações | ✅ | `npm run db:deploy` (`prisma migrate deploy`) no passo de release. As 9 migrações aplicam do zero e batem com o `schema.prisma` (verificado). |
| Prisma Client no build | ✅ | `postinstall: prisma generate`. |
| Seed | ✅ | `npm run db:seed` **apaga todas as tabelas**; agora é bloqueado quando `NODE_ENV=production`. Nunca rode em produção. |
| Health check | ✅ | `GET /api/health` responde 200 com o banco no ar e 503 sem ele. Use no monitor de disponibilidade. |
| CI | ✅ | `.github/workflows/ci.yml`: migrações do zero, lint, testes, build em todo PR. |
| Domínio e HTTPS | ⛔ | Apontar o domínio e definir `NEXTAUTH_URL` e `NEXT_PUBLIC_APP_URL` com `https://`. |

### Variáveis de ambiente (validadas na inicialização; ver `src/lib/env.ts`)

| Variável | Obrigatória | Observação |
| --- | --- | --- |
| `DATABASE_URL` | sim | URL do Postgres gerenciado. |
| `NEXTAUTH_SECRET` | sim | Mínimo 32 caracteres (`openssl rand -base64 32`). Trocar invalida todas as sessões. |
| `NEXTAUTH_URL` | sim | URL pública com `https://`. Define cookies `__Secure-`. |
| `NEXT_PUBLIC_APP_URL` | sim em produção | Base dos links de convite enviados aos convidados. |
| `PLATFORM_ADMIN_EMAILS` | não | E-mails com acesso à curadoria de fornecedores parceiros e do catálogo (`/dashboard/vendors`, `/dashboard/catalog`). |
| `GOOGLE_PLACES_API_KEY` | não | Ativa a busca no Google Maps do catálogo (Places API New). Restrinja a chave à Places API, ponha cota diária e alerta de orçamento. Sem ela o catálogo mostra só os parceiros. |

Sem essas variáveis, o servidor de produção recusa as requisições e mostra no log qual está faltando. `SKIP_ENV_VALIDATION=1` desliga a checagem (só para diagnóstico).

## 2. Segurança

| Gate | Status | Detalhe |
| --- | --- | --- |
| Autenticação | ✅ | NextAuth (JWT) + senha com hash; CSRF nas rotas de escrita sensíveis. Login e cadastro testados pela tela. |
| Autorização por evento | ✅ | Middleware + `src/server/api-auth.ts` em todas as rotas por recurso. Outro anfitrião recebe 403. |
| Isolamento de contatos | ✅ | Telefone deixou de ser único global; cada lista tem seus contatos. |
| Cabeçalhos HTTP | ✅ | `X-Frame-Options`, `nosniff`, `Referrer-Policy`, `Permissions-Policy` (câmera só no próprio domínio), HSTS, `X-Powered-By` removido. |
| CSP (Content-Security-Policy) | ⚠️ | Não configurada. Próximo passo: CSP com nonce via middleware. |
| Rate limit | ⚠️ | Em memória (`src/lib/rate-limit.ts`) no login/cadastro. Funciona com **uma instância**; com várias (Vercel), mover para Redis/Upstash. |
| Uploads | ⚠️ | `POST /api/uploads` grava em `public/uploads` do disco local. Isso **não funciona em Vercel** e se perde a cada deploy. Nenhuma tela usa hoje; ao ligar, trocar por S3/R2/Vercel Blob. A extensão agora vem do tipo validado. |
| Otimização de imagens | ⚠️ | `images.remotePatterns` aceita qualquer host (fotos de lojas na lista de presentes). Limitar aos domínios usados ou servir sem otimização para evitar abuso de banda. |
| Segredos no repositório | ✅ | `.env` no `.gitignore`; `.env.example` sem valores reais. |

## 3. Produto: o que o anfitrião consegue fazer sozinho

| Fluxo | Status |
| --- | --- |
| Criar conta, entrar e sair | ✅ (botão Sair no menu da conta da sidebar) |
| Criar e editar evento | ✅ |
| Convidados: adicionar, colar lista, remover, perfil | ✅ |
| Convites com link individual + portal do convidado (RSVP, presentes, QR, agenda, LGPD) | ✅ |
| Check-in manual e por QR | ✅ |
| Mesas, presentes, tarefas, fornecedores, segmentos, relatórios, exportações | ✅ telas abrem sem erro |
| **Esqueci minha senha** | ⛔ falta. Precisa de provedor de e-mail (Resend, SES) ou SMS. |
| **Convidar co-anfitrião / equipe** | ⛔ falta (sem API `/events/:id/users`). |
| **Excluir evento** | ⛔ falta. |
| Envio de convites por e-mail/SMS | ⛔ fora do escopo atual (o anfitrião compartilha o link). |
| Login social (Google/Apple) | ⛔ removido da tela até ser implementado. |

## 4. LGPD

| Gate | Status | Detalhe |
| --- | --- | --- |
| Política de Privacidade e Termos | ⚠️ | Páginas `/privacidade` e `/termos` criadas com texto-base. **Revisar com assessoria jurídica** e trocar os e-mails de contato. |
| Direitos do titular (convidado) | ✅ | Exportar e excluir dados pelo próprio link do convite. |
| Consentimento no cadastro | ✅ | Checkbox obrigatório com links para os Termos e a Política. |
| Retenção automática | ⛔ | A preferência "dias de retenção" é salva mas nenhum job apaga dados vencidos. |
| Registro de operações (DPA) com fornecedores de nuvem | ⛔ | Formalizar com o provedor de banco/hospedagem. |

## 5. Observabilidade

| Gate | Status | Detalhe |
| --- | --- | --- |
| Logs estruturados | ⚠️ | `src/lib/logger.ts` existe; parte das rotas ainda usa `console.error`. |
| Rastreamento de erros | ⛔ | Recomendado Sentry (`@sentry/nextjs`) no cliente e servidor. |
| Páginas de erro | ✅ | `not-found`, `error` e `global-error` em português. |
| Monitor de disponibilidade | ⛔ | Apontar um uptime check para `/api/health`. |

## 6. Qualidade

| Gate | Status | Detalhe |
| --- | --- | --- |
| Lint | ✅ | 0 erros (há avisos antigos). |
| Testes unitários | ✅ | `npm test`. |
| Teste ponta a ponta | ⚠️ | Roteiro Playwright executado manualmente (cadastro → evento → convidados → RSVP → check-in → edição → remoção → sidebar/celular). Próximo passo: transformar em `npm run test:e2e` no CI. |
| Tipagem | ⚠️ | `tsc` ainda acusa ~240 erros antigos, e o build os ignora (`ignoreBuildErrors`). Zerar por módulo e então remover a flag. |

## Ordem sugerida para o lançamento

1. Escolher hospedagem + banco gerenciado, configurar variáveis e domínio com HTTPS.
2. Rodar `npm run db:deploy` no banco novo (sem seed) e checar `/api/health`.
3. Revisar Política de Privacidade e Termos com o jurídico.
4. Implementar "esqueci minha senha" (precisa de e-mail transacional).
5. Ligar Sentry e o monitor de disponibilidade.
6. Rate limit em Redis se houver mais de uma instância.
7. Criar a chave do Google Places com cota diária e alerta de orçamento (catálogo de fornecedores).
8. Depois do lançamento: equipe do evento, excluir evento, CSP, zerar erros de tipagem.

Roadmap de produto e negócio (cobrança, Pix, site público, marketplace): ver [`ANALISE-MERCADO.md`](ANALISE-MERCADO.md).
