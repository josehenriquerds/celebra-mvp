# Celebre: análise de mercado e caminho até o lançamento completo

_Dezembro de 2026. Os números de mercado vêm das fontes no fim do documento. Tudo o que está
marcado como **estimativa** ou **hipótese** é conta nossa e precisa ser validado com clientes._

## 1. Resumo

- **O mercado é grande e recorrente.** O Brasil registrou **948.925 casamentos civis em 2024**
  (IBGE) e o setor de casamentos movimenta **cerca de R$ 32 bilhões por ano**, com ticket médio
  por festa de **R$ 66 mil (2025)** e projeção de **R$ 69 mil (2026)**.
- **Os concorrentes fortes atacam pontas do problema:** descoberta de fornecedores
  (Casamentos.com.br) ou site + lista de presentes (iCasei, Wedy, Quero de Casamento). Ninguém é
  forte na **operação do evento**: convidados, convite individual, RSVP, mesas, check-in e equipe.
- **Celebre já cobre essa operação de ponta a ponta na web** (PWA, sem app de loja) e agora tem um
  **catálogo local de fornecedores** (Google Maps oficial + parceiros verificados).
- **Para lançar como produto pago ainda faltam:** cobrança, presentes em dinheiro com Pix integrado,
  e-mail transacional (inclui "esqueci minha senha"), site público do evento, equipe/co-anfitriões
  e a infraestrutura de produção descrita em [`PRODUCAO.md`](PRODUCAO.md).

## 2. Tamanho do mercado

| Indicador | Valor | Fonte |
|---|---|---|
| Casamentos civis no Brasil (2024) | 948.925 (+0,9% sobre 2023; abaixo de 1 milhão/ano de 2013–2019) | IBGE, Estatísticas do Registro Civil |
| Mês com mais casamentos | Dezembro (103,5 mil) | IBGE |
| Cerimônias com festa previstas (2025) | ~476 mil | Casar.com + Assessoria VIP |
| Movimento do setor de casamentos (2025) | ~R$ 31,7–32 bilhões | Casar.com; Abrafesta (via Jornal do Comércio) |
| Ticket médio por festa | R$ 66 mil (2025) · R$ 69 mil (2026, projeção) | Casar.com |
| Eventos sociais (2025) | R$ 31,7 bilhões (+13%) | Abrape (via O Povo) |
| Mercado de eventos total (2025) | R$ 141,1 bilhões (previsão) · R$ 140,9 bi (fechamento) | Abrape |

Observação: os números do setor divergem entre entidades (há reportagem de 2022 falando em
R$ 40 bi). Usamos a faixa de ~R$ 32 bi, que é consistente entre as fontes de 2025.

### Mercado endereçável (estimativa)

| Camada | Conta | Ordem de grandeza |
|---|---|---|
| Anfitriões (casamentos com festa) | 476 mil festas/ano × R$ 199 por evento (hipótese de preço) | ~R$ 95 milhões/ano |
| Presentes em dinheiro | Se 30% dos casais usarem lista em dinheiro com R$ 10 mil arrecadados e taxa de 2,5% | ~R$ 36 milhões/ano |
| Fornecedores | 10 mil fornecedores pagando R$ 99/mês por destaque e pedidos de orçamento | ~R$ 12 milhões/ano |
| Outros eventos sociais | 15 anos, aniversários, bodas, corporativos pequenos | Não medido; amplia o mesmo produto |

Meta realista para os 2 primeiros anos (**hipótese**): 0,5% a 1% das festas de casamento
(2.400 a 4.800 eventos/ano) e algumas centenas de fornecedores pagantes em 2 ou 3 capitais.

## 3. Concorrência

| Player | Foco | Como ganha dinheiro | Onde é forte | Onde deixa espaço |
|---|---|---|---|---|
| **Casamentos.com.br** | Marketplace de fornecedores + app grátis do casal | Packs Premium para fornecedores (destaque, pedidos de orçamento, acesso a telefones); diz ter **82 mil+ fornecedores** | Tráfego, SEO, base de fornecedores | Operação do dia (check-in, mesas, convite individual); experiência do convidado |
| **iCasei** | Site do casal + lista de presentes em dinheiro + RSVP | Taxa sobre presentes (**até 3,69%**, regressiva); planos Basic (grátis), Classic e Black | Presentes em dinheiro, marca | Gestão profunda de convidados, mesas, equipe, fornecedores |
| **Wedy / Willu** | Site, convite digital, RSVP, lista em dinheiro | Planos e taxa sobre presentes | Simplicidade, RSVP com acompanhantes | Planejamento e operação |
| **Quero de Casamento (Magalu)** | Lista de presentes ligada ao varejo | Venda de produtos | Catálogo de produtos | Tudo além da lista |
| **Vindo, criadores de convite, Jotform, Wix** | RSVP genérico / formulários / sites | Assinatura | Flexibilidade | Nada específico de casamento |
| **Planilha + WhatsApp** | O concorrente real de muitos casais | Grátis | Todo mundo sabe usar | Erros de lista, RSVP perdido, zero LGPD |

Taxa de mercado sobre presentes em dinheiro: de **0,9% a 7,3%**, conforme valor, forma de pagamento
e plano (guia my-best).

## 4. Nossa solução hoje

**Diferenciais já construídos**

1. **Portal do convidado com link individual** (sem login): RSVP com adultos/crianças e
   restrições, recados, presentes, QR de check-in, mesa e .ics; funciona como PWA, inclusive offline.
2. **Operação do dia**: check-in por QR ou manual, mesas com arrastar e soltar, cartelas de bingo.
3. **CRM de convidados**: segmentos dinâmicos, score de engajamento, recados por segmento,
   timeline e relatórios/exportações.
4. **Planejamento**: tarefas com SLA, calendário, orçamento e fornecedores do evento.
5. **Catálogo local de fornecedores** (novo): busca por categoria e cidade no Google Maps oficial
   + parceiros Celebre verificados, com "Adicionar aos meus fornecedores" e um funil comercial
   (lead → contatado → parceiro) para a equipe Celebre.
6. **LGPD nativa**: consentimento, opt-out e direitos do titular no portal do convidado.
7. **Equipe do evento** (novo): convite por link de uso único com papel (co-organizador ou equipe),
   troca de papel e remoção; cada pessoa usa o próprio login.
8. **Área do fornecedor** (novo): login próprio em `/parceiro`, perfil com fotos e preço, pedidos de
   orçamento com resposta e valor, e resposta pública às avaliações.
9. **Orçamentos e avaliações verificadas** (novo): o anfitrião pede orçamento pelo catálogo, aceita a
   proposta (o fornecedor entra no evento como contratado) e só avalia depois da data do evento.
10. **Páginas públicas por cidade e categoria** (novo): `/fornecedores/<cidade>/<categoria>` e `/p/<slug>`,
    com JSON-LD, sitemap e só dados dos parceiros (nada do Google Maps é republicado).
11. **Modo cerimonialista** (novo): `/cerimonial` com todos os eventos, indicadores, orçamentos para
    decidir e agenda de tarefas de 30 dias; quem ativa entra direto nesse painel ao fazer login.
12. **WhatsApp oficial opcional** (novo): convite pela Cloud API da Meta com modelo aprovado, status
    de entrega/leitura via webhook assinado; desligado por padrão e por evento.
13. **Permissões por evento** e papéis (OWNER/ADMIN/STAFF) checados no banco a cada chamada.

**Fraquezas atuais**

- Sem pagamento integrado (presentes em dinheiro hoje são confirmados manualmente; sem planos pagos).
- Sem e-mail transacional (não há "esqueci minha senha" nem convite por e-mail).
- Sem site público bonito do evento (o portal é individual por convidado).
- Base de fornecedores ainda pequena e páginas por cidade sem tráfego orgânico (SEO leva meses); marca desconhecida.
- Sem app nas lojas (o PWA resolve o uso, mas pesa na percepção de alguns clientes).

## 5. Posicionamento recomendado

> **"O painel que faz o dia do evento dar certo."** Descoberta e presentes outros já fazem;
> a Celebre cuida de quem vem, onde senta, quem chegou e quem falta pagar.

- **Cliente de entrada:** casais que organizam sozinhos, 80 a 300 convidados, em capitais do
  Sudeste e Sul (onde o ticket é maior e o uso digital já é hábito).
- **Canal que escala:** cerimonialistas e assessores. Eles fazem vários eventos por ano, sofrem com
  planilha e trazem os casais. O produto já tem multi-evento e papéis; falta o convite de equipe e
  um plano profissional.
- **Expansão:** 15 anos, aniversários, bodas e eventos corporativos pequenos usam o mesmo fluxo.
- **Fornecedores:** entram pelo catálogo. O lugar encontrado no Google vira lead; quando o
  fornecedor reivindica o perfil, vira parceiro com dados próprios, fotos e preço.

## 6. Modelo de receita (proposta para testar)

| Fonte | Proposta | Observação |
|---|---|---|
| Plano do anfitrião | Grátis até 50 convidados; **evento completo R$ 149–299** (pagamento único) | Pagamento único combina com evento único; testar preços |
| Presentes em dinheiro | **Taxa de 2% a 2,5%** via Pix (abaixo dos 3,69% do iCasei) | Precisa de PSP com subconta/split e KYC |
| Plano profissional | Cerimonialistas: **R$ 99–249/mês** com eventos ilimitados e equipe | Canal de aquisição dos casais |
| Fornecedores | Destaque no catálogo e pedidos de orçamento: **R$ 79–199/mês** | Só depois de ter tráfego de anfitriões |

**Custo do catálogo Google** (tabela do Google Maps Platform desde março de 2025):

- Text Search **Enterprise** (pedimos telefone e site): 1.000 buscas grátis por mês, depois
  **US$ 35 por 1.000** buscas. Cada busca traz até 20 lugares.
- Text Search **Pro** (sem telefone/site): 5.000 grátis por mês, depois US$ 32 por 1.000.
- Text Search **Essentials (só IDs)**: uso gratuito sem limite. Serve para atualizar o funil.
- Fotos: cobradas por foto exibida. Para economizar, mostrar foto só no card aberto ou só nos
  primeiros resultados.
- A rota do catálogo limita 120 buscas por anfitrião por hora. Antes de abrir para todos, ponha
  **alerta de orçamento e cota diária** no Google Cloud.

## 7. Por que API oficial e não crawler do Google Maps

Fazer scraping do Google Maps viola os Termos do Google Maps Platform: dá bloqueio de IP, risco
jurídico e base desatualizada. Usamos a **Places API (New)**, que é paga por uso e permite:

- **guardar o `place_id` sem prazo** (é o que a tabela `catalog_places` guarda, com a nossa
  categoria, cidade pesquisada, status comercial e notas);
- mostrar nome, endereço, nota, telefone e fotos **buscados na hora**, com a atribuição
  "Google Maps" e o autor de cada foto;
- **não** gravar nome, endereço, nota etc. no nosso banco.

O catálogo durável é o de **parceiros** (`vendor_partners`): dados que o próprio fornecedor
cadastra em `/partners/apply` e a equipe aprova em `/dashboard/vendors`. O funil em
`/dashboard/catalog` serve para transformar lugares do Google em parceiros.

Quando o anfitrião clica em "Adicionar", o nome e o telefone vão para a lista de fornecedores
**dele** (dado que ele mesmo escolheu guardar), com o `place_id` para não duplicar. Vale a revisão
jurídica confirmar esse uso junto com os termos de uso da Celebre.

## 8. Riscos

| Risco | Mitigação |
|---|---|
| Casamentos.com.br ou iCasei copiarem a operação do dia | Velocidade + canal de cerimonialistas + experiência do convidado |
| Custo do Google subir com o uso | Limite por anfitrião, cota diária, SKU sem telefone, priorizar parceiros |
| Sazonalidade (pico em dezembro e no 2º semestre) | Plano profissional mensal e outros tipos de evento |
| Pagamentos (fraude, chargeback, KYC) | PSP com split e antifraude; repasse em D+N |
| LGPD (dados de convidados de terceiros) | Já há consentimento/opt-out; falta DPO, revisão jurídica e registro de operações |
| Dependência de canal único de aquisição | SEO local (páginas de fornecedores por cidade), indicação de cerimonialistas |

## 9. O que falta para lançar completo

### Fase 0: pôr no ar com segurança (bloqueia o go-live)

Detalhado em [`PRODUCAO.md`](PRODUCAO.md).

- [ ] Hospedagem (a integração com a Vercel já existe no repositório) + PostgreSQL gerenciado com backup.
- [ ] Domínio, HTTPS e variáveis de produção (`NEXTAUTH_SECRET`, `NEXTAUTH_URL`, `NEXT_PUBLIC_APP_URL`).
- [ ] Uploads em storage externo (S3/R2): o disco local não persiste na Vercel.
- [ ] **Provedor de e-mail** (Resend, SES ou Postmark) → "esqueci minha senha" e confirmação de e-mail.
- [ ] Sentry + monitor de uptime em `/api/health`.
- [ ] Rate limit em Redis se houver mais de uma instância.
- [ ] Revisão jurídica de `/termos` e `/privacidade`; definir DPO e e-mails reais.
- [ ] Chave `GOOGLE_PLACES_API_KEY` restrita por API, com cota diária e alerta de orçamento.

### Fase 1: lançamento comercial

- [ ] **Cobrança**: plano por evento e plano profissional (Mercado Pago, Asaas, Pagar.me ou Stripe).
- [ ] **Presentes em dinheiro com Pix integrado** (QR dinâmico, conciliação automática e repasse).
- [ ] **Site público do evento** (página do casal com história, local, agenda e RSVP aberto).
- [x] **Equipe do evento**: convidar co-anfitriões/cerimonialista com papel.
- [ ] Excluir evento e exportar todos os dados (LGPD e confiança).
- [ ] Onboarding guiado (checklist dos primeiros passos) e modelos de evento (casamento, 15 anos).
- [ ] Analytics de produto (PostHog ou GA4) com funil: cadastro → evento → 10 convidados → convites enviados → RSVP.
- [ ] Central de ajuda + canal de suporte humano.
- [ ] Landing com planos, prova social e SEO local.

### Fase 2: crescimento e marketplace

- [x] Portal do fornecedor: login, editar perfil, fotos, preços, responder pedidos.
- [x] Pedido de orçamento do anfitrião para o fornecedor, com aceite que contrata o fornecedor no evento.
- [x] Avaliações reais depois do evento (só de quem contratou), com resposta do fornecedor e moderação.
- [x] Páginas públicas por cidade e categoria (SEO) a partir dos parceiros.
- [x] Modo cerimonialista: painel com todos os eventos e agenda consolidada.
- [x] WhatsApp oficial (Cloud API) como canal opcional de convite (guia em [`WHATSAPP.md`](WHATSAPP.md)).
- [ ] Próximos passos da Fase 2: lembrete de RSVP pelo WhatsApp, marca própria do cerimonialista
  (logo nos convites), notificação por e-mail de novo pedido de orçamento (depende do provedor de e-mail)
  e plano pago do fornecedor (destaque no catálogo).
- [ ] Conteúdo para as páginas por cidade (guias "quanto custa um buffet em Vitória") e Search Console.
- [ ] App nas lojas via TWA/Capacitor, se a pesquisa com clientes pedir.

### Métricas para acompanhar desde o primeiro dia

- **Ativação:** evento criado + 10 convidados + primeiro convite enviado em até 7 dias.
- **Taxa de RSVP** dos convidados que receberam o link.
- **Uso no dia:** % de eventos que fizeram check-in pela Celebre.
- **Conversão para pago** e receita por evento.
- **Catálogo:** buscas por evento, fornecedores adicionados, leads convertidos em parceiros.

## Fontes

- IBGE, Estatísticas do Registro Civil 2024 (divulgação de 10/12/2025): [Agência de Notícias IBGE](https://agenciadenoticias.ibge.gov.br/agencia-sala-de-imprensa/2012-agencia-de-noticias/noticias/45423-numero-de-divorcios-cai-em-2024-apos-tres-anos-de-alta.html), [Colégio Notarial (Folha)](https://cnbsp.org.br/2025/12/10/folha-de-s-paulo-brasil-tem-mais-casamentos-e-menos-divorcios-em-2024-diz-ibge/), [IBDFAM](https://ibdfam.org.br/noticias/13484)
- Mercado de casamentos: [Gazeta SP (Casar.com)](https://www.gazetasp.com.br/economia/casamentos-devem-movimentar-valor-bilionario-com-quase-500-mil-festas/), [Mundo do Marketing](https://mundodomarketing.com.br/setor-de-casamento-devera-movimentar-quase-32-bilhoes-em-2025), [Tribuna do Sertão (projeção 2026)](https://www.tribunadosertao.com.br/geral/2025/12/17/833254-casamentos-devem-movimentar-r-32-bilhoes-no-pais-em-2026-segundo-casarcom), [Jornal do Comércio (Abrafesta)](https://www.jornaldocomercio.com/ge2/noticias/2026/08/1258848-startup-gaucha-de-eventos-pretende-faturar-rs-10-milhoes-em-2026.html), [Mercado & Consumo (2022)](https://mercadoeconsumo.com.br/29/05/2022/noticias/com-festas-represadas-mercado-de-casamentos-deve-girar-r-40-bilhoes/)
- Eventos (Abrape): [Mercado & Eventos](https://www.mercadoeeventos.com.br/noticias/turismo-em-dados/mercado-de-eventos-no-brasil-deve-movimentar-r-1411-bilhoes-em-2025-aponta-abrape/), [O Povo](https://mais.opovo.com.br/jornal/economia/2025/05/26/eventos-sociais-vao-movimentar-rs-317-bi.html)
- Concorrentes: [Casamentos.com.br, área do fornecedor](https://www.casamentos.com.br/emp-AccesoPremium.php), [iCasei na App Store](https://apps.apple.com/app/id555672320), [Canaltech: como funciona o iCasei](https://canaltech.com.br/internet/como-funciona-o-site-de-casamentos-icasei/), [my-best: sites de lista de casamento](https://br.my-best.com/20640), [Canaltech: apps para organizar casamento](https://canaltech.com.br/apps/aplicativos-organizar-casamento/), [Vindo](https://apps.apple.com/br/app/vindo/id6753961655), [Wedy](https://apps.apple.com/cd/app/wedy/id1671215658)
- Google Maps Platform: [preços](https://developers.google.com/maps/billing-and-pricing/pricing), [mudanças de março de 2025](https://developers.google.com/maps/billing-and-pricing/march-2025), [termos específicos dos serviços](https://cloud.google.com/archive/maps-platform/terms/maps-service-terms-20250331), [Text Search (New)](https://developers.google.com/maps/documentation/places/web-service/text-search)
